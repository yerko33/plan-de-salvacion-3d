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


def make_mat(name, color, roughness=0.45, metallic=0.0, emission=(0, 0, 0), emission_strength=0.0):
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


def add_subsurf(obj, levels=1):
    mod = obj.modifiers.new(name="Subsurf", type='SUBSURF')
    mod.levels = levels
    mod.render_levels = levels
    for p in obj.data.polygons:
        p.use_smooth = True


def build_prop(prop_id):
    clear_scene()

    if prop_id == "pillar":
        mat_m = make_mat("PillarMarble", (0.96, 0.96, 0.94), roughness=0.22)
        mat_g = make_mat("PillarGold", (0.95, 0.78, 0.28), roughness=0.20, metallic=0.88)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.25))
        b = bpy.context.active_object
        b.scale = (1.25, 1.25, 0.5)
        b.data.materials.append(mat_m)
        bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.40, depth=9.0, location=(0, 0, 5.0))
        s = bpy.context.active_object
        for p in s.data.polygons:
            p.use_smooth = True
        s.data.materials.append(mat_m)
        bpy.ops.mesh.primitive_torus_add(major_radius=0.45, minor_radius=0.06, location=(0, 0, 0.55))
        bpy.context.active_object.data.materials.append(mat_g)
        bpy.ops.mesh.primitive_torus_add(major_radius=0.46, minor_radius=0.07, location=(0, 0, 9.45))
        bpy.context.active_object.data.materials.append(mat_g)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 9.75))
        c = bpy.context.active_object
        c.scale = (1.3, 1.3, 0.5)
        c.data.materials.append(mat_g)

    elif prop_id == "throne":
        mat_m = make_mat("ThroneMarble", (0.97, 0.96, 0.93), roughness=0.18)
        mat_g = make_mat("ThroneGold", (0.96, 0.78, 0.28), roughness=0.18, metallic=0.90, emission=(0.95, 0.80, 0.30), emission_strength=0.25)
        mat_h = make_mat("ThroneHalo", (1.0, 0.95, 0.72), emission=(1.0, 0.93, 0.65), emission_strength=1.8)
        for i in range(4):
            bpy.ops.mesh.primitive_cylinder_add(vertices=40, radius=3.9 - i * 0.55, depth=0.32, location=(0, 0, i * 0.32))
            st = bpy.context.active_object
            for p in st.data.polygons:
                p.use_smooth = True
            st.data.materials.append(mat_m)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 1.4))
        seat = bpy.context.active_object
        seat.scale = (1.9, 1.4, 0.55)
        seat.data.materials.append(mat_g)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0.58, 2.75))
        back = bpy.context.active_object
        back.scale = (1.9, 0.28, 3.0)
        back.data.materials.append(mat_m)
        for sx in (-0.85, 0.85):
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx, 0, 1.85))
            arm = bpy.context.active_object
            arm.scale = (0.22, 1.25, 0.65)
            arm.data.materials.append(mat_g)
        bpy.ops.mesh.primitive_torus_add(major_radius=2.55, minor_radius=0.075, major_segments=56, minor_segments=10, location=(0, 0.75, 3.0), rotation=(math.radians(90), 0, 0))
        bpy.context.active_object.data.materials.append(mat_h)

    elif prop_id == "tree":
        mat_bark = make_mat("TreeBark", (0.28, 0.18, 0.12), roughness=0.88)
        mat_leaf = make_mat("TreeFoliage", (0.16, 0.42, 0.28), roughness=0.72)
        bpy.ops.mesh.primitive_cone_add(vertices=14, radius1=0.34, radius2=0.14, depth=2.5, location=(0, 0, 1.25))
        trunk = bpy.context.active_object
        for p in trunk.data.polygons:
            p.use_smooth = True
        trunk.data.materials.append(mat_bark)
        clusters = [
            (0, 0, 3.0, 1.25),
            (-0.75, -0.4, 2.55, 0.88),
            (0.75, 0.35, 2.6, 0.90),
            (0.2, -0.7, 2.65, 0.82),
            (-0.2, 0.65, 2.7, 0.84),
        ]
        for idx, (cx, cy, cz, cr) in enumerate(clusters):
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=cr, location=(cx, cy, cz))
            cl = bpy.context.active_object
            cl.name = f"Canopy_{idx}"
            for p in cl.data.polygons:
                p.use_smooth = True
            cl.data.materials.append(mat_leaf)

    elif prop_id in ("house_ornate", "house_simple"):
        ornate = prop_id == "house_ornate"
        mat_w = make_mat("HouseWall", (0.98, 0.96, 0.90) if ornate else (0.78, 0.76, 0.74), roughness=0.22 if ornate else 0.68)
        mat_r = make_mat("HouseRoof", (0.95, 0.78, 0.28) if ornate else (0.45, 0.38, 0.34), roughness=0.28 if ornate else 0.65, metallic=0.55 if ornate else 0.0)
        mat_win = make_mat("HouseWindow", (1.0, 0.94, 0.68) if ornate else (0.65, 0.85, 0.98), emission=(1.0, 0.88, 0.50) if ornate else (0.35, 0.65, 0.95), emission_strength=1.4 if ornate else 0.6)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.9))
        body = bpy.context.active_object
        body.scale = (2.6, 2.2, 1.8)
        body.data.materials.append(mat_w)
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=2.1, radius2=0.0, depth=1.15, location=(0, 0, 2.38), rotation=(0, 0, math.radians(45)))
        roof = bpy.context.active_object
        roof.data.materials.append(mat_r)
        for wx in (-0.72, 0.72):
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(wx, -1.11, 1.05))
            w = bpy.context.active_object
            w.scale = (0.38, 0.08, 0.48)
            w.data.materials.append(mat_win)
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -1.11, 0.5))
        door = bpy.context.active_object
        door.scale = (0.5, 0.08, 1.0)
        door.data.materials.append(mat_win if ornate else mat_r)
        if ornate:
            for px in (-1.15, 1.15):
                bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.11, depth=1.8, location=(px, -1.25, 0.9))
                col = bpy.context.active_object
                for p in col.data.polygons:
                    p.use_smooth = True
                col.data.materials.append(mat_r)


def export_all_props(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    props = ["pillar", "throne", "tree", "house_ornate", "house_simple"]
    exported = []
    for p in props:
        build_prop(p)
        out_path = os.path.join(out_dir, f"prop_{p}.glb")
        bpy.ops.export_scene.gltf(
            filepath=out_path,
            export_format='GLB',
            export_yup=True,
            export_apply=True,
        )
        exported.append(out_path)
    return exported
