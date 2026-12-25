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


def make_mat(name, color, roughness=0.55, metallic=0.0, subsurface=0.0, emission=(0, 0, 0), emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.diffuse_color = (*color, 1.0)
    bsdf = next((n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    if bsdf:
        set_input(bsdf, "Base Color", (*color, 1.0))
        set_input(bsdf, "Roughness", roughness)
        set_input(bsdf, "Metallic", metallic)
        set_input(bsdf, "Subsurface Weight", subsurface)
        set_input(bsdf, "Emission Color", (*emission, 1.0))
        set_input(bsdf, "Emission Strength", emission_strength)
    return mat


def add_empty(name, loc=(0, 0, 0), parent=None):
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = 'PLAIN_AXES'
    empty.empty_display_size = 0.03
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


def create_lathe_mesh(name, profile_rz, segments=24, mat=None, folds=0, fold_amp=0.0):
    bm = bmesh.new()
    rings = []
    for r_base, z in profile_rz:
        ring = []
        for i in range(segments):
            ang = 2.0 * math.pi * i / segments
            r = r_base
            if folds > 0 and fold_amp > 0:
                r += fold_amp * math.sin(ang * folds + z * 2.5)
            x = r * math.cos(ang)
            y = r * math.sin(ang)
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for j in range(len(rings) - 1):
        for i in range(segments):
            ni = (i + 1) % segments
            bm.faces.new((rings[j][i], rings[j][ni], rings[j + 1][ni], rings[j + 1][i]))
    if profile_rz[0][0] > 0.001:
        bm.faces.new(list(reversed(rings[0])))
    if profile_rz[-1][0] > 0.001:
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


def build_wing(name, side, mat, dark=False):
    """Create a layered, sculpted wing with primary and secondary feathers."""
    wing_group = add_empty(name)
    feather_count = 7
    for i in range(feather_count):
        t = i / (feather_count - 1)
        length = 0.72 - 0.28 * t
        width = 0.085 - 0.02 * t
        bpy.ops.mesh.primitive_cube_add(size=1.0)
        f = bpy.context.active_object
        f.name = f"{name}_feather_{i}"
        f.scale = (width, 0.015, length)
        # Fan outward and downward
        angle_y = side * math.radians(22 + i * 11)
        angle_x = math.radians(14 + i * 3) if not dark else math.radians(24 + i * 4)
        f.rotation_euler = (angle_x, angle_y, side * math.radians(-12))
        f.location = (
            side * (0.14 + 0.22 * math.sin(t * 1.4)),
            0.08 + 0.04 * t,
            0.22 - 0.28 * t,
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

    mat_robe = make_mat("RobeMat", robe_color, roughness=0.78)
    mat_sash = make_mat("SashMat", sash_color, roughness=0.60)
    mat_skin = make_mat("SkinMat", skin_color, roughness=0.45, subsurface=0.15)
    mat_hair = make_mat("HairMat", hair_color, roughness=0.75)
    mat_eye_white = make_mat("EyeWhiteMat", (0.96, 0.97, 0.98), roughness=0.15)
    iris_col = (0.75, 0.12, 0.10) if dark_wings else (0.15, 0.22, 0.32)
    mat_iris = make_mat("IrisMat", iris_col, roughness=0.1)
    mat_lip = make_mat("LipMat", (0.68, 0.42, 0.36), roughness=0.45)
    mat_sandal = make_mat("SandalMat", (0.28, 0.17, 0.10), roughness=0.7)
    mat_wing = make_mat(
        "WingMat",
        (0.14, 0.07, 0.09) if dark_wings else (0.98, 0.98, 0.96),
        roughness=0.55,
        emission=(0.98, 0.94, 0.80) if (has_wings and not dark_wings) else (0, 0, 0),
        emission_strength=0.25 if (has_wings and not dark_wings) else 0.0,
    )

    root = add_empty("CharacterRoot", (0, 0, 0))
    hip = add_empty("hipPivot", (0, 0, 0.82), root)

    # Lower robe / skirt with vertical cloth folds (overlaps waist cleanly)
    skirt_w = 1.12 if female else 1.05
    skirt_profile = [
        (0.24 * skirt_w, -0.74),
        (0.22 * skirt_w, -0.58),
        (0.19 * skirt_w, -0.38),
        (0.165, -0.18),
        (0.150, -0.02),
        (0.145, 0.06),
    ]
    skirt = create_lathe_mesh("skirt", skirt_profile, segments=28, mat=mat_robe, folds=8, fold_amp=0.014)
    skirt.scale = (1.06, 0.86, 1.0)
    skirt.parent = hip

    torso = add_empty("torsoPivot", (0, 0, 0.02), hip)

    # Chest / upper tunic (natural human proportions, overlaps waist)
    chest_top = 0.175 if female else 0.195
    chest_mid = 0.160 if female else 0.175
    chest_waist = 0.135 if female else 0.148
    chest_profile = [
        (chest_waist, -0.03),
        (chest_waist + 0.005, 0.10),
        (chest_mid, 0.26),
        (chest_top, 0.40),
        (chest_top - 0.035, 0.49),
        (0.072, 0.53),
    ]
    chest = create_lathe_mesh("chest", chest_profile, segments=24, mat=mat_robe, folds=5, fold_amp=0.004)
    chest.scale = (1.14, 0.72, 1.0)
    chest.parent = torso

    # Waist belt (snug around waist)
    belt_profile = [
        (chest_waist + 0.008, -0.025),
        (chest_waist + 0.015, 0.015),
        (chest_waist + 0.008, 0.055),
    ]
    belt = create_lathe_mesh("belt", belt_profile, segments=24, mat=mat_sash)
    belt.scale = (1.15, 0.76, 1.0)
    belt.parent = torso

    # Diagonal shoulder mantle sash (wraps over shoulder and chest, inside arms)
    if has_sash:
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.195, minor_radius=0.028, major_segments=32, minor_segments=12, location=(0, 0, 0.27)
        )
        sash = bpy.context.active_object
        sash.name = "sash"
        sash.rotation_euler = (math.radians(54), math.radians(24), 0)
        sash.scale = (0.96, 0.86, 1.38)
        sash.data.materials.append(mat_sash)
        add_subsurf(sash, 1)
        sash.parent = torso

    # Wings
    if has_wings:
        wings_root = add_empty("wings", (0, 0.10, 0.36), torso)
        for side, lbl in [(-1, "R"), (1, "L")]:
            w = build_wing(f"wing_{lbl}", side, mat_wing, dark=dark_wings)
            w.parent = wings_root

    # Neck
    neck_r = 0.048 if female else 0.056
    neck_profile = [(neck_r + 0.006, 0.50), (neck_r, 0.56), (neck_r - 0.002, 0.62)]
    neck = create_lathe_mesh("neck", neck_profile, segments=16, mat=mat_skin)
    neck.parent = torso

    # Golden collar trim for Father / Jesus / Angels
    if has_sash or has_halo:
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.088, minor_radius=0.012, major_segments=24, minor_segments=8, location=(0, 0, 0.525)
        )
        collar = bpy.context.active_object
        collar.name = "collarTrim"
        collar.data.materials.append(mat_sash)
        collar.parent = torso

    # Head group
    head = add_empty("headGroup", (0, 0, 0.72), torso)

    if has_halo:
        mat_halo = make_mat("HaloMat", (0.98, 0.84, 0.35), roughness=0.2, metallic=0.85, emission=(1.0, 0.88, 0.40), emission_strength=1.4)
        bpy.ops.mesh.primitive_torus_add(
            major_radius=0.22, minor_radius=0.014, major_segments=36, minor_segments=10,
            location=(0, 0.08, 0.04), rotation=(math.radians(90), 0, 0)
        )
        halo = bpy.context.active_object
        halo.name = "halo"
        halo.data.materials.append(mat_halo)
        halo.parent = head

    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=20, radius=0.142, location=(0, 0, 0.01))
    cranium = bpy.context.active_object
    cranium.name = "cranium"
    cranium.scale = (0.83 if female else 0.87, 0.95, 1.07)
    cranium.data.materials.append(mat_skin)
    bm = bmesh.new()
    bm.from_mesh(cranium.data)
    for v in bm.verts:
        if v.co.z < -0.02:
            t = (-v.co.z - 0.02) / 0.13
            v.co.x *= max(0.52, 1.0 - 0.44 * t)
            if v.co.y < 0:
                v.co.y *= (1.0 + 0.12 * t)
        if -0.01 < v.co.z < 0.04 and v.co.y < -0.08:
            v.co.y -= 0.010
    bm.to_mesh(cranium.data)
    bm.free()
    add_subsurf(cranium, 1)
    cranium.parent = head

    # Nose
    bpy.ops.mesh.primitive_cube_add(size=0.028, location=(0, -0.138, -0.01))
    nose = bpy.context.active_object
    nose.name = "nose"
    nose.scale = (0.60, 0.90, 1.35)
    nose.rotation_euler = (math.radians(-18), 0, 0)
    nose.data.materials.append(mat_skin)
    add_subsurf(nose, 2)
    nose.parent = head

    # Eyes, Brows, Ears
    for side, label in [(-1, "R"), (1, "L")]:
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=14, ring_count=10, radius=0.017, location=(side * 0.045, -0.122, 0.022)
        )
        eye_w = bpy.context.active_object
        eye_w.name = f"eyeWhite_{label}"
        eye_w.scale = (1.1, 0.65, 0.82)
        eye_w.data.materials.append(mat_eye_white)
        eye_w.parent = head

        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=12, ring_count=8, radius=0.0095, location=(side * 0.045, -0.130, 0.022)
        )
        iris = bpy.context.active_object
        iris.name = f"iris_{label}"
        iris.scale = (1.0, 0.5, 1.0)
        iris.data.materials.append(mat_iris)
        iris.parent = head

        bpy.ops.mesh.primitive_cube_add(size=0.014, location=(side * 0.045, -0.129, 0.046))
        brow = bpy.context.active_object
        brow.name = f"brow_{label}"
        brow.scale = (1.9, 0.6, 0.42)
        brow_tilt = 12 if dark_wings else -6
        brow.rotation_euler = (0, math.radians(side * brow_tilt), 0)
        brow.data.materials.append(mat_hair)
        add_subsurf(brow, 1)
        brow.parent = head

        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=10, ring_count=8, radius=0.024, location=(side * 0.120, 0.005, -0.005)
        )
        ear = bpy.context.active_object
        ear.name = f"ear_{label}"
        ear.scale = (0.4, 0.7, 1.15)
        ear.data.materials.append(mat_skin)
        ear.parent = head

    # Mouth
    bpy.ops.mesh.primitive_cube_add(size=0.02, location=(0, -0.129, -0.060))
    mouth = bpy.context.active_object
    mouth.name = "mouth"
    mouth.scale = (1.30, 0.55, 0.40)
    mouth.data.materials.append(mat_lip)
    add_subsurf(mouth, 2)
    mouth.parent = head

    # Hair cap
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.149, location=(0, 0.012, 0.022))
    hair_cap = bpy.context.active_object
    hair_cap.name = "hairCap"
    hair_cap.scale = (0.87 if female else 0.90, 0.97, 1.05)
    bm = bmesh.new()
    bm.from_mesh(hair_cap.data)
    for v in bm.verts:
        if v.co.y < -0.04 and v.co.z < 0.055:
            v.co.y = -0.02
    bm.to_mesh(hair_cap.data)
    bm.free()
    hair_cap.data.materials.append(mat_hair)
    add_subsurf(hair_cap, 1)
    hair_cap.parent = head

    if has_long_hair or female:
        len_z = -0.26 if female else -0.18
        hair_long_profile = [(0.148, len_z), (0.135, len_z * 0.45), (0.122, 0.0)]
        hair_long = create_lathe_mesh(
            "hairLong", hair_long_profile, segments=20, mat=mat_hair, folds=6, fold_amp=0.008
        )
        hair_long.location = (0, 0.042, -0.015)
        hair_long.scale = (0.95, 0.65, 1.0)
        hair_long.parent = head

    if has_beard:
        # Chin beard + mustache shaped around mouth (doesn't cover lips/nose)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.072, location=(0, -0.068, -0.105))
        beard = bpy.context.active_object
        beard.name = "beard"
        beard.scale = (0.95, 0.85, 1.15)
        beard.data.materials.append(mat_hair)
        add_subsurf(beard, 1)
        beard.parent = head

    # Arms (seamless shoulder cap + sleeve + elbow overlap + forearm + realistic hand)
    arm_x = 0.205 if female else 0.225
    for side, prefix in [(-1, "rightArm"), (1, "leftArm")]:
        shoulder = add_empty(f"{prefix}_shoulder", (side * arm_x, 0, 0.44), torso)

        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.068, location=(0, 0, -0.01))
        sh_cap = bpy.context.active_object
        sh_cap.name = f"{prefix}_shoulderCap"
        sh_cap.scale = (0.95, 0.90, 1.05)
        sh_cap.data.materials.append(mat_robe)
        add_subsurf(sh_cap, 1)
        sh_cap.parent = shoulder

        sleeve_prof = [(0.072, -0.275), (0.062, -0.14), (0.066, 0.01)]
        sleeve = create_lathe_mesh(f"{prefix}_upper", sleeve_prof, segments=16, mat=mat_robe, folds=5, fold_amp=0.004)
        sleeve.parent = shoulder

        elbow = add_empty(f"{prefix}_elbow", (0, 0, -0.265), shoulder)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.044, location=(0, 0, 0))
        el_cap = bpy.context.active_object
        el_cap.name = f"{prefix}_elbowCap"
        el_cap.data.materials.append(mat_skin)
        el_cap.parent = elbow

        forearm_prof = [(0.032, -0.235), (0.040, -0.12), (0.044, 0.01)]
        forearm = create_lathe_mesh(f"{prefix}_forearm", forearm_prof, segments=14, mat=mat_skin)
        forearm.parent = elbow

        # Palm + fingers + thumb (connected at wrist -0.235)
        bpy.ops.mesh.primitive_cube_add(size=0.048, location=(0, -0.004, -0.252))
        palm = bpy.context.active_object
        palm.name = f"{prefix}_hand"
        palm.scale = (0.70, 0.95, 1.35)
        palm.data.materials.append(mat_skin)
        add_subsurf(palm, 2)
        palm.parent = elbow

        bpy.ops.mesh.primitive_cube_add(size=0.022, location=(-side * 0.016, -0.026, -0.240))
        thumb = bpy.context.active_object
        thumb.name = f"{prefix}_thumb"
        thumb.scale = (0.60, 0.90, 1.35)
        thumb.rotation_euler = (math.radians(-28), 0, 0)
        thumb.data.materials.append(mat_skin)
        add_subsurf(thumb, 1)
        thumb.parent = elbow

    # Legs
    for side, prefix in [(-1, "rightLeg"), (1, "leftLeg")]:
        leg_p = add_empty(f"{prefix}_legPivot", (side * 0.10, 0, 0.0), hip)
        thigh_prof = [(0.066, -0.41), (0.076, -0.20), (0.082, 0.0)]
        thigh = create_lathe_mesh(f"{prefix}_thigh", thigh_prof, segments=14, mat=mat_robe)
        thigh.parent = leg_p

        knee_p = add_empty(f"{prefix}_kneePivot", (0, 0, -0.42), leg_p)
        shin_prof = [(0.044, -0.38), (0.054, -0.20), (0.062, 0.0)]
        shin = create_lathe_mesh(f"{prefix}_shin", shin_prof, segments=14, mat=mat_skin)
        shin.parent = knee_p

        bpy.ops.mesh.primitive_cube_add(size=0.075, location=(0, -0.042, -0.385))
        foot = bpy.context.active_object
        foot.name = f"{prefix}_foot"
        foot.scale = (0.95, 1.95, 0.48)
        foot.data.materials.append(mat_sandal)
        add_subsurf(foot, 2)
        foot.parent = knee_p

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
