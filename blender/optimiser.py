"""
Optimisation commune aux scripts Blender (alfred.py, accueil.py) : regroupe les objets par matériau.

Un objet = un « appel de dessin » pour la carte graphique. Alfred avait ~35 objets, le mobilier ~40 :
en les fusionnant par matériau, on passe à 3 et ~10, sans rien changer à l'apparence.
"""
import bpy


def fusionner_par_materiau():
    bpy.ops.object.mode_set(mode="OBJECT") if bpy.context.object and bpy.context.object.mode != "OBJECT" else None
    groupes = {}
    for o in bpy.data.objects:
        if o.type == "MESH" and o.data.materials:
            groupes.setdefault(o.data.materials[0].name, []).append(o)
    for objets in groupes.values():
        if len(objets) < 2:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in objets:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objets[0]
        bpy.ops.object.join()
    return len(groupes)
