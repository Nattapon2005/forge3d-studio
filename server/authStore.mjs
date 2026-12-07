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
      const res = await this.pool.query(`SELECT id, username, email FROM users WHERE id = $1 LIMIT 1`, [decoded.userId]);
      const user = res.rows[0];
      if (!user) return { user: null, workspaces: await this._pgUserWorkspaces(null) };
      return {
        user: { id: user.id, username: user.username, email: user.email },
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
      user: { id: user.id, username: user.username, email: user.email },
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
