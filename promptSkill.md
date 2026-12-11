# 1. นาฬิกากลไก — เลื่อนหน้าจอแล้วชิ้นส่วนกระจายออก (Scroll-driven)
Build an immersive single-page 3D website showcasing a luxury mechanical wristwatch that disassembles as the user scrolls.

Tech: Three.js (or React Three Fiber) + GSAP ScrollTrigger + Lenis smooth scroll.

Experience:
- Hero: the fully assembled watch rotates slowly under a soft studio spotlight on a deep black background, with subtle reflections on sapphire glass and polished steel.
- As the user scrolls, the watch explodes along its vertical axis layer by layer: strap → case back → rotor → movement plate → gear train → balance wheel → mainspring barrel → dial → hands → crystal.
- Each scroll section pauses on one component; the camera dollies in to a macro close-up while a minimal text panel fades in (name, function, one technical spec).
- Gears keep ticking and rotating in real time even while separated.
- Final section: all parts reassemble smoothly back into the complete watch with a satisfying "click" moment.

Visual style: dark luxury, champagne-gold accents, thin serif headings, shallow depth of field (bokeh post-processing), PBR materials with HDRI lighting.

Requirements: 60fps target, responsive (simplified camera path on mobile), progress indicator showing current part, reduced-motion fallback.

# 2. คีย์บอร์ด Custom — ลากแถบเลื่อนเพื่อแยกเลเยอร์ (Drag/Slider)

Create a playful interactive 3D web experience of a custom mechanical keyboard that users can pull apart layer by layer.

Tech: React Three Fiber + Drei + Framer Motion 3D (or GSAP) + Zustand for state.

Experience:
- The keyboard sits on a pastel desk scene viewed from a 3/4 angle.
- A large horizontal "explode" slider at the bottom controls separation from 0% to 100%: keycaps float up → switches lift out → plate → foam dampener → PCB → bottom case.
- Users can also click any single layer to isolate it; other layers fade to 15% opacity.
- Hovering a switch splits it further into its own mini-exploded view (stem, spring, top/bottom housing).
- Pressing real keyboard keys makes the matching 3D key press down with a sound effect (thock/clack toggle).
- A customizer panel lets users change keycap color theme and case color live.

Visual style: soft pastel palette, rounded UI, toy-like but clean, soft shadows, slight bouncy spring physics on every movement.

Requirements: instanced meshes for keycaps/switches for performance, mobile touch support, sound on/off toggle.

# 3. รองเท้าวิ่ง — คลิกจุด hotspot ดูวัสดุแต่ละชิ้น (Click & Explore)

Design an immersive 3D product-anatomy website for a fictional high-performance running shoe brand called "STRIDE LAB".

Tech: Three.js + GSAP + postprocessing (bloom, outline).

Experience:
- Free orbit camera around a floating running shoe in a minimal white gallery space with a reflective floor.
- Glowing hotspots appear on the shoe. Clicking a hotspot explodes only that region outward: outsole, midsole foam, carbon plate, heel counter, upper mesh, laces, insole.
- The selected part rotates into center focus with a cutaway showing internal structure (e.g., foam cell texture, plate curvature).
- A side panel slides in with material name, weight in grams, and an animated mini-chart (energy return, flexibility).
- "Explode All" button separates every component in a radial burst; "Assemble" brings them back with staggered timing.
- Background color subtly shifts to match the selected component's accent color.

Visual style: clean sports-tech aesthetic, white + neon lime accents, bold condensed sans-serif typography, crisp outlines on hover.

Requirements: all branding is original/fictional, keyboard navigation between hotspots, mobile tap support, lazy-load high-res textures.

# 4. เครื่องยนต์ไอพ่น — ผ่าครึ่งแบบ X-ray + เห็นการไหลของอากาศ (Cutaway / X-ray)

Build a technical, cinematic 3D web experience explaining how a turbofan jet engine works through an exploded and cutaway view.

Tech: Three.js + custom GLSL shaders + GSAP timeline + GPU particle system.

Experience:
- Intro: the engine is shown in a blueprint-style environment (dark navy grid, cyan wireframe lines) and transitions from wireframe to fully rendered metal.
- An "X-ray" lens follows the mouse cursor, revealing internal components inside a circular area via a clipping shader.
- A 5-stage timeline (Suck → Squeeze → Bang → Blow → Exhaust) drives the experience: at each stage the relevant section (fan, compressor, combustion chamber, turbine, nozzle) slides out along the engine's axis.
- Thousands of particles visualize airflow, changing color from cool blue to hot orange/white as they pass through compression and combustion.
- Toggle between "Exploded", "Cutaway (half section)", and "Assembled" modes.
- Annotation lines with technical labels draw themselves in like a CAD drawing.

Visual style: engineering blueprint meets sci-fi HUD, monospace typography, cyan/orange palette, heat-distortion shader at the exhaust.

Requirements: fallback to fewer particles on low-end devices, labels readable on mobile, performance monitor in dev mode.

# 5. ศาลาไม้ญี่ปุ่น — ประกอบโครงสร้างทีละชิ้นจากพื้นขึ้นไป (Build-up Assembly)

Create a meditative immersive 3D website that assembles a traditional Japanese wooden pavilion piece by piece, highlighting nail-free joinery.

Tech: React Three Fiber + Drei + GSAP + ambient audio (Howler.js).

Experience:
- Starts with an empty stone foundation in a misty bamboo garden at dawn.
- The user holds a "Build" button (or scrolls) to assemble: foundation stones → pillars → beams → interlocking joints → roof rafters → roof tiles → sliding shoji panels.
- Each joint is shown in a zoomed exploded view first: the two wooden pieces float apart, rotate to show their carved shapes, then slide together and lock.
- A time-of-day slider changes lighting from dawn to sunset to night (lanterns light up, shadows rotate).
- Users can click any finished joint to replay its locking animation and read its name and history.
- Falling leaves and soft wind sound react to the build progress.

Visual style: calm, natural, warm wood textures, washi-paper UI panels, elegant minimal Japanese-inspired typography, muted earth tones with soft volumetric fog.

Requirements: gentle easing everywhere (no fast motion), audio muted by default with toggle, optimized textures (KTX2), works smoothly on tablets.

# 6. เบอร์เกอร์ — ชั้นอาหารร่วงลงมาซ้อนกันด้วยฟิสิกส์ (Physics Stack)

Build a fun, appetizing 3D website for a fictional burger brand called "STACKD" where the burger explodes and rebuilds with real physics.

Tech: React Three Fiber + @react-three/rapier (physics) + GSAP + Howler.js.

Experience:
- Hero: a giant juicy burger slowly spins in the center on a bold colored background.
- On scroll or click, the burger bursts upward into floating layers: top bun with sesame seeds, lettuce, tomato slices, melted cheese, patty, onion rings, sauce, bottom bun.
- Each layer hovers with gentle idle motion; hovering one shows its name and a playful one-line description.
- "Build Your Own" mode: users click ingredients from a side menu and they drop from the sky with physics, bouncing and settling onto the stack. Sizzle and squish sound effects on landing.
- A live counter shows total layers and a silly "height in cm".
- "Smash" button collapses everything with a satisfying squash animation.

Visual style: bold pop colors (mustard yellow, ketchup red), chunky rounded typography, slightly stylized realistic food textures, steam particles rising from the patty.

Requirements: all branding fictional, cap physics objects for performance, touch support, sound toggle.

# 7. หัวใจมนุษย์ — ลอกชั้นเนื้อเยื่อพร้อมจังหวะเต้นจริง (Peel Layers + Live Pulse)

Create an educational immersive 3D website exploring the human heart through layered anatomical disassembly.

Tech: Three.js + custom shaders (dissolve/peel effect) + GSAP + Web Audio API.

Experience:
- A realistic heart beats continuously at center, synced with a low heartbeat sound and a pulsing glow.
- A vertical layer menu lets users peel away layers one by one with a dissolve shader: pericardium → myocardium muscle → coronary vessels → chambers (atria and ventricles) → valves.
- In exploded mode, the four chambers separate slightly so users can see inside, with valves opening and closing in time with the beat.
- Animated blood-flow particles show the circulation path: blue (deoxygenated) entering, red (oxygenated) leaving. Arrows trace the path step by step.
- A BPM slider (40–180) changes heart rate; the animation, sound and particle speed update live, with labels like "Resting", "Jogging", "Sprinting".
- Clicking a part opens a clean info card with its function in simple language.

Visual style: medical-education clean, white/soft gray background, deep red and blue accents, semi-realistic (not gory) materials with subsurface-scattering look.

Requirements: avoid graphic or bloody visuals, accessible color contrast, readable on tablets for classroom use, captions for audio.

# 8. กล้องฟิล์ม — แตกชิ้นแล้วจัดเรียงแบบ Knolling บนโต๊ะ (3D → Flat-lay)

Design an aesthetic 3D web experience of a vintage 35mm film camera that disassembles into a perfectly organized knolling flat-lay.

Tech: Three.js + GSAP + postprocessing (film grain, vignette, chromatic aberration).

Experience:
- Opens with the assembled camera on a wooden desk, warm afternoon window light, camera viewed at eye level.
- On click "Disassemble", the camera tilts up to a top-down view while every part lifts, rotates flat and slides into a neat grid on the desk: lens elements, aperture blades, shutter, mirror box, prism, film spool, body shell, screws, dials.
- Parts are arranged by size with equal spacing and right angles, like a professional knolling photo.
- Hovering a part raises it slightly with a soft shadow and shows a handwritten-style label tag.
- Clicking the lens explodes it further into its individual glass elements, showing light rays refracting through them.
- A "Shutter" button takes a fake photo: screen flash, shutter sound, and a polaroid-style snapshot of the current view slides out that users can download.

Visual style: analog nostalgia, warm tones, film grain, cream paper labels, typewriter font for details.

Requirements: smooth camera transition between perspective and top-down, generic unbranded camera design, mobile-friendly grid layout.

# 9. โดรน — ประกอบเองแล้วบินชมเมืองแบบสมจริง (Realistic Assembly + City Flight)

Build a photorealistic 3D web experience where users assemble a professional camera drone from real-looking parts, then fly it over a bright, realistic city in daylight with believable flight physics.

Tech: React Three Fiber + Drei + Rapier physics + postprocessing + Howler.js. For the city, use photorealistic 3D city tiles (e.g., CesiumJS / 3d-tiles-renderer with a photogrammetry tileset) or a high-detail PBR city model with LOD streaming.

Assembly (realism):
- Set in a bright, clean drone workshop with daylight from large windows (HDRI lighting, soft realistic shadows, ambient occlusion).
- Parts are modeled with real PBR materials: carbon-fiber frame with visible weave, brushed aluminum motors, matte plastic propellers, battery with label details, glass camera lens with reflections, small screws and cable connectors.
- Users drag parts into place; parts align with a short precise "seat" animation and a subtle mechanical click sound (no cartoon effects). Screws can be tightened with a small rotate animation.
- Exploded view shows all components floating in line with thin leader lines and technical labels (name, material, weight in grams).
- After assembly: a pre-flight check (battery level, GPS signal, calibration) in a realistic drone-controller style HUD.

Flight (realism):
- Physics-based flight: thrust, inertia, gravity, drag, momentum. The drone tilts forward to accelerate, banks into turns, drifts slightly when stopping, and hovers with tiny natural wobble.
- Light wind that pushes the drone gently and changes over time; stronger gusts between tall buildings.
- Propeller motion blur, realistic motor hum whose pitch changes with throttle, and wind noise increasing with speed.
- Camera modes: chase cam behind the drone, and FPV/gimbal view with a stabilized horizon and real camera HUD (altitude, speed, distance, battery, timer).
- Battery drains during flight; a "Return Home" button flies the drone back and lands it automatically.

City (bright and realistic):
- Midday sunny city with clear blue sky, volumetric soft clouds, atmospheric haze in the distance, reflective glass towers, moving traffic on roads, trees swaying lightly, a river with boats.
- Real-time sun position with accurate shadows; optional time slider from morning to golden hour (stays bright, no night).
- Points of interest marked with subtle floating markers; flying close shows a short info card.
- Photo Mode: freeze, adjust exposure, take a high-resolution screenshot from the drone camera and download it.

Visual style: cinematic and realistic like a professional drone commercial, natural color grading, slight lens effects (bloom on highlights, subtle depth of field in photo mode), minimal clean white UI.

Requirements: collision with buildings and ground (with a crash/recovery animation), altitude limit, gamepad + keyboard + on-screen dual joystick on mobile, adaptive quality (auto-reduce shadows/resolution on weaker devices), streaming LOD for the city so it loads quickly.

# 10. ปืนพก 9mm — จำลองการถอดประกอบเพื่อทำความสะอาด (Field Strip Simulator)

Create a realistic, safety-focused 3D web simulator that teaches basic field stripping and reassembly of a generic, unbranded 9mm semi-automatic pistol, as used for routine cleaning and maintenance.

Tech: Three.js (or React Three Fiber) + GSAP timeline + Drei + postprocessing (subtle ambient occlusion).

Experience:
- Opens on a clean gun-cleaning mat in a bright, well-lit workshop. The assembled pistol rests on the mat beside a cleaning kit.
- Step 1 is always a mandatory Safety Check before anything else can be clicked: remove the magazine, lock the slide back, visually confirm an empty chamber. Each action animates and must be confirmed by the user.
- Then a step-by-step guided disassembly into the main field-strip components only: magazine, slide, barrel, recoil spring assembly, frame. Each part lifts off and lays itself neatly on the mat with a label.
- An "Exploded View" toggle floats all main parts in line above the mat so users can rotate and inspect them, with clear part names and a one-sentence role for each.
- A cleaning mini-step highlights which areas get wiped and lubricated (brush and cloth animations), shown in a general, non-technical way.
- Reassembly mode: users perform steps in reverse order. Correct steps snap together; wrong order shows a hint. A final function check animation confirms the slide moves correctly.
- Progress tracker on the side, with a checklist of completed steps and a replay button for any step.

Visual style: clean instructional manual aesthetic, bright neutral lighting, matte dark-gray metal and polymer materials on a light-gray mat, orange highlight for the active part, sans-serif UI with numbered step cards.

Requirements: generic fictional design with no real brand names or logos; stay at the level of basic user field stripping only (no internal fire-control parts, no measurements or tolerances, no modifications); show a safety reminder banner on the first screen; mobile and tablet friendly; keyboard navigation through steps.