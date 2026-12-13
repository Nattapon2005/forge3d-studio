# PROJECT SPEC 02: Mockup3D TH
> **เว็บแปะฉลากสินค้า 3D สำหรับเจ้าของแบรนด์ & แม่ค้าออนไลน์ไทย (Zero-GPU · ต้นทุน ฿0/เดือน · จบ MVP ใน 10–14 วัน)**

---

## 1. ภาพรวมสินค้า (Product Overview)
เว็บสตูดิโอ 3D ออนไลน์ที่ให้เจ้าของแบรนด์ครีม/เซรั่ม/กาแฟ/อาหารเสริม/กราฟิก แค่ **อัปโหลดไฟล์ฉลากหรือโลโก้ (PNG/JPG)** → ระบบแปะลงบน **โมเดลสินค้า 3D สมจริง** ทันทีบนเบราว์เซอร์ (Three.js 100% ไม่ต้องใช้ GPU Server!) → ปรับสีขวด/สีฝา/แสงสตูดิโอ → กด **Export ภาพ 4K PNG** หรือ **คลิปหมุน 360° (6 วินาที 60fps)** เอาไปลง Shopee / Lazada / TikTok / ยิงแอดได้เลย

---

## 2. กลุ่มลูกค้า & โมเดลรายได้ (Monetization)
- **กลุ่มเป้าหมาย:** เจ้าของแบรนด์สกินแคร์/เครื่องสำอาง/อาหารเสริม, ร้านกาแฟ, แม่ค้าออนไลน์, ฟรีแลนซ์กราฟิกออกแบบฉลาก
- **Free Plan:**
  - ลองใช้โมเดล 3D และอัปโหลดฉลากได้ฟรีไม่อั้น
  - Export ภาพ 720p (ติดลายน้ำ `Mockup3D.th`)
- **Pay-per-Export (PromptPay QR — ขายง่ายที่สุดในไทย!):**
  - **฿49:** ได้ 5 เครดิต (Export ภาพ 4K ไร้ลายน้ำ หรือ คลิปหมุน 360° ได้ 5 ครั้ง)
  - **฿129:** ได้ 20 เครดิต (คุ้มสุดสำหรับฟรีแลนซ์)
- **Brand Pro (รายเดือน):**
  - **฿199/เดือน:** Export 4K & 360° Video ไม่จำกัด + ปลดล็อกทุกโมเดลสินค้า + ทุกฉากแสงสตูดิโอ + พื้นหลังโปร่งใส

---

## 3. คลังโมเดลสินค้า 3D ชุดแรก (MVP 6 ชิ้น — ปั้นใน Blender ครั้งเดียวจบ!)
แต่ละชิ้นเซฟเป็น `.GLB` ขนาดเล็ก (< 300 KB) โดยตั้งชื่อ Material ให้ตรงมาตรฐานเดียวกันทั้งเว็บ:
- `MAT_BODY` → ตัวขวด/กระปุก (เปลี่ยนสี, Roughness, Metalness, Glass Transmission ได้)
- `MAT_CAP` → ฝา/หัวปั๊ม/หัวดรอปเปอร์ (ขาวด้าน, ดำด้าน, ทองเงา, เงินโครเมียม, โรสโกลด์)
- `MAT_LABEL` → แผ่นฉลากที่กาง UV แบบ Cylindrical/Planar เรียบเป๊ะ (รับ `CanvasTexture` จากรูปที่ลูกค้าอัปโหลด)

| ลำดับ | โมเดลสินค้า | กลุ่มลูกค้าหลักในไทย |
| :---: | :--- | :--- |
| 1 | **ขวดเซรั่มหัวดรอปเปอร์ (30ml)** | แบรนด์สกินแคร์ / เซรั่ม (ขายดีอันดับ 1!) |
| 2 | **กระปุกครีมฝาเกลียว (50g)** | แบรนด์ครีมทาหน้า / ครีมบำรุง |
| 3 | **แก้วกาแฟเย็นพร้อมฝาโดม (16oz)** | คาเฟ่ / ร้านชานม / แบรนด์กาแฟ |
| 4 | **ถุงซิปล็อก / ถุงเมล็ดกาแฟ (Stand-up Pouch)** | ขนม / กาแฟ / อาหารเสริม / ผงชง |
| 5 | **กล่องบรรจุภัณฑ์ (Product Box)** | กล่องครีม / กล่องสบู่ / กล่องอาหารเสริม |
| 6 | **กระป๋องเครื่องดื่ม (330ml Can)** | เครื่องดื่มชูกำลัง / น้ำผลไม้ / โซดา |

---

## 4. Tech Stack (ต้นทุน ฿0/เดือน)
- **3D Engine:** Three.js (`GLTFLoader`, `PMREMGenerator` HDRI Studio Lighting, `CanvasTexture` สำหรับแปะฉลาก, `ACESFilmicToneMapping`)
- **4K Image Export:** ขยาย `WebGLRenderer.setSize(3840, 2160)` ชั่วคราว 1 เฟรม → `canvas.toDataURL('image/png')` → คืนขนาดเดิม (เร็ว < 1 วินาทีบนเครื่องลูกค้า!)
- **360° Video Export:** หมุนโมเดลครบ 360° ใน 6 วินาที พร้อมบันทึกผ่าน `canvas.captureStream(60)` + `MediaRecorder` (ได้ไฟล์ `.webm` / `.mp4` ทันที ไม่ใช้เซิร์ฟเวอร์!)
- **Frontend:** React 19 + Vite + TypeScript + Tailwind CSS v4 + `framer-motion`
- **Backend / DB / Payment:** Vercel + Neon PostgreSQL + Google Auth + PromptPay QR (ยกมาจาก `forge3d-studio`)

---

## 5. แผนสร้าง MVP ให้จบใน 10–14 วัน
- **วันที่ 1–3 (Blender Assets):** ปั้นและกาง UV ฉลากโมเดลสินค้า 6 ชิ้นใน Blender → Export `.GLB` บีบอัดด้วย `gltf-transform`
- **วันที่ 4–5 (3D Studio Core):** สร้างหน้า Studio โหลด `.GLB` + ระบบลากวางรูปฉลาก PNG → แปะลง `MAT_LABEL` แบบ Real-time พร้อมปุ่มปรับ Scale / Offset X-Y / สีพื้นหลังฉลาก
- **วันที่ 6–7 (Material & Studio Lighting):** ทำแถบปรับวัสดุ `MAT_BODY` (แก้วใส, พลาสติกด้าน, เงา) + `MAT_CAP` (ทอง, เงิน, ดำ, ขาว) + 5 Preset แสงสตูดิโอ + ปุ่มเลือกพื้นหลังใส
- **วันที่ 8–9 (Export Engine):** ทำระบบ Export ภาพ **4K PNG** (ฟรีติดลายน้ำ / Pro ไร้ลายน้ำ) + อัด **คลิปหมุน 360°**
- **วันที่ 10–12 (Auth + PromptPay + Launch):** ต่อ Google Login + PromptPay QR (฿49 / ฿129 / ฿199) + Neon DB → Deploy บน Vercel ฟรี → ทำคลิป TikTok & โพสต์กลุ่มเจ้าของแบรนด์ไทย!

---

## 6. ไฟล์ที่ยกมาจาก `forge3d-studio` & Skills ที่ต้องใช้
- **ไฟล์ก๊อปมาใช้ได้เลย:**
  - `src/components/AuthModal.tsx` + `server/authStore.mjs`
  - `server/billingStore.mjs` + `src/components/BillingModal.tsx` (PromptPay QR + ระบบเครดิต)
  - `server/db.mjs` (Neon PostgreSQL)
- **Skills ที่ใช้:** `threejs-textures`, `threejs-materials`, `threejs-lighting`, `threejs-loaders`, `threejs-asset-pipeline`, `interactive-3d-showcase`, `ui-ux-pro-max`, `futuristic-framer-motion`

---

## 7. Prompt พร้อมก๊อปไปเริ่มสร้างในโฟลเดอร์ใหม่
> *"อ่านไฟล์ `02_mockup3d_th_spec.md` และใช้ skill `threejs-materials`, `threejs-textures`, `threejs-lighting` + `ui-ux-pro-max` สร้างโปรเจค `mockup3d-th` (React + Vite + Three.js + Tailwind) โดยมีโมเดลขวดเซรั่ม 3D ตัวอย่างที่แยก MAT_BODY / MAT_CAP / MAT_LABEL ให้ผู้ใช้อัปโหลดรูป PNG มาแปะเป็นฉลากบนขวดได้จริง เปลี่ยนสีขวด/ฝาได้ และกด Export ภาพ PNG 4K + คลิปหมุน 360° ได้ทันที"*
