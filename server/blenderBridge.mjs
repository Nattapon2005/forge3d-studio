import net from 'node:net';
import path from 'node:path';

/**
 * Direct TCP bridge to Blender's MCP for Blender / Forge3D Bridge addon (default 127.0.0.1:9876).
 * Phase 2 additions:
 *   - Auto Studio Lighting + Cycles GPU + 85mm Reference Camera
 *   - Auto PBR Clearcoat & Cyan Emissive Glow Polish
 *   - 1-Click Symmetrical Humanoid Auto-Rigging script
 *   - 1-Click GLB -> FBX conversion via live Blender
 *   - Live Blender connection ping
 */
export function buildBlenderImportScript(glbAbsolutePath, options = {}) {
  const safePath = glbAbsolutePath.replace(/\\/g, '/');
  const targetHeight = Number(options.targetHeight || 1.75);
  const clearScene = Boolean(options.clearScene);
  const setupStudio = options.setupStudio !== false;
  const enhancePbr = Boolean(options.enhancePbr);
  const autoRig = Boolean(options.autoRig);

  return `
import bpy
import math
from mathutils import Vector

filepath = r"${safePath}"
target_h = ${targetHeight}

${clearScene ? `
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
` : ''}

before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=filepath)
imported = [o for o in bpy.data.objects if o not in before]
meshes = [o for o in imported if o.type == 'MESH']

if meshes:
    root = bpy.data.objects.new("Forge3D_Imported_Root", None)
    bpy.context.scene.collection.objects.link(root)
    for o in imported:
        if o.parent is None:
            o.parent = root

    bpy.context.view_layer.update()
    deps = bpy.context.evaluated_depsgraph_get()
    all_pts = []
    for o in meshes:
        ev = o.evaluated_get(deps)
        all_pts.extend([ev.matrix_world @ Vector(c) for c in ev.bound_box])

    min_z = min(p.z for p in all_pts); max_z = max(p.z for p in all_pts)
    cur_h = max(0.001, max_z - min_z)
    scale_f = target_h / cur_h
    root.scale = (scale_f, scale_f, scale_f)
    bpy.context.view_layer.update()

    all_pts2 = []
    for o in meshes:
        ev = o.evaluated_get(deps)
        all_pts2.extend([ev.matrix_world @ Vector(c) for c in ev.bound_box])
    cx = 0.5 * (min(p.x for p in all_pts2) + max(p.x for p in all_pts2))
    cy = 0.5 * (min(p.y for p in all_pts2) + max(p.y for p in all_pts2))
    min_z2 = min(p.z for p in all_pts2)
    root.location = (-cx, -cy, -min_z2)
    bpy.context.view_layer.update()

${enhancePbr ? `
    # Phase 2 Auto PBR Polish: Glossy Clearcoat + smooth shading on imported meshes
    for o in meshes:
        for p in o.data.polygons:
            p.use_smooth = True
        for mat in o.data.materials:
            if mat and mat.use_nodes:
                bsdf = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
                if bsdf:
                    for cname in ('Coat Weight', 'Clearcoat'):
                        if cname in bsdf.inputs:
                            bsdf.inputs[cname].default_value = 0.85
                    for crname in ('Coat Roughness', 'Clearcoat Roughness'):
                        if crname in bsdf.inputs:
                            bsdf.inputs[crname].default_value = 0.04
` : ''}

${setupStudio ? `
    # Phase 2 Neutral Studio Lighting + 85mm Symmetrical Reference Camera
    scene = bpy.context.scene
    try:
        scene.render.engine = 'CYCLES'
        scene.cycles.use_denoising = True
    except Exception:
        pass
    scene.render.use_motion_blur = False
    if not bpy.data.objects.get("Forge3D_KeyLight"):
        def _add_light(name, loc, tgt, energy, sx, sy, col):
            ld = bpy.data.lights.new(name, type='AREA')
            ld.energy = energy; ld.shape = 'RECTANGLE'; ld.size = sx; ld.size_y = sy; ld.color = col
            lo = bpy.data.objects.new(name, ld)
            scene.collection.objects.link(lo)
            lo.location = loc
            lo.rotation_euler = (Vector(tgt) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
        _add_light("Forge3D_KeyLight", (1.8, -2.5, 2.3), (0, 0, 0.9), 150, 1.8, 2.4, (1.0, 0.99, 0.98))
        _add_light("Forge3D_FillLight", (-1.8, -2.4, 1.9), (0, 0, 0.9), 95, 2.0, 2.4, (0.94, 0.97, 1.0))
        _add_light("Forge3D_RimLight", (0.0, 2.2, 2.0), (0, 0, 1.0), 190, 1.8, 2.2, (0.78, 0.90, 1.0))
    if not bpy.data.objects.get("Forge3D_RefCam"):
        cd = bpy.data.cameras.new("Forge3D_RefCam")
        cd.lens = 85.0
        co = bpy.data.objects.new("Forge3D_RefCam", cd)
        scene.collection.objects.link(co)
        co.location = (0.0, -4.5, target_h * 0.52)
        co.rotation_euler = (Vector((0, 0, target_h * 0.50)) - co.location).to_track_quat('-Z', 'Y').to_euler()
        scene.camera = co
    for area in bpy.context.screen.areas:
        if area.type == 'VIEW_3D':
            for space in area.spaces:
                if space.type == 'VIEW_3D':
                    space.shading.type = 'MATERIAL'
                    break
` : ''}

${autoRig ? `
    # Phase 2 1-Click Symmetrical Humanoid Auto-Rig (scaled cleanly to target_h)
    arm_data = bpy.data.armatures.new("Forge3D_HumanoidRig")
    arm_obj = bpy.data.objects.new("Forge3D_HumanoidRig", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones
    H = target_h
    def _bone(name, head, tail, parent=None, connect=False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent:
            b.parent = parent
            b.use_connect = connect
        return b
    pelvis = _bone("Pelvis", (0, 0, H*0.52), (0, 0, H*0.60))
    spine1 = _bone("Spine_Lower", (0, 0, H*0.60), (0, 0, H*0.70), pelvis, True)
    spine2 = _bone("Spine_Chest", (0, 0, H*0.70), (0, 0, H*0.82), spine1, True)
    neck   = _bone("Neck", (0, 0, H*0.82), (0, 0, H*0.88), spine2, True)
    head   = _bone("Head", (0, 0, H*0.88), (0, 0, H*0.99), neck, True)
    for side, s in (("L", -1.0), ("R", 1.0)):
        clav  = _bone(f"Clavicle.{side}", (s*H*0.03, 0, H*0.81), (s*H*0.095, 0, H*0.805), spine2)
        uarm  = _bone(f"UpperArm.{side}", (s*H*0.095, 0, H*0.805), (s*H*0.16, 0.01, H*0.67), clav, True)
        farm  = _bone(f"Forearm.{side}", (s*H*0.16, 0.01, H*0.67), (s*H*0.22, -0.01, H*0.54), uarm, True)
        hand  = _bone(f"Hand.{side}", (s*H*0.22, -0.01, H*0.54), (s*H*0.25, -0.01, H*0.46), farm, True)
        thigh = _bone(f"Thigh.{side}", (s*H*0.052, 0, H*0.52), (s*H*0.042, 0, H*0.32), pelvis)
        shin  = _bone(f"Shin.{side}", (s*H*0.042, 0, H*0.32), (s*H*0.036, 0.01, H*0.06), thigh, True)
        foot  = _bone(f"Foot.{side}", (s*H*0.036, 0.01, H*0.06), (s*H*0.036, -0.08, H*0.01), shin, True)
    bpy.ops.object.mode_set(mode='OBJECT')
    arm_obj.show_in_front = True
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.select_set(True)
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    try:
        bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    except Exception:
        bpy.ops.object.parent_set(type='ARMATURE_NAME')
` : ''}

    print(f"Forge3D Studio imported {len(meshes)} meshes (height={target_h}m, studio=${setupStudio}, pbr=${enhancePbr}, rig=${autoRig}).")
else:
    print("Forge3D Studio: GLB imported, no mesh objects found.")
`.trim();
}

export function buildBlenderFbxExportScript(glbPath, fbxOutPath) {
  const safeIn = glbPath.replace(/\\/g, '/');
  const safeOut = fbxOutPath.replace(/\\/g, '/');
  return `
import bpy
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=r"${safeIn}")
imported = [o for o in bpy.data.objects if o not in before]
bpy.ops.object.select_all(action='DESELECT')
for o in imported:
    o.select_set(True)
bpy.ops.export_scene.fbx(filepath=r"${safeOut}", use_selection=True, path_mode='COPY', embed_textures=True)
for o in imported:
    bpy.data.objects.remove(o, do_unlink=True)
print("Exported FBX:", r"${safeOut}")
`.trim();
}

async function execBlenderSocket(code, host = '127.0.0.1', port = 9876, timeoutMs = 12000) {
  const payload = JSON.stringify({ type: 'execute_code', params: { code } });
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let raw = '';
    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      try { socket.destroy(); } catch {}
      resolve(res);
    };
    socket.setTimeout(timeoutMs);
    socket.connect(Number(port), host, () => socket.write(payload));
    socket.on('data', (chunk) => {
      raw += chunk.toString('utf8');
      try {
        const parsed = JSON.parse(raw);
        if (parsed.status === 'error') {
          finish({ ok: false, message: parsed.message || 'Blender returned an error', script: code });
        } else {
          finish({ ok: true, message: parsed.result?.result || 'Executed in Blender successfully!', script: code });
        }
      } catch {}
    });
    socket.on('timeout', () => finish({ ok: false, message: `Timed out connecting to Blender at ${host}:${port}`, script: code }));
    socket.on('error', (err) => finish({
      ok: false,
      message: `Cannot reach Blender at ${host}:${port} (${err.code || err.message}). Open Blender & connect MCP/Bridge.`,
      script: code,
    }));
  });
}

export async function sendGlbToBlender({
  glbPath,
  host = '127.0.0.1',
  port = 9876,
  targetHeight = 1.75,
  clearScene = false,
  setupStudio = true,
  enhancePbr = true,
  autoRig = false,
}) {
  const absPath = path.resolve(glbPath);
  const code = buildBlenderImportScript(absPath, { targetHeight, clearScene, setupStudio, enhancePbr, autoRig });
  return execBlenderSocket(code, host, port, 20000);
}

export async function convertGlbToFbxViaBlender({ glbPath, fbxOutPath, host = '127.0.0.1', port = 9876 }) {
  const code = buildBlenderFbxExportScript(path.resolve(glbPath), path.resolve(fbxOutPath));
  return execBlenderSocket(code, host, port, 25000);
}

export async function pingBlender(host = '127.0.0.1', port = 9876) {
  return execBlenderSocket('import bpy; print(f"Blender {bpy.app.version_string}")', host, port, 4000);
}
