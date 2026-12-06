# Forge3D Studio — Open AI 3D Workspace

แพลตฟอร์มสร้างและจัดการโมเดล 3D ด้วย AI สำหรับใช้งานร่วมกับเพื่อนและต่อยอดเป็น Product เอง รวมจุดแข็งของ **Tripo3D, Meshy, Hyper3D Rodin, Hunyuan3D 2.1, TRELLIS, 3D AI Studio และ Sloyd** ไว้ในที่เดียว — **ดาวน์โหลด `.glb` / `.obj` ฟรีไม่จำกัด ไม่มี Paywall!**

## วิธีเริ่มต้นใช้งาน (Windows)

```powershell
cd C:\Users\Asus\.gemini\antigravity\scratch\forge3d-studio
npm install
npm run dev
```

- **Web Studio UI:** http://127.0.0.1:5173
- **Backend API:** http://127.0.0.1:8787

## โครงสร้างโปรเจกต์
- `src/` — หน้าเว็บ React + TypeScript + Tailwind + Three.js 3D Studio Viewport
- `server/index.mjs` — Backend API จัดการคิวเจน 3D, คลัง Asset ทีม, ดาวน์โหลด `.glb` ฟรี
- `server/blenderBridge.mjs` — ตัวเชื่อมส่ง `.glb` เข้า Blender ใน 1 คลิก (`localhost:9876`)
- `server/glbGenerator.mjs` — ตัวสร้างไฟล์ `.glb` ไบนารีแท้สำหรับ Local Demo Mode (0 บาท)
- `workers/colab_free_worker.ipynb` — โน้ตบุ๊ก Google Colab ฟรี (T4 GPU) รัน Hunyuan3D-2 + Cloudflare Tunnel
- `workers/modal_worker.py` — Serverless GPU Worker บน Modal (L40S, ไม่ใช้ = 0 บาท)

