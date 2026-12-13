import { useState } from 'react';
import { X, Server, Cpu, CheckCircle2, Plug, Wifi, AlertCircle } from 'lucide-react';
import type { StudioConfig } from '../types';

interface SettingsModalProps {
  config: StudioConfig;
  onSave: (next: StudioConfig) => Promise<void>;
  onClose: () => void;
}

interface PingResult {
  worker: { ok: boolean; message: string };
  blender: { ok: boolean; message: string };
}

export function SettingsModal({ config, onSave, onClose }: SettingsModalProps) {
  const [draft, setDraft] = useState<StudioConfig>(config);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [pingResult, setPingResult] = useState<PingResult | null>(null);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(draft);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleTestConnections = async () => {
    setTesting(true);
    setPingResult(null);
    try {
      const resp = await fetch('/api/worker/ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workerUrl: draft.workerMode === 'demo' ? '' : draft.workerUrl,
          blenderHost: draft.blenderHost,
          blenderPort: draft.blenderPort,
        }),
      });
      const data = await resp.json();
      setPingResult(data);
    } catch (e) {
      setPingResult({
        worker: { ok: false, message: String(e) },
        blender: { ok: false, message: 'API unreachable' },
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-glass-pop w-full max-w-lg rounded-[28px] glass-modal overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/[0.08] border border-white/[0.1] flex items-center justify-center">
              <Server className="w-4 h-4 text-zinc-100" />
            </div>
            <div>
              <h2 className="font-display font-semibold text-sm text-white">Studio Engine &amp; Bridge Settings</h2>
              <p className="text-[11px] text-zinc-400">Configure Remote GPU Worker and local Blender Bridge</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-zinc-300 hover:text-white flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5 text-xs">
          {/* Worker Mode Selection */}
          <div className="space-y-2">
            <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" /> AI 3D GPU Backend Mode
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'demo', label: 'Local Demo', sub: 'ฟรี 0 บาท (ทดสอบ)' },
                { id: 'custom_url', label: 'Colab / Local', sub: 'ฟรี T4 / GPU เอง' },
                { id: 'modal', label: 'Modal GPU', sub: '~1-2 บาท/โมเดล' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setDraft({ ...draft, workerMode: opt.id as StudioConfig['workerMode'] })}
                  className={`rounded-xl border p-3 text-left transition cursor-pointer ${
                    draft.workerMode === opt.id
                      ? 'border-[#CCFF00]/55 bg-[#CCFF00]/[0.09] text-white'
                      : 'border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:border-white/[0.16] hover:text-zinc-200'
                  }`}
                >
                  <div className="font-semibold text-xs">{opt.label}</div>
                  <div className="text-[10px] text-zinc-500 mt-0.5">{opt.sub}</div>
                </button>
              ))}
            </div>
          </div>

          {draft.workerMode !== 'demo' && (
            <div className="space-y-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
              <div>
                <label className="block text-[11px] text-zinc-300 mb-1.5">
                  GPU Worker Endpoint URL (Colab Cloudflare Tunnel / Modal URL)
                </label>
                <input
                  type="text"
                  value={draft.workerUrl}
                  onChange={(e) => setDraft({ ...draft, workerUrl: e.target.value })}
                  placeholder="https://xxxx.trycloudflare.com"
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-300 mb-1.5">
                  Colab Notebook URL (สำหรับปุ่ม Open Colab 1 คลิก)
                </label>
                <input
                  type="text"
                  value={draft.colabNotebookUrl || ''}
                  onChange={(e) => setDraft({ ...draft, colabNotebookUrl: e.target.value })}
                  placeholder="https://colab.research.google.com/drive/..."
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-300 mb-1.5">Optional Bearer API Key</label>
                <input
                  type="password"
                  value={draft.workerApiKey}
                  onChange={(e) => setDraft({ ...draft, workerApiKey: e.target.value })}
                  placeholder="ปล่อยว่างได้สำหรับ Colab"
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 text-xs text-white placeholder:text-zinc-600 focus:border-white/35 focus:outline-none"
                />
              </div>
              <div className="rounded-xl border border-white/[0.08] bg-black/30 p-3 space-y-1.5 text-[11px] text-zinc-400 leading-relaxed">
                <div className="font-semibold text-zinc-200">วิธีต่อ Google Colab GPU (ดูฉบับเต็มใน COLAB_SETUP.md):</div>
                <ol className="list-decimal list-inside space-y-0.5">
                  <li>อัปโหลด <code className="text-[#CCFF00] font-mono">workers/colab_free_worker.ipynb</code> ขึ้น Colab</li>
                  <li>เลือก <strong className="text-zinc-200">L4 GPU + High-RAM</strong> (หรือ T4) → รัน Cell 1 → Restart session → รัน Cell 2</li>
                  <li>ก๊อปลิงก์ <code className="text-zinc-200 font-mono">https://xxxx.trycloudflare.com</code> มาวางด้านบนแล้วกด Test</li>
                </ol>
                <div className="text-[10px] text-amber-300/90 pt-0.5">
                  ⚠️ เลิกใช้แล้วอย่าลืมกด Runtime → Disconnect and delete runtime บน Colab เพื่อประหยัด Compute Units
                </div>
              </div>
            </div>
          )}

          {/* Blender Bridge */}
          <div className="space-y-2.5 border-t border-white/[0.08] pt-4">
            <label className="text-[11px] font-medium uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Plug className="w-3.5 h-3.5" /> 1-Click Blender Bridge (TCP / MCP)
            </label>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2">
                <label className="block text-[11px] text-zinc-500 mb-1">Blender Host</label>
                <input
                  type="text"
                  value={draft.blenderHost}
                  onChange={(e) => setDraft({ ...draft, blenderHost: e.target.value })}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 font-mono text-xs text-white focus:border-white/35 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-500 mb-1">Port</label>
                <input
                  type="number"
                  value={draft.blenderPort}
                  onChange={(e) => setDraft({ ...draft, blenderPort: Number(e.target.value) })}
                  className="w-full rounded-xl border border-white/[0.1] bg-black/40 px-3 py-2 font-mono text-xs text-white focus:border-white/35 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Live Connection Test Result */}
          {pingResult && (
            <div className="rounded-xl border border-white/[0.08] bg-black/40 p-3 space-y-2 text-xs">
              <div className="flex items-start gap-2">
                {pingResult.worker.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-semibold text-zinc-200">GPU Worker: </span>
                  <span className="text-zinc-400">{pingResult.worker.message}</span>
                </div>
              </div>
              <div className="flex items-start gap-2">
                {pingResult.blender.ok ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                )}
                <div>
                  <span className="font-semibold text-zinc-200">Blender Bridge: </span>
                  <span className="text-zinc-400">{pingResult.blender.message}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] bg-white/[0.02] px-6 py-3.5">
          <button
            onClick={handleTestConnections}
            disabled={testing}
            className="flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.08] px-3 py-2 text-xs font-medium text-zinc-200 disabled:opacity-40 transition cursor-pointer"
          >
            <Wifi className="w-3.5 h-3.5" /> {testing ? 'Testing…' : 'Test Connections'}
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="rounded-xl px-3.5 py-2 text-xs text-zinc-400 hover:bg-white/[0.07] hover:text-white transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-1.5 rounded-xl bg-[#CCFF00] hover:bg-[#D9FF4D] px-4 py-2 text-xs font-bold text-zinc-950 disabled:opacity-40 transition cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" /> {saving ? 'Saving…' : 'Save Settings'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
