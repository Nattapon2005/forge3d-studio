# คู่มือเชื่อมต่อ Google Colab GPU กับ Forge3D Studio

คู่มือฉบับสมบูรณ์สำหรับต่อ **Google Colab GPU (`L4` / `T4`)** เข้ากับ **Forge3D Studio** เพื่อเจนโมเดล 3D จริงด้วย **SDXL-Turbo + Hunyuan3D-2 + Zero123++ + Hunyuan3D-Paint**

---

## สเปกที่แนะนำบน Google Colab

| บัญชี | ตัวเลือก GPU แนะนำ | VRAM / System RAM | อัตราการใช้ Compute Units |
| :--- | :--- | :--- | :--- |
| **Colab Pro** | **`L4 GPU` + `High-RAM`** *(แนะนำสุด)* | 24 GB VRAM / ~53 GB RAM | ~4–5 Units/ชม. (เร็วมาก ~15–25 วิ/โมเดล) |
| **Colab Pro** | **`T4 GPU` + `High-RAM`** *(ประหยัดสุด)* | 15 GB VRAM / ~51 GB RAM | ~1.2–2 Units/ชม. |
| **Colab ฟรี** | `T4 GPU` | 15 GB VRAM / 12.7 GB RAM | ฟรี 0 บาท *(RAM เครื่องจำกัด อาจแน่นตอนโหลดโมเดล)* |

---

## ขั้นตอนการเชื่อมต่อ (ใช้เวลา ~3 นาที)

### 1. อัปโหลดไฟล์ Worker ขึ้น Google Colab
1. เปิด https://colab.research.google.com/
2. เมนู **ไฟล์ (File) → อัปโหลดสมุดบันทึก (Upload notebook)**
3. เลือกไฟล์ในเครื่อง:
   ```text
   D:\indie-projects\forge3d-studio\workers\colab_free_worker.ipynb
   ```

### 2. เลือก GPU Runtime
1. เมนู **รันไทม์ (Runtime) → เปลี่ยนประเภทรันไทม์ (Change runtime type)**
2. เลือก **`L4 GPU`** (หรือ **`T4 GPU`**) และเปิดสวิตช์ **`High-RAM`** (สำหรับ Colab Pro) → กด **บันทึก (Save)**

### 3. รันติดตั้งและเปิด GPU Server
1. กดปุ่ม **Play ▶** ที่ **`# Cell 1`** เพื่อติดตั้งไลบรารี (`Hunyuan3D-2`, `transformers==4.46.3`, `diffusers==0.31.0`, `cloudflared`) รอประมาณ ~2–3 นาที
   - *หมายเหตุ:* ถ้าเห็นข้อความสีแดง `gradio ... huggingface-hub` **ข้ามได้ทันที** เพราะโค้ดเราไม่ได้ใช้ `gradio`
2. *(แนะนำหลังรัน Cell 1 ครั้งแรก)* กดเมนู **รันไทม์ → เริ่มเซสชันใหม่ (Restart session)** เพื่อให้ Python โหลด `transformers==4.46.3` ตัวใหม่สะอาดๆ
3. กดปุ่ม **Play ▶** ที่ **`# Cell 2`** รอโหลดโมเดล ~30–60 วินาที จะมีลิงก์ Cloudflare Tunnel โผล่ขึ้นมา:
   ```text
   PASTE INTO FORGE3D STUDIO -> SETTINGS -> GPU WORKER URL:
   https://xxxx-xxxx-xxxx.trycloudflare.com
   ```
   - **ห้ามกดหยุด Cell 2** ระหว่างใช้งาน เพราะ Cell 2 คือตัวเซิร์ฟเวอร์ GPU + Tunnel

### 4. นำ URL มาวางใน Forge3D Studio
1. เปิดหน้า Studio: http://127.0.0.1:5173/#studio
2. กดปุ่มสถานะมุมขวาบน (**`● Local Demo`**)
3. เลือกโหมด **`Colab / Local`**
4. วางลิงก์ `https://xxxx-xxxx-xxxx.trycloudflare.com` ในช่อง **GPU Worker Endpoint URL**
5. กด **`Test Connections`** (ต้องขึ้นสีเขียว `GPU Worker Online`) → กด **`Save Settings`**

---

## ทริคการใช้งานให้โมเดลออกมาสวยที่สุด
- **พิมพ์ Prompt เป็นภาษาอังกฤษ** (หรือกดปุ่ม **`Enhance Prompt`** / **`Surprise Me`**) เพราะ `SDXL-Turbo` เข้าใจภาษาอังกฤษคมชัดที่สุด
- สำหรับตัวละครที่ต้องการนำไปใส่กระดูก (Rigging) ให้เลือก **`A-Pose`** หรือ **`T-Pose`**
- สามารถสลับระหว่าง **Text to 3D**, **Image** (1 ภาพ) และ **4-View** (4 มุม) ได้ทันที

---

## ⚠️ สำคัญมาก: วิธีปิดเมื่อเลิกใช้งาน (กันกิน Compute Units)
ทุกครั้งที่เจนโมเดลเสร็จและเลิกใช้งานแล้ว ให้ไปที่หน้า Google Colab แล้วกด:
1. เมนูด้านบน **`รันไทม์ (Runtime)` → `ยกเลิกการเชื่อมต่อและลบรันไทม์ (Disconnect and delete runtime)`** → กดยืนยัน
2. เช็กมุมขวาบนให้เปลี่ยนจากติ๊กถูกสีเขียวเป็นคำว่า **`เชื่อมต่ออีกครั้ง`** → ปิดแท็บ Colab ได้เลย!

*(รอบหน้าที่จะกลับมาใช้ แค่เปิดไฟล์ `colab_free_worker.ipynb` เดิมใน Google Drive → รัน Cell 1 & Cell 2 → ก๊อปลิงก์ `trycloudflare.com` ใหม่ไปวางใน Settings เหมือนเดิมครับ)*
