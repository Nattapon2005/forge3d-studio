import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X,
  Box,
  KeyRound,
  Plus,
  Copy,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Mail,
  ShieldCheck,
  Gift,
  ArrowLeft,
  ArrowRight,
  AtSign,
  Sparkles,
  Flame,
  Cpu,
  History,
  Users,
  Coins,
  Zap,
  Crown,
} from 'lucide-react';
import type { StudioAsset, TeamUser, WorkspaceInfo } from '../types';

interface TeamModalProps {
  user: TeamUser | null;
  workspaces: WorkspaceInfo[];
  activeWorkspaceId: string;
  token: string;
  assets?: StudioAsset[];
  creditBalance?: number;
  gpuOnline?: boolean;
  gpuName?: string;
  onSelectAsset?: (asset: StudioAsset) => void;
  onOpenBilling?: () => void;
  onAuthSuccess: (token: string, user: TeamUser, workspaces: WorkspaceInfo[]) => void;
  onLogout: () => void;
  onWorkspaceChange: (ws: WorkspaceInfo) => void;
  onClose: () => void;
}

interface AuthProvidersInfo {
  googleEnabled: boolean;
  googleCallbackUrl: string;
  smtpEnabled: boolean;
}

const AURA_EMBERS = [
  { left: '-4%', bottom: '18%', size: 4, color: '#7C3AED', dur: '3.6s', delay: '0s', drift: '-14px' },
  { left: '4%', bottom: '8%', size: 3, color: '#CCFF00', dur: '4.4s', delay: '0.6s', drift: '-8px' },
  { left: '16%', bottom: '4%', size: 5, color: '#6D28D9', dur: '4.1s', delay: '1.2s', drift: '10px' },
  { left: '34%', bottom: '6%', size: 3, color: '#A78BFA', dur: '3.8s', delay: '0.3s', drift: '-6px' },
  { left: '54%', bottom: '3%', size: 3, color: '#CCFF00', dur: '4.7s', delay: '1.7s', drift: '12px' },
  { left: '76%', bottom: '9%', size: 4, color: '#7C3AED', dur: '4.0s', delay: '0.9s', drift: '14px' },
  { left: '94%', bottom: '16%', size: 4, color: '#A78BFA', dur: '3.9s', delay: '1.5s', drift: '16px' },
  { left: '102%', bottom: '32%', size: 3, color: '#CCFF00', dur: '4.5s', delay: '0.4s', drift: '18px' },
];

const SHADOW_PLUMES = [
  { left: '-28px', top: '12%', w: 72, h: 120, dur: '3.4s', delay: '0s', rot: '-12deg' },
  { left: '-22px', top: '46%', w: 68, h: 130, dur: '4.1s', delay: '1.1s', rot: '-8deg' },
  { left: '-26px', top: '72%', w: 76, h: 110, dur: '3.7s', delay: '2.0s', rot: '-14deg' },
  { right: '-28px', top: '16%', w: 72, h: 120, dur: '3.6s', delay: '0.5s', rot: '12deg' },
  { right: '-24px', top: '50%', w: 70, h: 132, dur: '4.2s', delay: '1.6s', rot: '9deg' },
  { right: '-26px', top: '76%', w: 78, h: 112, dur: '3.5s', delay: '2.4s', rot: '14deg' },
  { left: '14%', top: '-30px', w: 120, h: 68, dur: '3.9s', delay: '0.3s', rot: '-6deg' },
  { left: '54%', top: '-32px', w: 130, h: 72, dur: '4.3s', delay: '1.4s', rot: '7deg' },
];

function formatBytesShort(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatTimeAgo(iso: string) {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return '';
  const diffMin = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) return `${diffH}h ago`;
  return `${Math.floor(diffH / 24)}d ago`;
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-[18px] h-[18px] shrink-0" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.29V6.61H1.28A12 12 0 0 0 0 12c0 1.94.46 3.77 1.28 5.39l4-3.1z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1c.95-2.84 3.6-4.95 6.72-4.95z"
      />
    </svg>
  );
}

export function computeHunterProfile(assetCount: number, creditBalance: number, workspaceCount: number) {
  const totalXp = assetCount * 240 + Math.floor(creditBalance * 1.5) + workspaceCount * 80;
  const level = Math.max(1, Math.floor(totalXp / 200) + 1);
  const xpInLevel = totalXp % 200;
  const xpPercent = Math.max(12, Math.min(100, Math.round((xpInLevel / 200) * 100)));

  if (level >= 20) {
    return { level, xpInLevel, xpPercent, rank: 'S-RANK', title: 'Shadow Monarch', accent: 'from-[#CCFF00] via-violet-300 to-violet-500' };
  }
  if (level >= 10) {
    return { level, xpInLevel, xpPercent, rank: 'A-RANK', title: 'Neural Architect', accent: 'from-[#CCFF00] to-emerald-300' };
  }
  if (level >= 5) {
    return { level, xpInLevel, xpPercent, rank: 'B-RANK', title: '3D Sculptor', accent: 'from-violet-400 to-[#CCFF00]' };
  }
  return { level, xpInLevel, xpPercent, rank: 'C-RANK', title: 'Awakened Forger', accent: 'from-violet-400 to-indigo-300' };
}

export function TeamModal({
  user,
  workspaces,
  activeWorkspaceId,
  token,
  assets = [],
  creditBalance = 100,
  gpuOnline = false,
  gpuName,
  onSelectAsset,
  onOpenBilling,
  onAuthSuccess,
  onLogout,
  onWorkspaceChange,
  onClose,
}: TeamModalProps) {
  const [step, setStep] = useState<'choose' | 'otp' | 'password'>('choose');
  const [passwordTab, setPasswordTab] = useState<'login' | 'register'>('login');
  const [profileTab, setProfileTab] = useState<'status' | 'history' | 'guild'>('status');

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);

  const [providers, setProviders] = useState<AuthProvidersInfo>({
    googleEnabled: false,
    googleCallbackUrl: 'http://127.0.0.1:8787/api/auth/google/callback',
    smtpEnabled: false,
  });
  const [showGoogleSetup, setShowGoogleSetup] = useState(false);

  const [newWsName, setNewWsName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const hunter = useMemo(
    () => computeHunterProfile(assets.length, creditBalance, workspaces.length),
    [assets.length, creditBalance, workspaces.length],
  );

  const authHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  useEffect(() => {
    fetch('/api/auth/providers')
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) setProviders(d);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const t = window.setInterval(() => {
      setCooldownSec((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [cooldownSec]);

  const handleGoogleSignIn = () => {
    if (!providers.googleEnabled) {
      setShowGoogleSetup((v) => !v);
      return;
    }
    window.location.href = '/api/auth/google';
  };

  const handleRequestOtp = async () => {
    if (!email.trim()) {
      setStatusMsg({ ok: false, text: 'กรุณากรอกอีเมลก่อนขอรหัส OTP' });
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    setDevOtpHint(null);
    try {
      const resp = await fetch('/api/auth/otp/request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setStatusMsg({ ok: false, text: data.error || 'ไม่สามารถส่งรหัส OTP ได้' });
      } else {
        setStep('otp');
        setCooldownSec(30);
        if (data.devCode) setDevOtpHint(data.devCode);
        setStatusMsg({ ok: true, text: data.message || 'ส่งรหัส OTP 6 หลักไปที่อีเมลแล้ว' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otpCode.trim().length < 6) {
      setStatusMsg({ ok: false, text: 'กรุณากรอกรหัส OTP 6 หลักให้ครบ' });
      return;
    }
    setBusy(true);
    setStatusMsg(null);
    try {
      const resp = await fetch('/api/auth/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code: otpCode, username }),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setStatusMsg({ ok: false, text: data.error || 'ยืนยันรหัส OTP ไม่สำเร็จ' });
      } else {
        onAuthSuccess(data.token, data.user, data.workspaces);
        setStep('choose');
        setOtpCode('');
        setDevOtpHint(null);
        setStatusMsg({ ok: true, text: `ยืนยันอีเมลสำเร็จ! ยินดีต้อนรับ ${data.user.username}` });
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordAuth = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const url = passwordTab === 'register' ? '/api/auth/register' : '/api/auth/login';
      const body = passwordTab === 'register' ? { username, email, password } : { email, password };
      const resp = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await resp.json();
      if (!resp.ok || !data.ok) {
        setStatusMsg({ ok: false, text: data.error || 'Authentication failed' });
      } else {
        onAuthSuccess(data.token, data.user, data.workspaces);
        setStatusMsg({ ok: true, text: `ยินดีต้อนรับ ${data.user.username}!` });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCreateWorkspace = async () => {
    if (!newWsName.trim()) return;
    setBusy(true);
    try {
      const resp = await fetch('/api/workspaces', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ name: newWsName }),
      });
      const data = await resp.json();
      if (data.ok && data.workspace) {
        onWorkspaceChange(data.workspace);
        setNewWsName('');
        setStatusMsg({
          ok: true,
          text: `สร้างกิลด์ "${data.workspace.name}" แล้ว! รหัสเชิญ: ${data.workspace.inviteCode}`,
        });
      } else {
        setStatusMsg({ ok: false, text: data.error || 'Failed to create workspace' });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleJoinWorkspace = async () => {
    if (!inviteCode.trim()) return;
    setBusy(true);
    try {
      const resp = await fetch('/api/workspaces/join', {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({ inviteCode }),
      });
      const data = await resp.json();
      if (data.ok && data.workspace) {
        onWorkspaceChange(data.workspace);
        setInviteCode('');
        setStatusMsg({ ok: true, text: `เข้าร่วมกิลด์ "${data.workspace.name}" สำเร็จ!` });
      } else {
        setStatusMsg({ ok: false, text: data.error || 'Invite code not found' });
      }
    } finally {
      setBusy(false);
    }
  };

  const abilities = [
    { name: 'Neural Text-to-3D', level: 'MAX', pct: 100, tag: 'Active' },
    { name: '4-View Zero123++ Recon', level: 'LV.5', pct: 88, tag: 'Ready' },
    { name: 'AI Texture Re-Paint PBR', level: 'LV.4', pct: 82, tag: 'Ready' },
    { name: 'Blender Auto-Rig Bridge', level: 'LV.5', pct: 94, tag: 'Linked' },
    { name: 'Free Multi-Format Export', level: '∞', pct: 100, tag: '0 cr' },
  ];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
    >
      {/* Wrapper holding OUTER Rising Black-Violet Shadow Monarch Aura + System Window */}
      <motion.div
        initial={{ opacity: 0, scaleY: 0.14, scaleX: 0.94, filter: 'blur(14px)' }}
        animate={{ opacity: 1, scaleY: 1, scaleX: 1, filter: 'blur(0px)' }}
        exit={{ opacity: 0, scaleY: 0.12, scaleX: 0.94, filter: 'blur(10px)' }}
        transition={{ type: 'spring', stiffness: 340, damping: 28, mass: 0.85 }}
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full ${user ? 'max-w-[492px]' : 'max-w-[416px]'}`}
      >
        {/* OUTER Shadow Monarch Black-Violet Flame Corona hugging the card edges */}
        <div className="pointer-events-none absolute -inset-7 rounded-[42px] solo-shadow-corona" />

        {/* OUTER Rising Black-Violet Shadow Smoke Plumes licking upward around the frame! */}
        <div className="pointer-events-none absolute -inset-4 overflow-visible">
          {SHADOW_PLUMES.map((p, idx) => (
            <span
              key={idx}
              className="solo-shadow-plume absolute rounded-full"
              style={
                {
                  left: p.left,
                  right: p.right,
                  top: p.top,
                  width: `${p.w}px`,
                  height: `${p.h}px`,
                  '--plume-dur': p.dur,
                  '--plume-delay': p.delay,
                  '--plume-rot': p.rot,
                } as React.CSSProperties
              }
            />
          ))}
          {AURA_EMBERS.map((e, i) => (
            <span
              key={`outer-${i}`}
              className="solo-ember absolute rounded-full blur-[0.5px]"
              style={
                {
                  left: e.left,
                  bottom: e.bottom,
                  width: `${e.size}px`,
                  height: `${e.size}px`,
                  backgroundColor: e.color,
                  boxShadow: `0 0 12px ${e.color}`,
                  '--ember-dur': e.dur,
                  '--ember-delay': e.delay,
                  '--ember-drift': e.drift,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        {/* Deep Obsidian Holographic System Window */}
        <div className="relative w-full rounded-[26px] solo-system-frame overflow-hidden">
          {/* Top Luminous Energy Line */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-violet-500 via-50% to-transparent opacity-95" />
          <div className="pointer-events-none absolute inset-x-16 top-0 h-[2px] bg-gradient-to-r from-transparent via-[#CCFF00] to-transparent opacity-80 blur-[1px]" />

          {/* Subtle Flowing Holographic Scan Beam */}
          <div className="pointer-events-none absolute inset-x-0 top-0 h-24 solo-scan-beam" />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-20 w-8 h-8 rounded-full bg-white/[0.07] hover:bg-violet-500/25 border border-white/[0.12] hover:border-violet-400/50 text-zinc-300 hover:text-white flex items-center justify-center transition cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* ============================================================
            NOT LOGGED IN: [ SYSTEM · AWAKENING ] AUTH WINDOW
        ============================================================ */}
        {!user ? (
          <div className="relative z-10 px-7 pt-8 pb-6 space-y-5">
            {/* System Notification Header */}
            <div className="text-center space-y-2">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/40 bg-violet-500/15 px-3 py-1 text-[10px] font-mono uppercase tracking-[0.22em] text-violet-200 shadow-[0_0_20px_rgba(139,92,246,0.3)]">
                <Sparkles className="w-3 h-3 text-[#CCFF00]" />
                <span>System · Awakening</span>
              </div>

              <div className="pt-1">
                <h2 className="font-display text-[25px] font-bold tracking-tight text-white leading-tight">
                  Enter the Forge
                </h2>
                <div className="flex items-center justify-center gap-2 font-display text-[24px] font-bold tracking-tight leading-tight mt-0.5">
                  <span className="text-zinc-300">with</span>
                  <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#CCFF00] text-zinc-950 shadow-[0_0_22px_rgba(204,255,0,0.5)]">
                    <Box className="w-4 h-4 stroke-[2.6]" />
                  </span>
                  <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#CCFF00] via-white to-violet-300">
                    Forge3D
                  </span>
                </div>
              </div>
            </div>

            <AnimatePresence mode="wait">
              {step === 'choose' && (
                <motion.div
                  key="auth-choose"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-3 pt-1"
                >
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    className="relative w-full h-12 rounded-xl bg-white hover:bg-zinc-100 text-zinc-950 font-semibold text-[13px] flex items-center justify-center shadow-[0_0_24px_rgba(255,255,255,0.16)] transition cursor-pointer"
                  >
                    <span className="absolute left-4">
                      <GoogleIcon />
                    </span>
                    <span>Continue with Google</span>
                    {!providers.googleEnabled && (
                      <span className="absolute right-3.5 rounded-md bg-zinc-200 px-1.5 py-0.5 text-[9px] font-mono text-zinc-600">
                        Setup
                      </span>
                    )}
                  </button>

                  {showGoogleSetup && !providers.googleEnabled && (
                    <div className="rounded-xl border border-amber-400/25 bg-amber-500/10 p-3 space-y-1 text-[11px] text-amber-100">
                      <div className="font-semibold">ตั้งค่า Google OAuth ใน .env:</div>
                      <div className="text-amber-200/85 break-all">
                        Redirect URI: <code className="font-mono text-[#CCFF00]">{providers.googleCallbackUrl}</code>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setStep('otp');
                      setStatusMsg(null);
                    }}
                    className="relative w-full h-12 rounded-xl bg-white/[0.06] hover:bg-violet-500/15 border border-white/[0.1] hover:border-violet-400/40 text-zinc-100 font-medium text-[13px] flex items-center justify-center transition cursor-pointer"
                  >
                    <Mail className="w-4 h-4 text-violet-300 absolute left-4" />
                    <span>Continue with Email OTP</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setStep('password');
                      setStatusMsg(null);
                    }}
                    className="relative w-full h-12 rounded-xl bg-white/[0.06] hover:bg-violet-500/15 border border-white/[0.1] hover:border-violet-400/40 text-zinc-100 font-medium text-[13px] flex items-center justify-center transition cursor-pointer"
                  >
                    <KeyRound className="w-4 h-4 text-zinc-300 absolute left-4" />
                    <span>Continue with Password</span>
                  </button>

                  <div className="flex items-center gap-3 py-1 text-[11px] text-zinc-500">
                    <div className="h-px flex-1 bg-gradient-to-r from-transparent via-violet-400/25 to-white/10" />
                    <span>or direct email OTP</span>
                    <div className="h-px flex-1 bg-gradient-to-l from-transparent via-violet-400/25 to-white/10" />
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleRequestOtp();
                    }}
                    className="relative flex items-center"
                  >
                    <AtSign className="w-4 h-4 text-violet-300/70 absolute left-4 pointer-events-none" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Email"
                      className="w-full h-12 rounded-xl bg-black/40 hover:bg-black/50 focus:bg-black/55 border border-violet-400/20 focus:border-[#CCFF00]/60 pl-11 pr-12 text-[13px] text-white placeholder:text-zinc-500 focus:outline-none transition"
                    />
                    <button
                      type="submit"
                      disabled={busy || !email.trim()}
                      className="absolute right-2 w-8 h-8 rounded-lg bg-[#CCFF00] hover:bg-[#D9FF4D] text-zinc-950 flex items-center justify-center disabled:opacity-30 transition cursor-pointer"
                      title="Send 6-digit OTP"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>

                  <div className="flex items-center justify-center gap-1.5 pt-1 text-[11px] font-medium text-[#CCFF00]">
                    <Gift className="w-3.5 h-3.5 shrink-0" />
                    <span>Starter Quest Reward: +100 Credits &amp; Unlimited Free Export</span>
                  </div>
                </motion.div>
              )}

              {step === 'otp' && (
                <motion.div
                  key="auth-otp"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-3 pt-1 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setStep('choose');
                      setStatusMsg(null);
                    }}
                    className="inline-flex items-center gap-1 text-zinc-400 hover:text-white transition cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> กลับหน้าเลือกวิธีเข้าสู่ระบบ
                  </button>

                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="กรอกอีเมลของคุณ (เช่น you@gmail.com)"
                    className="w-full h-11 rounded-xl border border-violet-400/25 bg-black/40 px-3.5 text-white placeholder:text-zinc-500 focus:border-[#CCFF00]/60 focus:outline-none"
                  />

                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Player Name (ไม่บังคับ — สำหรับบัญชีใหม่)"
                    className="w-full h-11 rounded-xl border border-white/[0.1] bg-black/40 px-3.5 text-white placeholder:text-zinc-500 focus:border-violet-400/50 focus:outline-none"
                  />

                  {devOtpHint && (
                    <div className="flex items-center justify-between rounded-xl border border-[#CCFF00]/35 bg-[#CCFF00]/10 px-3 py-2 text-[11px] text-[#CCFF00]">
                      <span>
                        OTP Code: <strong className="font-mono text-sm tracking-widest">{devOtpHint}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => setOtpCode(devOtpHint)}
                        className="rounded-lg bg-[#CCFF00] px-2 py-0.5 text-[10px] font-bold text-zinc-950 cursor-pointer"
                      >
                        Auto-fill
                      </button>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="รหัส OTP 6 หลัก"
                      className="flex-1 h-11 rounded-xl border border-violet-400/30 bg-black/45 px-3 text-center font-mono text-base tracking-[0.35em] text-white placeholder:text-zinc-500 placeholder:text-xs placeholder:tracking-normal focus:border-[#CCFF00] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleRequestOtp}
                      disabled={busy || cooldownSec > 0 || !email.trim()}
                      className="shrink-0 h-11 rounded-xl border border-white/[0.12] bg-white/[0.07] hover:bg-white/[0.12] px-3.5 text-xs font-medium text-zinc-200 disabled:opacity-40 transition cursor-pointer"
                    >
                      {cooldownSec > 0 ? `${cooldownSec}s` : 'ขอรหัส'}
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleVerifyOtp}
                    disabled={busy || otpCode.length < 6}
                    className="btn-acid-shimmer w-full h-11 flex items-center justify-center gap-1.5 rounded-xl bg-[#CCFF00] hover:bg-[#D9FF4D] font-bold text-zinc-950 disabled:opacity-40 transition cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>{busy ? 'Verifying…' : 'ยืนยัน OTP & เข้าสู่ระบบ'}</span>
                  </button>
                </motion.div>
              )}

              {step === 'password' && (
                <motion.div
                  key="auth-password"
                  initial={{ opacity: 0, x: 12 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.18 }}
                  className="space-y-3 pt-1 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setStep('choose');
                        setStatusMsg(null);
                      }}
                      className="inline-flex items-center gap-1 text-zinc-400 hover:text-white transition cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> กลับ
                    </button>
                    <div className="inline-flex rounded-lg bg-white/[0.05] p-0.5 border border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() => setPasswordTab('login')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                          passwordTab === 'login' ? 'bg-[#CCFF00] text-zinc-950 font-semibold' : 'text-zinc-400'
                        }`}
                      >
                        Sign In
                      </button>
                      <button
                        type="button"
                        onClick={() => setPasswordTab('register')}
                        className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                          passwordTab === 'register' ? 'bg-[#CCFF00] text-zinc-950 font-semibold' : 'text-zinc-400'
                        }`}
                      >
                        Register
                      </button>
                    </div>
                  </div>

                  {passwordTab === 'register' && (
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Player Name (เช่น Sung Jin-Woo)"
                      className="w-full h-11 rounded-xl border border-white/[0.1] bg-black/40 px-3.5 text-white placeholder:text-zinc-500 focus:border-violet-400/50 focus:outline-none"
                    />
                  )}
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="อีเมล"
                    className="w-full h-11 rounded-xl border border-white/[0.1] bg-black/40 px-3.5 text-white placeholder:text-zinc-500 focus:border-violet-400/50 focus:outline-none"
                  />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="รหัสผ่าน (อย่างน้อย 4 ตัว)"
                    className="w-full h-11 rounded-xl border border-white/[0.1] bg-black/40 px-3.5 text-white placeholder:text-zinc-500 focus:border-violet-400/50 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handlePasswordAuth}
                    disabled={busy}
                    className="btn-acid-shimmer w-full h-11 flex items-center justify-center gap-1.5 rounded-xl bg-[#CCFF00] hover:bg-[#D9FF4D] font-bold text-zinc-950 disabled:opacity-40 transition cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>{passwordTab === 'register' ? 'Awaken Account' : 'Sign In'}</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {statusMsg && (
              <div
                className={`rounded-xl border px-3 py-2 text-xs flex items-center gap-2 ${
                  statusMsg.ok
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                    : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                }`}
              >
                {statusMsg.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                )}
                <span>{statusMsg.text}</span>
              </div>
            )}
          </div>
        ) : (
          /* ============================================================
             LOGGED IN: SOLO LEVELING [ SYSTEM · STATUS ] WINDOW
          ============================================================ */
          <div className="relative z-10 p-5 space-y-3.5 text-xs max-h-[88vh] overflow-y-auto no-scrollbar">
            {/* System Header Banner */}
            <div className="flex items-center justify-between pr-9">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/45 bg-violet-500/15 px-2.5 py-0.5 text-[10px] font-mono uppercase tracking-[0.22em] text-violet-200 shadow-[0_0_16px_rgba(139,92,246,0.35)]">
                  <Crown className="w-3 h-3 text-[#CCFF00]" />
                  <span>Status</span>
                </span>
                <span className="text-[10px] font-mono tracking-widest text-zinc-400 uppercase">
                  Forge3D System
                </span>
              </div>
              <span className="text-[10px] font-mono font-bold tracking-wider text-[#CCFF00]">
                {hunter.rank}
              </span>
            </div>

            {/* Player Identity Card with Spinning Aura Halo + Animated XP Bar */}
            <div className="relative rounded-2xl border border-violet-500/25 bg-gradient-to-br from-violet-950/35 via-black/80 to-black/90 p-3.5 space-y-3 overflow-hidden">
              <div className="flex items-center gap-3.5">
                {/* Rotating Shadow-Monarch Violet + Acid-Lime Conic Halo */}
                <div className="relative w-14 h-14 shrink-0 flex items-center justify-center">
                  <div className="solo-avatar-ring absolute inset-0 rounded-full p-[2px]" />
                  <div className="relative w-[50px] h-[50px] rounded-full bg-[#090a12] overflow-hidden flex items-center justify-center">
                    {user.avatarUrl ? (
                      <img src={user.avatarUrl} alt={user.username} className="w-full h-full object-cover" />
                    ) : (
                      <span className="font-display text-lg font-bold text-[#CCFF00]">
                        {user.username.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h2 className="font-display text-base font-bold text-white truncate tracking-tight">
                      {user.username}
                    </h2>
                    {user.emailVerified && (
                      <ShieldCheck className="w-3.5 h-3.5 text-[#CCFF00] shrink-0" />
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span
                      className={`text-[11px] font-semibold text-transparent bg-clip-text bg-gradient-to-r ${hunter.accent}`}
                    >
                      {hunter.title}
                    </span>
                    <span className="text-zinc-600">·</span>
                    <span className="text-[10px] text-zinc-400 truncate">{user.email}</span>
                  </div>
                </div>

                {/* Big RPG Level Counter */}
                <div className="text-right shrink-0 pl-2 border-l border-white/[0.08]">
                  <div className="text-[9px] font-mono uppercase tracking-[0.2em] text-violet-300">Level</div>
                  <div className="font-display text-2xl font-bold leading-none text-white mt-0.5">
                    {String(hunter.level).padStart(2, '0')}
                  </div>
                </div>
              </div>

              {/* Animated Glowing XP Bar */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono">
                  <span className="text-zinc-400">EXP PROGRESS</span>
                  <span className="text-[#CCFF00]">
                    {hunter.xpInLevel} / 200 XP ({hunter.xpPercent}%)
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-black/60 border border-white/[0.08] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${hunter.xpPercent}%` }}
                    transition={{ type: 'spring', stiffness: 120, damping: 20, delay: 0.12 }}
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 via-violet-300 to-[#CCFF00] shadow-[0_0_14px_rgba(204,255,0,0.65)]"
                  />
                </div>
              </div>
            </div>

            {/* 4 Core RPG Live Stats */}
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: 'FORGED', value: String(assets.length), icon: Box, glow: 'text-[#CCFF00]' },
                { label: 'MANA', value: `${creditBalance}`, icon: Coins, glow: 'text-violet-300' },
                { label: 'GUILDS', value: String(workspaces.length), icon: Users, glow: 'text-zinc-100' },
                {
                  label: 'GPU CORE',
                  value: gpuOnline ? (gpuName ? gpuName.replace(/^NVIDIA\s+/i, '').slice(0, 6) : 'ON') : 'IDLE',
                  icon: Cpu,
                  glow: gpuOnline ? 'text-[#CCFF00]' : 'text-zinc-400',
                },
              ].map((stat, idx) => {
                const Icon = stat.icon;
                return (
                  <motion.div
                    key={stat.label}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.06 + idx * 0.04, duration: 0.22 }}
                    className="rounded-xl border border-white/[0.08] bg-black/35 px-2.5 py-2 text-center space-y-1 hover:border-violet-400/35 transition"
                  >
                    <Icon className={`w-3.5 h-3.5 mx-auto ${stat.glow}`} />
                    <div className={`font-display text-sm font-bold leading-none ${stat.glow}`}>{stat.value}</div>
                    <div className="text-[9px] font-mono tracking-wider text-zinc-500">{stat.label}</div>
                  </motion.div>
                );
              })}
            </div>

            {/* 3 Gliding System Tabs (STATUS | HISTORY | GUILD) */}
            <div className="grid grid-cols-3 rounded-xl bg-black/45 p-1 border border-white/[0.08]">
              {(
                [
                  { id: 'status', label: 'Status', icon: Flame },
                  { id: 'history', label: `History (${assets.length})`, icon: History },
                  { id: 'guild', label: 'Guild', icon: Users },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = profileTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setProfileTab(tab.id)}
                    className={`relative flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-[11px] font-semibold transition cursor-pointer ${
                      active ? 'text-zinc-950' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="soloProfileTab"
                        transition={{ type: 'spring', stiffness: 440, damping: 30 }}
                        className="absolute inset-0 rounded-lg bg-gradient-to-r from-[#CCFF00] to-[#d9ff4d] shadow-[0_0_16px_rgba(204,255,0,0.4)]"
                      />
                    )}
                    <Icon className="relative z-10 w-3.5 h-3.5" />
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Tab Content with Smooth Holographic Switch */}
            <AnimatePresence mode="wait">
              {profileTab === 'status' && (
                <motion.div
                  key="tab-status"
                  initial={{ opacity: 0, x: 10, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, x: -10, filter: 'blur(4px)' }}
                  transition={{ duration: 0.18 }}
                  className="space-y-2.5"
                >
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-zinc-400">
                    <span>Passive Skills &amp; System Perks</span>
                    <span className="text-violet-300">All Unlocked</span>
                  </div>

                  <div className="space-y-1">
                    {abilities.map((ab, idx) => (
                      <motion.div
                        key={ab.name}
                        initial={{ opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.035 }}
                        className="rounded-xl border border-white/[0.06] bg-black/55 px-3 py-1.5 space-y-1"
                      >
                        <div className="flex items-center justify-between">
                          <span className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-100">
                            <Zap className="w-3 h-3 text-[#CCFF00]" />
                            {ab.name}
                          </span>
                          <span className="font-mono text-[10px] text-violet-300">
                            {ab.level} · <span className="text-[#CCFF00]">{ab.tag}</span>
                          </span>
                        </div>
                        <div className="h-1 w-full rounded-full bg-black/50 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-violet-500/80 to-[#CCFF00]"
                            style={{ width: `${ab.pct}%` }}
                          />
                        </div>
                      </motion.div>
                    ))}
                  </div>

                  {onOpenBilling && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenBilling();
                      }}
                      className="btn-acid-shimmer w-full mt-1 flex items-center justify-center gap-2 rounded-xl border border-[#CCFF00]/40 bg-[#CCFF00]/12 hover:bg-[#CCFF00]/22 py-2.5 text-xs font-semibold text-[#CCFF00] transition cursor-pointer"
                    >
                      <Coins className="w-3.5 h-3.5" />
                      <span>Recharge Mana / Top-up Credits</span>
                    </button>
                  )}
                </motion.div>
              )}

              {profileTab === 'history' && (
                <motion.div
                  key="tab-history"
                  initial={{ opacity: 0, x: 10, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, x: -10, filter: 'blur(4px)' }}
                  transition={{ duration: 0.18 }}
                  className="space-y-2"
                >
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest text-zinc-400">
                    <span>Forge Quest Log</span>
                    <span className="text-[#CCFF00]">{assets.length} Cleared</span>
                  </div>

                  {assets.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-violet-400/25 bg-black/30 p-6 text-center space-y-1.5">
                      <Box className="w-6 h-6 mx-auto text-violet-300/70" />
                      <div className="text-xs font-medium text-zinc-200">ยังไม่มีประวัติการสร้างโมเดล</div>
                      <div className="text-[11px] text-zinc-500">
                        สร้างโมเดล 3D แรกของคุณเพื่อรับ XP และอัปแรงก์ Hunter!
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-[245px] overflow-y-auto pr-0.5">
                      {assets.slice(0, 15).map((item) => (
                        <div
                          key={item.id}
                          onClick={() => {
                            if (onSelectAsset) {
                              onSelectAsset(item);
                              onClose();
                            }
                          }}
                          className="group flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.03] hover:border-[#CCFF00]/45 hover:bg-violet-500/[0.08] p-2 transition cursor-pointer"
                        >
                          <div className="w-10 h-10 shrink-0 rounded-lg bg-black/50 border border-white/[0.1] overflow-hidden flex items-center justify-center">
                            {item.previewImageUrl ? (
                              <img src={item.previewImageUrl} alt={item.name} className="w-full h-full object-cover" />
                            ) : (
                              <Box className="w-4 h-4 text-violet-300" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-white truncate">{item.name}</span>
                              <span className="shrink-0 rounded bg-[#CCFF00]/15 px-1.5 py-0.5 text-[9px] font-mono font-bold text-[#CCFF00]">
                                CLEARED
                              </span>
                            </div>
                            <div className="text-[10px] font-mono text-zinc-400 truncate mt-0.5">
                              {item.engine} · {formatBytesShort(item.byteSize)}
                              {item.createdAt ? ` · ${formatTimeAgo(item.createdAt)}` : ''}
                            </div>
                          </div>
                          <ArrowRight className="w-3.5 h-3.5 text-zinc-500 group-hover:text-[#CCFF00] group-hover:translate-x-0.5 transition shrink-0" />
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              )}

              {profileTab === 'guild' && (
                <motion.div
                  key="tab-guild"
                  initial={{ opacity: 0, x: 10, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, x: -10, filter: 'blur(4px)' }}
                  transition={{ duration: 0.18 }}
                  className="space-y-3"
                >
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {workspaces.map((ws) => (
                      <div
                        key={ws.id}
                        onClick={() => onWorkspaceChange(ws)}
                        className={`flex items-center justify-between rounded-xl border p-3 cursor-pointer transition ${
                          ws.id === activeWorkspaceId
                            ? 'border-[#CCFF00]/55 bg-[#CCFF00]/[0.09] text-white'
                            : 'border-white/[0.08] bg-white/[0.03] text-zinc-300 hover:border-violet-400/35'
                        }`}
                      >
                        <div>
                          <div className="font-semibold flex items-center gap-1.5">
                            <span>{ws.name}</span>
                            {ws.id === activeWorkspaceId && (
                              <span className="rounded bg-[#CCFF00]/20 px-1.5 py-0.5 text-[9px] font-mono text-[#CCFF00]">
                                ACTIVE
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-zinc-400 mt-0.5">
                            Guild Code: <span className="font-mono text-zinc-200">{ws.inviteCode}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigator.clipboard?.writeText(ws.inviteCode);
                            setStatusMsg({
                              ok: true,
                              text: `คัดลอกรหัสเชิญ ${ws.inviteCode} แล้ว!`,
                            });
                          }}
                          className="rounded-lg border border-white/[0.1] bg-white/[0.06] hover:bg-white/[0.12] px-2.5 py-1 text-[10px] text-zinc-200 hover:text-white flex items-center gap-1 cursor-pointer"
                        >
                          <Copy className="w-3 h-3" /> Copy
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 border-t border-white/[0.08] pt-3">
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">Create Guild</div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={newWsName}
                          onChange={(e) => setNewWsName(e.target.value)}
                          placeholder="ชื่อทีม"
                          className="flex-1 min-w-0 rounded-xl border border-white/[0.1] bg-black/40 px-2.5 py-1.5 text-white placeholder:text-zinc-500 focus:border-[#CCFF00]/50 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleCreateWorkspace}
                          disabled={busy}
                          className="rounded-xl bg-white/[0.1] hover:bg-white/[0.18] px-2.5 text-white transition cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-400">Join Code</div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={inviteCode}
                          onChange={(e) => setInviteCode(e.target.value)}
                          placeholder="F3D-XXXXXX"
                          className="flex-1 min-w-0 rounded-xl border border-white/[0.1] bg-black/40 px-2.5 py-1.5 font-mono text-white placeholder:text-zinc-500 focus:border-[#CCFF00]/50 focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={handleJoinWorkspace}
                          disabled={busy}
                          className="rounded-xl bg-[#CCFF00] hover:bg-[#D9FF4D] px-3 font-bold text-zinc-950 transition cursor-pointer"
                        >
                          Join
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {statusMsg && (
              <div
                className={`rounded-xl border px-3 py-2 flex items-center gap-2 ${
                  statusMsg.ok
                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                    : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                }`}
              >
                {statusMsg.ok ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                )}
                <span>{statusMsg.text}</span>
              </div>
            )}

            {/* Footer Sign Out */}
            <div className="flex items-center justify-between pt-2 border-t border-white/[0.08]">
              <span className="text-[10px] font-mono text-zinc-500">
                SESSION · {user.provider?.toUpperCase() || 'ACTIVE'}
              </span>
              <button
                type="button"
                onClick={onLogout}
                className="flex items-center gap-1.5 rounded-xl border border-rose-400/25 bg-rose-500/10 hover:bg-rose-500/20 px-3 py-1.5 text-[11px] font-medium text-rose-200 transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          </div>
        )}

        {/* Bottom Luminous Energy Line */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[1px] bg-gradient-to-r from-transparent via-violet-500/60 to-transparent" />
        </div>
      </motion.div>
    </motion.div>
  );
}
