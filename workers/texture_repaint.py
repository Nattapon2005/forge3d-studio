"""
Forge3D Studio — Phase 4 AI Texture Re-Painting Worker Module
Re-paints an existing 3D mesh (.glb) from a text prompt (or style reference image)
using Hunyuan3D-Paint without changing the underlying 3D geometry!
"""

import io
import trimesh
from PIL import Image


def repaint_mesh_from_prompt(glb_bytes: bytes, prompt: str, style_image: Image.Image = None) -> bytes:
    """
    Re-textures an existing .glb mesh on CUDA GPU:
      1. If no style_image is given, synthesizes a clean reference appearance image from `prompt`
         using a fast Flux/SDXL Turbo pipeline.
      2. Projects & bakes new PBR textures directly onto the exact existing geometry using Hunyuan3D-Paint.
    """
    mesh = trimesh.load(io.BytesIO(glb_bytes), file_type="glb")

    if style_image is None:
        import torch
        from diffusers import AutoPipelineForText2Image

        t2i = AutoPipelineForText2Image.from_pretrained(
            "stabilityai/sdxl-turbo", torch_dtype=torch.float16, variant="fp16"
        ).to("cuda")
        style_image = t2i(
            prompt=f"studio 3D render texture reference, {prompt}, clean lighting, plain gray background",
            num_inference_steps=4,
            guidance_scale=0.0,
        ).images[0]

    from hy3dgen.texgen import Hunyuan3DPaintPipeline

    paint_pipe = Hunyuan3DPaintPipeline.from_pretrained("tencent/Hunyuan3D-2")
    repainted = paint_pipe(mesh, image=style_image)

    out_buf = io.BytesIO()
    repainted.export(out_buf, file_type="glb")
    return out_buf.getvalue()

