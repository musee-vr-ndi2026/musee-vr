"""
Alfred en 3D (« la Bulle-tête ») — script Blender.

Lancer (sans ouvrir Blender), depuis le dossier du projet :
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" -b --factory-startup --python blender/alfred.py

Produit :
  blender/alfred.blend        -> à ouvrir dans Blender pour retoucher
  assets/alfred/alfred.glb    -> le modèle pour la visite 3D / VR (A-Frame)
  blender/alfred-apercu.png   -> une image de contrôle

Repère : Blender Z = haut, -Y = face avant (devient +Z en glTF, donc face à la caméra A-Frame).
Échelle : la bulle fait environ 42 cm de large (1 unité du SVG du logo = 2,5 mm).
"""
import math
import os
import sys

import bpy
import bmesh
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from optimiser import fusionner_par_materiau
from mathutils import Vector

ICI = os.path.dirname(os.path.abspath(__file__))
PROJET = os.path.dirname(ICI)
GLB = os.path.join(PROJET, "assets", "alfred", "alfred.glb")
BLEND = os.path.join(ICI, "alfred.blend")
APERCU = os.path.join(ICI, "alfred-apercu.png")

R = 0.21          # rayon de la bulle
BAS = -0.19       # bas de la bulle (le haut du dôme est à +R)
AVANT = -R        # la face avant est vers -Y

# ---------- Nettoyage ----------
bpy.ops.wm.read_factory_settings(use_empty=True)


# ---------- Matériaux (noir et blanc, comme le logo) ----------
def materiau(nom, couleur, rugosite=0.55, recto_seul=False):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*couleur, 1)
    bsdf.inputs["Roughness"].default_value = rugosite
    m.use_backface_culling = recto_seul
    return m


def srgb(h):
    """'#141414' -> couleur linéaire (Blender travaille en linéaire)."""
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


BLANC = materiau("alfred_blanc", srgb("#ffffff"), 0.45)
ENCRE = materiau("alfred_encre", srgb("#141414"), 0.6)
CONTOUR = materiau("alfred_contour", srgb("#141414"), 1.0, recto_seul=True)


def lisser(obj, niveaux=2):
    mod = obj.modifiers.new("lisse", "SUBSURF")
    mod.levels = niveaux
    mod.render_levels = niveaux
    for p in obj.data.polygons:
        p.use_smooth = True


def appliquer_modifs(obj):
    bpy.context.view_layer.objects.active = obj
    for m in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def nouvel_objet(nom, mesh, mat, parent=None):
    obj = bpy.data.objects.new(nom, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def sphere(nom, pos, echelle, mat, parent, rot=(0, 0, 0)):
    me = bpy.data.meshes.new(nom)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=1)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    o = nouvel_objet(nom, me, mat, parent)
    o.location = pos
    o.scale = echelle
    o.rotation_euler = [math.radians(a) for a in rot]
    return o


def tube(nom, points, epaisseur, mat, parent):
    """Un trait arrondi (courbe + épaisseur), converti en maillage."""
    cu = bpy.data.curves.new(nom, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = epaisseur
    cu.bevel_resolution = 4
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY")
    sp.points.add(len(points) - 1)
    for p, xyz in zip(sp.points, points):
        p.co = (*xyz, 1)
    o = bpy.data.objects.new(nom, cu)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(mat)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.convert(target="MESH")
    o.select_set(False)
    for p in o.data.polygons:
        p.use_smooth = True
    if parent:
        o.parent = parent
    return o


def arc(cx, cz, rayon, debut, fin, n=16, y=AVANT - 0.006):
    """Points d'un arc de cercle dans le plan de la face (x, z), angles en degrés."""
    return [(cx + rayon * math.cos(math.radians(a)), y, cz + rayon * math.sin(math.radians(a)))
            for a in [debut + (fin - debut) * i / n for i in range(n + 1)]]


# ---------- Racine ----------
alfred = bpy.data.objects.new("Alfred", None)
bpy.context.collection.objects.link(alfred)

# ---------- La bulle-tête : profil tourné autour de Z ----------
profil = [(0.0, BAS), (R - 0.05, BAS), (R - 0.012, BAS + 0.012), (R, BAS + 0.05), (R, 0.0)]
profil += [(R * math.cos(math.radians(a)), R * math.sin(math.radians(a))) for a in range(10, 91, 10)]
me = bpy.data.meshes.new("bulle")
bm = bmesh.new()
verts = [bm.verts.new((r, 0, z)) for r, z in profil]
for a, b in zip(verts, verts[1:]):
    bm.edges.new((a, b))
bmesh.ops.spin(bm, geom=bm.verts[:] + bm.edges[:], cent=(0, 0, 0), axis=(0, 0, 1),
               angle=math.radians(360), steps=48, use_duplicate=False)
bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
bm.to_mesh(me)
bm.free()
bulle = nouvel_objet("Bulle", me, BLANC, alfred)
lisser(bulle, 1)
appliquer_modifs(bulle)

# Petite queue de la bulle (en bas à gauche, comme dans le logo)
queue = sphere("Queue", (-0.12, -0.04, BAS - 0.035), (0.045, 0.045, 0.06), BLANC, alfred, rot=(0, -28, 0))

# Contour noir façon dessin (« coque inversée » : on ne voit que ses faces arrière)
for source, ep in ((bulle, 0.012), (queue, 0.01)):
    c = source.copy()
    c.data = source.data.copy()
    c.name = source.name + "_contour"
    bpy.context.collection.objects.link(c)
    c.data.materials.clear()
    c.data.materials.append(CONTOUR)
    # On gonfle la copie le long des normales, puis on la retourne
    bm = bmesh.new()
    bm.from_mesh(c.data)
    bm.normal_update()
    deplacements = [(v, v.normal.copy()) for v in bm.verts]
    for v, n in deplacements:
        v.co += n * (ep / max(min(source.scale), 1e-6))
    bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
    bm.to_mesh(c.data)
    bm.free()
    c.parent = alfred

# ---------- Cheveux : trois touffes de chaque côté ----------
for cote in (-1, 1):
    # Touffes qui se chevauchent, un peu écrasées contre la bulle, la dernière remonte vers l'avant
    for i, (z, r, avance, angle) in enumerate(((0.0, 0.045, 0.01, 20), (-0.06, 0.05, 0.0, 0),
                                               (-0.12, 0.044, -0.01, -20), (-0.165, 0.032, -0.03, -35))):
        sphere(f"Cheveux_{'G' if cote < 0 else 'D'}{i}", (cote * (R - 0.004), avance, z),
               (r * 0.8, r * 1.45, r), ENCRE, alfred, rot=(angle, 0, 0))

# ---------- Sourcils (arcs épais) ----------
for cote in (-1, 1):
    pts = arc(cote * 0.072, 0.025, 0.05, 50 if cote > 0 else 130, 95 if cote > 0 else 85, n=10)
    tube(f"Sourcil_{'G' if cote < 0 else 'D'}", pts, 0.011, ENCRE, alfred)

# ---------- Lunettes : deux demi-lunes + pont ----------
for cote in (-1, 1):
    cx = cote * 0.0675
    pts = [(cx - 0.0425, AVANT - 0.006, -0.015)] + arc(cx, -0.015, 0.0425, 180, 360)[1:] \
        + [(cx - 0.0425, AVANT - 0.006, -0.015)]
    tube(f"Lunette_{'G' if cote < 0 else 'D'}", pts, 0.0075, ENCRE, alfred)
tube("Pont", [(-0.025, AVANT - 0.006, -0.014), (0, AVANT - 0.008, -0.01), (0.025, AVANT - 0.006, -0.014)],
     0.0065, ENCRE, alfred)

# ---------- Nez ----------
tube("Nez", [(-0.004, AVANT - 0.006, -0.03), (0.012, AVANT - 0.018, -0.05), (-0.008, AVANT - 0.01, -0.062)],
     0.0075, ENCRE, alfred)

# ---------- Moustache : deux crocs qui remontent + centre ----------
for cote in (-1, 1):
    sphere(f"Moustache_{'G' if cote < 0 else 'D'}", (cote * 0.05, AVANT - 0.012, -0.1),
           (0.058, 0.02, 0.024), ENCRE, alfred, rot=(0, cote * -16, 0))
    sphere(f"Moustache_pointe_{'G' if cote < 0 else 'D'}", (cote * 0.105, AVANT + 0.01, -0.083),
           (0.024, 0.014, 0.012), ENCRE, alfred, rot=(0, cote * -48, 0))
sphere("Moustache_centre", (0, AVANT - 0.016, -0.09), (0.026, 0.02, 0.02), ENCRE, alfred)

# ---------- Nœud papillon, sous la bulle ----------
for cote in (-1, 1):
    me = bpy.data.meshes.new("aile")
    bm = bmesh.new()
    s = [bm.verts.new(v) for v in [(0, 0, 0), (cote * 0.07, -0.012, 0.032), (cote * 0.07, -0.012, -0.032),
                                   (cote * 0.07, 0.012, 0.032), (cote * 0.07, 0.012, -0.032)]]
    bm.faces.new((s[0], s[1], s[2]))
    bm.faces.new((s[0], s[4], s[3]))
    bm.faces.new((s[1], s[3], s[4], s[2]))
    bm.faces.new((s[0], s[3], s[1]))
    bm.faces.new((s[0], s[2], s[4]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(me)
    bm.free()
    aile = nouvel_objet(f"Noeud_{'G' if cote < 0 else 'D'}", me, ENCRE, alfred)
    aile.location = (0, -0.1, BAS - 0.035)
    bev = aile.modifiers.new("arrondi", "BEVEL")
    bev.width = 0.006
    bev.segments = 3
    appliquer_modifs(aile)
sphere("Noeud_centre", (0, -0.112, BAS - 0.035), (0.017, 0.017, 0.017), ENCRE, alfred)

# ---------- Ajuster : poser l'origine au centre de la bulle ----------
alfred.location = (0, 0, 0)

# ---------- Export glTF binaire (.glb) ----------
bpy.ops.wm.save_as_mainfile(filepath=BLEND)   # version éditable (objets séparés)
print("objets fusionnes en", fusionner_par_materiau(), "groupes")
os.makedirs(os.path.dirname(GLB), exist_ok=True)
bpy.ops.object.select_all(action="DESELECT")
for o in bpy.data.objects:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=GLB, export_format="GLB", use_selection=True,
                          export_apply=True, export_yup=True)

# ---------- Image d'aperçu ----------
scene = bpy.context.scene
cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
scene.collection.objects.link(cam)
cam.location = (0.32, -1.35, 0.1)
direction = Vector((0, 0, -0.06)) - cam.location
cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
cam.data.lens = 50
scene.camera = cam

soleil = bpy.data.objects.new("Lumiere", bpy.data.lights.new("Lumiere", "SUN"))
soleil.data.energy = 3.0
soleil.rotation_euler = (math.radians(50), math.radians(10), math.radians(25))
scene.collection.objects.link(soleil)

monde = bpy.data.worlds.new("Monde")
monde.use_nodes = True
fond = next(n for n in monde.node_tree.nodes if n.type == "BACKGROUND")
fond.inputs["Color"].default_value = (*srgb("#f6f5f2"), 1)
fond.inputs["Strength"].default_value = 0.9
scene.world = monde

moteurs = [i.identifier for i in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
for m in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "BLENDER_WORKBENCH"):
    if m in moteurs:
        try:
            scene.render.engine = m
            break
        except TypeError:
            pass
scene.render.resolution_x = 900
scene.render.resolution_y = 900
scene.render.filepath = APERCU
try:
    scene.view_settings.view_transform = "Standard"
except TypeError:
    pass
bpy.ops.render.render(write_still=True)

print("ALFRED OK", GLB, os.path.getsize(GLB), "octets ; moteur :", scene.render.engine)
