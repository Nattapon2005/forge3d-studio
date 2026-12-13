import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Forge3D Studio — Dual-Mode SaaS Credits, Thai PromptPay EMVCo QR & Stripe Billing Store
 * Supports PostgreSQL (atomic credit transactions via db/schema.sql) when DATABASE_URL is configured,
 * with automatic fallback to local JSON in storage/billing_db.json.
 * Note: Exporting .GLB / .OBJ / .STL / .FBX is ALWAYS 0 credits (100% Free Forever!).
 */

export const CREDIT_PACKAGES = [
  { id: 'starter', name: 'Starter Pack', priceThb: 50, credits: 100, badge: 'ทดลองใช้งาน' },
  { id: 'creator', name: 'Creator Pack', priceThb: 150, credits: 400, badge: 'ยอดนิยม · ประหยัด 25%' },
  { id: 'studio', name: 'Studio Team Pack', priceThb: 390, credits: 1200, badge: 'คุ้มสุดสำหรับทีม' },
];

export const ACTION_COSTS = {
  demo: 0,
  draft: 5,
  hd_pbr: 15,
  repaint: 8,
  export: 0,
};

function crc16Ccitt(str) {
  let crc = 0xffff;
  for (let i = 0; i < str.length; i++) {
    crc ^= str.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

function tlv(tag, val) {
  const s = String(val);
  return `${tag}${String(s.length).padStart(2, '0')}${s}`;
}

export function generatePromptPayPayload(targetId, amountThb) {
  const digits = String(targetId || '0800000000').replace(/\D/g, '');
  let accField;
  if (digits.length === 13) {
    accField = tlv('02', digits);
  } else {
    const mobile = digits.startsWith('0') ? `0066${digits.slice(1)}` : digits.padStart(13, '0');
    accField = tlv('01', mobile);
  }

  const merchantInfo = tlv('00', 'A000000677010111') + accField;
  const parts = [
    tlv('00', '01'),
    tlv('01', '12'),
    tlv('29', merchantInfo),
    tlv('53', '764'),
    tlv('54', Number(amountThb).toFixed(2)),
    tlv('58', 'TH'),
  ];
  const raw = parts.join('') + '6304';
  return raw + crc16Ccitt(raw);
}

export class BillingStore {
  constructor(dbPath, pool = null) {
    this.dbPath = dbPath;
    this.pool = pool;
    this.promptPayId = process.env.PROMPTPAY_ID || '0812345678';
    this.stripeKey = process.env.STRIPE_SECRET_KEY || '';
    this.sandboxMode = process.env.BILLING_SANDBOX !== 'false';
  }

  async _read() {
    try {
      return JSON.parse(await fs.readFile(this.dbPath, 'utf8'));
    } catch {
      const initial = { wallets: {}, orders: [], ledger: [] };
      await this._write(initial);
      return initial;
    }
  }

  async _write(data) {
    await fs.mkdir(path.dirname(this.dbPath), { recursive: true });
    await fs.writeFile(this.dbPath, JSON.stringify(data, null, 2), 'utf8');
  }

  async _ensurePgWallet(ownerKey) {
    const inserted = await this.pool.query(
      `INSERT INTO credit_wallets (owner_key, balance) VALUES ($1, 100)
       ON CONFLICT (owner_key) DO NOTHING
       RETURNING owner_key`,
      [ownerKey],
    );
    if (inserted.rowCount > 0) {
      await this.pool.query(
        `INSERT INTO credit_ledger (id, owner_key, delta, reason)
         VALUES ($1, $2, 100, 'Welcome Bonus Credits')`,
        [`tx_${crypto.randomUUID().slice(0, 8)}`, ownerKey],
      );
    }
  }

  async getWallet(ownerKey = 'guest') {
    if (this.pool) {
      await this._ensurePgWallet(ownerKey);
      const wRes = await this.pool.query(`SELECT balance FROM credit_wallets WHERE owner_key = $1`, [ownerKey]);
      const lRes = await this.pool.query(
        `SELECT id, owner_key, delta, reason, created_at FROM credit_ledger
         WHERE owner_key = $1 ORDER BY created_at DESC LIMIT 20`,
        [ownerKey],
      );
      return {
        balance: Number(wRes.rows[0]?.balance ?? 100),
        transactions: lRes.rows.map((r) => ({
          id: r.id,
          ownerKey: r.owner_key,
          delta: Number(r.delta),
          reason: r.reason,
          createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
        })),
        packages: CREDIT_PACKAGES,
        costs: ACTION_COSTS,
        sandboxMode: this.sandboxMode,
        stripeEnabled: Boolean(this.stripeKey),
      };
    }

    const db = await this._read();
    if (!db.wallets[ownerKey]) {
      db.wallets[ownerKey] = {
        ownerKey,
        balance: 100,
        updatedAt: new Date().toISOString(),
      };
      db.ledger.unshift({
        id: `tx_${crypto.randomUUID().slice(0, 8)}`,
        ownerKey,
        delta: 100,
        reason: 'Welcome Bonus Credits',
        createdAt: new Date().toISOString(),
      });
      await this._write(db);
    }
    const recentTx = db.ledger.filter((tx) => tx.ownerKey === ownerKey).slice(0, 20);
    return {
      balance: db.wallets[ownerKey].balance,
      transactions: recentTx,
      packages: CREDIT_PACKAGES,
      costs: ACTION_COSTS,
      sandboxMode: this.sandboxMode,
      stripeEnabled: Boolean(this.stripeKey),
    };
  }

  async chargeCredits(ownerKey, amount, reason) {
    if (amount <= 0) return { ok: true, charged: 0 };

    if (this.pool) {
      await this._ensurePgWallet(ownerKey);
      const upd = await this.pool.query(
        `UPDATE credit_wallets SET balance = balance - $2, updated_at = NOW()
         WHERE owner_key = $1 AND balance >= $2
         RETURNING balance`,
        [ownerKey, amount],
      );
      if (upd.rowCount === 0) {
        const cur = await this.pool.query(`SELECT balance FROM credit_wallets WHERE owner_key = $1`, [ownerKey]);
        const bal = Number(cur.rows[0]?.balance ?? 0);
        return { ok: false, error: `เครดิตไม่พอ (ต้องการ ${amount} cr, คงเหลือ ${bal} cr)` };
      }
      await this.pool.query(
        `INSERT INTO credit_ledger (id, owner_key, delta, reason) VALUES ($1, $2, $3, $4)`,
        [`tx_${crypto.randomUUID().slice(0, 8)}`, ownerKey, -amount, reason],
      );
      return { ok: true, charged: amount, balance: Number(upd.rows[0].balance) };
    }

    const db = await this._read();
    if (!db.wallets[ownerKey]) {
      db.wallets[ownerKey] = { ownerKey, balance: 100, updatedAt: new Date().toISOString() };
    }
    if (db.wallets[ownerKey].balance < amount) {
      return { ok: false, error: `เครดิตไม่พอ (ต้องการ ${amount} cr, คงเหลือ ${db.wallets[ownerKey].balance} cr)` };
    }
    db.wallets[ownerKey].balance -= amount;
    db.wallets[ownerKey].updatedAt = new Date().toISOString();
    db.ledger.unshift({
      id: `tx_${crypto.randomUUID().slice(0, 8)}`,
      ownerKey,
      delta: -amount,
      reason,
      createdAt: new Date().toISOString(),
    });
    await this._write(db);
    return { ok: true, charged: amount, balance: db.wallets[ownerKey].balance };
  }

  async refundCredits(ownerKey = 'guest', amount = 0, reason = 'Refund: Generation failed') {
    if (amount <= 0) return { ok: true, refunded: 0 };

    if (this.pool) {
      await this._ensurePgWallet(ownerKey);
      const upd = await this.pool.query(
        `UPDATE wallets SET balance = balance + $1, updated_at = NOW() WHERE owner_key = $2 RETURNING balance`,
        [amount, ownerKey],
      );
      await this.pool.query(
        `INSERT INTO credit_ledger (id, owner_key, delta, reason) VALUES ($1, $2, $3, $4)`,
        [`tx_${crypto.randomUUID().slice(0, 8)}`, ownerKey, amount, reason],
      );
      return { ok: true, refunded: amount, balance: Number(upd.rows[0]?.balance ?? 0) };
    }

    const db = await this._read();
    if (!db.wallets[ownerKey]) {
      db.wallets[ownerKey] = { ownerKey, balance: 100, updatedAt: new Date().toISOString() };
    }
    db.wallets[ownerKey].balance += amount;
    db.wallets[ownerKey].updatedAt = new Date().toISOString();
    db.ledger.unshift({
      id: `tx_${crypto.randomUUID().slice(0, 8)}`,
      ownerKey,
      delta: amount,
      reason,
      createdAt: new Date().toISOString(),
    });
    await this._write(db);
    return { ok: true, refunded: amount, balance: db.wallets[ownerKey].balance };
  }

  async createTopUpOrder({ ownerKey = 'guest', packageId, method = 'promptpay' }) {
    const pkg = CREDIT_PACKAGES.find((p) => p.id === packageId);
    if (!pkg) throw new Error('Invalid credit package');

    const order = {
      id: `ord_${crypto.randomUUID().slice(0, 8)}`,
      ownerKey,
      packageId: pkg.id,
      packageName: pkg.name,
      priceThb: pkg.priceThb,
      credits: pkg.credits,
      method,
      status: 'pending',
      promptPayPayload: method === 'promptpay' ? generatePromptPayPayload(this.promptPayId, pkg.priceThb) : null,
      createdAt: new Date().toISOString(),
    };

    if (this.pool) {
      await this._ensurePgWallet(ownerKey);
      await this.pool.query(
        `INSERT INTO credit_orders (id, owner_key, package_id, price_thb, credits, method, status, promptpay_payload, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7, $8)`,
        [order.id, ownerKey, pkg.id, pkg.priceThb, pkg.credits, method, order.promptPayPayload, order.createdAt],
      );
      return order;
    }

    const db = await this._read();
    db.orders.unshift(order);
    await this._write(db);
    return order;
  }

  async confirmOrder(orderId, { ownerKey = null, allowProduction = false } = {}) {
    if (!this.sandboxMode && !allowProduction) {
      const err = new Error('Sandbox confirmation is disabled in production (requires verified payment webhook)');
      err.statusCode = 403;
      throw err;
    }

    if (this.pool) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        const res = await client.query(`SELECT * FROM credit_orders WHERE id = $1 FOR UPDATE`, [orderId]);
        const row = res.rows[0];
        if (!row) throw new Error('Order not found');
        if (ownerKey && row.owner_key !== ownerKey) {
          const err = new Error('Order does not belong to this account');
          err.statusCode = 403;
          throw err;
        }
        const pkg = CREDIT_PACKAGES.find((p) => p.id === row.package_id);
        const orderObj = {
          id: row.id,
          ownerKey: row.owner_key,
          packageId: row.package_id,
          packageName: pkg?.name || row.package_id,
          priceThb: Number(row.price_thb),
          credits: Number(row.credits),
          method: row.method,
          status: 'paid',
          promptPayPayload: row.promptpay_payload,
          createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
        };

        if (row.status === 'paid') {
          const w = await client.query(`SELECT balance FROM credit_wallets WHERE owner_key = $1`, [row.owner_key]);
          await client.query('COMMIT');
          return { order: orderObj, balance: Number(w.rows[0]?.balance ?? 0) };
        }

        await client.query(`UPDATE credit_orders SET status = 'paid', paid_at = NOW() WHERE id = $1`, [orderId]);
        const upd = await client.query(
          `UPDATE credit_wallets SET balance = balance + $2, updated_at = NOW()
           WHERE owner_key = $1 RETURNING balance`,
          [row.owner_key, Number(row.credits)],
        );
        await client.query(
          `INSERT INTO credit_ledger (id, owner_key, delta, reason) VALUES ($1, $2, $3, $4)`,
          [
            `tx_${crypto.randomUUID().slice(0, 8)}`,
            row.owner_key,
            Number(row.credits),
            `Top-up ${orderObj.packageName} (${orderObj.method.toUpperCase()} ${orderObj.priceThb}฿)`,
          ],
        );
        await client.query('COMMIT');
        return { order: orderObj, balance: Number(upd.rows[0]?.balance ?? 0) };
      } catch (e) {
        await client.query('ROLLBACK');
        throw e;
      } finally {
        client.release();
      }
    }

    const db = await this._read();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) throw new Error('Order not found');
    if (ownerKey && order.ownerKey !== ownerKey) {
      const err = new Error('Order does not belong to this account');
      err.statusCode = 403;
      throw err;
    }
    if (order.status === 'paid') return { order, balance: db.wallets[order.ownerKey]?.balance ?? 0 };

    order.status = 'paid';
    order.paidAt = new Date().toISOString();

    if (!db.wallets[order.ownerKey]) {
      db.wallets[order.ownerKey] = { ownerKey: order.ownerKey, balance: 100, updatedAt: new Date().toISOString() };
    }
    db.wallets[order.ownerKey].balance += order.credits;
    db.wallets[order.ownerKey].updatedAt = new Date().toISOString();

    db.ledger.unshift({
      id: `tx_${crypto.randomUUID().slice(0, 8)}`,
      ownerKey: order.ownerKey,
      delta: order.credits,
      reason: `Top-up ${order.packageName} (${order.method.toUpperCase()} ${order.priceThb}฿)`,
      createdAt: new Date().toISOString(),
    });
    await this._write(db);
    return { order, balance: db.wallets[order.ownerKey].balance };
  }
}
