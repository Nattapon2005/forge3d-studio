import { useEffect, useState } from 'react';
import {
  X,
  Users,
  KeyRound,
  Plus,
  Copy,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Mail,
  ShieldCheck,
  Send,
} from 'lucide-react';
import type { TeamUser, WorkspaceInfo } from '../types';

interface TeamModalProps {
  user: TeamUser | null;
  workspaces: WorkspaceInfo[];
  activeWorkspaceId: string;
  token: string;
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

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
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

export function TeamModal({
  user,
  workspaces,
  activeWorkspaceId,
  token,
  onAuthSuccess,
  onLogout,
  onWorkspaceChange,
  onClose,
}: TeamModalProps) {
  const [authMode, setAuthMode] = useState<'otp' | 'password'>('otp');
  const [passwordTab, setPasswordTab] = useState<'login' | 'register'>('register');

  // Shared & OTP state
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [cooldownSec, setCooldownSec] = useState(0);

  // Providers info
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
        setOtpSent(true);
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
        setOtpSent(false);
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
          text: `สร้างทีม "${data.workspace.name}" แล้ว! รหัสเชิญเพื่อน: ${data.workspace.inviteCode}`,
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
        setStatusMsg({ ok: true, text: `เข้าร่วมทีม "${data.workspace.name}" สำเร็จ!` });
      } else {
        setStatusMsg({ ok: false, text: data.error || 'Invite code not found' });
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl glass-panel overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/[0.06] border border-white/[0.08] flex items-center justify-center">
              <Users className="w-4 h-4 text-zinc-200" />
            </div>
            <div>
              <h2 className="font-semibold text-sm text-white">Account &amp; Team Workspaces</h2>
              <p className="text-[11px] text-zinc-500">Google Sign-In · Email 6-Digit OTP · Shared Studios</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/[0.07] hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-xs max-h-[80vh] overflow-y-auto">
          {/* Account Section */}
          {user ? (
            <div className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] p-3.5">
              <div className="flex items-center gap-3 min-w-0">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.username}
                    className="w-9 h-9 rounded-full border border-white/15 object-cover shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[#CCFF00]/20 border border-[#CCFF00]/40 flex items-center justify-center font-bold text-[#CCFF00] shrink-0">
                    {user.username.slice(0, 1).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-sm text-white truncate">{user.username}</span>
                    {user.emailVerified && (
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[9px] font-medium text-emerald-300">
                        <ShieldCheck className="w-2.5 h-2.5" /> Verified
                      </span>
                    )}
                  </div>
                  <div className="text-zinc-400 text-[11px] truncate">{user.email}</div>
                </div>
              </div>
              <button
                onClick={onLogout}
                className="flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-black/40 px-3 py-1.5 text-rose-300 hover:bg-rose-500/20 transition cursor-pointer shrink-0"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 space-y-3.5">
              {/* Google OAuth Button */}
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="w-full flex items-center justify-center gap-2.5 rounded-xl bg-white hover:bg-zinc-100 py-2.5 text-xs font-semibold text-zinc-900 shadow-sm transition cursor-pointer"
              >
                <GoogleIcon />
                <span>เข้าสู่ระบบด้วยบัญชี Google</span>
                {!providers.googleEnabled && (
                  <span className="rounded bg-zinc-200 px-1.5 py-0.5 text-[9px] font-mono text-zinc-600">Setup</span>
                )}
              </button>

              {showGoogleSetup && !providers.googleEnabled && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-1.5 text-[11px] text-amber-100">
                  <div className="font-semibold">วิธีเปิดใช้งาน Google Sign-In (ใช้เวลา 1 นาที):</div>
                  <ol className="list-decimal list-inside space-y-0.5 text-amber-200/90">
                    <li>สร้าง OAuth Client ID ที่ Google Cloud Console</li>
                    <li>
                      ใส่ Authorized Redirect URI:{' '}
                      <code className="font-mono text-[#CCFF00] break-all">{providers.googleCallbackUrl}</code>
                    </li>
                    <li>
                      ใส่ <code className="font-mono">GOOGLE_CLIENT_ID</code> และ{' '}
                      <code className="font-mono">GOOGLE_CLIENT_SECRET</code> ในไฟล์ <code className="font-mono">.env</code> แล้วรีสตาร์ตเซิร์ฟเวอร์
                    </li>
                  </ol>
                </div>
              )}

              <div className="flex items-center gap-3 text-[10px] text-zinc-500 uppercase tracking-wider">
                <div className="h-px flex-1 bg-white/[0.08]" />
                <span>หรือยืนยันตัวตนด้วยอีเมล</span>
                <div className="h-px flex-1 bg-white/[0.08]" />
              </div>

              {/* Mode Switcher: Email OTP vs Password */}
              <div className="grid grid-cols-2 rounded-xl bg-black/40 p-1 border border-white/[0.07]">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('otp');
                    setStatusMsg(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-medium transition cursor-pointer ${
                    authMode === 'otp' ? 'bg-[#CCFF00] text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Mail className="w-3.5 h-3.5" /> รหัส OTP อีเมล
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('password');
                    setStatusMsg(null);
                  }}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 font-medium transition cursor-pointer ${
                    authMode === 'password' ? 'bg-[#CCFF00] text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <KeyRound className="w-3.5 h-3.5" /> รหัสผ่าน
                </button>
              </div>

              {authMode === 'otp' ? (
                <div className="space-y-2.5">
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="กรอกอีเมลของคุณ (เช่น you@gmail.com)"
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white placeholder:text-zinc-600 focus:border-[#CCFF00]/50 focus:outline-none"
                  />

                  {!otpSent ? (
                    <>
                      <input
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="ชื่อแสดงผล (ไม่บังคับ — สำหรับบัญชีใหม่)"
                        className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleRequestOtp}
                        disabled={busy || cooldownSec > 0}
                        className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#CCFF00] hover:bg-[#D9FF4D] py-2 font-bold text-zinc-950 disabled:opacity-45 transition cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {busy ? 'กำลังส่งรหัส OTP…' : 'ขอรหัส OTP 6 หลักทางอีเมล'}
                      </button>
                      {!providers.smtpEnabled && (
                        <p className="text-[10px] text-zinc-500 leading-relaxed">
                          💡 ยังไม่ได้ตั้งค่า SMTP ใน <code className="font-mono text-zinc-400">.env</code> — ระบบจะแสดงรหัส OTP ทดสอบให้บนหน้าจอทันที (ใส่ค่า Gmail App Password ใน <code className="font-mono text-zinc-400">.env</code> เพื่อส่งอีเมลจริง)
                        </p>
                      )}
                    </>
                  ) : (
                    <div className="space-y-2.5">
                      {devOtpHint && (
                        <div className="flex items-center justify-between rounded-xl border border-[#CCFF00]/35 bg-[#CCFF00]/10 px-3 py-2 text-[11px] text-[#CCFF00]">
                          <span>
                            รหัส OTP ทดสอบ: <strong className="font-mono text-sm tracking-widest">{devOtpHint}</strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => setOtpCode(devOtpHint)}
                            className="rounded-lg bg-[#CCFF00] px-2 py-0.5 text-[10px] font-bold text-zinc-950 cursor-pointer"
                          >
                            กรอกอัตโนมัติ
                          </button>
                        </div>
                      )}

                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="กรอกรหัส OTP 6 หลัก"
                        className="w-full rounded-xl border border-[#CCFF00]/40 bg-black/50 px-3 py-2.5 text-center font-mono text-lg tracking-[0.4em] text-white placeholder:text-zinc-600 placeholder:text-xs placeholder:tracking-normal focus:border-[#CCFF00] focus:outline-none"
                      />

                      <button
                        type="button"
                        onClick={handleVerifyOtp}
                        disabled={busy || otpCode.length < 6}
                        className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#CCFF00] hover:bg-[#D9FF4D] py-2 font-bold text-zinc-950 disabled:opacity-45 transition cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        {busy ? 'กำลังตรวจสอบ…' : 'ยืนยันรหัส OTP & เข้าสู่ระบบ'}
                      </button>

                      <div className="flex items-center justify-between text-[11px] text-zinc-400">
                        <button
                          type="button"
                          onClick={() => {
                            setOtpSent(false);
                            setOtpCode('');
                            setDevOtpHint(null);
                          }}
                          className="hover:text-white cursor-pointer"
                        >
                          ← เปลี่ยนอีเมล
                        </button>
                        <button
                          type="button"
                          onClick={handleRequestOtp}
                          disabled={busy || cooldownSec > 0}
                          className="text-[#CCFF00] hover:underline disabled:text-zinc-600 disabled:no-underline cursor-pointer"
                        >
                          {cooldownSec > 0 ? `ขอรหัสใหม่ได้ใน ${cooldownSec}s` : 'ส่งรหัส OTP อีกครั้ง'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <div className="flex gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setPasswordTab('register')}
                      className={`pb-1 border-b-2 transition cursor-pointer ${
                        passwordTab === 'register'
                          ? 'border-[#CCFF00] text-white font-semibold'
                          : 'border-transparent text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      สมัครบัญชีใหม่
                    </button>
                    <button
                      type="button"
                      onClick={() => setPasswordTab('login')}
                      className={`pb-1 border-b-2 transition cursor-pointer ${
                        passwordTab === 'login'
                          ? 'border-[#CCFF00] text-white font-semibold'
                          : 'border-transparent text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      เข้าสู่ระบบ
                    </button>
                  </div>

                  {passwordTab === 'register' && (
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="ชื่อเล่น / ชื่อผู้ใช้ (เช่น Boss)"
                      className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                    />
                  )}
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="อีเมล"
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                  />
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="รหัสผ่าน (อย่างน้อย 4 ตัว)"
                    className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handlePasswordAuth}
                    disabled={busy}
                    className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#CCFF00] hover:bg-[#D9FF4D] py-2 font-bold text-zinc-950 disabled:opacity-40 transition cursor-pointer"
                  >
                    <KeyRound className="w-3.5 h-3.5" /> {passwordTab === 'register' ? 'Create Account' : 'Sign In'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Workspaces List */}
          <div className="space-y-2">
            <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-400">Your Workspaces</div>
            <div className="space-y-1.5 max-h-36 overflow-y-auto">
              {workspaces.map((ws) => (
                <div
                  key={ws.id}
                  onClick={() => onWorkspaceChange(ws)}
                  className={`flex items-center justify-between rounded-xl border p-2.5 cursor-pointer transition ${
                    ws.id === activeWorkspaceId
                      ? 'border-white/35 bg-white/[0.08] text-white'
                      : 'border-white/[0.07] bg-white/[0.02] text-zinc-300 hover:border-white/[0.15]'
                  }`}
                >
                  <div>
                    <div className="font-semibold">{ws.name}</div>
                    <div className="text-[10px] text-zinc-400 mt-0.5">
                      Invite Code: <span className="font-mono text-zinc-200">{ws.inviteCode}</span>
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      navigator.clipboard?.writeText(ws.inviteCode);
                      setStatusMsg({
                        ok: true,
                        text: `คัดลอกรหัสเชิญ ${ws.inviteCode} แล้ว! ส่งให้เพื่อนกด Join ได้เลย`,
                      });
                    }}
                    className="rounded-lg border border-white/[0.1] bg-black/40 px-2.5 py-1 text-[10px] text-zinc-300 hover:text-white flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Create or Join Friend's Team */}
          <div className="grid grid-cols-2 gap-3 border-t border-white/[0.08] pt-4">
            <div className="space-y-1.5">
              <div className="text-[11px] text-zinc-400">สร้าง Workspace ใหม่</div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newWsName}
                  onChange={(e) => setNewWsName(e.target.value)}
                  placeholder="ชื่อโปรเจกต์/ทีม"
                  className="flex-1 min-w-0 rounded-xl border border-white/[0.1] bg-black/40 px-2.5 py-1.5 text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                />
                <button
                  onClick={handleCreateWorkspace}
                  disabled={busy}
                  className="rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.1] px-2.5 text-white transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="space-y-1.5">
              <div className="text-[11px] text-zinc-400">เข้าร่วมด้วย Invite Code</div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="F3D-XXXXXX"
                  className="flex-1 min-w-0 rounded-xl border border-white/[0.1] bg-black/40 px-2.5 py-1.5 font-mono text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                />
                <button
                  onClick={handleJoinWorkspace}
                  disabled={busy}
                  className="rounded-xl bg-[#CCFF00] hover:bg-[#D9FF4D] px-3 font-bold text-zinc-950 transition cursor-pointer"
                >
                  Join
                </button>
              </div>
            </div>
          </div>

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
        </div>
      </div>
    </div>
  );
}
