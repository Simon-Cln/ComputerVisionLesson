"""Ocelle — avatar 3D premium pour Saccade.

Le modèle est entièrement procédural et reste éditable dans Blender. Il privilégie
une silhouette de petite chouette adulte, un regard calme et des couches de plumes
géométriques plutôt qu'une esthétique de peluche aux yeux surdimensionnés.

Usage:
  blender -b -P avatar/build_ocelle_cinematic.py -- \
    --out web/public/avatar/ocelle-blender.png \
    --blend avatar/ocelle-cinematic.blend --res 1800 --samples 256
"""

import math
import os
import random
import sys

import bpy
from mathutils import Vector


argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
args = {argv[i].lstrip("-"): argv[i + 1] for i in range(0, len(argv) - 1, 2)}
OUT = os.path.abspath(args.get("out", "web/public/avatar/ocelle-blender.png"))
BLEND = os.path.abspath(args.get("blend", "avatar/ocelle-cinematic.blend"))
RES = int(args.get("res", "1800"))
SAMPLES = int(args.get("samples", "256"))

os.makedirs(os.path.dirname(OUT), exist_ok=True)
os.makedirs(os.path.dirname(BLEND), exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
rng = random.Random(29)


def srgb(value):
    value = value.lstrip("#")
    rgb = [int(value[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb)


def material(name, color, roughness=0.55, metallic=0.0, coat=0.0, bump=False):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*srgb(color), 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Coat Weight"].default_value = coat
    if bump:
        noise = nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 38.0
        noise.inputs["Detail"].default_value = 5.0
        noise.inputs["Roughness"].default_value = 0.72
        ramp = nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].position = 0.35
        ramp.color_ramp.elements[1].position = 0.66
        bump_node = nodes.new("ShaderNodeBump")
        bump_node.inputs["Strength"].default_value = 0.16
        bump_node.inputs["Distance"].default_value = 0.035
        links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
        links.new(ramp.outputs["Color"], bump_node.inputs["Height"])
        links.new(bump_node.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def eye_material():
    mat = material("Iris — ambre profond", "#9A5528", 0.18, coat=0.8)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    tex = nodes.new("ShaderNodeTexNoise")
    tex.noise_dimensions = "3D"
    tex.inputs["Scale"].default_value = 24.0
    tex.inputs["Detail"].default_value = 4.0
    tex.inputs["Roughness"].default_value = 0.78
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (*srgb("#3A211D"), 1)
    ramp.color_ramp.elements[0].position = 0.24
    ramp.color_ramp.elements[1].color = (*srgb("#C77935"), 1)
    ramp.color_ramp.elements[1].position = 0.76
    links.new(tex.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


CHOCOLATE = material("Plumage chocolat", "#4A2B20", 0.76, bump=True)
CHESTNUT = material("Plumage châtaigne", "#75432D", 0.72, bump=True)
TERRACOTTA = material("Accent terracotta", "#A85635", 0.68, bump=True)
SAND = material("Plumage sable", "#D2B48C", 0.78, bump=True)
CREAM = material("Plumage crème", "#F3E8D4", 0.8, bump=True)
INK = material("Pupille", "#080605", 0.08, coat=1.0)
IRIS = eye_material()
BEAK = material("Bec terre cuite", "#9A4D31", 0.32, coat=0.32)
CLAW = material("Serres", "#3A251D", 0.42, coat=0.18)
BARK = material("Perchoir", "#6B402E", 0.88, bump=True)


def apply_material(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    return obj


def smooth(obj, levels=2):
    if hasattr(obj.data, "polygons"):
        for poly in obj.data.polygons:
            poly.use_smooth = True
    if levels:
        mod = obj.modifiers.new("Subdivision douce", "SUBSURF")
        mod.levels = min(2, levels)
        mod.render_levels = levels
    return obj


def sphere(name, location, scale, mat, segments=64, rings=32, levels=2):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=segments, ring_count=rings, radius=1.0, location=location
    )
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    apply_material(obj, mat)
    return smooth(obj, levels)


def feather(name, location, scale, rotation, mat, mesh=None):
    """Petite plume bombée et effilée; les copies partagent leur maillage."""
    if mesh is None:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.0, location=location)
        obj = bpy.context.object
        obj.name = name
        # Une pointe discrète vers le bas en déplaçant l'hémisphère inférieur.
        for vertex in obj.data.vertices:
            if vertex.co.z < -0.05:
                vertex.co.x *= 0.64
                vertex.co.y *= 0.64
                vertex.co.z *= 1.18
        mesh = obj.data
    else:
        obj = bpy.data.objects.new(name, mesh)
        scene.collection.objects.link(obj)
        obj.location = location
    obj.scale = scale
    obj.rotation_euler = rotation
    apply_material(obj, mat)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def cone(name, location, radius, depth, rotation, mat):
    bpy.ops.mesh.primitive_cone_add(
        vertices=48, radius1=radius, radius2=0.012, depth=depth, location=location
    )
    obj = bpy.context.object
    obj.name = name
    obj.rotation_euler = rotation
    apply_material(obj, mat)
    return smooth(obj, 2)


def curve(name, points, bevel, mat):
    data = bpy.data.curves.new(name, "CURVE")
    data.dimensions = "3D"
    data.bevel_depth = bevel
    data.bevel_resolution = 5
    spline = data.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for point, co in zip(spline.bezier_points, points):
        point.co = co
        point.handle_left_type = "AUTO"
        point.handle_right_type = "AUTO"
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    data.materials.append(mat)
    return obj


def feather_fuzz(name, center, radii, count, length, mat, front_cutoff=None):
    """Duvet en courbes 3D, regroupé dans un seul objet pour rester léger."""
    data = bpy.data.curves.new(name, "CURVE")
    data.dimensions = "3D"
    data.resolution_u = 1
    data.bevel_depth = 0.0011
    data.bevel_resolution = 2
    data.resolution_u = 2
    cx, cy, cz = center
    rx, ry, rz = radii
    made = 0
    while made < count:
        u = rng.uniform(-1.0, 1.0)
        phi = rng.uniform(0.0, math.tau)
        ring = math.sqrt(max(0.0, 1.0 - u * u))
        local = Vector((rx * ring * math.cos(phi), ry * ring * math.sin(phi), rz * u))
        point = Vector((cx, cy, cz)) + local
        if front_cutoff is not None and point.y < front_cutoff:
            continue
        normal = Vector((local.x / (rx * rx), local.y / (ry * ry), local.z / (rz * rz))).normalized()
        strand = length * rng.uniform(0.62, 1.28)
        tangent = Vector((rng.uniform(-0.015, 0.015), rng.uniform(-0.009, 0.009), rng.uniform(-0.012, 0.012)))
        spline = data.splines.new("POLY")
        spline.points.add(2)
        for p, co in zip(
            spline.points,
            (point, point + normal * strand * 0.55 + tangent, point + normal * strand + tangent * 1.7),
        ):
            p.co = (*co, 1.0)
        made += 1
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    data.materials.append(mat)
    return obj


# ---------------------------------------------------------------------------
# Volumes principaux — proportions d'une chevêche adulte, pas d'une peluche.
body = sphere("Corps", (0, 0.05, 0.0), (0.9, 0.7, 1.16), CHESTNUT)
head = sphere("Tête", (0, -0.02, 1.15), (1.02, 0.7, 0.84), CHOCOLATE)
neck_ruff = sphere("Collerette", (0, -0.07, 0.63), (0.83, 0.61, 0.48), SAND)
chest = sphere("Poitrine", (0, -0.62, -0.03), (0.64, 0.18, 0.92), CREAM)

# Deux lobes souples forment le disque facial; la forme n'est pas un cercle de lunettes.
for side in (-1, 1):
    sphere(
        f"Disque facial {'gauche' if side < 0 else 'droit'}",
        (side * 0.29, -0.655, 1.15),
        (0.55, 0.135, 0.62),
        SAND,
    )

# Aigrettes très basses, intégrées à la silhouette.
for side in (-1, 1):
    cone(
        f"Aigrette {side}",
        (side * 0.68, -0.01, 1.72),
        0.17,
        0.42,
        (math.radians(-4), side * math.radians(21), side * math.radians(7)),
        CHOCOLATE,
    )

# Regard calme : yeux petits, rapprochés de proportions naturelles, paupière/brow couvrante.
for side, label in ((-1, "gauche"), (1, "droit")):
    x = side * 0.315
    sphere(f"Globe {label}", (x, -0.782, 1.22), (0.205, 0.105, 0.19), INK, levels=2)
    sphere(f"Iris {label}", (x, -0.872, 1.22), (0.146, 0.036, 0.14), IRIS, levels=2)
    sphere(f"Pupille {label}", (x, -0.902, 1.22), (0.066, 0.018, 0.091), INK, levels=2)
    # Le sourcil descend légèrement vers le bec : attentif, jamais effrayé.
    brow = sphere(
        f"Sourcil {label}",
        (x - side * 0.012, -0.886, 1.395),
        (0.225, 0.042, 0.054),
        SAND,
        levels=2,
    )
    brow.rotation_euler.y = side * math.radians(4)
    # Paupière supérieure chocolat, très fine, pour casser l'effet « yeux ronds ».
    lid = sphere(
        f"Paupière {label}",
        (x, -0.91, 1.344),
        (0.188, 0.021, 0.032),
        CHOCOLATE,
        levels=2,
    )
    lid.rotation_euler.y = side * math.radians(2)

# Bec court en deux volumes, ton terre cuite de l'identité Saccade.
cone("Bec supérieur", (0, -0.86, 1.01), 0.105, 0.31, (math.radians(111), 0, 0), BEAK)
cone("Bec inférieur", (0, -0.895, 0.96), 0.068, 0.19, (math.radians(101), 0, 0), CHOCOLATE)

# Ailes sculptées + grandes rémiges superposées.
wing_mesh = None
for side in (-1, 1):
    sphere(
        f"Aile {'gauche' if side < 0 else 'droite'}",
        (side * 0.74, 0.0, -0.05),
        (0.31, 0.59, 0.96),
        CHOCOLATE,
    )
    for row in range(4):
        for col in range(3):
            z = 0.42 - row * 0.33 - col * 0.045
            x = side * (0.78 + col * 0.045)
            y = -0.48 - row * 0.006 + col * 0.018
            obj = feather(
                f"Rémige {side} {row} {col}",
                (x, y, z),
                (0.13 + row * 0.012, 0.06, 0.31 + row * 0.045),
                (math.radians(-4), side * math.radians(4), side * math.radians(4)),
                CHESTNUT if (row + col) % 3 else TERRACOTTA,
                wing_mesh,
            )
            wing_mesh = wing_mesh or obj.data

# Plumes de poitrine : écailles douces, légèrement irrégulières.
chest_feather_mesh = None
for row in range(7):
    count = 4 + row
    width = 0.92 - row * 0.055
    z = 0.55 - row * 0.24
    for col in range(count):
        t = (col + 0.5) / count - 0.5
        x = t * width
        y = -0.81 + abs(t) * 0.055 + row * 0.003
        scale = 0.095 + rng.uniform(-0.008, 0.012)
        obj = feather(
            f"Plume poitrine {row}-{col}",
            (x, y, z + rng.uniform(-0.012, 0.012)),
            (scale, 0.034, 0.15 + row * 0.007),
            (math.radians(-2), rng.uniform(-0.04, 0.04), rng.uniform(-0.06, 0.06)),
            CREAM if (row + col) % 4 else SAND,
            chest_feather_mesh,
        )
        chest_feather_mesh = chest_feather_mesh or obj.data

# Ruff de plumes fines autour du visage : vraie sensation « fluffy » sans halo poilu.
ruff_mesh = None
for side in (-1, 1):
    for i in range(10):
        angle = math.radians(-72 + i * 16)
        x = side * (0.46 + 0.20 * math.cos(angle))
        z = 1.12 + 0.48 * math.sin(angle)
        y = -0.75 + 0.022 * math.cos(angle)
        obj = feather(
            f"Ruff {side}-{i}",
            (x, y, z),
            (0.09, 0.031, 0.18),
            (0, 0, -side * angle * 0.28),
            CREAM if i in (5, 6, 7) else SAND,
            ruff_mesh,
        )
        ruff_mesh = ruff_mesh or obj.data

# Motifs discrets du front et du thorax, inspirés des petites chevêches.
spot_mesh = None
for row in range(3):
    for col in range(5 - row):
        x = (col - (4 - row) / 2) * 0.19
        z = 1.72 - row * 0.17 - abs(x) * 0.05
        obj = feather(
            f"Moucheture front {row}-{col}",
            (x, -0.675 - row * 0.012, z),
            (0.052, 0.02, 0.083),
            (0, 0, rng.uniform(-0.15, 0.15)),
            SAND,
            spot_mesh,
        )
        spot_mesh = spot_mesh or obj.data

# Un halo de duvet très fin casse enfin les silhouettes parfaites des primitives.
# Les zones centrales du visage restent nettes pour préserver le regard.
feather_fuzz("Duvet tête", (0, -0.02, 1.15), (1.025, 0.705, 0.845), 2600, 0.011, CHOCOLATE, -0.57)
feather_fuzz("Duvet corps", (0, 0.05, 0.0), (0.905, 0.705, 1.165), 1800, 0.014, CHESTNUT, -0.48)

# Perchoir éditorial sombre, pieds discrets et crédibles.
bpy.ops.mesh.primitive_cylinder_add(
    vertices=64,
    radius=0.105,
    depth=3.0,
    location=(0, -0.12, -1.19),
    rotation=(0, math.radians(90), math.radians(-2)),
)
perch = bpy.context.object
perch.name = "Perchoir"
apply_material(perch, BARK)
smooth(perch, 2)
for side in (-1, 1):
    for toe in (-1, 0, 1):
        curve(
            f"Serre {side} {toe}",
            [
                (side * 0.30 + toe * 0.055, -0.2, -1.02),
                (side * 0.30 + toe * 0.065, -0.33, -1.13),
                (side * 0.30 + toe * 0.073, -0.23, -1.24),
            ],
            0.018,
            CLAW,
        )


# ---------------------------------------------------------------------------
# Éclairage de studio : crème chaud, contour bleu glacier, fond transparent.
def area_light(name, location, energy, color, size, target=(0, 0, 0.45)):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.color = srgb(color)
    data.shape = "DISK"
    data.size = size
    obj = bpy.data.objects.new(name, data)
    obj.location = location
    obj.rotation_euler = (Vector(target) - Vector(location)).to_track_quat("-Z", "Y").to_euler()
    scene.collection.objects.link(obj)


area_light("Key crème", (-3.1, -4.4, 4.2), 920, "#FFF0D8", 3.2)
area_light("Fill bleu glacier", (3.8, -2.6, 1.4), 360, "#D7F0FF", 3.8)
area_light("Rim bleu", (2.8, 3.6, 3.3), 1150, "#C8E9FF", 2.4)
area_light("Rim terre", (-3.4, 2.5, 0.2), 650, "#D99064", 2.1)
area_light("Catchlight", (0.2, -4.0, 3.1), 135, "#FFFFFF", 1.0, target=(0, 0, 1.2))

world = bpy.data.worlds.new("Monde studio")
world.use_nodes = True
world.node_tree.nodes["Background"].inputs["Color"].default_value = (*srgb("#FDFBF7"), 1)
world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.34
scene.world = world

cam_data = bpy.data.cameras.new("Caméra portrait")
cam_data.lens = 82
cam_data.sensor_width = 36
camera = bpy.data.objects.new("Caméra portrait", cam_data)
scene.collection.objects.link(camera)
camera.location = (1.35, -7.7, 1.15)
target = Vector((0, -0.04, 0.42))
camera.rotation_euler = (target - camera.location).to_track_quat("-Z", "Y").to_euler()
scene.camera = camera

scene.render.engine = "CYCLES"
try:
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for device in prefs.devices:
        device.use = True
    scene.cycles.device = "GPU"
except Exception as exc:  # pragma: no cover - dépend du poste de rendu
    print("Metal indisponible, rendu CPU :", exc, flush=True)

scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.012
scene.render.resolution_x = RES
scene.render.resolution_y = RES
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "16"
scene.render.film_transparent = True
scene.render.filepath = OUT
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.look = "AgX - Medium High Contrast"

# Une très légère profondeur de champ conserve les yeux nets et détache les rémiges.
camera.data.dof.use_dof = True
camera.data.dof.focus_object = bpy.data.objects["Bec supérieur"]
camera.data.dof.aperture_fstop = 7.1

bpy.ops.wm.save_as_mainfile(filepath=BLEND)
print(f"Fichier Blender : {BLEND}", flush=True)
bpy.ops.render.render(write_still=True)
print(f"Rendu Ocelle : {OUT}", flush=True)
