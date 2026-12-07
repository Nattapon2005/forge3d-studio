import fs from 'node:fs/promises';

/**
 * Generates a valid, self-contained binary GLTF 2.0 (.glb) 3D mesh for Local Demo Mode (0 Baht).
 * Prompt-aware, Art-Style-aware, Pose-aware (A-Pose / T-Pose), and Seed-aware so Text-to-3D
 * and Batch Variations produce visibly distinct 3D silhouettes & PBR materials locally!
 */

function mulberry32(seed) {
  let a = (Number(seed) || 42) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STYLE_MATERIALS = {
  realistic: { baseColor: [0.76, 0.78, 0.82, 1.0], metallic: 0.38, roughness: 0.32, emissive: [0.01, 0.01, 0.02] },
  stylized: { baseColor: [0.92, 0.56, 0.34, 1.0], metallic: 0.08, roughness: 0.45, emissive: [0.05, 0.02, 0.01] },
  scifi: { baseColor: [0.16, 0.19, 0.28, 1.0], metallic: 0.82, roughness: 0.22, emissive: [0.10, 0.16, 0.02] },
  lowpoly: { baseColor: [0.38, 0.78, 0.66, 1.0], metallic: 0.12, roughness: 0.55, emissive: [0.01, 0.04, 0.03] },
  anime: { baseColor: [0.88, 0.84, 0.96, 1.0], metallic: 0.05, roughness: 0.48, emissive: [0.04, 0.03, 0.08] },
  voxel: { baseColor: [0.54, 0.42, 0.92, 1.0], metallic: 0.15, roughness: 0.42, emissive: [0.03, 0.02, 0.08] },
  sculpture: { baseColor: [0.88, 0.85, 0.79, 1.0], metallic: 0.04, roughness: 0.62, emissive: [0.0, 0.0, 0.0] },
  dark_fantasy: { baseColor: [0.24, 0.16, 0.20, 1.0], metallic: 0.78, roughness: 0.34, emissive: [0.12, 0.02, 0.05] },
};

function inferArchetype(prompt = '') {
  const p = String(prompt).toLowerCase();
  if (/(car|vehicle|bike|ship|jet|tank|truck|hypercar|รถ|ยาน)/.test(p)) return 'vehicle';
  if (/(wolf|cat|dog|dragon|fox|lion|bird|animal|creature|monster|หมา|แมว|มังกร|สัตว์)/.test(p)) return 'creature';
  if (/(sword|blade|axe|gun|rifle|weapon|staff|wand|ดาบ|ปืน|อาวุธ)/.test(p)) return 'weapon';
  if (/(chest|box|crate|chair|table|lamp|house|castle|tower|temple|กล่อง|บ้าน|ปราสาท)/.test(p)) return 'prop';
  return 'humanoid';
}

function buildGeometryBuilder() {
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  const addLoft = (profile, segU, segV, transformFn = (x, y, z) => [x, y, z], rxScale = 1, rzScale = 1) => {
    const baseVertex = positions.length / 3;
    const hMax = profile[profile.length - 1][0];
    const interp = (v) => {
      const h = v * hMax;
      for (let i = 0; i < profile.length - 1; i++) {
        const [h0, r0] = profile[i];
        const [h1, r1] = profile[i + 1];
        if (h >= h0 && h <= h1) {
          const u = (h - h0) / Math.max(1e-5, h1 - h0);
          const s = u * u * (3 - 2 * u);
          return r0 * (1 - s) + r1 * s;
        }
      }
      return 0.02;
    };

    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      const ly = v * hMax;
      const rBase = interp(v);
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const theta = u * Math.PI * 2;
        const ca = Math.cos(theta);
        const sa = Math.sin(theta);
        const lx = rBase * rxScale * ca;
        const lz = rBase * rzScale * sa;
        const [wx, wy, wz] = transformFn(lx, ly, lz);
        positions.push(wx, wy, wz);

        const nx = ca / Math.max(0.01, rxScale);
        const nz = sa / Math.max(0.01, rzScale);
        const nLen = Math.hypot(nx, 0.14, nz) || 1;
        normals.push(nx / nLen, 0.14 / nLen, nz / nLen);
        uvs.push(u, v);
      }
    }

    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = baseVertex + iv * (segU + 1) + iu;
        const b = a + 1;
        const c = a + (segU + 1);
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  };

  const addBox = (cx, cy, cz, sx, sy, sz) => {
    const hx = sx * 0.5;
    const hy = sy * 0.5;
    const hz = sz * 0.5;
    const faces = [
      { n: [0, 0, 1], v: [[-hx, -hy, hz], [hx, -hy, hz], [hx, hy, hz], [-hx, hy, hz]] },
      { n: [0, 0, -1], v: [[hx, -hy, -hz], [-hx, -hy, -hz], [-hx, hy, -hz], [hx, hy, -hz]] },
      { n: [1, 0, 0], v: [[hx, -hy, hz], [hx, -hy, -hz], [hx, hy, -hz], [hx, hy, hz]] },
      { n: [-1, 0, 0], v: [[-hx, -hy, -hz], [-hx, -hy, hz], [-hx, hy, hz], [-hx, hy, -hz]] },
      { n: [0, 1, 0], v: [[-hx, hy, hz], [hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]] },
      { n: [0, -1, 0], v: [[-hx, -hy, -hz], [hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]] },
    ];
    for (const f of faces) {
      const b = positions.length / 3;
      for (let k = 0; k < 4; k++) {
        positions.push(cx + f.v[k][0], cy + f.v[k][1], cz + f.v[k][2]);
        normals.push(f.n[0], f.n[1], f.n[2]);
        uvs.push(k === 1 || k === 2 ? 1 : 0, k >= 2 ? 1 : 0);
      }
      indices.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  };

  return { positions, normals, uvs, indices, addLoft, addBox };
}

export async function writeDemoGlb(outputPath, options = {}) {
  const polyTarget = Number(options.polycount || 16000);
  const prompt = String(options.prompt || '');
  const artStyle = String(options.artStyle || 'scifi');
  const pose = String(options.pose || 'none');
  const seed = Number(options.seed || 42);
  const rng = mulberry32(seed);

  const isLowPoly = artStyle === 'lowpoly' || artStyle === 'voxel';
  const segU = isLowPoly ? 8 : polyTarget > 30000 ? 44 : 28;
  const segV = isLowPoly ? 8 : polyTarget > 30000 ? 32 : 20;

  const archetype = inferArchetype(prompt);
  const g = buildGeometryBuilder();
  const varScale = 0.92 + rng() * 0.16;

  if (archetype === 'vehicle') {
    // Sleek sculpted futuristic car chassis + cabin + 4 wheels
    g.addBox(0, 0.34, 0, 1.85 * varScale, 0.34, 0.88);
    g.addBox(-0.08, 0.60, 0, 0.96 * varScale, 0.26, 0.70);
    g.addBox(-0.82, 0.64, 0, 0.16, 0.06, 0.92); // Rear wing
    const wheelProfile = [[0, 0.01], [0.02, 0.22], [0.16, 0.22], [0.18, 0.01]];
    for (const [wx, wz] of [[0.58, 0.44], [0.58, -0.44], [-0.58, 0.44], [-0.58, -0.44]]) {
      g.addLoft(wheelProfile, 18, 6, (lx, ly, lz) => [wx + lx, 0.22 + lz, wz + ly - 0.09]);
    }
  } else if (archetype === 'creature') {
    // Quadruped wolf/creature torso + head + ears + 4 legs + tail
    const torsoProf = [[0, 0.04], [0.18, 0.22 * varScale], [0.55, 0.26], [0.95, 0.23], [1.15, 0.06]];
    g.addLoft(torsoProf, segU, segV, (lx, ly, lz) => [ly - 0.56, 0.72 + lz, lx], 0.85, 0.95);
    const headProf = [[0, 0.05], [0.12, 0.16], [0.28, 0.12], [0.42, 0.05]];
    g.addLoft(headProf, 18, 12, (lx, ly, lz) => [0.52 + ly, 0.98 + lz * 0.8, lx * 0.85]);
    const legProf = [[0, 0.045], [0.35, 0.065], [0.68, 0.08]];
    for (const [lx0, lz0] of [[0.34, 0.15], [0.34, -0.15], [-0.42, 0.15], [-0.42, -0.15]]) {
      g.addLoft(legProf, 12, 8, (lx, ly, lz) => [lx0 + lx, ly, lz0 + lz]);
    }
    const tailProf = [[0, 0.06], [0.28, 0.09], [0.55, 0.02]];
    g.addLoft(tailProf, 12, 8, (lx, ly, lz) => [-0.58 - ly * 0.85, 0.76 + ly * 0.35 + lz, lx]);
  } else if (archetype === 'weapon') {
    // Futuristic sword / blade + crossguard + hilt
    g.addBox(0, 1.05, 0, 0.11 * varScale, 1.25, 0.032);
    g.addBox(0, 0.42, 0, 0.44, 0.075, 0.085);
    const hiltProf = [[0, 0.055], [0.06, 0.036], [0.38, 0.038], [0.42, 0.05]];
    g.addLoft(hiltProf, 16, 10, (lx, ly, lz) => [lx, ly, lz]);
  } else if (archetype === 'prop') {
    // Architectural relic / treasure chest with banded lid
    g.addBox(0, 0.36, 0, 1.05 * varScale, 0.72, 0.72);
    g.addBox(0, 0.78, 0, 1.10 * varScale, 0.18, 0.76);
    g.addBox(0, 0.52, 0.38, 0.16, 0.22, 0.06);
  } else {
    // Sculpted stylized humanoid / android (supports A-Pose & T-Pose arms!)
    const profile = [
      [0.00, 0.09],
      [0.14, 0.11],
      [0.48, 0.15],
      [0.84, 0.19 * varScale],
      [1.06, 0.13],
      [1.26, 0.19],
      [1.40, 0.22 * varScale],
      [1.47, 0.08],
      [1.55, 0.065],
      [1.64, 0.125],
      [1.73, 0.105],
      [1.77, 0.015],
    ];
    g.addLoft(profile, segU, segV, (lx, ly, lz) => [lx, ly, lz], 1.08, 0.78);

    // Add articulated arms in T-Pose or A-Pose when requested (or humanoid prompt)
    if (pose === 't_pose' || pose === 'a_pose' || prompt.length > 0) {
      const armAngle = pose === 't_pose' ? 0.04 : pose === 'a_pose' ? 0.58 : 0.85;
      const armProf = [[0, 0.075], [0.28, 0.062], [0.56, 0.048], [0.64, 0.03]];
      for (const side of [-1, 1]) {
        g.addLoft(armProf, 14, 10, (lx, ly, lz) => {
          const ax = side * (0.21 + ly * Math.cos(armAngle));
          const ay = 1.36 - ly * Math.sin(armAngle) + lx * 0.4;
          const az = lz;
          return [ax, ay, az];
        });
      }
    }
  }

  const posArr = new Float32Array(g.positions);
  const normArr = new Float32Array(g.normals);
  const uvArr = new Float32Array(g.uvs);
  const idxArr = new Uint32Array(g.indices);

  const minPos = [Infinity, Infinity, Infinity];
  const maxPos = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < posArr.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      minPos[k] = Math.min(minPos[k], posArr[i + k]);
      maxPos[k] = Math.max(maxPos[k], posArr[i + k]);
    }
  }

  const posBuf = Buffer.from(posArr.buffer);
  const normBuf = Buffer.from(normArr.buffer);
  const uvBuf = Buffer.from(uvArr.buffer);
  const idxBuf = Buffer.from(idxArr.buffer);

  const pad4 = (buf) => {
    const rem = buf.length % 4;
    return rem === 0 ? buf : Buffer.concat([buf, Buffer.alloc(4 - rem)]);
  };

  const bPos = pad4(posBuf);
  const bNorm = pad4(normBuf);
  const bUv = pad4(uvBuf);
  const bIdx = pad4(idxBuf);
  const binChunkData = Buffer.concat([bPos, bNorm, bUv, bIdx]);

  const baseMat = STYLE_MATERIALS[artStyle] || STYLE_MATERIALS.scifi;
  // Subtle seed-driven hue tint so batch variations look distinct!
  const tintShift = (rng() - 0.5) * 0.16;
  const baseColor = [
    Math.max(0.04, Math.min(1, baseMat.baseColor[0] + tintShift)),
    Math.max(0.04, Math.min(1, baseMat.baseColor[1] - tintShift * 0.5)),
    Math.max(0.04, Math.min(1, baseMat.baseColor[2] + tintShift * 0.6)),
    1.0,
  ];

  const gltf = {
    asset: { version: '2.0', generator: 'Forge3D Studio Prompt-Aware GLB Builder' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: `Forge3D_${archetype}` }],
    materials: [
      {
        name: `Mat_Forge3D_${artStyle}`,
        pbrMetallicRoughness: {
          baseColorFactor: baseColor,
          metallicFactor: baseMat.metallic,
          roughnessFactor: baseMat.roughness,
        },
        emissiveFactor: baseMat.emissive,
      },
    ],
    meshes: [
      {
        name: 'Forge3D_Mesh',
        primitives: [
          {
            attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 },
            indices: 3,
            material: 0,
          },
        ],
      },
    ],
    buffers: [{ byteLength: binChunkData.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: posBuf.length, target: 34962 },
      { buffer: 0, byteOffset: bPos.length, byteLength: normBuf.length, target: 34962 },
      { buffer: 0, byteOffset: bPos.length + bNorm.length, byteLength: uvBuf.length, target: 34962 },
      { buffer: 0, byteOffset: bPos.length + bNorm.length + bUv.length, byteLength: idxBuf.length, target: 34963 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: posArr.length / 3, type: 'VEC3', min: minPos, max: maxPos },
      { bufferView: 1, componentType: 5126, count: normArr.length / 3, type: 'VEC3' },
      { bufferView: 2, componentType: 5126, count: uvArr.length / 2, type: 'VEC2' },
      { bufferView: 3, componentType: 5125, count: idxArr.length, type: 'SCALAR' },
    ],
  };

  let jsonBuf = Buffer.from(JSON.stringify(gltf), 'utf8');
  const jsonRem = jsonBuf.length % 4;
  if (jsonRem !== 0) {
    jsonBuf = Buffer.concat([jsonBuf, Buffer.from(' '.repeat(4 - jsonRem), 'utf8')]);
  }

  const totalLength = 12 + 8 + jsonBuf.length + 8 + binChunkData.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLength, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBuf.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4);

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binChunkData.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4);

  const glb = Buffer.concat([header, jsonHeader, jsonBuf, binHeader, binChunkData]);
  await fs.writeFile(outputPath, glb);
  return {
    vertices: posArr.length / 3,
    triangles: idxArr.length / 3,
    byteSize: glb.length,
    archetype,
  };
}
