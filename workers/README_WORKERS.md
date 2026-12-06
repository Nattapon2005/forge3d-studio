# คู่มือเชื่อมต่อ GPU Worker ให้ Forge3D Studio

Forge3D Studio รองรับโหมดการทำงาน 3 แบบ (ตั้งค่าได้ในปุ่ม **Settings** มุมขวาบนของเว็บ):

## 1. Local Demo Mode (เปิดใช้งานได้เลยทันที — 0 บาท)
- ไม่ต้องตั้งค่า GPU ภายนอก สามารถลองอัปโหลดรูป, เจนไฟล์ `.glb` ตัวอย่าง, นำเข้าไฟล์ `.glb` จาก Hugging Face Spaces, ปรับแต่งแสง/วัสดุ PBR, ดาวน์โหลดฟรี และกด **Send to Blender** ได้ครบทุกฟีเจอร์

## 2. Free Google Colab GPU Worker (ฟรี 100% ใช้ได้กับเพื่อนทุกคน)
1. อัปโหลดไฟล์ `workers/colab_free_worker.ipynb` ขึ้น Google Colab (https://colab.research.google.com)
2. เลือกเมนู **Runtime → Change runtime type → T4 GPU**
3. รัน **Cell 1** (ติดตั้งไลบรารี ~2–3 นาที) และ **Cell 2** (เปิดเซิร์ฟเวอร์ + Cloudflare Tunnel)
4. คัดลอก URL `https://xxxx.trycloudflare.com` ไปวางที่หน้าเว็บ **Forge3D Studio → Settings → Worker Mode = Custom/Colab URL**

## 3. Production Serverless GPU บน Modal (~0.50–2 บาท/โมเดล, ไม่ใช้ = 0 บาท)
1. สมัครบัญชีฟรีที่ https://modal.com (มีเครดิตฟรี $30/เดือน!)
2. รันคำสั่ง:
   ```bash
   pip install modal
   modal token new
   modal deploy workers/modal_worker.py
   ```
3. นำ Endpoint URL ที่ได้ไปวางใน **Forge3D Studio → Settings → Modal Serverless URL**

