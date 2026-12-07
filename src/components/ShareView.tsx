import { useEffect, useState } from 'react';
import { Box, Download, RotateCw, Play, ArrowLeft, Grid3X3 } from 'lucide-react';
import { Viewport3D } from './Viewport3D';
import type { BackdropTheme, MeshStats, MotionMode, ShadingMode, StudioAsset } from '../types';

interface ShareViewProps {
  shareId: string;
}

export function ShareView({ shareId }: ShareViewProps) {
  const [asset, setAsset] = useState<StudioAsset | null>(null);
  const [views, setViews] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [shading, setShading] = useState<ShadingMode>('pbr');
  const [backdrop, setBackdrop] = useState<BackdropTheme>('dark');
  const [autoRotate, setAutoRotate] = useState(true);
  const [motionMode, setMotionMode] = useState<MotionMode>('holo_float');
  const [stats, setStats] = useState<MeshStats>({ vertices: 0, triangles: 0, materials: 0, sizeText: '—' });

  useEffect(() => {
    fetch(`/api/share/${shareId}`)
      .then((r) => r.json())
      .then((data) => {
        if (data.ok && data.asset) {
          setAsset(data.asset);
          setViews(data.share?.views || 1);
        } else {
          setError(data.error || 'ไม่พบลิงก์แชร์โมเดลนี้');
        }
      })
      .catch(() => setError('ไม่สามารถโหลดข้อมูลโมเดลได้'));
  }, [shareId]);

  if (error) {
    return (
      <div className="h-screen w-screen bg-[#090A0D] text-zinc-200 flex flex-col items-center justify-center gap-4 p-6">
        <div className="w-12 h-12 rounded-2xl bg-white/[0.05] border border-white/[0.1] flex items-center justify-center">
          <Box className="w-6 h-6 text-rose-400" />
        </div>
        <div className="text-sm font-medium">{error}</div>
        <a href="/" className="rounded-xl bg-white hover:bg-zinc-200 px-4 py-2 text-xs font-semibold text-zinc-950 transition">
          กลับหน้า Forge3D Studio
        </a>
      </div>
    );
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#060609] text-zinc-100 select-none">
      {/* Full-bleed 3D Canvas */}
      <div className="absolute inset-0 z-0">
        <Viewport3D
          modelUrl={asset?.modelUrl ?? null}
          shading={shading}
          backdrop={backdrop}
          autoRotate={autoRotate}
          motionMode={motionMode}
          pbr={{ roughnessOffset: 0, metallicOffset: 0, emissiveBoost: 1, exposure: 1.05 }}
          onStatsChange={setStats}
        />
      </div>

      {/* Floating Top Header Islands */}
      <header className="pointer-events-none absolute top-3.5 inset-x-4 z-20 flex items-center justify-between gap-3">
        <div className="pointer-events-auto glass-pill rounded-full px-2 py-1.5 flex items-center gap-2.5">
          <a
            href="/"
            className="w-8 h-8 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-zinc-300 hover:text-white flex items-center justify-center transition"
            title="Back to Forge3D Studio"
          >
            <ArrowLeft className="w-4 h-4" />
          </a>
          <div className="pr-3">
            <div className="font-display font-semibold text-xs text-white">{asset?.name || 'Loading Shared 3D Model…'}</div>
            <div className="text-[10px] font-mono text-zinc-400">
              Forge3D Share · {views} views · {stats.triangles.toLocaleString()} tris
            </div>
          </div>
        </div>

        {asset && (
          <div className="pointer-events-auto glass-pill rounded-full px-1.5 py-1.5 flex items-center gap-1.5">
            <a
              href={`/api/assets/${asset.id}/download`}
              className="flex items-center gap-1.5 rounded-full bg-[#CCFF00] hover:bg-[#D9FF4D] px-3.5 py-1.5 text-xs font-bold text-zinc-950 transition"
            >
              <Download className="w-3.5 h-3.5" /> Download .GLB ฟรี
            </a>
            <a
              href={`/api/assets/${asset.id}/download/stl`}
              className="flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-white/[0.05] hover:bg-white/[0.12] px-3.5 py-1.5 text-xs font-medium text-zinc-100 transition"
            >
              <Download className="w-3.5 h-3.5 text-zinc-300" /> .STL
            </a>
          </div>
        )}
      </header>

      {/* Floating Bottom Viewport Pill */}
      <div className="pointer-events-auto absolute bottom-4 left-1/2 -translate-x-1/2 z-20 glass-pill rounded-2xl px-2 py-1.5 flex items-center gap-1">
        {(['pbr', 'particles', 'clay', 'wireframe'] as ShadingMode[]).map((m) => (
          <button
            key={m}
            onClick={() => setShading(m)}
            className={`rounded-xl px-2.5 py-1 text-[11px] uppercase font-medium transition cursor-pointer ${
              shading === m
                ? m === 'particles'
                  ? 'bg-gradient-to-r from-[#CCFF00] to-violet-400 text-zinc-950 font-bold'
                  : 'bg-[#CCFF00] text-zinc-950 font-semibold'
                : 'text-zinc-400 hover:bg-white/[0.07] hover:text-white'
            }`}
          >
            {m}
          </button>
        ))}
        <div className="h-4 w-px bg-white/10 mx-1" />
        <button
          onClick={() =>
            setMotionMode((m) => (m === 'off' ? 'holo_float' : m === 'holo_float' ? 'idle_breath' : 'off'))
          }
          className={`flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
            motionMode !== 'off' ? 'bg-white/[0.12] text-white' : 'text-zinc-400 hover:bg-white/[0.07] hover:text-white'
          }`}
        >
          <Play className="w-3 h-3" /> {motionMode === 'off' ? 'Static' : motionMode === 'holo_float' ? 'Float' : 'Idle'}
        </button>
        <button
          onClick={() => setAutoRotate((v) => !v)}
          className={`flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
            autoRotate ? 'bg-white/[0.12] text-white' : 'text-zinc-400 hover:bg-white/[0.07] hover:text-white'
          }`}
        >
          <RotateCw className="w-3 h-3" /> Spin
        </button>
        <button
          onClick={() => setBackdrop((b) => (b === 'dark' ? 'light_gray' : 'dark'))}
          className="flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-medium text-zinc-400 hover:bg-white/[0.07] hover:text-white transition cursor-pointer"
        >
          <Grid3X3 className="w-3 h-3" /> {backdrop === 'dark' ? 'Dark' : 'Light'}
        </button>
      </div>
    </div>
  );
}
