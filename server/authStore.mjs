import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Forge3D Studio — Zero-Dependency Team Auth, Workspaces & Share Links Store
 * Uses Node's built-in scrypt password hashing + HMAC-SHA256 signed tokens.
 * Persists locally in storage/team_db.json (ready to swap to PostgreSQL via db/schema.sql).
 */
export class TeamStore {
  constructor(dbPath, secret = process.env.FORGE3D_AUTH_SECRET || 'forge3d-local-dev-secret-change-in-prod') {
    this.dbPath = dbPath;
    this.secret = secret;
  }

  async _read() {
    try {
      return JSON.parse(await fs.readFile(this.dbPath, 'utf8'));
    } catch {
      const initial = {
        users: [],
        workspaces: [
          {
            id: 'ws_default',
            name: 'Default Team Studio',
            inviteCode: 'FORGE-TEAM',
            ownerId: 'system',
            memberIds: [],
            createdAt: new Date().toISOString(),
          },
        ],
        shareLinks: [],
      };
      await this._write(initial);
      return initial;
    }
  }

  async _write(data) {
    await fs.mkdir(path.dirname(this.dbPath), { recursive: true });
    await fs.writeFile(this.dbPath, JSON.stringify(data, null, 2), 'utf8');
  }

  _hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
    const derived = crypto.scryptSync(String(password), salt, 32).toString('hex');
    return `${salt}:${derived}`;
  }

  _verifyPassword(password, stored) {
    const [salt, hash] = String(stored || '').split(':');
    if (!salt || !hash) return false;
    const derived = crypto.scryptSync(String(password), salt, 32).toString('hex');
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(derived, 'hex'));
  }

  signToken(payload) {
    const body = Buffer.from(JSON.stringify({ ...payload, iat: Date.now() })).toString('base64url');
    const sig = crypto.createHmac('sha256', this.secret).update(body).digest('base64url');
    return `${body}.${sig}`;
  }

  verifyToken(token) {
    if (!token || !token.includes('.')) return null;
    const [body, sig] = token.split('.');
    const expected = crypto.createHmac('sha256', this.secret).update(body).digest('base64url');
    if (sig.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    try {
      return JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    } catch {
      return null;
    }
  }

  async register({ username, email, password }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(username || '').trim();
    if (!cleanName || !cleanEmail || String(password || '').length < 4) {
      throw new Error('กรุณากรอกชื่อ อีเมล และรหัสผ่านอย่างน้อย 4 ตัวอักษร');
    }

    const db = await this._read();
    if (db.users.some((u) => u.email === cleanEmail)) {
      throw new Error('อีเมลนี้ถูกสมัครใช้งานแล้ว');
    }

    const user = {
      id: `usr_${crypto.randomUUID().slice(0, 8)}`,
      username: cleanName,
      email: cleanEmail,
      passwordHash: this._hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);

    // Add to default studio + create personal workspace
    const defWs = db.workspaces.find((w) => w.id === 'ws_default');
    if (defWs && !defWs.memberIds.includes(user.id)) {
      defWs.memberIds.push(user.id);
    }

    await this._write(db);
    const token = this.signToken({ userId: user.id, username: user.username, email: user.email });
    return {
      token,
      user: { id: user.id, username: user.username, email: user.email },
      workspaces: this._userWorkspaces(db, user.id),
    };
  }

  async login({ email, password }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const db = await this._read();
    const user = db.users.find((u) => u.email === cleanEmail);
    if (!user || !this._verifyPassword(password, user.passwordHash)) {
      throw new Error('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
    }
    const token = this.signToken({ userId: user.id, username: user.username, email: user.email });
    return {
      token,
      user: { id: user.id, username: user.username, email: user.email },
      workspaces: this._userWorkspaces(db, user.id),
    };
  }

  _userWorkspaces(db, userId) {
    return db.workspaces.filter((w) => w.id === 'ws_default' || w.ownerId === userId || w.memberIds.includes(userId));
  }

  async getSessionInfo(token) {
    const decoded = this.verifyToken(token);
    const db = await this._read();
    if (!decoded) {
      return { user: null, workspaces: db.workspaces.filter((w) => w.id === 'ws_default') };
    }
    const user = db.users.find((u) => u.id === decoded.userId);
    if (!user) return { user: null, workspaces: db.workspaces.filter((w) => w.id === 'ws_default') };
    return {
      user: { id: user.id, username: user.username, email: user.email },
      workspaces: this._userWorkspaces(db, user.id),
    };
  }

  async createWorkspace({ name, ownerId }) {
    const clean = String(name || '').trim();
    if (!clean) throw new Error('กรุณาตั้งชื่อ Workspace');
    const db = await this._read();
    const inviteCode = `F3D-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const ws = {
      id: `ws_${crypto.randomUUID().slice(0, 8)}`,
      name: clean,
      inviteCode,
      ownerId: ownerId || 'guest',
      memberIds: ownerId ? [ownerId] : [],
      createdAt: new Date().toISOString(),
    };
    db.workspaces.push(ws);
    await this._write(db);
    return ws;
  }

  async joinWorkspace({ inviteCode, userId }) {
    const code = String(inviteCode || '').trim().toUpperCase();
    const db = await this._read();
    const ws = db.workspaces.find((w) => w.inviteCode.toUpperCase() === code);
    if (!ws) throw new Error('ไม่พบ Invite Code นี้');
    if (userId && !ws.memberIds.includes(userId)) {
      ws.memberIds.push(userId);
      await this._write(db);
    }
    return ws;
  }

  async createShareLink({ assetId, createdBy = 'guest' }) {
    const db = await this._read();
    const existing = db.shareLinks.find((s) => s.assetId === assetId);
    if (existing) return existing;
    const share = {
      shareId: crypto.randomBytes(5).toString('hex'),
      assetId,
      createdBy,
      views: 0,
      createdAt: new Date().toISOString(),
    };
    db.shareLinks.push(share);
    await this._write(db);
    return share;
  }

  async resolveShareLink(shareId) {
    const db = await this._read();
    const share = db.shareLinks.find((s) => s.shareId === shareId);
    if (!share) return null;
    share.views = (share.views || 0) + 1;
    await this._write(db);
    return share;
  }
}

