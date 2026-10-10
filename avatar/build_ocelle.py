"""Ocelle — créature fictive (fennec × objectif photo), modélisée par script.

Usage :
  blender -b -P avatar/build_ocelle.py -- --glb web/public/avatar/ocelle.glb --png web/public/avatar/ocelle.png [--samples 64]

Produit :
  - un GLB hiérarchisé (pivots nommés : HeadPivot, EarL/EarR, LidL/LidR, Eyes…) pour l'animation temps réel ;
    les maillages à fourrure sont préfixés « Fur_ » (fourrure en shells côté navigateur) ;
  - un portrait PNG rendu en Cycles avec de VRAIS poils (particules hair), fond transparent.
"""

import math
import sys

import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
args = {argv[i].lstrip("-"): argv[i + 1] for i in range(0, len(argv) - 1, 2)}
GLB = args.get("glb", "/tmp/ocelle.glb")
PNG = args.get("png", "/tmp/ocelle.png")
SAMPLES = int(args.get("samples", "64"))

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


# ------------------------------------------------------------------ matériaux
def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def material(name, hexcol, rough=0.7, emission=0.0, coat=0.0, sheen=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*srgb(hexcol), 1)
    b.inputs["Roughness"].default_value = rough
    if coat:
        b.inputs["Coat Weight"].default_value = coat
    if sheen:
        b.inputs["Sheen Weight"].default_value = sheen
    if emission:
        b.inputs["Emission Color"].default_value = (*srgb(hexcol), 1)
        b.inputs["Emission Strength"].default_value = emission
    return m


M = {
    "fur": material("Fur", "#F1D2AE", 0.85, sheen=0.6),
    "fur_dark": material("FurDark", "#D69A63", 0.85, sheen=0.6),
    "cream": material("Cream", "#FBF0E2", 0.8, sheen=0.5),
    "inner_ear": material("InnerEar", "#F2A08F", 0.6),
    "blush": material("Blush", "#F5A3A0", 0.7),
    "nose": material("Nose", "#3B2620", 0.25, coat=0.6),
    "eye": material("Eye", "#14161F", 0.05, coat=1.0),
    "iris": material("Iris", "#1FA0E0", 0.15, coat=1.0, emission=0.15),
    "iris_ring": material("IrisRing", "#0A5C8C", 0.2, coat=1.0),
    "pupil": material("Pupil", "#05060A", 0.1, coat=1.0),
    "spark": material("Spark", "#FFFFFF", 0.1, emission=6.0),
}


# ------------------------------------------------------------------ utilitaires
def smooth(obj, level=2):
    for p in obj.data.polygons:
        p.use_smooth = True
    mod = obj.modifiers.new("Subd", "SUBSURF")
    mod.levels = 1  # export GLB léger (évalué avec les niveaux « viewport »)
    mod.render_levels = level
    return obj


def assign(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    return obj


def empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.15
    e.location = loc
    scene.collection.objects.link(e)
    if parent:
        e.parent = parent
    return e


def parent_keep(child, parent):
    bpy.context.view_layer.update()  # sinon matrix_world est périmée après un changement de location/rotation
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_world = mw


def uv_sphere(name, r, loc, scale=(1, 1, 1), segs=48, rings=24, mat=None, sub=1):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        assign(o, mat)
    if sub:
        smooth(o, sub)
    else:
        for p in o.data.polygons:
            p.use_smooth = True
    return o


def cone(name, r1, depth, loc, rot, scale=(1, 1, 1), mat=None, verts=32, r2=0.0):
    """Cône dont l'ORIGINE est à la base (pivot naturel pour une oreille ou une touffe)."""
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=(0, 0, 0))
    o = bpy.context.active_object
    o.name = name
    for v in o.data.vertices:
        v.co.z += depth / 2
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.location = loc
    o.rotation_euler = rot
    if mat:
        assign(o, mat)
    smooth(o, 2)
    return o


# ------------------------------------------------------------------ hiérarchie
root = empty("Ocelle", (0, 0, 0))
neck = empty("HeadPivot", (0, 0, -0.62), root)

# --- tête : ellipsoïde aux joues rebondies, face légèrement aplatie (avant = -Y)
head = uv_sphere("Fur_Head", 1.0, (0, 0, 0), segs=64, rings=32, mat=M["fur"], sub=1)
for v in head.data.vertices:
    x, y, z = v.co
    if z < 0.1:
        x *= 1.0 + 0.16 * min(1.0, (0.1 - z))  # joues
    if y < 0:
        y *= 0.9  # face aplatie
    z *= 0.9
    v.co = Vector((x * 1.04, y, z))
parent_keep(head, neck)

# --- museau, nez, joues roses
muzzle = uv_sphere("Muzzle", 0.42, (0, -0.66, -0.3), (1.2, 0.72, 0.72), mat=M["cream"])
parent_keep(muzzle, neck)
nose = uv_sphere("Nose", 0.1, (0, -0.96, -0.16), (1.45, 0.85, 0.8), mat=M["nose"])
parent_keep(nose, neck)
# bouche « ω » : courbe fine sous le nez
curve = bpy.data.curves.new("MouthCurve", "CURVE")
curve.dimensions = "3D"
curve.bevel_depth = 0.014
curve.bevel_resolution = 3
spl = curve.splines.new("BEZIER")
pts = [(-0.13, -0.92, -0.33), (-0.065, -0.965, -0.39), (0.0, -0.975, -0.31), (0.065, -0.965, -0.39), (0.13, -0.92, -0.33)]
spl.bezier_points.add(len(pts) - 1)
for bp, co in zip(spl.bezier_points, pts):
    bp.co = co
    bp.handle_left_type = bp.handle_right_type = "AUTO"
mouth = bpy.data.objects.new("Mouth", curve)
scene.collection.objects.link(mouth)
mouth.data.materials.append(M["nose"])
bpy.context.view_layer.objects.active = mouth
mouth.select_set(True)
bpy.ops.object.convert(target="MESH")
mouth = bpy.context.active_object
mouth.select_set(False)
parent_keep(mouth, neck)

for s in (-1, 1):
    b = uv_sphere(f"Blush{'L' if s < 0 else 'R'}", 0.13, (s * 0.6, -0.66, -0.2), (1.1, 0.35, 0.75), mat=M["blush"])
    parent_keep(b, neck)

# --- yeux : sphère sombre brillante + iris (objectif) + pupille hexagonale + reflets ; paupières pivotantes
for s, side in ((-1, "L"), (1, "R")):
    c = Vector((s * 0.36, -0.62, 0.1))
    eyes = empty(f"Eye{side}", c, neck)
    eye = uv_sphere(f"EyeBall{side}", 0.27, c, mat=M["eye"])
    parent_keep(eye, eyes)
    ring = uv_sphere(f"IrisRing{side}", 0.215, c + Vector((0, -0.075, 0)), mat=M["iris_ring"])
    parent_keep(ring, eyes)
    iris = uv_sphere(f"Iris{side}", 0.2, c + Vector((0, -0.095, 0)), mat=M["iris"])
    parent_keep(iris, eyes)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.095, depth=0.03, location=c + Vector((0, -0.29, 0)),
                                        rotation=(math.pi / 2, 0, math.pi / 6))
    pupil = bpy.context.active_object
    pupil.name = f"Pupil{side}"
    assign(pupil, M["pupil"])
    parent_keep(pupil, eyes)
    for k, (dx, dz, r) in enumerate(((0.075, 0.085, 0.05), (-0.06, -0.06, 0.024))):
        sp = uv_sphere(f"Spark{side}{k}", r, c + Vector((dx, -0.3, dz)), mat=M["spark"], sub=0)
        parent_keep(sp, eyes)
    # paupière : hémisphère supérieur légèrement plus grand que l'œil, origine au centre de l'œil
    lid = uv_sphere(f"Fur_Lid{side}", 0.285, (0, 0, 0), mat=M["fur"], sub=1)
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(lid.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.01], context="VERTS")
    bm.to_mesh(lid.data)
    bm.free()
    lid.location = c
    lid.rotation_euler = (-math.radians(55), 0, 0)  # ouverte : repliée vers l'arrière
    lid.name = f"Lid{side}"
    parent_keep(lid, neck)

# --- oreilles de fennec (pivot à la base) + intérieur corail
for s, side in ((-1, "L"), (1, "R")):
    piv = empty(f"Ear{side}", (s * 0.52, 0.05, 0.62), neck)
    outer = cone(f"Fur_Ear{side}", 0.47, 1.45, (s * 0.52, 0.05, 0.62),
                 (math.radians(-12), s * math.radians(26), 0), (1.0, 0.42, 1.0), mat=M["fur_dark"])
    parent_keep(outer, piv)
    inner = cone(f"InnerEar{side}", 0.33, 1.15, (s * 0.52, -0.03, 0.66),
                 (math.radians(-12), s * math.radians(26), 0), (1.0, 0.2, 1.0), mat=M["inner_ear"])
    parent_keep(inner, piv)

# --- touffes : joues (vers l'extérieur et le bas) et front
tufts = empty("Tufts", (0, 0, 0), neck)
for s in (-1, 1):
    for k, (dz, ang) in enumerate(((-0.12, 100), (-0.32, 125), (-0.5, 150))):
        t = cone(f"Fur_Tuft{'L' if s < 0 else 'R'}{k}", 0.16, 0.36, (s * 0.88, -0.18, dz),
                 (0, s * math.radians(ang), 0), (1, 0.6, 1), mat=M["fur"], verts=16)
        parent_keep(t, tufts)
for k, ang in enumerate((-20, 0, 20)):
    t = cone(f"Fur_Crest{k}", 0.13, 0.32, (math.sin(math.radians(ang)) * 0.18, -0.25, 0.82),
             (math.radians(-25), math.radians(ang), 0), (1, 0.6, 1), mat=M["fur"], verts=16)
    parent_keep(t, tufts)

# --- buste + jabot crème
body = uv_sphere("Fur_Body", 0.9, (0, 0.12, -1.38), (1.05, 0.82, 0.78), mat=M["fur"])
parent_keep(body, root)
bib = uv_sphere("Fur_Bib", 0.5, (0, -0.42, -1.12), (1.0, 0.55, 0.9), mat=M["cream"])
parent_keep(bib, root)

# ------------------------------------------------------------------ export GLB (sans poils : fourrure en shells côté web)
bpy.ops.object.select_all(action="DESELECT")
bpy.ops.export_scene.gltf(filepath=GLB, export_format="GLB", export_apply=True, export_yup=True,
                          export_extras=False, export_cameras=False, export_lights=False,
                          export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=7)
print("GLB écrit :", GLB)

if args.get("skip-render"):
    sys.exit(0)

# ------------------------------------------------------------------ portrait Cycles avec vrais poils
def add_hair(obj, length, count, mat, clump=0.4):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.particle_system_add()
    ps = obj.particle_systems[-1].settings
    ps.type = "HAIR"
    ps.count = count
    ps.hair_length = length
    ps.use_advanced_hair = True
    ps.child_type = "INTERPOLATED"
    ps.child_percent = 6
    ps.rendered_child_count = 6
    ps.clump_factor = clump
    ps.roughness_2 = 0.03
    ps.roughness_endpoint = 0.02
    ps.root_radius = 0.6
    ps.tip_radius = 0.0
    ps.radius_scale = 0.012
    ps.material_slot = obj.material_slots[0].name
    if "HairDensity" in obj.vertex_groups:
        obj.particle_systems[-1].vertex_group_density = "HairDensity"
    obj.select_set(False)


# poils absents autour des yeux et du museau (sinon un anneau sombre recouvre les yeux)
head_obj = bpy.data.objects["Fur_Head"]
vg = head_obj.vertex_groups.new(name="HairDensity")
mw = head_obj.matrix_world
keep_out = [(Vector((-0.36, -0.62, 0.1)), 0.36), (Vector((0.36, -0.62, 0.1)), 0.36), (Vector((0, -0.7, -0.3)), 0.5)]
for v in head_obj.data.vertices:
    p_ = mw @ v.co
    w = 1.0
    for c_, r_ in keep_out:
        d = (p_ - c_).length
        w = min(w, max(0.0, min(1.0, (d - r_) / 0.12)))
    vg.add([v.index], w, "REPLACE")

for name, length, count in (("Fur_Head", 0.07, 9000), ("Fur_Body", 0.09, 6000), ("Fur_Bib", 0.1, 3000),
                            ("Fur_EarL", 0.05, 2500), ("Fur_EarR", 0.05, 2500)):
    add_hair(bpy.data.objects[name], length, count, None)
for o in bpy.data.objects:
    if o.name.startswith(("Fur_Tuft", "Fur_Crest")):
        add_hair(o, 0.08, 600, None, clump=0.7)

# caméra : 3/4 face légèrement plongeante
cam_data = bpy.data.cameras.new("Cam")
cam_data.lens = 58
cam = bpy.data.objects.new("Cam", cam_data)
scene.collection.objects.link(cam)
cam.location = (2.3, -7.0, 0.9)
direction = Vector((0, 0, -0.05)) - cam.location
cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
scene.camera = cam


def light(name, kind, loc, energy, color="#FFFFFF", size=2.0):
    d = bpy.data.lights.new(name, kind)
    d.energy = energy
    d.color = srgb(color)
    if kind == "AREA":
        d.size = size
    o = bpy.data.objects.new(name, d)
    o.location = loc
    o.rotation_euler = (Vector((0, 0, -0.3)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(o)


light("Key", "AREA", (3.5, -4.5, 3.5), 900, "#FFF4E6", 3.0)
light("Fill", "AREA", (-4.0, -3.5, 1.0), 300, "#DDEEFF", 4.0)
light("Rim", "AREA", (-1.5, 4.5, 3.0), 700, "#BFE6FF", 2.5)

world = bpy.data.worlds.new("World")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (*srgb("#D7F0FF"), 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.6
scene.world = world

scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
try:
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for d in prefs.devices:
        d.use = True
    scene.cycles.device = "GPU"
except Exception as exc:  # noqa: BLE001
    print("GPU indisponible, rendu CPU :", exc)
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.resolution_x = 768
scene.render.resolution_y = 768
scene.render.filepath = PNG
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
bpy.ops.render.render(write_still=True)
print("PNG écrit :", PNG)
