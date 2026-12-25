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


def make_pbr_mat(
    name,
    color,
    roughness=0.55,
    metallic=0.0,
    subsurface=0.0,
    emission=(0, 0, 0),
    emission_strength=0.0,
    bump_scale=0.0,
    bump_freq=40.0,
):
    lin_col = srgb_to_linear(color)
    lin_em = srgb_to_linear(emission)
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.diffuse_color = (*lin_col, 1.0)
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf:
        set_input(bsdf, "Base Color", (*lin_col, 1.0))
        set_input(bsdf, "Roughness", roughness)
        set_input(bsdf, "Metallic", metallic)
        set_input(bsdf, "Subsurface Weight", subsurface)
        set_input(bsdf, "Emission Color", (*lin_em, 1.0))
        set_input(bsdf, "Emission Strength", emission_strength)

        if bump_scale > 0.0:
            tex_coord = nt.nodes.new('ShaderNodeTexCoord')
            noise = nt.nodes.new('ShaderNodeTexNoise')
            noise.inputs['Scale'].default_value = bump_freq
            noise.inputs['Detail'].default_value = 6.0
            noise.inputs['Roughness'].default_value = 0.65
            bump = nt.nodes.new('ShaderNodeBump')
            bump.inputs['Strength'].default_value = bump_scale
            bump.inputs['Distance'].default_value = 0.01
            nt.links.new(tex_coord.outputs['Object'], noise.inputs['Vector'])
            nt.links.new(noise.outputs['Fac'], bump.inputs['Height'])
            norm_in = next((i for i in bsdf.inputs if i.identifier == 'Normal' or i.name == 'Normal'), None)
            if norm_in:
                nt.links.new(bump.outputs['Normal'], norm_in)
    return mat


def add_empty(name, loc=(0, 0, 0), parent=None):
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = 'PLAIN_AXES'
    empty.empty_display_size = 0.025
    bpy.context.collection.objects.link(empty)
    empty.location = loc
    if parent:
        empty.parent = parent
    return empty


def add_subsurf(obj, levels=1):
    mod = obj.modifiers.new(name="Subsurf", type='SUBSURF')
    mod.levels = levels
    mod.render_levels = levels
    for poly in obj.data.polygons:
        poly.use_smooth = True


def create_draped_lathe(name, profile_rz, segments=32, mat=None, folds=9, fold_amp=0.012, asym=0.0):
    """Create a revolved mesh with realistic multi-harmonic cloth folds."""
    bm = bmesh.new()
    rings = []
    for r_base, z in profile_rz:
        ring = []
        for i in range(segments):
            ang = 2.0 * math.pi * i / segments
            r = r_base
            if folds > 0 and fold_amp > 0:
                # Multi-harmonic natural fabric drape
                drape = (
                    0.65 * math.sin(ang * folds + z * 2.0)
                    + 0.35 * math.cos(ang * (folds * 2 - 1) - z * 3.2)
                )
                r += fold_amp * drape
            if asym != 0.0:
                r += asym * math.sin(ang)
            ring.append(bm.verts.new((r * math.cos(ang), r * math.sin(ang), z)))
        rings.append(ring)

    for j in range(len(rings) - 1):
        for i in range(segments):
            ni = (i + 1) % segments
            bm.faces.new((rings[j][i], rings[j][ni], rings[j + 1][ni], rings[j + 1][i]))
    if profile_rz[0][0] > 0.002:
        bm.faces.new(list(reversed(rings[0])))
    if profile_rz[-1][0] > 0.002:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    add_subsurf(obj, 1)
    return obj


def build_realistic_head(head_parent, mat_skin, mat_hair, mat_eye_w, mat_iris, mat_pupil, mat_lip,
                         female=False, has_long_hair=False, has_beard=False, dark_wings=False):
    """Sculpt an anatomically proportioned human head with eye sockets, nose, lips, ears, hair, and beard."""
    # High-res UV sphere sculpted into realistic cranium, cheekbones, orbital sockets, jaw & chin
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=28, radius=0.138, location=(0, 0, 0.015))
    cranium = bpy.context.active_object
    cranium.name = "cranium"
    cranium.scale = (0.82 if female else 0.86, 0.96, 1.08)
    cranium.data.materials.append(mat_skin)

    bm = bmesh.new()
    bm.from_mesh(cranium.data)
    for v in bm.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        # Forward face is -Y
        if y < -0.02:
            # Smoothly narrow temples
            if z > -0.02:
                temple_t = max(0.0, (abs(x) - 0.05) / 0.07)
                v.co.x *= (1.0 - 0.06 * temple_t)
            # Eye sockets (recessed around x=±0.040, z=0.018)
            for sx in (-0.040, 0.040):
                d_eye = math.sqrt((x - sx) ** 2 + (z - 0.018) ** 2)
                if d_eye < 0.034:
                    push = math.cos((d_eye / 0.034) * (math.pi / 2))
                    v.co.y += 0.016 * push
            # Brow ridge above eyes
            if 0.032 < z < 0.060 and abs(x) < 0.072:
                v.co.y -= 0.008 * math.cos((abs(x) / 0.072) * (math.pi / 2))
            # Chin & Jawline taper
            if z < -0.025:
                t = min(1.0, (-z - 0.025) / 0.11)
                v.co.x *= max(0.45, 1.0 - 0.48 * t)
                if abs(x) < 0.032 and z < -0.085:
                    v.co.y -= 0.012
        if y > 0.03 and z < -0.04:
            v.co.y *= 0.82
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(cranium.data)
    bm.free()
    add_subsurf(cranium, 1)
    cranium.parent = head_parent

    # Sculpted Nose (bridge + tip + nostrils)
    bpy.ops.mesh.primitive_cube_add(size=0.028, location=(0, -0.130, -0.005))
    nose = bpy.context.active_object
    nose.name = "nose"
    bm = bmesh.new()
    bm.from_mesh(nose.data)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges, cuts=2, use_grid_fill=True)
    for v in bm.verts:
        # Taper top bridge, widen bottom nostrils
        if v.co.z > 0:
            v.co.x *= 0.55
            v.co.y *= 0.75
        else:
            v.co.x *= 0.95
            v.co.y *= 1.15
        v.co.z *= 1.55
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(nose.data)
    bm.free()
    nose.rotation_euler = (math.radians(-16), 0, 0)
    nose.data.materials.append(mat_skin)
    add_subsurf(nose, 2)
    nose.parent = head_parent

    # Realistic Eyes (sclera + larger iris + pupil + serene upper eyelid + arched brows) + Ears
    for side, label in [(-1, "R"), (1, "L")]:
        ex, ey, ez = side * 0.040, -0.114, 0.018

        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.015, location=(ex, ey, ez))
        eye_w = bpy.context.active_object
        eye_w.name = f"eyeWhite_{label}"
        eye_w.scale = (1.05, 0.85, 0.88)
        eye_w.data.materials.append(mat_eye_w)
        eye_w.parent = head_parent

        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.011, location=(ex, ey - 0.008, ez))
        iris = bpy.context.active_object
        iris.name = f"iris_{label}"
        iris.scale = (1.0, 0.45, 1.0)
        iris.data.materials.append(mat_iris)
        iris.parent = head_parent

        bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.0055, location=(ex, ey - 0.011, ez))
        pupil = bpy.context.active_object
        pupil.name = f"pupil_{label}"
        pupil.scale = (1.0, 0.4, 1.0)
        pupil.data.materials.append(mat_pupil)
        pupil.parent = head_parent

        # Upper Eyelid (hoods top ~25% of eye for calm serene expression)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.0165, location=(ex, ey - 0.001, ez + 0.005))
        lid = bpy.context.active_object
        lid.name = f"eyelid_{label}"
        lid.scale = (1.12, 0.92, 0.58)
        lid.data.materials.append(mat_skin)
        lid.parent = head_parent

        # Arched Eyebrow
        bpy.ops.mesh.primitive_cube_add(size=0.014, location=(ex, ey - 0.012, ez + 0.020))
        brow = bpy.context.active_object
        brow.name = f"brow_{label}"
        brow.scale = (2.3, 0.55, 0.42)
        brow_tilt = 14 if dark_wings else -4
        brow.rotation_euler = (0, math.radians(side * brow_tilt), math.radians(side * -6))
        brow.data.materials.append(mat_hair)
        add_subsurf(brow, 1)
        brow.parent = head_parent

        # Sculpted Ear
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=12, ring_count=10, radius=0.024, location=(side * 0.114, 0.008, -0.004)
        )
        ear = bpy.context.active_object
        ear.name = f"ear_{label}"
        ear.scale = (0.35, 0.65, 1.15)
        ear.rotation_euler = (0, 0, math.radians(side * 12))
        ear.data.materials.append(mat_skin)
        add_subsurf(ear, 1)
        ear.parent = head_parent

    # Sculpted Upper & Lower Lips
    for lip_name, z_off, sx, sz in [("upperLip", -0.056, 1.45, 0.38), ("lowerLip", -0.064, 1.25, 0.44)]:
        bpy.ops.mesh.primitive_cube_add(size=0.018, location=(0, -0.122, z_off))
        lip = bpy.context.active_object
        lip.name = lip_name
        lip.scale = (sx, 0.55, sz)
        lip.data.materials.append(mat_lip)
        add_subsurf(lip, 2)
        lip.parent = head_parent

    # Hair cap with sculpted wavy strand ridges
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=0.145, location=(0, 0.010, 0.024))
    hair_cap = bpy.context.active_object
    hair_cap.name = "hairCap"
    hair_cap.scale = (0.85 if female else 0.89, 0.98, 1.06)
    bm = bmesh.new()
    bm.from_mesh(hair_cap.data)
    for v in bm.verts:
        # Leave forehead & face open
        if v.co.y < -0.03 and v.co.z < 0.050:
            v.co.y = -0.012
        # Add subtle hair lock waves
        ang = math.atan2(v.co.y, v.co.x)
        r_xy = math.sqrt(v.co.x ** 2 + v.co.y ** 2)
        if r_xy > 0.02:
            wave = 0.005 * math.sin(ang * 14 + v.co.z * 18)
            v.co.x += wave * (v.co.x / r_xy)
            v.co.y += wave * (v.co.y / r_xy)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(hair_cap.data)
    bm.free()
    hair_cap.data.materials.append(mat_hair)
    add_subsurf(hair_cap, 1)
    hair_cap.parent = head_parent

    if has_long_hair or female:
        len_z = -0.26 if female else -0.19
        hair_long_profile = [(0.148, len_z), (0.136, len_z * 0.5), (0.120, 0.0)]
        hair_long = create_draped_lathe(
            "hairLong", hair_long_profile, segments=24, mat=mat_hair, folds=10, fold_amp=0.009
        )
        hair_long.location = (0, 0.040, -0.012)
        hair_long.scale = (0.94, 0.68, 1.0)
        hair_long.parent = head_parent

    if has_beard:
        # Sculpted full beard + mustache framing the lips naturally
        bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.072, location=(0, -0.062, -0.102))
        beard = bpy.context.active_object
        beard.name = "beard"
        beard.scale = (0.98, 0.88, 1.22)
        bm = bmesh.new()
        bm.from_mesh(beard.data)
        for v in bm.verts:
            ang = math.atan2(v.co.y, v.co.x)
            v.co.x += 0.003 * math.sin(ang * 12 + v.co.z * 20)
            if v.co.z < -0.04:
                v.co.x *= 0.78
        bm.to_mesh(beard.data)
        bm.free()
        beard.data.materials.append(mat_hair)
        add_subsurf(beard, 1)
        beard.parent = head_parent

        # Connected Mustache framing upper lip downward into beard
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.034, minor_radius=0.0075, major_segments=20, minor_segments=8,
            location=(0, -0.104, -0.055), rotation=(math.radians(110), 0, 0)
        )
        stache = bpy.context.active_object
        stache.name = "mustache"
        stache.scale = (1.05, 0.82, 0.75)
        stache.data.materials.append(mat_hair)
        add_subsurf(stache, 1)
        stache.parent = head_parent


def build_realistic_hand(name_prefix, side, elbow_parent, mat_skin):
    """Build an articulated realistic hand with palm, thumb, and 4 curved fingers."""
    bpy.ops.mesh.primitive_cube_add(size=0.046, location=(0, -0.004, -0.252))
    palm = bpy.context.active_object
    palm.name = f"{name_prefix}_hand"
    palm.scale = (0.72, 0.44, 0.95)
    palm.data.materials.append(mat_skin)
    add_subsurf(palm, 2)
    palm.parent = elbow_parent

    # Thumb
    bpy.ops.mesh.primitive_cube_add(size=0.016, location=(-side * 0.020, -0.014, -0.246))
    thumb = bpy.context.active_object
    thumb.name = f"{name_prefix}_thumb"
    thumb.scale = (0.65, 0.70, 1.55)
    thumb.rotation_euler = (math.radians(-22), math.radians(side * 25), 0)
    thumb.data.materials.append(mat_skin)
    add_subsurf(thumb, 1)
    thumb.parent = elbow_parent

    # 4 Fingers
    finger_specs = [
        (-side * 0.014, 0.032),
        (-side * 0.005, 0.036),
        (side * 0.005, 0.034),
        (side * 0.014, 0.027),
    ]
    for idx, (fx, flen) in enumerate(finger_specs):
        bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.0055, depth=flen, location=(fx, -0.004, -0.274 - flen * 0.35))
        finger = bpy.context.active_object
        finger.name = f"{name_prefix}_finger_{idx}"
        finger.rotation_euler = (math.radians(-10), 0, 0)
        finger.data.materials.append(mat_skin)
        add_subsurf(finger, 1)
        finger.parent = elbow_parent


def build_realistic_foot(name_prefix, knee_parent, mat_skin, mat_sandal):
    """Build a sculpted foot wearing a strapped leather sandal."""
    bpy.ops.mesh.primitive_cube_add(size=0.068, location=(0, -0.040, -0.376))
    foot = bpy.context.active_object
    foot.name = f"{name_prefix}_foot"
    foot.scale = (0.86, 1.95, 0.42)
    foot.data.materials.append(mat_skin)
    add_subsurf(foot, 2)
    foot.parent = knee_parent

    # Leather sandal sole
    bpy.ops.mesh.primitive_cube_add(size=0.072, location=(0, -0.042, -0.394))
    sole = bpy.context.active_object
    sole.name = f"{name_prefix}_sole"
    sole.scale = (0.94, 2.05, 0.16)
    sole.data.materials.append(mat_sandal)
    add_subsurf(sole, 1)
    sole.parent = knee_parent

    # Sandal strap across instep
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.036, minor_radius=0.005, major_segments=18, minor_segments=6,
        location=(0, -0.036, -0.376), rotation=(math.radians(65), 0, 0)
    )
    strap = bpy.context.active_object
    strap.name = f"{name_prefix}_strap"
    strap.scale = (1.05, 0.9, 1.2)
    strap.data.materials.append(mat_sandal)
    strap.parent = knee_parent


def build_wing(name, side, mat, dark=False):
    """Create a multi-layered sculpted feathered wing."""
    wing_group = add_empty(name)
    feather_count = 9
    for i in range(feather_count):
        t = i / (feather_count - 1)
        length = 0.78 - 0.34 * t
        width = 0.088 - 0.022 * t
        bpy.ops.mesh.primitive_cube_add(size=1.0)
        f = bpy.context.active_object
        f.name = f"{name}_feather_{i}"
        f.scale = (width, 0.012, length)
        angle_y = side * math.radians(18 + i * 10)
        angle_x = math.radians(14 + i * 2.8) if not dark else math.radians(24 + i * 3.5)
        f.rotation_euler = (angle_x, angle_y, side * math.radians(-10))
        f.location = (
            side * (0.14 + 0.24 * math.sin(t * 1.4)),
            0.08 + 0.04 * t,
            0.22 - 0.30 * t,
        )
        f.data.materials.append(mat)
        add_subsurf(f, 1)
        f.parent = wing_group
    return wing_group


def build_character(
    archetype="male",
    robe_color=(0.92, 0.91, 0.88),
    sash_color=(0.65, 0.14, 0.16),
    skin_color=(0.85, 0.64, 0.50),
    hair_color=(0.18, 0.11, 0.07),
    has_sash=True,
    has_long_hair=False,
    has_beard=False,
    has_wings=False,
    dark_wings=False,
    has_halo=False,
    female=False,
):
    clear_scene()

    mat_robe = make_pbr_mat("RobeMat", robe_color, roughness=0.78, bump_scale=0.14, bump_freq=65.0)
    mat_sash = make_pbr_mat("SashMat", sash_color, roughness=0.52, metallic=0.12 if has_halo else 0.0, bump_scale=0.10, bump_freq=80.0)
    mat_skin = make_pbr_mat("SkinMat", skin_color, roughness=0.44, subsurface=0.18, bump_scale=0.04, bump_freq=120.0)
    mat_hair = make_pbr_mat("HairMat", hair_color, roughness=0.72, bump_scale=0.18, bump_freq=90.0)
    mat_eye_white = make_pbr_mat("EyeWhiteMat", (0.97, 0.97, 0.98), roughness=0.12)
    iris_col = (0.78, 0.12, 0.10) if dark_wings else (0.16, 0.28, 0.42)
    mat_iris = make_pbr_mat("IrisMat", iris_col, roughness=0.08)
    mat_pupil = make_pbr_mat("PupilMat", (0.02, 0.02, 0.02), roughness=0.05)
    mat_lip = make_pbr_mat("LipMat", (0.68, 0.40, 0.35), roughness=0.42)
    mat_sandal = make_pbr_mat("SandalMat", (0.26, 0.15, 0.08), roughness=0.68, bump_scale=0.12, bump_freq=70.0)
    mat_wing = make_pbr_mat(
        "WingMat",
        (0.12, 0.06, 0.08) if dark_wings else (0.98, 0.98, 0.96),
        roughness=0.50,
        emission=(0.98, 0.94, 0.80) if (has_wings and not dark_wings) else (0, 0, 0),
        emission_strength=0.25 if (has_wings and not dark_wings) else 0.0,
    )

    root = add_empty("CharacterRoot", (0, 0, 0))
    hip = add_empty("hipPivot", (0, 0, 0.82), root)

    # Lower draped robe with deep vertical folds
    skirt_w = 1.12 if female else 1.05
    skirt_profile = [
        (0.25 * skirt_w, -0.74),
        (0.225 * skirt_w, -0.56),
        (0.195 * skirt_w, -0.36),
        (0.168, -0.18),
        (0.152, -0.02),
        (0.146, 0.06),
    ]
    skirt = create_draped_lathe("skirt", skirt_profile, segments=32, mat=mat_robe, folds=10, fold_amp=0.015)
    skirt.scale = (1.06, 0.86, 1.0)
    skirt.parent = hip

    torso = add_empty("torsoPivot", (0, 0, 0.02), hip)

    # Chest / upper tunic
    chest_top = 0.175 if female else 0.195
    chest_mid = 0.160 if female else 0.175
    chest_waist = 0.135 if female else 0.148
    chest_profile = [
        (chest_waist, -0.03),
        (chest_waist + 0.006, 0.10),
        (chest_mid, 0.26),
        (chest_top, 0.40),
        (chest_top - 0.032, 0.49),
        (0.072, 0.53),
    ]
    chest = create_draped_lathe("chest", chest_profile, segments=28, mat=mat_robe, folds=7, fold_amp=0.005)
    chest.scale = (1.14, 0.72, 1.0)
    chest.parent = torso

    # Waist belt + hanging sash tails
    belt_profile = [
        (chest_waist + 0.008, -0.025),
        (chest_waist + 0.016, 0.015),
        (chest_waist + 0.008, 0.055),
    ]
    belt = create_draped_lathe("belt", belt_profile, segments=28, mat=mat_sash, folds=4, fold_amp=0.003)
    belt.scale = (1.15, 0.76, 1.0)
    belt.parent = torso

    if has_sash:
        # Draped diagonal mantle sash (wraps cleanly over shoulder and chest)
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.198, minor_radius=0.028, major_segments=36, minor_segments=12, location=(0, 0, 0.27)
        )
        sash = bpy.context.active_object
        sash.name = "sash"
        sash.rotation_euler = (math.radians(54), math.radians(24), 0)
        sash.scale = (0.98, 0.88, 1.38)
        sash.data.materials.append(mat_sash)
        add_subsurf(sash, 1)
        sash.parent = torso

        # Hanging front sash tail from waist
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.10, -0.14, -0.16))
        tail = bpy.context.active_object
        tail.name = "sashTail"
        tail.scale = (0.065, 0.014, 0.34)
        tail.rotation_euler = (math.radians(-6), math.radians(5), 0)
        tail.data.materials.append(mat_sash)
        add_subsurf(tail, 1)
        tail.parent = torso

    if has_wings:
        wings_root = add_empty("wings", (0, 0.10, 0.36), torso)
        for side, lbl in [(-1, "R"), (1, "L")]:
            w = build_wing(f"wing_{lbl}", side, mat_wing, dark=dark_wings)
            w.parent = wings_root

    # Neck & Collar trim
    neck_r = 0.048 if female else 0.056
    neck_profile = [(neck_r + 0.006, 0.50), (neck_r, 0.56), (neck_r - 0.002, 0.62)]
    neck = create_draped_lathe("neck", neck_profile, segments=18, mat=mat_skin, folds=0)
    neck.parent = torso

    if has_sash or has_halo:
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.088, minor_radius=0.012, major_segments=24, minor_segments=8, location=(0, 0, 0.525)
        )
        collar = bpy.context.active_object
        collar.name = "collarTrim"
        collar.data.materials.append(mat_sash)
        collar.parent = torso

    # Head
    head = add_empty("headGroup", (0, 0, 0.72), torso)
    if has_halo:
        mat_halo = make_pbr_mat(
            "HaloMat", (0.98, 0.84, 0.35), roughness=0.2, metallic=0.85,
            emission=(1.0, 0.88, 0.40), emission_strength=1.4
        )
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.22, minor_radius=0.014, major_segments=36, minor_segments=10,
            location=(0, 0.08, 0.04), rotation=(math.radians(90), 0, 0)
        )
        halo = bpy.context.active_object
        halo.name = "halo"
        halo.data.materials.append(mat_halo)
        halo.parent = head

    build_realistic_head(
        head, mat_skin, mat_hair, mat_eye_white, mat_iris, mat_pupil, mat_lip,
        female=female, has_long_hair=has_long_hair, has_beard=has_beard, dark_wings=dark_wings
    )

    # Arms with natural shoulder drape, flared sleeves & articulated hands
    arm_x = 0.205 if female else 0.222
    for side, prefix in [(-1, "rightArm"), (1, "leftArm")]:
        shoulder = add_empty(f"{prefix}_shoulder", (side * arm_x, 0, 0.44), torso)

        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.064, location=(0, 0, -0.01))
        sh_cap = bpy.context.active_object
        sh_cap.name = f"{prefix}_shoulderCap"
        sh_cap.scale = (0.92, 0.88, 1.04)
        sh_cap.data.materials.append(mat_robe)
        add_subsurf(sh_cap, 1)
        sh_cap.parent = shoulder

        sleeve_prof = [(0.075, -0.275), (0.062, -0.14), (0.065, 0.01)]
        sleeve = create_draped_lathe(f"{prefix}_upper", sleeve_prof, segments=18, mat=mat_robe, folds=5, fold_amp=0.004)
        sleeve.parent = shoulder

        elbow = add_empty(f"{prefix}_elbow", (0, 0, -0.265), shoulder)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.043, location=(0, 0, 0))
        el_cap = bpy.context.active_object
        el_cap.name = f"{prefix}_elbowCap"
        el_cap.data.materials.append(mat_skin)
        el_cap.parent = elbow

        forearm_prof = [(0.032, -0.235), (0.040, -0.12), (0.044, 0.01)]
        forearm = create_draped_lathe(f"{prefix}_forearm", forearm_prof, segments=16, mat=mat_skin, folds=0)
        forearm.parent = elbow

        build_realistic_hand(prefix, side, elbow, mat_skin)

    # Legs & strapped sandals
    for side, prefix in [(-1, "rightLeg"), (1, "leftLeg")]:
        leg_p = add_empty(f"{prefix}_legPivot", (side * 0.10, 0, 0.0), hip)
        thigh_prof = [(0.066, -0.41), (0.076, -0.20), (0.082, 0.0)]
        thigh = create_draped_lathe(f"{prefix}_thigh", thigh_prof, segments=16, mat=mat_robe, folds=0)
        thigh.parent = leg_p

        knee_p = add_empty(f"{prefix}_kneePivot", (0, 0, -0.42), leg_p)
        shin_prof = [(0.044, -0.38), (0.054, -0.20), (0.062, 0.0)]
        shin = create_draped_lathe(f"{prefix}_shin", shin_prof, segments=16, mat=mat_skin, folds=0)
        shin.parent = knee_p

        build_realistic_foot(prefix, knee_p, mat_skin, mat_sandal)

    return root


def export_all_characters(out_dir):
    os.makedirs(out_dir, exist_ok=True)
    configs = [
        ("char_male.glb", dict(archetype="male", robe_color=(0.88, 0.87, 0.82), sash_color=(0.55, 0.42, 0.25), has_sash=False)),
        ("char_female.glb", dict(archetype="female", robe_color=(0.94, 0.90, 0.84), sash_color=(0.72, 0.56, 0.28), female=True, has_long_hair=True)),
        ("char_jesus.glb", dict(archetype="jesus", robe_color=(0.96, 0.96, 0.94), sash_color=(0.65, 0.14, 0.16), has_sash=True, has_long_hair=True, has_beard=True)),
        ("char_father.glb", dict(archetype="father", robe_color=(0.99, 0.98, 0.95), sash_color=(0.94, 0.78, 0.28), hair_color=(0.86, 0.88, 0.92), has_sash=True, has_long_hair=True, has_beard=True, has_halo=True)),
        ("char_angel.glb", dict(archetype="angel", robe_color=(0.98, 0.97, 0.92), sash_color=(0.95, 0.80, 0.30), has_sash=True, has_wings=True)),
        ("char_lucifer.glb", dict(archetype="lucifer", robe_color=(0.12, 0.08, 0.10), sash_color=(0.55, 0.06, 0.08), skin_color=(0.76, 0.62, 0.56), hair_color=(0.06, 0.05, 0.06), has_sash=True, has_wings=True, dark_wings=True)),
    ]
    exported = []
    for filename, kw in configs:
        build_character(**kw)
        out_path = os.path.join(out_dir, filename)
        bpy.ops.export_scene.gltf(
            filepath=out_path,
            export_format='GLB',
            export_yup=True,
            export_apply=True,
        )
        exported.append(out_path)
    return exported
