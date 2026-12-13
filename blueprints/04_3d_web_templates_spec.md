# PROJECT SPEC 04: Forge3D Web Templates (Global Passive Income)
> **แพ็กหน้า Landing Page 3D Interactive สำเร็จรูปขายฝรั่งบน Gumroad / LemonSqueezy (ต้นทุน ฿0/เดือน · ไม่ต้องดูแลเซิร์ฟเวอร์)**

---

## 1. ภาพรวมสินค้า (Product Overview)
นำเทคโนโลยีหน้า Landing Page 3D ระดับ Luxury ที่คุณสร้างไว้แล้วใน `forge3d-studio` มาทำความสะอาดและแพ็กเป็น **React + Vite + Three.js + Framer Motion Template สำเร็จรูป** สำหรับ Startup, Agency และแบรนด์สินค้าที่อยากได้หน้าเว็บเปิดตัวสินค้า 3D สไตล์ Apple / Linear:
- **Scroll-Driven 3D Camera Choreography:** เลื่อนหน้าจอแล้วกล้องหมุนโชว์สินค้า 3D แบบนุ่มนวล 60fps
- **Interactive Exploded View Slider:** เลื่อนแยกชิ้นส่วนสินค้า 3D ดูรายละเอียดข้างในได้จริง
- **Particle-to-Solid PBR Reveal:** เอฟเฟกต์อนุภาคประกอบร่างเป็นสินค้า 3D สมจริง
- **1-File Config (`src/siteConfig.ts`):** ลูกค้าซื้อไปแค่เปลี่ยนลิงก์ไฟล์ `.GLB`, ชื่อสินค้า, สีธีม ในไฟล์เดียวใช้งานได้ทันทีภายใน 5 นาที!

---

## 2. กลุ่มลูกค้า & โมเดลรายได้ (Monetization)
- **กลุ่มเป้าหมาย:** Web Developer, Design Agency, Hardware/Tech Startup, 3D Artist ทั่วโลก
- **ช่องทางขาย:** **Gumroad** และ **LemonSqueezy** (สมัครฟรี หักค่าธรรมเนียมเฉพาะตอนขายได้ และจัดการภาษีต่างประเทศให้หมด!)
- **ราคาขาย:**
  - **Personal License:** `$29` (~฿1,000) — สำหรับเว็บส่วนตัว / Portfolio 1 เว็บ
  - **Agency / Commercial License:** `$79` (~฿2,700) — ใช้ทำเว็บให้ลูกค้าได้ไม่จำกัด
  - **Bundle (3 Templates):** `$99` (~฿3,400)
- **โบนัส:** มักมีลูกค้าต่างชาติทักมาจ้างปรับแต่งเว็บให้แบรนด์เขาเพิ่ม (Freelance งานละ `$300–$1,500`)

---

## 3. สิ่งที่ต้องมีในแพ็กสินค้า (Deliverables)
1. **Source Code สะอาดพร้อม Build:** React 19 + TypeScript + Vite + Tailwind CSS v4 + Three.js + Framer Motion (ไม่มี Backend ซับซ้อน รัน `npm install && npm run dev` ติดทันที)
2. **3 ธีมสีสำเร็จรูปในตัว:**
   - `Void Acid` (ดำ + เขียวมะนาว — สไตล์ Tech / Gaming)
   - `Obsidian Gold` (ดำ + ทอง — สไตล์ นาฬิกา / เครื่องประดับ / สกินแคร์หรู)
   - `Arctic Minimal` (ขาว + เทาเงิน — สไตล์ Apple / Hardware)
3. **4 โมเดล `.GLB` ตัวอย่างลิขสิทธิ์ฟรี (CC0 / Khronos)** พร้อมใช้งานทันที
4. **Live Demo Site** โฮสต์ฟรีบน Vercel ให้ลูกค้าลองกดเล่นก่อนซื้อ
5. **คู่มือ `README.md` ภาษาอังกฤษแบบละเอียด** (สอนวิธีเปลี่ยนโมเดล `.GLB`, เปลี่ยนสี, Deploy ขึ้น Vercel/Netlify ใน 3 นาที)
6. **ภาพปก Gumroad (1280×720) + วิดีโอ Demo 30 วินาที**

---

## 4. แผนทำแพ็กขายให้จบใน 7–10 วัน
- **วันที่ 1–3:** แยกหน้า `LandingPage.tsx` + `ParticleScene.tsx` + `particleShapes.ts` ออกจาก `forge3d-studio` มาใส่โฟลเดอร์ใหม่ `d:\indie-projects\forge3d-templates` ตัดโค้ด API/DB ออกให้เหลือ Static Frontend ล้วนๆ
- **วันที่ 4–5:** ย้ายข้อความ, สีธีม, รายการ Chapter และไฟล์ `.GLB` ทั้งหมดไปไว้ในไฟล์เดียว `src/siteConfig.ts` + เพิ่มปุ่มสลับ 3 ธีมสี
- **วันที่ 6:** ทดสอบ Responsive มือถือ + Lighthouse Performance + เขียน `README.md` ภาษาอังกฤษ
- **วันที่ 7:** Deploy Live Demo ขึ้น **Vercel ฟรี**
- **วันที่ 8–9:** ใช้ skill `banner-design` + `brand` ทำปก Gumroad สวยๆ + อัดวิดีโอหน้าจอ 30 วินาที
- **วันที่ 10:** ลงขายบน **Gumroad / LemonSqueezy** → แชร์ Live Demo ลง **X (Twitter), Reddit (`r/threejs`, `r/webdev`), Product Hunt, Indie Hackers**!

---

## 5. Skills ที่ใช้
- `interactive-3d-showcase`, `threejs-performance`, `futuristic-framer-motion`, `design-system`, `banner-design`, `brand`

---

## 6. Prompt พร้อมก๊อปไปเริ่มสร้างในโฟลเดอร์ใหม่
> *"อ่านไฟล์ `04_3d_web_templates_spec.md` และใช้ skill `interactive-3d-showcase` + `design-system` ช่วยแยกหน้า Landing 3D Showcase + Exploded View + Particle Reveal จาก `forge3d-studio` มาทำเป็น Static React + Vite + Three.js Template ที่ตั้งค่าทุกอย่างได้จากไฟล์ `src/siteConfig.ts` ไฟล์เดียว พร้อมรองรับ 3 ธีมสี (Void Acid, Obsidian Gold, Arctic Minimal)"*
