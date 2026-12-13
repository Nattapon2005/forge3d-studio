# PROJECT SPEC 01: Hunter System (`[ SYSTEM ]`)
> **แอปพัฒนาตัวเอง / จดภารกิจประจำวัน ธีม Solo Leveling (Zero-GPU · ต้นทุน ฿0/เดือน · จบ MVP ใน 7 วัน)**

---

## 1. ภาพรวมสินค้า (Product Overview)
เว็บแอป + แอปมือถือ (PWA ติดตั้งลงหน้าจอ iOS/Android ได้) ที่เปลี่ยนการจด To-do / Habit Tracker ธรรมดา ให้กลายเป็นหน้าต่าง **`[ SYSTEM · DAILY QUEST ]`** เหมือนหลุดเข้าไปในอนิเมะ Solo Leveling:
- ทำภารกิจประจำวันเสร็จ → ได้ **XP + อัปเลเวล + เลื่อนแรงก์ (`E → D → C → B → A → S → SHADOW MONARCH`)**
- ค่าพลัง 4 ด้าน (**STR / INT / AGI / VIT**) เติบโตจริงตามประเภทภารกิจที่ทำ
- มีออร่าเงาม่วงดำเคลื่อนไหวรอบกรอบหน้าต่าง + เสียง/เอฟเฟกต์ตอน **LEVEL UP!**
- ปุ่ม **Share Hunter Card (9:16)** เซฟรูปการ์ดสถานะไปลง IG Story / TikTok อวดเพื่อนได้ทันที

---

## 2. กลุ่มลูกค้า & โมเดลรายได้ (Monetization)
- **กลุ่มเป้าหมาย:** วัยเรียน, นักศึกษา, วัยทำงาน, คนออกกำลังกาย, แฟนอนิเมะ/เกม (ไทย + ต่างชาติ)
- **Free Plan:**
  - สร้าง Daily Quest ได้สูงสุด 5 ข้อ/วัน
  - ธีมเริ่มต้น `Shadow Monarch (Obsidian Violet)`
  - ระบบ Streak + XP + Rank + Share Hunter Card (ติดลายน้ำเล็กๆ ด้านล่าง)
- **Hunter Pass (Paid):**
  - **รายเดือน:** ฿59/เดือน (PromptPay / Stripe)
  - **ตลอดชีพ (Lifetime):** ฿199 จ่ายครั้งเดียวจบ *(แนะนำดันแพ็กนี้ ซื้อง่ายสุด!)*
  - **สิ่งที่ปลดล็อก:** ไม่จำกัด Daily Quest + 5 ธีมออร่าพิเศษ (`Crimson Blood`, `Acid Cyber`, `Ice Monarch`, `Gold Sovereign`, `Abyss White`) + กราฟสถิติย้อนหลัง 90 วัน + Custom Hunter Title + ลบลายน้ำบน Share Card

---

## 3. Tech Stack (ต้นทุน ฿0/เดือน)
- **Frontend:** React 19 + Vite + TypeScript + Tailwind CSS v4 + `framer-motion` + `lucide-react` + `vite-plugin-pwa`
- **Backend API:** Vercel Serverless Functions (หรือ Express on Vercel)
- **Database:** Neon PostgreSQL (Free Tier 0.5 GB — รองรับผู้ใช้ได้หลายหมื่นคนฟรี!)
- **Auth:** Google OAuth 2.0 + Email OTP (ยกมาจาก `forge3d-studio`)
- **Payment:** Thai PromptPay EMVCo QR (ยกมาจาก `forge3d-studio`) + LemonSqueezy (สำหรับลูกค้าต่างชาติ)
- **Share Card Export:** `html-to-image` (เรนเดอร์รูป 9:16 บนเครื่องลูกค้า ไม่เปลืองเซิร์ฟเวอร์)

---

## 4. โครงสร้างฐานข้อมูล (Neon PostgreSQL Schema)
```sql
CREATE TABLE users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  hunter_title TEXT DEFAULT 'Awakened Player',
  theme_id TEXT DEFAULT 'shadow_monarch',
  is_pro BOOLEAN DEFAULT FALSE,
  xp INTEGER DEFAULT 0,
  level INTEGER DEFAULT 1,
  str_stat INTEGER DEFAULT 10,
  int_stat INTEGER DEFAULT 10,
  agi_stat INTEGER DEFAULT 10,
  vit_stat INTEGER DEFAULT 10,
  streak_days INTEGER DEFAULT 0,
  last_active_date DATE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE quests (
  id TEXT PRIMARY KEY,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL, -- 'STR' | 'INT' | 'AGI' | 'VIT'
  xp_reward INTEGER DEFAULT 25,
  is_daily BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE quest_logs (
  id TEXT PRIMARY KEY,
  quest_id TEXT REFERENCES quests(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE CASCADE,
  completed_date DATE NOT NULL,
  xp_earned INTEGER NOT NULL,
  UNIQUE(quest_id, completed_date)
);
```

---

## 5. แผนสร้าง MVP ให้จบใน 7 วัน
- **วันที่ 1:** สร้างโปรเจคใหม่ (`d:\indie-projects\hunter-system`) + ตั้งค่า Tailwind + Framer Motion + ก๊อปธีม `solo-*` จาก `forge3d-studio`
- **วันที่ 2:** ทำหน้า **Daily Quest Board** (เพิ่ม/ลบ/ติ๊กเควส + เลือกหมวด `STR/INT/AGI/VIT` + แอนิเมชัน XP พุ่งขึ้น & Level Up Modal)
- **วันที่ 3:** ทำหน้า **Hunter Status Window** (แสดง Rank E→S, Avatar Ring, 4 ค่าพลัง, แถบ XP, Streak Counter, Penalty Warning ถ้าข้ามวัน)
- **วันที่ 4:** ทำฟีเจอร์ **Shareable Hunter Card (9:16)** กดปุ่มเดียวเซฟเป็น PNG เอาไปลง IG Story / TikTok ได้เลย
- **วันที่ 5:** เชื่อม **Google Auth + Neon PostgreSQL** (ยกโค้ดจาก `forge3d-studio`) ให้ซิงก์ข้อมูลข้ามมือถือ-คอมได้
- **วันที่ 6:** ใส่ **PromptPay QR (Hunter Pass ฿199)** + ปลดล็อก 5 ธีมออร่าพิเศษ + ตั้งค่า PWA (ติดตั้งลงหน้าจอมือถือ)
- **วันที่ 7:** Deploy ขึ้น **Vercel ฟรี** → อัดคลิป TikTok 15 วินาทีเปิดตัว!

---

## 6. ไฟล์ที่ยกมาจาก `forge3d-studio` & Skills ที่ต้องใช้
- **ไฟล์ก๊อปมาใช้ได้เลย:**
  - `src/components/TeamModal.tsx` (โครงหน้าต่าง Solo Leveling Status & Rank Calculator)
  - `src/index.css` (คลาส `.solo-shadow-corona`, `.solo-shadow-plume`, `.solo-avatar-ring`, `.solo-ember`)
  - `src/components/AuthModal.tsx` + `server/authStore.mjs`
  - `server/billingStore.mjs` (PromptPay EMVCo QR)
- **Skills ที่ใช้:** `ui-ux-pro-max`, `futuristic-framer-motion`, `ui-motion-craft`, `design-system`, `banner-design`

---

## 7. Prompt พร้อมก๊อปไปเริ่มสร้างในโฟลเดอร์ใหม่
> *"อ่านไฟล์ `01_hunter_system_spec.md` และใช้ skill `ui-ux-pro-max` + `futuristic-framer-motion` สร้างโปรเจค React + Vite + Tailwind + Framer Motion สำหรับแอป Hunter System (`[ SYSTEM ]` Solo Leveling Daily Quest & Habit Tracker) โดยเริ่มจากหน้า Daily Quest Board + Hunter Status Window (XP, Rank E→S, STR/INT/AGI/VIT, Shadow Aura) และปุ่ม Share Hunter Card 9:16 ให้ใช้งานได้จริงก่อน"*
