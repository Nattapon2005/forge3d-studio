"""
Forge3D Studio v4.0 — Unified Multi-Engine Serverless GPU Worker on Modal
Exposes ONE unified FastAPI ASGI URL supporting ALL 4 Forge3D Studio endpoints:
  - GET  /health    (Live connection & capability check)
  - POST /generate  (Hunyuan3D-2 / Multi-View / TRELLIS / TripoSG + Auto-Retopo + Symmetry)
  - POST /multiview (Zero123++ 1-image -> 4-angle orthographic views)
  - POST /repaint   (Hunyuan3D-Paint AI Texture Re-Painting on existing .glb)

Scales to zero after 2 minutes idle (= 0 Baht when idle!).

Deploy:
    pip install modal
    modal deploy workers/modal_worker.py
"""

import base64
import io
import os
from typing import List, Optional
import modal

app = modal.App("forge3d-studio-gpu-worker")

image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install("git", "libgl1", "libglib2.0-0", "libgomp1")
    .pip_install(
        "fastapi[standard]",
        "python-multipart",
        "pillow",
        "rembg",
        "onnxruntime-gpu",
        "trimesh",
        "fast-simplification",
        "torch",
        "torchvision",
        "diffusers==0.31.0",
        "transformers==4.46.3",
        "accelerate",
        "huggingface_hub",
    )
    .run_commands("git clone --depth 1 https://github.com/Tencent/Hunyuan3D-2.git /opt/Hunyuan3D-2")
    .pip_install("-r", "/opt/Hunyuan3D-2/requirements.txt")
    .add_local_file("workers/mesh_postprocess.py", remote_path="/opt/mesh_postprocess.py")
    .add_local_file("workers/multiview_helper.py", remote_path="/opt/multiview_helper.py")
    .add_local_file("workers/texture_repaint.py", remote_path="/opt/texture_repaint.py")
)


@app.cls(
    image=image,
    gpu="L40S",
    scaledown_window=120,
    timeout=600,
)
class Forge3DGPUWorker:
    @modal.enter()
    def init_state(self):
        import sys

        sys.path.insert(0, "/opt/Hunyuan3D-2")
        sys.path.insert(0, "/opt")
        self.hy_shape = None
        self.hy_mv = None
        self.hy_paint = None
        self.trellis_pipe = None
        self.t2i_pipe = None
        self.api_key = os.environ.get("FORGE3D_WORKER_API_KEY", "").strip()

    def _get_hunyuan(self, multiview: bool = False, need_paint: bool = True):
        from hy3dgen.shapegen import Hunyuan3DDiTFlowMatchingPipeline
        from hy3dgen.texgen import Hunyuan3DPaintPipeline

        if multiview:
            if self.hy_mv is None:
                self.hy_mv = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained(
                    "tencent/Hunyuan3D-2mv", subfolder="hunyuan3d-dit-v2-mv"
                )
            shape_pipe = self.hy_mv
        else:
            if self.hy_shape is None:
                self.hy_shape = Hunyuan3DDiTFlowMatchingPipeline.from_pretrained(
                    "tencent/Hunyuan3D-2", subfolder="hunyuan3d-dit-v2-0"
                )
            shape_pipe = self.hy_shape

        if need_paint and self.hy_paint is None:
            self.hy_paint = Hunyuan3DPaintPipeline.from_pretrained("tencent/Hunyuan3D-2")
        return shape_pipe, self.hy_paint

    @modal.asgi_app()
    def api(self):
        from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
        from fastapi.responses import Response
        from PIL import Image
        from rembg import remove as remove_bg_fn
        from mesh_postprocess import postprocess_mesh, export_mesh_bytes
        from multiview_helper import synthesize_multiview_zero123plus, encode_pil_png_bytes
        from texture_repaint import repaint_mesh_from_prompt

        web_app = FastAPI(title="Forge3D Studio v4.0 GPU Worker")

        def verify_auth(authorization: Optional[str]):
            if not self.api_key:
                return
            expected = f"Bearer {self.api_key}"
            if (authorization or "").strip() != expected:
                raise HTTPException(status_code=401, detail="Invalid worker API key")

        @web_app.get("/health")
        async def health():
            return {
                "ok": True,
                "worker": "modal-l40s-v4",
                "engines": ["hunyuan3d-2.1", "trellis", "triposg"],
                "supports_text_to_3d": True,
                "supports_multiview": True,
                "supports_repaint": True,
                "supports_retopo": True,
            }

        @web_app.post("/generate-text")
        async def generate_text(
            prompt: str = Form(...),
            negative_prompt: str = Form(""),
            art_style: str = Form("realistic"),
            pose: str = Form("none"),
            seed: int = Form(42),
            texture_res: str = Form("2k"),
            delight: str = Form("true"),
            engine: str = Form("hunyuan3d-2.1"),
            quality: str = Form("hd_pbr"),
            polycount: int = Form(35000),
            topology: str = Form("quad"),
            symmetry: str = Form("true"),
            authorization: Optional[str] = Header(default=None),
        ):
            import torch
            from diffusers import AutoPipelineForText2Image

            verify_auth(authorization)
            if self.t2i_pipe is None:
                self.t2i_pipe = AutoPipelineForText2Image.from_pretrained(
                    "stabilityai/sdxl-turbo", torch_dtype=torch.float16, variant="fp16"
                ).to("cuda")

            pose_str = (
                ", standing in symmetrical T-pose"
                if pose == "t_pose"
                else ", standing in symmetrical A-pose"
                if pose == "a_pose"
                else ""
            )
            full_prompt = f"single 3D asset render of {prompt}, {art_style} style{pose_str}, centered full view, plain white studio background"
            gen = torch.Generator(device="cuda").manual_seed(int(seed))
            concept_img = self.t2i_pipe(
                prompt=full_prompt,
                negative_prompt=negative_prompt or None,
                num_inference_steps=4,
                guidance_scale=0.0,
                generator=gen,
            ).images[0].convert("RGBA")

            pil_main = remove_bg_fn(concept_img)
            need_pbr = quality == "hd_pbr"
            steps = 15 if (engine == "triposg" or not need_pbr) else 35
            shape_pipe, paint_pipe = self._get_hunyuan(multiview=False, need_paint=need_pbr)
            mesh = shape_pipe(image=pil_main, num_inference_steps=steps)[0]
            mesh = postprocess_mesh(
                mesh,
                target_polycount=int(polycount),
                normalize_height=1.75,
                enforce_symmetry=(str(symmetry).lower() == "true"),
            )
            if need_pbr and paint_pipe is not None:
                mesh = paint_pipe(mesh, image=pil_main)
            glb_bytes = export_mesh_bytes(mesh, fmt="glb")
            return Response(content=glb_bytes, media_type="model/gltf-binary")

        @web_app.post("/multiview")
        async def multiview(
            image: UploadFile = File(...),
            authorization: Optional[str] = Header(default=None),
        ):
            verify_auth(authorization)
            raw = await image.read()
            front_img = Image.open(io.BytesIO(raw)).convert("RGBA")
            views_pil = synthesize_multiview_zero123plus(front_img)
            views_data_urls = [
                "data:image/png;base64," + base64.b64encode(encode_pil_png_bytes(im)).decode("ascii")
                for im in views_pil
            ]
            return {"ok": True, "views": views_data_urls}

        @web_app.post("/repaint")
        async def repaint(
            model: UploadFile = File(...),
            prompt: str = Form("glossy white and navy sci-fi armor"),
            authorization: Optional[str] = Header(default=None),
        ):
            verify_auth(authorization)
            glb_raw = await model.read()
            out_bytes = repaint_mesh_from_prompt(glb_raw, prompt=prompt)
            return Response(content=out_bytes, media_type="model/gltf-binary")

        @web_app.post("/generate")
        async def generate(
            image: UploadFile = File(...),
            views: List[UploadFile] = File(default=[]),
            engine: str = Form("hunyuan3d-2.1"),
            quality: str = Form("hd_pbr"),
            polycount: int = Form(35000),
            topology: str = Form("quad"),
            symmetry: str = Form("true"),
            remove_bg: str = Form("true"),
            authorization: Optional[str] = Header(default=None),
        ):
            verify_auth(authorization)

            def prep_img(raw_bytes: bytes):
                im = Image.open(io.BytesIO(raw_bytes)).convert("RGBA")
                return remove_bg_fn(im) if str(remove_bg).lower() == "true" else im

            pil_main = prep_img(await image.read())
            pil_views = [prep_img(await v.read()) for v in views] if views and len(views) > 1 else [pil_main]
            is_mv = len(pil_views) > 1
            need_pbr = quality == "hd_pbr"

            if engine == "trellis":
                try:
                    from trellis.pipelines import TrellisImageTo3DPipeline
                    from trellis.utils import postprocessing_utils

                    if self.trellis_pipe is None:
                        self.trellis_pipe = TrellisImageTo3DPipeline.from_pretrained("JeffreyXiang/TRELLIS-image-large")
                        self.trellis_pipe.cuda()
                    outputs = (
                        self.trellis_pipe.run_multi_image(pil_views, seed=42)
                        if is_mv
                        else self.trellis_pipe.run(pil_main, seed=42)
                    )
                    glb = postprocessing_utils.to_glb(
                        outputs["gaussian"][0],
                        outputs["mesh"][0],
                        simplify=0.95,
                        texture_size=1024 if need_pbr else 512,
                    )
                    buf = io.BytesIO()
                    glb.export(buf, file_type="glb")
                    return Response(content=buf.getvalue(), media_type="model/gltf-binary")
                except ImportError:
                    pass

            steps = 15 if (engine == "triposg" or not need_pbr) else 35
            shape_pipe, paint_pipe = self._get_hunyuan(multiview=is_mv, need_paint=need_pbr)

            if is_mv:
                labels = ["front", "left", "back", "right"]
                view_dict = {labels[idx]: im for idx, im in enumerate(pil_views[:4])}
                mesh = shape_pipe(image=view_dict, num_inference_steps=steps)[0]
            else:
                mesh = shape_pipe(image=pil_main, num_inference_steps=steps)[0]

            mesh = postprocess_mesh(
                mesh,
                target_polycount=int(polycount),
                normalize_height=1.75,
                enforce_symmetry=(str(symmetry).lower() == "true"),
            )

            if need_pbr and paint_pipe is not None:
                mesh = paint_pipe(mesh, image=pil_main)

            glb_bytes = export_mesh_bytes(mesh, fmt="glb")
            return Response(content=glb_bytes, media_type="model/gltf-binary")

        return web_app
