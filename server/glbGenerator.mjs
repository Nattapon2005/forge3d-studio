import fs from 'node:fs/promises';

/**
 * Generates a valid, self-contained binary GLTF 2.0 (.glb) sci-fi humanoid/sculpt crystal bust
 * for zero-GPU local testing and pipeline verification when no remote Colab/Modal GPU is connected yet.
 */
export async function writeDemoGlb(outputPath, options = {}) {
  const polyTarget = Number(options.polycount || 16000);
  const segU = polyTarget > 30000 ? 48 : 32;
  const segV = polyTarget > 30000 ? 36 : 24;

  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];

  // Sculpted stylized futuristic android torso + head + halo ring loft (height ~1.75m, grounded on Y=0 in glTF Y-up)
  const profile = [
    [0.00, 0.08],
    [0.12, 0.10],
    [0.45, 0.14],
    [0.82, 0.19],
    [1.06, 0.12],
    [1.26, 0.18],
    [1.40, 0.21],
    [1.46, 0.08],
    [1.54, 0.06],
    [1.62, 0.12],
    [1.72, 0.10],
    [1.76, 0.01],
  ];

  const interpRadius = (t) => {
    const h = t * 1.76;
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
    const y = v * 1.76;
    const rBase = interpRadius(v);
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const theta = u * Math.PI * 2;
      const ca = Math.cos(theta);
      const sa = Math.sin(theta);
      // Slight elliptical front-back depth + futuristic armor rib facet
      const rx = rBase * 1.08;
      const rz = rBase * 0.78;
      const x = rx * ca;
      const z = rz * sa;
      positions.push(x, y, z);

      const nx = ca / Math.max(0.01, rx);
      const nz = sa / Math.max(0.01, rz);
      const nLen = Math.hypot(nx, 0.12, nz) || 1;
      normals.push(nx / nLen, 0.12 / nLen, nz / nLen);
      uvs.push(u, v);
    }
  }

  for (let iv = 0; iv < segV; iv++) {
    for (let iu = 0; iu < segU; iu++) {
      const a = iv * (segU + 1) + iu;
      const b = a + 1;
      const c = a + (segU + 1);
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const posArr = new Float32Array(positions);
  const normArr = new Float32Array(normals);
  const uvArr = new Float32Array(uvs);
  const idxArr = new Uint32Array(indices);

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

  const gltf = {
    asset: { version: '2.0', generator: 'Forge3D Studio Demo Builder' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: 'Forge3D_Sculpt' }],
    materials: [
      {
        name: 'Mat_Forge3D_Ceramic',
        pbrMetallicRoughness: {
          baseColorFactor: [0.85, 0.90, 0.96, 1.0],
          metallicFactor: 0.18,
          roughnessFactor: 0.22,
        },
        emissiveFactor: [0.02, 0.12, 0.25],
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
  header.writeUInt32LE(0x46546c67, 0); // "glTF"
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLength, 8);

  const jsonHeader = Buffer.alloc(8);
  jsonHeader.writeUInt32LE(jsonBuf.length, 0);
  jsonHeader.writeUInt32LE(0x4e4f534a, 4); // "JSON"

  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(binChunkData.length, 0);
  binHeader.writeUInt32LE(0x004e4942, 4); // "BIN\0"

  const glb = Buffer.concat([header, jsonHeader, jsonBuf, binHeader, binChunkData]);
  await fs.writeFile(outputPath, glb);
  return {
    vertices: posArr.length / 3,
    triangles: idxArr.length / 3,
    byteSize: glb.length,
  };
}

