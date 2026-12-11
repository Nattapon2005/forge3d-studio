import { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OBJExporter } from 'three/examples/jsm/exporters/OBJExporter.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { sampleObject3DParticles } from '../lib/particleShapes';
import type { BackdropTheme, CameraPreset, LightingPreset, MeshStats, MotionMode, PbrTweaks, ShadingMode } from '../types';

export interface Viewport3DHandle {
  setCameraPreset: (preset: CameraPreset) => void;
  exportObjText: () => string | null;
  triggerParticleReconstruction: () => void;
  capturePngDataUrl: () => string | null;
}

interface Viewport3DProps {
  modelUrl: string | null;
  shading: ShadingMode;
  backdrop: BackdropTheme;
  lightingPreset?: LightingPreset;
  lightRotation?: number;
  envIntensity?: number;
  showGrid?: boolean;
  autoRotate: boolean;
  motionMode?: MotionMode;
  activeClipIndex?: number;
  pbr: PbrTweaks;
  onStatsChange: (stats: MeshStats) => void;
  onLoadingChange?: (loading: boolean) => void;
  onAnimationClips?: (clipNames: string[]) => void;
}

const LIGHTING_PRESETS: Record<
  LightingPreset,
  { hemiSky: number; hemiGround: number; key: number; keyInt: number; fill: number; fillInt: number; rim: number; rimInt: number }
> = {
  acid_cyber: { hemiSky: 0xede9fe, hemiGround: 0x121118, key: 0xffffff, keyInt: 1.85, fill: 0xecfccb, fillInt: 0.85, rim: 0xa78bfa, rimInt: 1.75 },
  studio_softbox: { hemiSky: 0xf8fafc, hemiGround: 0x18181b, key: 0xffffff, keyInt: 2.1, fill: 0xe2e8f0, fillInt: 1.05, rim: 0xf1f5f9, rimInt: 1.2 },
  sunset_gold: { hemiSky: 0xfef3c7, hemiGround: 0x1e1b4b, key: 0xfbbf24, keyInt: 2.25, fill: 0xfda4af, fillInt: 0.9, rim: 0x818cf8, rimInt: 1.6 },
  neon_tokyo: { hemiSky: 0xe0f2fe, hemiGround: 0x1f0a2b, key: 0x38bdf8, keyInt: 1.8, fill: 0xf472b6, fillInt: 1.35, rim: 0xc084fc, rimInt: 1.9 },
  daylight: { hemiSky: 0xffffff, hemiGround: 0x64748b, key: 0xfffbeb, keyInt: 2.4, fill: 0xbae6fd, fillInt: 1.2, rim: 0xffffff, rimInt: 0.9 },
};

const BACKDROP_COLORS: Record<BackdropTheme, { bg: number; grid1: number; grid2: number }> = {
  dark: { bg: 0x060609, grid1: 0x262336, grid2: 0x13121c },
  light_gray: { bg: 0xd9d9de, grid1: 0xa7a7b3, grid2: 0xc2c2cc },
  blueprint: { bg: 0x0d0919, grid1: 0x4c1d95, grid2: 0x1f113d },
};

const MESH_PARTICLE_VERT = /* glsl */ `
  attribute vec3 aScatter;
  attribute vec3 aColor;
  attribute vec3 aRandom;

  uniform float uTime;
  uniform float uAssembly;
  uniform float uPointScale;
  uniform float uOpacity;

  varying vec3 vColor;
  varying float vAlpha;

  float easeInOutCubic(float t) {
    return t < 0.5 ? 4.0 * t * t * t : 1.0 - pow(-2.0 * t + 2.0, 3.0) / 2.0;
  }

  vec3 rotateY(vec3 v, float angle) {
    float c = cos(angle);
    float s = sin(angle);
    return vec3(v.x * c + v.z * s, v.y, -v.x * s + v.z * c);
  }

  void main() {
    float delay = aRandom.x * 0.36;
    float localA = clamp((uAssembly - delay) / (1.0 - 0.36), 0.0, 1.0);
    float a = easeInOutCubic(localA);

    vec3 centeredScatter = rotateY(aScatter - vec3(0.0, 0.9, 0.0), (1.0 - a) * 2.8 + uTime * 0.25) + vec3(0.0, 0.9, 0.0);
    vec3 pos = mix(centeredScatter, position, a);

    // Spiral arc while particles converge onto the .GLB surface
    float arc = sin(localA * 3.14159265);
    pos.x += sin(uTime * 2.4 + aRandom.y * 20.0) * (0.005 + arc * 0.14);
    pos.y += cos(uTime * 2.1 + aRandom.x * 20.0) * (0.005 + arc * 0.14);
    pos.z += sin(uTime * 2.0 + aRandom.z * 20.0) * (0.005 + arc * 0.14);

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float dist = max(0.8, -mvPos.z);
    gl_PointSize = clamp((uPointScale * (0.7 + aRandom.z * 0.85) * (1.0 + arc * 0.7)) / dist, 1.2, 13.0);

    float shimmer = 0.86 + 0.22 * sin(uTime * 3.0 + aRandom.x * 30.0);
    vColor = aColor * shimmer + vec3(0.80, 1.0, 0.15) * arc * 0.42;
    vAlpha = uOpacity * (0.62 + 0.38 * a);
  }
`;

const MESH_PARTICLE_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float core = smoothstep(0.24, 0.0, d);
    float halo = pow(1.0 - d * 2.0, 2.2);
    float strength = halo * 0.72 + core * 0.95;

    gl_FragColor = vec4(vColor + vec3(0.3, 0.45, 0.6) * core * 0.4, strength * vAlpha);
  }
`;

export const Viewport3D = forwardRef<Viewport3DHandle, Viewport3DProps>(function Viewport3D(
  {
    modelUrl,
    shading,
    backdrop,
    lightingPreset = 'acid_cyber',
    lightRotation = 0,
    envIntensity = 0.92,
    showGrid = true,
    autoRotate,
    motionMode = 'off',
    activeClipIndex = 0,
    pbr,
    onStatsChange,
    onLoadingChange,
    onAnimationClips,
  },
  ref,
) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const gridRef = useRef<THREE.GridHelper | null>(null);
  const lightRigRef = useRef<{
    group: THREE.Group;
    hemi: THREE.HemisphereLight;
    key: THREE.DirectionalLight;
    fill: THREE.DirectionalLight;
    rim: THREE.DirectionalLight;
  } | null>(null);
  const modelGroupRef = useRef<THREE.Group | null>(null);
  const particlePointsRef = useRef<THREE.Points | null>(null);
  const particleUniformsRef = useRef<{
    uTime: { value: number };
    uAssembly: { value: number };
    uPointScale: { value: number };
    uOpacity: { value: number };
  } | null>(null);

  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const clipsRef = useRef<THREE.AnimationClip[]>([]);
  const originalMatsRef = useRef<Map<THREE.Mesh, THREE.Material | THREE.Material[]>>(new Map());
  const sharedOverrideMatsRef = useRef<{
    clay: THREE.MeshStandardMaterial;
    wire: THREE.MeshBasicMaterial;
    norm: THREE.MeshNormalMaterial;
  } | null>(null);

  const autoRotateRef = useRef(autoRotate);
  const motionModeRef = useRef<MotionMode>(motionMode);
  const shadingRef = useRef<ShadingMode>(shading);
  const reconstructStateRef = useRef<{ active: boolean; progress: number }>({ active: false, progress: 1 });

  autoRotateRef.current = autoRotate;
  motionModeRef.current = motionMode;
  shadingRef.current = shading;

  const rebuildMeshParticleCloud = () => {
    const scene = sceneRef.current;
    const grp = modelGroupRef.current;
    if (!scene || !grp) return;

    if (particlePointsRef.current) {
      grp.remove(particlePointsRef.current);
      particlePointsRef.current.geometry.dispose();
      (particlePointsRef.current.material as THREE.Material).dispose();
      particlePointsRef.current = null;
      particleUniformsRef.current = null;
    }

    const PARTICLE_COUNT = 64000;
    const sampled = sampleObject3DParticles(grp, PARTICLE_COUNT);
    const scatter = new Float32Array(PARTICLE_COUNT * 3);
    const randoms = new Float32Array(PARTICLE_COUNT * 3);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const rad = 1.6 + Math.random() * 2.8;
      const i3 = i * 3;
      scatter[i3] = Math.sin(phi) * Math.cos(theta) * rad;
      scatter[i3 + 1] = 0.9 + Math.cos(phi) * rad * 0.85;
      scatter[i3 + 2] = Math.sin(phi) * Math.sin(theta) * rad;

      randoms[i3] = Math.random();
      randoms[i3 + 1] = Math.random();
      randoms[i3 + 2] = Math.random();
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(sampled.positions, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(sampled.colors, 3));
    geo.setAttribute('aScatter', new THREE.BufferAttribute(scatter, 3));
    geo.setAttribute('aRandom', new THREE.BufferAttribute(randoms, 3));

    const dpr = Math.min(window.devicePixelRatio, 2);
    const uniforms = {
      uTime: { value: 0 },
      uAssembly: { value: 0 },
      uPointScale: { value: 11.5 * dpr },
      uOpacity: { value: 1.0 },
    };

    const mat = new THREE.ShaderMaterial({
      vertexShader: MESH_PARTICLE_VERT,
      fragmentShader: MESH_PARTICLE_FRAG,
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const pts = new THREE.Points(geo, mat);
    pts.name = '__Forge3D_ParticleCloud__';
    pts.visible = false;
    grp.add(pts);

    particlePointsRef.current = pts;
    particleUniformsRef.current = uniforms;
  };

  useImperativeHandle(ref, () => ({
    setCameraPreset(preset: CameraPreset) {
      const cam = cameraRef.current;
      const ctrl = controlsRef.current;
      if (!cam || !ctrl) return;
      ctrl.target.set(0, 0.9, 0);
      const map: Record<CameraPreset, [number, number, number]> = {
        front: [0, 0.95, 2.85],
        side: [2.85, 0.95, 0],
        back: [0, 0.95, -2.85],
        three_quarter: [1.95, 1.25, 2.25],
        reset: [1.5, 1.15, 2.55],
      };
      const [x, y, z] = map[preset];
      cam.position.set(x, y, z);
      ctrl.update();
    },
    exportObjText() {
      const grp = modelGroupRef.current;
      if (!grp || grp.children.length === 0) return null;
      const prevVis = particlePointsRef.current?.visible ?? false;
      if (particlePointsRef.current) particlePointsRef.current.visible = false;
      const exporter = new OBJExporter();
      const res = exporter.parse(grp);
      if (particlePointsRef.current) particlePointsRef.current.visible = prevVis;
      return res;
    },
    triggerParticleReconstruction() {
      if (!particlePointsRef.current) rebuildMeshParticleCloud();
      reconstructStateRef.current = { active: true, progress: 0 };
    },
    capturePngDataUrl() {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (!renderer || !scene || !camera) return null;
      renderer.render(scene, camera);
      return renderer.domElement.toDataURL('image/png');
    },
  }));

  // Initialize Three.js Studio Scene
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(BACKDROP_COLORS.dark.bg);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(40, container.clientWidth / Math.max(1, container.clientHeight), 0.05, 100);
    camera.position.set(1.5, 1.15, 2.55);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // HDRI Studio Reflection Environment (RoomEnvironment PMREM — zero external HDR download!)
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.92;
    roomEnv.dispose();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.zoomSpeed = 0.85;
    controls.target.set(0, 0.9, 0);
    controls.minDistance = 0.6;
    controls.maxDistance = 10;
    controlsRef.current = controls;

    // Studio Lighting Rig (rotatable around 3D model in real time!)
    const lightGroup = new THREE.Group();
    scene.add(lightGroup);

    const hemi = new THREE.HemisphereLight(0xede9fe, 0x121118, 0.88);
    scene.add(hemi);

    const key = new THREE.DirectionalLight(0xffffff, 1.85);
    key.position.set(2.5, 4.4, 3.2);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.near = 0.5;
    key.shadow.camera.far = 14;
    key.shadow.camera.left = -2.4;
    key.shadow.camera.right = 2.4;
    key.shadow.camera.top = 2.6;
    key.shadow.camera.bottom = -1.6;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.02;
    key.shadow.radius = 3.5;
    lightGroup.add(key);

    const fill = new THREE.DirectionalLight(0xecfccb, 0.85);
    fill.position.set(-3.0, 2.4, 2.2);
    lightGroup.add(fill);

    const rim = new THREE.DirectionalLight(0xa78bfa, 1.75);
    rim.position.set(0.0, 2.8, -3.5);
    lightGroup.add(rim);

    lightRigRef.current = { group: lightGroup, hemi, key, fill, rim };

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 16),
      new THREE.ShadowMaterial({ opacity: 0.28 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const grid = new THREE.GridHelper(6, 24, BACKDROP_COLORS.dark.grid1, BACKDROP_COLORS.dark.grid2);
    grid.position.y = 0.001;
    scene.add(grid);
    gridRef.current = grid;

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);
    modelGroupRef.current = modelGroup;

    const ro = new ResizeObserver(() => {
      if (!container || !rendererRef.current || !cameraRef.current) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      cameraRef.current.aspect = w / h;
      cameraRef.current.updateProjectionMatrix();
      rendererRef.current.setSize(w, h);
    });
    ro.observe(container);

    const clock = new THREE.Clock();
    let elapsed = 0;
    let rafId = 0;

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.1);
      elapsed += dt;

      // Update GPU Mesh Particle Reconstruction wave
      const pts = particlePointsRef.current;
      const pUni = particleUniformsRef.current;
      const rs = reconstructStateRef.current;
      const isParticleMode = shadingRef.current === 'particles';

      if (pts && pUni) {
        pUni.uTime.value = elapsed;

        if (rs.active) {
          rs.progress = Math.min(1, rs.progress + dt * 0.42);
          pUni.uAssembly.value = rs.progress;
          pts.visible = true;

          if (isParticleMode) {
            pUni.uOpacity.value = 1.0;
            originalMatsRef.current.forEach((_m, mesh) => {
              mesh.visible = false;
            });
            if (rs.progress >= 1) rs.active = false;
          } else {
            // Smooth cross-fade: particles assemble 0 -> 0.82, then solidify into PBR mesh!
            const showSolid = rs.progress > 0.72;
            originalMatsRef.current.forEach((_m, mesh) => {
              mesh.visible = showSolid;
            });
            pUni.uOpacity.value = rs.progress > 0.78 ? Math.max(0, 1 - (rs.progress - 0.78) / 0.22) : 1.0;
            if (rs.progress >= 1) {
              rs.active = false;
              pts.visible = false;
            }
          }
        } else if (isParticleMode) {
          pts.visible = true;
          pUni.uAssembly.value = 1.0;
          pUni.uOpacity.value = 1.0;
          originalMatsRef.current.forEach((_m, mesh) => {
            mesh.visible = false;
          });
        } else {
          pts.visible = false;
          originalMatsRef.current.forEach((_m, mesh) => {
            mesh.visible = true;
          });
        }
      }

      // Real Skeletal AnimationMixer + Procedural Showcase Motion
      const mode = motionModeRef.current;
      if (mode === 'clip' && mixerRef.current) {
        mixerRef.current.update(dt);
        modelGroup.position.y = 0;
        modelGroup.scale.set(1, 1, 1);
      } else if (mode === 'idle_breath') {
        const s = 1.0 + 0.012 * Math.sin(elapsed * 2.4);
        modelGroup.scale.set(1.0 + 0.004 * Math.sin(elapsed * 2.4), s, 1.0 + 0.004 * Math.sin(elapsed * 2.4));
        modelGroup.position.y = 0;
      } else if (mode === 'holo_float') {
        modelGroup.scale.set(1, 1, 1);
        modelGroup.position.y = 0.07 + 0.055 * Math.sin(elapsed * 2.1);
      } else {
        modelGroup.position.y = 0;
        modelGroup.scale.set(1, 1, 1);
      }

      controls.autoRotate = autoRotateRef.current;
      controls.autoRotateSpeed = 1.4;
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      envRT.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (particlePointsRef.current) {
        particlePointsRef.current.geometry.dispose();
        (particlePointsRef.current.material as THREE.Material).dispose();
        particlePointsRef.current = null;
      }
      if (sharedOverrideMatsRef.current) {
        sharedOverrideMatsRef.current.clay.dispose();
        sharedOverrideMatsRef.current.wire.dispose();
        sharedOverrideMatsRef.current.norm.dispose();
        sharedOverrideMatsRef.current = null;
      }
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Switch active skeletal animation clip when requested
  useEffect(() => {
    const mixer = mixerRef.current;
    const clips = clipsRef.current;
    if (!mixer || clips.length === 0) return;
    mixer.stopAllAction();
    if (motionMode === 'clip') {
      const clip = clips[Math.min(activeClipIndex, clips.length - 1)];
      if (clip) mixer.clipAction(clip).reset().play();
    }
  }, [motionMode, activeClipIndex]);

  // Update Backdrop Theme
  useEffect(() => {
    const scene = sceneRef.current;
    if (!scene) return;
    const palette = BACKDROP_COLORS[backdrop];
    scene.background = new THREE.Color(palette.bg);
    if (gridRef.current) {
      scene.remove(gridRef.current);
      gridRef.current.dispose();
    }
    const g = new THREE.GridHelper(6, 24, palette.grid1, palette.grid2);
    g.position.y = 0.001;
    g.visible = showGrid;
    scene.add(g);
    gridRef.current = g;
  }, [backdrop]);

  // Update Studio Lighting Preset, Rotation, Environment Intensity & Grid Visibility
  useEffect(() => {
    const scene = sceneRef.current;
    const rig = lightRigRef.current;
    if (scene) {
      scene.environmentIntensity = envIntensity;
    }
    if (rig) {
      const cfg = LIGHTING_PRESETS[lightingPreset] || LIGHTING_PRESETS.acid_cyber;
      rig.hemi.color.setHex(cfg.hemiSky);
      rig.hemi.groundColor.setHex(cfg.hemiGround);
      rig.key.color.setHex(cfg.key);
      rig.key.intensity = cfg.keyInt;
      rig.fill.color.setHex(cfg.fill);
      rig.fill.intensity = cfg.fillInt;
      rig.rim.color.setHex(cfg.rim);
      rig.rim.intensity = cfg.rimInt;
      rig.group.rotation.y = (lightRotation * Math.PI) / 180;
    }
    if (gridRef.current) {
      gridRef.current.visible = showGrid;
    }
  }, [lightingPreset, lightRotation, envIntensity, showGrid]);

  // Load GLB Model + Embedded Animation Clips + Auto-build Particle Cloud
  useEffect(() => {
    const grp = modelGroupRef.current;
    if (!grp) return;

    while (grp.children.length > 0) grp.remove(grp.children[0]);
    if (particlePointsRef.current) {
      particlePointsRef.current.geometry.dispose();
      (particlePointsRef.current.material as THREE.Material).dispose();
      particlePointsRef.current = null;
      particleUniformsRef.current = null;
    }

    originalMatsRef.current.clear();
    mixerRef.current = null;
    clipsRef.current = [];
    onAnimationClips?.([]);

    const computeAndEmitStats = (root: THREE.Object3D) => {
      let vertices = 0;
      let triangles = 0;
      const matSet = new Set<string>();
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.castShadow = true;
          m.receiveShadow = true;
          originalMatsRef.current.set(m, m.material);
          const geo = m.geometry;
          const pos = geo.attributes.position;
          if (pos) vertices += pos.count;
          if (geo.index) triangles += geo.index.count / 3;
          else if (pos) triangles += pos.count / 3;
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((mt) => matSet.add(mt.uuid));
        }
      });
      const box = new THREE.Box3().setFromObject(root);
      const sz = new THREE.Vector3();
      box.getSize(sz);
      onStatsChange({
        vertices: Math.round(vertices),
        triangles: Math.round(triangles),
        materials: matSet.size,
        sizeText: `${sz.x.toFixed(2)} × ${sz.y.toFixed(2)} × ${sz.z.toFixed(2)} m`,
      });
    };

    if (!modelUrl) {
      const showcase = new THREE.Group();
      const coreMesh = new THREE.Mesh(
        new THREE.TorusKnotGeometry(0.36, 0.11, 160, 28),
        new THREE.MeshPhysicalMaterial({
          color: 0xe2e8f0,
          metalness: 0.15,
          roughness: 0.16,
          clearcoat: 1.0,
          clearcoatRoughness: 0.04,
        }),
      );
      coreMesh.position.y = 0.96;
      showcase.add(coreMesh);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.62, 0.012, 16, 80),
        new THREE.MeshStandardMaterial({
          color: 0xccff00,
          emissive: 0xa3e635,
          emissiveIntensity: 1.55,
          metalness: 0.82,
          roughness: 0.18,
        }),
      );
      ring.position.y = 0.96;
      ring.rotation.x = Math.PI * 0.36;
      showcase.add(ring);

      const ped = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.62, 0.04, 48),
        new THREE.MeshStandardMaterial({ color: 0x13111c, metalness: 0.78, roughness: 0.25 }),
      );
      ped.position.y = 0.025;
      showcase.add(ped);

      grp.add(showcase);
      computeAndEmitStats(showcase);
      rebuildMeshParticleCloud();
      reconstructStateRef.current = { active: true, progress: 0 };
      onLoadingChange?.(false);
      return;
    }

    let cancelled = false;
    onLoadingChange?.(true);
    const loader = new GLTFLoader();
    loader.load(
      modelUrl,
      (gltf) => {
        if (cancelled) return;
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        const maxDim = Math.max(size.y, size.x, size.z, 0.001);
        root.scale.setScalar(1.72 / maxDim);

        const box2 = new THREE.Box3().setFromObject(root);
        const center2 = new THREE.Vector3();
        box2.getCenter(center2);
        root.position.set(-center2.x, -box2.min.y, -center2.z);

        grp.add(root);

        if (gltf.animations && gltf.animations.length > 0) {
          const mixer = new THREE.AnimationMixer(root);
          mixerRef.current = mixer;
          clipsRef.current = gltf.animations;
          onAnimationClips?.(gltf.animations.map((c, i) => c.name || `Clip ${i + 1}`));
          if (motionModeRef.current === 'clip') {
            mixer.clipAction(gltf.animations[0]).play();
          }
        }

        computeAndEmitStats(root);
        // Automatically reconstruct newly loaded .GLB models from 52,000 luminous particles!
        rebuildMeshParticleCloud();
        reconstructStateRef.current = { active: true, progress: 0 };
        onLoadingChange?.(false);
      },
      undefined,
      (err) => {
        console.error('GLTF load error:', err);
        onLoadingChange?.(false);
      },
    );

    return () => {
      cancelled = true;
    };
  }, [modelUrl]);

  // Apply Shading & Live PBR Tweaks
  useEffect(() => {
    if (rendererRef.current) rendererRef.current.toneMappingExposure = pbr.exposure;

    if (shading === 'particles') {
      if (!particlePointsRef.current) rebuildMeshParticleCloud();
      reconstructStateRef.current = { active: true, progress: 0 };
      return;
    }

    if (!sharedOverrideMatsRef.current) {
      sharedOverrideMatsRef.current = {
        clay: new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.52, metalness: 0.04 }),
        wire: new THREE.MeshBasicMaterial({ color: 0xccff00, wireframe: true }),
        norm: new THREE.MeshNormalMaterial(),
      };
    }
    const { clay: clayMat, wire: wireMat, norm: normMat } = sharedOverrideMatsRef.current;

    originalMatsRef.current.forEach((origMat, mesh) => {
      if (shading === 'clay') mesh.material = clayMat;
      else if (shading === 'wireframe') mesh.material = wireMat;
      else if (shading === 'normals') mesh.material = normMat;
      else {
        mesh.material = origMat;
        const mats = Array.isArray(origMat) ? origMat : [origMat];
        mats.forEach((m) => {
          const std = m as THREE.MeshStandardMaterial;
          if (std && typeof std.roughness === 'number') {
            if (std.userData._baseRoughness === undefined) {
              std.userData._baseRoughness = std.roughness;
              std.userData._baseMetalness = std.metalness ?? 0;
              std.userData._baseEmissive = std.emissiveIntensity ?? 1;
            }
            std.roughness = THREE.MathUtils.clamp(std.userData._baseRoughness + pbr.roughnessOffset, 0.02, 1.0);
            std.metalness = THREE.MathUtils.clamp(std.userData._baseMetalness + pbr.metallicOffset, 0.0, 1.0);
            if (std.emissiveIntensity !== undefined) {
              std.emissiveIntensity = Math.max(0, std.userData._baseEmissive * pbr.emissiveBoost);
            }
            std.needsUpdate = true;
          }
        });
      }
    });
  }, [shading, pbr, modelUrl]);

  return <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />;
});
