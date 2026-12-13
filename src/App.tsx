import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import {
  Box,
  Download,
  ImagePlus,
  Layers,
  RotateCw,
  Send,
  Settings,
  Sliders,
  Sparkles,
  Trash2,
  Upload,
  CheckCircle2,
  AlertCircle,
  Grid3X3,
  Cpu,
  RotateCcw,
  Users,
  Share2,
  Play,
  Wand2,
  Coins,
  Paintbrush,
  ChevronLeft,
  ChevronRight,
  PanelRight,
  Search,
  Maximize2,
  Minimize2,
  X,
  FileCode2,
  ChevronDown,
  Eye,
  Home,
  Dices,
  Type,
  LogIn,
  Sun,
  Camera,
  Star,
  LayoutGrid,
  List,
} from 'lucide-react';
import { Viewport3D, type Viewport3DHandle } from './components/Viewport3D';
import { LandingPage } from './components/LandingPage';
import { SettingsModal } from './components/SettingsModal';
import { TeamModal, computeHunterProfile } from './components/TeamModal';
import { ShareView } from './components/ShareView';
import { BillingModal } from './components/BillingModal';
import { ColabControlPopover, type LiveGpuStatus } from './components/ColabControlPopover';
import { GeneratingOverlay } from './components/GeneratingOverlay';
import type {
  BackdropTheme,
  CameraPreset,
  EngineInfo,
  GenerationJob,
  LightingPreset,
  MeshStats,
  MotionMode,
  PbrTweaks,
  ShadingMode,
  StudioAsset,
  StudioConfig,
  TeamUser,
  WorkspaceInfo,
} from './types';

type StudioTool = 'create' | 'texture' | 'lighting' | 'export';

const LIGHTING_OPTIONS: { id: LightingPreset; label: string; sub: string; swatch: string }[] = [
  { id: 'acid_cyber', label: 'Acid Cyber', sub: 'Violet rim + Acid fill', swatch: 'linear-gradient(135deg,#a78bfa,#ccff00)' },
  { id: 'studio_softbox', label: 'Studio Softbox', sub: 'Neutral balanced key', swatch: 'linear-gradient(135deg,#ffffff,#94a3b8)' },
  { id: 'sunset_gold', label: 'Sunset Gold', sub: 'Warm amber + twilight', swatch: 'linear-gradient(135deg,#fbbf24,#818cf8)' },
  { id: 'neon_tokyo', label: 'Neon Tokyo', sub: 'Cyan + magenta rim', swatch: 'linear-gradient(135deg,#38bdf8,#f472b6)' },
  { id: 'daylight', label: 'Pure Daylight', sub: 'Crisp outdoor studio', swatch: 'linear-gradient(135deg,#fffbeb,#7dd3fc)' },
];

const VIEW_SLOTS = ['Front', 'Side', 'Back', '3/4 View'] as const;

const ART_STYLES = [
  { id: 'realistic', label: 'Realistic PBR' },
  { id: 'stylized', label: 'Stylized' },
  { id: 'scifi', label: 'Sci-Fi Cyber' },
  { id: 'lowpoly', label: 'Low-Poly' },
  { id: 'anime', label: 'Anime' },
  { id: 'voxel', label: 'Voxel' },
  { id: 'sculpture', label: 'Sculpture' },
  { id: 'dark_fantasy', label: 'Dark Fantasy' },
] as const;

const SAMPLE_PROMPTS = [
  {
    name: 'Cyber_Samurai_Mecha',
    style: 'scifi',
    pose: 'a_pose' as const,
    prompt: 'Futuristic cyberpunk samurai android warrior, matte carbon armor plates with brushed titanium joints and glowing lime visor',
  },
  {
    name: 'Spirit_Wolf_3D',
    style: 'stylized',
    pose: 'none' as const,
    prompt: 'Majestic arctic spirit wolf in heroic stride, sculpted fur mane, luminous rune markings, clean game character silhouette',
  },
  {
    name: 'Valkyrie_GT_Hypercar',
    style: 'realistic',
    pose: 'none' as const,
    prompt: 'Aerodynamic futuristic electric hypercar, low-slung carbon fiber body, sculpted wheel arches, tinted glass canopy and rear wing',
  },
  {
    name: 'Ancient_Treasure_Chest',
    style: 'dark_fantasy',
    pose: 'none' as const,
    prompt: 'Ornate medieval wooden treasure chest reinforced with forged iron bands, engraved lock and gold corner brackets',
  },
  {
    name: 'Plasma_Katana_Blade',
    style: 'scifi',
    pose: 'none' as const,
    prompt: 'High-tech sci-fi plasma katana sword with carbon-wrapped hilt, geometric crossguard and glowing energy edge',
  },
];

const DEFAULT_PBR: PbrTweaks = {
  roughnessOffset: 0,
  metallicOffset: 0,
  emissiveBoost: 1,
  exposure: 1.05,
};

const PRESET_SWATCHES: Record<string, string> = {
  jarvis_pearl: 'linear-gradient(135deg, #f4f6fb 0%, #cbd5e1 55%, #38bdf8 100%)',
  ironman_gold_red: 'linear-gradient(135deg, #b91c1c 0%, #7f1d1d 55%, #f59e0b 100%)',
  cyberpunk_neon: 'linear-gradient(135deg, #181825 0%, #c026d3 55%, #22d3ee 100%)',
  obsidian_carbon: 'linear-gradient(135deg, #18181b 0%, #27272a 60%, #3b82f6 100%)',
  brushed_titanium: 'linear-gradient(135deg, #e4e4e7 0%, #71717a 60%, #a1a1aa 100%)',
};

function formatBytes(bytes: number) {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function ToggleSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="flex items-center justify-between w-full py-1 text-left group cursor-pointer"
    >
      <span className="text-[12px] text-zinc-300 group-hover:text-white transition">{label}</span>
      <span
        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors ${
          checked ? 'bg-[#CCFF00] border-[#CCFF00]' : 'bg-white/[0.06] border-white/[0.12]'
        }`}
      >
        <span
          className={`inline-block h-3.5 w-3.5 rounded-full transition-transform ${
            checked ? 'translate-x-4 bg-zinc-950' : 'translate-x-0.5 bg-zinc-400'
          }`}
        />
      </span>
    </button>
  );
}

export default function App() {
  // Public Read-Only 3D Share View when visiting /share/:shareId
  const shareMatch = window.location.pathname.match(/^\/share\/([a-zA-Z0-9_-]+)/);
  if (shareMatch) {
    return <ShareView shareId={shareMatch[1]} />;
  }

  const viewportRef = useRef<Viewport3DHandle | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const slotInputRefs = useRef<(HTMLInputElement | null)[]>([null, null, null, null]);
  const glbImportRef = useRef<HTMLInputElement | null>(null);

  // Front Showcase ("หน้าแรก") <-> Full 3D Studio ("หน้าหลัง")
  const [pageView, setPageView] = useState<'landing' | 'studio'>(() =>
    window.location.hash === '#studio' || window.location.search.includes('studio') ? 'studio' : 'landing',
  );

  const navigateView = (next: 'landing' | 'studio') => {
    setPageView(next);
    if (next === 'studio') {
      window.history.replaceState(null, '', '#studio');
    } else {
      window.history.replaceState(null, '', window.location.pathname);
    }
  };

  // Floating Workspace UI state
  const [activeTool, setActiveTool] = useState<StudioTool>('create');
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(true);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(true);
  const [assetSearch, setAssetSearch] = useState('');
  const [assetFilter, setAssetFilter] = useState<'all' | 'starred' | 'text' | 'image'>('all');
  const [assetViewMode, setAssetViewMode] = useState<'list' | 'grid'>('list');
  const [starredIds, setStarredIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('forge3d_starred') || '[]');
    } catch {
      return [];
    }
  });
  const [showAdvancedMesh, setShowAdvancedMesh] = useState(true);
  const [colabPopoverOpen, setColabPopoverOpen] = useState(false);
  const [gpuStatus, setGpuStatus] = useState<LiveGpuStatus>({
    checked: false,
    online: false,
    message: 'Local Demo Mode',
  });

  // Generation parameters (Text-to-3D + Image-to-3D + Multi-View 4-Slot)
  const [engines, setEngines] = useState<EngineInfo[]>([]);
  const [selectedEngine, setSelectedEngine] = useState('hunyuan3d-2.1');
  const [inputMode, setInputMode] = useState<'text' | 'single' | 'multiview'>('text');
  const [promptText, setPromptText] = useState('');
  const [negativePrompt, setNegativePrompt] = useState('');
  const [showNegativePrompt, setShowNegativePrompt] = useState(false);
  const [artStyle, setArtStyle] = useState<string>('scifi');
  const [charPose, setCharPose] = useState<'none' | 'a_pose' | 't_pose'>('none');
  const [variations, setVariations] = useState<1 | 2 | 4>(1);
  const [seedInput, setSeedInput] = useState<string>('');
  const [textureRes, setTextureRes] = useState<'1k' | '2k' | '4k'>('2k');
  const [delightPbr, setDelightPbr] = useState<boolean>(true);
  const [enhancingPrompt, setEnhancingPrompt] = useState<boolean>(false);
  const [sampleIdx, setSampleIdx] = useState<number>(0);

  const [quality, setQuality] = useState<'draft' | 'hd_pbr'>('hd_pbr');
  const [polycount, setPolycount] = useState(35000);
  const [topology, setTopology] = useState<'quad' | 'triangle'>('quad');
  const [removeBg, setRemoveBg] = useState(true);
  const [symmetry, setSymmetry] = useState(true);
  const [assetName, setAssetName] = useState('');

  const [slotFiles, setSlotFiles] = useState<(File | null)[]>([null, null, null, null]);
  const [slotPreviews, setSlotPreviews] = useState<(string | null)[]>([null, null, null, null]);
  const [synthBusy, setSynthBusy] = useState(false);

  // Team & Workspace state (supports Google OAuth redirect token!)
  const [token, setToken] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthTok = params.get('auth_token');
    if (oauthTok) {
      localStorage.setItem('forge3d_token', oauthTok);
      return oauthTok;
    }
    return localStorage.getItem('forge3d_token') || '';
  });
  const [user, setUser] = useState<TeamUser | null>(null);
  const [workspaces, setWorkspaces] = useState<WorkspaceInfo[]>([]);
  const [activeWorkspaceId, setActiveWorkspaceId] = useState('ws_default');
  const [teamModalOpen, setTeamModalOpen] = useState(false);

  // Credits & AI Texture Re-Painting
  const [creditBalance, setCreditBalance] = useState(100);
  const [billingOpen, setBillingOpen] = useState(false);
  const [repaintPresets, setRepaintPresets] = useState<{ id: string; label: string }[]>([]);
  const [repaintPreset, setRepaintPreset] = useState('ironman_gold_red');
  const [repaintPrompt, setRepaintPrompt] = useState('');
  const [repaintBusy, setRepaintBusy] = useState(false);

  const [assets, setAssets] = useState<StudioAsset[]>([]);
  const [activeAsset, setActiveAsset] = useState<StudioAsset | null>(null);
  const [activeJob, setActiveJob] = useState<GenerationJob | null>(null);

  const [config, setConfig] = useState<StudioConfig>({
    workerMode: 'demo',
    workerUrl: '',
    workerApiKey: '',
    blenderHost: '127.0.0.1',
    blenderPort: 9876,
  });
  const [settingsOpen, setSettingsOpen] = useState(false);

  const [blenderStudio, setBlenderStudio] = useState(true);
  const [blenderPbr, setBlenderPbr] = useState(true);
  const [blenderAutoRig, setBlenderAutoRig] = useState(false);

  // Viewport, Lighting & Motion controls
  const [shading, setShading] = useState<ShadingMode>('pbr');
  const [backdrop, setBackdrop] = useState<BackdropTheme>('dark');
  const [lightingPreset, setLightingPreset] = useState<LightingPreset>('acid_cyber');
  const [lightRotation, setLightRotation] = useState<number>(0);
  const [envIntensity, setEnvIntensity] = useState<number>(0.95);
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const [motionMode, setMotionMode] = useState<MotionMode>('off');
  const [animClips, setAnimClips] = useState<string[]>([]);
  const [activeClipIndex, setActiveClipIndex] = useState(0);
  const [pbr, setPbr] = useState<PbrTweaks>(DEFAULT_PBR);
  const [meshStats, setMeshStats] = useState<MeshStats>({
    vertices: 0,
    triangles: 0,
    materials: 0,
    sizeText: '—',
  });
  const [modelLoading, setModelLoading] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [sendingBlender, setSendingBlender] = useState(false);
  const [exportingFbx, setExportingFbx] = useState(false);

  const toastTimerRef = useRef<number | null>(null);
  const notify = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4800);
  };

  const makeAuthHeader = (tok = token): Record<string, string> => (tok ? { Authorization: `Bearer ${tok}` } : {});

  const refreshWallet = async (tok = token) => {
    try {
      const r = await fetch('/api/billing/wallet', { headers: makeAuthHeader(tok) });
      const data = await r.json();
      if (data.ok && typeof data.balance === 'number') setCreditBalance(data.balance);
    } catch {}
  };

  const loadWorkspaceAssets = async (wsId: string) => {
    const r = await fetch(`/api/assets?workspaceId=${encodeURIComponent(wsId)}`);
    const data = await r.json();
    if (data.assets) {
      setAssets(data.assets);
      setActiveAsset(data.assets[0] ?? null);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const oauthTok = params.get('auth_token');
    const oauthErr = params.get('auth_error');
    if (oauthTok || oauthErr) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash || '#studio'}`);
      if (oauthErr) {
        notify('err', oauthErr);
      } else if (oauthTok) {
        notify('ok', 'เข้าสู่ระบบด้วยบัญชี Google สำเร็จแล้ว!');
      }
    }

    const headers = makeAuthHeader(oauthTok || token);
    Promise.all([
      fetch('/api/engines').then((r) => r.json()),
      fetch('/api/config').then((r) => r.json()),
      fetch('/api/auth/me', { headers }).then((r) => r.json()),
      fetch(`/api/assets?workspaceId=${encodeURIComponent(activeWorkspaceId)}`).then((r) => r.json()),
      fetch('/api/billing/wallet', { headers }).then((r) => r.json()),
      fetch('/api/repaint/presets').then((r) => r.json()),
    ])
      .then(([engData, cfgData, meData, assetData, walletData, presetData]) => {
        if (engData.engines) setEngines(engData.engines);
        if (cfgData.workerMode) {
          setConfig(cfgData);
          if (cfgData.workerMode !== 'demo' && cfgData.workerUrl) {
            fetch('/api/worker/ping', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ workerUrl: cfgData.workerUrl }),
            })
              .then((r) => r.json())
              .then((ping) => {
                setGpuStatus({
                  checked: true,
                  online: Boolean(ping?.worker?.ok),
                  gpuName: ping?.worker?.details?.gpuName,
                  idleMinutes: ping?.worker?.details?.idleMinutes,
                  idleTimeoutMinutes: ping?.worker?.details?.idleTimeoutMinutes,
                  message: ping?.worker?.message || 'Checked',
                });
              })
              .catch(() => {});
          }
        }
        if (meData.ok) {
          setUser(meData.user);
          setWorkspaces(meData.workspaces || []);
        }
        if (assetData.assets) {
          setAssets(assetData.assets);
          if (assetData.assets.length > 0) setActiveAsset(assetData.assets[0]);
        }
        if (walletData.ok && typeof walletData.balance === 'number') setCreditBalance(walletData.balance);
        if (presetData.presets) setRepaintPresets(presetData.presets);
      })
      .catch(() => {
        notify('err', 'Backend API (port 8787) ไม่ตอบสนอง กรุณารัน npm run dev');
      });
  }, []);

  const toggleStarAsset = (id: string) => {
    setStarredIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      localStorage.setItem('forge3d_starred', JSON.stringify(next));
      return next;
    });
  };

  const handleCapturePng = () => {
    const dataUrl = viewportRef.current?.capturePngDataUrl();
    if (!dataUrl) {
      notify('err', 'ไม่สามารถจับภาพ Viewport ได้');
      return;
    }
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `${(activeAsset?.name || 'forge3d_render').replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;
    a.click();
    notify('ok', 'บันทึกภาพเรนเดอร์ .PNG เรียบร้อยแล้ว!');
  };

  const filteredAssets = useMemo(() => {
    const q = assetSearch.trim().toLowerCase();
    return assets.filter((a) => {
      if (assetFilter === 'starred' && !starredIds.includes(a.id)) return false;
      if (assetFilter === 'text' && !a.prompt && !a.engine.toLowerCase().includes('text')) return false;
      if (assetFilter === 'image' && (Boolean(a.prompt) || a.engine.toLowerCase().includes('text'))) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) ||
        a.engine.toLowerCase().includes(q) ||
        (a.prompt || '').toLowerCase().includes(q) ||
        (a.createdBy || '').toLowerCase().includes(q)
      );
    });
  }, [assets, assetSearch, assetFilter, starredIds]);

  const setSlotFile = (index: number, file: File | null) => {
    setSlotFiles((prev) => {
      const next = [...prev];
      next[index] = file;
      return next;
    });
    setSlotPreviews((prev) => {
      const next = [...prev];
      if (next[index]?.startsWith('blob:')) URL.revokeObjectURL(next[index]!);
      next[index] = file ? URL.createObjectURL(file) : null;
      return next;
    });
    if (index === 0 && file && !assetName) {
      setAssetName(file.name.replace(/\.[^.]+$/, ''));
    }
  };

  const handleBulkImages = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files)
      .slice(0, inputMode === 'multiview' ? 4 : 1)
      .forEach((f, idx) => setSlotFile(idx, f));
  };

  const handleAutoSynthesizeMultiView = async () => {
    if (!slotFiles[0]) {
      notify('err', 'กรุณาอัปโหลดภาพ Front (ช่องแรก) ก่อนกด Auto-Synthesize 4 มุม');
      return;
    }
    setSynthBusy(true);
    try {
      const form = new FormData();
      form.append('image', slotFiles[0]);
      const resp = await fetch('/api/multiview/synthesize', { method: 'POST', body: form });
      const data = await resp.json();
      if (data.ok && Array.isArray(data.views)) {
        const viewNames = ['front', 'side', 'back', 'three_quarter'];
        const convertedFiles: (File | null)[] = [slotFiles[0], null, null, null];
        await Promise.all(
          [1, 2, 3].map(async (idx) => {
            const url = data.views[idx];
            if (!url) return;
            try {
              const vr = await fetch(url);
              const blob = await vr.blob();
              convertedFiles[idx] = new File([blob], `mv_${viewNames[idx]}.png`, {
                type: blob.type || 'image/png',
              });
            } catch {}
          }),
        );
        setSlotFiles(convertedFiles);
        setSlotPreviews((prev) => [prev[0] || data.views[0], data.views[1], data.views[2], data.views[3]]);
        notify('ok', data.message || 'สร้างภาพ 4 มุม (Front / Side / Back / 3/4) เรียบร้อย!');
      } else {
        notify('err', data.error || 'Multi-View synthesis failed');
      }
    } finally {
      setSynthBusy(false);
    }
  };

  const handleEnhancePrompt = async () => {
    if (!promptText.trim()) {
      notify('err', 'กรุณาพิมพ์ไอเดียสั้นๆ ในช่อง Prompt ก่อนกด Enhance');
      return;
    }
    setEnhancingPrompt(true);
    try {
      const resp = await fetch('/api/prompt/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: promptText, artStyle, pose: charPose, delight: delightPbr }),
      });
      const data = await resp.json();
      if (data.ok && data.enhanced) {
        setPromptText(data.enhanced);
        if (!negativePrompt && data.suggestedNegative) {
          setNegativePrompt(data.suggestedNegative);
        }
        notify('ok', 'ปรับแต่ง Prompt ให้ละเอียดระดับ Production 3D แล้ว!');
      } else {
        notify('err', data.error || 'Prompt enhance failed');
      }
    } finally {
      setEnhancingPrompt(false);
    }
  };

  const handleSurprisePrompt = () => {
    const sample = SAMPLE_PROMPTS[sampleIdx % SAMPLE_PROMPTS.length];
    setSampleIdx((i) => i + 1);
    setPromptText(sample.prompt);
    setArtStyle(sample.style);
    setCharPose(sample.pose);
    setAssetName(sample.name);
  };

  const pollBatchJobs = (jobList: GenerationJob[]) => {
    if (jobList.length === 0) return;
    setActiveJob(jobList[0]);
    const pendingIds = new Set(jobList.map((j) => j.id));
    let activatedFirst = false;
    let succeededCount = 0;
    let lastError = '';

    const pollId = window.setInterval(async () => {
      try {
        for (const jid of Array.from(pendingIds)) {
          const jr = await fetch(`/api/jobs/${jid}`);
          const jd = await jr.json();
          if (!jd.job) continue;
          if (jid === jobList[0].id || pendingIds.size === 1) {
            setActiveJob(jd.job);
          }
          if (jd.job.status === 'completed' && jd.job.asset) {
            pendingIds.delete(jid);
            succeededCount += 1;
            setAssets((prev) => [jd.job.asset, ...prev.filter((a) => a.id !== jd.job.asset.id)]);
            if (!activatedFirst) {
              activatedFirst = true;
              setActiveAsset(jd.job.asset);
              setRightDrawerOpen(true);
            }
          } else if (jd.job.status === 'failed') {
            pendingIds.delete(jid);
            lastError = jd.job.error || 'Generation failed';
          }
        }
        if (pendingIds.size === 0) {
          window.clearInterval(pollId);
          refreshWallet();
          if (succeededCount > 0) {
            notify(
              'ok',
              jobList.length > 1
                ? `สร้างโมเดลสำเร็จ ${succeededCount}/${jobList.length} เวอร์ชัน! กดดูใน Assets ด้านขวาได้เลย`
                : `สร้างโมเดลสำเร็จ! พร้อมทำ Particle Reconstruct, AI Re-Paint และส่งออกฟรี`,
            );
          } else {
            notify('err', lastError || 'สร้างโมเดลไม่สำเร็จ กรุณาลองโหมด Draft Fast หรือเช็ค Log ใน Colab');
          }
        }
      } catch {
        window.clearInterval(pollId);
      }
    }, 500);
  };

  const handleGenerate = async () => {
    if (inputMode === 'text') {
      if (!promptText.trim()) {
        notify('err', 'กรุณาพิมพ์ Prompt อธิบายโมเดล 3 มิติก่อนกด Generate');
        return;
      }
      try {
        const resp = await fetch('/api/generate/text', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...makeAuthHeader() },
          body: JSON.stringify({
            prompt: promptText,
            negativePrompt,
            artStyle,
            pose: charPose,
            variations,
            seed: seedInput.trim() ? Number(seedInput) : undefined,
            textureRes,
            delight: delightPbr,
            engine: selectedEngine,
            quality,
            polycount,
            topology,
            symmetry,
            workspaceId: activeWorkspaceId,
            name: assetName,
          }),
        });
        const data = await resp.json();
        if (!resp.ok || !data.jobs) {
          notify('err', data.error || 'Failed to start Text-to-3D generation');
          return;
        }
        if (data.charged) setCreditBalance((b) => Math.max(0, b - data.charged));
        pollBatchJobs(data.jobs);
      } catch (e) {
        notify('err', String(e));
      }
      return;
    }

    const activeViews =
      inputMode === 'multiview' ? slotFiles.filter((f): f is File => Boolean(f)) : slotFiles[0] ? [slotFiles[0]] : [];
    if (activeViews.length === 0) {
      notify('err', 'กรุณาอัปโหลดรูปภาพต้นแบบอย่างน้อย 1 รูปก่อนกด Generate');
      return;
    }

    const form = new FormData();
    form.append('image', activeViews[0]);
    activeViews.forEach((f) => form.append('views', f));
    form.append('engine', selectedEngine);
    form.append('quality', quality);
    form.append('polycount', String(polycount));
    form.append('topology', topology);
    form.append('removeBg', String(removeBg));
    form.append('symmetry', String(symmetry));
    form.append('workspaceId', activeWorkspaceId);
    form.append('name', assetName || 'Forge3D_Character');

    try {
      const resp = await fetch('/api/generate', { method: 'POST', headers: makeAuthHeader(), body: form });
      const data = await resp.json();
      if (!resp.ok || !data.job) {
        notify('err', data.error || 'Failed to start generation');
        return;
      }

      if (data.charged) setCreditBalance((b) => Math.max(0, b - data.charged));
      pollBatchJobs([data.job]);
    } catch (e) {
      notify('err', String(e));
    }
  };

  const handleImportGlb = async (file: File | undefined) => {
    if (!file) return;
    const form = new FormData();
    form.append('model', file);
    form.append('workspaceId', activeWorkspaceId);
    form.append('name', file.name.replace(/\.[^.]+$/, ''));
    try {
      const resp = await fetch('/api/assets/import', { method: 'POST', headers: makeAuthHeader(), body: form });
      const data = await resp.json();
      if (data.ok && data.asset) {
        setAssets((prev) => [data.asset, ...prev]);
        setActiveAsset(data.asset);
        setRightDrawerOpen(true);
        notify('ok', `นำเข้า "${data.asset.name}" เข้าสู่ Workspace แล้ว!`);
      } else {
        notify('err', data.error || 'Import failed');
      }
    } catch (e) {
      notify('err', String(e));
    }
  };

  const handleShareAsset = async (targetAsset: StudioAsset | null = activeAsset) => {
    if (!targetAsset) {
      notify('err', 'กรุณาเลือกโมเดลก่อนสร้างลิงก์แชร์');
      return;
    }
    const resp = await fetch('/api/share', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...makeAuthHeader() },
      body: JSON.stringify({ assetId: targetAsset.id }),
    });
    const data = await resp.json();
    if (data.ok && data.sharePath) {
      const fullUrl = `${window.location.origin}${data.sharePath}`;
      await navigator.clipboard?.writeText(fullUrl).catch(() => {});
      notify('ok', `คัดลอกลิงก์แชร์ 3D แล้ว: ${fullUrl}`);
    } else {
      notify('err', data.error || 'Share failed');
    }
  };

  const handleAiRepaint = async () => {
    if (!activeAsset) {
      notify('err', 'กรุณาเลือกหรือสร้างโมเดล 3D ก่อนกด AI Re-Paint');
      return;
    }
    setRepaintBusy(true);
    try {
      const resp = await fetch(`/api/assets/${activeAsset.id}/repaint`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...makeAuthHeader() },
        body: JSON.stringify({
          prompt: repaintPrompt,
          presetId: repaintPrompt.trim() ? '' : repaintPreset,
        }),
      });
      const data = await resp.json();
      if (data.ok && data.asset) {
        setAssets((prev) => [data.asset, ...prev]);
        setActiveAsset(data.asset);
        if (data.charged) setCreditBalance((b) => Math.max(0, b - data.charged));
        notify('ok', `AI Re-Paint สำเร็จ! สร้างเวอร์ชัน "${data.asset.name}"`);
      } else {
        notify('err', data.error || 'AI Re-Paint failed');
      }
    } finally {
      setRepaintBusy(false);
    }
  };

  const handleDeleteAsset = async (id: string) => {
    const resp = await fetch(`/api/assets/${id}`, { method: 'DELETE', headers: makeAuthHeader() });
    if (!resp.ok) {
      const errData = await resp.json().catch(() => ({}));
      notify('err', errData.error || 'ไม่สามารถลบโมเดลนี้ได้');
      return;
    }
    setAssets((prev) => {
      const next = prev.filter((a) => a.id !== id);
      if (activeAsset?.id === id) setActiveAsset(next[0] ?? null);
      return next;
    });
  };

  const handleExportObj = () => {
    const objText = viewportRef.current?.exportObjText();
    if (!objText) {
      notify('err', 'ไม่มีโมเดลใน Viewport สำหรับ Export .OBJ');
      return;
    }
    const blob = new Blob([objText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(activeAsset?.name || 'forge3d_model').replace(/[^a-zA-Z0-9_-]/g, '_')}.obj`;
    a.click();
    URL.revokeObjectURL(url);
    notify('ok', 'ดาวน์โหลดไฟล์ .OBJ ฟรีสำเร็จ!');
  };

  const handleExportFbx = async () => {
    if (!activeAsset) return notify('err', 'กรุณาเลือกโมเดลก่อนแปลงเป็น .FBX');
    setExportingFbx(true);
    try {
      const resp = await fetch('/api/blender/export-fbx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assetId: activeAsset.id }),
      });
      const data = await resp.json();
      if (data.ok && data.downloadUrl) {
        const a = document.createElement('a');
        a.href = data.downloadUrl;
        a.download = `${activeAsset.name.replace(/[^a-zA-Z0-9_-]/g, '_')}.fbx`;
        a.click();
        notify('ok', 'แปลงและดาวน์โหลด .FBX ผ่าน Blender สำเร็จ!');
      } else {
        notify('err', data.message || 'ต้องเปิด Blender + เชื่อม MCP เพื่อแปลง .FBX');
      }
    } catch (e) {
      notify('err', String(e));
    } finally {
      setExportingFbx(false);
    }
  };

  const handleSendToBlender = async () => {
    if (!activeAsset) return notify('err', 'กรุณาเลือกหรือสร้างโมเดลก่อนส่งเข้า Blender');
    setSendingBlender(true);
    try {
      const resp = await fetch('/api/blender/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          assetId: activeAsset.id,
          targetHeight: 1.75,
          setupStudio: blenderStudio,
          enhancePbr: blenderPbr,
          autoRig: blenderAutoRig,
        }),
      });
      const data = await resp.json();
      if (data.ok) notify('ok', `ส่งเข้า Blender สำเร็จ! (${data.message})`);
      else notify('err', data.message || 'ส่งเข้า Blender ไม่สำเร็จ');
    } catch (e) {
      notify('err', String(e));
    } finally {
      setSendingBlender(false);
    }
  };

  const handleSaveConfig = async (next: StudioConfig) => {
    const resp = await fetch('/api/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(next),
    });
    const data = await resp.json();
    if (data.ok) {
      setConfig(data.config);
      notify('ok', `บันทึกการตั้งค่าแล้ว (${data.config.workerMode})`);
    }
  };

  const refreshGpuStatus = async (urlOverride?: string): Promise<LiveGpuStatus> => {
    const targetUrl = (urlOverride ?? (config.workerMode === 'demo' ? '' : config.workerUrl) ?? '').trim();
    if (!targetUrl) {
      const st: LiveGpuStatus = { checked: true, online: false, message: 'Local Demo Mode' };
      setGpuStatus(st);
      return st;
    }
    try {
      const resp = await fetch('/api/worker/ping', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workerUrl: targetUrl }),
      });
      const ping = await resp.json();
      const st: LiveGpuStatus = {
        checked: true,
        online: Boolean(ping?.worker?.ok),
        gpuName: ping?.worker?.details?.gpuName,
        idleMinutes: ping?.worker?.details?.idleMinutes,
        idleTimeoutMinutes: ping?.worker?.details?.idleTimeoutMinutes,
        message: ping?.worker?.message || 'Unreachable',
      };
      setGpuStatus(st);
      if (st.online) {
        notify('ok', `เชื่อมต่อ ${st.gpuName || 'Colab GPU'} สำเร็จ!`);
      } else {
        notify('err', `เชื่อมต่อ GPU ไม่สำเร็จ: ${st.message}`);
      }
      return st;
    } catch (e) {
      const st: LiveGpuStatus = { checked: true, online: false, message: String(e) };
      setGpuStatus(st);
      return st;
    }
  };

  const handleShutdownGpu = async () => {
    try {
      const resp = await fetch('/api/worker/shutdown', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workerUrl: config.workerUrl, workerApiKey: config.workerApiKey }),
      });
      const data = await resp.json();
      if (data.ok) {
        if (data.config) setConfig(data.config);
        setGpuStatus({ checked: true, online: false, message: 'Local Demo Mode' });
        notify('ok', data.message || 'สั่งปิด Colab GPU เรียบร้อยแล้ว');
      } else {
        notify('err', data.error || 'สั่งปิด GPU ไม่สำเร็จ');
      }
    } catch (e) {
      notify('err', `Shutdown error: ${String(e)}`);
    }
  };

  const handleSelectTool = (tool: StudioTool) => {
    if (activeTool === tool && leftDrawerOpen) {
      setLeftDrawerOpen(false);
    } else {
      setActiveTool(tool);
      setLeftDrawerOpen(true);
    }
  };

  const isFocusMode = !leftDrawerOpen && !rightDrawerOpen;
  const toggleFocusMode = () => {
    if (isFocusMode) {
      setLeftDrawerOpen(true);
      setRightDrawerOpen(true);
    } else {
      setLeftDrawerOpen(false);
      setRightDrawerOpen(false);
    }
  };

  const activeWs = workspaces.find((w) => w.id === activeWorkspaceId);
  const workerBadge =
    config.workerMode === 'demo'
      ? { label: 'Colab GPU', dot: 'bg-zinc-400', online: false }
      : gpuStatus.online
        ? { label: gpuStatus.gpuName ? gpuStatus.gpuName.replace(/^NVIDIA\s+/i, '') : 'GPU Online', dot: 'bg-[#CCFF00] animate-pulse shadow-[0_0_8px_rgba(204,255,0,0.8)]', online: true }
        : config.workerUrl
          ? { label: config.workerMode === 'modal' ? 'Modal GPU' : 'GPU Standby', dot: 'bg-amber-400', online: false }
          : { label: 'GPU Unset', dot: 'bg-rose-400', online: false };

  const toolMeta: Record<StudioTool, { title: string; subtitle: string }> = {
    create: { title: 'Create 3D', subtitle: 'Text, Image & 4-View to 3D Mesh' },
    texture: { title: 'Texture & PBR', subtitle: 'AI Re-Paint & Live Material Lookdev' },
    lighting: { title: 'Studio Lighting', subtitle: 'HDRI Presets, Light Rotation & Snap' },
    export: { title: 'Export & Bridge', subtitle: 'Free Formats, Share & Blender Rig' },
  };

  const hunterBadge = useMemo(
    () => computeHunterProfile(assets.length, creditBalance, workspaces.length),
    [assets.length, creditBalance, workspaces.length],
  );

  const teamModalEl = (
    <AnimatePresence>
      {teamModalOpen && (
        <TeamModal
          user={user}
          workspaces={workspaces}
          activeWorkspaceId={activeWorkspaceId}
          token={token}
          assets={assets}
          creditBalance={creditBalance}
          gpuOnline={gpuStatus.online}
          gpuName={gpuStatus.gpuName}
          onSelectAsset={(item) => {
            setActiveAsset(item);
            if (pageView !== 'studio') navigateView('studio');
          }}
          onOpenBilling={() => setBillingOpen(true)}
          onAuthSuccess={(newToken, newUser, newWorkspaces) => {
            localStorage.setItem('forge3d_token', newToken);
            setToken(newToken);
            setUser(newUser);
            setWorkspaces(newWorkspaces);
            refreshWallet(newToken);
          }}
          onLogout={() => {
            localStorage.removeItem('forge3d_token');
            setToken('');
            setUser(null);
            setActiveWorkspaceId('ws_default');
            loadWorkspaceAssets('ws_default');
            refreshWallet('');
          }}
          onWorkspaceChange={(ws) => {
            setWorkspaces((prev) => (prev.some((w) => w.id === ws.id) ? prev : [...prev, ws]));
            setActiveWorkspaceId(ws.id);
            loadWorkspaceAssets(ws.id);
          }}
          onClose={() => setTeamModalOpen(false)}
        />
      )}
    </AnimatePresence>
  );

  if (pageView === 'landing') {
    return (
      <MotionConfig reducedMotion="user">
        <LandingPage
          onEnterStudio={() => navigateView('studio')}
          onOpenAuth={() => setTeamModalOpen(true)}
          user={user}
          assets={assets}
        />
        {teamModalEl}
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className="relative h-screen w-screen overflow-hidden bg-[#060609] text-zinc-100 select-none">
      {/* ============================================================
          LAYER 0: FULL-BLEED 3D STUDIO CANVAS (100% Edge-to-Edge)
      ============================================================ */}
      <div className="absolute inset-0 z-0">
        <Viewport3D
          ref={viewportRef}
          modelUrl={activeAsset?.modelUrl ?? null}
          shading={shading}
          backdrop={backdrop}
          lightingPreset={lightingPreset}
          lightRotation={lightRotation}
          envIntensity={envIntensity}
          showGrid={showGrid}
          autoRotate={autoRotate}
          motionMode={motionMode}
          activeClipIndex={activeClipIndex}
          pbr={pbr}
          onStatsChange={setMeshStats}
          onLoadingChange={setModelLoading}
          onAnimationClips={(clips) => {
            setAnimClips(clips);
            setActiveClipIndex(0);
            if (clips.length > 0) setMotionMode('clip');
          }}
        />
      </div>

      {/* Subtle top/bottom vignette for floating chrome legibility */}
      <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/40 to-transparent z-10" />

      {/* Center Tripo-Style 3D Particle Logo Generating Overlay */}
      <AnimatePresence>
        {activeJob && (activeJob.status === 'queued' || activeJob.status === 'processing') && (
          <GeneratingOverlay job={activeJob} gpuName={gpuStatus.gpuName} />
        )}
      </AnimatePresence>

      {/* Center Mesh Loading Pill */}
      {modelLoading && !(activeJob && (activeJob.status === 'queued' || activeJob.status === 'processing')) && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <div className="glass-pill rounded-full px-4 py-2 text-xs text-zinc-200 flex items-center gap-2">
            <RotateCw className="w-3.5 h-3.5 animate-spin text-white" />
            <span>Loading 3D Mesh…</span>
          </div>
        </div>
      )}

      {/* ============================================================
          LAYER 1: FLOATING TOP BAR ISLANDS (Spline / Linear style)
      ============================================================ */}
      <header className="pointer-events-none absolute top-3 inset-x-3 z-40 flex items-center justify-between gap-3">
        {/* Top-Left Brand + Showcase + Active Asset Island */}
        <div className="pointer-events-auto glass-pill rounded-full px-2 py-1.5 flex items-center gap-1.5 max-w-[48vw]">
          <button
            onClick={() => navigateView('landing')}
            className="flex items-center gap-2 pl-1 pr-2 py-0.5 rounded-full hover:bg-white/[0.08] transition cursor-pointer"
            title="กลับหน้าแรก (3D Particle Showcase)"
          >
            <div className="w-7 h-7 rounded-full bg-[#CCFF00] text-zinc-950 flex items-center justify-center shadow-[0_0_18px_rgba(204,255,0,0.4)] shrink-0">
              <Box className="w-3.5 h-3.5 stroke-[2.5]" />
            </div>
            <div className="hidden sm:flex items-baseline gap-1.5">
              <span className="font-display font-bold tracking-tight text-[13px] text-white">Forge3D</span>
            </div>
          </button>

          <button
            onClick={() => navigateView('landing')}
            className="flex items-center gap-1 rounded-full px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white transition cursor-pointer"
            title="Back to Showcase Home"
          >
            <Home className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Home</span>
          </button>

          {activeAsset && (
            <>
              <div className="hidden md:block h-4 w-px bg-white/12" />
              <div className="hidden md:flex items-center gap-2 px-2 py-1 text-xs min-w-0">
                <span className="truncate max-w-[160px] font-medium text-zinc-100">{activeAsset.name}</span>
                <span className="shrink-0 rounded-full bg-white/[0.07] border border-white/[0.1] px-2 py-0.5 text-[10px] font-mono text-zinc-300">
                  {activeAsset.engine}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Top-Right Balanced Actions + Login/Account Menu */}
        <div className="pointer-events-auto glass-pill rounded-full px-1.5 py-1.5 flex items-center gap-1">
          <button
            onClick={() => glbImportRef.current?.click()}
            className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white transition cursor-pointer"
            title="Import .GLB / .GLTF file"
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Import</span>
          </button>
          <input
            ref={glbImportRef}
            type="file"
            accept=".glb,.gltf"
            className="hidden"
            onChange={(e) => {
              handleImportGlb(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <button
            onClick={() => handleShareAsset(activeAsset)}
            disabled={!activeAsset}
            className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white disabled:opacity-35 transition cursor-pointer"
            title="Copy Public 3D Share Link"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden xl:inline">Share</span>
          </button>

          <div className="h-4 w-px bg-white/12 mx-0.5" />

          <button
            onClick={() => setBillingOpen(true)}
            className="flex items-center gap-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] px-2.5 py-1.5 text-xs font-medium text-zinc-100 transition cursor-pointer"
            title="Credits Wallet & PromptPay / Stripe Top-Up"
          >
            <Coins className="w-3.5 h-3.5 text-[#CCFF00]" />
            <span className="font-mono text-[11px]">{creditBalance} cr</span>
          </button>

          <div className="relative">
            <button
              onClick={() => setColabPopoverOpen((v) => !v)}
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs transition cursor-pointer ${
                workerBadge.online
                  ? 'bg-[#CCFF00]/12 border border-[#CCFF00]/35 text-[#CCFF00] hover:bg-[#CCFF00]/20'
                  : 'text-zinc-300 hover:bg-white/[0.08] hover:text-white'
              }`}
              title="เชื่อมต่อ / สั่งปิด Google Colab GPU"
            >
              <span className={`w-2 h-2 rounded-full ${workerBadge.dot}`} />
              <span className="hidden lg:inline text-[11px] font-medium max-w-[110px] truncate">{workerBadge.label}</span>
              <ChevronDown className="w-3 h-3 opacity-60" />
            </button>

            <AnimatePresence>
              {colabPopoverOpen && (
                <ColabControlPopover
                  config={config}
                  gpuStatus={gpuStatus}
                  onRefreshStatus={refreshGpuStatus}
                  onSaveConfig={handleSaveConfig}
                  onShutdownGpu={handleShutdownGpu}
                  onOpenSettings={() => setSettingsOpen(true)}
                  onClose={() => setColabPopoverOpen(false)}
                />
              )}
            </AnimatePresence>
          </div>

          <div className="h-4 w-px bg-white/12 mx-0.5" />

          {/* Top-Right Hunter Status / Login Pill */}
          <button
            onClick={() => setTeamModalOpen(true)}
            className={`flex items-center gap-1.5 rounded-full pl-1.5 pr-3 py-1 text-xs font-semibold transition cursor-pointer ${
              user
                ? 'bg-gradient-to-r from-violet-500/18 via-white/[0.08] to-[#CCFF00]/12 hover:from-violet-500/28 hover:to-[#CCFF00]/22 border border-violet-400/35 text-white shadow-[0_0_20px_rgba(139,92,246,0.28)]'
                : 'px-3 py-1.5 bg-[#CCFF00] hover:bg-[#D9FF4D] text-zinc-950'
            }`}
            title="Open Player Status Window (Solo Leveling System)"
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
                <span className="max-w-[90px] truncate">{user.username}</span>
                <span className="rounded-full bg-violet-500/25 border border-violet-400/35 px-1.5 py-0.5 text-[9px] font-mono font-bold text-[#CCFF00]">
                  LV.{hunterBadge.level}
                </span>
              </>
            ) : (
              <>
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in</span>
              </>
            )}
          </button>

          <button
            onClick={() => setRightDrawerOpen((v) => !v)}
            className={`rounded-full p-1.5 transition cursor-pointer ${
              rightDrawerOpen
                ? 'bg-white/[0.15] text-white'
                : 'text-zinc-400 hover:bg-white/[0.08] hover:text-white'
            }`}
            title={rightDrawerOpen ? 'Hide Assets Panel' : 'Show Assets Panel'}
          >
            <PanelRight className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* ============================================================
          LAYER 2: LEFT ICON RAIL + FLOATING TASK DRAWER
      ============================================================ */}
      <div className="pointer-events-none absolute top-[66px] bottom-3 left-3 z-20 flex items-stretch gap-2">
        {/* Slim Mode Rail */}
        <nav className="pointer-events-auto w-[52px] shrink-0 glass-panel rounded-2xl p-1.5 flex flex-col items-center justify-between">
          <div className="flex flex-col items-center gap-1.5 w-full">
            {(
              [
                { id: 'create', icon: Sparkles, label: 'Create 3D' },
                { id: 'texture', icon: Paintbrush, label: 'Texture & PBR' },
                { id: 'lighting', icon: Sun, label: 'Studio Lighting & HDRI' },
                { id: 'export', icon: Download, label: 'Export & Blender' },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const active = leftDrawerOpen && activeTool === item.id;
              return (
                <motion.button
                  key={item.id}
                  onClick={() => handleSelectTool(item.id)}
                  whileHover={{ scale: 1.08 }}
                  whileTap={{ scale: 0.91 }}
                  transition={{ type: 'spring', stiffness: 460, damping: 24 }}
                  className={`group relative w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer ${
                    active ? 'text-zinc-950' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="railActiveGlow"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-xl bg-[#CCFF00] shadow-[0_0_22px_rgba(204,255,0,0.5)]"
                    />
                  )}
                  <Icon className="relative z-10 w-[18px] h-[18px]" />
                  <span className="pointer-events-none absolute left-[calc(100%+12px)] z-50 whitespace-nowrap rounded-lg glass-modal px-2.5 py-1 text-[11px] font-medium text-white opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 transition-all duration-200">
                    {item.label}
                  </span>
                </motion.button>
              );
            })}
          </div>

          <div className="flex flex-col items-center gap-1.5 w-full pt-2 border-t border-white/[0.08]">
            <button
              onClick={toggleFocusMode}
              title={isFocusMode ? 'Restore Studio Panels' : 'Focus Canvas (Hide Panels)'}
              className={`w-10 h-10 rounded-xl flex items-center justify-center transition cursor-pointer ${
                isFocusMode
                  ? 'bg-white/[0.12] text-white'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.07]'
              }`}
            >
              {isFocusMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              onClick={() => setSettingsOpen(true)}
              title="Worker & Blender Settings"
              className="w-10 h-10 rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.07] transition cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </nav>

        {/* Floating Task Inspector Drawer (Framer Motion Futuristic Spring Blur-Unfold) */}
        <AnimatePresence>
          {leftDrawerOpen && (
            <motion.aside
              key="left-tool-drawer"
              initial={{ opacity: 0, x: -36, scale: 0.95, filter: 'blur(10px)' }}
              animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }}
              exit={{ opacity: 0, x: -30, scale: 0.96, filter: 'blur(8px)' }}
              transition={{ type: 'spring', stiffness: 360, damping: 30, mass: 0.85 }}
              className="pointer-events-auto w-[320px] max-w-[calc(100vw-80px)] glass-panel rounded-2xl flex flex-col overflow-hidden origin-left"
            >
            {/* Drawer Header */}
            <div className="px-4 py-3 border-b border-white/[0.07] flex items-center justify-between shrink-0">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTool}
                  initial={{ opacity: 0, x: 10, filter: 'blur(4px)' }}
                  animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, x: -8, filter: 'blur(4px)' }}
                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                >
                  <h2 className="text-[13px] font-semibold text-white leading-tight">{toolMeta[activeTool].title}</h2>
                  <p className="text-[11px] text-zinc-500 mt-0.5">{toolMeta[activeTool].subtitle}</p>
                </motion.div>
              </AnimatePresence>
              <button
                onClick={() => setLeftDrawerOpen(false)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/[0.07] hover:text-zinc-200 transition cursor-pointer"
                title="Collapse Panel"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
            </div>

            <AnimatePresence mode="wait">
            {/* ========================================
                MODE 1: CREATE 3D
            ======================================== */}
            {activeTool === 'create' && (
              <motion.div
                key="create"
                initial={{ opacity: 0, x: 14, filter: 'blur(4px)' }}
                animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, x: -12, filter: 'blur(4px)' }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="flex-1 flex flex-col min-h-0"
              >
                <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
                  {/* 3-Mode Input Switcher: Text-to-3D | Image | 4-View */}
                  <section className="space-y-2.5">
                    <div className="grid grid-cols-3 rounded-xl bg-white/[0.04] p-0.5 border border-white/[0.08]">
                      {(
                        [
                          { id: 'text', label: 'Text to 3D', icon: Type },
                          { id: 'single', label: 'Image', icon: ImagePlus },
                          { id: 'multiview', label: '4-View', icon: Layers },
                        ] as const
                      ).map((tab) => {
                        const Icon = tab.icon;
                        const active = inputMode === tab.id;
                        return (
                          <button
                            key={tab.id}
                            onClick={() => setInputMode(tab.id)}
                            className={`relative flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-medium transition cursor-pointer ${
                              active ? 'text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-white'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="inputModePill"
                                transition={{ type: 'spring', stiffness: 440, damping: 32 }}
                                className="absolute inset-0 rounded-lg bg-[#CCFF00] shadow-[0_0_14px_rgba(204,255,0,0.35)]"
                              />
                            )}
                            <Icon className="relative z-10 w-3 h-3" />
                            <span className="relative z-10">{tab.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    {inputMode === 'text' ? (
                      <div className="space-y-3">
                        {/* Main Prompt Box */}
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-medium text-zinc-400">Prompt</span>
                            <span className="font-mono text-[10px] text-zinc-500">{promptText.length} / 1024</span>
                          </div>
                          <textarea
                            rows={4}
                            maxLength={1024}
                            value={promptText}
                            onChange={(e) => setPromptText(e.target.value)}
                            placeholder="อธิบายโมเดล 3D ที่ต้องการ (ไทยหรืออังกฤษ) เช่น Futuristic cyberpunk wolf with metallic armor plates..."
                            className="w-full rounded-xl border border-white/[0.1] bg-white/[0.03] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-[#CCFF00]/50 focus:bg-white/[0.05] focus:outline-none resize-none leading-relaxed"
                          />
                          <div className="grid grid-cols-2 gap-1.5">
                            <button
                              type="button"
                              onClick={handleEnhancePrompt}
                              disabled={enhancingPrompt || !promptText.trim()}
                              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.08] py-1.5 text-[11px] font-medium text-zinc-200 disabled:opacity-35 transition cursor-pointer"
                            >
                              <Wand2 className="w-3 h-3 text-[#CCFF00]" />
                              <span>{enhancingPrompt ? 'Enhancing…' : 'Enhance Prompt'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={handleSurprisePrompt}
                              className="flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.08] py-1.5 text-[11px] font-medium text-zinc-200 transition cursor-pointer"
                            >
                              <Dices className="w-3 h-3 text-violet-300" />
                              <span>Surprise Me</span>
                            </button>
                          </div>
                        </div>

                        {/* Art Style Presets */}
                        <div className="space-y-1.5">
                          <span className="text-[11px] font-medium text-zinc-400">Art Style</span>
                          <div className="grid grid-cols-2 gap-1.5">
                            {ART_STYLES.map((st) => (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => setArtStyle(st.id)}
                                className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium text-left transition cursor-pointer ${
                                  artStyle === st.id
                                    ? 'border-[#CCFF00]/60 bg-[#CCFF00]/12 text-[#CCFF00]'
                                    : 'border-white/[0.07] bg-white/[0.02] text-zinc-400 hover:border-white/[0.15] hover:text-zinc-200'
                                }`}
                              >
                                {st.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Character Pose (Rigging Ready) */}
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-zinc-400">Character Pose</span>
                          <div className="inline-flex rounded-lg bg-white/[0.04] p-0.5 border border-white/[0.08]">
                            {(
                              [
                                { id: 'none', label: 'Natural' },
                                { id: 'a_pose', label: 'A-Pose' },
                                { id: 't_pose', label: 'T-Pose' },
                              ] as const
                            ).map((p) => (
                              <button
                                key={p.id}
                                type="button"
                                onClick={() => setCharPose(p.id)}
                                className={`rounded-md px-2 py-0.5 text-[10px] font-medium transition cursor-pointer ${
                                  charPose === p.id ? 'bg-[#CCFF00] text-zinc-950 font-semibold' : 'text-zinc-400 hover:text-white'
                                }`}
                              >
                                {p.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Batch Variations & Seed */}
                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1">
                            <span className="text-[10px] text-zinc-500">Variations</span>
                            <div className="grid grid-cols-3 rounded-lg bg-white/[0.04] p-0.5 border border-white/[0.08]">
                              {([1, 2, 4] as const).map((v) => (
                                <button
                                  key={v}
                                  type="button"
                                  onClick={() => setVariations(v)}
                                  className={`rounded-md py-1 text-[11px] font-mono font-semibold transition cursor-pointer ${
                                    variations === v ? 'bg-[#CCFF00] text-zinc-950' : 'text-zinc-400 hover:text-white'
                                  }`}
                                >
                                  {v}×
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <span className="text-[10px] text-zinc-500">Seed (Optional)</span>
                            <div className="flex gap-1">
                              <input
                                type="number"
                                value={seedInput}
                                onChange={(e) => setSeedInput(e.target.value)}
                                placeholder="Random"
                                className="w-full min-w-0 rounded-lg border border-white/[0.09] bg-white/[0.03] px-2 py-1 font-mono text-[11px] text-white placeholder:text-zinc-600 focus:border-[#CCFF00]/40 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => setSeedInput(String(Math.floor(Math.random() * 899999 + 100000)))}
                                className="rounded-lg border border-white/[0.09] bg-white/[0.04] hover:bg-white/[0.09] px-2 text-zinc-300 cursor-pointer"
                                title="Randomize Seed"
                              >
                                <Dices className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Collapsible Negative Prompt */}
                        <div>
                          <button
                            type="button"
                            onClick={() => setShowNegativePrompt((v) => !v)}
                            className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200 cursor-pointer"
                          >
                            <ChevronDown
                              className={`w-3 h-3 transition-transform ${showNegativePrompt ? 'rotate-180' : ''}`}
                            />
                            <span>Negative Prompt (สิ่งที่ไม่อยากให้มี)</span>
                          </button>
                          {showNegativePrompt && (
                            <input
                              type="text"
                              maxLength={255}
                              value={negativePrompt}
                              onChange={(e) => setNegativePrompt(e.target.value)}
                              placeholder="blurry, low quality, messy geometry, floating parts..."
                              className="mt-1.5 w-full rounded-xl border border-white/[0.09] bg-white/[0.03] px-3 py-1.5 text-[11px] text-white placeholder:text-zinc-600 focus:border-white/30 focus:outline-none"
                            />
                          )}
                        </div>
                      </div>
                    ) : inputMode === 'single' ? (
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        onDragOver={(e) => e.preventDefault()}
                        onDrop={(e) => {
                          e.preventDefault();
                          handleBulkImages(e.dataTransfer.files);
                        }}
                        className="group relative rounded-xl border border-dashed border-white/[0.14] bg-white/[0.02] hover:border-white/35 hover:bg-white/[0.04] p-3 text-center cursor-pointer transition"
                      >
                        {slotPreviews[0] ? (
                          <div className="relative">
                            <img
                              src={slotPreviews[0]}
                              alt="Reference"
                              className="w-full h-36 object-contain rounded-lg bg-black/40"
                            />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSlotFile(0, null);
                              }}
                              className="absolute top-1.5 right-1.5 rounded-lg bg-black/75 border border-white/15 p-1 text-zinc-300 hover:text-white"
                              title="Remove image"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="py-5 flex flex-col items-center gap-1.5">
                            <div className="w-9 h-9 rounded-xl bg-white/[0.05] border border-white/[0.08] flex items-center justify-center group-hover:border-white/25 transition">
                              <ImagePlus className="w-4 h-4 text-zinc-300" />
                            </div>
                            <div className="text-xs font-medium text-zinc-200">ลากวางหรือคลิกอัปโหลดภาพ</div>
                            <div className="text-[11px] text-zinc-500">PNG, JPG, WEBP · Auto Remove BG</div>
                          </div>
                        )}
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            handleBulkImages(e.target.files);
                            e.target.value = '';
                          }}
                        />
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          {VIEW_SLOTS.map((label, idx) => (
                            <div
                              key={label}
                              onClick={() => slotInputRefs.current[idx]?.click()}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={(e) => {
                                e.preventDefault();
                                const f = e.dataTransfer.files?.[0];
                                if (f) setSlotFile(idx, f);
                              }}
                              className="group relative rounded-xl border border-dashed border-white/[0.14] bg-white/[0.02] hover:border-white/35 p-1.5 text-center cursor-pointer transition h-24 flex flex-col items-center justify-center overflow-hidden"
                            >
                              {slotPreviews[idx] ? (
                                <>
                                  <img src={slotPreviews[idx]!} alt={label} className="w-full h-full object-contain" />
                                  <span className="absolute bottom-1 left-1 rounded-md bg-black/75 border border-white/10 px-1.5 py-0.5 text-[9px] text-zinc-200">
                                    {label}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSlotFile(idx, null);
                                    }}
                                    className="opacity-0 group-hover:opacity-100 absolute top-1 right-1 rounded-md bg-black/80 p-0.5 text-zinc-300 hover:text-white transition"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </>
                              ) : (
                                <>
                                  <ImagePlus className="w-3.5 h-3.5 text-zinc-400 mb-1" />
                                  <span className="text-[10px] font-medium text-zinc-300">{label}</span>
                                  <span className="text-[9px] text-zinc-500">{idx === 0 ? 'Required' : 'Optional'}</span>
                                </>
                              )}
                              <input
                                ref={(el) => {
                                  slotInputRefs.current[idx] = el;
                                }}
                                type="file"
                                accept="image/*"
                                className="hidden"
                                onChange={(e) => {
                                  setSlotFile(idx, e.target.files?.[0] ?? null);
                                  e.target.value = '';
                                }}
                              />
                            </div>
                          ))}
                        </div>
                        <button
                          onClick={handleAutoSynthesizeMultiView}
                          disabled={!slotFiles[0] || synthBusy}
                          className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.08] py-1.5 text-[11px] font-medium text-zinc-200 disabled:opacity-35 transition cursor-pointer"
                        >
                          <Wand2 className="w-3.5 h-3.5" />
                          {synthBusy ? 'Synthesizing 4 Views…' : 'Auto-Synthesize 4 Views (Zero123++)'}
                        </button>
                      </div>
                    )}

                    <input
                      type="text"
                      value={assetName}
                      onChange={(e) => setAssetName(e.target.value)}
                      placeholder="ชื่อโมเดล (เช่น Mecha_Pilot_01)"
                      className="w-full rounded-xl border border-white/[0.09] bg-white/[0.03] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-white/30 focus:bg-white/[0.05] focus:outline-none transition"
                    />
                  </section>

                  {/* Engine Selector */}
                  <section className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-zinc-400 flex items-center gap-1.5">
                        <Cpu className="w-3.5 h-3.5" /> AI Model Engine
                      </span>
                      <span className="text-[10px] text-zinc-500 font-mono">Open Weights</span>
                    </div>
                    <div className="space-y-1.5">
                      {engines.map((eng) => {
                        const selected = selectedEngine === eng.id;
                        return (
                          <button
                            key={eng.id}
                            onClick={() => setSelectedEngine(eng.id)}
                            className={`w-full rounded-xl border px-3 py-2 text-left transition cursor-pointer ${
                              selected
                                ? 'border-[#CCFF00]/55 bg-[#CCFF00]/[0.08]'
                                : 'border-white/[0.06] bg-white/[0.02] hover:border-white/[0.14] hover:bg-white/[0.04]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-semibold text-white">{eng.name}</span>
                              <span className="rounded-md bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-zinc-400 shrink-0">
                                {eng.license}
                              </span>
                            </div>
                            <div className="text-[11px] text-zinc-400 mt-0.5 truncate">{eng.badge}</div>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  {/* Collapsible Mesh & Quality Controls */}
                  <section className="rounded-xl border border-white/[0.07] bg-white/[0.02] overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setShowAdvancedMesh((v) => !v)}
                      className="w-full px-3 py-2.5 flex items-center justify-between text-[11px] font-medium text-zinc-300 hover:bg-white/[0.03] cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5">
                        <Sliders className="w-3.5 h-3.5 text-zinc-400" /> Mesh &amp; Quality
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] text-zinc-500">
                          {quality === 'hd_pbr' ? 'HD PBR' : 'Draft'} · {(polycount / 1000).toFixed(0)}k
                        </span>
                        <ChevronDown
                          className={`w-3.5 h-3.5 text-zinc-500 transition-transform ${showAdvancedMesh ? 'rotate-180' : ''}`}
                        />
                      </div>
                    </button>

                    {showAdvancedMesh && (
                      <div className="px-3 pb-3 pt-1 space-y-3 border-t border-white/[0.06]">
                        <div className="grid grid-cols-2 gap-1.5 pt-1">
                          <button
                            onClick={() => setQuality('draft')}
                            className={`rounded-lg border py-1.5 text-[11px] font-medium transition cursor-pointer ${
                              quality === 'draft'
                                ? 'border-[#CCFF00]/60 bg-[#CCFF00] text-zinc-950 font-semibold'
                                : 'border-white/[0.08] bg-white/[0.02] text-zinc-400 hover:text-white'
                            }`}
                          >
                            Draft Fast (~15s)
                          </button>
                          <button
                            onClick={() => setQuality('hd_pbr')}
                            className={`rounded-lg border py-1.5 text-[11px] font-medium transition cursor-pointer ${
                              quality === 'hd_pbr'
                                ? 'border-[#CCFF00]/60 bg-[#CCFF00] text-zinc-950 font-semibold'
                                : 'border-white/[0.08] bg-white/[0.02] text-zinc-400 hover:text-white'
                            }`}
                          >
                            HD + Native PBR
                          </button>
                        </div>

                        <div className="space-y-1.5">
                          <div className="flex justify-between text-[11px]">
                            <span className="text-zinc-400">Target Polycount</span>
                            <span className="font-mono text-zinc-200">{(polycount / 1000).toFixed(0)}k tris</span>
                          </div>
                          <input
                            type="range"
                            min={5000}
                            max={250000}
                            step={5000}
                            value={polycount}
                            onChange={(e) => setPolycount(Number(e.target.value))}
                            className="w-full studio-slider"
                          />
                        </div>

                        <div className="flex items-center justify-between text-[12px]">
                          <span className="text-zinc-400">Topology</span>
                          <div className="inline-flex rounded-lg bg-white/[0.04] p-0.5 border border-white/[0.08]">
                            {(['quad', 'triangle'] as const).map((t) => (
                              <button
                                key={t}
                                onClick={() => setTopology(t)}
                                className={`rounded-md px-2.5 py-0.5 text-[11px] capitalize font-medium transition cursor-pointer ${
                                  topology === t ? 'bg-white text-zinc-950' : 'text-zinc-400 hover:text-white'
                                }`}
                              >
                                {t}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[12px]">
                          <span className="text-zinc-400">Texture Res</span>
                          <div className="inline-flex rounded-lg bg-white/[0.04] p-0.5 border border-white/[0.08]">
                            {(['1k', '2k', '4k'] as const).map((res) => (
                              <button
                                key={res}
                                onClick={() => setTextureRes(res)}
                                className={`rounded-md px-2 py-0.5 text-[10px] uppercase font-mono font-semibold transition cursor-pointer ${
                                  textureRes === res ? 'bg-[#CCFF00] text-zinc-950' : 'text-zinc-400 hover:text-white'
                                }`}
                              >
                                {res}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="space-y-1 pt-1 border-t border-white/[0.06]">
                          <ToggleSwitch checked={delightPbr} onChange={setDelightPbr} label="Delight (Remove Baked Light)" />
                          <ToggleSwitch checked={removeBg} onChange={setRemoveBg} label="Auto Remove Background" />
                          <ToggleSwitch checked={symmetry} onChange={setSymmetry} label="Symmetry Lock" />
                        </div>
                      </div>
                    )}
                  </section>
                </div>

                {/* Sticky Bottom Primary Action */}
                <div className="p-3.5 border-t border-white/[0.07] bg-black/25 space-y-2.5 shrink-0">
                  {activeJob && (activeJob.status === 'processing' || activeJob.status === 'queued') && (
                    <div className="rounded-xl border border-white/[0.1] bg-white/[0.04] p-2.5 space-y-1.5">
                      <div className="flex justify-between gap-2 text-[11px] text-zinc-300">
                        <span className="truncate">{activeJob.stage}</span>
                        <span className="font-mono text-white shrink-0">{activeJob.progress}%</span>
                      </div>
                      <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-[#CCFF00] to-violet-400 transition-all duration-300"
                          style={{ width: `${activeJob.progress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <button
                    onClick={handleGenerate}
                    disabled={activeJob?.status === 'processing' || activeJob?.status === 'queued'}
                    className="btn-acid-shimmer w-full flex items-center justify-center gap-2 rounded-xl bg-[#CCFF00] hover:bg-[#D9FF4D] py-2.5 text-[13px] font-bold text-zinc-950 shadow-[0_0_24px_rgba(204,255,0,0.28)] hover:shadow-[0_0_32px_rgba(204,255,0,0.45)] disabled:opacity-45 transition cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    {activeJob?.status === 'processing'
                      ? `Generating (${activeJob.progress}%)…`
                      : inputMode === 'text' && variations > 1
                        ? `Generate ${variations} Variations`
                        : 'Generate 3D Model'}
                  </button>
                </div>
              </motion.div>
            )}

            {/* ========================================
                MODE 2: TEXTURE RE-PAINT & LIVE PBR
            ======================================== */}
            {activeTool === 'texture' && (
              <motion.div
                key="texture"
                initial={{ opacity: 0, x: 14, filter: 'blur(4px)' }}
                animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, x: -12, filter: 'blur(4px)' }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="flex-1 overflow-y-auto p-3.5 space-y-5"
              >
                {/* AI Texture Re-Paint */}
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-zinc-400">AI Texture Re-Paint</span>
                    <span className="text-[10px] font-mono text-zinc-500">Preserves Mesh</span>
                  </div>

                  <div className="grid grid-cols-1 gap-1.5">
                    {repaintPresets.map((p) => {
                      const active = !repaintPrompt.trim() && repaintPreset === p.id;
                      return (
                        <button
                          key={p.id}
                          onClick={() => {
                            setRepaintPreset(p.id);
                            setRepaintPrompt('');
                          }}
                          className={`flex items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition cursor-pointer ${
                            active
                              ? 'border-white/35 bg-white/[0.08] text-white'
                              : 'border-white/[0.06] bg-white/[0.02] text-zinc-300 hover:border-white/[0.14]'
                          }`}
                        >
                          <span
                            className="w-6 h-6 rounded-full shrink-0 border border-white/20 shadow-inner"
                            style={{ background: PRESET_SWATCHES[p.id] || 'linear-gradient(135deg,#fff,#52525b)' }}
                          />
                          <span className="text-xs font-medium truncate">{p.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <input
                    type="text"
                    value={repaintPrompt}
                    onChange={(e) => setRepaintPrompt(e.target.value)}
                    placeholder="หรือพิมพ์ Prompt เช่น Matte black carbon + gold"
                    className="w-full rounded-xl border border-white/[0.09] bg-white/[0.03] px-3 py-2 text-xs text-white placeholder:text-zinc-500 focus:border-white/30 focus:outline-none"
                  />

                  <button
                    onClick={handleAiRepaint}
                    disabled={!activeAsset || repaintBusy}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#CCFF00] hover:bg-[#D9FF4D] py-2.5 text-xs font-bold text-zinc-950 disabled:opacity-35 transition cursor-pointer"
                  >
                    <Paintbrush className="w-3.5 h-3.5" />
                    {repaintBusy ? 'Re-Painting Mesh…' : 'Apply AI Re-Paint'}
                  </button>
                  {!activeAsset && (
                    <p className="text-[11px] text-zinc-500 text-center">เลือกหรือสร้างโมเดล 3D ก่อนใช้งาน Re-Paint</p>
                  )}
                </section>

                {/* Live PBR Material Tweaker */}
                <section className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 space-y-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-zinc-300">Live PBR Lookdev</span>
                    <button
                      onClick={() => setPbr(DEFAULT_PBR)}
                      className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] text-zinc-400 hover:text-white hover:bg-white/[0.06] transition cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  </div>

                  <div className="space-y-3">
                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-zinc-400">Roughness Offset</span>
                        <span className="font-mono text-zinc-200">{pbr.roughnessOffset.toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min={-0.5}
                        max={0.5}
                        step={0.02}
                        value={pbr.roughnessOffset}
                        onChange={(e) => setPbr({ ...pbr, roughnessOffset: Number(e.target.value) })}
                        className="w-full studio-slider"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-zinc-400">Metallic Offset</span>
                        <span className="font-mono text-zinc-200">{pbr.metallicOffset.toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min={-0.5}
                        max={0.5}
                        step={0.02}
                        value={pbr.metallicOffset}
                        onChange={(e) => setPbr({ ...pbr, metallicOffset: Number(e.target.value) })}
                        className="w-full studio-slider"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-zinc-400">Emissive Glow</span>
                        <span className="font-mono text-zinc-200">{pbr.emissiveBoost.toFixed(1)}×</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={4}
                        step={0.1}
                        value={pbr.emissiveBoost}
                        onChange={(e) => setPbr({ ...pbr, emissiveBoost: Number(e.target.value) })}
                        className="w-full studio-slider"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-zinc-400">Studio Exposure</span>
                        <span className="font-mono text-zinc-200">{pbr.exposure.toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min={0.4}
                        max={2.0}
                        step={0.05}
                        value={pbr.exposure}
                        onChange={(e) => setPbr({ ...pbr, exposure: Number(e.target.value) })}
                        className="w-full studio-slider"
                      />
                    </div>
                  </div>
                </section>
              </motion.div>
            )}

            {/* ========================================
                MODE 3: STUDIO LIGHTING & HDRI ENVIRONMENT
            ======================================== */}
            {activeTool === 'lighting' && (
              <motion.div
                key="lighting"
                initial={{ opacity: 0, x: 14, filter: 'blur(4px)' }}
                animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, x: -12, filter: 'blur(4px)' }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="flex-1 overflow-y-auto p-3.5 space-y-4"
              >
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-zinc-400">HDRI &amp; Light Mood</span>
                    <button
                      onClick={() => {
                        setLightingPreset('acid_cyber');
                        setLightRotation(0);
                        setEnvIntensity(0.95);
                        setShowGrid(true);
                      }}
                      className="text-[11px] text-zinc-400 hover:text-white flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" /> Reset
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {LIGHTING_OPTIONS.map((opt) => {
                      const active = lightingPreset === opt.id;
                      return (
                        <button
                          key={opt.id}
                          onClick={() => setLightingPreset(opt.id)}
                          className={`w-full flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
                            active
                              ? 'border-[#CCFF00]/60 bg-[#CCFF00]/[0.09] text-white'
                              : 'border-white/[0.07] bg-white/[0.02] text-zinc-300 hover:border-white/[0.16]'
                          }`}
                        >
                          <span
                            className="w-6 h-6 rounded-full shrink-0 border border-white/20"
                            style={{ background: opt.swatch }}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold leading-tight">{opt.label}</div>
                            <div className="text-[10px] text-zinc-400 mt-0.5">{opt.sub}</div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                <section className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 space-y-3.5">
                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-zinc-400">Light Rig Rotation</span>
                      <span className="font-mono text-[#CCFF00]">{lightRotation}°</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={360}
                      step={5}
                      value={lightRotation}
                      onChange={(e) => setLightRotation(Number(e.target.value))}
                      className="w-full studio-slider"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-zinc-400">HDRI Reflections</span>
                      <span className="font-mono text-zinc-200">{envIntensity.toFixed(2)}×</span>
                    </div>
                    <input
                      type="range"
                      min={0.1}
                      max={2.0}
                      step={0.05}
                      value={envIntensity}
                      onChange={(e) => setEnvIntensity(Number(e.target.value))}
                      className="w-full studio-slider"
                    />
                  </div>

                  <div className="pt-1 border-t border-white/[0.06]">
                    <ToggleSwitch checked={showGrid} onChange={setShowGrid} label="Show Studio Floor Grid" />
                  </div>
                </section>

                <button
                  onClick={handleCapturePng}
                  className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#CCFF00] hover:bg-[#D9FF4D] py-2.5 text-xs font-bold text-zinc-950 transition cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Capture Studio PNG Snapshot</span>
                </button>
              </motion.div>
            )}

            {/* ========================================
                MODE 4: EXPORT & BLENDER BRIDGE
            ======================================== */}
            {activeTool === 'export' && (
              <motion.div
                key="export"
                initial={{ opacity: 0, x: 14, filter: 'blur(4px)' }}
                animate={{ opacity: 1, x: 0, filter: 'blur(0px)' }}
                exit={{ opacity: 0, x: -12, filter: 'blur(4px)' }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="flex-1 overflow-y-auto p-3.5 space-y-4"
              >
                {/* Active Asset Summary */}
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white/[0.05] border border-white/[0.08] flex items-center justify-center shrink-0 overflow-hidden">
                    {activeAsset?.previewImageUrl ? (
                      <img src={activeAsset.previewImageUrl} alt={activeAsset.name} className="w-full h-full object-cover" />
                    ) : (
                      <Box className="w-4 h-4 text-zinc-400" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-white truncate">
                      {activeAsset ? activeAsset.name : 'No Asset Selected'}
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate">
                      {activeAsset ? `${formatBytes(activeAsset.byteSize)} · ${activeAsset.engine}` : 'Select or generate a model first'}
                    </div>
                  </div>
                </div>

                {/* Free Multi-Format Export */}
                <section className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-zinc-400">Free Multi-Format Export</span>
                    <span className="rounded-md bg-emerald-500/15 border border-emerald-500/25 px-1.5 py-0.5 text-[10px] font-mono text-emerald-300">
                      0 cr Forever
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <a
                      href={activeAsset ? `/api/assets/${activeAsset.id}/download` : '#'}
                      onClick={(e) => {
                        if (!activeAsset) {
                          e.preventDefault();
                          notify('err', 'ยังไม่มีโมเดลให้ดาวน์โหลด');
                        }
                      }}
                      className="flex flex-col items-start gap-1 rounded-xl bg-[#CCFF00] hover:bg-[#D9FF4D] p-3 text-zinc-950 transition"
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-xs font-bold">.GLB</span>
                        <Download className="w-3.5 h-3.5" />
                      </div>
                      <span className="text-[10px] text-zinc-800">Web / PBR Standard</span>
                    </a>

                    <button
                      onClick={handleExportObj}
                      className="flex flex-col items-start gap-1 rounded-xl border border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.07] p-3 text-white transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-xs font-semibold">.OBJ</span>
                        <Download className="w-3.5 h-3.5 text-zinc-400" />
                      </div>
                      <span className="text-[10px] text-zinc-500">Universal Mesh</span>
                    </button>

                    <a
                      href={activeAsset ? `/api/assets/${activeAsset.id}/download/stl` : '#'}
                      onClick={(e) => {
                        if (!activeAsset) {
                          e.preventDefault();
                          notify('err', 'ยังไม่มีโมเดลให้แปลงเป็น .STL');
                        }
                      }}
                      className="flex flex-col items-start gap-1 rounded-xl border border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.07] p-3 text-white transition"
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-xs font-semibold">.STL</span>
                        <Download className="w-3.5 h-3.5 text-zinc-400" />
                      </div>
                      <span className="text-[10px] text-zinc-500">3D Print Ready</span>
                    </a>

                    <button
                      onClick={handleExportFbx}
                      disabled={!activeAsset || exportingFbx}
                      className="flex flex-col items-start gap-1 rounded-xl border border-white/[0.1] bg-white/[0.03] hover:bg-white/[0.07] p-3 text-white disabled:opacity-35 transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between w-full">
                        <span className="text-xs font-semibold">{exportingFbx ? 'Exporting…' : '.FBX'}</span>
                        <Download className="w-3.5 h-3.5 text-zinc-400" />
                      </div>
                      <span className="text-[10px] text-zinc-500">Game Engine (Blender)</span>
                    </button>
                  </div>

                  <button
                    onClick={() => handleShareAsset(activeAsset)}
                    disabled={!activeAsset}
                    className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.08] py-2 text-xs font-medium text-zinc-200 disabled:opacity-35 transition cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" /> Copy Public 3D Share Link
                  </button>
                </section>

                {/* Blender Pro Bridge */}
                <section className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3.5 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-zinc-200">Blender Pro Bridge</span>
                    <span className="font-mono text-[10px] text-zinc-500">
                      {config.blenderHost}:{config.blenderPort}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <ToggleSwitch checked={blenderStudio} onChange={setBlenderStudio} label="Cycles Studio Lighting" />
                    <ToggleSwitch checked={blenderPbr} onChange={setBlenderPbr} label="PBR Clearcoat Polish" />
                    <ToggleSwitch checked={blenderAutoRig} onChange={setBlenderAutoRig} label="1-Click Humanoid Auto-Rig" />
                  </div>

                  <button
                    onClick={handleSendToBlender}
                    disabled={!activeAsset || sendingBlender}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#CCFF00] hover:bg-[#D9FF4D] py-2.5 text-xs font-bold text-zinc-950 disabled:opacity-35 transition cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {sendingBlender ? 'Sending to Blender…' : 'Send to Blender'}
                  </button>

                  {activeAsset && (
                    <div className="grid grid-cols-2 gap-1.5 pt-1">
                      <a
                        href={`/api/blender/script/${activeAsset.id}`}
                        className="flex items-center justify-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.06] py-1.5 text-[10px] text-zinc-300 transition"
                      >
                        <FileCode2 className="w-3 h-3" /> Import .py
                      </a>
                      <a
                        href={`/api/blender/script/${activeAsset.id}?rig=1`}
                        className="flex items-center justify-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.06] py-1.5 text-[10px] text-zinc-300 transition"
                      >
                        <FileCode2 className="w-3 h-3" /> Import + Rig .py
                      </a>
                    </div>
                  )}
                </section>
              </motion.div>
            )}
            </AnimatePresence>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>

      {/* ============================================================
          LAYER 3: RIGHT FLOATING ASSET LIBRARY & MESH TELEMETRY (Framer Motion Spring Slide)
      ============================================================ */}
      <AnimatePresence>
        {rightDrawerOpen && (
          <motion.aside
            key="right-assets-drawer"
            initial={{ opacity: 0, x: 36, scale: 0.95, filter: 'blur(10px)' }}
            animate={{ opacity: 1, x: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, x: 30, scale: 0.96, filter: 'blur(8px)' }}
            transition={{ type: 'spring', stiffness: 360, damping: 30, mass: 0.85 }}
            className="pointer-events-auto absolute top-[66px] bottom-3 right-3 z-20 w-[276px] max-w-[calc(100vw-24px)] glass-panel rounded-2xl flex flex-col overflow-hidden origin-right"
          >
          <div className="px-3.5 py-3 border-b border-white/[0.07] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Layers className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span className="text-[12px] font-semibold text-white truncate">Assets</span>
              <span className="rounded-md bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-mono text-zinc-400">
                {filteredAssets.length}
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setAssetViewMode((v) => (v === 'list' ? 'grid' : 'list'))}
                className="rounded-lg p-1 text-zinc-400 hover:bg-white/[0.08] hover:text-white transition cursor-pointer"
                title={assetViewMode === 'list' ? 'Switch to Grid View' : 'Switch to List View'}
              >
                {assetViewMode === 'list' ? <LayoutGrid className="w-3.5 h-3.5" /> : <List className="w-3.5 h-3.5" />}
              </button>
              <button
                onClick={() => glbImportRef.current?.click()}
                className="rounded-lg px-2 py-1 text-[11px] text-zinc-300 hover:bg-white/[0.07] hover:text-white transition cursor-pointer"
                title="Import .GLB"
              >
                + GLB
              </button>
              <button
                onClick={() => setRightDrawerOpen(false)}
                className="rounded-lg p-1 text-zinc-500 hover:bg-white/[0.07] hover:text-zinc-200 transition cursor-pointer"
                title="Collapse Assets"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Search & Category Filter Tabs */}
          <div className="px-3 pt-2.5 pb-1.5 space-y-2 shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={assetSearch}
                onChange={(e) => setAssetSearch(e.target.value)}
                placeholder="ค้นหาโมเดลหรือ Prompt…"
                className="w-full rounded-xl border border-white/[0.08] bg-white/[0.04] pl-8 pr-3 py-1.5 text-[11px] text-white placeholder:text-zinc-500 focus:border-[#CCFF00]/40 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-4 gap-1 rounded-xl bg-white/[0.03] p-0.5 border border-white/[0.06]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'starred', label: '★' },
                  { id: 'text', label: 'Text' },
                  { id: 'image', label: 'Img' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  onClick={() => setAssetFilter(f.id)}
                  className={`rounded-lg py-1 text-[10px] font-medium transition cursor-pointer ${
                    assetFilter === f.id
                      ? 'bg-[#CCFF00] text-zinc-950 font-bold'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Asset Cards (List or 2-Col Grid) */}
          <div className="flex-1 overflow-y-auto px-3 py-2 space-y-2">
            {/* Live Generating Placeholder Card (Tripo-style) */}
            {activeJob && (activeJob.status === 'queued' || activeJob.status === 'processing') && (
              <div className="rounded-xl border border-[#CCFF00]/45 bg-gradient-to-br from-violet-500/[0.14] via-black/60 to-[#CCFF00]/[0.08] p-2.5 space-y-2 shadow-[0_0_24px_rgba(204,255,0,0.12)]">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 text-[11px] font-semibold text-white">
                    <Sparkles className="w-3.5 h-3.5 text-[#CCFF00] animate-pulse" />
                    Generating…
                  </span>
                  <span className="font-mono text-[10px] font-bold text-[#CCFF00]">{activeJob.progress}%</span>
                </div>
                <div className="h-1 w-full rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-violet-400 to-[#CCFF00] transition-all duration-300"
                    style={{ width: `${Math.max(8, activeJob.progress)}%` }}
                  />
                </div>
                <div className="text-[10px] text-zinc-400 truncate">{activeJob.stage}</div>
              </div>
            )}

            {filteredAssets.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/[0.1] p-6 text-center space-y-2 mt-2">
                <Box className="w-6 h-6 text-zinc-600 mx-auto" />
                <div className="text-xs font-medium text-zinc-400">
                  {assets.length === 0 ? 'ยังไม่มีโมเดลใน Workspace นี้' : 'ไม่พบโมเดลที่ตรงกับตัวกรอง'}
                </div>
                <p className="text-[11px] text-zinc-500 leading-relaxed">
                  พิมพ์ Prompt, อัปโหลดภาพ หรือ Import .GLB เพื่อเริ่มต้น
                </p>
              </div>
            ) : assetViewMode === 'grid' ? (
              <div className="grid grid-cols-2 gap-2">
                {filteredAssets.map((item) => {
                  const isSelected = activeAsset?.id === item.id;
                  const isStarred = starredIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      onClick={() => setActiveAsset(item)}
                      className={`group relative rounded-xl border p-2 cursor-pointer transition flex flex-col gap-1.5 ${
                        isSelected
                          ? 'border-[#CCFF00]/55 bg-[#CCFF00]/[0.08]'
                          : 'border-white/[0.07] bg-white/[0.03] hover:border-white/[0.18]'
                      }`}
                    >
                      <div className="aspect-square w-full rounded-lg bg-black/45 border border-white/[0.08] overflow-hidden flex items-center justify-center relative">
                        {item.previewImageUrl ? (
                          <img src={item.previewImageUrl} alt={item.name} className="w-full h-full object-cover" />
                        ) : (
                          <Box className="w-6 h-6 text-zinc-500" />
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleStarAsset(item.id);
                          }}
                          className={`absolute top-1.5 right-1.5 rounded-md p-1 backdrop-blur-md transition ${
                            isStarred ? 'bg-black/70 text-[#CCFF00]' : 'opacity-0 group-hover:opacity-100 bg-black/60 text-zinc-300 hover:text-white'
                          }`}
                          title="Favorite"
                        >
                          <Star className={`w-3 h-3 ${isStarred ? 'fill-[#CCFF00]' : ''}`} />
                        </button>
                      </div>
                      <div className="truncate text-[11px] font-medium text-white">{item.name}</div>
                      <div className="text-[9px] font-mono text-zinc-400 truncate">{formatBytes(item.byteSize)}</div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-1.5">
                {filteredAssets.map((item) => {
                  const isSelected = activeAsset?.id === item.id;
                  const isStarred = starredIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      onClick={() => setActiveAsset(item)}
                      className={`group flex items-center gap-2.5 rounded-xl border p-2 cursor-pointer transition ${
                        isSelected
                          ? 'border-[#CCFF00]/45 bg-[#CCFF00]/[0.07]'
                          : 'border-white/[0.06] bg-white/[0.025] hover:border-white/[0.16] hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="w-11 h-11 shrink-0 rounded-lg bg-black/45 border border-white/[0.08] overflow-hidden flex items-center justify-center">
                        {item.previewImageUrl ? (
                          <img src={item.previewImageUrl} alt={item.name} className="w-full h-full object-cover" />
                        ) : (
                          <Box className="w-4 h-4 text-zinc-400" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="truncate text-xs font-medium text-white">{item.name}</div>
                        <div className="truncate text-[10px] text-zinc-400 mt-0.5">
                          {item.prompt ? `"${item.prompt}"` : item.engine}
                        </div>
                        <div className="text-[10px] font-mono text-zinc-500 mt-0.5">
                          {formatBytes(item.byteSize)} {item.createdBy ? `· ${item.createdBy}` : ''}
                        </div>
                      </div>
                      <div className="flex flex-col gap-0.5">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleStarAsset(item.id);
                          }}
                          className={`rounded-md p-1 transition ${
                            isStarred
                              ? 'text-[#CCFF00]'
                              : 'opacity-0 group-hover:opacity-100 text-zinc-400 hover:bg-white/[0.1] hover:text-white'
                          }`}
                          title="Favorite"
                        >
                          <Star className={`w-3 h-3 ${isStarred ? 'fill-[#CCFF00]' : ''}`} />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteAsset(item.id);
                          }}
                          className="opacity-0 group-hover:opacity-100 rounded-md p-1 text-zinc-500 hover:bg-rose-500/20 hover:text-rose-400 transition"
                          title="Delete Asset"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Mesh Telemetry Footer */}
          <div className="p-3 border-t border-white/[0.07] bg-black/25 shrink-0 space-y-2">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-zinc-500 font-medium">
              <span className="flex items-center gap-1">
                <Eye className="w-3 h-3" /> Mesh Inspector
              </span>
              <span className="font-mono text-zinc-400">{meshStats.materials} mat</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px] font-mono">
              <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] px-2 py-1.5">
                <div className="text-[9px] text-zinc-500 uppercase">Vertices</div>
                <div className="text-zinc-200">{meshStats.vertices.toLocaleString()}</div>
              </div>
              <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] px-2 py-1.5">
                <div className="text-[9px] text-zinc-500 uppercase">Triangles</div>
                <div className="text-zinc-200">{meshStats.triangles.toLocaleString()}</div>
              </div>
            </div>
            <div className="rounded-lg bg-white/[0.03] border border-white/[0.06] px-2.5 py-1 flex items-center justify-between text-[10px] font-mono">
              <span className="text-zinc-500">BOUNDS</span>
              <span className="text-zinc-300">{meshStats.sizeText}</span>
            </div>
          </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* ============================================================
          LAYER 4: FLOATING BOTTOM VIEWPORT PILL TOOLBAR (Collision-Free Dynamic Center)
      ============================================================ */}
      <div
        className={`pointer-events-none absolute bottom-3.5 z-20 flex justify-center px-2 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          leftDrawerOpen ? 'left-[400px]' : 'left-[76px]'
        } ${rightDrawerOpen ? 'right-[296px]' : 'right-3'}`}
      >
        <div className="pointer-events-auto glass-pill rounded-2xl px-2 py-1.5 flex items-center gap-1 max-w-full overflow-x-auto no-scrollbar">
        {/* Shading Modes + 3D Particle Reconstruction */}
        <div className="flex items-center gap-0.5">
          {(
            [
              { id: 'pbr', label: 'PBR' },
              { id: 'particles', label: 'Particles' },
              { id: 'clay', label: 'Clay' },
              { id: 'wireframe', label: 'Wire' },
              { id: 'normals', label: 'Norm' },
            ] as { id: ShadingMode; label: string }[]
          ).map((mode) => (
            <button
              key={mode.id}
              onClick={() => setShading(mode.id)}
              className={`relative rounded-xl px-2.5 py-1 text-[11px] font-medium transition cursor-pointer ${
                shading === mode.id
                  ? 'text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:bg-white/[0.07] hover:text-white'
              }`}
            >
              {shading === mode.id && (
                <motion.span
                  layoutId="dockShadingPill"
                  transition={{ type: 'spring', stiffness: 440, damping: 30 }}
                  className={`absolute inset-0 rounded-xl ${
                    mode.id === 'particles'
                      ? 'bg-gradient-to-r from-[#CCFF00] to-violet-400 shadow-[0_0_16px_rgba(204,255,0,0.45)]'
                      : 'bg-white shadow-sm'
                  }`}
                />
              )}
              <span className="relative z-10">{mode.label}</span>
            </button>
          ))}
        </div>

        <button
          onClick={() => viewportRef.current?.triggerParticleReconstruction()}
          className="flex items-center gap-1 rounded-xl border border-[#CCFF00]/35 bg-[#CCFF00]/12 hover:bg-[#CCFF00]/22 px-2.5 py-1 text-[11px] font-semibold text-[#CCFF00] transition cursor-pointer shrink-0"
          title="Replay 52,000-Particle Reconstruction on current 3D model"
        >
          <Sparkles className="w-3 h-3 text-[#CCFF00]" />
          <span>Reconstruct</span>
        </button>

        <div className="h-4 w-px bg-white/10 mx-1 shrink-0" />

        {/* Camera Presets */}
        <div className="hidden md:flex items-center gap-0.5">
          {(
            [
              { id: 'front', label: 'Front' },
              { id: 'side', label: 'Side' },
              { id: 'back', label: 'Back' },
              { id: 'three_quarter', label: '3/4' },
            ] as { id: CameraPreset; label: string }[]
          ).map((cam) => (
            <button
              key={cam.id}
              onClick={() => viewportRef.current?.setCameraPreset(cam.id)}
              className="rounded-xl px-2 py-1 text-[11px] font-medium text-zinc-400 hover:bg-white/[0.07] hover:text-white transition cursor-pointer"
            >
              {cam.label}
            </button>
          ))}
          <button
            onClick={() => viewportRef.current?.setCameraPreset('reset')}
            className="rounded-xl p-1 text-zinc-400 hover:bg-white/[0.07] hover:text-white transition cursor-pointer"
            title="Reset Camera"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="hidden md:block h-4 w-px bg-white/10 mx-1 shrink-0" />

        {/* Motion / Animation */}
        <button
          onClick={() =>
            setMotionMode((m) =>
              m === 'off'
                ? animClips.length > 0
                  ? 'clip'
                  : 'idle_breath'
                : m === 'clip'
                  ? 'idle_breath'
                  : m === 'idle_breath'
                    ? 'holo_float'
                    : 'off',
            )
          }
          className={`flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-medium transition cursor-pointer shrink-0 ${
            motionMode !== 'off'
              ? 'bg-white/[0.14] text-white border border-white/20'
              : 'text-zinc-400 hover:bg-white/[0.07] hover:text-white'
          }`}
          title="Cycle Animation / Showcase Motion"
        >
          <Play className="w-3 h-3" />
          <span>
            {motionMode === 'off'
              ? 'Motion'
              : motionMode === 'clip'
                ? animClips[activeClipIndex] || 'Clip'
                : motionMode === 'idle_breath'
                  ? 'Idle'
                  : 'Float'}
          </span>
        </button>

        {animClips.length > 1 && (
          <select
            value={activeClipIndex}
            onChange={(e) => {
              setActiveClipIndex(Number(e.target.value));
              setMotionMode('clip');
            }}
            className="rounded-xl border border-white/[0.1] bg-black/50 px-2 py-1 text-[11px] text-zinc-200 focus:border-[#CCFF00]/50 focus:outline-none max-w-[115px] cursor-pointer shrink-0"
            title="Switch Embedded Animation Clip"
          >
            {animClips.map((name, idx) => (
              <option key={`${name}-${idx}`} value={idx}>
                {name}
              </option>
            ))}
          </select>
        )}

        {/* Auto-Rotate */}
        <button
          onClick={() => setAutoRotate((v) => !v)}
          className={`flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-medium transition cursor-pointer shrink-0 ${
            autoRotate
              ? 'bg-white/[0.12] text-white'
              : 'text-zinc-400 hover:bg-white/[0.07] hover:text-white'
          }`}
          title="Toggle Turntable Spin"
        >
          <RotateCw className="w-3 h-3" />
          <span>Spin</span>
        </button>

        {/* Backdrop Cycle */}
        <button
          onClick={() =>
            setBackdrop((b) => (b === 'dark' ? 'light_gray' : b === 'light_gray' ? 'blueprint' : 'dark'))
          }
          className="flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-medium text-zinc-400 hover:bg-white/[0.07] hover:text-white transition cursor-pointer shrink-0"
          title="Cycle Studio Backdrop (Obsidian / Studio Gray / Blueprint)"
        >
          <Grid3X3 className="w-3 h-3" />
          <span>{backdrop === 'dark' ? 'Dark' : backdrop === 'light_gray' ? 'Light' : 'Grid'}</span>
        </button>

        {/* 1-Click PNG Render Snapshot */}
        <button
          onClick={handleCapturePng}
          className="flex items-center gap-1 rounded-xl px-2 py-1 text-[11px] font-medium text-zinc-400 hover:bg-white/[0.07] hover:text-white transition cursor-pointer shrink-0"
          title="Capture Studio PNG Screenshot"
        >
          <Camera className="w-3.5 h-3.5" />
        </button>
        </div>
      </div>

      {/* ============================================================
          TOAST NOTIFICATION
      ============================================================ */}
      {toast && (
        <div
          className={`animate-toast-in fixed top-[68px] left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium shadow-2xl backdrop-blur-xl ${
            toast.type === 'ok'
              ? 'border-emerald-500/35 bg-[#0e1714]/90 text-emerald-200'
              : 'border-rose-500/35 bg-[#1b1012]/90 text-rose-200'
          }`}
        >
          {toast.type === 'ok' ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}

      {/* ============================================================
          MODALS
      ============================================================ */}
      {settingsOpen && (
        <SettingsModal config={config} onSave={handleSaveConfig} onClose={() => setSettingsOpen(false)} />
      )}

      {teamModalEl}

      {billingOpen && (
        <BillingModal
          token={token}
          onBalanceChange={setCreditBalance}
          onClose={() => setBillingOpen(false)}
        />
      )}
    </div>
    </MotionConfig>
  );
}
