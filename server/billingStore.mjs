import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Forge3D Studio — SaaS Credits, Thai PromptPay EMVCo QR Generator & Stripe Billing Store
 * Note: Exporting .GLB / .OBJ / .STL / .FBX is ALWAYS 0 credits (100% Free Forever!).
 * Credits apply optionally for cloud GPU generation or AI Texture Re-Painting in SaaS mode.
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

/**
 * Generates an official Thailand PromptPay EMVCo QR payload string (Bot/Bank standard).
 * targetId: 10-digit Thai mobile number (e.g. "0812345678") or 13-digit National/Tax ID.
 */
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
    tlv('00', '01'), // Payload Format Indicator
    tlv('01', '12'), // Dynamic QR with exact amount
    tlv('29', merchantInfo),
    tlv('53', '764'), // THB Currency (ISO 4217)
    tlv('54', Number(amountThb).toFixed(2)),
    tlv('58', 'TH'),
  ];
  const raw = parts.join('') + '6304';
  return raw + crc16Ccitt(raw);
}

export class BillingStore {
  constructor(dbPath) {
    this.dbPath = dbPath;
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

  async getWallet(ownerKey = 'guest') {
    const db = await this._read();
    if (!db.wallets[ownerKey]) {
      db.wallets[ownerKey] = {
        ownerKey,
        balance: 100, // 100 Free Welcome Credits!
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

  async createTopUpOrder({ ownerKey = 'guest', packageId, method = 'promptpay' }) {
    const pkg = CREDIT_PACKAGES.find((p) => p.id === packageId);
    if (!pkg) throw new Error('Invalid credit package');

    const db = await this._read();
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
    db.orders.unshift(order);
    await this._write(db);
    return order;
  }

  async confirmOrder(orderId) {
    const db = await this._read();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) throw new Error('Order not found');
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

