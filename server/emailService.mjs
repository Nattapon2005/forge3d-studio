import nodemailer from 'nodemailer';

/**
 * Forge3D Studio — Email OTP Delivery Service
 * Supports any SMTP provider (Gmail App Password, Resend SMTP, Brevo, SendGrid, Postmark).
 * When SMTP_HOST / SMTP_USER / SMTP_PASS are not configured, logs the 6-digit OTP cleanly
 * in the server console and returns `devPreview: true` so local testing works with zero setup.
 */
export class EmailService {
  constructor() {
    this.host = (process.env.SMTP_HOST || '').trim();
    this.port = Number(process.env.SMTP_PORT || 587);
    this.user = (process.env.SMTP_USER || '').trim();
    this.pass = (process.env.SMTP_PASS || '').trim();
    this.from = (process.env.SMTP_FROM || this.user || 'Forge3D Studio <no-reply@forge3d.local>').trim();
    this.transporter = null;

    if (this.isConfigured) {
      this.transporter = nodemailer.createTransport({
        host: this.host,
        port: this.port,
        secure: this.port === 465,
        auth: { user: this.user, pass: this.pass },
      });
    }
  }

  get isConfigured() {
    return Boolean(this.host && this.user && this.pass);
  }

  async sendOtpEmail({ to, code, expiresMinutes = 5 }) {
    const subject = `${code} — รหัสยืนยันเข้าสู่ระบบ Forge3D Studio`;
    const text = `รหัส OTP สำหรับเข้าสู่ระบบ Forge3D Studio ของคุณคือ: ${code}\nรหัสนี้มีอายุ ${expiresMinutes} นาที กรุณาอย่าเปิดเผยรหัสนี้ให้ผู้อื่น`;
    const html = `
      <div style="font-family:Inter,Arial,sans-serif;background:#060609;color:#f4f4f5;padding:32px;border-radius:16px;max-width:460px;margin:auto;border:1px solid #27272a;">
        <div style="font-size:18px;font-weight:700;letter-spacing:-0.02em;margin-bottom:8px;">
          <span style="color:#CCFF00;">●</span> Forge3D Studio
        </div>
        <p style="color:#a1a1aa;font-size:13px;line-height:1.6;margin:0 0 20px;">
          ใช้รหัสยืนยัน 6 หลักด้านล่างเพื่อเข้าสู่ระบบ Forge3D Studio (หมดอายุภายใน ${expiresMinutes} นาที):
        </p>
        <div style="background:#111116;border:1px solid #3f3f46;border-radius:12px;padding:18px;text-align:center;font-family:monospace;font-size:32px;font-weight:700;letter-spacing:10px;color:#CCFF00;">
          ${code}
        </div>
        <p style="color:#71717a;font-size:11px;margin:20px 0 0;">
          หากคุณไม่ได้เป็นผู้ร้องขอรหัสนี้ สามารถละเว้นอีเมลฉบับนี้ได้ทันที
        </p>
      </div>
    `;

    if (this.transporter) {
      await this.transporter.sendMail({
        from: this.from,
        to,
        subject,
        text,
        html,
      });
      return { delivered: true, mode: 'smtp' };
    }

    // Local development fallback when SMTP is not yet configured in .env
    console.log(`\n[Forge3D Email OTP] To: ${to} | Code: ${code} (expires in ${expiresMinutes}m)\n`);
    return {
      delivered: false,
      mode: 'dev_console',
      devCode: process.env.NODE_ENV === 'production' ? undefined : code,
    };
  }
}
