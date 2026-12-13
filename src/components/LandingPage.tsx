import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Box,
  Sparkles,
  RotateCcw,
  Cpu,
  Layers,
  Download,
  Paintbrush,
  Orbit,
  Sliders,
  Share2,
  Upload,
  Eye,
  LogIn,
} from 'lucide-react';
import { ParticleScene } from './ParticleScene';
import { PARTICLE_SHAPES, type ParticleShapeId } from '../lib/particleShapes';
import type { StudioAsset, TeamUser } from '../types';

interface LandingPageProps {
  onEnterStudio: () => void;
  onOpenAuth: () => void;
  user: TeamUser | null;
  assets: StudioAsset[];
}

const CHAPTERS = [
  { id: 'hero', label: 'Overview', shape: 'android' as ParticleShapeId, scrollAt: 0.0 },
  { id: 'wildlife', label: 'Optics', shape: 'wolf' as ParticleShapeId, scrollAt: 0.31 },
  { id: 'industrial', label: 'Footwear', shape: 'hypercar' as ParticleShapeId, scrollAt: 0.62 },
  { id: 'lab', label: 'Playground', shape: 'chronosphere' as ParticleShapeId, scrollAt: 0.92 },
];

const DENSITY_OPTIONS = [25000, 60000, 120000] as const;

export function LandingPage({ onEnterStudio, onOpenAuth, user, assets }: LandingPageProps) {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollProgressRef = useRef<number>(0);
  const glbInputRef = useRef<HTMLInputElement | null>(null);

  const [activeChapter, setActiveChapter] = useState(0);
  const [manualShape, setManualShape] = useState<ParticleShapeId | null>(null);
  const [customGlb, setCustomGlb] = useState<{ name: string; url: string; isBlob: boolean } | null>(null);
  const [revealSolidPbr, setRevealSolidPbr] = useState<boolean>(true);
  const [particleCount, setParticleCount] = useState<number>(60000);
  const [assemblyTarget, setAssemblyTarget] = useState<number>(1.0);
  const [explodeAmount, setExplodeAmount] = useState<number>(0.0);
  const [reconstructNonce, setReconstructNonce] = useState<number>(0);
  const [interactiveOrbit, setInteractiveOrbit] = useState<boolean>(false);
  const [modelLoading, setModelLoading] = useState<boolean>(false);

  const activeShape: ParticleShapeId = manualShape ?? CHAPTERS[activeChapter].shape;
  const activeMeta = PARTICLE_SHAPES.find((s) => s.id === activeShape) || PARTICLE_SHAPES[0];
  const activeGlbUrl = customGlb?.url ?? activeMeta.glbUrl;

  const handleLoadLocalGlb = (file: File | undefined) => {
    if (!file) return;
    if (customGlb?.isBlob) URL.revokeObjectURL(customGlb.url);
    const blobUrl = URL.createObjectURL(file);
    setCustomGlb({ name: file.name.replace(/\.[^.]+$/, ''), url: blobUrl, isBlob: true });
    setAssemblyTarget(1.0);
    setRevealSolidPbr(true);
  };

  const selectBuiltInShape = (id: ParticleShapeId) => {
    if (customGlb?.isBlob) URL.revokeObjectURL(customGlb.url);
    setCustomGlb(null);
    setManualShape(id);
    setAssemblyTarget(1.0);
  };

  // Smooth Wheel Inertia Scroll Engine
  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;

    let targetScroll = el.scrollTop;
    let currentScroll = el.scrollTop;
    let wheelActive = false;
    let rafId = 0;

    const getMaxScroll = () => Math.max(1, el.scrollHeight - el.clientHeight);

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey) return;
      e.preventDefault();
      const maxScroll = getMaxScroll();
      const delta = e.deltaMode === 1 ? e.deltaY * 34 : e.deltaY;
      targetScroll = Math.max(0, Math.min(maxScroll, targetScroll + delta * 1.05));
      wheelActive = true;
    };

    const onNativeScroll = () => {
      if (!wheelActive) {
        currentScroll = el.scrollTop;
        targetScroll = el.scrollTop;
      }
    };

    const tick = () => {
      rafId = requestAnimationFrame(tick);
      const maxScroll = getMaxScroll();

      if (wheelActive) {
        const diff = targetScroll - currentScroll;
        currentScroll += diff * 0.088;
        if (Math.abs(diff) < 0.35) {
          currentScroll = targetScroll;
          wheelActive = false;
        }
        el.scrollTop = currentScroll;
      } else {
        currentScroll = el.scrollTop;
      }

      const rawProgress = Math.max(0, Math.min(1, currentScroll / maxScroll));
      scrollProgressRef.current += (rawProgress - scrollProgressRef.current) * 0.12;

      const sp = scrollProgressRef.current;
      const nextChapter = sp < 0.22 ? 0 : sp < 0.50 ? 1 : sp < 0.76 ? 2 : 3;

      setActiveChapter((prev) => {
        if (prev !== nextChapter) {
          if (nextChapter < 3) setManualShape(null);
          return nextChapter;
        }
        return prev;
      });
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('scroll', onNativeScroll, { passive: true });
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('scroll', onNativeScroll);
    };
  }, []);

  const scrollToChapter = (chapterIndex: number) => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
    const target = CHAPTERS[chapterIndex].scrollAt * maxScroll;
    if (chapterIndex < 3) setManualShape(null);
    el.scrollTo({ top: target, behavior: 'smooth' });
  };

  const triggerReplay = () => {
    setAssemblyTarget(1.0);
    setReconstructNonce((n) => n + 1);
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#060609] text-zinc-100 select-none">
      {/* GPU 3D Particle Reconstruction Canvas (+ Real .GLB HDRI Solid PBR Reveal) */}
      <ParticleScene
        shapeId={activeShape}
        particleCount={particleCount}
        scrollProgressRef={scrollProgressRef}
        assemblyTarget={assemblyTarget}
        explodeAmount={explodeAmount}
        reconstructNonce={reconstructNonce}
        interactiveOrbit={interactiveOrbit}
        customGlbUrl={activeGlbUrl}
        revealSolidPbr={revealSolidPbr}
        onLoadingChange={setModelLoading}
      />

      <input
        ref={glbInputRef}
        type="file"
        accept=".glb,.gltf"
        className="hidden"
        onChange={(e) => {
          handleLoadLocalGlb(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {/* Soft ambient gradient depth */}
      <div className="pointer-events-none fixed inset-0 z-[1] bg-[radial-gradient(ellipse_at_top_right,rgba(139,92,246,0.12),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(204,255,0,0.05),transparent_50%)]" />

      {/* Clean Balanced Top Navbar: Brand Left · Nav Center · Login + Studio Right */}
      <header className="fixed top-5 inset-x-5 sm:inset-x-10 z-30 flex items-center justify-between gap-4 pointer-events-none">
        {/* Left: Brand */}
        <button
          onClick={() => scrollToChapter(0)}
          className="pointer-events-auto flex items-center gap-2.5 cursor-pointer group"
        >
          <div className="w-8 h-8 rounded-xl bg-[#CCFF00] text-zinc-950 flex items-center justify-center shadow-[0_0_20px_rgba(204,255,0,0.3)] transition group-hover:scale-105">
            <Box className="w-4 h-4 stroke-[2.5]" />
          </div>
          <span className="font-display font-bold tracking-tight text-[15px] text-white">Forge3D</span>
        </button>

        {/* Center: Translucent Nav Pill */}
        <nav className="pointer-events-auto hidden md:flex items-center gap-1 glass-pill rounded-full px-1.5 py-1 absolute left-1/2 -translate-x-1/2">
          {CHAPTERS.map((ch, idx) => (
            <button
              key={ch.id}
              onClick={() => scrollToChapter(idx)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                activeChapter === idx
                  ? 'bg-white/[0.14] text-white'
                  : 'text-zinc-300/80 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              {ch.label}
            </button>
          ))}
        </nav>

        {/* Right: Login / Account + Launch Studio */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={onOpenAuth}
            className={`flex items-center gap-2 rounded-full text-xs font-medium transition cursor-pointer ${
              user
                ? 'pl-1.5 pr-3.5 py-1.5 glass-pill border-violet-400/35 bg-gradient-to-r from-violet-500/20 to-[#CCFF00]/10 hover:from-violet-500/30 text-white shadow-[0_0_22px_rgba(139,92,246,0.3)]'
                : 'px-3.5 py-2 glass-pill hover:bg-white/[0.12] text-zinc-100'
            }`}
          >
            {user ? (
              <>
                <span className="relative w-5 h-5 shrink-0 flex items-center justify-center">
                  <span className="solo-avatar-ring absolute inset-0 rounded-full" />
                  <span className="relative w-[17px] h-[17px] rounded-full bg-[#090a12] overflow-hidden flex items-center justify-center">
                    {user.avatarUrl ? (
                      <img src={user.avatarUrl} alt={user.username} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[9px] font-bold text-[#CCFF00]">
                        {user.username.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                  </span>
                </span>
                <span className="max-w-[100px] truncate">{user.username}</span>
                <span className="rounded-full bg-violet-500/25 border border-violet-400/35 px-1.5 py-0.5 text-[9px] font-mono font-bold text-[#CCFF00]">
                  STATUS
                </span>
              </>
            ) : (
              <>
                <LogIn className="w-3.5 h-3.5 text-zinc-300" />
                <span>Sign in</span>
              </>
            )}
          </button>

          <button
            onClick={onEnterStudio}
            className="group flex items-center gap-1.5 rounded-full bg-[#CCFF00] hover:bg-[#D9FF4D] px-4 py-2 text-xs font-bold text-zinc-950 shadow-[0_0_24px_rgba(204,255,0,0.28)] transition cursor-pointer"
          >
            <span>Get started</span>
            <ArrowUpRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
          </button>
        </div>
      </header>

      {/* Smooth-Scroll Content */}
      <div
        ref={scrollContainerRef}
        className={`relative z-10 h-screen w-screen overflow-y-auto overflow-x-hidden ${
          interactiveOrbit ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
      >
        {/* Chapter 1: Hero */}
        <section className="min-h-screen flex items-center px-6 sm:px-12 lg:px-24 pt-20 pb-14">
          <div className="max-w-xl space-y-7 pointer-events-auto">
            <div className="space-y-4">
              <h1 className="font-display text-5xl sm:text-6xl lg:text-[68px] font-bold tracking-[-0.04em] leading-[1.0] text-white">
                Sculpted
                <span className="block text-transparent bg-clip-text bg-gradient-to-r from-[#CCFF00] via-white to-violet-300">
                  From Light.
                </span>
              </h1>
              <p className="text-sm sm:text-[15px] text-zinc-400 leading-relaxed max-w-md">
                เปลี่ยนอนุภาคแสงขนาดเล็กนับแสนจุด ให้เคลื่อนที่จัดเรียงตัวเป็น{' '}
                <span className="text-zinc-100 font-medium">ตัวละคร สัตว์ ยานพาหนะ และโมเดล 3 มิติจริง</span>{' '}
                อย่างลื่นไหล พร้อมสตูดิโอ AI 3D ครบวงจร ดาวน์โหลด{' '}
                <span className="font-mono text-[#CCFF00]">.GLB / .OBJ / .STL / .FBX</span> ฟรีไม่จำกัด
              </p>
            </div>

            {/* Clean Quick Morph Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {PARTICLE_SHAPES.map((s) => {
                const isSelected = !customGlb && activeShape === s.id;
                return (
                  <button
                    key={s.id}
                    onClick={() => selectBuiltInShape(s.id)}
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                      isSelected
                        ? 'border-[#CCFF00]/60 bg-[#CCFF00]/15 text-[#CCFF00]'
                        : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {s.name}
                  </button>
                );
              })}
              <button
                onClick={() => glbInputRef.current?.click()}
                className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                  customGlb
                    ? 'border-violet-400 bg-violet-500/20 text-white'
                    : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25 hover:text-white'
                }`}
                title="โหลดไฟล์ .GLB จริงเพื่อทำ Particle → Solid PBR Reveal"
              >
                <Upload className="w-3 h-3 text-[#CCFF00]" />
                <span>{customGlb ? customGlb.name : 'Load .GLB'}</span>
              </button>
            </div>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={onEnterStudio}
                className="group flex items-center gap-2 rounded-full bg-[#CCFF00] hover:bg-[#D9FF4D] px-6 py-3 text-xs sm:text-sm font-bold text-zinc-950 transition cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>เปิด Forge3D Studio</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </button>

              <button
                onClick={triggerReplay}
                className="flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] hover:bg-white/[0.09] backdrop-blur-md px-5 py-3 text-xs sm:text-sm font-medium text-zinc-200 transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 text-[#CCFF00]" />
                <span>Replay Assembly</span>
              </button>
            </div>

            {/* Minimal Stats Row */}
            <div className="flex items-center gap-7 pt-3 border-t border-white/[0.08] max-w-md">
              <div>
                <div className="text-[11px] text-zinc-500">Particles</div>
                <div className="font-display text-base font-semibold text-white mt-0.5">
                  {(particleCount / 1000).toFixed(0)}K Points
                </div>
              </div>
              <div className="h-6 w-px bg-white/[0.08]" />
              <div>
                <div className="text-[11px] text-zinc-500">AI Engines</div>
                <div className="font-display text-base font-semibold text-white mt-0.5">3 Models</div>
              </div>
              <div className="h-6 w-px bg-white/[0.08]" />
              <div>
                <div className="text-[11px] text-zinc-500">Workspace</div>
                <div className="font-display text-base font-semibold text-white mt-0.5">{assets.length} Assets</div>
              </div>
            </div>
          </div>
        </section>

        {/* Chapter 2: Organic / Spirit Wolf */}
        <section className="min-h-screen flex items-center justify-end px-6 sm:px-12 lg:px-24 py-24">
          <div
            className={`max-w-md glass-panel rounded-3xl p-7 space-y-5 pointer-events-auto transition-all duration-700 ${
              activeChapter === 1 ? 'opacity-100 translate-y-0' : 'opacity-60 translate-y-5'
            }`}
          >
            <span className="inline-block text-xs font-medium text-[#CCFF00]">Optics &amp; Craft PBR</span>

            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-white leading-[1.08]">
              True Materials,
              <span className="block text-zinc-400">Built in 3D Detail.</span>
            </h2>

            <p className="text-sm text-zinc-400 leading-relaxed">
              เลื่อนลูกกลิ้งเมาส์เพื่อดูอนุภาคแสงแตกกระแสและจัดเรียงตัวใหม่เป็นรูปทรงสิ่งมีชีวิต 3 มิติ
              รองรับการสร้างโมเดลจริงจากภาพเดียวหรือ <strong className="text-zinc-200">4-View Zero123++</strong>{' '}
              พร้อมส่งเข้า Blender ทำ <strong className="text-zinc-200">Humanoid Auto-Rig</strong> ในคลิกเดียว
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3.5 space-y-1">
                <Cpu className="w-4 h-4 text-[#CCFF00]" />
                <div className="text-xs font-semibold text-white">Hunyuan3D + TRELLIS</div>
                <div className="text-[11px] text-zinc-400">ความละเอียดระดับ Production</div>
              </div>
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3.5 space-y-1">
                <Layers className="w-4 h-4 text-violet-300" />
                <div className="text-xs font-semibold text-white">4-View Capture</div>
                <div className="text-[11px] text-zinc-400">Front · Side · Back · 3/4</div>
              </div>
            </div>
          </div>
        </section>

        {/* Chapter 3: Hard-Surface / Hypercar */}
        <section className="min-h-screen flex items-center justify-start px-6 sm:px-12 lg:px-24 py-24">
          <div
            className={`max-w-md glass-panel rounded-3xl p-7 space-y-5 pointer-events-auto transition-all duration-700 ${
              activeChapter === 2 ? 'opacity-100 translate-y-0' : 'opacity-60 translate-y-5'
            }`}
          >
            <span className="inline-block text-xs font-medium text-violet-300">Hard-Surface &amp; Objects</span>

            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-white leading-[1.08]">
              Precision Mesh.
              <span className="block text-zinc-400">Zero Export Paywalls.</span>
            </h2>

            <p className="text-sm text-zinc-400 leading-relaxed">
              ควบคุมจำนวนโพลีกอนได้ตั้งแต่ <strong className="text-zinc-200">5k–250k tris (Quad / Tri)</strong>{' '}
              เปลี่ยนสีและวัสดุใหม่ได้ทันทีด้วย <strong className="text-zinc-200">AI Texture Re-Paint</strong>{' '}
              และดาวน์โหลดทุกสกุลไฟล์ฟรีไม่จำกัด
            </p>

            <div className="grid grid-cols-3 gap-2 pt-1 text-center">
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3">
                <Download className="w-4 h-4 text-[#CCFF00] mx-auto mb-1" />
                <div className="text-[11px] font-semibold text-white">4 Formats</div>
                <div className="text-[10px] text-zinc-500 font-mono">GLB·OBJ·STL·FBX</div>
              </div>
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3">
                <Paintbrush className="w-4 h-4 text-violet-300 mx-auto mb-1" />
                <div className="text-[11px] font-semibold text-white">Re-Paint</div>
                <div className="text-[10px] text-zinc-500">เปลี่ยนสี/ลายทันที</div>
              </div>
              <div className="rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3">
                <Share2 className="w-4 h-4 text-zinc-200 mx-auto mb-1" />
                <div className="text-[11px] font-semibold text-white">3D Share</div>
                <div className="text-[10px] text-zinc-500">ส่งลิงก์หมุนดูฟรี</div>
              </div>
            </div>
          </div>
        </section>

        {/* Chapter 4: Interactive Particle Playground & Launch */}
        <section className="min-h-screen flex flex-col justify-end items-center px-4 sm:px-10 pb-10 pt-24">
          <div className="w-full max-w-4xl space-y-3 pointer-events-auto">
            <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-base font-semibold text-white">Interactive 3D Showcase</h3>
                    {modelLoading && (
                      <span className="text-[11px] font-mono text-[#CCFF00] animate-pulse">Streaming .GLB…</span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    {customGlb
                      ? `Real .GLB Loaded: ${customGlb.name} — UV Texture Particles → HDRI Solid PBR Reveal`
                      : `${activeMeta.name} (.GLB) — ${activeMeta.subtitle}`}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    onClick={() => glbInputRef.current?.click()}
                    className="flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] hover:bg-white/[0.1] px-3.5 py-1.5 text-xs font-medium text-zinc-200 transition cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5 text-[#CCFF00]" />
                    <span>Load .GLB</span>
                  </button>
                  <button
                    onClick={() => setRevealSolidPbr((v) => !v)}
                    className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                      revealSolidPbr
                        ? 'border-[#CCFF00]/60 bg-[#CCFF00]/15 text-[#CCFF00]'
                        : 'border-white/10 bg-white/[0.04] text-zinc-300 hover:text-white'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{revealSolidPbr ? 'Solid PBR: ON' : 'Particles Only'}</span>
                  </button>
                  <button
                    onClick={() => setInteractiveOrbit((v) => !v)}
                    className={`flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition cursor-pointer ${
                      interactiveOrbit
                        ? 'border-violet-400 bg-violet-500/20 text-white'
                        : 'border-white/10 bg-white/[0.04] text-zinc-300 hover:text-white'
                    }`}
                  >
                    <Orbit className="w-3.5 h-3.5" />
                    <span>{interactiveOrbit ? '360° Orbit: ON' : '360° Drag Orbit'}</span>
                  </button>
                  <button
                    onClick={triggerReplay}
                    className="flex items-center gap-1.5 rounded-full bg-[#CCFF00] hover:bg-[#D9FF4D] px-3.5 py-1.5 text-xs font-bold text-zinc-950 transition cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reconstruct</span>
                  </button>
                </div>
              </div>

              {/* 4 Sculpture Selector */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                {PARTICLE_SHAPES.map((shape) => {
                  const selected = !customGlb && activeShape === shape.id;
                  return (
                    <button
                      key={shape.id}
                      onClick={() => selectBuiltInShape(shape.id)}
                      className={`rounded-2xl border px-3.5 py-2.5 text-left transition cursor-pointer ${
                        selected
                          ? 'border-[#CCFF00]/65 bg-[#CCFF00]/10 text-white'
                          : 'border-white/[0.07] bg-white/[0.02] text-zinc-300 hover:border-white/20 hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-xs font-semibold">{shape.name}</span>
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{
                            background: `linear-gradient(135deg, ${shape.palette[0]}, ${shape.palette[2]})`,
                          }}
                        />
                      </div>
                      <div className="text-[11px] text-zinc-400 mt-0.5 truncate">{shape.thaiCategory}</div>
                    </button>
                  );
                })}
              </div>

              {/* Workspace Real .GLB Quick Pills (if user has models in Studio) */}
              {assets.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[11px] text-zinc-500 mr-1">Workspace .GLB:</span>
                  {assets.slice(0, 5).map((a) => {
                    const active = customGlb?.url === a.modelUrl;
                    return (
                      <button
                        key={a.id}
                        onClick={() => {
                          if (customGlb?.isBlob) URL.revokeObjectURL(customGlb.url);
                          setCustomGlb({ name: a.name, url: a.modelUrl, isBlob: false });
                          setAssemblyTarget(1.0);
                          setRevealSolidPbr(true);
                        }}
                        className={`rounded-full border px-3 py-1 text-[11px] font-medium transition cursor-pointer ${
                          active
                            ? 'border-[#CCFF00]/60 bg-[#CCFF00]/15 text-[#CCFF00]'
                            : 'border-white/10 bg-white/[0.03] text-zinc-300 hover:border-white/25 hover:text-white'
                        }`}
                      >
                        {a.name}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Assembly Slider, Explode Disassembly Slider & Density */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1 items-center">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-300 flex items-center gap-1.5">
                      <Sliders className="w-3.5 h-3.5 text-[#CCFF00]" />
                      <span>Particle Reconstruction</span>
                    </span>
                    <span className="font-mono text-xs text-[#CCFF00]">{Math.round(assemblyTarget * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={assemblyTarget}
                    onChange={(e) => setAssemblyTarget(Number(e.target.value))}
                    className="w-full studio-slider"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-zinc-300 flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-violet-300" />
                      <span>Explode Parts</span>
                    </span>
                    <span className="font-mono text-xs text-violet-300">{Math.round(explodeAmount * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={explodeAmount}
                    onChange={(e) => setExplodeAmount(Number(e.target.value))}
                    className="w-full studio-slider"
                  />
                </div>

                <div className="flex items-center justify-between md:justify-end gap-2.5">
                  <span className="text-xs text-zinc-400">Density</span>
                  <div className="inline-flex rounded-full bg-black/45 p-1 border border-white/10">
                    {DENSITY_OPTIONS.map((cnt) => (
                      <button
                        key={cnt}
                        onClick={() => setParticleCount(cnt)}
                        className={`rounded-full px-3 py-1 text-xs font-mono font-semibold transition cursor-pointer ${
                          particleCount === cnt
                            ? 'bg-[#CCFF00] text-zinc-950'
                            : 'text-zinc-400 hover:text-white'
                        }`}
                      >
                        {(cnt / 1000).toFixed(0)}K
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Clean Launch Banner to 3D Studio */}
            <div className="glass-pill rounded-2xl px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div>
                <div className="font-display text-sm font-semibold text-white">
                  พร้อมสร้างโมเดล 3 มิติและทดลอง Particle Reconstruction บนไฟล์ .GLB จริง?
                </div>
                <div className="text-xs text-zinc-400 mt-0.5">
                  เข้าสู่หน้า Studio เพื่อ Generate, Import .GLB, AI Re-Paint และส่งเข้า Blender ใน 1 คลิก
                </div>
              </div>
              <button
                onClick={onEnterStudio}
                className="shrink-0 group flex items-center gap-2 rounded-full bg-[#CCFF00] hover:bg-[#D9FF4D] px-5 py-2.5 text-xs font-bold text-zinc-950 transition cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>เข้าสู่หน้า 3D Studio</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
