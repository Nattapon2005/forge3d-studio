import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Cpu } from 'lucide-react';
import type { GenerationJob } from '../types';

interface GeneratingOverlayProps {
  job: GenerationJob;
  gpuName?: string;
}

const STUDIO_TIPS = [
  'ใช้โหมด AI Texture Re-Paint เพื่อเปลี่ยนสีและวัสดุ PBR บนโมเดลเดิมได้ในคลิกเดียว',
  'กดปุ่ม Particles ด้านล่างเพื่อดูการประกอบร่างโมเดลจากอนุภาคแสงนับหมื่นจุด',
  'ดาวน์โหลดไฟล์ .GLB / .OBJ / .STL / .FBX ได้ฟรีไม่จำกัด ไม่หักเครดิตเพิ่ม',
  'ส่งโมเดลเข้า Blender พร้อม Auto-Rig กระดูกได้ทันทีจากแถบ Export & Bridge',
  'ลองเปลี่ยนแสง Studio Lighting & HDRI 5 สไตล์เพื่อดูเงาสะท้อน PBR แบบเรียลไทม์',
];

interface Particle3D {
  x: number;
  y: number;
  z: number;
  phase: number;
  size: number;
  color: string;
}

/** Generate ~2,600 3D points forming the iconic Forge3D Isometric Cube + Inner Core emblem */
function createForgeLogoParticles(): Particle3D[] {
  const pts: Particle3D[] = [];
  const palette = ['#ffffff', '#e4e4e7', '#ccff00', '#a78bfa', '#d9ff4d'];

  // 12 edges of an isometric cube (thick volumetric ribbon edges like Tripo's emblem!)
  const corners: [number, number, number][] = [
    [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
    [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
  ];
  const edges: [number, number][] = [
    [0, 1], [1, 2], [2, 3], [3, 0],
    [4, 5], [5, 6], [6, 7], [7, 4],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];

  // Thick glowing cube frame beams
  for (const [aIdx, bIdx] of edges) {
    const a = corners[aIdx];
    const b = corners[bIdx];
    for (let i = 0; i < 145; i++) {
      const t = Math.random();
      const spread = 0.14;
      const x = a[0] + (b[0] - a[0]) * t + (Math.random() - 0.5) * spread;
      const y = a[1] + (b[1] - a[1]) * t + (Math.random() - 0.5) * spread;
      const z = a[2] + (b[2] - a[2]) * t + (Math.random() - 0.5) * spread;
      const r = Math.random();
      pts.push({
        x,
        y,
        z,
        phase: Math.random() * Math.PI * 2,
        size: 0.9 + Math.random() * 1.4,
        color: r < 0.58 ? palette[0] : r < 0.80 ? palette[2] : palette[3],
      });
    }
  }

  // Inner suspended crystal diamond core (Forge3D neural core!)
  for (let i = 0; i < 620; i++) {
    const u = Math.random() * Math.PI * 2;
    const v = Math.acos(2 * Math.random() - 1);
    const rad = 0.42 + (Math.random() - 0.5) * 0.14;
    // Octahedral diamond shaping
    const sx = Math.sin(v) * Math.cos(u);
    const sy = Math.cos(v);
    const sz = Math.sin(v) * Math.sin(u);
    const norm = Math.abs(sx) + Math.abs(sy) + Math.abs(sz) || 1;
    pts.push({
      x: (sx / norm) * rad * 1.35,
      y: (sy / norm) * rad * 1.35,
      z: (sz / norm) * rad * 1.35,
      phase: Math.random() * Math.PI * 2,
      size: 1.0 + Math.random() * 1.5,
      color: Math.random() < 0.65 ? '#ccff00' : '#a78bfa',
    });
  }

  // Ambient orbiting energy dust ring
  for (let i = 0; i < 280; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = 1.55 + (Math.random() - 0.5) * 0.45;
    pts.push({
      x: Math.cos(ang) * rad,
      y: (Math.random() - 0.5) * 0.25,
      z: Math.sin(ang) * rad,
      phase: Math.random() * Math.PI * 2,
      size: 0.7 + Math.random() * 1.1,
      color: Math.random() < 0.5 ? '#a78bfa' : '#ffffff',
    });
  }

  return pts;
}

export function GeneratingOverlay({ job, gpuName }: GeneratingOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [tipIdx, setTipIdx] = useState(0);

  useEffect(() => {
    const start = Date.now();
    setElapsedSec(0);
    const t = window.setInterval(() => {
      setElapsedSec(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => window.clearInterval(t);
  }, [job.id]);

  useEffect(() => {
    const t = window.setInterval(() => {
      setTipIdx((i) => (i + 1) % STUDIO_TIPS.length);
    }, 4500);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const particles = createForgeLogoParticles();
    let rafId = 0;
    const startTs = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const draw = (now: number) => {
      rafId = requestAnimationFrame(draw);
      const t = (now - startTs) * 0.001;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.47;
      const scale = Math.min(w, h) * 0.20;

      // Isometric tilt + silky continuous 3D spin
      const rotY = t * 0.55;
      const rotX = 0.52 + Math.sin(t * 0.65) * 0.14;
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        // Subtle living harmonic energy pulse
        const pulse = 1.0 + Math.sin(t * 2.4 + p.phase) * 0.032;
        const px = p.x * pulse;
        const py = p.y * pulse;
        const pz = p.z * pulse;

        // Rotate Y then X
        const x1 = px * cosY - pz * sinY;
        const z1 = px * sinY + pz * cosY;
        const y2 = py * cosX - z1 * sinX;
        const z2 = py * sinX + z1 * cosX;

        const fov = 4.6;
        const persp = fov / (fov + z2 + 1.8);
        const sx = cx + x1 * scale * persp;
        const sy = cy + y2 * scale * persp;

        const depthAlpha = Math.max(0.16, Math.min(0.95, (persp - 0.45) * 1.55));
        const twinkle = 0.72 + 0.28 * Math.sin(t * 3.8 + p.phase);

        ctx.globalAlpha = depthAlpha * twinkle;
        ctx.fillStyle = p.color;
        const rad = p.size * persp;
        ctx.beginPath();
        ctx.arc(sx, sy, rad, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, filter: 'blur(10px)' }}
      transition={{ duration: 0.35 }}
      className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center bg-[radial-gradient(circle_at_center,rgba(14,13,24,0.86)_0%,rgba(6,6,9,0.94)_72%)] backdrop-blur-[6px]"
    >
      {/* 3D Particle Forge3D Cube Emblem Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Center Status & Progress HUD (Tripo-inspired, Forge3D Acid Lime + Violet theme) */}
      <motion.div
        initial={{ opacity: 0, y: 12, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="relative z-10 mt-28 flex flex-col items-center text-center max-w-md px-6 space-y-3"
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.12] bg-black/55 backdrop-blur-xl px-3.5 py-1 text-[11px] font-medium text-zinc-200">
          <Sparkles className="w-3.5 h-3.5 text-[#CCFF00] animate-pulse" />
          <span className="font-display font-semibold tracking-tight text-white">Generating 3D Model…</span>
          <span className="font-mono text-[#CCFF00]">{job.progress}%</span>
          <span className="text-zinc-500">·</span>
          <span className="font-mono text-zinc-400">{elapsedSec}s</span>
        </div>

        {/* Sleek Glowing Progress Bar */}
        <div className="w-64 h-1.5 rounded-full bg-white/[0.1] overflow-hidden border border-white/[0.08] shadow-[0_0_24px_rgba(0,0,0,0.6)]">
          <motion.div
            className="h-full rounded-full bg-gradient-to-r from-violet-400 via-[#CCFF00] to-white shadow-[0_0_16px_rgba(204,255,0,0.7)]"
            initial={{ width: '6%' }}
            animate={{ width: `${Math.max(8, job.progress)}%` }}
            transition={{ type: 'spring', stiffness: 120, damping: 22 }}
          />
        </div>

        {/* Live Backend Stage + GPU Badge */}
        <div className="flex items-center gap-2 text-[11px] text-zinc-300">
          <span>{job.stage || 'Synthesizing 3D geometry & PBR materials…'}</span>
          {gpuName && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#CCFF00]/15 border border-[#CCFF00]/30 px-2 py-0.5 text-[10px] font-mono text-[#CCFF00]">
              <Cpu className="w-2.5 h-2.5" />
              {gpuName.replace(/^NVIDIA\s+/i, '')}
            </span>
          )}
        </div>

        {/* Rotating Pro Tip */}
        <p className="text-[11px] text-zinc-400/90 leading-relaxed max-w-sm pt-1">
          {STUDIO_TIPS[tipIdx]}
        </p>
      </motion.div>
    </motion.div>
  );
}
