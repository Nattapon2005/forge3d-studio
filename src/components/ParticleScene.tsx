import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  getParticleShapeCloud,
  sampleObject3DParticles,
  type ParticleCloud,
  type ParticleShapeId,
} from '../lib/particleShapes';

interface ParticleSceneProps {
  shapeId: ParticleShapeId;
  particleCount: number;
  /** 0..1 continuous smooth scroll progress across the landing page */
  scrollProgressRef: React.MutableRefObject<number>;
  /** 0..1 reconstruction assembly amount (0 = cosmic nebula scatter, 1 = reconstructed 3D form) */
  assemblyTarget: number;
  /** 0..1 multi-part exploded disassembly amount for solid .GLB meshes */
  explodeAmount?: number;
  /** Increment to trigger an explode-and-reconstruct light wave */
  reconstructNonce: number;
  /** Enable interactive drag-to-orbit on canvas */
  interactiveOrbit: boolean;
  /** Optional real .GLB model URL for UV-sampled Particle-to-Solid PBR Reveal */
  customGlbUrl?: string | null;
  /** Cross-fade assembled particles into solid HDRI-lit PBR .GLB mesh */
  revealSolidPbr?: boolean;
  /** Optional callback for first-time GLB streaming state */
  onLoadingChange?: (loading: boolean) => void;
}

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 aTarget;
  attribute vec3 aFromColor;
  attribute vec3 aTargetColor;
  attribute vec3 aScatter;
  attribute vec3 aRandom;

  uniform float uTime;
  uniform float uMorph;
  uniform float uAssembly;
  uniform float uPointScale;
  uniform float uOpacity;
  uniform vec2 uMouse;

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
    // Staggered per-particle morph curve so particles stream in waves
    float delay = aRandom.x * 0.34;
    float localMorph = clamp((uMorph - delay) / (1.0 - 0.34), 0.0, 1.0);
    float m = easeInOutCubic(localMorph);

    // Base morphed position between previous and target 3D shape
    vec3 shapePos = mix(position, aTarget, m);

    // Organic vortex swirl during morph mid-flight
    float flightArc = sin(localMorph * 3.14159265);
    float swirlAngle = flightArc * (1.2 + aRandom.y * 1.4);
    shapePos = rotateY(shapePos, swirlAngle * 0.55);
    shapePos += normalize(aScatter + vec3(0.0001)) * flightArc * (0.28 + aRandom.z * 0.45);

    // Reconstruction from scattered cosmic light cloud -> locked 3D surface
    float asmDelay = aRandom.x * 0.38;
    float localAsm = clamp((uAssembly - asmDelay) / (1.0 - 0.38), 0.0, 1.0);
    float a = easeInOutCubic(localAsm);

    // Swirling nebula drift when disassembled
    vec3 scatterPos = rotateY(aScatter, uTime * (0.14 + aRandom.y * 0.16) + (1.0 - a) * 2.2);
    scatterPos.y += sin(uTime * 0.8 + aRandom.x * 12.0) * 0.18 * (1.0 - a);

    vec3 finalPos = mix(scatterPos, shapePos, a);

    // Subtle living harmonic breathing micro-motion when assembled
    float micro = 0.008 + (1.0 - a) * 0.04;
    finalPos.x += sin(uTime * 1.6 + aRandom.x * 24.0 + finalPos.y * 2.5) * micro;
    finalPos.y += cos(uTime * 1.4 + aRandom.y * 24.0 + finalPos.x * 2.5) * micro;
    finalPos.z += sin(uTime * 1.3 + aRandom.z * 24.0 + finalPos.z * 2.5) * micro;

    // Gentle cursor magnetic ripple
    vec3 mouseWorld = vec3(uMouse.x * 2.2, uMouse.y * 1.4, 0.4);
    vec3 toMouse = finalPos - mouseWorld;
    float dMouse = length(toMouse);
    float push = smoothstep(0.95, 0.0, dMouse) * 0.16;
    finalPos += normalize(toMouse + vec3(0.0001)) * push;

    vec4 mvPosition = modelViewMatrix * vec4(finalPos, 1.0);
    gl_Position = projectionMatrix * mvPosition;

    // Depth-attenuated luminous point size
    float sizeJitter = 0.65 + aRandom.z * 0.95;
    float flightBoost = 1.0 + flightArc * 0.65 + (1.0 - a) * 0.55;
    float dist = max(1.2, -mvPosition.z);
    gl_PointSize = clamp((uPointScale * sizeJitter * flightBoost) / dist, 1.1, 14.0);

    // Color blend + acid-lime / ultraviolet energy flare during reconstruction/morph
    vec3 baseCol = mix(aFromColor, aTargetColor, m);
    float shimmer = 0.88 + 0.22 * sin(uTime * 2.8 + aRandom.x * 30.0);
    vec3 energyFlare = mix(vec3(0.80, 1.0, 0.12), vec3(0.66, 0.55, 0.98), aRandom.y) * (flightArc * 0.36 + (1.0 - a) * 0.24);
    vColor = baseCol * shimmer + energyFlare;
    vAlpha = uOpacity * (0.55 + 0.45 * a) * (0.72 + 0.28 * aRandom.y);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Bright pinpoint core + soft bioluminescent halo
    float core = smoothstep(0.24, 0.0, d);
    float halo = pow(1.0 - d * 2.0, 2.2);
    float strength = halo * 0.72 + core * 0.95;

    vec3 col = vColor + vec3(0.35, 0.45, 0.55) * core * 0.5;
    gl_FragColor = vec4(col, strength * vAlpha);
  }
`;

export function ParticleScene({
  shapeId,
  particleCount,
  scrollProgressRef,
  assemblyTarget,
  explodeAmount = 0,
  reconstructNonce,
  interactiveOrbit,
  customGlbUrl = null,
  revealSolidPbr = true,
  onLoadingChange,
}: ParticleSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const currentShapeRef = useRef<ParticleShapeId>(shapeId);
  const assemblyTargetRef = useRef<number>(assemblyTarget);
  const explodeTargetRef = useRef<number>(explodeAmount);
  const interactiveRef = useRef<boolean>(interactiveOrbit);
  const revealSolidRef = useRef<boolean>(revealSolidPbr);
  const onLoadingChangeRef = useRef(onLoadingChange);

  // Refs to trigger morph / reconstruct / real GLB load without recreating WebGL context
  const apiRef = useRef<{
    morphTo: (nextId: ParticleShapeId) => void;
    morphToCloud: (cloud: ParticleCloud) => void;
    loadCustomGlb: (url: string | null) => void;
    triggerReconstruct: () => void;
    setOrbitEnabled: (enabled: boolean) => void;
  } | null>(null);

  assemblyTargetRef.current = assemblyTarget;
  explodeTargetRef.current = explodeAmount;
  interactiveRef.current = interactiveOrbit;
  revealSolidRef.current = revealSolidPbr;
  onLoadingChangeRef.current = onLoadingChange;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x060609, 0.085);

    const camera = new THREE.PerspectiveCamera(
      46,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      100,
    );
    camera.position.set(0.6, 0.35, 4.4);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x060609, 1);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;
    container.appendChild(renderer.domElement);

    // HDRI Studio Reflection Environment for photorealistic .GLB Solid PBR Reveal
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 1.18;
    roomEnv.dispose();

    // 3-Point Editorial Studio Lighting for solid .GLB reveal
    scene.add(new THREE.HemisphereLight(0xf5f3ff, 0x101018, 0.85));
    const keyLight = new THREE.DirectionalLight(0xfffaf2, 2.1);
    keyLight.position.set(3.2, 4.2, 3.6);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xa78bfa, 1.55);
    rimLight.position.set(-2.8, 2.4, -3.4);
    scene.add(rimLight);
    const acidFill = new THREE.DirectionalLight(0xd9f99d, 0.72);
    acidFill.position.set(2.4, -1.2, 2.2);
    scene.add(acidFill);

    // Container group for real .GLB mesh (synced with points transform!)
    const solidGroup = new THREE.Group();
    solidGroup.visible = false;
    scene.add(solidGroup);
    let hasSolidGlb = false;
    let activeGlbReqId = 0;

    interface ExplodePart {
      node: THREE.Object3D;
      basePos: THREE.Vector3;
      dir: THREE.Vector3;
    }
    interface CachedGlbEntry {
      root: THREE.Group;
      animations: THREE.AnimationClip[];
      cloud: ParticleCloud;
      explodeParts: ExplodePart[];
    }
    const glbCache = new Map<string, CachedGlbEntry>();
    let activeMixer: THREE.AnimationMixer | null = null;
    let activeExplodeParts: ExplodePart[] = [];
    let currentExplode = 0;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.06;
    controls.enableZoom = false; // Never hijack page mouse-wheel scrolling!
    controls.enablePan = false;
    controls.enabled = interactiveRef.current;

    // Build main GPU particle geometry
    const initialCloud = getParticleShapeCloud(currentShapeRef.current, particleCount);
    const geometry = new THREE.BufferGeometry();

    const fromPos = new Float32Array(initialCloud.positions);
    const targetPos = new Float32Array(initialCloud.positions);
    const fromCol = new Float32Array(initialCloud.colors);
    const targetCol = new Float32Array(initialCloud.colors);
    const scatterPos = new Float32Array(particleCount * 3);
    const randomAttr = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount; i++) {
      // Spherical nebula shell scatter distribution
      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(2 * v - 1);
      const rad = 2.4 + Math.pow(Math.random(), 0.65) * 4.8;
      const i3 = i * 3;
      scatterPos[i3] = Math.sin(phi) * Math.cos(theta) * rad;
      scatterPos[i3 + 1] = Math.cos(phi) * rad * 0.75;
      scatterPos[i3 + 2] = Math.sin(phi) * Math.sin(theta) * rad;

      randomAttr[i3] = Math.random();
      randomAttr[i3 + 1] = Math.random();
      randomAttr[i3 + 2] = Math.random();
    }

    const posAttr = new THREE.BufferAttribute(fromPos, 3);
    const tgtAttr = new THREE.BufferAttribute(targetPos, 3);
    const fColAttr = new THREE.BufferAttribute(fromCol, 3);
    const tColAttr = new THREE.BufferAttribute(targetCol, 3);

    geometry.setAttribute('position', posAttr);
    geometry.setAttribute('aTarget', tgtAttr);
    geometry.setAttribute('aFromColor', fColAttr);
    geometry.setAttribute('aTargetColor', tColAttr);
    geometry.setAttribute('aScatter', new THREE.BufferAttribute(scatterPos, 3));
    geometry.setAttribute('aRandom', new THREE.BufferAttribute(randomAttr, 3));

    const dpr = Math.min(window.devicePixelRatio, 2);
    const densityFactor = particleCount > 90000 ? 0.8 : particleCount > 45000 ? 1.0 : 1.2;

    const uniforms = {
      uTime: { value: 0 },
      uMorph: { value: 1 },
      uAssembly: { value: 0.0 }, // Start from cosmic particles -> smoothly reconstruct on load!
      uPointScale: { value: 13.5 * dpr * densityFactor },
      uOpacity: { value: 1.0 },
      uMouse: { value: new THREE.Vector2(99, 99) },
    };

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    // Subtle deep-space ambient dust field (2,200 micro particles)
    const starCount = 2200;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const i3 = i * 3;
      starPos[i3] = (Math.random() - 0.5) * 26;
      starPos[i3 + 1] = (Math.random() - 0.5) * 18;
      starPos[i3 + 2] = (Math.random() - 0.5) * 20 - 3;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xc4b5fd,
      size: 0.032,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    // Subtle holographic radial floor ring grid (Acid Lime)
    const ringGeo = new THREE.RingGeometry(1.45, 1.465, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xccff00,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
    });
    const floorRing = new THREE.Mesh(ringGeo, ringMat);
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = -1.25;
    scene.add(floorRing);

    // Internal morph state
    let morphProgress = 1;
    let currentAssembly = 0.0; // auto-assembles 0 -> 1 over first ~2.2s
    let reconstructingWave = true;

    const morphToCloud = (nextCloud: ParticleCloud) => {
      const prevArr = posAttr.array as Float32Array;
      const curTgt = tgtAttr.array as Float32Array;
      const prevCol = fColAttr.array as Float32Array;
      const curTgtCol = tColAttr.array as Float32Array;

      const m = Math.max(0, Math.min(1, morphProgress));
      for (let i = 0; i < prevArr.length; i++) {
        prevArr[i] = prevArr[i] + (curTgt[i] - prevArr[i]) * m;
        prevCol[i] = prevCol[i] + (curTgtCol[i] - prevCol[i]) * m;
      }
      posAttr.needsUpdate = true;
      fColAttr.needsUpdate = true;

      curTgt.set(nextCloud.positions);
      curTgtCol.set(nextCloud.colors);
      tgtAttr.needsUpdate = true;
      tColAttr.needsUpdate = true;

      morphProgress = 0;
    };

    const morphTo = (nextId: ParticleShapeId) => {
      if (nextId === currentShapeRef.current && !hasSolidGlb) return;
      currentShapeRef.current = nextId;
      morphToCloud(getParticleShapeCloud(nextId, particleCount));
    };

    const detachSolidGlb = () => {
      if (activeMixer) {
        activeMixer.stopAllAction();
        activeMixer = null;
      }
      for (const p of activeExplodeParts) {
        p.node.position.copy(p.basePos);
      }
      activeExplodeParts = [];
      while (solidGroup.children.length > 0) {
        solidGroup.remove(solidGroup.children[0]);
      }
      solidGroup.visible = false;
      hasSolidGlb = false;
    };

    const disposeObject3D = (root: THREE.Object3D) => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            if (!mat) continue;
            for (const val of Object.values(mat)) {
              if (val && typeof val === 'object' && 'isTexture' in val) {
                (val as THREE.Texture).dispose();
              }
            }
            mat.dispose();
          }
        }
      });
    };

    const activateCachedGlb = (entry: CachedGlbEntry, triggerWave: boolean) => {
      detachSolidGlb();
      solidGroup.add(entry.root);
      activeExplodeParts = entry.explodeParts;
      hasSolidGlb = true;

      if (entry.animations.length > 0 && !reducedMotion) {
        activeMixer = new THREE.AnimationMixer(entry.root);
        const preferred =
          entry.animations.find((c) => /walk|survey|idle/i.test(c.name)) ??
          entry.animations[0];
        const action = activeMixer.clipAction(preferred);
        action.play();
      }

      morphToCloud(entry.cloud);
      if (triggerWave) {
        currentAssembly = 0.0;
        reconstructingWave = true;
      }
    };

    const buildExplodeParts = (root: THREE.Group): ExplodePart[] => {
      root.updateMatrixWorld(true);
      const parts: ExplodePart[] = [];
      const rootBox = new THREE.Box3().setFromObject(root);
      const rootCenter = rootBox.getCenter(new THREE.Vector3());
      const invScale = 1 / Math.max(0.001, root.scale.x);

      let meshIdx = 0;
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          const mBox = new THREE.Box3().setFromObject(mesh);
          const mCenter = mBox.getCenter(new THREE.Vector3());
          const dir = mCenter.clone().sub(rootCenter);
          if (dir.lengthSq() < 0.0004) {
            // Fallback radial direction if centered
            const angle = meshIdx * 2.39996;
            dir.set(Math.cos(angle) * 0.45, 0.35 + (meshIdx % 3) * 0.18, Math.sin(angle) * 0.45);
          } else {
            dir.normalize();
          }
          parts.push({
            node: mesh,
            basePos: mesh.position.clone(),
            dir: dir.multiplyScalar(0.55 * invScale),
          });
          meshIdx += 1;
        }
      });
      return parts;
    };

    const gltfLoader = new GLTFLoader();

    const loadCustomGlb = (url: string | null) => {
      activeGlbReqId += 1;
      const myReq = activeGlbReqId;

      if (!url) {
        detachSolidGlb();
        onLoadingChangeRef.current?.(false);
        morphToCloud(getParticleShapeCloud(currentShapeRef.current, particleCount));
        return;
      }

      const cached = glbCache.get(url);
      if (cached) {
        onLoadingChangeRef.current?.(false);
        activateCachedGlb(cached, false);
        return;
      }

      onLoadingChangeRef.current?.(true);
      gltfLoader.load(
        url,
        (gltf) => {
          if (myReq !== activeGlbReqId) return;
          const root = gltf.scene;

          const box = new THREE.Box3().setFromObject(root);
          const sz = new THREE.Vector3();
          box.getSize(sz);
          const maxDim = Math.max(sz.x, sz.y, sz.z, 0.001);
          root.scale.setScalar(2.42 / maxDim);

          const box2 = new THREE.Box3().setFromObject(root);
          const center2 = new THREE.Vector3();
          box2.getCenter(center2);
          root.position.set(-center2.x, -center2.y, -center2.z);

          // Sample UV-textured surface particles BEFORE attaching to solidGroup
          const sampled = sampleObject3DParticles(root, particleCount);
          const explodeParts = buildExplodeParts(root);

          const entry: CachedGlbEntry = {
            root,
            animations: gltf.animations ?? [],
            cloud: sampled,
            explodeParts,
          };
          // Cache static asset URLs (skip blob URLs to avoid retaining dropped user files)
          if (!url.startsWith('blob:')) {
            glbCache.set(url, entry);
          }

          onLoadingChangeRef.current?.(false);
          activateCachedGlb(entry, true);
        },
        undefined,
        (err) => {
          if (myReq !== activeGlbReqId) return;
          console.error('Landing GLB load error:', err);
          onLoadingChangeRef.current?.(false);
          detachSolidGlb();
          morphToCloud(getParticleShapeCloud(currentShapeRef.current, particleCount));
        },
      );
    };

    const triggerReconstruct = () => {
      currentAssembly = 0.0;
      reconstructingWave = true;
    };

    apiRef.current = {
      morphTo,
      morphToCloud,
      loadCustomGlb,
      triggerReconstruct,
      setOrbitEnabled: (enabled) => {
        controls.enabled = enabled;
      },
    };

    // Mouse parallax tracking
    const mouseTarget = new THREE.Vector2(0, 0);
    const mouseSmooth = new THREE.Vector2(0, 0);
    const onPointerMove = (e: PointerEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1;
      const ny = -(e.clientY / window.innerHeight) * 2 + 1;
      mouseTarget.set(nx, ny);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const clock = new THREE.Clock();
    let rafId = 0;

    // Camera choreography keyframes across scroll 0 -> 1
    const desiredCamPos = new THREE.Vector3();
    const desiredObjOffset = new THREE.Vector3();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();

      uniforms.uTime.value = elapsed;

      // Advance morph smoothly (~1.55s)
      if (morphProgress < 1) {
        morphProgress = Math.min(1, morphProgress + dt * 0.72);
      }
      uniforms.uMorph.value = morphProgress;

      // Advance assembly (either reconstructing wave or following interactive slider)
      const targetAsm = assemblyTargetRef.current;
      if (reconstructingWave) {
        currentAssembly = Math.min(targetAsm, currentAssembly + dt * 0.48);
        if (currentAssembly >= targetAsm - 0.002) {
          currentAssembly = targetAsm;
          reconstructingWave = false;
        }
      } else {
        currentAssembly += (targetAsm - currentAssembly) * Math.min(1, dt * 6.5);
      }
      uniforms.uAssembly.value = currentAssembly;

      // Smooth mouse lerp
      mouseSmooth.lerp(mouseTarget, Math.min(1, dt * 4.5));
      uniforms.uMouse.value.copy(mouseSmooth);

      const sp = scrollProgressRef.current; // 0..1 smooth-damped scroll progress

      let targetX = 0.82;
      let targetY = 0.0;
      let camZ = 4.35;
      let camY = 0.25;
      const baseYaw = reducedMotion ? 0.35 : elapsed * 0.24;

      if (sp < 0.32) {
        const k = sp / 0.32;
        const s = k * k * (3 - 2 * k);
        targetX = THREE.MathUtils.lerp(0.88, -0.76, s);
        camZ = THREE.MathUtils.lerp(4.25, 4.05, s);
        camY = THREE.MathUtils.lerp(0.25, 0.15, s);
      } else if (sp < 0.64) {
        const k = (sp - 0.32) / 0.32;
        const s = k * k * (3 - 2 * k);
        targetX = THREE.MathUtils.lerp(-0.76, 0.74, s);
        camZ = THREE.MathUtils.lerp(4.05, 4.15, s);
        camY = THREE.MathUtils.lerp(0.15, 0.42, s);
      } else {
        const k = Math.min(1, (sp - 0.64) / 0.26);
        const s = k * k * (3 - 2 * k);
        targetX = THREE.MathUtils.lerp(0.74, 0.0, s);
        targetY = THREE.MathUtils.lerp(0.0, 0.12, s);
        camZ = THREE.MathUtils.lerp(4.15, 4.5, s);
        camY = THREE.MathUtils.lerp(0.42, 0.35, s);
      }
      if (window.innerWidth < 900) targetX = 0;

      desiredObjOffset.set(targetX, targetY, 0);
      points.position.lerp(desiredObjOffset, Math.min(1, dt * 4.5));
      points.rotation.y = baseYaw + sp * Math.PI * 2.2 + mouseSmooth.x * 0.28;
      points.rotation.x = mouseSmooth.y * 0.14;

      floorRing.position.x = points.position.x;
      stars.rotation.y = elapsed * 0.025 + sp * 0.4;
      floorRing.rotation.z = elapsed * 0.18;

      if (activeMixer) {
        activeMixer.update(dt);
      }
      currentExplode += (explodeTargetRef.current - currentExplode) * Math.min(1, dt * 6.5);
      if (activeExplodeParts.length > 1) {
        for (const p of activeExplodeParts) {
          p.node.position.copy(p.basePos).addScaledVector(p.dir, currentExplode);
        }
      }

      // Sync real .GLB solid mesh & perform smooth Particle-to-Solid PBR Crossfade!
      if (hasSolidGlb && revealSolidRef.current) {
        solidGroup.position.copy(points.position);
        solidGroup.rotation.copy(points.rotation);
        const ready = Math.min(currentAssembly, morphProgress);
        const showSolid = ready > 0.72;
        solidGroup.visible = showSolid;
        const fadeOut = ready > 0.75 ? Math.max(0.06, 1.0 - (ready - 0.75) / 0.20) : 1.0;
        uniforms.uOpacity.value = fadeOut;
      } else {
        solidGroup.visible = false;
        uniforms.uOpacity.value = 1.0;
      }

      if (!interactiveRef.current) {
        desiredCamPos.set(mouseSmooth.x * 0.32, camY + mouseSmooth.y * 0.18, camZ);
        camera.position.lerp(desiredCamPos, Math.min(1, dt * 3.8));
        camera.lookAt(0, 0.05, 0);
      } else {
        controls.target.lerp(points.position, Math.min(1, dt * 5));
        controls.update();
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      controls.dispose();
      detachSolidGlb();
      for (const entry of glbCache.values()) {
        disposeObject3D(entry.root);
      }
      glbCache.clear();
      envRT.dispose();
      pmrem.dispose();
      geometry.dispose();
      material.dispose();
      starGeo.dispose();
      starMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      apiRef.current = null;
    };
  }, [particleCount]);

  useEffect(() => {
    if (!customGlbUrl) {
      apiRef.current?.morphTo(shapeId);
    }
  }, [shapeId, customGlbUrl]);

  useEffect(() => {
    apiRef.current?.loadCustomGlb(customGlbUrl);
  }, [customGlbUrl, particleCount]);

  useEffect(() => {
    if (reconstructNonce > 0) {
      apiRef.current?.triggerReconstruct();
    }
  }, [reconstructNonce]);

  useEffect(() => {
    apiRef.current?.setOrbitEnabled(interactiveOrbit);
  }, [interactiveOrbit]);

  return (
    <div
      ref={mountRef}
      className={`fixed inset-0 z-0 ${interactiveOrbit ? 'pointer-events-auto cursor-grab active:cursor-grabbing' : 'pointer-events-none'}`}
    />
  );
}

