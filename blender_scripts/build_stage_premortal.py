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


def set_input(bsdf, ident, val):
    for inp in bsdf.inputs:
        if inp.identifier == ident or inp.name == ident:
            inp.default_value = val
            return


def make_mat(name, color, roughness=0.35, metallic=0.0, emission=(0, 0, 0), emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.diffuse_color = (*color, 1.0)
    bsdf = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf:
        set_input(bsdf, "Base Color", (*color, 1.0))
        set_input(bsdf, "Roughness", roughness)
        set_input(bsdf, "Metallic", metallic)
        set_input(bsdf, "Emission Color", (*emission, 1.0))
        set_input(bsdf, "Emission Strength", emission_strength)
    return mat


def create_arc_tier(name, r_in, r_out, z_bottom, z_top, start_ang, end_ang, segs=48, mat=None):
    """Create a solid 3D semicircular amphitheater tier."""
    bm = bmesh.new()
    verts_bot_in = []
    verts_bot_out = []
    verts_top_in = []
    verts_top_out = []

    for i in range(segs + 1):
        t = i / segs
        ang = start_ang + t * (end_ang - start_ang)
        ca, sa = math.cos(ang), math.sin(ang)
        verts_bot_in.append(bm.verts.new((r_in * ca, r_in * sa, z_bottom)))
        verts_bot_out.append(bm.verts.new((r_out * ca, r_out * sa, z_bottom)))
        verts_top_in.append(bm.verts.new((r_in * ca, r_in * sa, z_top)))
        verts_top_out.append(bm.verts.new((r_out * ca, r_out * sa, z_top)))

    for i in range(segs):
        # Top face
        bm.faces.new((verts_top_in[i], verts_top_out[i], verts_top_out[i + 1], verts_top_in[i + 1]))
        # Bottom face
        bm.faces.new((verts_bot_out[i], verts_bot_in[i], verts_bot_in[i + 1], verts_bot_out[i + 1]))
        # Inner riser
        bm.faces.new((verts_bot_in[i], verts_top_in[i], verts_top_in[i + 1], verts_bot_in[i + 1]))
        # Outer riser
        bm.faces.new((verts_top_out[i], verts_bot_out[i], verts_bot_out[i + 1], verts_top_out[i + 1]))

    # End caps
    bm.faces.new((verts_bot_in[0], verts_bot_out[0], verts_top_out[0], verts_top_in[0]))
    bm.faces.new((verts_bot_out[-1], verts_bot_in[-1], verts_top_in[-1], verts_top_out[-1]))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    return obj


def create_fluted_pillar(name, x, y, z, height=9.5, radius=0.45, mat_marble=None, mat_gold=None):
    parent = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(parent)
    parent.location = (x, y, z)

    # Plinth base
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.25))
    base = bpy.context.active_object
    base.name = f"{name}_base"
    base.scale = (radius * 2.8, radius * 2.8, 0.5)
    base.data.materials.append(mat_marble)
    base.parent = parent

    # Gold torus collar at base
    bpy.ops.mesh.primitive_torus_add(major_radius=radius * 1.15, minor_radius=0.07, location=(0, 0, 0.55))
    collar_b = bpy.context.active_object
    collar_b.name = f"{name}_collarB"
    collar_b.data.materials.append(mat_gold)
    collar_b.parent = parent

    # Fluted shaft
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=radius, depth=height - 1.2, location=(0, 0, 0.55 + (height - 1.2) / 2))
    shaft = bpy.context.active_object
    shaft.name = f"{name}_shaft"
    bm = bmesh.new()
    bm.from_mesh(shaft.data)
    for v in bm.verts:
        if abs(v.co.z) < (height - 1.2) * 0.48:
            ang = math.atan2(v.co.y, v.co.x)
            flute = 1.0 - 0.055 * (0.5 + 0.5 * math.cos(ang * 10))
            v.co.x *= flute
            v.co.y *= flute
    bm.to_mesh(shaft.data)
    bm.free()
    for poly in shaft.data.polygons:
        poly.use_smooth = True
    shaft.data.materials.append(mat_marble)
    shaft.parent = parent

    # Gold torus collar at top
    bpy.ops.mesh.primitive_torus_add(major_radius=radius * 1.18, minor_radius=0.08, location=(0, 0, height - 0.65))
    collar_t = bpy.context.active_object
    collar_t.name = f"{name}_collarT"
    collar_t.data.materials.append(mat_gold)
    collar_t.parent = parent

    # Capital
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, height - 0.35))
    cap = bpy.context.active_object
    cap.name = f"{name}_cap"
    cap.scale = (radius * 2.9, radius * 2.9, 0.55)
    cap.data.materials.append(mat_marble)
    cap.parent = parent

    return parent


def build_premortal_stage():
    clear_scene()

    mat_floor = make_mat("CelestialFloorMat", (0.11, 0.17, 0.32), roughness=0.20, metallic=0.25)
    mat_tier = make_mat("TierMarbleMat", (0.18, 0.25, 0.42), roughness=0.28, metallic=0.15)
    mat_marble = make_mat("WhiteMarbleMat", (0.93, 0.92, 0.89), roughness=0.22, metallic=0.05)
    mat_gold = make_mat("CelestialGoldMat", (0.92, 0.75, 0.30), roughness=0.22, metallic=0.88, emission=(0.95, 0.78, 0.30), emission_strength=0.10)
    mat_glow = make_mat("CelestialGlowMat", (1.0, 0.95, 0.78), roughness=0.1, emission=(1.0, 0.92, 0.65), emission_strength=0.90)

    # Note: In Blender Z-up, -Y corresponds to Three.js +Z, and +Y corresponds to Three.js -Z!
    # So Three.js (x=0, z=-5.5) is Blender (x=0, y=5.5).
    # Wait: glTF export_yup=True maps Blender (X, Y, Z) -> glTF (X, Z, -Y)!
    # Let's verify:
    # Blender (0, 5.5, 0.2) -> glTF (0, 0.2, -5.5)! Exact match!
    # And Three.js RingGeometry(rIn, rOut, ..., -PI*0.15, PI*1.3) rotated -PI/2 on X:
    # Three.js angle theta: x = r*cos(theta), z = -r*sin(theta) -> Blender y = r*sin(theta)!

    # Main floor disc (radius 20.5)
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=20.5, depth=0.3, location=(0, 0, -0.15))
    floor = bpy.context.active_object
    floor.name = "CelestialFloor"
    floor.data.materials.append(mat_floor)

    # Central inlaid gold medallion rings
    for r in [3.2, 5.6, 17.2]:
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.05, major_segments=64, minor_segments=8, location=(0, 0, 0.01))
        ring = bpy.context.active_object
        ring.name = f"FloorGoldRing_{r}"
        ring.scale = (1.0, 1.0, 0.35)
        ring.data.materials.append(mat_gold)

    # 3 Semicircular Amphitheater Tiers (Blender angles matching Three.js -0.15*pi to +1.15*pi?
    # In Three.js: RingGeometry thetaStart=-0.15*PI, thetaLength=1.3*PI, then rotation.x = -PI/2.
    # Point (r cos t, r sin t, 0) rotated -PI/2 around X -> (r cos t, 0, -r sin t).
    # Since glTF maps Blender (X, Y, Z) -> Three.js (X, Z, -Y), Blender (r cos t, r sin t, z) -> Three.js (r cos t, z, -r sin t)!
    # So angles are IDENTICAL: -0.15*pi to 1.15*pi!)
    # Wait: in Three.js, spirits are at angle = -PI*0.1 to +PI*1.1, with x=cos(a)*r, z=sin(a)*r!
    # Notice z = +sin(a)*r in Three.js! For a in [-0.1*pi, 1.1*pi], sin(a) > 0, so z > 0 (front/south of throne at z=-5.5).
    # In Blender, to map to Three.js +Z, Blender Y must be NEGATIVE (-sin(a)*r)!
    # So in Blender, the arc is from -1.15*pi to +0.15*pi (around -Y, i.e., -PI/2)!
    for i in range(3):
        r_in = 6.0 + i * 3.5
        r_out = 9.0 + i * 3.5
        z_top = 0.15 + i * 0.30
        tier = create_arc_tier(
            f"CouncilTier_{i}",
            r_in, r_out, 0.0, z_top,
            -math.pi * 1.15, math.pi * 0.15,
            segs=48, mat=mat_tier
        )
        # Gold trim along front lip (arc only, not full circle)
        trim = create_arc_tier(
            f"TierTrim_{i}",
            r_in - 0.04, r_in + 0.05, z_top - 0.03, z_top + 0.02,
            -math.pi * 1.15, math.pi * 0.15,
            segs=48, mat=mat_gold
        )

    # Grand Throne Dais at Three.js (0, 0, -5.5) -> Blender (0, 5.5, 0)
    throne_y = 5.5
    for step_idx, (r, h, z_pos) in enumerate([(2.6, 0.25, 0.125), (2.0, 0.25, 0.375), (1.45, 0.30, 0.65)]):
        bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=r, depth=h, location=(0, throne_y, z_pos))
        step = bpy.context.active_object
        step.name = f"ThroneDais_{step_idx}"
        for poly in step.data.polygons:
            poly.use_smooth = True
        step.data.materials.append(mat_marble)

    # Sculpted Celestial Throne Seat + High Backrest (seat top at z ~ 1.50)
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, throne_y, 1.15))
    throne_base = bpy.context.active_object
    throne_base.name = "ThroneSeat"
    throne_base.scale = (1.5, 1.2, 0.72)
    throne_base.data.materials.append(mat_marble)

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, throne_y + 0.52, 2.35))
    throne_back = bpy.context.active_object
    throne_back.name = "ThroneBack"
    throne_back.scale = (1.6, 0.26, 2.4)
    throne_back.data.materials.append(mat_marble)

    # Golden halo arch behind throne
    bpy.ops.mesh.primitive_torus_add(
        major_radius=1.35, minor_radius=0.07, major_segments=40, minor_segments=12,
        location=(0, throne_y + 0.68, 2.75), rotation=(math.radians(90), 0, 0)
    )
    halo = bpy.context.active_object
    halo.name = "ThroneHalo"
    halo.data.materials.append(mat_gold)

    # Armrests
    for side in [-1, 1]:
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(side * 0.72, throne_y, 1.65))
        arm = bpy.context.active_object
        arm.name = f"ThroneArm_{side}"
        arm.scale = (0.18, 1.15, 0.32)
        arm.data.materials.append(mat_gold)

    # Semicircular Colonnade behind the Throne (around the northern/back arc, +Y in Blender)
    num_pillars = 9
    col_r = 16.8
    for i in range(num_pillars):
        ang = math.radians(15 + i * (150 / (num_pillars - 1)))
        px = col_r * math.cos(ang)
        py = col_r * math.sin(ang)
        create_fluted_pillar(f"ColonnadePillar_{i}", px, py, 0.0, height=10.0, radius=0.45, mat_marble=mat_marble, mat_gold=mat_gold)

        # Glowing celestial brazier orb between pillars
        if i < num_pillars - 1:
            ang_mid = ang + math.radians(150 / (num_pillars - 1) / 2)
            bx = (col_r - 1.2) * math.cos(ang_mid)
            by = (col_r - 1.2) * math.sin(ang_mid)
            bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.28, depth=1.6, location=(bx, by, 0.8))
            ped = bpy.context.active_object
            ped.name = f"LightPedestal_{i}"
            ped.data.materials.append(mat_marble)

            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.26, location=(bx, by, 1.85))
            orb = bpy.context.active_object
            orb.name = f"LightOrb_{i}"
            orb.data.materials.append(mat_glow)

    # Curved Architrave beam atop the colonnade
    arch = create_arc_tier(
        "ColonnadeArchitrave",
        col_r - 0.7, col_r + 0.7, 9.8, 10.6,
        math.radians(10), math.radians(170),
        segs=40, mat=mat_marble
    )

    return True


def export_premortal_stage(out_path):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    build_premortal_stage()
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
    )
    return out_path
