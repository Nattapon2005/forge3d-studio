import fs from 'node:fs/promises';

/**
 * Pure Node.js GLB 2.0 -> Binary STL converter (for 3D printing & CAD — zero external dependencies!).
 * Reads POSITION & INDICES accessors from all mesh primitives in a binary .glb and writes a standard Binary STL.
 */
export async function convertGlbToStlBuffer(glbFilePath) {
  const buf = await fs.readFile(glbFilePath);
  if (buf.length < 20 || buf.subarray(0, 4).toString('utf8') !== 'glTF') {
    throw new Error('Invalid GLB file header');
  }

  // Parse GLB chunks: JSON chunk (0x4E4F534A) and BIN chunk (0x004E4942)
  let offset = 12;
  let gltf = null;
  let binBuf = null;

  while (offset + 8 <= buf.length) {
    const chunkLen = buf.readUInt32LE(offset);
    const chunkType = buf.readUInt32LE(offset + 4);
    const chunkData = buf.subarray(offset + 8, offset + 8 + chunkLen);
    if (chunkType === 0x4e4f534a) {
      gltf = JSON.parse(chunkData.toString('utf8'));
    } else if (chunkType === 0x004e4942) {
      binBuf = chunkData;
    }
    offset += 8 + chunkLen;
  }

  if (!gltf || !binBuf) {
    throw new Error('GLB missing JSON or BIN chunk');
  }

  const readAccessor = (accIndex) => {
    const acc = gltf.accessors[accIndex];
    const bv = gltf.bufferViews[acc.bufferView];
    const byteOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const compSize = acc.componentType === 5126 || acc.componentType === 5125 ? 4 : acc.componentType === 5123 ? 2 : 1;
    const typeCount = acc.type === 'VEC3' ? 3 : acc.type === 'VEC2' ? 2 : 1;
    const stride = bv.byteStride || compSize * typeCount;
    const out = new Float32Array(acc.count * typeCount);

    for (let i = 0; i < acc.count; i++) {
      const base = byteOffset + i * stride;
      for (let k = 0; k < typeCount; k++) {
        const p = base + k * compSize;
        if (acc.componentType === 5126) out[i * typeCount + k] = binBuf.readFloatLE(p);
        else if (acc.componentType === 5125) out[i * typeCount + k] = binBuf.readUInt32LE(p);
        else if (acc.componentType === 5123) out[i * typeCount + k] = binBuf.readUInt16LE(p);
        else out[i * typeCount + k] = binBuf.readUInt8(p);
      }
    }
    return out;
  };

  // Collect triangles as flat array of 9 floats (v0, v1, v2)
  const tris = [];
  for (const mesh of gltf.meshes || []) {
    for (const prim of mesh.primitives || []) {
      if (prim.attributes?.POSITION === undefined) continue;
      const pos = readAccessor(prim.attributes.POSITION);
      const indices = prim.indices !== undefined ? readAccessor(prim.indices) : null;
      const triCount = indices ? Math.floor(indices.length / 3) : Math.floor(pos.length / 9);

      for (let t = 0; t < triCount; t++) {
        const i0 = indices ? indices[t * 3] : t * 3;
        const i1 = indices ? indices[t * 3 + 1] : t * 3 + 1;
        const i2 = indices ? indices[t * 3 + 2] : t * 3 + 2;
        // Convert glTF Y-up -> 3D print Z-up (x, -z, y) in millimeters (* 1000) or meters (* 100 for 175mm figure!)
        const scale = 100.0; // 1.75m -> 175mm tabletop figure scale
        const x0 = pos[i0 * 3] * scale, y0 = -pos[i0 * 3 + 2] * scale, z0 = pos[i0 * 3 + 1] * scale;
        const x1 = pos[i1 * 3] * scale, y1 = -pos[i1 * 3 + 2] * scale, z1 = pos[i1 * 3 + 1] * scale;
        const x2 = pos[i2 * 3] * scale, y2 = -pos[i2 * 3 + 2] * scale, z2 = pos[i2 * 3 + 1] * scale;
        tris.push(x0, y0, z0, x1, y1, z1, x2, y2, z2);
      }
    }
  }

  const numTris = Math.floor(tris.length / 9);
  const stlBuf = Buffer.alloc(84 + numTris * 50);
  stlBuf.write('Forge3D Studio Binary STL (100mm/m tabletop scale)', 0, 'ascii');
  stlBuf.writeUInt32LE(numTris, 80);

  let ptr = 84;
  for (let t = 0; t < numTris; t++) {
    const o = t * 9;
    const ax = tris[o + 3] - tris[o], ay = tris[o + 4] - tris[o + 1], az = tris[o + 5] - tris[o + 2];
    const bx = tris[o + 6] - tris[o], by = tris[o + 7] - tris[o + 1], bz = tris[o + 8] - tris[o + 2];
    let nx = ay * bz - az * by;
    let ny = az * bx - ax * bz;
    let nz = ax * by - ay * bx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;

    stlBuf.writeFloatLE(nx, ptr); ptr += 4;
    stlBuf.writeFloatLE(ny, ptr); ptr += 4;
    stlBuf.writeFloatLE(nz, ptr); ptr += 4;
    for (let k = 0; k < 9; k++) {
      stlBuf.writeFloatLE(tris[o + k], ptr);
      ptr += 4;
    }
    stlBuf.writeUInt16LE(0, ptr);
    ptr += 2;
  }

  return { buffer: stlBuf, triangles: numTris };
}

