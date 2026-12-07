import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Coins, QrCode, CreditCard, CheckCircle2, Copy } from 'lucide-react';

interface CreditPackage {
  id: string;
  name: string;
  priceThb: number;
  credits: number;
  badge: string;
}

interface LedgerTx {
  id: string;
  delta: number;
  reason: string;
  createdAt: string;
}

interface TopUpOrder {
  id: string;
  packageName: string;
  priceThb: number;
  credits: number;
  method: string;
  status: string;
  promptPayPayload: string | null;
}

interface BillingModalProps {
  token: string;
  onBalanceChange: (balance: number) => void;
  onClose: () => void;
}

export function BillingModal({ token, onBalanceChange, onClose }: BillingModalProps) {
  const [balance, setBalance] = useState(100);
  const [packages, setPackages] = useState<CreditPackage[]>([]);
  const [transactions, setTransactions] = useState<LedgerTx[]>([]);
  const [sandboxMode, setSandboxMode] = useState(true);
  const [selectedPkg, setSelectedPkg] = useState('creator');
  const [method, setMethod] = useState<'promptpay' | 'stripe'>('promptpay');
  const [activeOrder, setActiveOrder] = useState<TopUpOrder | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!activeOrder?.promptPayPayload) {
      setQrDataUrl(null);
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(activeOrder.promptPayPayload, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: { dark: '#09090b', light: '#ffffff' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [activeOrder?.promptPayPayload]);

  const authHeaders: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};

  const loadWallet = async () => {
    const r = await fetch('/api/billing/wallet', { headers: authHeaders });
    const data = await r.json();
    if (data.ok) {
      setBalance(data.balance);
      setPackages(data.packages || []);
      setTransactions(data.transactions || []);
      setSandboxMode(Boolean(data.sandboxMode));
      onBalanceChange(data.balance);
    }
  };

  useEffect(() => {
    loadWallet();
  }, []);

  const handleCreateOrder = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch('/api/billing/topup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ packageId: selectedPkg, method }),
      });
      const data = await r.json();
      if (data.ok && data.order) {
        setActiveOrder(data.order);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmSandbox = async () => {
    if (!activeOrder) return;
    setBusy(true);
    try {
      const r = await fetch('/api/billing/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders },
        body: JSON.stringify({ orderId: activeOrder.id }),
      });
      const data = await r.json();
      if (data.ok) {
        setActiveOrder(null);
        setMsg(`เติมเครดิตสำเร็จ +${activeOrder.credits} cr! ยอดคงเหลือใหม่: ${data.balance} cr`);
        await loadWallet();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-[28px] glass-modal overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/[0.08] border border-white/[0.1] flex items-center justify-center">
              <Coins className="w-4 h-4 text-[#CCFF00]" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-white">Credits &amp; Top-Up</h2>
              <p className="text-[11px] text-[#CCFF00]/85">Export .GLB / .OBJ / .STL / .FBX ฟรี 0 เครดิตตลอดชีพ</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-zinc-300 hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs max-h-[78vh] overflow-y-auto">
          {/* Balance Card */}
          <div className="flex items-center justify-between rounded-xl border border-white/[0.1] bg-white/[0.03] p-4">
            <div>
              <div className="text-zinc-400 text-[11px]">Available Balance (Cloud GPU &amp; Re-Paint)</div>
              <div className="text-2xl font-bold text-white font-mono mt-0.5">
                {balance.toLocaleString()} <span className="text-sm font-normal text-zinc-400">cr</span>
              </div>
            </div>
            <div className="text-right text-[11px] text-zinc-400 space-y-0.5 font-mono">
              <div>
                Demo: <span className="text-emerald-400">0 cr</span>
              </div>
              <div>
                Draft: <span className="text-zinc-200">5 cr</span> · HD PBR: <span className="text-zinc-200">15 cr</span>
              </div>
              <div>
                Re-Paint: <span className="text-zinc-200">8 cr</span>
              </div>
            </div>
          </div>

          {/* Packages */}
          <div className="grid grid-cols-3 gap-2">
            {packages.map((pkg) => (
              <button
                key={pkg.id}
                onClick={() => {
                  setSelectedPkg(pkg.id);
                  setActiveOrder(null);
                }}
                className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                  selectedPkg === pkg.id
                    ? 'border-[#CCFF00]/55 bg-[#CCFF00]/[0.09] text-white'
                    : 'border-white/[0.07] bg-white/[0.02] text-zinc-300 hover:border-white/[0.15]'
                }`}
              >
                <div className="text-[10px] text-zinc-400 font-medium truncate">{pkg.badge}</div>
                <div className="font-bold text-sm text-white mt-1 font-mono">{pkg.credits} cr</div>
                <div className="text-zinc-300 font-semibold mt-1">฿{pkg.priceThb}</div>
              </button>
            ))}
          </div>

          {/* Payment Method */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                setMethod('promptpay');
                setActiveOrder(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 font-medium transition cursor-pointer ${
                method === 'promptpay'
                  ? 'border-white/40 bg-white/[0.09] text-white'
                  : 'border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <QrCode className="w-4 h-4" /> Thai PromptPay QR
            </button>
            <button
              onClick={() => {
                setMethod('stripe');
                setActiveOrder(null);
              }}
              className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 font-medium transition cursor-pointer ${
                method === 'stripe'
                  ? 'border-white/40 bg-white/[0.09] text-white'
                  : 'border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <CreditCard className="w-4 h-4" /> Stripe Card
            </button>
          </div>

          {!activeOrder ? (
            <button
              onClick={handleCreateOrder}
              disabled={busy}
              className="w-full rounded-xl bg-[#CCFF00] hover:bg-[#D9FF4D] py-2.5 font-bold text-zinc-950 disabled:opacity-45 transition cursor-pointer"
            >
              {busy
                ? 'Creating Order…'
                : `สร้างรายการเติมเงิน (${method === 'promptpay' ? 'PromptPay QR' : 'Stripe'})`}
            </button>
          ) : (
            <div className="rounded-xl border border-white/[0.12] bg-black/45 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-white">
                  Order #{activeOrder.id} · {activeOrder.packageName} (฿{activeOrder.priceThb})
                </span>
                <span className="rounded-md bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 text-[10px] text-amber-300">
                  Pending
                </span>
              </div>

              {activeOrder.promptPayPayload && (
                <div className="space-y-3">
                  {qrDataUrl && (
                    <div className="flex flex-col items-center gap-2 rounded-2xl bg-white p-4 text-zinc-950 shadow-lg">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[#113566] uppercase">
                        <QrCode className="w-3.5 h-3.5" />
                        <span>Thai QR Payment · PromptPay</span>
                      </div>
                      <img
                        src={qrDataUrl}
                        alt="PromptPay QR Code"
                        className="w-44 h-44 rounded-lg border border-zinc-200"
                      />
                      <div className="text-center">
                        <div className="text-sm font-bold text-zinc-950">฿{activeOrder.priceThb.toLocaleString()}.00</div>
                        <div className="text-[10px] text-zinc-500">สแกนด้วยแอปธนาคารใดก็ได้ (EMVCo CRC16)</div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-1">
                    <div className="text-[10px] text-zinc-500">EMVCo QR Payload String:</div>
                    <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.03] p-2 font-mono text-[10px] text-zinc-300 break-all">
                      <span className="flex-1">{activeOrder.promptPayPayload}</span>
                      <button
                        onClick={() => navigator.clipboard?.writeText(activeOrder.promptPayPayload!)}
                        className="shrink-0 rounded-lg bg-white/[0.08] p-1.5 text-zinc-300 hover:text-white cursor-pointer"
                        title="Copy EMVCo QR Payload"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {sandboxMode && (
                <button
                  onClick={handleConfirmSandbox}
                  disabled={busy}
                  className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 py-2 font-semibold text-zinc-950 transition cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" /> ยืนยันการชำระเงิน (Sandbox Mode — เติม +{activeOrder.credits} cr)
                </button>
              )}
            </div>
          )}

          {msg && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-emerald-200 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" /> {msg}
            </div>
          )}

          {/* Ledger */}
          <div className="space-y-1.5 border-t border-white/[0.08] pt-3">
            <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">Recent Credit Ledger</div>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between rounded-xl bg-white/[0.02] border border-white/[0.05] px-3 py-1.5"
                >
                  <span className="text-zinc-300 truncate">{tx.reason}</span>
                  <span className={`font-mono font-semibold ${tx.delta >= 0 ? 'text-emerald-400' : 'text-rose-300'}`}>
                    {tx.delta >= 0 ? `+${tx.delta}` : tx.delta} cr
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
