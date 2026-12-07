import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Forge3D Studio — Dual-Mode Team Auth, Workspaces & Share Links Store
 * Uses Node's built-in scrypt password hashing + HMAC-SHA256 signed tokens.
 * Supports PostgreSQL (via db/schema.sql) when DATABASE_URL is configured,
 * with automatic fallback to local JSON in storage/team_db.json.
 */
export class TeamStore {
  constructor(dbPath, secret = process.env.FORGE3D_AUTH_SECRET || 'forge3d-local-dev-secret-change-in-prod', pool = null) {
    this.dbPath = dbPath;
    this.secret = secret;
    this.pool = pool;
    this.otpMap = new Map(); // email -> { hash, salt, expiresAt, cooldownUntil, attempts }
  }

  _serializeUser(u) {
    return {
      id: u.id,
      username: u.username,
      email: u.email,
      avatarUrl: u.avatarUrl || u.avatar_url || null,
      emailVerified: Boolean(u.emailVerified ?? u.email_verified ?? false),
      provider: u.googleId || u.google_id ? 'google' : u.passwordHash || u.password_hash ? 'password' : 'otp',
    };
  }

  createEmailOtp(email) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('กรุณากรอกอีเมลให้ถูกต้อง');
    }
    const now = Date.now();
    const prev = this.otpMap.get(cleanEmail);
    if (prev && prev.cooldownUntil > now) {
      const waitSec = Math.ceil((prev.cooldownUntil - now) / 1000);
      throw new Error(`กรุณารอ ${waitSec} วินาทีก่อนขอรหัส OTP ใหม่`);
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(12).toString('hex');
    const hash = crypto.createHash('sha256').update(`${salt}:${code}`).digest('hex');
    this.otpMap.set(cleanEmail, {
      hash,
      salt,
      expiresAt: now + 5 * 60 * 1000,
      cooldownUntil: now + 30 * 1000,
      attempts: 0,
    });
    return { email: cleanEmail, code, expiresMinutes: 5 };
  }

  verifyEmailOtp(email, code) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanCode = String(code || '').replace(/\D/g, '').trim();
    const entry = this.otpMap.get(cleanEmail);
    if (!entry) throw new Error('ยังไม่ได้ขอรหัส OTP หรือรหัสหมดอายุแล้ว กรุณากดขอรหัสใหม่');
    if (Date.now() > entry.expiresAt) {
      this.otpMap.delete(cleanEmail);
      throw new Error('รหัส OTP หมดอายุแล้ว กรุณากดขอรหัสใหม่');
    }
    entry.attempts += 1;
    if (entry.attempts > 5) {
      this.otpMap.delete(cleanEmail);
      throw new Error('กรอกรหัสผิดเกิน 5 ครั้ง กรุณากดขอรหัส OTP ใหม่');
    }
    const candidate = crypto.createHash('sha256').update(`${entry.salt}:${cleanCode}`).digest('hex');
    const match = crypto.timingSafeEqual(Buffer.from(entry.hash, 'hex'), Buffer.from(candidate, 'hex'));
    if (!match) {
      throw new Error(`รหัส OTP ไม่ถูกต้อง (เหลือโอกาสอีก ${5 - entry.attempts} ครั้ง)`);
    }
    this.otpMap.delete(cleanEmail);
    return cleanEmail;
  }

  async upsertGoogleUser({ googleId, email, username, avatarUrl = null }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(username || cleanEmail.split('@')[0] || 'Creator').trim();
    if (!cleanEmail) throw new Error('Google account missing email address');

    if (this.pool) {
      const existing = await this.pool.query(
        `SELECT id, username, email, google_id, avatar_url, email_verified, password_hash
         FROM users WHERE google_id = $1 OR email = $2 LIMIT 1`,
        [googleId, cleanEmail],
      );
      let userRow = existing.rows[0];
      if (userRow) {
        const upd = await this.pool.query(
          `UPDATE users SET google_id = COALESCE(google_id, $2), avatar_url = COALESCE($3, avatar_url), email_verified = TRUE
           WHERE id = $1 RETURNING id, username, email, google_id, avatar_url, email_verified, password_hash`,
          [userRow.id, googleId, avatarUrl],
        );
        userRow = upd.rows[0];
      } else {
        const userId = `usr_${crypto.randomUUID().slice(0, 8)}`;
        const ins = await this.pool.query(
          `INSERT INTO users (id, username, email, google_id, avatar_url, email_verified)
           VALUES ($1, $2, $3, $4, $5, TRUE)
           RETURNING id, username, email, google_id, avatar_url, email_verified, password_hash`,
          [userId, cleanName, cleanEmail, googleId, avatarUrl],
        );
        userRow = ins.rows[0];
        await this.pool.query(
          `INSERT INTO workspace_members (workspace_id, user_id, role)
           VALUES ('ws_default', $1, 'member') ON CONFLICT DO NOTHING`,
          [userId],
        );
      }
      const user = this._serializeUser(userRow);
      const token = this.signToken({ userId: user.id, username: user.username, email: user.email });
      return { token, user, workspaces: await this._pgUserWorkspaces(user.id) };
    }

    const db = await this._read();
    let user = db.users.find((u) => (googleId && u.googleId === googleId) || u.email === cleanEmail);
    if (user) {
      user.googleId = user.googleId || googleId;
      user.avatarUrl = avatarUrl || user.avatarUrl || null;
      user.emailVerified = true;
    } else {
      user = {
        id: `usr_${crypto.randomUUID().slice(0, 8)}`,
        username: cleanName,
        email: cleanEmail,
        passwordHash: null,
        googleId,
        avatarUrl,
        emailVerified: true,
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);
      const defWs = db.workspaces.find((w) => w.id === 'ws_default');
      if (defWs && !defWs.memberIds.includes(user.id)) defWs.memberIds.push(user.id);
    }
    await this._write(db);
    const outUser = this._serializeUser(user);
    const token = this.signToken({ userId: outUser.id, username: outUser.username, email: outUser.email });
    return { token, user: outUser, workspaces: this._userWorkspaces(db, outUser.id) };
  }

  async upsertOtpUser({ email, username }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const fallbackName = String(username || '').trim() || cleanEmail.split('@')[0] || 'Creator';

    if (this.pool) {
      const existing = await this.pool.query(
        `SELECT id, username, email, google_id, avatar_url, email_verified, password_hash
         FROM users WHERE email = $1 LIMIT 1`,
        [cleanEmail],
      );
      let userRow = existing.rows[0];
      if (userRow) {
        const upd = await this.pool.query(
          `UPDATE users SET email_verified = TRUE WHERE id = $1
           RETURNING id, username, email, google_id, avatar_url, email_verified, password_hash`,
          [userRow.id],
        );
        userRow = upd.rows[0];
      } else {
        const userId = `usr_${crypto.randomUUID().slice(0, 8)}`;
        const ins = await this.pool.query(
          `INSERT INTO users (id, username, email, email_verified)
           VALUES ($1, $2, $3, TRUE)
           RETURNING id, username, email, google_id, avatar_url, email_verified, password_hash`,
          [userId, fallbackName, cleanEmail],
        );
        userRow = ins.rows[0];
        await this.pool.query(
          `INSERT INTO workspace_members (workspace_id, user_id, role)
           VALUES ('ws_default', $1, 'member') ON CONFLICT DO NOTHING`,
          [userId],
        );
      }
      const user = this._serializeUser(userRow);
      const token = this.signToken({ userId: user.id, username: user.username, email: user.email });
      return { token, user, workspaces: await this._pgUserWorkspaces(user.id) };
    }

    const db = await this._read();
    let user = db.users.find((u) => u.email === cleanEmail);
    if (user) {
      user.emailVerified = true;
      if (username && username.trim()) user.username = username.trim();
    } else {
      user = {
        id: `usr_${crypto.randomUUID().slice(0, 8)}`,
        username: fallbackName,
        email: cleanEmail,
        passwordHash: null,
        googleId: null,
        avatarUrl: null,
        emailVerified: true,
        createdAt: new Date().toISOString(),
      };
      db.users.push(user);
      const defWs = db.workspaces.find((w) => w.id === 'ws_default');
      if (defWs && !defWs.memberIds.includes(user.id)) defWs.memberIds.push(user.id);
    }
    await this._write(db);
    const outUser = this._serializeUser(user);
    const token = this.signToken({ userId: outUser.id, username: outUser.username, email: outUser.email });
    return { token, user: outUser, workspaces: this._userWorkspaces(db, outUser.id) };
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

  async _pgUserWorkspaces(userId) {
    const res = userId
      ? await this.pool.query(
          `SELECT w.id, w.name, w.invite_code, w.owner_id, w.created_at,
                  COALESCE(array_agg(wm.user_id) FILTER (WHERE wm.user_id IS NOT NULL), '{}') AS member_ids
           FROM workspaces w
           LEFT JOIN workspace_members wm ON wm.workspace_id = w.id
           WHERE w.id = 'ws_default'
              OR w.owner_id = $1
              OR EXISTS (SELECT 1 FROM workspace_members m WHERE m.workspace_id = w.id AND m.user_id = $1)
           GROUP BY w.id
           ORDER BY w.created_at ASC`,
          [userId],
        )
      : await this.pool.query(
          `SELECT id, name, invite_code, owner_id, created_at, '{}'::text[] AS member_ids
           FROM workspaces WHERE id = 'ws_default'`,
        );

    return res.rows.map((r) => ({
      id: r.id,
      name: r.name,
      inviteCode: r.invite_code,
      ownerId: r.owner_id || 'system',
      memberIds: r.member_ids || [],
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    }));
  }

  async register({ username, email, password }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(username || '').trim();
    if (!cleanName || !cleanEmail || String(password || '').length < 4) {
      throw new Error('กรุณากรอกชื่อ อีเมล และรหัสผ่านอย่างน้อย 4 ตัวอักษร');
    }

    if (this.pool) {
      const exists = await this.pool.query(`SELECT id FROM users WHERE email = $1 LIMIT 1`, [cleanEmail]);
      if (exists.rowCount > 0) throw new Error('อีเมลนี้ถูกสมัครใช้งานแล้ว');

      const userId = `usr_${crypto.randomUUID().slice(0, 8)}`;
      const pwHash = this._hashPassword(password);
      await this.pool.query(
        `INSERT INTO users (id, username, email, password_hash) VALUES ($1, $2, $3, $4)`,
        [userId, cleanName, cleanEmail, pwHash],
      );
      await this.pool.query(
        `INSERT INTO workspace_members (workspace_id, user_id, role)
         VALUES ('ws_default', $1, 'member') ON CONFLICT DO NOTHING`,
        [userId],
      );

      const token = this.signToken({ userId, username: cleanName, email: cleanEmail });
      return {
        token,
        user: { id: userId, username: cleanName, email: cleanEmail },
        workspaces: await this._pgUserWorkspaces(userId),
      };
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

    if (this.pool) {
      const res = await this.pool.query(
        `SELECT id, username, email, password_hash FROM users WHERE email = $1 LIMIT 1`,
        [cleanEmail],
      );
      const user = res.rows[0];
      if (!user || !this._verifyPassword(password, user.password_hash)) {
        throw new Error('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
      }
      const token = this.signToken({ userId: user.id, username: user.username, email: user.email });
      return {
        token,
        user: { id: user.id, username: user.username, email: user.email },
        workspaces: await this._pgUserWorkspaces(user.id),
      };
    }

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

    if (this.pool) {
      if (!decoded) {
        return { user: null, workspaces: await this._pgUserWorkspaces(null) };
      }
      const res = await this.pool.query(
        `SELECT id, username, email, google_id, avatar_url, email_verified, password_hash FROM users WHERE id = $1 LIMIT 1`,
        [decoded.userId],
      );
      const user = res.rows[0];
      if (!user) return { user: null, workspaces: await this._pgUserWorkspaces(null) };
      return {
        user: this._serializeUser(user),
        workspaces: await this._pgUserWorkspaces(user.id),
      };
    }

    const db = await this._read();
    if (!decoded) {
      return { user: null, workspaces: db.workspaces.filter((w) => w.id === 'ws_default') };
    }
    const user = db.users.find((u) => u.id === decoded.userId);
    if (!user) return { user: null, workspaces: db.workspaces.filter((w) => w.id === 'ws_default') };
    return {
      user: this._serializeUser(user),
      workspaces: this._userWorkspaces(db, user.id),
    };
  }

  async createWorkspace({ name, ownerId }) {
    const clean = String(name || '').trim();
    if (!clean) throw new Error('กรุณาตั้งชื่อ Workspace');
    const id = `ws_${crypto.randomUUID().slice(0, 8)}`;
    const inviteCode = `F3D-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const createdAt = new Date().toISOString();

    if (this.pool) {
      await this.pool.query(
        `INSERT INTO workspaces (id, name, invite_code, owner_id, created_at) VALUES ($1, $2, $3, $4, $5)`,
        [id, clean, inviteCode, ownerId || 'guest', createdAt],
      );
      if (ownerId && ownerId !== 'guest') {
        await this.pool.query(
          `INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ($1, $2, 'owner') ON CONFLICT DO NOTHING`,
          [id, ownerId],
        );
      }
      return { id, name: clean, inviteCode, ownerId: ownerId || 'guest', memberIds: ownerId ? [ownerId] : [], createdAt };
    }

    const db = await this._read();
    const ws = {
      id,
      name: clean,
      inviteCode,
      ownerId: ownerId || 'guest',
      memberIds: ownerId ? [ownerId] : [],
      createdAt,
    };
    db.workspaces.push(ws);
    await this._write(db);
    return ws;
  }

  async joinWorkspace({ inviteCode, userId }) {
    const code = String(inviteCode || '').trim().toUpperCase();

    if (this.pool) {
      const res = await this.pool.query(
        `SELECT id, name, invite_code, owner_id, created_at FROM workspaces WHERE UPPER(invite_code) = $1 LIMIT 1`,
        [code],
      );
      const row = res.rows[0];
      if (!row) throw new Error('ไม่พบ Invite Code นี้');
      if (userId) {
        await this.pool.query(
          `INSERT INTO workspace_members (workspace_id, user_id, role) VALUES ($1, $2, 'member') ON CONFLICT DO NOTHING`,
          [row.id, userId],
        );
      }
      return {
        id: row.id,
        name: row.name,
        inviteCode: row.invite_code,
        ownerId: row.owner_id || 'system',
        memberIds: userId ? [userId] : [],
        createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
      };
    }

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
    if (this.pool) {
      const existing = await this.pool.query(
        `SELECT share_id, asset_id, created_by, views, created_at FROM share_links WHERE asset_id = $1 LIMIT 1`,
        [assetId],
      );
      if (existing.rows[0]) {
        const r = existing.rows[0];
        return {
          shareId: r.share_id,
          assetId: r.asset_id,
          createdBy: r.created_by || 'guest',
          views: Number(r.views || 0),
          createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        };
      }
      const shareId = crypto.randomBytes(5).toString('hex');
      const createdAt = new Date().toISOString();
      await this.pool.query(
        `INSERT INTO share_links (share_id, asset_id, created_by, views, created_at) VALUES ($1, $2, $3, 0, $4)`,
        [shareId, assetId, createdBy, createdAt],
      );
      return { shareId, assetId, createdBy, views: 0, createdAt };
    }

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
    if (this.pool) {
      const res = await this.pool.query(
        `UPDATE share_links SET views = views + 1 WHERE share_id = $1
         RETURNING share_id, asset_id, created_by, views, created_at`,
        [shareId],
      );
      const r = res.rows[0];
      if (!r) return null;
      return {
        shareId: r.share_id,
        assetId: r.asset_id,
        createdBy: r.created_by || 'guest',
        views: Number(r.views || 1),
        createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
      };
    }

    const db = await this._read();
    const share = db.shareLinks.find((s) => s.shareId === shareId);
    if (!share) return null;
    share.views = (share.views || 0) + 1;
    await this._write(db);
    return share;
  }
}
