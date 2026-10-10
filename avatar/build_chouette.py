"""Chouette — petite chevêche (Athene noctua) très duveteuse, rendu haute définition (Cycles, vrais « poils »).

Pourquoi une chouette : c'est un animal de la vision (yeux frontaux, vision binoculaire et nocturne, tête qui pivote),
et « chouette » est un mot qu'on aime dire en français.

Usage :
  blender -b -P avatar/build_chouette.py -- --out web/public/avatar/owl --res 1400 --samples 96 [--poses idle,blink,...]
  # boucles animées (séquences d'images) :
  blender -b -P avatar/build_chouette.py -- --out /tmp/owl_loops --res 480 --samples 48 --loops breathe,tilt,blink

Toutes les expressions partagent la même caméra : le site passe de l'une à l'autre en fondu.
"""

import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
args = {argv[i].lstrip("-"): argv[i + 1] for i in range(0, len(argv) - 1, 2)}
OUT = args.get("out", "/tmp/chouette")
RES = int(args.get("res", "1400"))
SAMPLES = int(args.get("samples", "96"))
POSES = [p for p in args.get("poses", "idle,blink,happy,question,thinking,sad,listening").split(",") if p]
LOOPS = [p for p in args.get("loops", "").split(",") if p]
HAIR_SCALE = float(args.get("hair", "1.0"))  # < 1 pour des essais rapides
os.makedirs(OUT, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
rng = random.Random(7)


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


def iris_material():
    """Iris jaune d'or à stries radiales, plus sombre sur le bord (comme une vraie chevêche)."""
    m = bpy.data.materials.new("Iris")
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(tc.outputs["Object"], sep.inputs[0])
    # rayon dans le plan de l'iris (x, z de l'objet)
    mx = nt.nodes.new("ShaderNodeMath"); mx.operation = "MULTIPLY"
    mz = nt.nodes.new("ShaderNodeMath"); mz.operation = "MULTIPLY"
    nt.links.new(sep.outputs["X"], mx.inputs[0]); nt.links.new(sep.outputs["X"], mx.inputs[1])
    nt.links.new(sep.outputs["Z"], mz.inputs[0]); nt.links.new(sep.outputs["Z"], mz.inputs[1])
    add = nt.nodes.new("ShaderNodeMath"); add.operation = "ADD"
    nt.links.new(mx.outputs[0], add.inputs[0]); nt.links.new(mz.outputs[0], add.inputs[1])
    sq = nt.nodes.new("ShaderNodeMath"); sq.operation = "SQRT"
    nt.links.new(add.outputs[0], sq.inputs[0])
    scale = nt.nodes.new("ShaderNodeMath"); scale.operation = "DIVIDE"; scale.inputs[1].default_value = 0.235
    nt.links.new(sq.outputs[0], scale.inputs[0])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].position, els[0].color = 0.0, (*srgb("#FFE27A"), 1)
    els[1].position, els[1].color = 0.78, (*srgb("#F2A81C"), 1)
    e = els.new(1.0); e.color = (*srgb("#7A4A08"), 1)
    nt.links.new(scale.outputs[0], ramp.inputs["Fac"])
    # stries
    noise = nt.nodes.new("ShaderNodeTexWave")
    noise.wave_type = "RINGS"
    noise.inputs["Scale"].default_value = 0.0
    vor = nt.nodes.new("ShaderNodeTexNoise")
    vor.inputs["Scale"].default_value = 60.0
    vor.inputs["Detail"].default_value = 2.0
    nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])
    mix = nt.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 0.25
    nt.links.new(ramp.outputs["Color"], mix.inputs[6])
    nt.links.new(vor.outputs["Color"], mix.inputs[7])
    nt.links.new(mix.outputs[2], b.inputs["Base Color"])
    b.inputs["Roughness"].default_value = 0.1
    b.inputs["Coat Weight"].default_value = 1.0
    b.inputs["Emission Color"].default_value = (*srgb("#FFC531"), 1)
    b.inputs["Emission Strength"].default_value = 0.35
    return m


def hair(name, root_hex, tip_hex, rough=0.42):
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
    h.inputs["Roughness"].default_value = rough
    h.inputs["Radial Roughness"].default_value = 0.6
    h.inputs["Coat"].default_value = 0.3
    nt.links.new(h.outputs[0], out.inputs[0])
    return m


S = {
    "skin": surface("Skin", "#8C6A4E", 0.85, sss=0.1),
    "disc": surface("DiscSkin", "#D9C4A6", 0.85, sss=0.1),
    "cream": surface("CreamSkin", "#EFE3D0", 0.85, sss=0.1),
    "lid": surface("Lid", "#9A7656", 0.8, sss=0.15),
    "eye": surface("EyeBall", "#0C0D12", 0.05, coat=1.0),
    "iris": iris_material(),
    "pupil": surface("Pupil", "#030305", 0.06, coat=1.0),
    "spark": surface("Spark", "#FFFFFF", 0.1, emission=9.0),
    "beak": surface("Beak", "#D8CB8E", 0.35, coat=0.6, sss=0.2),
    "foot": surface("Foot", "#D9C9A0", 0.6, sss=0.2),
    "claw": surface("Claw", "#2B2420", 0.3, coat=0.5),
    "blush": surface("Blush", "#FF9E9E", 0.6, sss=0.3),
}
H = {
    "brown": hair("HairBrown", "#5E4430", "#A07A58"),
    "warm": hair("HairWarm", "#7A5638", "#C39A72"),
    "spot": hair("HairSpot", "#E9DFCF", "#FFFFFF"),
    "cream": hair("HairCream", "#E2D2BA", "#FFFBF2"),
    "brow": hair("HairBrow", "#F2EADF", "#FFFFFF"),
    "disc": hair("HairDisc", "#BDA382", "#EBDCC6"),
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


def keep(child, parent):
    bpy.context.view_layer.update()
    mw = child.matrix_world.copy()
    child.parent = parent
    child.matrix_world = mw


def empty(name, loc, parent=None):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    scene.collection.objects.link(e)
    if parent:
        keep(e, parent)
    return e


def sphere(name, r, loc, scale=(1, 1, 1), mat=None, sub=1, segs=48, rings=24, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=r, location=loc)
    o = bpy.context.active_object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    o.rotation_euler = rot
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
root = empty("Chouette", (0, 0, 0))
body_piv = empty("BodyPivot", (0, 0, -1.9), root)          # respiration / balancement
neck = empty("HeadPivot", (0, 0.05, -0.55), body_piv)       # la tête pivote (comme une vraie chouette)

# tête : grosse boule légèrement aplatie devant (disque facial)
head = sphere("Head", 1.0, (0, 0, 0), mat=S["skin"], segs=64, rings=32)
for v in head.data.vertices:
    x, y, z = v.co
    if y < -0.2:
        y = -0.2 + (y + 0.2) * 0.72          # face plus plate
    v.co = Vector((x * 1.12, y, z * 0.92))
keep(head, neck)

# disque facial : deux coupelles claires autour des yeux
for s in (-1, 1):
    d = sphere(f"Disc{s}", 0.5, (s * 0.38, -0.62, 0.02), (1.0, 0.35, 0.95), mat=S["disc"])
    keep(d, neck)

# yeux
eyes, lids = {}, {}
for s, side in ((-1, "L"), (1, "R")):
    c = Vector((s * 0.38, -0.78, 0.06))
    piv = empty(f"Eye{side}", c, neck)
    keep(sphere(f"EyeBall{side}", 0.3, c, mat=S["eye"]), piv)
    # l'iris doit DÉPASSER du globe (avant du globe à y = c.y - 0.30)
    iris = sphere(f"Iris{side}", 0.235, c + Vector((0, -0.19, 0)), (1, 0.5, 1), mat=S["iris"])
    keep(iris, piv)
    keep(sphere(f"Pupil{side}", 0.13, c + Vector((0, -0.265, 0)), (1, 0.36, 1), mat=S["pupil"]), piv)
    for k, (dx, dz, r) in enumerate(((0.085, 0.1, 0.058), (-0.08, -0.08, 0.028))):
        keep(sphere(f"Spark{side}{k}", r, c + Vector((dx, -0.33, dz)), mat=S["spark"], sub=0), piv)
    eyes[side] = piv
    lid = sphere(f"Lid{side}", 0.315, (0, 0, 0), mat=S["lid"])
    bm = bmesh.new()
    bm.from_mesh(lid.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.01], context="VERTS")
    bm.to_mesh(lid.data)
    bm.free()
    lid.location = c
    lid.rotation_euler = (-math.radians(62), 0, 0)
    keep(lid, neck)
    lids[side] = lid

# yeux fermés dessinés (trait de peluche) : « ^ » pour la joie, arc doux pour le clignement
def arc(name, pts, depth=0.022):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = depth
    cu.bevel_resolution = 4
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(pts) - 1)
    for bp, co in zip(sp.bezier_points, pts):
        bp.co = co
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    ob = bpy.data.objects.new(name, cu)
    scene.collection.objects.link(ob)
    ob.data.materials.append(S["claw"])
    keep(ob, neck)
    ob.hide_render = True
    return ob


closed = {"happy": [], "blink": []}
for s_ in (-1, 1):
    x0, y0, z0 = s_ * 0.38, -0.84, 0.04
    closed["happy"].append(arc(f"EyeHappy{s_}", [(x0 - 0.17, y0 + 0.03, z0 - 0.05), (x0, y0 - 0.01, z0 + 0.08), (x0 + 0.17, y0 + 0.03, z0 - 0.05)]))
    closed["blink"].append(arc(f"EyeBlink{s_}", [(x0 - 0.17, y0 + 0.03, z0 + 0.02), (x0, y0 - 0.01, z0 - 0.07), (x0 + 0.17, y0 + 0.03, z0 + 0.02)]))

# bec : petit crochet entre les yeux
beak = cone("Beak", 0.11, 0.3, (0, -0.86, -0.16), (math.radians(160), 0, 0), (1.0, 0.75, 1.0), mat=S["beak"], verts=24)
keep(beak, neck)
for s in (-1, 1):
    keep(sphere(f"Blush{s}", 0.13, (s * 0.66, -0.66, -0.3), (1.1, 0.3, 0.7), mat=S["blush"]), neck)

# petites aigrettes (mignon, discret)
tufts = {}
for s, side in ((-1, "L"), (1, "R")):
    piv = empty(f"Tuft{side}", (s * 0.62, -0.05, 0.72), neck)
    t = cone(f"TuftCone{side}", 0.2, 0.42, (s * 0.62, -0.05, 0.72), (math.radians(-8), s * math.radians(28), 0), (1.0, 0.6, 1.0), mat=S["skin"])
    keep(t, piv)
    tufts[side] = piv

# corps : œuf duveteux
body = sphere("Body", 1.0, (0, 0.12, -1.55), (1.08, 0.95, 1.0), mat=S["skin"], segs=64, rings=32)
keep(body, body_piv)
belly = sphere("Belly", 0.72, (0, -0.42, -1.6), (1.0, 0.55, 1.05), mat=S["cream"])
keep(belly, body_piv)

wings = {}
for s, side in ((-1, "L"), (1, "R")):
    piv = empty(f"Wing{side}", (s * 0.92, 0.1, -0.95), body_piv)
    w = sphere(f"WingShape{side}", 0.55, (s * 0.98, 0.12, -1.55), (0.42, 0.95, 1.2), mat=S["skin"], rot=(math.radians(8), s * math.radians(-6), 0))
    keep(w, piv)
    wings[side] = piv

for s in (-1, 1):
    foot = empty(f"Foot{s}", (s * 0.36, -0.55, -2.52), body_piv)
    for k in (-1, 0, 1):
        toe = sphere(f"Toe{s}{k}", 0.09, (s * 0.36 + k * 0.1, -0.68 - (0.05 if k == 0 else 0), -2.55), (0.8, 1.6, 0.7), mat=S["foot"],
                     rot=(0, 0, k * math.radians(18)))
        keep(toe, foot)
        claw = cone(f"Claw{s}{k}", 0.035, 0.08, (s * 0.36 + k * 0.11, -0.84 - (0.05 if k == 0 else 0), -2.57),
                    (math.radians(100), 0, k * math.radians(18)), mat=S["claw"], verts=12)
        keep(claw, foot)
# petite branche sous les pattes (ancre visuelle)
bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.11, depth=3.4, location=(0, -0.5, -2.66), rotation=(0, math.radians(90), 0))
branch = bpy.context.active_object
branch.name = "Branch"
mats(branch, surface("Bark", "#6B4E37", 0.9))
smooth(branch, 1)
keep(branch, root)


# ------------------------------------------------------------------ plumage (poils courts et denses)
def weight_group(obj, name, fn):
    vg = obj.vertex_groups.new(name=name)
    mw = obj.matrix_world
    for v in obj.data.vertices:
        vg.add([v.index], max(0.0, min(1.0, fn(mw @ v.co))), "REPLACE")
    return name


def add_hair(obj, mat, length, count, children=24, clump=0.3, rough=0.04, group=None):
    count = max(50, int(count * HAIR_SCALE))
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
    ps.roughness_endpoint = 0.05
    ps.root_radius = 1.0
    ps.tip_radius = 0.0
    ps.radius_scale = 0.0065
    ps.material_slot = mat.name
    ps.effector_weights.gravity = 0.0
    if group:
        psys.vertex_group_density = group
    obj.select_set(False)


bpy.context.view_layer.update()
OFF = Vector((0, 0.05, -2.45))  # position monde de la tête (pivots cumulés)
eye_c = [Vector((s * 0.38, -0.78, 0.06)) + OFF for s in (-1, 1)]
beak_c = Vector((0, -0.86, -0.16)) + OFF


def far_from(points_r, soft=0.12):
    def f(p):
        w = 1.0
        for c, r in points_r:
            w = min(w, ((p - c).length - r) / soft)
        return w
    return f


# taches blanches de la chevêche : points semés sur la tête et les ailes
spots_head = [(Vector((rng.uniform(-0.9, 0.9), rng.uniform(-0.4, 0.8), rng.uniform(0.15, 0.95))) + OFF) for _ in range(40)]
spots_head = [p for p in spots_head if (p - OFF).length < 1.1]


def spotty(points, r):
    def f(p):
        return max(0.0, 1.0 - min((p - c).length for c in points) / r) * 4
    return f


keep_eyes = far_from([(eye_c[0], 0.47), (eye_c[1], 0.47), (beak_c, 0.2)])
hg = weight_group(head, "Brown", lambda p: min(keep_eyes(p), 1 - spotty(spots_head, 0.1)(p)) if (p - OFF).y > -0.55 else 0.0)
add_hair(head, H["brown"], 0.1, 7500, group=hg)
hs = weight_group(head, "Spots", lambda p: min(keep_eyes(p), spotty(spots_head, 0.1)(p)) if (p - OFF).y > -0.55 else 0.0)
add_hair(head, H["spot"], 0.1, 2500, children=16, group=hs)
# sourcils blancs typiques au-dessus des yeux
hb = weight_group(head, "Brow", lambda p: min(keep_eyes(p), max(0.0, 1 - min(abs((p - c).length - 0.5) for c in eye_c) / 0.09))
                  if p.z > OFF.z + 0.12 and (p - OFF).y < -0.3 else 0.0)
add_hair(head, H["brow"], 0.11, 2000, children=20, clump=0.4, group=hb)
for s in (-1, 1):
    d = bpy.data.objects[f"Disc{s}"]
    add_hair(d, H["disc"], 0.06, 1400, children=16, group=weight_group(d, "DiscKeep", far_from([(eye_c[0], 0.36), (eye_c[1], 0.36), (beak_c, 0.16)])))
for side in ("L", "R"):
    add_hair(bpy.data.objects[f"TuftCone{side}"], H["warm"], 0.12, 600, clump=0.55, rough=0.06)

spots_body = [(Vector((rng.uniform(-1.2, 1.2), rng.uniform(-0.2, 1.0), rng.uniform(-2.5, -1.0))) + Vector((0, 0, 0))) for _ in range(60)]
add_hair(body, H["brown"], 0.14, 6000)
add_hair(belly, H["cream"], 0.2, 3200, clump=0.45, rough=0.06)
for side in ("L", "R"):
    w = bpy.data.objects[f"WingShape{side}"]
    ws = [p for p in spots_body]
    add_hair(w, H["warm"], 0.1, 2400, group=weight_group(w, "WingBrown", lambda p: 1 - spotty(ws, 0.09)(p)))
    add_hair(w, H["spot"], 0.1, 900, children=16, group=weight_group(w, "WingSpots", spotty(ws, 0.09)))

# ------------------------------------------------------------------ caméra, lumières, rendu
cam_d = bpy.data.cameras.new("Cam")
cam_d.lens = 64
cam = bpy.data.objects.new("Cam", cam_d)
scene.collection.objects.link(cam)
cam.location = (1.7, -8.0, -0.6)
cam.rotation_euler = (Vector((0.05, 0, -1.15)) - cam.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = cam


def light(name, loc, energy, color, size, target=(0, 0, -1.4)):
    d = bpy.data.lights.new(name, "AREA")
    d.energy = energy
    d.color = srgb(color)
    d.size = size
    o = bpy.data.objects.new(name, d)
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(o)


light("Key", (3.8, -5.0, 2.4), 820, "#FFF1DC", 3.5)
light("Fill", (-4.6, -3.6, -0.6), 260, "#DDEFFF", 5.0)
light("Rim", (-2.0, 4.6, 2.2), 1100, "#CFEFFF", 3.0)
light("Rim2", (2.6, 4.0, -0.5), 600, "#FFE7D6", 3.0)

world = bpy.data.worlds.new("World")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = (*srgb("#EAF6FF"), 1)
world.node_tree.nodes["Background"].inputs[1].default_value = 0.5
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

animated = [neck, body_piv, lids["L"], lids["R"], eyes["L"], eyes["R"], wings["L"], wings["R"], tufts["L"], tufts["R"]]
base = {o: (o.rotation_euler.copy(), o.location.copy(), o.scale.copy()) for o in animated}
rad = math.radians


def reset():
    for o, (r, l, s) in base.items():
        o.rotation_euler, o.location, o.scale = r.copy(), l.copy(), s.copy()


def set_lids(lid, style="blink"):
    """lid ∈ [0, 1] : paupière réelle jusqu'à mi-course ; au-delà, œil fermé dessiné (pas de « lunettes »)."""
    shut = lid > 0.6
    for l in lids.values():
        l.rotation_euler.x = base[l][0].x + min(lid, 0.6) * rad(124)
        l.hide_render = shut
    for o in bpy.data.objects:
        if o.name.startswith(("Spark", "Pupil", "Iris", "EyeBall")):
            o.hide_render = shut
    for k, arcs in closed.items():
        for a in arcs:
            a.hide_render = not (shut and k == style)


def pose(name):
    reset()
    lid, style = 0.0, "blink"
    if name == "blink":
        lid = 1.0
    elif name == "happy":
        lid, style = 1.0, "happy"
        neck.rotation_euler.y += rad(-10)
        for s, w in ((-1, wings["L"]), (1, wings["R"])):
            w.rotation_euler.y += s * rad(-26)   # petites ailes levées
        for t in tufts.values():
            t.rotation_euler.x += rad(-12)
    elif name == "question":
        neck.rotation_euler.y += rad(24)          # la fameuse inclinaison de tête
        tufts["R"].rotation_euler.y += rad(16)
    elif name == "thinking":
        neck.rotation_euler.z += rad(16)
        neck.rotation_euler.x += rad(-6)
        for e in eyes.values():
            e.rotation_euler.x += rad(16)
            e.rotation_euler.z += rad(16)
        lid = 0.22
    elif name == "sad":
        neck.rotation_euler.x += rad(12)
        for t in tufts.values():
            t.rotation_euler.x += rad(18)
        for s, w in ((-1, wings["L"]), (1, wings["R"])):
            w.rotation_euler.y += s * rad(6)
        lid = 0.45
    elif name == "listening":
        neck.rotation_euler.y += rad(-16)
        neck.rotation_euler.z += rad(-3)
        body_piv.rotation_euler.x += rad(4)
        for t in tufts.values():
            t.rotation_euler.x += rad(-10)
    set_lids(lid, style)


def render_to(path):
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("rendu :", path, flush=True)


for p in POSES:
    pose(p)
    render_to(os.path.join(OUT, f"{p}.png"))

# boucles : séquences d'images courtes (jouées en canvas par le site)
FRAMES = int(args.get("frames", "24"))
for loop in LOOPS:
    d = os.path.join(OUT, loop)
    os.makedirs(d, exist_ok=True)
    for f in range(FRAMES):
        t = f / FRAMES
        reset()
        lid = 0.0
        if loop == "breathe":
            k = math.sin(2 * math.pi * t)
            body_piv.scale = Vector((1 + 0.012 * k, 1 + 0.012 * k, 1 - 0.008 * k))
            neck.location.z = base[neck][1].z + 0.02 * k
        elif loop == "tilt":
            neck.rotation_euler.y += rad(22) * math.sin(math.pi * t) ** 2
        elif loop == "blink":
            lid = max(0.0, 1 - abs(t - 0.5) * 6)
        set_lids(lid)
        render_to(os.path.join(d, f"{f:02d}.png"))
