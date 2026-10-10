"""Ocelle v3 — petit fennec très duveteux, rendu haute définition (Cycles, vrais poils), une image par expression.

Usage :
  blender -b -P avatar/build_ocelle_v3.py -- --out web/public/avatar/v3 --res 1400 --samples 96 [--poses idle,blink,...]

Toutes les expressions partagent la même caméra : le site peut passer de l'une à l'autre en fondu.
"""

import math
import os
import sys

import bmesh
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
args = {argv[i].lstrip("-"): argv[i + 1] for i in range(0, len(argv) - 1, 2)}
OUT = args.get("out", "/tmp/ocelle_v3")
RES = int(args.get("res", "1400"))
SAMPLES = int(args.get("samples", "96"))
POSES = args.get("poses", "idle,blink,happy,question,thinking,sad,listening").split(",")
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def surface(name, hexcol, rough=0.7, coat=0.0, emission=0.0, sss=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*srgb(hexcol), 1)
    b.inputs["Roughness"].default_value = rough
    if coat:
        b.inputs["Coat Weight"].default_value = coat
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Radius"].default_value = (0.3, 0.12, 0.08)
    if emission:
        b.inputs["Emission Color"].default_value = (*srgb(hexcol), 1)
        b.inputs["Emission Strength"].default_value = emission
    return m


def hair(name, root_hex, tip_hex):
    """Matériau de poil : Principled Hair (Chiang) en couleur directe, dégradé racine → pointe."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    h = nt.nodes.new("ShaderNodeBsdfHairPrincipled")
    h.parametrization = "COLOR"
    info = nt.nodes.new("ShaderNodeHairInfo")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*srgb(root_hex), 1)
    ramp.color_ramp.elements[1].color = (*srgb(tip_hex), 1)
    nt.links.new(info.outputs["Intercept"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], h.inputs["Color"])
    h.inputs["Roughness"].default_value = 0.42
    h.inputs["Radial Roughness"].default_value = 0.55
    h.inputs["Coat"].default_value = 0.25
    nt.links.new(h.outputs[0], out.inputs[0])
    return m


S = {
    "skin": surface("Skin", "#D99A63", 0.8, sss=0.15),
    "lid": surface("Lid", "#EDB27A", 0.85, sss=0.2),
    "cream": surface("CreamSkin", "#F6E6D3", 0.8, sss=0.15),
    "inner": surface("InnerEarSkin", "#F7B2A6", 0.55, sss=0.4),
    "blush": surface("Blush", "#FF9E9E", 0.6, sss=0.3),
    "nose": surface("Nose", "#3A2420", 0.22, coat=0.8),
    "eye": surface("Eye", "#0E1018", 0.04, coat=1.0),
    "iris": surface("Iris", "#3CB8FF", 0.12, coat=1.0, emission=0.25),
    "ring": surface("IrisRing", "#0B5E95", 0.15, coat=1.0),
    "pupil": surface("Pupil", "#040508", 0.08, coat=1.0),
    "spark": surface("Spark", "#FFFFFF", 0.1, emission=8.0),
    "mouth": surface("Mouth", "#5A2630", 0.4),
    "tongue": surface("Tongue", "#FF8A8F", 0.4, sss=0.3),
}
H = {
    "fur": hair("HairFur", "#C77B40", "#F7C38C"),
    "cream": hair("HairCream", "#EBD3B8", "#FFF8EE"),
    "ear": hair("HairEar", "#A9622F", "#E8A465"),
    "tip": hair("HairTip", "#B9764A", "#E9B888"),
}


def smooth(o, level=2):
    for p in o.data.polygons:
        p.use_smooth = True
    m = o.modifiers.new("Subd", "SUBSURF")
    m.levels = level
    m.render_levels = level
    return o


def mats(o, *ms):
    o.data.materials.clear()
    for m in ms:
        o.data.materials.append(m)
    return o


def empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    scene.collection.objects.link(e)
    if parent:
        keep(e, parent)
    return e


def keep(child, parent):
    bpy.context.view_layer.update()
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_world = mw


def sphere(name, r, loc, scale=(1, 1, 1), mat=None, sub=1, segs=48, rings=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        mats(o, mat)
    return smooth(o, sub) if sub else o


def cone(name, r1, depth, loc, rot, scale=(1, 1, 1), mat=None, verts=32):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=0, depth=depth, location=(0, 0, 0))
    o = bpy.context.active_object
    o.name = name
    for v in o.data.vertices:
        v.co.z += depth / 2
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.location = loc
    o.rotation_euler = rot
    if mat:
        mats(o, mat)
    return smooth(o, 2)


# ------------------------------------------------------------------ modèle
root = empty("Ocelle", (0, 0, 0))
neck = empty("HeadPivot", (0, 0, -0.62), root)

head = sphere("Head", 1.0, (0, 0, 0), mat=S["skin"], segs=64, rings=32)
for v in head.data.vertices:
    x, y, z = v.co
    if z < 0.1:
        x *= 1.0 + 0.22 * min(1.0, 0.1 - z)  # grosses joues
    if y < 0:
        y *= 0.88
    v.co = Vector((x * 1.05, y, z * 0.9))
keep(head, neck)

muzzle = sphere("Muzzle", 0.42, (0, -0.64, -0.3), (1.18, 0.72, 0.7), mat=S["cream"])
keep(muzzle, neck)
nose = sphere("Nose", 0.11, (0, -0.95, -0.15), (1.45, 0.85, 0.8), mat=S["nose"])
keep(nose, neck)
for s in (-1, 1):
    keep(sphere(f"Blush{s}", 0.15, (s * 0.6, -0.66, -0.22), (1.1, 0.3, 0.7), mat=S["blush"]), neck)


def mouth_curve(name, pts, mat, depth=0.015):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = depth
    cu.bevel_resolution = 3
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(pts) - 1)
    for bp, co in zip(sp.bezier_points, pts):
        bp.co = co
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    ob = bpy.data.objects.new(name, cu)
    scene.collection.objects.link(ob)
    ob.data.materials.append(mat)
    keep(ob, neck)
    return ob


mouth_closed = mouth_curve("MouthClosed", [(-0.13, -0.915, -0.33), (-0.065, -0.96, -0.39), (0, -0.97, -0.31),
                                           (0.065, -0.96, -0.39), (0.13, -0.915, -0.33)], S["nose"])
# bouche ouverte (joie) : petite demi-lune sombre + langue
mo = sphere("MouthOpen", 0.12, (0, -0.93, -0.4), (1.25, 0.35, 0.8), mat=S["mouth"])
keep(mo, neck)
tg = sphere("Tongue", 0.07, (0, -0.97, -0.45), (1.3, 0.4, 0.6), mat=S["tongue"])
keep(tg, neck)

eyes = {}
lids = {}
for s, side in ((-1, "L"), (1, "R")):
    c = Vector((s * 0.37, -0.6, 0.08))
    piv = empty(f"Eye{side}", c, neck)
    keep(sphere(f"EyeBall{side}", 0.29, c, mat=S["eye"]), piv)
    keep(sphere(f"Ring{side}", 0.225, c + Vector((0, -0.085, 0)), mat=S["ring"]), piv)
    keep(sphere(f"Iris{side}", 0.21, c + Vector((0, -0.105, 0)), mat=S["iris"]), piv)
    bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=0.1, depth=0.03, location=c + Vector((0, -0.31, 0)),
                                        rotation=(math.pi / 2, 0, math.pi / 6))
    p = bpy.context.active_object
    p.name = f"Pupil{side}"
    mats(p, S["pupil"])
    keep(p, piv)
    for k, (dx, dz, r) in enumerate(((0.08, 0.1, 0.06), (-0.07, -0.07, 0.028))):
        keep(sphere(f"Spark{side}{k}", r, c + Vector((dx, -0.32, dz)), mat=S["spark"], sub=0), piv)
    eyes[side] = piv
    lid = sphere(f"Lid{side}", 0.305, (0, 0, 0), mat=S["lid"])
    bm = bmesh.new()
    bm.from_mesh(lid.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.01], context="VERTS")
    bm.to_mesh(lid.data)
    bm.free()
    lid.location = c
    lid.rotation_euler = (-math.radians(60), 0, 0)
    keep(lid, neck)
    lids[side] = lid

ears = {}
for s, side in ((-1, "L"), (1, "R")):
    piv = empty(f"Ear{side}", (s * 0.52, 0.05, 0.6), neck)
    rot = (math.radians(-10), s * math.radians(24), 0)
    outer = cone(f"EarOuter{side}", 0.5, 1.5, (s * 0.52, 0.05, 0.6), rot, (1.0, 0.42, 1.0), mat=S["skin"])
    keep(outer, piv)
    inner = cone(f"EarInner{side}", 0.35, 1.18, (s * 0.52, -0.03, 0.64), rot, (1.0, 0.2, 1.0), mat=S["inner"])
    keep(inner, piv)
    ears[side] = piv

body = sphere("Body", 0.85, (0, 0.15, -1.42), (1.05, 0.85, 0.82), mat=S["skin"])
keep(body, root)
chest = sphere("Chest", 0.5, (0, -0.4, -1.15), (1.05, 0.55, 0.95), mat=S["cream"])
keep(chest, root)
for s in (-1, 1):
    keep(sphere(f"Paw{s}", 0.22, (s * 0.38, -0.55, -2.02), (1.0, 1.25, 0.75), mat=S["cream"]), root)
# queue touffue enroulée sur le côté
tail = sphere("Tail", 0.32, (0.95, -0.05, -1.85), (0.85, 1.9, 0.8), mat=S["skin"])
tail.rotation_euler = (math.radians(10), 0, math.radians(-55))
keep(tail, root)
tail_tip = sphere("TailTip", 0.24, (1.35, -0.62, -1.92), (0.9, 1.2, 0.85), mat=S["cream"])
keep(tail_tip, root)


# ------------------------------------------------------------------ poils
def density_group(obj, keep_out):
    vg = obj.vertex_groups.new(name="HairDensity")
    mw = obj.matrix_world
    for v in obj.data.vertices:
        p = mw @ v.co
        w = 1.0
        for c, r in keep_out:
            w = min(w, max(0.0, min(1.0, ((p - c).length - r) / 0.1)))
        vg.add([v.index], w, "REPLACE")
    return "HairDensity"


def add_hair(obj, mat, length, count, children=24, clump=0.35, rough=0.04, group=None, gravity=0.0):
    obj.data.materials.append(mat)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.particle_system_add()
    psys = obj.particle_systems[-1]
    ps = psys.settings
    ps.type = "HAIR"
    ps.count = count
    ps.hair_length = length
    ps.use_advanced_hair = True
    ps.child_type = "INTERPOLATED"
    ps.child_percent = 6
    ps.rendered_child_count = children
    ps.clump_factor = clump
    ps.clump_shape = 0.2
    ps.roughness_1 = rough
    ps.roughness_1_size = 0.6
    ps.roughness_2 = 0.03
    ps.roughness_endpoint = 0.04
    ps.child_length = 1.0
    ps.root_radius = 1.0
    ps.tip_radius = 0.0
    ps.radius_scale = 0.006
    ps.material_slot = mat.name
    ps.effector_weights.gravity = gravity
    ps.kink = "NO"
    if group:
        psys.vertex_group_density = group
    obj.select_set(False)


bpy.context.view_layer.update()
eye_out = [(Vector((-0.37, -0.6, 0.08 - 0.62)), 0.58), (Vector((0.37, -0.6, 0.08 - 0.62)), 0.6),
           (Vector((0, -0.66, -0.3 - 0.62)), 0.52)]
add_hair(head, H["fur"], 0.11, 7000, group=density_group(head, eye_out))
add_hair(muzzle, H["cream"], 0.045, 1500, children=16)
add_hair(body, H["fur"], 0.16, 5000)
add_hair(chest, H["cream"], 0.22, 2600, clump=0.5, rough=0.06)
add_hair(tail, H["fur"], 0.26, 2600, clump=0.45, rough=0.08)
add_hair(tail_tip, H["cream"], 0.26, 1500, clump=0.45, rough=0.08)
for s in (-1, 1):
    add_hair(bpy.data.objects[f"Paw{s}"], H["cream"], 0.06, 500, children=16)
for side in ("L", "R"):
    add_hair(bpy.data.objects[f"EarOuter{side}"], H["ear"], 0.055, 2000, children=16)
    add_hair(bpy.data.objects[f"EarInner{side}"], H["cream"], 0.09, 500, clump=0.6, rough=0.08)
    pass  # paupières sans poils (sinon anneau sombre autour des yeux)

# ------------------------------------------------------------------ caméra, lumières, rendu
cam_d = bpy.data.cameras.new("Cam")
cam_d.lens = 62
cam = bpy.data.objects.new("Cam", cam_d)
scene.collection.objects.link(cam)
cam.location = (2.0, -7.4, 0.55)
cam.rotation_euler = (Vector((0.08, 0, -0.42)) - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam


def light(name, loc, energy, color, size):
    d = bpy.data.lights.new(name, "AREA")
    d.energy = energy
    d.color = srgb(color)
    d.size = size
    o = bpy.data.objects.new(name, d)
    o.location = loc
    o.rotation_euler = (Vector((0, 0, -0.4)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(o)


light("Key", (3.6, -4.8, 3.6), 650, "#FFF3E2", 3.5)
light("Fill", (-4.5, -3.5, 0.6), 200, "#E2F2FF", 5.0)
light("Rim", (-1.8, 4.6, 3.2), 900, "#CFEFFF", 3.0)
light("Rim2", (2.5, 4.0, 0.5), 500, "#FFE7D6", 3.0)

world = bpy.data.worlds.new("World")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (*srgb("#EAF6FF"), 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.45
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
    print("GPU indisponible :", exc)
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.render.resolution_x = RES
scene.render.resolution_y = RES
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"

base = {o: o.rotation_euler.copy() for o in [neck, ears["L"], ears["R"], lids["L"], lids["R"], eyes["L"], eyes["R"]]}


def pose(name):
    for o, r in base.items():
        o.rotation_euler = r.copy()
    rad = math.radians
    lid = 0.0  # 0 ouvert … 1 fermé
    show_open_mouth = False
    if name == "blink":
        lid = 1.0
    elif name == "happy":
        lid = 0.9
        show_open_mouth = True
        neck.rotation_euler.y += rad(-8)
        ears["L"].rotation_euler.x += rad(-10)
        ears["R"].rotation_euler.x += rad(-10)
    elif name == "question":
        neck.rotation_euler.y += rad(16)
        ears["R"].rotation_euler.y += rad(28)
        ears["L"].rotation_euler.y += rad(-6)
    elif name == "thinking":
        neck.rotation_euler.x += rad(-8)
        neck.rotation_euler.z += rad(10)
        for e in eyes.values():
            e.rotation_euler.x += rad(14)
            e.rotation_euler.z += rad(14)
        lid = 0.18
    elif name == "sad":
        neck.rotation_euler.x += rad(10)
        ears["L"].rotation_euler.y += rad(-42)
        ears["R"].rotation_euler.y += rad(42)
        lid = 0.42
    elif name == "listening":
        neck.rotation_euler.y += rad(-9)
        neck.rotation_euler.z += rad(-8)
        ears["L"].rotation_euler.x += rad(-14)
        ears["R"].rotation_euler.x += rad(-14)
    for l in lids.values():
        l.rotation_euler.x = base[l].x + lid * rad(128)
    # yeux fermés : reflets, pupille et iris dépassent la sphère de paupière, on les masque
    for o in bpy.data.objects:
        if o.name.startswith(("Spark", "Pupil", "Iris", "Ring")):
            o.hide_render = lid > 0.5
    for ob in ("MouthOpen", "Tongue"):
        bpy.data.objects[ob].hide_render = not show_open_mouth
    bpy.data.objects["MouthClosed"].hide_render = show_open_mouth


for p in POSES:
    pose(p)
    scene.render.filepath = os.path.join(OUT, f"{p}.png")
    bpy.ops.render.render(write_still=True)
    print("rendu :", scene.render.filepath, flush=True)
