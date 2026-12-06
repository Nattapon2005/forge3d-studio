"""
Forge3D Studio — Phase 3 Auto Multi-View 2D Reference Synthesizer
Turns 1 single front-view reference image into 4 consistent orthographic angles
(Front, Side, Back, 3/4) using Zero123++ (sudo-ai/zero123plus-v1.2) on GPU
before feeding into Hunyuan3D-2mv or TRELLIS Multi-View!
"""

import io
from typing import List
from PIL import Image


def synthesize_multiview_zero123plus(front_image: Image.Image) -> List[Image.Image]:
    """
    Runs Zero123++ to generate 6 consistent views on a 3x2 grid from a single image,
    then slices out [Front (original), Side-Left, Back, 3/4] for Multi-View 3D generation.
    Requires: diffusers, torch, transformers, rembg on a CUDA GPU.
    """
    import torch
    from diffusers import DiffusionPipeline, EulerAncestralDiscreteScheduler

    pipe = DiffusionPipeline.from_pretrained(
        "sudo-ai/zero123plus-v1.2",
        custom_pipeline="sudo-ai/zero123plus-pipeline",
        torch_dtype=torch.float16,
    )
    pipe.scheduler = EulerAncestralDiscreteScheduler.from_config(
        pipe.scheduler.config, timestep_spacing="trailing"
    )
    pipe.to("cuda")

    cond = front_image.convert("RGB").resize((320, 320))
    grid_img = pipe(cond, num_inference_steps=36).images[0]

    # Zero123++ outputs a 2-col x 3-row grid (each tile 320x320)
    tw = grid_img.width // 2
    th = grid_img.height // 3
    tiles = [
        grid_img.crop((c * tw, r * th, (c + 1) * tw, (r + 1) * th))
        for r in range(3)
        for c in range(2)
    ]
    # Return [Original Front, Left/Side tile, Back tile, 3/4 tile]
    return [front_image, tiles[1], tiles[3], tiles[0]]


def encode_pil_png_bytes(im: Image.Image) -> bytes:
    buf = io.BytesIO()
    im.save(buf, format="PNG")
    return buf.getvalue()

