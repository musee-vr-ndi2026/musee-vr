"""
Mobilier chaleureux du hall d'entrée de la visite VR — script Blender.

Lancer depuis le dossier du projet :
  "C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe" -b --factory-startup --python blender/accueil.py

Produit :
  blender/accueil.blend        -> à ouvrir dans Blender pour retoucher
  assets/alfred/accueil.glb    -> chargé par js/vr/accueil-alfred.js (placé à l'origine du hall)
  blender/accueil-apercu.png   -> image de contrôle

Repère : coordonnées du MONDE de la visite VR. Le hall va de x = -4,4 à 4,4 et de z = 0,1 (porte de la
salle Énergie au nord) à z = 6,9 (mur sud). En glTF, z_monde = -y_Blender, donc ici on écrit Y = -z.
Pas de lumière dans le fichier (trop coûteux sur le Quest) : les abat-jour sont « émissifs » (ils brillent).
"""
import math
import os

import bpy
import bmesh
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from optimiser import fusionner_par_materiau
from mathutils import Vector

ICI = os.path.dirname(os.path.abspath(__file__))
PROJET = os.path.dirname(ICI)
GLB = os.path.join(PROJET, "assets", "alfred", "accueil.glb")
BLEND = os.path.join(ICI, "accueil.blend")
APERCU = os.path.join(ICI, "accueil-apercu.png")

bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def materiau(nom, couleur, rugosite=0.6, emission=None, force=0.0):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*srgb(couleur), 1)
    b.inputs["Roughness"].default_value = rugosite
    if emission:
        b.inputs["Emission Color"].default_value = (*srgb(emission), 1)
        b.inputs["Emission Strength"].default_value = force
    return m


BOIS = materiau("bois_chaud", "#8a5a3b", 0.55)
BOIS_CLAIR = materiau("bois_clair", "#b98258", 0.5)
TAPIS = materiau("tapis_terracotta", "#9c4a33", 0.95)
TAPIS_BORD = materiau("tapis_bord", "#e9d8b4", 0.95)
LAITON = materiau("laiton", "#c9a26a", 0.3)
ABAT_JOUR = materiau("abat_jour", "#ffe2b0", 0.7, emission="#ffc978", force=2.5)
POT = materiau("pot_ceramique", "#e7dccb", 0.4)
FEUILLE = materiau("feuillage", "#5f7f4a", 0.8)
TERRE = materiau("terre", "#4a3628", 1.0)
COUSSIN = materiau("coussin", "#c8733f", 0.9)

racine = bpy.data.objects.new("Accueil", None)
bpy.context.collection.objects.link(racine)


def P(x, z, y=0.0):
    """Position monde (x, hauteur y, z) -> coordonnées Blender."""
    return (x, -z, y)


def boite(nom, centre, taille, mat, arrondi=0.0):
    me = bpy.data.meshes.new(nom)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(nom, me)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(mat)
    o.location = centre
    o.scale = taille
    o.parent = racine
    if arrondi:
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.ops.object.transform_apply(scale=True)
        b = o.modifiers.new("arrondi", "BEVEL")
        b.width = arrondi
        b.segments = 3
        bpy.ops.object.modifier_apply(modifier=b.name)
    return o


def cylindre(nom, centre, rayon, hauteur, mat, segments=32, rayon_haut=None):
    me = bpy.data.meshes.new(nom)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=segments, radius1=rayon,
                          radius2=rayon if rayon_haut is None else rayon_haut, depth=hauteur)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(nom, me)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(mat)
    o.location = centre
    o.parent = racine
    return o


def sphere(nom, centre, echelle, mat):
    me = bpy.data.meshes.new(nom)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    o = bpy.data.objects.new(nom, me)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(mat)
    o.location = centre
    o.scale = echelle
    o.parent = racine
    return o


# ---------- Tapis d'accueil (de la porte jusqu'à l'arrivée du visiteur) ----------
boite("Tapis_bord", P(0, 3.45, 0.006), (2.7, 4.5, 0.012), TAPIS_BORD)
boite("Tapis", P(0, 3.45, 0.01), (2.4, 4.2, 0.012), TAPIS)
for i, z in enumerate((1.9, 3.45, 5.0)):   # motifs : trois losanges crème
    l = boite(f"Tapis_motif{i}", P(0, z, 0.0175), (0.42, 0.42, 0.004), TAPIS_BORD)
    l.rotation_euler = (0, 0, math.radians(45))

# ---------- Lambris en bois sur les murs (bas des murs, jusqu'à 1 m) ----------
X_MUR = 4.39
for cote in (-1, 1):
    boite(f"Lambris_{cote}", P(cote * X_MUR, 3.5, 0.5), (0.03, 6.6, 1.0), BOIS)
    boite(f"Lambris_haut_{cote}", P(cote * (X_MUR - 0.025), 3.5, 1.02), (0.06, 6.6, 0.05), BOIS_CLAIR)
boite("Lambris_sud", P(0, 6.89, 0.5), (8.7, 0.03, 1.0), BOIS)
boite("Lambris_sud_haut", P(0, 6.865, 1.02), (8.7, 0.06, 0.05), BOIS_CLAIR)

# ---------- Comptoir d'accueil d'Alfred (à droite en entrant) ----------
CX, CZ = 2.45, 2.8
boite("Comptoir", P(CX, CZ, 0.5), (1.5, 0.6, 1.0), BOIS, arrondi=0.04)
boite("Comptoir_plateau", P(CX, CZ, 1.03), (1.62, 0.72, 0.06), BOIS_CLAIR, arrondi=0.02)
boite("Comptoir_bandeau", P(CX, CZ - 0.305, 0.75), (1.4, 0.012, 0.05), LAITON)
# Petite cloche de réception
cylindre("Cloche_socle", P(CX - 0.5, CZ, 1.075), 0.06, 0.02, LAITON)
sphere("Cloche", P(CX - 0.5, CZ, 1.09), (0.05, 0.05, 0.045), LAITON)

# ---------- Lampadaires (abat-jour lumineux) ----------
for i, (x, z) in enumerate(((-3.85, 6.3), (3.85, 6.3), (-3.85, 2.3))):
    cylindre(f"Lampe{i}_pied", P(x, z, 0.02), 0.18, 0.04, LAITON)
    cylindre(f"Lampe{i}_tige", P(x, z, 0.8), 0.018, 1.56, LAITON, segments=12)
    cylindre(f"Lampe{i}_abat_jour", P(x, z, 1.68), 0.26, 0.36, ABAT_JOUR, rayon_haut=0.17)

# ---------- Plantes en pot ----------
for i, (x, z) in enumerate(((-3.95, 1.0), (3.95, 1.0), (3.95, 5.2))):
    cylindre(f"Plante{i}_pot", P(x, z, 0.22), 0.2, 0.44, POT, rayon_haut=0.24)
    cylindre(f"Plante{i}_terre", P(x, z, 0.43), 0.22, 0.02, TERRE)
    for j, (dx, dz, h, r) in enumerate(((0, 0, 0.95, 0.26), (0.12, 0.08, 0.75, 0.2), (-0.1, -0.06, 0.7, 0.2),
                                        (0.02, -0.12, 1.15, 0.17))):
        sphere(f"Plante{i}_feuilles{j}", P(x + dx, z + dz, h), (r, r, r * 1.2), FEUILLE)

# ---------- Banc en bois avec coussin (mur ouest) ----------
BX, BZ = -3.85, 4.3
boite("Banc_assise", P(BX, BZ, 0.44), (0.5, 1.7, 0.07), BOIS_CLAIR, arrondi=0.015)
boite("Banc_coussin", P(BX, BZ, 0.5), (0.44, 1.6, 0.06), COUSSIN, arrondi=0.025)
for dz in (-0.7, 0.7):
    boite(f"Banc_pied{dz}", P(BX, BZ + dz, 0.2), (0.44, 0.07, 0.4), BOIS)

# ---------- Export ----------
bpy.ops.wm.save_as_mainfile(filepath=BLEND)   # version éditable (objets séparés)
print("objets fusionnes en", fusionner_par_materiau(), "groupes")
os.makedirs(os.path.dirname(GLB), exist_ok=True)
bpy.ops.object.select_all(action="DESELECT")
for o in bpy.data.objects:
    o.select_set(True)
bpy.ops.export_scene.gltf(filepath=GLB, export_format="GLB", use_selection=True, export_apply=True,
                          export_yup=True)

# ---------- Aperçu : une pièce simplifiée autour, vue depuis l'arrivée du visiteur ----------
scene = bpy.context.scene
murs = materiau("apercu_murs", "#f1f0ed", 0.9)
boite("apercu_sol", P(0, 3.5, -0.01), (8.8, 7.0, 0.02), materiau("apercu_sol", "#efede8", 0.9))
boite("apercu_nord", P(0, 0.0, 1.8), (8.8, 0.2, 3.6), murs)
boite("apercu_ouest", P(-4.5, 3.5, 1.8), (0.2, 7.0, 3.6), murs)
boite("apercu_est", P(4.5, 3.5, 1.8), (0.2, 7.0, 3.6), murs)
cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
scene.collection.objects.link(cam)
cam.location = Vector(P(-0.6, 6.6, 1.7))
cam.rotation_euler = (Vector(P(0.6, 1.5, 1.1)) - cam.location).to_track_quat("-Z", "Y").to_euler()
cam.data.lens = 18
scene.camera = cam
soleil = bpy.data.objects.new("Lumiere", bpy.data.lights.new("Lumiere", "SUN"))
soleil.data.energy = 2.5
soleil.data.color = (1.0, 0.95, 0.88)
soleil.rotation_euler = (math.radians(40), math.radians(15), math.radians(30))
scene.collection.objects.link(soleil)
monde = bpy.data.worlds.new("Monde")
monde.use_nodes = True
fond = next(n for n in monde.node_tree.nodes if n.type == "BACKGROUND")
fond.inputs["Color"].default_value = (*srgb("#f6f1e8"), 1)
fond.inputs["Strength"].default_value = 0.7
scene.world = monde
moteurs = [i.identifier for i in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
for m in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE", "BLENDER_WORKBENCH"):
    if m in moteurs:
        try:
            scene.render.engine = m
            break
        except TypeError:
            pass
scene.render.resolution_x = 1280
scene.render.resolution_y = 720
scene.render.filepath = APERCU
bpy.ops.render.render(write_still=True)
# On retire la pièce d'aperçu avant d'enregistrer le .blend (elle n'est pas dans le .glb)
for o in [o for o in bpy.data.objects if o.name.startswith("apercu_")]:
    bpy.data.objects.remove(o)
print("ACCUEIL OK", GLB, os.path.getsize(GLB), "octets")
