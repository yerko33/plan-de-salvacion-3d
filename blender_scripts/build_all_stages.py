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


def add_pillar(name, x, y, z, h=7.0, r=0.38, mat_body=None, mat_trim=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x, y, z + 0.25))
    base = bpy.context.active_object
    base.name = f"{name}_base"
    base.scale = (r * 2.6, r * 2.6, 0.5)
    base.data.materials.append(mat_body)

    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=r, depth=h - 0.9, location=(x, y, z + 0.45 + (h - 0.9) / 2))
    shaft = bpy.context.active_object
    shaft.name = f"{name}_shaft"
    for p in shaft.data.polygons:
        p.use_smooth = True
    shaft.data.materials.append(mat_body)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x, y, z + h - 0.22))
    cap = bpy.context.active_object
    cap.name = f"{name}_cap"
    cap.scale = (r * 2.7, r * 2.7, 0.45)
    cap.data.materials.append(mat_trim or mat_body)


def create_arc(name, r_in, r_out, z_bot, z_top, start_ang, end_ang, segs=48, mat=None):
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


def add_floor(name, radius, mat, z=-0.16):
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=radius, depth=0.3, location=(0, 0, z))
    fl = bpy.context.active_object
    fl.name = name
    fl.data.materials.append(mat)
    return fl


def add_colonnade(prefix, radius, count, start_deg, end_deg, h, mat_col, mat_trim, mat_orb=None):
    for i in range(count):
        ang = math.radians(start_deg + (i / max(1, count - 1)) * (end_deg - start_deg))
        px, py = radius * math.cos(ang), radius * math.sin(ang)
        add_pillar(f"{prefix}_P{i}", px, py, 0.0, h=h, r=0.38, mat_body=mat_col, mat_trim=mat_trim)
        if mat_orb and i < count - 1:
            ang_m = ang + math.radians((end_deg - start_deg) / max(1, count - 1) / 2)
            ox, oy = (radius - 1.0) * math.cos(ang_m), (radius - 1.0) * math.sin(ang_m)
            bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=0.22, depth=1.3, location=(ox, oy, 0.65))
            ped = bpy.context.active_object
            ped.name = f"{prefix}_Ped{i}"
            ped.data.materials.append(mat_col)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.20, location=(ox, oy, 1.48))
            orb = bpy.context.active_object
            orb.name = f"{prefix}_Orb{i}"
            orb.data.materials.append(mat_orb)
    create_arc(f"{prefix}_Arch", radius - 0.55, radius + 0.55, h - 0.1, h + 0.55, math.radians(start_deg - 4), math.radians(end_deg + 4), segs=36, mat=mat_col)


def build_stage(stage_id):
    clear_scene()

    if stage_id == "fall":
        # Edenic stone sanctuary border & golden-trimmed garden archway (doesn't overlap existing hills at y=0)
        mat_stone = make_mat("EdenStone", (0.76, 0.72, 0.64), roughness=0.65)
        mat_gold = make_mat("EdenGold", (0.90, 0.74, 0.28), roughness=0.25, metallic=0.85)
        mat_glow = make_mat("EdenGlow", (1.0, 0.94, 0.72), emission=(1.0, 0.92, 0.65), emission_strength=1.5)
        create_arc("EdenStoneBorder", 17.5, 19.2, -0.2, 0.45, 0, math.pi * 2, segs=64, mat=mat_stone)
        add_colonnade("EdenSanctuary", 16.5, 7, 25, 155, 6.5, mat_stone, mat_gold, mat_glow)

    elif stage_id == "veil":
        # Twin celestial-to-mortal threshold pillars & portal arch framing the Veil vortex
        mat_floor = make_mat("VeilFloor", (0.10, 0.13, 0.24), roughness=0.25, metallic=0.2)
        mat_marble = make_mat("VeilMarble", (0.86, 0.88, 0.95), roughness=0.22)
        mat_gold = make_mat("VeilGold", (0.90, 0.76, 0.36), roughness=0.22, metallic=0.88)
        mat_glow = make_mat("VeilGlow", (0.75, 0.88, 1.0), emission=(0.65, 0.82, 1.0), emission_strength=1.8)
        add_floor("VeilFloor", 15.0, mat_floor, z=-0.2)
        bpy.ops.mesh.primitive_torus_add(major_radius=5.2, minor_radius=0.10, major_segments=48, minor_segments=12, location=(0, 0, 3.2), rotation=(math.radians(90), 0, 0))
        arch = bpy.context.active_object
        arch.name = "VeilPortalArch"
        arch.data.materials.append(mat_gold)
        add_colonnade("VeilCol", 11.5, 6, 20, 160, 7.2, mat_marble, mat_gold, mat_glow)

    elif stage_id == "mortal":
        # Polished marble & sandstone courtyard with temple portico in background (Three.js z=-8 -> Blender y=8)
        mat_floor = make_mat("MortalFloor", (0.72, 0.68, 0.60), roughness=0.45)
        mat_marble = make_mat("MortalMarble", (0.92, 0.90, 0.86), roughness=0.25)
        mat_gold = make_mat("MortalGold", (0.88, 0.72, 0.28), roughness=0.25, metallic=0.85)
        mat_glow = make_mat("MortalLantern", (1.0, 0.90, 0.65), emission=(1.0, 0.88, 0.55), emission_strength=1.6)
        add_floor("MortalCourtyard", 18.5, mat_floor)
        # Covenant pathway inlays
        bpy.ops.mesh.primitive_torus_add(major_radius=8.5, minor_radius=0.06, major_segments=64, minor_segments=8, location=(0, 0, 0.01))
        ring = bpy.context.active_object
        ring.data.materials.append(mat_gold)
        # Temple portico behind eternal family
        for sx in (-3.2, -1.6, 1.6, 3.2):
            add_pillar(f"TemplePillar_{sx}", sx, 9.5, 0.0, h=6.2, r=0.32, mat_body=mat_marble, mat_trim=mat_gold)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 9.5, 6.45))
        ent = bpy.context.active_object
        ent.scale = (8.2, 1.2, 0.6)
        ent.data.materials.append(mat_marble)
        add_colonnade("MortalCol", 15.8, 7, 15, 165, 6.0, mat_marble, mat_gold, mat_glow)

    elif stage_id == "atonement":
        # Ancient Jerusalem stone courtyard & olive-grove arches
        mat_stone = make_mat("AtonementStone", (0.28, 0.26, 0.24), roughness=0.72)
        mat_arch = make_mat("AtonementArch", (0.48, 0.44, 0.38), roughness=0.65)
        mat_gold = make_mat("AtonementBronze", (0.78, 0.58, 0.25), roughness=0.32, metallic=0.80)
        mat_torch = make_mat("AtonementTorch", (1.0, 0.72, 0.30), emission=(1.0, 0.65, 0.22), emission_strength=2.2)
        add_floor("AtonementFloor", 18.5, mat_stone)
        add_colonnade("AtonementCol", 15.2, 8, 15, 165, 6.8, mat_arch, mat_gold, mat_torch)

    elif stage_id == "spirit-paradise":
        # Serene emerald & ivory garden sanctuary
        mat_floor = make_mat("ParadiseFloor", (0.14, 0.34, 0.24), roughness=0.45)
        mat_ivory = make_mat("ParadiseIvory", (0.95, 0.94, 0.90), roughness=0.22)
        mat_gold = make_mat("ParadiseGold", (0.92, 0.78, 0.34), roughness=0.22, metallic=0.85)
        mat_glow = make_mat("ParadiseGlow", (0.85, 1.0, 0.88), emission=(0.78, 1.0, 0.82), emission_strength=1.8)
        add_floor("ParadiseGround", 18.5, mat_floor)
        add_colonnade("ParadiseCol", 15.0, 8, 15, 165, 7.0, mat_ivory, mat_gold, mat_glow)

    elif stage_id == "spirit-prison":
        # Dark slate cavern amphitheater with amber braziers
        mat_slate = make_mat("PrisonSlate", (0.10, 0.10, 0.13), roughness=0.82)
        mat_basalt = make_mat("PrisonBasalt", (0.18, 0.18, 0.22), roughness=0.75)
        mat_iron = make_mat("PrisonIron", (0.22, 0.20, 0.20), roughness=0.45, metallic=0.85)
        mat_amber = make_mat("PrisonAmber", (1.0, 0.60, 0.18), emission=(1.0, 0.55, 0.15), emission_strength=2.5)
        add_floor("PrisonFloor", 18.5, mat_slate)
        add_colonnade("PrisonCol", 15.2, 8, 15, 165, 7.5, mat_basalt, mat_iron, mat_amber)

    elif stage_id == "resurrection":
        # Grand white marble & gold Judgment Hall
        mat_floor = make_mat("ResFloor", (0.86, 0.86, 0.90), roughness=0.20, metallic=0.10)
        mat_marble = make_mat("ResMarble", (0.96, 0.96, 0.98), roughness=0.18)
        mat_gold = make_mat("ResGold", (0.95, 0.78, 0.28), roughness=0.18, metallic=0.90, emission=(0.95, 0.80, 0.30), emission_strength=0.25)
        mat_glow = make_mat("ResGlow", (1.0, 0.96, 0.80), emission=(1.0, 0.94, 0.72), emission_strength=2.0)
        add_floor("ResFloor", 18.5, mat_floor)
        for r in (4.5, 9.0, 13.5):
            bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.045, major_segments=64, minor_segments=8, location=(0, 0, 0.01))
            bpy.context.active_object.data.materials.append(mat_gold)
        add_colonnade("ResCol", 15.5, 9, 15, 165, 8.5, mat_marble, mat_gold, mat_glow)

    elif stage_id == "celestial":
        # Radiant Crystal & Gold Celestial City Terrace
        mat_floor = make_mat("CelFloor", (0.93, 0.90, 0.84), roughness=0.16, metallic=0.15)
        mat_gold = make_mat("CelGold", (0.95, 0.78, 0.28), roughness=0.20, metallic=0.90, emission=(1.0, 0.85, 0.30), emission_strength=0.10)
        mat_glow = make_mat("CelGlow", (1.0, 0.96, 0.80), emission=(1.0, 0.93, 0.68), emission_strength=0.95)
        add_floor("CelestialFloor", 20.5, mat_floor)
        for r in (5.0, 9.5, 14.5):
            bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.055, major_segments=64, minor_segments=8, location=(0, 0, 0.01))
            bpy.context.active_object.data.materials.append(mat_gold)
        add_colonnade("CelCol", 16.8, 10, 10, 170, 9.5, mat_floor, mat_gold, mat_glow)

    elif stage_id == "terrestrial":
        # Silver-and-sapphire Moonlit Sanctuary
        mat_floor = make_mat("TerFloor", (0.18, 0.24, 0.40), roughness=0.22, metallic=0.22)
        mat_alab = make_mat("TerAlabaster", (0.86, 0.90, 0.98), roughness=0.20)
        mat_silver = make_mat("TerSilver", (0.82, 0.88, 0.96), roughness=0.18, metallic=0.90)
        mat_glow = make_mat("TerGlow", (0.80, 0.90, 1.0), emission=(0.75, 0.88, 1.0), emission_strength=2.0)
        add_floor("TerrestrialFloor", 18.5, mat_floor)
        bpy.ops.mesh.primitive_torus_add(major_radius=8.0, minor_radius=0.05, major_segments=64, minor_segments=8, location=(0, 0, 0.01))
        bpy.context.active_object.data.materials.append(mat_silver)
        add_colonnade("TerCol", 15.2, 8, 15, 165, 7.8, mat_alab, mat_silver, mat_glow)

    elif stage_id == "telestial":
        # Amethyst & starlight observatory garden
        mat_floor = make_mat("TelFloor", (0.14, 0.12, 0.24), roughness=0.26, metallic=0.20)
        mat_stone = make_mat("TelStone", (0.58, 0.52, 0.72), roughness=0.30)
        mat_silver = make_mat("TelSilver", (0.78, 0.74, 0.92), roughness=0.22, metallic=0.85)
        mat_glow = make_mat("TelGlow", (0.82, 0.70, 1.0), emission=(0.78, 0.62, 1.0), emission_strength=2.0)
        add_floor("TelestialFloor", 18.5, mat_floor)
        bpy.ops.mesh.primitive_torus_add(major_radius=7.5, minor_radius=0.05, major_segments=64, minor_segments=8, location=(0, 0, 0.01))
        bpy.context.active_object.data.materials.append(mat_silver)
        add_colonnade("TelCol", 15.0, 8, 15, 165, 7.2, mat_stone, mat_silver, mat_glow)

    elif stage_id == "rebellion":
        # Shattered obsidian & crimson sky-citadel for War in Heaven
        mat_floor = make_mat("RebFloor", (0.09, 0.05, 0.08), roughness=0.45, metallic=0.35)
        mat_basalt = make_mat("RebBasalt", (0.16, 0.08, 0.12), roughness=0.65)
        mat_crimson = make_mat("RebCrimson", (0.65, 0.08, 0.10), roughness=0.30, metallic=0.6, emission=(0.80, 0.10, 0.12), emission_strength=0.6)
        mat_ember = make_mat("RebEmber", (1.0, 0.25, 0.15), emission=(1.0, 0.20, 0.10), emission_strength=2.4)
        add_floor("RebellionFloor", 18.5, mat_floor)
        bpy.ops.mesh.primitive_torus_add(major_radius=6.2, minor_radius=0.06, major_segments=64, minor_segments=8, location=(0, 0, 0.01))
        bpy.context.active_object.data.materials.append(mat_crimson)
        add_colonnade("RebCol", 15.2, 8, 15, 165, 7.5, mat_basalt, mat_crimson, mat_ember)

    elif stage_id == "outer-darkness":
        # Abyssal obsidian void terrace with dim crimson embers
        mat_floor = make_mat("OuterFloor", (0.04, 0.04, 0.06), roughness=0.75, metallic=0.15)
        mat_obs = make_mat("OuterObsidian", (0.08, 0.07, 0.10), roughness=0.65)
        mat_iron = make_mat("OuterIron", (0.18, 0.14, 0.16), roughness=0.45, metallic=0.80)
        mat_dim = make_mat("OuterDim", (0.45, 0.08, 0.08), emission=(0.45, 0.06, 0.06), emission_strength=1.2)
        add_floor("OuterDarknessFloor", 18.0, mat_floor)
        add_colonnade("OuterCol", 14.5, 7, 20, 160, 7.0, mat_obs, mat_iron, mat_dim)


def export_all_stages(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    stages = [
        "fall", "veil", "mortal", "atonement",
        "spirit-paradise", "spirit-prison", "resurrection",
        "celestial", "terrestrial", "telestial",
        "rebellion", "outer-darkness",
    ]
    exported = []
    for st in stages:
        build_stage(st)
        out_path = os.path.join(out_dir, f"stage_{st}.glb")
        bpy.ops.export_scene.gltf(
            filepath=out_path,
            export_format='GLB',
            export_yup=True,
            export_apply=True,
        )
        exported.append(out_path)
    return exported
