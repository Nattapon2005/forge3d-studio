"""
Forge3D Studio — Shared Mesh Post-Processing & Auto-Retopology Module
Used by both Free Google Colab Worker and Modal Serverless Worker.
Handles:
  - Mesh cleanup (degenerate faces, unreferenced verts, normal fix)
  - Target Polycount Decimation (Quadric Simplification via fast_simplification / trimesh)
  - Optional X-axis Symmetry Enforcement
  - Height normalization (1.75m) & ground snapping (Y=0 in glTF Y-up)
  - Multi-format export (GLB, STL, OBJ)
"""

import io
import numpy as np
import trimesh


def postprocess_mesh(
    mesh_or_scene,
    target_polycount: int = 35000,
    normalize_height: float = 1.75,
    enforce_symmetry: bool = False,
):
    """Clean, decimate to target_polycount, normalize scale/ground, and return trimesh."""
    if isinstance(mesh_or_scene, trimesh.Scene):
        geoms = list(mesh_or_scene.geometry.values())
        if not geoms:
            return mesh_or_scene
        if len(geoms) == 1:
            mesh = geoms[0]
        else:
            mesh = trimesh.util.concatenate(geoms)
    else:
        mesh = mesh_or_scene

    if not isinstance(mesh, trimesh.Trimesh):
        return mesh

    # 1. Clean raw AI mesh soup
    mesh.remove_degenerate_faces()
    mesh.remove_duplicate_faces()
    mesh.remove_unreferenced_vertices()
    mesh.merge_vertices()
    try:
        trimesh.repair.fix_normals(mesh)
    except Exception:
        pass

    # 2. Target Polycount Auto-Decimation (Sloyd / Meshy style poly budget!)
    cur_faces = len(mesh.faces)
    if target_polycount > 0 and cur_faces > target_polycount * 1.05:
        try:
            mesh = mesh.simplify_quadric_decimation(face_count=int(target_polycount))
        except Exception:
            try:
                import fast_simplification
                v_out, f_out = fast_simplification.simplify(
                    np.asarray(mesh.vertices, dtype=np.float32),
                    np.asarray(mesh.faces, dtype=np.int32),
                    target_count=int(target_polycount),
                )
                mesh = trimesh.Trimesh(vertices=v_out, faces=f_out, process=True)
            except Exception:
                pass

    # 3. Optional X-Axis Symmetry Enforcement (mirror +X half -> -X cleanly)
    if enforce_symmetry:
        try:
            # Center X first so symmetry plane is at X = 0
            bx = mesh.bounds
            if bx is not None:
                mesh.apply_translation([-0.5 * (bx[0][0] + bx[1][0]), 0.0, 0.0])
            pos_half = mesh.slice_plane(plane_origin=[0.0, 0.0, 0.0], plane_normal=[1.0, 0.0, 0.0], cap=False)
            if pos_half is not None and len(pos_half.faces) > 16:
                neg_half = pos_half.copy()
                neg_half.vertices[:, 0] *= -1.0
                neg_half.invert()
                mesh = trimesh.util.concatenate([pos_half, neg_half])
                mesh.merge_vertices()
                trimesh.repair.fix_normals(mesh)
        except Exception:
            pass

    # 4. Normalize height to 1.75m and snap feet cleanly onto Y = 0 (glTF standard Y-up)
    bounds = mesh.bounds
    if bounds is not None:
        extents = bounds[1] - bounds[0]
        max_dim = float(max(extents[1], extents[0], extents[2], 1e-4))
        scale = normalize_height / max_dim
        mesh.apply_scale(scale)

        b2 = mesh.bounds
        cx = 0.5 * (b2[0][0] + b2[1][0])
        cz = 0.5 * (b2[0][2] + b2[1][2])
        min_y = b2[0][1]
        mesh.apply_translation([-cx, -min_y, -cz])

    return mesh


def export_mesh_bytes(mesh, fmt: str = "glb") -> bytes:
    buf = io.BytesIO()
    mesh.export(buf, file_type=fmt)
    return buf.getvalue()

