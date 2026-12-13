# คู่มือคลัง Skills ทั้งหมดที่ติดตั้งไว้ (Antigravity Skills Inventory)

เอกสารนี้รวบรวม **Skills ทั้งหมด** ที่ติดตั้งไว้ในเครื่องของคุณ เพื่อให้หยิบไปใช้พัฒนาโปรเจคใหม่ๆ ได้ทันทีโดยไม่ต้องเสียเวลาหาหรือติดตั้งซ้ำ

---

## 1. Global Skills (ใช้งานได้ทันทีใน **ทุกโปรเจคใหม่** อัตโนมัติ!)

ตำแหน่งที่เก็บ: `C:\Users\Asus\.gemini\config\skills\`

| ลำดับ | ชื่อ Skill | ความสามารถหลัก | เหมาะกับงานแบบไหน |
| :---: | :--- | :--- | :--- |
| 1 | **`ui-ux-pro-max`** | คลัง UI/UX Intelligence ระดับโปร (80 สไตล์, 194 พาเลตต์สี, 74 คู่ฟอนต์, 141 UX Guidelines, 20 GSAP Presets, 23 Tech Stacks) | ออกแบบหน้าเว็บ/แอปให้สวยระดับพรีเมียมตั้งแต่เริ่มโปรเจค |
| 2 | **`futuristic-framer-motion`** | แอนิเมชัน React แบบล้ำสมัยด้วย `framer-motion` (`layoutId` gliding pills, spring blur-unfold drawers, magnetic hover/tap, luminous shimmer, z-index layering) | ทำ UI ให้ลื่น นุ่ม มีฟิสิกส์ตอบสนองทุกการกด |
| 3 | **`ui-motion-craft`** | ขัดเกลา Micro-interactions, glassmorphic drawers/popovers, collision-free floating toolbars, ธีม Void + Acid Lime + Violet | ปรับความเนียนของปุ่ม/แถบเครื่องมือ/Modal ไม่ให้ทับซ้อนกัน |
| 4 | **`interactive-3d-showcase`** | ออกแบบหน้าเว็บ 3D Product Showcase, Scroll-driven Exploded View, HDRI PBR, Hotspots และ Camera Choreography 60fps | ทำหน้า Landing Page 3D, เว็บ Mockup สินค้า 3D, Portfolio 3D |
| 5 | **`ui-styling`** | สร้าง UI สวยงามและเข้าถึงง่ายด้วย shadcn/ui (Radix UI + Tailwind CSS) + Dark Mode & Component Patterns | วางโครง UI ระบบ Dashboard, Form, Modal, Table, Card |
| 6 | **`design-system`** | ออกแบบ Token 3 ชั้น (Primitive → Semantic → Component), CSS Variables, Spacing/Typography Scale | ทำ Design System ที่เป็นระเบียบ ขายต่อเป็น UI Kit/Template ได้ |
| 7 | **`design`** | ครอบคลุมงานออกแบบภาพรวม (Brand Identity, โลโก้, Mockups, Social Photos, HTML Presentations) | ทำภาพโปรโมตสินค้า, โลโก้โปรเจค, ภาพลง TikTok/IG/Gumroad |
| 8 | **`brand`** | วางโทนเสียงแบรนด์ (Brand Voice), Visual Identity, Messaging & Style Guide | ตั้งชื่อแบรนด์, วางจุดขาย, เขียนคำโฆษณาหน้า Landing Page |
| 9 | **`banner-design`** | ออกแบบแบนเนอร์สำหรับเว็บไซต์, โฆษณา, Facebook, YouTube, Instagram, Gumroad Cover | ทำปกสินค้าขายบน Gumroad / แบนเนอร์โปรโมตโปรเจค |
| 10 | **`slides`** | สร้างพรีเซนเทชัน HTML + Chart.js พร้อม Copywriting Formula | ทำ Pitch Deck เสนอลูกค้าหรือสปอนเซอร์ |

---

## 2. Workspace Skills (ชุด Three.js ครบเครื่อง 15 ตัว อยู่ในโปรเจคนี้)

ตำแหน่งที่เก็บ: `d:\indie-projects\forge3d-studio\.agents\skills\`

| หมวดหมู่ | ชื่อ Skill | ใช้ทำอะไร |
| :--- | :--- | :--- |
| **Core 3D** | `threejs-fundamentals` | ตั้งค่า Scene, Camera, Renderer, Tone Mapping, Resize, Cleanup |
| **Core 3D** | `threejs-geometry` | สร้างรูปทรง 3D, Custom Buffers, Instancing, Point Clouds, 3D Text |
| **Core 3D** | `threejs-materials` | ตั้งค่า PBR Material, Metallic/Roughness, Clearcoat, Transmission (แก้ว/ใส) |
| **Core 3D** | `threejs-textures` | จัดการรูปภาพ/UV Mapping/ฉลากสินค้าบนโมเดล 3D, CanvasTexture, HDR, KTX2 |
| **Core 3D** | `threejs-lighting` | จัดแสง Studio HDRI, Shadow Maps, Environment Reflections ให้ดูสมจริง |
| **Animation & FX** | `threejs-animation` | Keyframe, Skeletal Rig, Morph Targets, Procedural Motion |
| **Animation & FX** | `threejs-shaders` | เขียน Custom GLSL / TSL Shaders (เช่น เอฟเฟกต์โฮโลแกรม, ออร่า, น้ำ, กระจก) |
| **Animation & FX** | `threejs-postprocessing` | Bloom, Depth of Field, Ambient Occlusion, Color Grading |
| **Interaction & Assets** | `threejs-interaction` | Raycasting คลิกเลือกชิ้นส่วน 3D, OrbitControls, Drag/Hover/Transform Gizmos |
| **Interaction & Assets** | `threejs-loaders` | โหลด `.GLB`/`.GLTF` (Draco, Meshopt, KTX2), Progress, Caching, Disposal |
| **Interaction & Assets** | `threejs-asset-pipeline` | บีบอัดไฟล์ `.GLB` ด้วย `gltf-transform` ให้เว็บโหลดไวสุดๆ |
| **React & Speed** | `threejs-react-three-fiber` | เขียน Three.js ร่วมกับ React Three Fiber (`@react-three/fiber` + `drei`) |
| **React & Speed** | `threejs-performance` | วัด FPS, ลด Draw Calls, Merge/Instancing/LOD ให้ลื่น 60fps แม้บนมือถือ |
| **Showcase & Motion** | `interactive-3d-showcase` | (มีใน Global ด้วย) สร้าง 3D Product Showcase & Exploded View |
| **Showcase & Motion** | `ui-motion-craft` | (มีใน Global ด้วย) ขัดเกลา UI Motion และ Layout |

---

## 3. วิธีคัดลอกชุด Three.js ไปใช้ในโปรเจคใหม่ (1 คำสั่งจบ!)

ถ้าเปิดโปรเจคใหม่แล้วอยากให้ชุด Three.js ทั้ง 13 ตัวใช้งานได้ใน **ทุกโปรเจคอัตโนมัติ** แค่รันคำสั่งนี้ใน PowerShell ครั้งเดียว:

```powershell
Copy-Item -Path "d:\indie-projects\forge3d-studio\.agents\skills\threejs-*" -Destination "C:\Users\Asus\.gemini\config\skills\" -Recurse -Force
```

---

## 4. ตัวอย่าง Prompt สำหรับเรียกใช้ Skill ในโปรเจคใหม่

เวลาเปิดแชตในโปรเจคใหม่ แค่พิมพ์สั่งแบบนี้ AI จะโหลด Skill ที่เกี่ยวข้องมาใช้ให้ทันที:

- **เริ่มออกแบบ UI ระดับโปร:**
  > *"ใช้ skill `ui-ux-pro-max` และ `design-system` ช่วยออกแบบหน้า Landing Page + Dashboard สำหรับเว็บ Mockup 3D สไตล์ Luxury Dark Glass"*
- **เพิ่มแอนิเมชันลื่นๆ เหมือนแอปอนาคต:**
  > *"ใช้ skill `futuristic-framer-motion` และ `ui-motion-craft` เพิ่ม spring transition, layoutId pill และ hover shimmer ให้ทุกปุ่มและ drawer"*
- **ทำเว็บแปะฉลากสินค้าลงโมเดล 3D:**
  > *"ใช้ skill `threejs-materials`, `threejs-textures` และ `threejs-lighting` สร้างตัวแปะฉลาก PNG ลงบนขวด 3D พร้อมจัดแสงสตูดิโอ HDRI และปุ่ม Export PNG 4K"*
- **ทำปกขาย Template บน Gumroad / แบนเนอร์โปรโมต:**
  > *"ใช้ skill `banner-design` และ `brand` ช่วยออกแบบหน้าปกสินค้า Gumroad ขนาด 1280x720 และข้อความขายสินค้า"*

---

## 5. คลังโค้ดพร้อมยกไปใช้ต่อจาก `forge3d-studio`

ไฟล์คุณภาพสูงที่คุณทำเสร็จแล้วในโปรเจคนี้ สามารถก๊อปไปใช้ในโปรเจคใหม่ได้ทันที:

| ไฟล์ในโปรเจคนี้ | สิ่งที่ยกไปใช้ต่อได้ทันที |
| :--- | :--- |
| `src/components/LandingPage.tsx` + `src/components/ParticleScene.tsx` | 3D PBR Showcase + Exploded View + Particle-to-Solid Reveal |
| `src/components/TeamModal.tsx` + `src/index.css` (`solo-*`) | UI ธีม Solo Leveling `[ SYSTEM · STATUS ]` + ออร่าเงาม่วงดำ + Rank/XP Bar |
| `src/components/GeneratingOverlay.tsx` | 3D Particle Cube Loading Overlay สวยๆ |
| `src/components/AuthModal.tsx` + `server/authStore.mjs` | ระบบ Login Google OAuth 2.0 + Gmail OTP 6 หลัก + PostgreSQL |
| `server/billingStore.mjs` + `src/components/BillingModal.tsx` | ระบบสร้าง **Thai PromptPay EMVCo QR Code** + เครดิต/แพ็กเกจ + PostgreSQL |
| `server/db.mjs` + `db/schema.sql` | โครงฐานข้อมูล Neon PostgreSQL พร้อม Fallback ลง Local JSON |
