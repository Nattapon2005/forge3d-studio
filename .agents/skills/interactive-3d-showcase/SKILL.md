---
name: interactive-3d-showcase
description: >-
  Design and build immersive interactive 3D product showcases, scroll-driven
  disassembly/exploded views, photorealistic HDRI PBR rendering, interactive
  hotspots, and smooth 60fps camera choreography inspired by luxury product
  web experiences. Use when upgrading landing pages, 3D showcases, exploded-view
  inspectors, or scroll-linked Three.js experiences.
---

# Interactive 3D Product Showcase Skill

Synthesized from the 10 interactive 3D showcase patterns in `promptSkill.md` (scroll-driven mechanical watch disassembly, exploded-layer keyboard, hotspot running shoe, cutaway jet engine, build-up assembly, physics stack, dissolve layers, knolling flat-lay, photorealistic HDRI studio, and guided step-by-step inspection).

## Core Visual & Rendering Standards

1. **Photorealistic PBR + HDRI Lighting First**
   - Always use `ACESFilmicToneMapping` with balanced exposure (`1.0–1.25`) and `outputColorSpace = THREE.SRGBColorSpace`.
   - Use PMREM `RoomEnvironment` (or studio HDRI) so metallic, glass, sapphire, carbon-fiber, and brushed-metal surfaces reflect realistic studio highlights.
   - Pair HDRI with a soft 3-point editorial rig (warm/neutral key light, subtle cool/accent rim light, soft fill) so silhouettes pop cleanly against deep dark backgrounds.
   - Never rely on low-poly procedural primitives when real PBR `.GLB` assets are available.

2. **Scroll-Driven Choreography & Smooth Inertia**
   - Decouple scroll input from WebGL frame updates via damped interpolation (`lerp` / smoothstep curves) so 60fps motion stays silky even on stepped mouse wheels.
   - Never hijack page wheel scroll inside `OrbitControls` (`controls.enableZoom = false` on scroll pages) unless explicitly inside a locked inspector mode.
   - Support responsive mobile layouts by centering the 3D subject on narrow viewports (`window.innerWidth < 900`).
   - Respect `prefers-reduced-motion: reduce` by minimizing auto-orbit and swirl amplitudes.

3. **Exploded View / Disassembly & Particle Reconstruction**
   - When a loaded `.GLB` contains multiple child meshes, compute each mesh's radial/vertical vector from the model's bounding center so an **Explode / Disassemble** slider (`0..1`) smoothly separates parts outward along their natural axes while preserving orientation.
   - For **Particle-to-Solid PBR Reveal**, sample UV-textured surface pixels from the real `.GLB` mesh, stream particles into place, and smoothly crossfade into the full HDRI-lit PBR solid mesh (with proper `transparent` / opacity or scale/dissolve transitions) while keeping subtle edge shimmer.
   - If a `.GLB` contains skeletal or keyframe animations (`gltf.animations.length > 0`), play its primary clip via `THREE.AnimationMixer` so organic models (e.g., wildlife) feel alive.

4. **Asset Lifecycle, Caching & 60fps Performance**
   - Cache parsed `.GLB` scenes and sampled particle clouds per URL so scrolling back and forth between chapters is instant with zero network re-fetches or frame drops.
   - Properly dispose geometries, materials, textures, PMREM targets, and WebGL renderers on unmount.
   - Clamp `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))` and `dt = Math.min(clock.getDelta(), 0.05)`.
