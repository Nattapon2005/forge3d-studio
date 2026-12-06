import fs from 'node:fs/promises';

/**
 * Forge3D Studio — Fast Local GLB PBR Material Re-Painter
 * Used in Local Demo Mode (and as instant fallback) to re-paint an existing .glb mesh
 * without altering geometry, matching a style preset or text prompt!
 */

export const REPAINT_PRESETS = {
  jarvis_pearl: {
    label: 'JARVIS Pearl & Cyan',
    baseColor: [0.88, 0.91, 0.96, 1.0],
    metallic: 0.14,
    roughness: 0.14,
    emissive: [0.02, 0.22, 0.48],
  },
  ironman_gold_red: {
    label: 'Iron Man Crimson & Gold',
    baseColor: [0.68, 0.08, 0.08, 1.0],
    metallic: 0.85,
    roughness: 0.18,
    emissive: [0.22, 0.16, 0.02],
  },
  cyberpunk_neon: {
    label: 'Cyberpunk Magenta-Cyan',
    baseColor: [0.06, 0.07, 0.14, 1.0],
    metallic: 0.72,
    roughness: 0.22,
    emissive: [0.38, 0.04, 0.36],
  },
  obsidian_carbon: {
    label: 'Stealth Obsidian Carbon',
    baseColor: [0.04, 0.05, 0.08, 1.0],
    metallic: 0.65,
    roughness: 0.34,
    emissive: [0.01, 0.12, 0.26],
  },
  brushed_titanium: {
    label: 'Aerospace Titanium',
    baseColor: [0.62, 0.66, 0.72, 1.0],
    metallic: 0.92,
    roughness: 0.24,
    emissive: [0.02, 0.08, 0.14],
  },
};

function inferMaterialFromPrompt(prompt = '', presetId = '') {
  if (presetId && REPAINT_PRESETS[presetId]) return REPAINT_PRESETS[presetId];
  const p = String(prompt).toLowerCase();
  if (p.includes('gold') || p.includes('red') || p.includes('crimson') || p.includes('iron')) {
    return REPAINT_PRESETS.ironman_gold_red;
  }
  if (p.includes('cyber') || p.includes('neon') || p.includes('pink') || p.includes('purple') || p.includes('magenta')) {
    return REPAINT_PRESETS.cyberpunk_neon;
  }
  if (p.includes('black') || p.includes('carbon') || p.includes('dark') || p.includes('stealth') || p.includes('obsidian')) {
    return REPAINT_PRESETS.obsidian_carbon;
  }
  if (p.includes('silver') || p.includes('chrome') || p.includes('titanium') || p.includes('metal')) {
    return REPAINT_PRESETS.brushed_titanium;
  }
  return REPAINT_PRESETS.jarvis_pearl;
}

export async function repaintGlbLocal({ inputPath, outputPath, prompt = '', presetId = '' }) {
  const buf = await fs.readFile(inputPath);
  if (buf.length < 20 || buf.subarray(0, 4).toString('utf8') !== 'glTF') {
    throw new Error('Source file is not a valid binary .glb');
  }

  let offset = 12;
  let gltf = null;
  let binChunk = null;

  while (offset + 8 <= buf.length) {
    const chunkLen = buf.readUInt32LE(offset);
    const chunkType = buf.readUInt32LE(offset + 4);
    const chunkData = buf.subarray(offset + 8, offset + 8 + chunkLen);
    if (chunkType === 0x4e4f534a) gltf = JSON.parse(chunkData.toString('utf8'));
    else if (chunkType === 0x004e4942) binChunk = chunkData;
    offset += 8 + chunkLen;
  }

  if (!gltf || !binChunk) throw new Error('Invalid GLB structure');

  const style = inferMaterialFromPrompt(prompt, presetId);
  if (!Array.isArray(gltf.materials) || gltf.materials.length === 0) {
    gltf.materials = [{ name: 'Forge3D_Repainted' }];
  }

  for (const mat of gltf.materials) {
    mat.pbrMetallicRoughness = mat.pbrMetallicRoughness || {};
    mat.pbrMetallicRoughness.baseColorFactor = style.baseColor;
    mat.pbrMetallicRoughness.metallicFactor = style.metallic;
    mat.pbrMetallicRoughness.roughnessFactor = style.roughness;
    mat.emissiveFactor = style.emissive;
  }

  let jsonBuf = Buffer.from(JSON.stringify(gltf), 'utf8');
  const rem = jsonBuf.length % 4;
  if (rem !== 0) jsonBuf = Buffer.concat([jsonBuf, Buffer.from(' '.repeat(4 - rem), 'utf8')]);

  const totalLen = 12 + 8 + jsonBuf.length + 8 + binChunk.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jsonHdr = Buffer.alloc(8);
  jsonHdr.writeUInt32LE(jsonBuf.length, 0);
  jsonHdr.writeUInt32LE(0x4e4f534a, 4);

  const binHdr = Buffer.alloc(8);
  binHdr.writeUInt32LE(binChunk.length, 0);
  binHdr.writeUInt32LE(0x004e4942, 4);

  const outBuf = Buffer.concat([header, jsonHdr, jsonBuf, binHdr, binChunk]);
  await fs.writeFile(outputPath, outBuf);
  return { styleLabel: style.label, byteSize: outBuf.length };
}

