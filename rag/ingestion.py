"""
Remplit la base du RAG.

  1. crée la table (schema.sql) si besoin
  2. lit les œuvres (../data/oeuvres.json) + les textes en plus (textes/*.md, *.txt)
  3. découpe les textes en morceaux
  4. calcule les vecteurs avec mistral-embed
  5. enregistre tout dans PostgreSQL

Utilisation (depuis le dossier rag/) :
  .venv\\Scripts\\python ingestion.py             -> vide la table puis recharge tout
  .venv\\Scripts\\python ingestion.py --schema    -> crée seulement la table (pas besoin de clé)
"""
import json
import sys

from commun import ICI, connexion, embeddings, vecteur_sql

FICHIER_OEUVRES = ICI.parent / "data" / "oeuvres.json"
DOSSIER_TEXTES = ICI / "textes"
TAILLE_MORCEAU = 800  # caractères environ


def creer_schema(con):
    sql = (ICI / "schema.sql").read_text(encoding="utf-8")
    lignes = [l for l in sql.splitlines() if not l.strip().startswith("--")]
    for instruction in "\n".join(lignes).split(";"):
        if instruction.strip():
            con.run(instruction)


def morceaux_oeuvres():
    """Un morceau par œuvre, avec toutes ses infos."""
    oeuvres = json.loads(FICHIER_OEUVRES.read_text(encoding="utf-8"))
    for o in oeuvres:
        texte = (
            f"Œuvre : {o.get('titre', '')}\n"
            f"Artiste : {o.get('auteur', '')}\n"
            f"Date : {o.get('annee', '')}\n"
            f"Salle du musée : {o.get('salle', '?')}\n"
            f"Description : {o.get('description', '')}"
        )
        yield o.get("id"), "oeuvres.json", texte


def decouper(texte: str):
    """Découpe par paragraphes, en regroupant jusqu'à ~TAILLE_MORCEAU caractères."""
    morceau = ""
    for paragraphe in [p.strip() for p in texte.split("\n\n") if p.strip()]:
        if morceau and len(morceau) + len(paragraphe) > TAILLE_MORCEAU:
            yield morceau
            morceau = ""
        morceau = f"{morceau}\n\n{paragraphe}" if morceau else paragraphe
    if morceau:
        yield morceau


def morceaux_textes():
    """Les fichiers .md / .txt du dossier textes/ (histoire de l'art, artistes, infos pratiques…)."""
    if not DOSSIER_TEXTES.exists():
        return
    for f in sorted(DOSSIER_TEXTES.glob("*")):
        if f.suffix.lower() in (".md", ".txt"):
            for m in decouper(f.read_text(encoding="utf-8")):
                yield None, f"textes/{f.name}", m


def main():
    con = connexion()
    creer_schema(con)
    print("Table 'documents' prête.")
    if "--schema" in sys.argv:
        return

    morceaux = list(morceaux_oeuvres()) + list(morceaux_textes())
    print(f"{len(morceaux)} morceaux à vectoriser…")
    vecteurs = embeddings([m[2] for m in morceaux])

    con.run("TRUNCATE documents RESTART IDENTITY")
    for (oeuvre_id, source, contenu), v in zip(morceaux, vecteurs):
        con.run(
            "INSERT INTO documents (oeuvre_id, source, contenu, embedding) "
            "VALUES (:o, :s, :c, CAST(:v AS vector))",
            o=oeuvre_id, s=source, c=contenu, v=vecteur_sql(v),
        )
    total = con.run("SELECT count(*) FROM documents")[0][0]
    print(f"Terminé : {total} morceaux enregistrés dans PostgreSQL.")
    con.close()


if __name__ == "__main__":
    main()
