# PROJECT SPEC 03: HoloCard 3D
> **การ์ดนามบัตร & Link-in-Bio แบบ 3D โฮโลแกรมสะท้อนแสง (Zero-GPU · ต้นทุน ฿0/เดือน · จบ MVP ใน 7 วัน)**

---

## 1. ภาพรวมสินค้า (Product Overview)
Link-in-Bio ยุคใหม่ (แทน Linktree แบบเรียบๆ) ที่เปิดลิงก์ `holocard.app/@username` ขึ้นมาแล้วเป็น **การ์ด 3D สะท้อนแสงโฮโลแกรมสุดพรีเมียม** เอียงตามเมาส์หรือการขยับมือถือ (Gyroscope) และคลิก **พลิกหน้า-หลัง (3D Flip)** ได้:
- **ด้านหน้าการ์ด:** รูปโปรไฟล์, ชื่อ, ตำแหน่ง/ยศ, Badge ยืนยันตัวตน, เอฟเฟกต์โฮโลแกรมสีรุ้ง/โลหะดำ
- **ด้านหลังการ์ด:** ปุ่มลิงก์โซเชียลทั้งหมด (TikTok, IG, YouTube, Portfolio, Line) + **QR Code PromptPay รับทิป/รับโอนเงิน** ในตัว!

---

## 2. กลุ่มลูกค้า & โมเดลรายได้ (Monetization)
- **กลุ่มเป้าหมาย:** ครีเอเตอร์ TikTok/IG, ฟรีแลนซ์, นักออกแบบ, โปรแกรมเมอร์, สตรีมเมอร์, เจ้าของธุรกิจยุคใหม่
- **Free Plan:**
  - ลิงก์ส่วนตัว `@username` + ใส่ได้สูงสุด 5 ลิงก์
  - การ์ด 2 แบบพื้นฐาน (`Obsidian Matte`, `Frosted Glass`)
  - มีปุ่มเล็กๆ ด้านล่าง *"สร้างการ์ด 3D ฟรีที่ HoloCard"* (สร้าง Viral Loop ฟรี!)
- **Pro Lifetime (฿149 จ่ายครั้งเดียวจบ!):**
  - ปลดล็อกการ์ด 3D พิเศษ 5 แบบ (`Holographic Rainbow Foil`, `Liquid Gold`, `Cyber Acid Neon`, `Shadow Monarch Aura`, `Brushed Titanium`)
  - ใส่ลิงก์ได้ไม่จำกัด + ใส่ QR PromptPay หลังการ์ด + ลบลายน้ำ + ดูยอดคลิกลิงก์

---

## 3. Tech Stack (ต้นทุน ฿0/เดือน)
- **Frontend:** React 19 + Vite + TypeScript + Three.js (`ShaderMaterial` สำหรับ Holographic Rainbow Foil + `MeshPhysicalMaterial` Clearcoat/Iridescence) + `framer-motion`
- **Mobile Gyroscope:** ใช้ `DeviceOrientationEvent` ให้การ์ดเอียงตามองศาการจับมือถือจริง
- **Backend / DB:** Vercel Serverless + Neon PostgreSQL Free Tier
- **Auth & Payment:** Google Sign-In + PromptPay QR (฿149)

---

## 4. โครงสร้างฐานข้อมูล (Neon PostgreSQL Schema)
```sql
CREATE TABLE profiles (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE NOT NULL,
  username TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  role_title TEXT DEFAULT '',
  bio TEXT DEFAULT '',
  avatar_url TEXT,
  card_style TEXT DEFAULT 'obsidian_matte',
  promptpay_id TEXT DEFAULT '',
  is_pro BOOLEAN DEFAULT FALSE,
  views_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE profile_links (
  id TEXT PRIMARY KEY,
  profile_id TEXT REFERENCES profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  url TEXT NOT NULL,
  icon TEXT DEFAULT 'link',
  clicks_count INTEGER DEFAULT 0,
  sort_order INTEGER DEFAULT 0
);
```

---

## 5. แผนสร้าง MVP ให้จบใน 7 วัน
- **วันที่ 1–2:** สร้าง **3D Holographic Card Component** ด้วย Three.js (รองรับเอียงตามเมาส์ + มือถือ + คลิกพลิกหน้า-หลัง + Shader โฮโลแกรมสีรุ้ง)
- **วันที่ 3:** สร้างหน้า **Card Editor** (พิมพ์ชื่อ/เพิ่มลิงก์/เปลี่ยนลายการ์ด แล้วเห็นผลแบบ Real-time ข้างๆ กัน)
- **วันที่ 4:** สร้างหน้า **Public Profile (`/@username`)** โหลดไว เปิดในมือถือลื่น 60fps + นับยอด View & Click
- **วันที่ 5:** เชื่อม **Google Login + Neon PostgreSQL**
- **วันที่ 6:** ใส่ **PromptPay QR ฿149** ปลดล็อก Pro Lifetime + ฟีเจอร์ QR รับทิปหลังการ์ด
- **วันที่ 7:** Deploy บน **Vercel** → เอาลิงก์การ์ดตัวเองไปแปะใน Bio + อัดคลิปหมุนการ์ดลง TikTok!

---

## 6. Skills ที่ใช้
- `threejs-shaders`, `threejs-materials`, `threejs-lighting`, `futuristic-framer-motion`, `ui-ux-pro-max`, `brand`

---

## 7. Prompt พร้อมก๊อปไปเริ่มสร้างในโฟลเดอร์ใหม่
> *"อ่านไฟล์ `03_holocard_3d_spec.md` และใช้ skill `threejs-shaders`, `threejs-materials`, `futuristic-framer-motion` สร้างโปรเจค `holocard-3d` (React + Vite + Three.js + Tailwind) ที่มีตัวแก้ไขการ์ดนามบัตร 3D โฮโลแกรมแบบ Real-time เอียงตามเมาส์ พลิกหน้า-หลังได้ และเลือกวัสดุการ์ดได้ 5 แบบ"*
