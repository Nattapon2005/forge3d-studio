import * as THREE from 'three';

export type ParticleShapeId = 'android' | 'wolf' | 'hypercar' | 'chronosphere';

export interface ParticleShapeMeta {
  id: ParticleShapeId;
  name: string;
  thaiCategory: string;
  subtitle: string;
  glbUrl: string;
  palette: [string, string, string];
}

export const PARTICLE_SHAPES: ParticleShapeMeta[] = [
  {
    id: 'android',
    name: 'Cyber Helmet',
    thaiCategory: 'Sci-Fi · PBR Hard-Surface',
    subtitle: 'Battle-worn PBR helmet with metallic, normal & emissive maps',
    glbUrl: '/models/DamagedHelmet.glb',
    palette: ['#ccff00', '#f4f4f5', '#a78bfa'],
  },
  {
    id: 'wolf',
    name: 'Vintage Camera',
    thaiCategory: 'กล้องฟิล์ม · Optical PBR',
    subtitle: 'Photorealistic vintage bellows camera with brass hardware, leather & optical glass',
    glbUrl: '/models/AntiqueCamera.glb',
    palette: ['#f59e0b', '#e4e4e7', '#ccff00'],
  },
  {
    id: 'hypercar',
    name: 'Stride Shoe',
    thaiCategory: 'สินค้า · PBR Footwear',
    subtitle: 'Photorealistic running shoe with woven mesh & studio HDRI materials',
    glbUrl: '/models/MaterialsVariantsShoe.glb',
    palette: ['#818cf8', '#ffffff', '#ccff00'],
  },
  {
    id: 'chronosphere',
    name: 'Chronograph Watch',
    thaiCategory: 'กลไก · Luxury Horology',
    subtitle: 'Mechanical chronograph with sapphire glass, steel case & multi-part assembly',
    glbUrl: '/models/ChronographWatch.glb',
    palette: ['#ccff00', '#e9d5ff', '#f59e0b'],
  },
];

export interface ParticleCloud {
  positions: Float32Array;
  colors: Float32Array;
}

// Deterministic fast PRNG (Mulberry32) so shapes stay crisp & reproducible
function createRng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

function mixRgb(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

// Helper: sample point on surface of an ellipsoid (with optional shell jitter & pitch/yaw rotation)
function sampleEllipsoid(
  rng: () => number,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  shellJitter = 0.03,
  rotZ = 0,
  rotX = 0,
): [number, number, number] {
  const u = rng();
  const v = rng();
  const theta = u * Math.PI * 2;
  const phi = Math.acos(2 * v - 1);
  const s = 1 - rng() * shellJitter;
  let x = Math.sin(phi) * Math.cos(theta) * rx * s;
  let y = Math.cos(phi) * ry * s;
  let z = Math.sin(phi) * Math.sin(theta) * rz * s;

  if (rotZ !== 0) {
    const cz0 = Math.cos(rotZ);
    const sz0 = Math.sin(rotZ);
    const nx = x * cz0 - y * sz0;
    const ny = x * sz0 + y * cz0;
    x = nx;
    y = ny;
  }
  if (rotX !== 0) {
    const cx0 = Math.cos(rotX);
    const sx0 = Math.sin(rotX);
    const ny = y * cx0 - z * sx0;
    const nz = y * sx0 + z * cx0;
    y = ny;
    z = nz;
  }
  return [cx + x, cy + y, cz + z];
}

// Helper: sample point on a tapered cylinder/capsule between two 3D points
function sampleTubeSegment(
  rng: () => number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  rA: number,
  rB: number,
): [number, number, number] {
  const t = rng();
  const r = (rA + (rB - rA) * t) * (0.94 + rng() * 0.08);
  const angle = rng() * Math.PI * 2;

  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const len = Math.hypot(dx, dy, dz) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const uz = dz / len;

  // Orthonormal basis perpendicular to u
  const refX = Math.abs(uy) < 0.9 ? 0 : 1;
  const refY = Math.abs(uy) < 0.9 ? 1 : 0;
  const refZ = 0;

  let px = uy * refZ - uz * refY;
  let py = uz * refX - ux * refZ;
  let pz = ux * refY - uy * refX;
  const pLen = Math.hypot(px, py, pz) || 1;
  px /= pLen;
  py /= pLen;
  pz /= pLen;

  const qx = uy * pz - uz * py;
  const qy = uz * px - ux * pz;
  const qz = ux * py - uy * px;

  const ca = Math.cos(angle);
  const sa = Math.sin(angle);

  return [
    ax + dx * t + (px * ca + qx * sa) * r,
    ay + dy * t + (py * ca + qy * sa) * r,
    az + dz * t + (pz * ca + qz * sa) * r,
  ];
}

// Helper: sample a cone (e.g., wolf ears, spikes)
function sampleCone(
  rng: () => number,
  bx: number,
  by: number,
  bz: number,
  tx: number,
  ty: number,
  tz: number,
  baseRadius: number,
): [number, number, number] {
  const t = 1 - Math.sqrt(rng()); // uniform surface area along cone
  return sampleTubeSegment(rng, bx, by, bz, tx, ty, tz, baseRadius, 0.008 + baseRadius * 0.03 * (1 - t));
}

// =========================================================================
// 1. AEGIS ANDROID (Futuristic Cyber Character Bust + Orbital Halo Rings)
// =========================================================================
function buildAndroidCloud(count: number): ParticleCloud {
  const rng = createRng(104729);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  const cCyan = hexToRgb('#a78bfa');
  const cIce = hexToRgb('#ccff00');
  const cIndigo = hexToRgb('#6d28d9');
  const cGlow = hexToRgb('#f4f4f5');

  for (let i = 0; i < count; i++) {
    const r = rng();
    let x = 0,
      y = 0,
      z = 0;
    let col: [number, number, number] = cCyan;

    if (r < 0.24) {
      // Sculpted Head & Jawline
      const [px, py, pz] = sampleEllipsoid(rng, 0, 0.96, 0.04, 0.31, 0.39, 0.35, 0.025);
      // Taper lower chin slightly
      const chinFactor = py < 0.85 ? Math.max(0.55, 1 - (0.85 - py) * 1.1) : 1;
      x = px * chinFactor;
      y = py;
      z = pz * (py < 0.85 ? 0.92 : 1);
      // Glowing cyber visor strip across eyes
      const isVisor = Math.abs(py - 1.0) < 0.055 && pz > 0.16 && Math.abs(px) < 0.25;
      col = isVisor ? cIce : mixRgb(cCyan, cIndigo, (1.35 - py) * 0.7);
    } else if (r < 0.31) {
      // Visor & Ear Tech Pods
      if (rng() < 0.55) {
        const ang = (rng() - 0.5) * Math.PI * 0.72;
        const vy = 0.99 + (rng() - 0.5) * 0.085;
        x = Math.sin(ang) * 0.325;
        y = vy;
        z = Math.cos(ang) * 0.365 + 0.02;
        col = cIce;
      } else {
        const side = rng() < 0.5 ? -1 : 1;
        [x, y, z] = sampleEllipsoid(rng, side * 0.33, 0.96, 0.02, 0.055, 0.13, 0.13, 0.04);
        col = cGlow;
      }
    } else if (r < 0.37) {
      // Ribbed Cyber Neck
      const t = rng();
      const ang = rng() * Math.PI * 2;
      const rad = 0.145 + Math.sin(t * Math.PI * 6) * 0.012;
      x = Math.cos(ang) * rad;
      y = 0.42 + t * 0.24;
      z = Math.sin(ang) * rad * 0.95;
      col = mixRgb(cIndigo, cCyan, t);
    } else if (r < 0.66) {
      // Armored Torso & Chest Plates
      const [px, py, pz] = sampleEllipsoid(rng, 0, -0.18, 0, 0.64, 0.72, 0.38, 0.03);
      // Flatten waist, flare chest
      const waist = py < -0.25 ? Math.max(0.62, 1 - (-0.25 - py) * 0.52) : 1;
      // Add armor seam ridges
      const ridge = Math.sin(py * 18) * 0.014;
      x = px * waist + Math.sign(px) * ridge;
      y = py;
      z = pz * waist + (pz > 0 ? Math.abs(Math.cos(px * 4)) * 0.04 : 0);
      // Arc Reactor chest core glow
      const distCore = Math.hypot(x, y - 0.06);
      const isCore = z > 0.24 && distCore < 0.16;
      col = isCore ? cIce : mixRgb(cCyan, cIndigo, (0.5 - y) * 0.65);
    } else if (r < 0.81) {
      // Pauldrons (Sculpted Shoulder Armor) + Upper Arms
      const side = rng() < 0.5 ? -1 : 1;
      if (rng() < 0.55) {
        [x, y, z] = sampleEllipsoid(rng, side * 0.74, 0.24, -0.02, 0.28, 0.22, 0.28, 0.03, side * -0.28);
        col = mixRgb(cIce, cCyan, 0.55);
      } else {
        [x, y, z] = sampleTubeSegment(rng, side * 0.78, 0.12, -0.02, side * 0.88, -0.68, 0.04, 0.17, 0.13);
        col = mixRgb(cCyan, cIndigo, rng());
      }
    } else if (r < 0.94) {
      // Dual Tilted Holographic Halo Rings (Signature High-Tech Look)
      const ringIdx = rng() < 0.55 ? 0 : 1;
      const ang = rng() * Math.PI * 2;
      const rad = (ringIdx === 0 ? 1.48 : 1.78) + (rng() - 0.5) * 0.055;
      const rx = Math.cos(ang) * rad;
      const rz = Math.sin(ang) * rad;
      const ry = (rng() - 0.5) * 0.025;
      const tiltX = ringIdx === 0 ? 0.42 : -0.52;
      const tiltZ = ringIdx === 0 ? 0.24 : -0.34;
      // Rotate X then Z
      const y1 = ry * Math.cos(tiltX) - rz * Math.sin(tiltX);
      const z1 = ry * Math.sin(tiltX) + rz * Math.cos(tiltX);
      x = rx * Math.cos(tiltZ) - y1 * Math.sin(tiltZ);
      y = rx * Math.sin(tiltZ) + y1 * Math.cos(tiltZ) + 0.18;
      z = z1;
      col = ringIdx === 0 ? mixRgb(cCyan, cIce, 0.5 + 0.5 * Math.sin(ang * 4)) : cIndigo;
    } else {
      // Floating Telemetry Energy Motes around silhouette
      const ang = rng() * Math.PI * 2;
      const rad = 0.95 + rng() * 1.1;
      x = Math.cos(ang) * rad;
      y = (rng() - 0.42) * 2.2;
      z = Math.sin(ang) * rad;
      col = mixRgb(cCyan, cIndigo, rng());
    }

    const i3 = i * 3;
    positions[i3] = x;
    positions[i3 + 1] = y;
    positions[i3 + 2] = z;
    colors[i3] = col[0];
    colors[i3 + 1] = col[1];
    colors[i3 + 2] = col[2];
  }

  return { positions, colors };
}

// =========================================================================
// 2. SPIRIT WOLF (Sculpted Full-Body 3D Animal — Head, Ears, Torso, Legs, Tail)
// =========================================================================
function buildWolfCloud(count: number): ParticleCloud {
  const rng = createRng(229403);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  const cAqua = hexToRgb('#c084fc');
  const cWhite = hexToRgb('#f4f4f5');
  const cViolet = hexToRgb('#ccff00');
  const cBlue = hexToRgb('#7c3aed');

  // Wolf faces +X (side-profile sculptural pose, heroic stride)
  for (let i = 0; i < count; i++) {
    const r = rng();
    let x = 0,
      y = 0,
      z = 0;
    let col: [number, number, number] = cAqua;

    if (r < 0.24) {
      // Muscular Ribcage & Deep Chest
      [x, y, z] = sampleEllipsoid(rng, 0.34, 0.22, 0, 0.58, 0.37, 0.28, 0.035, 0.14);
      col = mixRgb(cWhite, cAqua, 0.45 + (0.6 - y) * 0.4);
    } else if (r < 0.41) {
      // Tapered Mid-Torso & Hindquarters (Haunches)
      if (rng() < 0.52) {
        [x, y, z] = sampleTubeSegment(rng, 0.15, 0.18, 0, -0.68, 0.20, 0, 0.30, 0.24);
        y += Math.sin((x + 0.68) * 3.2) * 0.04;
      } else {
        [x, y, z] = sampleEllipsoid(rng, -0.74, 0.21, 0, 0.36, 0.29, 0.25, 0.03, -0.1);
      }
      col = mixRgb(cAqua, cViolet, Math.min(1, (-x + 0.2) * 0.75));
    } else if (r < 0.52) {
      // Arched Neck + Thick Mane Ruff
      [x, y, z] = sampleTubeSegment(rng, 0.64, 0.34, 0, 0.96, 0.74, 0, 0.27, 0.17);
      // Add flowing fur mane spikes on back of neck
      if (rng() < 0.28) {
        const t = rng();
        x -= t * 0.16;
        y += t * 0.06;
        z *= 1.15;
      }
      col = mixRgb(cWhite, cAqua, 0.35);
    } else if (r < 0.64) {
      // Wolf Skull, Snout & Glowing Eyes
      const p = rng();
      if (p < 0.50) {
        // Cranium
        [x, y, z] = sampleEllipsoid(rng, 1.04, 0.86, 0, 0.23, 0.19, 0.18, 0.03);
        col = mixRgb(cWhite, cAqua, 0.4);
      } else if (p < 0.88) {
        // Tapered Wolf Muzzle / Snout
        [x, y, z] = sampleTubeSegment(rng, 1.14, 0.83, 0, 1.48, 0.78, 0, 0.13, 0.055);
        col = mixRgb(cAqua, cWhite, (x - 1.1) * 2.2);
      } else {
        // Glowing Twin Eyes
        const side = rng() < 0.5 ? -1 : 1;
        [x, y, z] = sampleEllipsoid(rng, 1.17, 0.90, side * 0.115, 0.03, 0.025, 0.025, 0.2);
        col = cWhite;
      }
    } else if (r < 0.69) {
      // Sharp Pointed Wolf Ears
      const side = rng() < 0.5 ? -1 : 1;
      [x, y, z] = sampleCone(rng, 0.96, 1.0, side * 0.10, 0.91, 1.32, side * 0.17, 0.075);
      col = mixRgb(cAqua, cWhite, Math.max(0, (y - 1.0) * 3));
    } else if (r < 0.86) {
      // 4 Articulated Legs (Dynamic Stride)
      const leg = Math.floor(rng() * 4);
      const u = rng();
      if (leg === 0) {
        // Front Left (extended forward)
        if (u < 0.5) [x, y, z] = sampleTubeSegment(rng, 0.58, 0.06, 0.18, 0.72, -0.44, 0.18, 0.10, 0.065);
        else [x, y, z] = sampleTubeSegment(rng, 0.72, -0.44, 0.18, 0.86, -0.96, 0.18, 0.065, 0.05);
      } else if (leg === 1) {
        // Front Right (planted back)
        if (u < 0.5) [x, y, z] = sampleTubeSegment(rng, 0.52, 0.06, -0.18, 0.42, -0.45, -0.18, 0.10, 0.065);
        else [x, y, z] = sampleTubeSegment(rng, 0.42, -0.45, -0.18, 0.34, -0.96, -0.18, 0.065, 0.05);
      } else if (leg === 2) {
        // Back Left (driving stride)
        if (u < 0.5) [x, y, z] = sampleTubeSegment(rng, -0.74, 0.08, 0.17, -0.92, -0.40, 0.17, 0.125, 0.07);
        else [x, y, z] = sampleTubeSegment(rng, -0.92, -0.40, 0.17, -0.78, -0.96, 0.17, 0.07, 0.05);
      } else {
        // Back Right (trailing stride)
        if (u < 0.5) [x, y, z] = sampleTubeSegment(rng, -0.76, 0.08, -0.17, -1.04, -0.42, -0.17, 0.125, 0.07);
        else [x, y, z] = sampleTubeSegment(rng, -1.04, -0.42, -0.17, -1.16, -0.96, -0.17, 0.07, 0.05);
      }
      col = mixRgb(cBlue, cAqua, (y + 1.0) * 0.85);
    } else {
      // Sweeping Luminous Plumed Tail + Ethereal Energy Trails
      const t = rng();
      const tx = -1.02 - t * 0.88;
      const ty = 0.24 - Math.sin(t * Math.PI * 0.9) * 0.12 + t * t * 0.42;
      const tz = Math.sin(t * Math.PI * 2.2) * 0.11;
      const rad = Math.sin(t * Math.PI) * 0.16 + 0.025;
      const ang = rng() * Math.PI * 2;
      x = tx + (rng() - 0.5) * 0.05;
      y = ty + Math.cos(ang) * rad;
      z = tz + Math.sin(ang) * rad;
      col = mixRgb(cViolet, cWhite, t * 0.85);
    }

    const i3 = i * 3;
    positions[i3] = x * 0.92;
    positions[i3 + 1] = y * 0.92 + 0.05;
    positions[i3 + 2] = z * 0.92;
    colors[i3] = col[0];
    colors[i3 + 1] = col[1];
    colors[i3 + 2] = col[2];
  }

  return { positions, colors };
}

// =========================================================================
// 3. VALKYRIE GT HYPERCAR (Sculpted 3D Vehicle — Body, Canopy, Wheels, Lights)
// =========================================================================
function buildHypercarCloud(count: number): ParticleCloud {
  const rng = createRng(338179);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  const cIce = hexToRgb('#ccff00');
  const cBlue = hexToRgb('#a78bfa');
  const cCyan = hexToRgb('#f4f4f5');
  const cRed = hexToRgb('#f472b6');

  // Hypercar aligned along X axis (front = +X, rear = -X)
  for (let i = 0; i < count; i++) {
    const r = rng();
    let x = 0,
      y = 0,
      z = 0;
    let col: [number, number, number] = cBlue;

    if (r < 0.46) {
      // Main Aerodynamic Sculpted Lower Body Shell
      const u = rng() * 2 - 1; // -1 (rear) .. +1 (front)
      const side = rng() < 0.5 ? -1 : 1;
      const w = rng();
      x = u * 1.72;
      // Sleek width tapers at nose & tail, flares over wheel arches
      const archFront = Math.exp(-Math.pow((x - 1.02) / 0.36, 2)) * 0.14;
      const archRear = Math.exp(-Math.pow((x + 1.04) / 0.42, 2)) * 0.19;
      const halfWidth = (0.72 - Math.pow(Math.abs(u), 2.8) * 0.18 + archFront + archRear) * (0.95 + rng() * 0.05);

      // Height profile: low nose, rising fenders, sculpted rear deck
      const deckH = 0.06 + (1 - u) * 0.13 + archFront * 0.6 + archRear * 0.72;
      if (rng() < 0.55) {
        // Upper body deck & hood
        z = (rng() * 2 - 1) * halfWidth;
        const crown = (1 - Math.pow(z / Math.max(0.1, halfWidth), 2)) * 0.09;
        y = deckH + crown - Math.max(0, u - 0.5) * 0.24;
      } else {
        // Side sculpted doors & intakes
        z = side * halfWidth;
        const intakeScoop = Math.abs(x + 0.15) < 0.45 ? -0.09 * Math.cos((x + 0.15) * 3.2) : 0;
        z += side * intakeScoop;
        y = -0.26 + w * (deckH + 0.26);
      }
      col = mixRgb(cBlue, cIce, 0.35 + (y + 0.25) * 0.9);
    } else if (r < 0.65) {
      // Teardrop Glass Canopy & Roofline
      const t = rng() * 2 - 1; // along cabin
      const ang = (rng() - 0.5) * Math.PI; // arch over Z
      x = -0.14 + t * 0.86;
      const cabW = (0.58 - Math.abs(t) * 0.18) * Math.cos(Math.min(1.4, Math.abs(t) * 1.1));
      const cabH = 0.34 * (1 - t * t * 0.78);
      z = Math.sin(ang) * cabW;
      y = 0.20 + Math.cos(ang) * cabH;
      col = mixRgb(cCyan, cIce, 0.65);
    } else if (r < 0.84) {
      // 4 Multi-Spoke Wheels (Tires + Rims)
      const wIdx = Math.floor(rng() * 4);
      const wx = wIdx < 2 ? 1.02 : -1.04;
      const wz = wIdx % 2 === 0 ? 0.74 : -0.74;
      const wy = -0.24;
      const radius = wIdx < 2 ? 0.31 : 0.34;
      const theta = rng() * Math.PI * 2;
      if (rng() < 0.65) {
        // Tire tread ring
        x = wx + Math.cos(theta) * radius;
        y = wy + Math.sin(theta) * radius;
        z = wz + (rng() - 0.5) * 0.22;
        col = mixRgb(cBlue, cIce, 0.25);
      } else {
        // Glowing alloy spokes (7 spokes)
        const spoke = Math.floor(rng() * 7);
        const sa = (spoke / 7) * Math.PI * 2 + (rng() - 0.5) * 0.08;
        const sr = rng() * (radius * 0.78);
        x = wx + Math.cos(sa) * sr;
        y = wy + Math.sin(sa) * sr;
        z = wz + (wz > 0 ? 0.09 : -0.09);
        col = cIce;
      }
    } else if (r < 0.92) {
      // Active Rear Aero Wing + Diffuser
      if (rng() < 0.7) {
        x = -1.58 + (rng() - 0.5) * 0.24;
        z = (rng() * 2 - 1) * 0.82;
        y = 0.44 + Math.abs(z) * 0.05;
      } else {
        const side = rng() < 0.5 ? -1 : 1;
        x = -1.52 + (rng() - 0.5) * 0.1;
        z = side * 0.44;
        y = 0.16 + rng() * 0.30;
      }
      col = mixRgb(cCyan, cIce, 0.5);
    } else {
      // Signature Front LED Blades (Ice White) & Rear Laser Lightbar (Crimson)
      if (rng() < 0.48) {
        const side = rng() < 0.5 ? -1 : 1;
        const t = rng();
        x = 1.46 + t * 0.22;
        z = side * (0.38 + (1 - t) * 0.32);
        y = -0.04 + (1 - t) * 0.11;
        col = cIce;
      } else {
        const t = rng() * 2 - 1;
        x = -1.69;
        z = t * 0.74;
        y = 0.12 + (rng() - 0.5) * 0.04;
        col = cRed;
      }
    }

    const i3 = i * 3;
    positions[i3] = x * 0.88;
    positions[i3 + 1] = y * 0.88 + 0.08;
    positions[i3 + 2] = z * 0.88;
    colors[i3] = col[0];
    colors[i3 + 1] = col[1];
    colors[i3 + 2] = col[2];
  }

  return { positions, colors };
}

// =========================================================================
// 4. QUANTUM CHRONOSPHERE (Architectural / Geometric 3D Artifact)
// =========================================================================
function buildChronosphereCloud(count: number): ParticleCloud {
  const rng = createRng(449811);
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);

  const cEmerald = hexToRgb('#ccff00');
  const cIce = hexToRgb('#f4f4f5');
  const cCyan = hexToRgb('#a78bfa');
  const cIndigo = hexToRgb('#7c3aed');

  for (let i = 0; i < count; i++) {
    const r = rng();
    let x = 0,
      y = 0,
      z = 0;
    let col: [number, number, number] = cCyan;

    if (r < 0.42) {
      // Central Sculpted (3,5) Torus Knot Core
      const t = rng() * Math.PI * 2;
      const p = 3;
      const q = 5;
      const R = 0.62;
      const tube = 0.11 * (0.85 + rng() * 0.3);
      const phi = rng() * Math.PI * 2;
      const rr = R + 0.22 * Math.cos(q * t);
      const cx = rr * Math.cos(p * t);
      const cy = 0.22 * Math.sin(q * t);
      const cz = rr * Math.sin(p * t);
      x = cx + Math.cos(phi) * tube;
      y = cy + Math.sin(phi) * tube;
      z = cz + Math.cos(phi + t) * tube;
      col = mixRgb(cEmerald, cIce, 0.5 + 0.5 * Math.sin(q * t));
    } else if (r < 0.78) {
      // 3 Nested Gyroscopic Armillary Rings with Engraved Tick Marks
      const ring = Math.floor(rng() * 3);
      const ang = rng() * Math.PI * 2;
      const rad = 1.06 + ring * 0.24 + (rng() - 0.5) * 0.04;
      const w = (rng() - 0.5) * 0.07;
      let rx = Math.cos(ang) * rad;
      let ry = w;
      let rz = Math.sin(ang) * rad;

      const rotA = ring === 0 ? 0.35 : ring === 1 ? -0.92 : 1.25;
      const rotB = ring === 0 ? 0.65 : ring === 1 ? 0.48 : -0.78;
      // Rot X
      let y1 = ry * Math.cos(rotA) - rz * Math.sin(rotA);
      let z1 = ry * Math.sin(rotA) + rz * Math.cos(rotA);
      // Rot Z
      x = rx * Math.cos(rotB) - y1 * Math.sin(rotB);
      y = rx * Math.sin(rotB) + y1 * Math.cos(rotB);
      z = z1;
      col = ring === 0 ? cIce : ring === 1 ? cCyan : cIndigo;
    } else {
      // 8 Floating Architectural Crystal Obelisks orbiting the core
      const ob = Math.floor(rng() * 8);
      const ang = (ob / 8) * Math.PI * 2;
      const dist = 1.52;
      const ox = Math.cos(ang) * dist;
      const oz = Math.sin(ang) * dist;
      const h = (rng() - 0.5) * 0.72;
      const taper = 1 - Math.abs(h) / 0.42;
      const s = Math.max(0.01, taper * 0.085);
      const face = Math.floor(rng() * 4);
      const fAng = (face * Math.PI) / 2 + ang;
      const edge = (rng() - 0.5) * 2 * s;
      x = ox + Math.cos(fAng) * s - Math.sin(fAng) * edge;
      y = h + Math.sin(ang * 2) * 0.25;
      z = oz + Math.sin(fAng) * s + Math.cos(fAng) * edge;
      col = mixRgb(cCyan, cEmerald, Math.abs(h) * 2);
    }

    const i3 = i * 3;
    positions[i3] = x;
    positions[i3 + 1] = y;
    positions[i3 + 2] = z;
    colors[i3] = col[0];
    colors[i3 + 1] = col[1];
    colors[i3 + 2] = col[2];
  }

  return { positions, colors };
}

const cloudCache = new Map<string, ParticleCloud>();

export function getParticleShapeCloud(id: ParticleShapeId, count: number): ParticleCloud {
  const key = `${id}:${count}`;
  const cached = cloudCache.get(key);
  if (cached) return cached;

  let cloud: ParticleCloud;
  switch (id) {
    case 'wolf':
      cloud = buildWolfCloud(count);
      break;
    case 'hypercar':
      cloud = buildHypercarCloud(count);
      break;
    case 'chronosphere':
      cloud = buildChronosphereCloud(count);
      break;
    case 'android':
    default:
      cloud = buildAndroidCloud(count);
      break;
  }

  cloudCache.set(key, cloud);
  return cloud;
}

// =========================================================================
// REAL .GLB / THREE.Object3D SURFACE PARTICLE SAMPLER (Area-Weighted!)
// Extracts tens of thousands of luminous surface points from ANY 3D model!
// =========================================================================
interface SampledTextureData {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  flipY: boolean;
}

function extractTexturePixels(tex: THREE.Texture | null | undefined): SampledTextureData | null {
  if (!tex || !tex.image) return null;
  const img = tex.image as HTMLImageElement | HTMLCanvasElement | ImageBitmap;
  const srcW = (img as HTMLImageElement).naturalWidth || img.width || 0;
  const srcH = (img as HTMLImageElement).naturalHeight || img.height || 0;
  if (!srcW || !srcH) return null;

  try {
    const maxDim = 256;
    const scale = Math.min(1, maxDim / Math.max(srcW, srcH));
    const w = Math.max(1, Math.round(srcW * scale));
    const h = Math.max(1, Math.round(srcH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img as CanvasImageSource, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    return { data: imgData.data, width: w, height: h, flipY: tex.flipY };
  } catch {
    return null;
  }
}

export function sampleObject3DParticles(root: THREE.Object3D, targetCount = 52000): ParticleCloud {
  root.updateMatrixWorld(true);

  interface TriRecord {
    ax: number;
    ay: number;
    az: number;
    bx: number;
    by: number;
    bz: number;
    cx: number;
    cy: number;
    cz: number;
    uA: number;
    vA: number;
    uB: number;
    vB: number;
    uC: number;
    vC: number;
    hasUv: boolean;
    tex: SampledTextureData | null;
    r: number;
    g: number;
    b: number;
    cumArea: number;
  }

  const tris: TriRecord[] = [];
  let totalArea = 0;

  const vA = new THREE.Vector3();
  const vB = new THREE.Vector3();
  const vC = new THREE.Vector3();
  const e1 = new THREE.Vector3();
  const e2 = new THREE.Vector3();
  const cross = new THREE.Vector3();
  const tmpColor = new THREE.Color();
  const texCache = new Map<string, SampledTextureData | null>();

  root.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    const geo = mesh.geometry;
    const pos = geo.attributes.position;
    if (!pos) return;

    const uvAttr = geo.attributes.uv;
    const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    const stdMat = mat as THREE.MeshStandardMaterial | undefined;

    let sampledTex: SampledTextureData | null = null;
    if (stdMat?.map) {
      if (!texCache.has(stdMat.map.uuid)) {
        texCache.set(stdMat.map.uuid, extractTexturePixels(stdMat.map));
      }
      sampledTex = texCache.get(stdMat.map.uuid) ?? null;
    }

    if (stdMat && stdMat.color) {
      tmpColor.copy(stdMat.color);
      if (!sampledTex) {
        tmpColor.lerp(new THREE.Color('#c4b5fd'), 0.28);
      }
    } else {
      tmpColor.set('#c4b5fd');
    }

    const index = geo.index;
    const triCount = index ? Math.floor(index.count / 3) : Math.floor(pos.count / 3);
    const hasUv = Boolean(uvAttr && sampledTex);

    for (let t = 0; t < triCount; t++) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;

      vA.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
      vB.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld);
      vC.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);

      e1.subVectors(vB, vA);
      e2.subVectors(vC, vA);
      const area = cross.crossVectors(e1, e2).length() * 0.5;
      if (area <= 1e-10) continue;

      totalArea += area;
      tris.push({
        ax: vA.x,
        ay: vA.y,
        az: vA.z,
        bx: vB.x,
        by: vB.y,
        bz: vB.z,
        cx: vC.x,
        cy: vC.y,
        cz: vC.z,
        uA: hasUv ? uvAttr.getX(i0) : 0,
        vA: hasUv ? uvAttr.getY(i0) : 0,
        uB: hasUv ? uvAttr.getX(i1) : 0,
        vB: hasUv ? uvAttr.getY(i1) : 0,
        uC: hasUv ? uvAttr.getX(i2) : 0,
        vC: hasUv ? uvAttr.getY(i2) : 0,
        hasUv,
        tex: sampledTex,
        r: tmpColor.r,
        g: tmpColor.g,
        b: tmpColor.b,
        cumArea: totalArea,
      });
    }
  });

  const positions = new Float32Array(targetCount * 3);
  const colors = new Float32Array(targetCount * 3);

  if (tris.length === 0 || totalArea <= 0) {
    return buildAndroidCloud(targetCount);
  }

  const rng = createRng(99173);
  const cyanAccent = new THREE.Color('#a78bfa');
  const iceAccent = new THREE.Color('#ccff00');

  for (let i = 0; i < targetCount; i++) {
    // Binary search triangle by cumulative area
    const target = rng() * totalArea;
    let lo = 0;
    let hi = tris.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (tris[mid].cumArea < target) lo = mid + 1;
      else hi = mid;
    }
    const tri = tris[lo];

    // Uniform random barycentric coordinates
    let r1 = Math.sqrt(rng());
    let r2 = rng();
    const wA = 1 - r1;
    const wB = r1 * (1 - r2);
    const wC = r1 * r2;

    const px = tri.ax * wA + tri.bx * wB + tri.cx * wC;
    const py = tri.ay * wA + tri.by * wB + tri.cy * wC;
    const pz = tri.az * wA + tri.bz * wB + tri.cz * wC;

    const i3 = i * 3;
    positions[i3] = px;
    positions[i3 + 1] = py;
    positions[i3 + 2] = pz;

    if (tri.hasUv && tri.tex) {
      const u = ((tri.uA * wA + tri.uB * wB + tri.uC * wC) % 1 + 1) % 1;
      const vRaw = ((tri.vA * wA + tri.vB * wB + tri.vC * wC) % 1 + 1) % 1;
      const v = tri.tex.flipY ? 1 - vRaw : vRaw;
      const tx = Math.min(tri.tex.width - 1, Math.floor(u * tri.tex.width));
      const ty = Math.min(tri.tex.height - 1, Math.floor(v * tri.tex.height));
      const idx = (ty * tri.tex.width + tx) * 4;
      const tr = (tri.tex.data[idx] / 255) * tri.r;
      const tg = (tri.tex.data[idx + 1] / 255) * tri.g;
      const tb = (tri.tex.data[idx + 2] / 255) * tri.b;
      colors[i3] = Math.min(1, tr * 0.92 + 0.08);
      colors[i3 + 1] = Math.min(1, tg * 0.92 + 0.08);
      colors[i3 + 2] = Math.min(1, tb * 0.92 + 0.10);
    } else {
      const heightGlow = Math.max(0, Math.min(1, py / 1.8));
      colors[i3] = tri.r * 0.7 + cyanAccent.r * 0.18 + iceAccent.r * 0.12 * heightGlow;
      colors[i3 + 1] = tri.g * 0.7 + cyanAccent.g * 0.18 + iceAccent.g * 0.12 * heightGlow;
      colors[i3 + 2] = tri.b * 0.7 + cyanAccent.b * 0.18 + iceAccent.b * 0.12 * heightGlow;
    }
  }

  return { positions, colors };
}

