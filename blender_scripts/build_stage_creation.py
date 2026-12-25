import bpy
import bmesh
import math
import os


def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for col in [bpy.data.meshes, bpy.data.materials, bpy.data.lights, bpy.data.cameras]:
        for item in list(col):
            if item.users == 0:
                col.remove(item)


def set_input(node, ident, val):
    for inp in node.inputs:
        if inp.identifier == ident or inp.name == ident:
            inp.default_value = val
            return


def srgb_to_linear(col):
    return tuple((c ** 2.2) for c in col)


def make_mat(name, color, roughness=0.35, metallic=0.0, emission=(0, 0, 0), emission_strength=0.0):
    lin_col = srgb_to_linear(color)
    lin_em = srgb_to_linear(emission)
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.diffuse_color = (*lin_col, 1.0)
    bsdf = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf:
        set_input(bsdf, "Base Color", (*lin_col, 1.0))
        set_input(bsdf, "Roughness", roughness)
        set_input(bsdf, "Metallic", metallic)
        set_input(bsdf, "Emission Color", (*lin_em, 1.0))
        set_input(bsdf, "Emission Strength", emission_strength)
    return mat


def create_arc_bridge(name, r_in, r_out, z_bot, z_top, start_ang, end_ang, segs=48, mat=None):
    bm = bmesh.new()
    v_bi, v_bo, v_ti, v_to = [], [], [], []
    for i in range(segs + 1):
        ang = start_ang + (i / segs) * (end_ang - start_ang)
        ca, sa = math.cos(ang), math.sin(ang)
        v_bi.append(bm.verts.new((r_in * ca, r_in * sa, z_bot)))
        v_bo.append(bm.verts.new((r_out * ca, r_out * sa, z_bot)))
        v_ti.append(bm.verts.new((r_in * ca, r_in * sa, z_top)))
        v_to.append(bm.verts.new((r_out * ca, r_out * sa, z_top)))
    for i in range(segs):
        bm.faces.new((v_ti[i], v_to[i], v_to[i + 1], v_ti[i + 1]))
        bm.faces.new((v_bo[i], v_bi[i], v_bi[i + 1], v_bo[i + 1]))
        bm.faces.new((v_bi[i], v_ti[i], v_ti[i + 1], v_bi[i + 1]))
        bm.faces.new((v_to[i], v_bo[i], v_bo[i + 1], v_to[i + 1]))
    bm.faces.new((v_bi[0], v_bo[0], v_to[0], v_ti[0]))
    bm.faces.new((v_bo[-1], v_bi[-1], v_ti[-1], v_to[-1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    return obj


def build_creation_stage():
    clear_scene()

    mat_lapis = make_mat("CosmicLapisMat", (0.08, 0.14, 0.28), roughness=0.22, metallic=0.30)
    mat_marble = make_mat("CreationMarbleMat", (0.90, 0.90, 0.88), roughness=0.25, metallic=0.05)
    mat_gold = make_mat("AstrolabeGoldMat", (0.92, 0.74, 0.28), roughness=0.20, metallic=0.90, emission=(0.95, 0.78, 0.30), emission_strength=0.30)
    mat_glow = make_mat("StarlightGlowMat", (0.85, 0.95, 1.0), roughness=0.1, emission=(0.70, 0.90, 1.0), emission_strength=2.0)

    # Coordinate mapping: Three.js (x, y, z) <- Blender (x, -z, y)
    # Earth center in Three.js: (0, 3.6, -1) -> Blender (0, 1.0, 3.6)
    # Jehová in Three.js: (-6.0, 0.2, 4.0) -> Blender (-6.0, -4.0, 0.2)
    # Miguel in Three.js: (5.8, 0.2, 4.0) -> Blender (5.8, -4.0, 0.2)

    # 1. Twin Stepped Celestial Observation Dais for Jehová and Miguel
    for name, bx, by in [("JehovahDais", -6.0, -4.0), ("MichaelDais", 5.8, -4.0)]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=2.1, depth=0.22, location=(bx, by, 0.09))
        d1 = bpy.context.active_object
        d1.name = f"{name}_base"
        for p in d1.data.polygons:
            p.use_smooth = True
        d1.data.materials.append(mat_lapis)

        bpy.ops.mesh.primitive_torus_add(major_radius=2.1, minor_radius=0.045, major_segments=48, minor_segments=8, location=(bx, by, 0.20))
        trim = bpy.context.active_object
        trim.name = f"{name}_goldTrim"
        trim.data.materials.append(mat_gold)

        # Back decorative pillar & glowing star orb
        bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.24, depth=2.6, location=(bx * 1.15, by - 1.3, 1.3))
        pil = bpy.context.active_object
        pil.name = f"{name}_pillar"
        for p in pil.data.polygons:
            p.use_smooth = True
        pil.data.materials.append(mat_marble)

        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.22, location=(bx * 1.15, by - 1.3, 2.82))
        orb = bpy.context.active_object
        orb.name = f"{name}_orb"
        orb.data.materials.append(mat_glow)

    # 2. Sweeping Curved Celestial Bridge connecting the two observation platforms
    bridge = create_arc_bridge(
        "ObservatoryBridge",
        5.8, 8.6, -0.15, 0.16,
        math.radians(-155), math.radians(-25),
        segs=48, mat=mat_lapis
    )
    bridge_trim = create_arc_bridge(
        "ObservatoryBridgeTrim",
        5.76, 5.86, 0.14, 0.20,
        math.radians(-155), math.radians(-25),
        segs=48, mat=mat_gold
    )

    # 3. Cosmic Astrolabe / Armillary Base beneath the Earth (centered at Blender (0, 1.0, 0))
    earth_y = 1.0
    bpy.ops.mesh.primitive_torus_add(
        major_radius=4.6, minor_radius=0.08, major_segments=64, minor_segments=12,
        location=(0, earth_y, 0.0)
    )
    base_ring = bpy.context.active_object
    base_ring.name = "AstrolabeBaseRing"
    base_ring.data.materials.append(mat_gold)

    # Tilted golden armillary orbital rings framing the Earth (radius > 3.5 so they don't clip the planet!)
    for idx, (r, rx, ry) in enumerate([(4.15, 18, 12), (4.45, -24, -18)]):
        bpy.ops.mesh.primitive_torus_add(
            major_radius=r, minor_radius=0.045, major_segments=64, minor_segments=10,
            location=(0, earth_y, 3.6),
            rotation=(math.radians(rx), math.radians(ry), 0)
        )
        arm_ring = bpy.context.active_object
        arm_ring.name = f"ArmillaryRing_{idx}"
        arm_ring.data.materials.append(mat_gold)

    return True


def export_creation_stage(out_path):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    build_creation_stage()
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
    )
    return out_path
