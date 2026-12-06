# คู่มือ Deploy Forge3D Studio ขึ้น Cloud / Server ให้เพื่อนใช้พร้อมกัน

Forge3D Studio ถูกออกแบบเป็น **Single Production Container** (รันทั้ง Frontend + Backend API + Share Links `/share/:id` ในพอร์ตเดียว `8787`) จึง Deploy ขึ้น Cloud หรือเครื่อง Server ที่บ้านได้ภายในไม่กี่นาทีครับ

---

## วิธีที่ 1: รันด้วย Docker Compose (Home Server / VPS / เพื่อนแชร์กันใช้)

```bash
cp .env.example .env
# แก้ไข FORGE3D_AUTH_SECRET และ FORGE3D_WORKER_URL (จาก Colab หรือ Modal) ในไฟล์ .env
docker compose up -d --build
```

- เปิดใช้งานที่ `http://<IP-เครื่อง-Server>:8787`
- ข้อมูล PostgreSQL จะรันตารางจาก `db/schema.sql` ให้อัตโนมัติ และไฟล์ `.glb` เก็บถาวรใน Docker Volume `forge3d_storage`

---

## วิธีที่ 2: Deploy ขึ้น Cloud ฟรี/ประหยัด (Railway / Fly.io / Render)

1. Push โฟลเดอร์ `forge3d-studio` ขึ้น GitHub (Private Repo)
2. เชื่อมต่อกับ **Railway** หรือ **Fly.io** (ตรวจจับ `Dockerfile` ให้อัตโนมัติ!)
3. เพิ่ม Volume Mount ที่ `/app/storage` และตั้ง Environment Variables:
   - `FORGE3D_AUTH_SECRET` = คีย์สุ่มยาว 32+ ตัวอักษร
   - `FORGE3D_WORKER_URL` = URL ของ Modal Serverless GPU (`workers/modal_worker.py`)
4. ได้โดเมน HTTPS ทันที → ส่งลิงก์ให้เพื่อนสมัครบัญชี, เข้า Workspace ด้วย **Invite Code** และกด **Share 3D Link** ส่งให้ลูกค้า/เพื่อนเปิดหมุนดูโมเดลได้เลย!

---

## วิธีที่ 3: รันตรงบนเครื่อง Windows (ไม่ต้องใช้ Docker)

```powershell
cd C:\Users\Asus\.gemini\antigravity\scratch\forge3d-studio
npm run build
node server/index.mjs
```
เปิดที่ **http://127.0.0.1:8787** (เสิร์ฟ Production Build อัตโนมัติ!)

