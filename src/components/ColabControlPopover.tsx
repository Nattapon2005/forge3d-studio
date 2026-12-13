import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Cpu,
  ExternalLink,
  Power,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Settings,
  Pencil,
  Check,
  Clock,
  Link2,
} from 'lucide-react';
import type { StudioConfig } from '../types';

export interface LiveGpuStatus {
  checked: boolean;
  online: boolean;
  gpuName?: string;
  idleMinutes?: number;
  idleTimeoutMinutes?: number;
  message: string;
}

interface ColabControlPopoverProps {
  config: StudioConfig;
  gpuStatus: LiveGpuStatus;
  onRefreshStatus: (urlOverride?: string) => Promise<LiveGpuStatus>;
  onSaveConfig: (next: StudioConfig) => Promise<void>;
  onShutdownGpu: () => Promise<void>;
  onOpenSettings: () => void;
  onClose: () => void;
}

export function ColabControlPopover({
  config,
  gpuStatus,
  onRefreshStatus,
  onSaveConfig,
  onShutdownGpu,
  onOpenSettings,
  onClose,
}: ColabControlPopoverProps) {
  const [tunnelInput, setTunnelInput] = useState(config.workerUrl || '');
  const [notebookInput, setNotebookInput] = useState(
    config.colabNotebookUrl || 'https://colab.research.google.com/',
  );
  const [editingNotebook, setEditingNotebook] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [shuttingDown, setShuttingDown] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    setTunnelInput(config.workerUrl || '');
  }, [config.workerUrl]);

  useEffect(() => {
    setNotebookInput(config.colabNotebookUrl || 'https://colab.research.google.com/');
  }, [config.colabNotebookUrl]);

  const isConnectedMode = config.workerMode !== 'demo' && Boolean(config.workerUrl);

  const handleConnect = async () => {
    const cleanUrl = tunnelInput.trim().replace(/\/+$/, '');
    if (!cleanUrl) return;
    setConnecting(true);
    try {
      const next: StudioConfig = {
        ...config,
        workerMode: 'custom_url',
        workerUrl: cleanUrl,
      };
      await onSaveConfig(next);
      await onRefreshStatus(cleanUrl);
    } finally {
      setConnecting(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshStatus();
    } finally {
      setRefreshing(false);
    }
  };

  const handleStopGpu = async () => {
    setShuttingDown(true);
    try {
      await onShutdownGpu();
      setTunnelInput('');
    } finally {
      setShuttingDown(false);
    }
  };

  const handleSaveNotebookUrl = async () => {
    const clean = notebookInput.trim() || 'https://colab.research.google.com/';
    await onSaveConfig({ ...config, colabNotebookUrl: clean });
    setEditingNotebook(false);
  };

  const handleOpenColab = () => {
    const target = (config.colabNotebookUrl || 'https://colab.research.google.com/').trim();
    window.open(target, '_blank', 'noopener,noreferrer');
  };

  return (
    <>
      {/* Click-outside backdrop */}
      <div className="fixed inset-0 z-40" onClick={onClose} />

      <motion.div
        initial={{ opacity: 0, y: -12, scale: 0.92, filter: 'blur(8px)' }}
        animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
        exit={{ opacity: 0, y: -8, scale: 0.94, filter: 'blur(6px)' }}
        transition={{ type: 'spring', stiffness: 420, damping: 28 }}
        onClick={(e) => e.stopPropagation()}
        className="absolute right-0 top-[calc(100%+10px)] z-50 w-[348px] max-w-[92vw] rounded-[24px] glass-modal shadow-[0_24px_80px_rgba(0,0,0,0.75)] overflow-hidden origin-top-right"
      >
        {/* Header: Live GPU Status */}
        <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${
                gpuStatus.online
                  ? 'bg-[#CCFF00]/15 border-[#CCFF00]/40 text-[#CCFF00]'
                  : 'bg-white/[0.06] border-white/[0.1] text-zinc-300'
              }`}
            >
              <Cpu className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-xs font-semibold text-white">Colab GPU Control</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-medium ${
                    gpuStatus.online
                      ? 'bg-[#CCFF00]/15 text-[#CCFF00]'
                      : isConnectedMode
                        ? 'bg-rose-500/15 text-rose-300'
                        : 'bg-white/[0.07] text-zinc-400'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      gpuStatus.online
                        ? 'bg-[#CCFF00] animate-pulse'
                        : isConnectedMode
                          ? 'bg-rose-400'
                          : 'bg-zinc-500'
                    }`}
                  />
                  {gpuStatus.online ? 'Online' : isConnectedMode ? 'Offline' : 'Demo'}
                </span>
              </div>
              <p className="text-[11px] text-zinc-400 truncate mt-0.5">
                {gpuStatus.online && gpuStatus.gpuName
                  ? `${gpuStatus.gpuName} · พร้อมเจน 3D จริง`
                  : isConnectedMode
                    ? gpuStatus.message
                    : 'ยังไม่ได้เชื่อมต่อ Colab GPU'}
              </p>
            </div>
          </div>

          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.14] text-zinc-300 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
            title="เช็คสถานะ GPU ใหม่"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin text-[#CCFF00]' : ''}`} />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 space-y-3.5 text-xs">
          {/* Live Telemetry Pill when Online */}
          {gpuStatus.online && (
            <div className="rounded-2xl border border-[#CCFF00]/25 bg-[#CCFF00]/[0.06] px-3 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <CheckCircle2 className="w-4 h-4 text-[#CCFF00] shrink-0" />
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-white truncate">
                    {gpuStatus.gpuName || 'Colab GPU Ready'}
                  </div>
                  <div className="text-[10px] text-zinc-300/80">
                    Idle {gpuStatus.idleMinutes ?? 0}m · ปิดอัตโนมัติใน {gpuStatus.idleTimeoutMinutes ?? 20}m
                  </div>
                </div>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-violet-500/20 border border-violet-400/30 px-2 py-0.5 text-[10px] font-medium text-violet-200">
                <Clock className="w-2.5 h-2.5" />
                Auto-Sleep
              </span>
            </div>
          )}

          {!gpuStatus.online && isConnectedMode && gpuStatus.checked && (
            <div className="rounded-2xl border border-rose-400/25 bg-rose-500/[0.08] px-3 py-2 flex items-start gap-2 text-[11px] text-rose-200">
              <AlertCircle className="w-3.5 h-3.5 text-rose-300 shrink-0 mt-0.5" />
              <span className="leading-snug">
                ติดต่อ Tunnel ไม่ได้ (Colab อาจปิดไปแล้ว) — วางลิงก์ใหม่หรือกด Disconnect ได้เลย
              </span>
            </div>
          )}

          {/* Quick Connect Tunnel URL */}
          <div className="space-y-1.5">
            <label className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-300">
              <Link2 className="w-3 h-3 text-[#CCFF00]" />
              <span>Colab Tunnel URL</span>
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                value={tunnelInput}
                onChange={(e) => setTunnelInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleConnect();
                }}
                placeholder="https://xxxx.trycloudflare.com"
                className="flex-1 min-w-0 rounded-xl border border-white/[0.1] bg-black/45 px-3 py-2 text-[11px] font-mono text-white placeholder:text-zinc-600 focus:border-[#CCFF00]/60 focus:outline-none"
              />
              <button
                onClick={handleConnect}
                disabled={connecting || !tunnelInput.trim()}
                className="shrink-0 rounded-xl bg-[#CCFF00] hover:bg-[#D9FF4D] disabled:opacity-40 px-3 py-2 text-[11px] font-bold text-zinc-950 transition cursor-pointer"
              >
                {connecting ? 'Connecting…' : 'Connect'}
              </button>
            </div>
          </div>

          {/* Colab Notebook URL quick edit */}
          {editingNotebook && (
            <div className="space-y-1.5 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-2.5">
              <label className="block text-[10px] text-zinc-400">ลิงก์ Google Colab Notebook ของคุณ</label>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={notebookInput}
                  onChange={(e) => setNotebookInput(e.target.value)}
                  placeholder="https://colab.research.google.com/drive/..."
                  className="flex-1 min-w-0 rounded-lg border border-white/[0.1] bg-black/45 px-2.5 py-1.5 text-[11px] text-white placeholder:text-zinc-600 focus:border-violet-400/60 focus:outline-none"
                />
                <button
                  onClick={handleSaveNotebookUrl}
                  className="w-7 h-7 rounded-lg bg-[#CCFF00] text-zinc-950 flex items-center justify-center shrink-0 cursor-pointer"
                  title="บันทึกลิงก์"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Primary Action Buttons: Open Colab & 1-Click Stop GPU */}
          <div className="grid grid-cols-2 gap-2 pt-0.5">
            <div className="flex items-center gap-1">
              <button
                onClick={handleOpenColab}
                className="flex-1 flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.12] bg-white/[0.06] hover:bg-white/[0.12] px-3 py-2 text-[11px] font-medium text-zinc-100 transition cursor-pointer"
              >
                <ExternalLink className="w-3.5 h-3.5 text-violet-300" />
                <span>Open Colab</span>
              </button>
              <button
                onClick={() => setEditingNotebook((v) => !v)}
                className="w-8 h-8 rounded-xl border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.1] text-zinc-400 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0"
                title="แก้ไขลิงก์ Colab Notebook"
              >
                <Pencil className="w-3 h-3" />
              </button>
            </div>

            <button
              onClick={handleStopGpu}
              disabled={shuttingDown || (!isConnectedMode && !gpuStatus.online)}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-35 px-3 py-2 text-[11px] font-semibold text-rose-200 transition cursor-pointer"
              title="สั่งปิด Colab GPU Runtime ทันที (หยุดกิน Compute Units)"
            >
              <Power className="w-3.5 h-3.5" />
              <span>{shuttingDown ? 'Stopping…' : 'Stop GPU'}</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="border-t border-white/[0.08] px-4 py-2.5 flex items-center justify-between bg-black/20">
          <span className="text-[10px] text-zinc-500">
            Auto-Idle Shutdown: {gpuStatus.idleTimeoutMinutes ?? 60} min
          </span>
          <button
            onClick={() => {
              onClose();
              onOpenSettings();
            }}
            className="flex items-center gap-1 text-[11px] font-medium text-zinc-300 hover:text-[#CCFF00] transition cursor-pointer"
          >
            <Settings className="w-3 h-3" />
            <span>All Settings</span>
          </button>
        </div>
      </motion.div>
    </>
  );
}
