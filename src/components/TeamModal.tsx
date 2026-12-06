import { useState } from 'react';
import { X, Users, KeyRound, Plus, Copy, LogOut, CheckCircle2, AlertCircle } from 'lucide-react';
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
  const [authTab, setAuthTab] = useState<'login' | 'register'>('register');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newWsName, setNewWsName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [statusMsg, setStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const authHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const handleAuth = async () => {
    setBusy(true);
    setStatusMsg(null);
    try {
      const url = authTab === 'register' ? '/api/auth/register' : '/api/auth/login';
      const body = authTab === 'register' ? { username, email, password } : { email, password };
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
              <h2 className="font-semibold text-sm text-white">Team &amp; Shared Workspaces</h2>
              <p className="text-[11px] text-zinc-500">Sign in or collaborate via workspace invite codes</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/[0.07] hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-xs max-h-[78vh] overflow-y-auto">
          {/* Account Section */}
          {user ? (
            <div className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] p-3.5">
              <div>
                <div className="font-semibold text-sm text-white">{user.username}</div>
                <div className="text-zinc-400 text-[11px]">{user.email}</div>
              </div>
              <button
                onClick={onLogout}
                className="flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-black/40 px-3 py-1.5 text-rose-300 hover:bg-rose-500/20 transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          ) : (
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 space-y-3">
              <div className="grid grid-cols-2 rounded-xl bg-black/40 p-1 border border-white/[0.07]">
                <button
                  onClick={() => setAuthTab('register')}
                  className={`rounded-lg py-1.5 font-medium transition cursor-pointer ${
                    authTab === 'register' ? 'bg-[#CCFF00] text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  สมัครบัญชีทีม
                </button>
                <button
                  onClick={() => setAuthTab('login')}
                  className={`rounded-lg py-1.5 font-medium transition cursor-pointer ${
                    authTab === 'login' ? 'bg-[#CCFF00] text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  เข้าสู่ระบบ
                </button>
              </div>
              {authTab === 'register' && (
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
                onClick={handleAuth}
                disabled={busy}
                className="w-full flex items-center justify-center gap-1.5 rounded-xl bg-[#CCFF00] hover:bg-[#D9FF4D] py-2 font-bold text-zinc-950 disabled:opacity-40 transition cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" /> {authTab === 'register' ? 'Create Account' : 'Sign In'}
              </button>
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
