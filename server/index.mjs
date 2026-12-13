import express from 'express';
import cors from 'cors';
import multer from 'multer';
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  sendGlbToBlender,
  buildBlenderImportScript,
  convertGlbToFbxViaBlender,
  pingBlender,
} from './blenderBridge.mjs';
import { writeDemoGlb } from './glbGenerator.mjs';
import { convertGlbToStlBuffer } from './exportConverter.mjs';
import { TeamStore } from './authStore.mjs';
import { StorageAdapter } from './storageAdapter.mjs';
import { BillingStore, ACTION_COSTS } from './billingStore.mjs';
import { AssetStore } from './assetStore.mjs';
import { loadDotEnv, initDatabase } from './pgClient.mjs';
import { EmailService } from './emailService.mjs';
import { repaintGlbLocal, REPAINT_PRESETS } from './glbRepainter.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
loadDotEnv(ROOT_DIR);

const DIST_DIR = path.join(ROOT_DIR, 'dist');
const STORAGE_DIR = path.join(ROOT_DIR, 'storage');
const UPLOADS_DIR = path.join(STORAGE_DIR, 'uploads');
const MODELS_DIR = path.join(STORAGE_DIR, 'models');
const ASSETS_DB = path.join(STORAGE_DIR, 'assets.json');
const CONFIG_DB = path.join(STORAGE_DIR, 'config.json');
const TEAM_DB = path.join(STORAGE_DIR, 'team_db.json');
const BILLING_DB = path.join(STORAGE_DIR, 'billing_db.json');

await fs.mkdir(UPLOADS_DIR, { recursive: true });
await fs.mkdir(MODELS_DIR, { recursive: true });

const { pool: dbPool, driverName: dbDriver } = await initDatabase(ROOT_DIR);

const teamStore = new TeamStore(TEAM_DB, undefined, dbPool);
const billingStore = new BillingStore(BILLING_DB, dbPool);
const assetStore = new AssetStore(ASSETS_DB, dbPool);
const emailService = new EmailService();
const storageAdapter = new StorageAdapter({ localDir: MODELS_DIR, publicPrefix: '/storage/models' });

const oauthStateStore = new Map(); // state -> expiresAt

const DEFAULT_CONFIG = {
  workerMode: 'demo',
  workerUrl: process.env.FORGE3D_WORKER_URL || '',
  workerApiKey: process.env.FORGE3D_WORKER_API_KEY || '',
  colabNotebookUrl: process.env.FORGE3D_COLAB_URL || 'https://colab.research.google.com/',
  blenderHost: process.env.FORGE3D_BLENDER_HOST || '127.0.0.1',
  blenderPort: Number(process.env.FORGE3D_BLENDER_PORT || 9876),
};

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch {
    return fallback;
  }
}

async function writeJson(file, data) {
  await fs.writeFile(file, JSON.stringify(data, null, 2), 'utf8');
}

function getBearerToken(req) {
  const h = req.headers.authorization || '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
}

async function resolveOwnerKey(req) {
  const info = await teamStore.getSessionInfo(getBearerToken(req));
  return {
    ownerKey: info.user?.id || 'guest',
    username: info.user?.username || 'Guest',
    info,
  };
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '25mb' }));
app.use('/storage', express.static(STORAGE_DIR));

const upload = multer({
  dest: UPLOADS_DIR,
  limits: { fileSize: 150 * 1024 * 1024 },
});

const jobs = new Map();

const ENGINES = [
  {
    id: 'hunyuan3d-2.1',
    name: 'Hunyuan3D 2.1',
    badge: 'Best Characters + Multi-View + Native PBR',
    license: 'Tencent Community',
    description: 'Two-stage Shape DiT (Single & 4-View MV) + Native PBR Paint. Crisp armor seams & characters.',
    supportsMultiView: true,
    estimatedSeconds: 45,
  },
  {
    id: 'trellis',
    name: 'TRELLIS (MIT)',
    badge: 'Commercial MIT Open-Source + Multi-View',
    license: 'MIT License',
    description: 'Structured O-Voxel architecture supporting Textured GLB Mesh & 3D Gaussian Splatting.',
    supportsMultiView: true,
    estimatedSeconds: 35,
  },
  {
    id: 'triposg',
    name: 'TripoSG Fast',
    badge: 'Ultra-Fast Draft & Sculpt',
    license: 'Open Weights',
    description: 'High-speed geometry generator inspired by Tripo for rapid prototyping and blockouts.',
    supportsMultiView: false,
    estimatedSeconds: 18,
  },
];

// ==========================================================
// 1. HEALTH, ENGINES & LIVE CONNECTION PING
// ==========================================================
app.get('/api/health', async (_req, res) => {
  const cfg = await readJson(CONFIG_DB, DEFAULT_CONFIG);
  res.json({
    ok: true,
    service: 'Forge3D Studio API (v4.0 SaaS + Re-Paint Edition)',
    version: '4.0.0',
    workerMode: cfg.workerMode,
    workerConfigured: Boolean(cfg.workerUrl),
    storageDriver: storageAdapter.driverName,
    databaseDriver: dbDriver,
    databaseConfigured: Boolean(dbPool),
    blenderTarget: `${cfg.blenderHost}:${cfg.blenderPort}`,
    productionStaticReady: existsSync(path.join(DIST_DIR, 'index.html')),
  });
});

app.get('/api/engines', (_req, res) => {
  res.json({ engines: ENGINES });
});

app.post('/api/worker/ping', async (req, res) => {
  const cfg = await readJson(CONFIG_DB, DEFAULT_CONFIG);
  const workerUrl = (req.body?.workerUrl ?? cfg.workerUrl).trim().replace(/\/+$/, '');
  const blenderHost = req.body?.blenderHost ?? cfg.blenderHost;
  const blenderPort = Number(req.body?.blenderPort ?? cfg.blenderPort);

  let workerStatus = { ok: false, message: 'No GPU Worker URL configured (using Local Demo Mode)' };
  if (workerUrl) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 6000);
      const r = await fetch(`${workerUrl}/health`, { signal: ctrl.signal });
      clearTimeout(t);
      if (r.ok) {
        const data = await r.json().catch(() => ({}));
        workerStatus = { ok: true, message: `GPU Worker Online (${data.worker || 'ready'})`, details: data };
      } else {
        workerStatus = { ok: false, message: `Worker responded HTTP ${r.status}` };
      }
    } catch (e) {
      workerStatus = { ok: false, message: `Unreachable: ${e.message}` };
    }
  }

  const blenderStatus = await pingBlender(blenderHost, blenderPort);
  res.json({ worker: workerStatus, blender: { ok: blenderStatus.ok, message: blenderStatus.message } });
});

app.post('/api/worker/shutdown', async (req, res) => {
  const prev = await readJson(CONFIG_DB, DEFAULT_CONFIG);
  const workerUrl = (req.body?.workerUrl ?? prev.workerUrl ?? '').trim().replace(/\/+$/, '');
  const apiKey = (req.body?.workerApiKey ?? prev.workerApiKey ?? '').trim();

  let remoteShutdownOk = false;
  let remoteMessage = 'Disconnected locally (no active remote URL)';

  if (workerUrl) {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 5000);
      const headers = apiKey ? { Authorization: `Bearer ${apiKey}` } : {};
      const r = await fetch(`${workerUrl}/shutdown`, { method: 'POST', headers, signal: ctrl.signal });
      clearTimeout(t);
      if (r.ok) {
        remoteShutdownOk = true;
        remoteMessage = 'สั่งปิด Colab GPU Runtime เรียบร้อยแล้ว (หยุดใช้ Compute Units ทันที)';
      } else {
        remoteMessage = `ตัดการเชื่อมต่อในเว็บแล้ว (Colab ตอบกลับ HTTP ${r.status})`;
      }
    } catch {
      remoteMessage = 'ตัดการเชื่อมต่อในเว็บแล้ว (Colab อาจปิดตัวลงไปแล้ว)';
    }
  }

  const next = {
    ...DEFAULT_CONFIG,
    ...prev,
    workerMode: 'demo',
    workerUrl: '',
  };
  await writeJson(CONFIG_DB, next);
  res.json({ ok: true, remoteShutdownOk, message: remoteMessage, config: next });
});

// ==========================================================
// 2. PHASE 4: SAAS CREDITS & PROMPTPAY / STRIPE BILLING
// ==========================================================
app.get('/api/billing/wallet', async (req, res) => {
  const { ownerKey } = await resolveOwnerKey(req);
  const wallet = await billingStore.getWallet(ownerKey);
  res.json({ ok: true, ...wallet });
});

app.post('/api/billing/topup', async (req, res) => {
  try {
    const { ownerKey } = await resolveOwnerKey(req);
    const { packageId = 'creator', method = 'promptpay' } = req.body || {};
    const order = await billingStore.createTopUpOrder({ ownerKey, packageId, method });
    res.json({ ok: true, order });
  } catch (e) {
    res.status(400).json({ ok: false, error: e.message });
  }
});

app.post('/api/billing/confirm', async (req, res) => {
  try {
    const { ownerKey } = await resolveOwnerKey(req);
    const { orderId } = req.body || {};
    const result = await billingStore.confirmOrder(orderId, { ownerKey });
    res.json({ ok: true, ...result });
  } catch (e) {
    res.status(e.statusCode || 400).json({ ok: false, error: e.message });
  }
});

// ==========================================================
// 3. TEAM AUTH (GOOGLE OAUTH + EMAIL OTP + PASSWORD), WORKSPACES & SHARE LINKS
// ==========================================================
function getGoogleOAuthConfig(req) {
  const clientId = (process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
  const apiPublic = (process.env.API_PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
  const appPublic = (process.env.APP_URL || 'http://127.0.0.1:5173').replace(/\/+$/, '');
  return {
    enabled: Boolean(clientId && clientSecret),
    clientId,
    clientSecret,
    redirectUri: `${apiPublic}/api/auth/google/callback`,
    appPublic,
  };
}

app.get('/api/auth/providers', (req, res) => {
  const g = getGoogleOAuthConfig(req);
  res.json({
    ok: true,
    googleEnabled: g.enabled,
    googleCallbackUrl: g.redirectUri,
    smtpEnabled: emailService.isConfigured,
  });
});

app.post('/api/auth/otp/request', async (req, res) => {
  try {
    const { email } = req.body || {};
    const otp = teamStore.createEmailOtp(email);
    const sent = await emailService.sendOtpEmail({
      to: otp.email,
      code: otp.code,
      expiresMinutes: otp.expiresMinutes,
    });
    res.json({
      ok: true,
      email: otp.email,
      expiresMinutes: otp.expiresMinutes,
      mode: sent.mode,
      devCode: sent.devCode,
      message:
        sent.mode === 'smtp'
          ? `ส่งรหัส OTP 6 หลักไปที่ ${otp.email} แล้ว กรุณาตรวจสอบอีเมล`
          : `โหมดทดสอบ (ยังไม่ได้ตั้งค่า SMTP): ใช้รหัส OTP ${sent.devCode} เพื่อยืนยันได้ทันที`,
    });
  } catch (e) {
    res.status(400).json({ ok: false, error: e.message });
  }
});

app.post('/api/auth/otp/verify', async (req, res) => {
  try {
    const { email, code, username } = req.body || {};
    const verifiedEmail = teamStore.verifyEmailOtp(email, code);
    const data = await teamStore.upsertOtpUser({ email: verifiedEmail, username });
    res.json({ ok: true, ...data });
  } catch (e) {
    res.status(400).json({ ok: false, error: e.message });
  }
});

app.get('/api/auth/google', (req, res) => {
  const g = getGoogleOAuthConfig(req);
  if (!g.enabled) {
    return res.redirect(
      `${g.appPublic}/?auth_error=${encodeURIComponent('ยังไม่ได้ตั้งค่า GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET ในไฟล์ .env')}#studio`,
    );
  }
  const state = crypto.randomBytes(20).toString('hex');
  oauthStateStore.set(state, Date.now() + 10 * 60 * 1000);
  const params = new URLSearchParams({
    client_id: g.clientId,
    redirect_uri: g.redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'online',
    prompt: 'select_account',
    state,
  });
  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

app.get('/api/auth/google/callback', async (req, res) => {
  const g = getGoogleOAuthConfig(req);
  const { code, state, error } = req.query;

  if (error) {
    return res.redirect(`${g.appPublic}/?auth_error=${encodeURIComponent(`Google Sign-In ถูกยกเลิก (${error})`)}#studio`);
  }
  const exp = oauthStateStore.get(String(state || ''));
  oauthStateStore.delete(String(state || ''));
  if (!code || !exp || Date.now() > exp) {
    return res.redirect(`${g.appPublic}/?auth_error=${encodeURIComponent('Google OAuth state หมดอายุ กรุณาลองใหม่')}#studio`);
  }

  try {
    const tokenResp = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code),
        client_id: g.clientId,
        client_secret: g.clientSecret,
        redirect_uri: g.redirectUri,
        grant_type: 'authorization_code',
      }),
    });
    const tokenJson = await tokenResp.json();
    if (!tokenResp.ok || !tokenJson.access_token) {
      throw new Error(tokenJson.error_description || 'Failed to exchange Google OAuth code');
    }

    const userResp = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const profile = await userResp.json();
    if (!userResp.ok || !profile.email) {
      throw new Error('Failed to fetch Google user profile');
    }

    const authData = await teamStore.upsertGoogleUser({
      googleId: profile.sub,
      email: profile.email,
      username: profile.name || profile.given_name || profile.email.split('@')[0],
      avatarUrl: profile.picture || null,
    });

    res.redirect(`${g.appPublic}/?auth_token=${encodeURIComponent(authData.token)}#studio`);
  } catch (e) {
    res.redirect(`${g.appPublic}/?auth_error=${encodeURIComponent(e.message || 'Google Sign-In failed')}#studio`);
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const data = await teamStore.register(req.body || {});
    res.json({ ok: true, ...data });
  } catch (e) {
    res.status(400).json({ ok: false, error: e.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const data = await teamStore.login(req.body || {});
    res.json({ ok: true, ...data });
  } catch (e) {
    res.status(401).json({ ok: false, error: e.message });
  }
});

app.get('/api/auth/me', async (req, res) => {
  const info = await teamStore.getSessionInfo(getBearerToken(req));
  res.json({ ok: true, ...info });
});

app.post('/api/workspaces', async (req, res) => {
  try {
    const { info } = await resolveOwnerKey(req);
    const ws = await teamStore.createWorkspace({ name: req.body?.name, ownerId: info.user?.id || 'guest' });
    res.json({ ok: true, workspace: ws });
  } catch (e) {
    res.status(400).json({ ok: false, error: e.message });
  }
});

app.post('/api/workspaces/join', async (req, res) => {
  try {
    const { info } = await resolveOwnerKey(req);
    const ws = await teamStore.joinWorkspace({ inviteCode: req.body?.inviteCode, userId: info.user?.id || null });
    res.json({ ok: true, workspace: ws });
  } catch (e) {
    res.status(404).json({ ok: false, error: e.message });
  }
});

app.post('/api/share', async (req, res) => {
  const { assetId } = req.body || {};
  const asset = await assetStore.getById(assetId);
  if (!asset) return res.status(404).json({ ok: false, error: 'Asset not found' });

  const { username } = await resolveOwnerKey(req);
  const share = await teamStore.createShareLink({ assetId, createdBy: username });
  res.json({ ok: true, share, sharePath: `/share/${share.shareId}` });
});

app.get('/api/share/:shareId', async (req, res) => {
  const share = await teamStore.resolveShareLink(req.params.shareId);
  if (!share) return res.status(404).json({ ok: false, error: 'Share link not found' });
  const asset = await assetStore.getById(share.assetId);
  if (!asset) return res.status(404).json({ ok: false, error: 'Shared asset no longer exists' });
  res.json({ ok: true, share, asset });
});

// ==========================================================
// 4. SETTINGS & AUTO MULTI-VIEW
// ==========================================================
app.get('/api/config', async (_req, res) => {
  res.json(await readJson(CONFIG_DB, DEFAULT_CONFIG));
});

app.post('/api/config', async (req, res) => {
  const adminKey = process.env.FORGE3D_ADMIN_KEY || '';
  if (adminKey && req.headers['x-admin-key'] !== adminKey) {
    return res.status(403).json({ ok: false, error: 'Admin key required to update server config' });
  }
  const prev = await readJson(CONFIG_DB, DEFAULT_CONFIG);
  const next = {
    ...DEFAULT_CONFIG,
    ...prev,
    workerMode: req.body.workerMode ?? prev.workerMode,
    workerUrl: (req.body.workerUrl ?? prev.workerUrl).trim().replace(/\/+$/, ''),
    workerApiKey: req.body.workerApiKey ?? prev.workerApiKey,
    colabNotebookUrl: (req.body.colabNotebookUrl ?? prev.colabNotebookUrl ?? DEFAULT_CONFIG.colabNotebookUrl).trim(),
    blenderHost: req.body.blenderHost ?? prev.blenderHost,
    blenderPort: Number(req.body.blenderPort ?? prev.blenderPort),
  };
  await writeJson(CONFIG_DB, next);
  res.json({ ok: true, config: next });
});

app.post('/api/multiview/synthesize', upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ ok: false, error: 'Upload a Front image first' });
  const cfg = await readJson(CONFIG_DB, DEFAULT_CONFIG);
  const id = crypto.randomUUID().slice(0, 8);
  const ext = path.extname(req.file.originalname || '.png') || '.png';
  const savedFront = path.join(UPLOADS_DIR, `mv_${id}_front${ext}`);
  await fs.rename(req.file.path, savedFront);
  const frontUrl = `/storage/uploads/${path.basename(savedFront)}`;

  if (cfg.workerMode !== 'demo' && cfg.workerUrl) {
    try {
      const form = new FormData();
      form.append('image', new Blob([await fs.readFile(savedFront)]), path.basename(savedFront));
      const headers = cfg.workerApiKey ? { Authorization: `Bearer ${cfg.workerApiKey}` } : {};
      const r = await fetch(`${cfg.workerUrl}/multiview`, { method: 'POST', headers, body: form });
      if (r.ok) {
        const data = await r.json();
        return res.json({ ok: true, mode: 'gpu', views: data.views });
      }
    } catch {}
  }

  res.json({
    ok: true,
    mode: 'local_prep',
    message: 'เตรียมช่อง 4 มุมเรียบร้อย (เชื่อมต่อ Colab/Modal GPU ที่เปิด Zero123++ เพื่อเจนมุมข้าง/ด้านหลังอัตโนมัติ)',
    views: [frontUrl, frontUrl, frontUrl, frontUrl],
  });
});

// ==========================================================
// 5. PHASE 4: AI TEXTURE RE-PAINTING ON EXISTING 3D MODELS
// ==========================================================
app.get('/api/repaint/presets', (_req, res) => {
  res.json({
    presets: Object.entries(REPAINT_PRESETS).map(([id, p]) => ({ id, label: p.label })),
  });
});

app.post('/api/assets/:id/repaint', async (req, res) => {
  const { ownerKey, username } = await resolveOwnerKey(req);
  const srcAsset = await assetStore.getById(req.params.id);
  if (!srcAsset) return res.status(404).json({ ok: false, error: 'Source asset not found' });

  const { prompt = '', presetId = '' } = req.body || {};
  const cfg = await readJson(CONFIG_DB, DEFAULT_CONFIG);
  const cost = cfg.workerMode === 'demo' ? 0 : ACTION_COSTS.repaint;
  const charge = await billingStore.chargeCredits(ownerKey, cost, `AI Re-Paint: ${srcAsset.name}`);
  if (!charge.ok) return res.status(402).json({ ok: false, error: charge.error });

  const newId = crypto.randomUUID().slice(0, 8);
  const newFilename = `${newId}.glb`;
  const srcPath = path.join(MODELS_DIR, srcAsset.filename);
  const outPath = path.join(MODELS_DIR, newFilename);

  let styleLabel = prompt.slice(0, 32) || 'Re-Painted';
  let publicUrl = `/storage/models/${newFilename}`;

  try {
    if (cfg.workerMode !== 'demo' && cfg.workerUrl) {
      const form = new FormData();
      form.append('model', new Blob([await fs.readFile(srcPath)]), srcAsset.filename);
      form.append('prompt', prompt || REPAINT_PRESETS[presetId]?.label || 'glossy white and navy armor');
      const headers = cfg.workerApiKey ? { Authorization: `Bearer ${cfg.workerApiKey}` } : {};
      const r = await fetch(`${cfg.workerUrl}/repaint`, { method: 'POST', headers, body: form });
      if (r.ok) {
        const buf = Buffer.from(await r.arrayBuffer());
        const stored = await storageAdapter.putObject(newFilename, buf);
        publicUrl = stored.publicUrl;
      } else {
        const rep = await repaintGlbLocal({ inputPath: srcPath, outputPath: outPath, prompt, presetId });
        styleLabel = rep.styleLabel;
        const stored = await storageAdapter.putObject(newFilename, await fs.readFile(outPath));
        publicUrl = stored.publicUrl;
      }
    } else {
      const rep = await repaintGlbLocal({ inputPath: srcPath, outputPath: outPath, prompt, presetId });
      styleLabel = rep.styleLabel;
      const stored = await storageAdapter.putObject(newFilename, await fs.readFile(outPath));
      publicUrl = stored.publicUrl;
    }

    const stat = await fs.stat(outPath);
    const newAsset = {
      ...srcAsset,
      id: newId,
      name: `${srcAsset.name} [${styleLabel}]`,
      engine: cfg.workerMode === 'demo' ? 'AI Re-Paint (Local PBR)' : 'Hunyuan3D-Paint (GPU)',
      createdBy: username,
      filename: newFilename,
      modelUrl: publicUrl,
      byteSize: stat.size,
      createdAt: new Date().toISOString(),
    };

    await assetStore.create(newAsset);
    res.json({ ok: true, asset: newAsset, charged: cost });
  } catch (e) {
    res.status(500).json({ ok: false, error: `Re-Paint failed: ${e.message}` });
  }
});

// ==========================================================
// 6. TEAM ASSET LIBRARY + FREE MULTI-FORMAT EXPORT
// ==========================================================
app.get('/api/assets', async (req, res) => {
  const wsId = req.query.workspaceId ? String(req.query.workspaceId) : null;
  const filtered = await assetStore.list(wsId);
  res.json({ assets: filtered });
});

app.delete('/api/assets/:id', async (req, res) => {
  const { username } = await resolveOwnerKey(req);
  const target = await assetStore.getById(req.params.id);
  if (!target) return res.status(404).json({ error: 'Asset not found' });
  if (target.createdBy && target.createdBy !== 'Guest' && target.createdBy !== username) {
    return res.status(403).json({ error: 'Only the creator can delete this asset' });
  }
  await assetStore.remove(req.params.id);
  await storageAdapter.deleteObject(target.filename);
  res.json({ ok: true });
});

app.post('/api/assets/import', upload.single('model'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Missing .glb/.gltf model file' });
  const { username } = await resolveOwnerKey(req);
  const id = crypto.randomUUID().slice(0, 8);
  const ext = path.extname(req.file.originalname || '.glb').toLowerCase() || '.glb';
  const filename = `${id}${ext}`;
  const rawBuf = await fs.readFile(req.file.path);
  await fs.unlink(req.file.path).catch(() => {});

  const stored = await storageAdapter.putObject(filename, rawBuf);
  const asset = {
    id,
    workspaceId: req.body.workspaceId || 'ws_default',
    createdBy: username,
    name: req.body.name || req.file.originalname.replace(ext, ''),
    engine: 'imported',
    quality: 'Imported',
    polycount: 0,
    filename,
    modelUrl: stored.publicUrl,
    previewImageUrl: null,
    byteSize: rawBuf.length,
    createdAt: new Date().toISOString(),
  };

  await assetStore.create(asset);
  res.json({ ok: true, asset });
});

app.get('/api/assets/:id/download', async (req, res) => {
  const asset = await assetStore.getById(req.params.id);
  if (!asset) return res.status(404).json({ error: 'Asset not found' });
  const cleanName = `${asset.name.replace(/[^a-zA-Z0-9_-]/g, '_')}.glb`;
  res.download(path.join(MODELS_DIR, asset.filename), cleanName);
});

app.get('/api/assets/:id/download/stl', async (req, res) => {
  const asset = await assetStore.getById(req.params.id);
  if (!asset) return res.status(404).json({ error: 'Asset not found' });
  try {
    const { buffer } = await convertGlbToStlBuffer(path.join(MODELS_DIR, asset.filename));
    const cleanName = `${asset.name.replace(/[^a-zA-Z0-9_-]/g, '_')}.stl`;
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${cleanName}"`);
    res.send(buffer);
  } catch (e) {
    res.status(500).json({ error: `STL conversion failed: ${e.message}` });
  }
});

app.post('/api/blender/export-fbx', async (req, res) => {
  const { assetId } = req.body || {};
  const asset = await assetStore.getById(assetId);
  if (!asset) return res.status(404).json({ ok: false, message: 'Asset not found' });

  const cfg = await readJson(CONFIG_DB, DEFAULT_CONFIG);
  const fbxFile = `${asset.id}.fbx`;
  const result = await convertGlbToFbxViaBlender({
    glbPath: path.join(MODELS_DIR, asset.filename),
    fbxOutPath: path.join(MODELS_DIR, fbxFile),
    host: cfg.blenderHost,
    port: cfg.blenderPort,
  });

  if (!result.ok) return res.json(result);
  res.json({ ok: true, downloadUrl: `/storage/models/${fbxFile}`, message: 'Exported .FBX via Blender!' });
});

// ==========================================================
// 7. TEXT-TO-3D, PROMPT ENHANCER & MULTI-VIEW IMAGE-TO-3D
// ==========================================================
const ART_STYLE_DESCRIPTORS = {
  realistic: 'photorealistic PBR materials, micro-surface detail, studio 3D asset',
  stylized: 'stylized hand-painted game asset, expressive proportions, vibrant albedo',
  scifi: 'hard-surface sci-fi cyber design, precision panel seams, metallic armor & emissive accents',
  lowpoly: 'clean faceted low-poly 3D game asset, crisp silhouette, optimized geometry',
  anime: 'anime 3D character style, clean cel-friendly surfaces, balanced silhouette',
  voxel: 'stylized voxel 3D sculpture, crisp cubic blocks, clean color separation',
  sculpture: 'fine art museum sculpture, matte marble and brushed bronze surface finish',
  dark_fantasy: 'dark fantasy ornate gothic metalwork, weathered steel and carved obsidian details',
};

app.post('/api/prompt/enhance', (req, res) => {
  const { prompt = '', artStyle = 'realistic', pose = 'none', delight = true } = req.body || {};
  const raw = String(prompt).trim();
  if (!raw) return res.status(400).json({ ok: false, error: 'กรุณาพิมพ์ไอเดียสั้นๆ ก่อนกด Enhance Prompt' });

  const styleDesc = ART_STYLE_DESCRIPTORS[artStyle] || ART_STYLE_DESCRIPTORS.realistic;
  const poseDesc =
    pose === 't_pose'
      ? ', standing upright in symmetrical T-pose with arms extended horizontally for rigging'
      : pose === 'a_pose'
        ? ', standing upright in symmetrical A-pose with arms angled slightly outward for rigging'
        : '';
  const lightingDesc = delight
    ? ', neutral delighted albedo without harsh baked shadows'
    : ', dramatic studio rim lighting';

  const enhanced = `${raw}, ${styleDesc}${poseDesc}${lightingDesc}, isolated single 3D object, centered, watertight clean topology, high-detail 3D model`;
  res.json({
    ok: true,
    enhanced: enhanced.slice(0, 1024),
    suggestedNegative: 'blurry, low quality, messy geometry, floating artifacts, background clutter, cropped, text, watermark',
  });
});

app.post('/api/generate/text', async (req, res) => {
  const body = req.body || {};
  const prompt = String(body.prompt || '').trim();
  if (!prompt) return res.status(400).json({ ok: false, error: 'กรุณาพิมพ์ Prompt อธิบายโมเดล 3D ที่ต้องการสร้าง' });

  const { ownerKey, username } = await resolveOwnerKey(req);
  const cfg = await readJson(CONFIG_DB, DEFAULT_CONFIG);
  const quality = body.quality || 'hd_pbr';
  const variations = Math.max(1, Math.min(4, Number(body.variations || 1)));
  const costPer = cfg.workerMode === 'demo' ? 0 : quality === 'hd_pbr' ? ACTION_COSTS.hd_pbr : ACTION_COSTS.draft;
  const totalCost = costPer * variations;
  const charge = await billingStore.chargeCredits(ownerKey, totalCost, `Text-to-3D x${variations} (${body.engine || 'hunyuan3d-2.1'})`);
  if (!charge.ok) return res.status(402).json({ ok: false, error: charge.error });

  const engine = body.engine || 'hunyuan3d-2.1';
  const polycount = Number(body.polycount || 35000);
  const topology = body.topology || 'quad';
  const symmetry = body.symmetry !== false;
  const artStyle = body.artStyle || 'realistic';
  const pose = body.pose || 'none';
  const negativePrompt = String(body.negativePrompt || '').trim().slice(0, 255);
  const textureRes = body.textureRes || '2k';
  const delight = body.delight !== false;
  const baseSeed = Number.isFinite(Number(body.seed)) && Number(body.seed) > 0
    ? Math.floor(Number(body.seed))
    : Math.floor(Math.random() * 899999 + 100000);
  const workspaceId = body.workspaceId || 'ws_default';
  const baseName = (String(body.name || '').trim() || prompt.slice(0, 36).replace(/\s+/g, '_')).slice(0, 52);

  const createdJobs = [];
  for (let v = 0; v < variations; v++) {
    const jobId = crypto.randomUUID().slice(0, 8);
    const varSeed = baseSeed + v * 101;
    const assetName = variations > 1 ? `${baseName}_v${v + 1}` : baseName;
    const job = {
      id: jobId,
      mode: 'text',
      status: 'queued',
      progress: 10,
      stage: `Encoding prompt ("${prompt.slice(0, 34)}…") & style (${artStyle})...`,
      prompt,
      negativePrompt,
      artStyle,
      pose,
      seed: varSeed,
      textureRes,
      delight,
      engine,
      quality,
      polycount,
      topology,
      symmetry,
      workspaceId,
      createdBy: username,
      viewCount: 1,
      assetName,
      previewImageUrl: null,
      asset: null,
      error: null,
      createdAt: new Date().toISOString(),
    };
    jobs.set(jobId, job);
    createdJobs.push(job);

    runTextGenerationJob(job).catch(async (err) => {
      job.status = 'failed';
      job.error = err?.message || String(err);
      job.stage = 'Text-to-3D generation failed';
      console.error(`[TEXT JOB FAILED ${job.id}]`, job.error);
      if (costPer > 0) {
        await billingStore.refundCredits(ownerKey, costPer, `Refund: Text-to-3D failed (${job.id})`).catch(() => {});
      }
    });
  }

  res.json({ ok: true, job: createdJobs[0], jobs: createdJobs, charged: totalCost });
});

function startSmoothProgressTicker(job, stages) {
  let pct = 2;
  job.progress = pct;
  job.stage = stages[0][1];
  const timer = setInterval(() => {
    if (job.status !== 'processing') {
      clearInterval(timer);
      return;
    }
    const step = pct < 35 ? 3 : pct < 70 ? 2 : 1;
    pct = Math.min(94, pct + step);
    job.progress = pct;
    for (let i = stages.length - 1; i >= 0; i--) {
      if (pct >= stages[i][0]) {
        job.stage = stages[i][1];
        break;
      }
    }
  }, 550);
  return () => clearInterval(timer);
}

async function runTextGenerationJob(job) {
  const cfg = await readJson(CONFIG_DB, DEFAULT_CONFIG);
  const outFilename = `${job.id}.glb`;
  const outPath = path.join(MODELS_DIR, outFilename);
  job.status = 'processing';
  job.progress = 2;

  let glbBuffer;
  if (cfg.workerMode !== 'demo' && cfg.workerUrl) {
    const stopTicker = startSmoothProgressTicker(job, [
      [2, `Connecting to ${cfg.workerMode.toUpperCase()} GPU worker...`],
      [14, `Encoding prompt ("${job.prompt.slice(0, 28)}…") & ${job.artStyle} concept...`],
      [36, `Sculpting 3D ${job.topology} geometry on GPU (${(job.polycount / 1000).toFixed(0)}k tris)...`],
      [72, `Refining surface detail & ${job.textureRes.toUpperCase()} PBR materials...`],
      [88, `Finalizing & packing binary .GLB mesh...`],
    ]);

    try {
      const buildTextForm = (q) => {
        const form = new FormData();
        form.append('prompt', job.prompt);
        form.append('negative_prompt', job.negativePrompt || '');
        form.append('art_style', job.artStyle);
        form.append('pose', job.pose);
        form.append('seed', String(job.seed));
        form.append('texture_res', job.textureRes);
        form.append('delight', String(job.delight));
        form.append('engine', job.engine);
        form.append('quality', q);
        form.append('polycount', String(job.polycount));
        form.append('topology', job.topology);
        form.append('symmetry', String(job.symmetry));
        return form;
      };

      const headers = cfg.workerApiKey ? { Authorization: `Bearer ${cfg.workerApiKey}` } : {};
      let resp = await fetch(`${cfg.workerUrl}/generate-text`, { method: 'POST', headers, body: buildTextForm(job.quality) });
      if (resp.status >= 500 && job.quality === 'hd_pbr') {
        console.warn(`[TEXT JOB ${job.id}] Worker returned ${resp.status} on hd_pbr — retrying automatically with draft shape mesh...`);
        job.stage = 'Colab Paint unavailable — sculpting clean 3D shape mesh...';
        job.quality = 'draft';
        resp = await fetch(`${cfg.workerUrl}/generate-text`, { method: 'POST', headers, body: buildTextForm('draft') });
      }
      if (!resp.ok) throw new Error(`GPU Worker error (${resp.status}): ${(await resp.text()).slice(0, 240)}`);
      glbBuffer = Buffer.from(await resp.arrayBuffer());
    } finally {
      stopTicker();
    }
  } else {
    const steps = [
      [28, `Synthesizing "${job.artStyle}" concept from prompt (seed ${job.seed})...`],
      [58, `Reconstructing 3D ${job.topology} mesh (${(job.polycount / 1000).toFixed(0)}k tris${job.pose !== 'none' ? `, ${job.pose.toUpperCase()}` : ''})...`],
      [84, `Baking ${job.textureRes.toUpperCase()} ${job.delight ? 'Delighted ' : ''}PBR material & packing GLB...`],
    ];
    for (const [pct, msg] of steps) {
      job.progress = pct;
      job.stage = msg;
      await new Promise((r) => setTimeout(r, 380));
    }
    await writeDemoGlb(outPath, {
      polycount: job.polycount,
      prompt: job.prompt,
      artStyle: job.artStyle,
      pose: job.pose,
      seed: job.seed,
    });
    glbBuffer = await fs.readFile(outPath);
  }

  job.progress = 93;
  job.stage = `Saving GLB via ${storageAdapter.driverName}...`;
  const stored = await storageAdapter.putObject(outFilename, glbBuffer);

  const asset = {
    id: job.id,
    workspaceId: job.workspaceId || 'ws_default',
    createdBy: job.createdBy || 'Guest',
    name: job.assetName,
    prompt: job.prompt,
    artStyle: job.artStyle,
    pose: job.pose,
    seed: job.seed,
    textureRes: job.textureRes,
    engine: cfg.workerMode === 'demo' ? `${job.engine} · Text (Demo)` : `${job.engine} · Text`,
    quality: job.quality === 'hd_pbr' ? `HD + ${job.textureRes.toUpperCase()} PBR` : 'Draft Fast',
    polycount: job.polycount,
    topology: job.topology,
    viewCount: 1,
    filename: outFilename,
    modelUrl: stored.publicUrl,
    previewImageUrl: null,
    byteSize: glbBuffer.length,
    createdAt: new Date().toISOString(),
  };

  await assetStore.create(asset);

  job.asset = asset;
  job.progress = 100;
  job.stage = 'Completed — ready for Particle Reconstruct, AI Re-Paint, export & Blender!';
  job.status = 'completed';
}

app.post(
  '/api/generate',
  upload.fields([
    { name: 'image', maxCount: 1 },
    { name: 'views', maxCount: 4 },
  ]),
  async (req, res) => {
    const viewFiles = req.files?.views || [];
    const mainImg = req.files?.image?.[0] || viewFiles[0];
    if (!mainImg) return res.status(400).json({ error: 'Please upload at least one reference image.' });

    const { ownerKey, username } = await resolveOwnerKey(req);
    const cfg = await readJson(CONFIG_DB, DEFAULT_CONFIG);
    const quality = req.body.quality || 'hd_pbr';
    const cost = cfg.workerMode === 'demo' ? 0 : quality === 'hd_pbr' ? ACTION_COSTS.hd_pbr : ACTION_COSTS.draft;
    const charge = await billingStore.chargeCredits(ownerKey, cost, `Generate 3D (${req.body.engine || 'hunyuan3d-2.1'})`);
    if (!charge.ok) return res.status(402).json({ ok: false, error: charge.error });

    const jobId = crypto.randomUUID().slice(0, 8);
    const engine = req.body.engine || 'hunyuan3d-2.1';
    const polycount = Number(req.body.polycount || 35000);
    const topology = req.body.topology || 'quad';
    const symmetry = req.body.symmetry === 'true';
    const removeBg = req.body.removeBg !== 'false';
    const workspaceId = req.body.workspaceId || 'ws_default';
    const assetName = (req.body.name || mainImg.originalname.replace(/\.[^.]+$/, '') || `Model_${jobId}`).slice(0, 60);

    const allUploaded = viewFiles.length > 0 ? viewFiles : [mainImg];
    const savedPaths = [];
    for (let i = 0; i < allUploaded.length; i++) {
      const f = allUploaded[i];
      const ext = path.extname(f.originalname || '.png') || '.png';
      const target = path.join(UPLOADS_DIR, `ref_${jobId}_v${i}${ext}`);
      await fs.rename(f.path, target);
      savedPaths.push(target);
    }

    const job = {
      id: jobId,
      status: 'queued',
      progress: 10,
      stage: savedPaths.length > 1
        ? `Preparing ${savedPaths.length}-angle Multi-View reference set...`
        : 'Preparing reference image & background isolation...',
      engine,
      quality,
      polycount,
      topology,
      symmetry,
      removeBg,
      workspaceId,
      createdBy: username,
      viewCount: savedPaths.length,
      assetName,
      previewImageUrl: `/storage/uploads/${path.basename(savedPaths[0])}`,
      asset: null,
      error: null,
      createdAt: new Date().toISOString(),
    };
    jobs.set(jobId, job);

    runGenerationJob(job, savedPaths).catch(async (err) => {
      job.status = 'failed';
      job.error = err?.message || String(err);
      job.stage = 'Generation failed';
      console.error(`[IMG JOB FAILED ${job.id}]`, job.error);
      if (cost > 0) {
        await billingStore.refundCredits(ownerKey, cost, `Refund: Image-to-3D failed (${job.id})`).catch(() => {});
      }
    });

    res.json({ ok: true, job, charged: cost });
  },
);

app.get('/api/jobs/:id', (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(404).json({ error: 'Job not found' });
  res.json({ job });
});

async function runGenerationJob(job, viewPaths) {
  const cfg = await readJson(CONFIG_DB, DEFAULT_CONFIG);
  const outFilename = `${job.id}.glb`;
  const outPath = path.join(MODELS_DIR, outFilename);
  job.status = 'processing';

  let glbBuffer;
  if (cfg.workerMode !== 'demo' && cfg.workerUrl) {
    const stopTicker = startSmoothProgressTicker(job, [
      [2, `Uploading ${viewPaths.length} view(s) to ${cfg.workerMode.toUpperCase()} GPU...`],
      [18, `Isolating subject & encoding reference geometry (${job.engine})...`],
      [40, `Sculpting 3D mesh on GPU (${(job.polycount / 1000).toFixed(0)}k tris)...`],
      [74, `Optimizing topology & surface normals...`],
      [90, `Packing binary .GLB asset...`],
    ]);

    try {
      const rawBuffers = await Promise.all(viewPaths.map((vp) => fs.readFile(vp)));
      const buildImgForm = (q) => {
        const form = new FormData();
        form.append('image', new Blob([rawBuffers[0]]), path.basename(viewPaths[0]));
        for (let i = 0; i < viewPaths.length; i++) {
          form.append('views', new Blob([rawBuffers[i]]), path.basename(viewPaths[i]));
        }
        form.append('engine', job.engine);
        form.append('quality', q);
        form.append('polycount', String(job.polycount));
        form.append('topology', job.topology);
        form.append('symmetry', String(job.symmetry));
        form.append('remove_bg', String(job.removeBg));
        return form;
      };

      const headers = cfg.workerApiKey ? { Authorization: `Bearer ${cfg.workerApiKey}` } : {};
      let resp = await fetch(`${cfg.workerUrl}/generate`, { method: 'POST', headers, body: buildImgForm(job.quality) });
      if (resp.status >= 500 && job.quality === 'hd_pbr') {
        console.warn(`[IMG JOB ${job.id}] Worker returned ${resp.status} on hd_pbr — retrying automatically with draft shape mesh...`);
        job.stage = 'Colab Paint unavailable — sculpting clean 3D shape mesh...';
        job.quality = 'draft';
        resp = await fetch(`${cfg.workerUrl}/generate`, { method: 'POST', headers, body: buildImgForm('draft') });
      }
      if (!resp.ok) throw new Error(`GPU Worker error (${resp.status}): ${(await resp.text()).slice(0, 240)}`);
      glbBuffer = Buffer.from(await resp.arrayBuffer());
    } finally {
      stopTicker();
    }
  } else {
    const steps = [
      [28, `Removing background on ${viewPaths.length} view(s)...`],
      [56, `Running ${job.engine} geometry + Auto-Retopo (${(job.polycount / 1000).toFixed(0)}k, Demo Mode)...`],
      [84, 'Baking PBR ceramic/metallic material & packing binary GLB...'],
    ];
    for (const [pct, msg] of steps) {
      job.progress = pct;
      job.stage = msg;
      await new Promise((r) => setTimeout(r, 420));
    }
    await writeDemoGlb(outPath, { polycount: job.polycount });
    glbBuffer = await fs.readFile(outPath);
  }

  job.progress = 92;
  job.stage = `Saving GLB via ${storageAdapter.driverName}...`;
  const stored = await storageAdapter.putObject(outFilename, glbBuffer);

  const asset = {
    id: job.id,
    workspaceId: job.workspaceId || 'ws_default',
    createdBy: job.createdBy || 'Guest',
    name: job.assetName,
    engine: cfg.workerMode === 'demo' ? `${job.engine} (Demo)` : job.engine,
    quality: job.quality === 'hd_pbr' ? 'HD + Native PBR' : 'Draft Fast',
    polycount: job.polycount,
    topology: job.topology,
    viewCount: viewPaths.length,
    filename: outFilename,
    modelUrl: stored.publicUrl,
    previewImageUrl: job.previewImageUrl,
    byteSize: glbBuffer.length,
    createdAt: new Date().toISOString(),
  };

  await assetStore.create(asset);

  job.asset = asset;
  job.progress = 100;
  job.stage = 'Completed — ready for AI Re-Paint, free export, share & Blender!';
  job.status = 'completed';
}

// ==========================================================
// 8. BLENDER BRIDGE
// ==========================================================
app.post('/api/blender/send', async (req, res) => {
  const {
    assetId,
    targetHeight = 1.75,
    clearScene = false,
    setupStudio = true,
    enhancePbr = true,
    autoRig = false,
  } = req.body || {};

  const asset = await assetStore.getById(assetId);
  if (!asset) return res.status(404).json({ ok: false, message: 'Asset not found' });

  const cfg = await readJson(CONFIG_DB, DEFAULT_CONFIG);
  const result = await sendGlbToBlender({
    glbPath: path.join(MODELS_DIR, asset.filename),
    host: cfg.blenderHost,
    port: cfg.blenderPort,
    targetHeight,
    clearScene,
    setupStudio,
    enhancePbr,
    autoRig,
  });
  res.json(result);
});

app.get('/api/blender/script/:id', async (req, res) => {
  const asset = await assetStore.getById(req.params.id);
  if (!asset) return res.status(404).send('Asset not found');
  const autoRig = req.query.rig === '1';
  const script = buildBlenderImportScript(path.join(MODELS_DIR, asset.filename), {
    setupStudio: true,
    enhancePbr: true,
    autoRig,
  });
  res.setHeader('Content-Type', 'text/x-python; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="forge3d_${autoRig ? 'rig_' : ''}${asset.id}.py"`);
  res.send(script);
});

// ==========================================================
// 9. PRODUCTION STATIC SPA SERVING
// ==========================================================
if (existsSync(path.join(DIST_DIR, 'index.html'))) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/storage')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '0.0.0.0';
app.listen(PORT, HOST, () => {
  console.log(
    `Forge3D Studio API v4.0 (SaaS + Re-Paint) listening on http://${HOST}:${PORT} [storage:${storageAdapter.driverName}, db:${dbDriver}]`,
  );
});
