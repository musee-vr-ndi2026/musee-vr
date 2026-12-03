"""
API du guide du musée (RAG).

Lancer (depuis le dossier rag/) :
  .venv\\Scripts\\python -m uvicorn api:app --port 8001 --reload

Routes :
  GET  /sante      -> vérifie la connexion à PostgreSQL
  POST /question   -> {"question": "...", "oeuvre_id": "joconde" (optionnel)}
                      renvoie {"reponse": "...", "sources": [...]}
  Doc interactive : http://localhost:8001/docs
"""
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from commun import chat, connexion, embeddings, vecteur_sql

NB_MORCEAUX = 4       # combien de morceaux on donne à l'IA
SCORE_MINIMUM = 0.2   # en dessous, la question n'a rien à voir avec le musée
HORS_SUJET = ("Je suis le guide du musée : je ne peux répondre qu'aux questions "
              "sur les œuvres, les artistes et les mouvements présentés ici.")

app = FastAPI(title="Guide du musée VR (RAG Mistral + PostgreSQL)")

# Le musée (en local ou sur GitHub Pages) a le droit d'appeler l'API
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:8000",
        "http://127.0.0.1:8000",
        "https://musee-vr-ndi2026.github.io",
    ],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

CONSIGNE = (
    "Tu es le guide d'un musée virtuel. Réponds en français, de façon claire et "
    "courte (5 phrases maximum), en t'appuyant UNIQUEMENT sur le contexte fourni. "
    "Si la réponse n'est pas dans le contexte, dis honnêtement que tu ne sais pas."
)


class Question(BaseModel):
    question: str = Field(min_length=2, max_length=500)
    oeuvre_id: str | None = None  # l'œuvre devant laquelle se trouve le visiteur


def chercher(vecteur: list[float], oeuvre_id: str | None):
    """Les morceaux les plus proches de la question (distance cosinus <=>).
    Si on est devant une œuvre, son morceau passe en premier."""
    con = connexion()
    try:
        lignes = con.run(
            """
            SELECT oeuvre_id, source, contenu,
                   1 - (embedding <=> CAST(:v AS vector)) AS score
            FROM documents
            ORDER BY COALESCE(oeuvre_id = CAST(:o AS text), false) DESC,
                     embedding <=> CAST(:v AS vector)
            LIMIT :n
            """,
            v=vecteur_sql(vecteur), o=oeuvre_id, n=NB_MORCEAUX,
        )
    finally:
        con.close()
    return [{"oeuvre_id": l[0], "source": l[1], "contenu": l[2], "score": round(float(l[3]), 3)}
            for l in lignes]


@app.get("/sante")
def sante():
    con = connexion()
    try:
        n = con.run("SELECT count(*) FROM documents")[0][0]
    finally:
        con.close()
    return {"ok": True, "morceaux_en_base": n}


@app.post("/question")
def question(q: Question):
    try:
        vecteur = embeddings([q.question], "query")[0]                     # 1. question -> vecteur
        morceaux = chercher(vecteur, q.oeuvre_id)                    # 2. recherche dans PostgreSQL
        if not morceaux or max(m["score"] for m in morceaux) < SCORE_MINIMUM:
            return {"reponse": HORS_SUJET, "sources": []}            # rien de pertinent : pas d'appel à l'IA
        contexte = "\n---\n".join(m["contenu"] for m in morceaux)    # 3. on construit le contexte
        reponse = chat([                                             # 4. Mistral répond
            {"role": "system", "content": CONSIGNE},
            {"role": "user", "content": f"Contexte :\n{contexte}\n\nQuestion : {q.question}"},
        ])
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))
    return {
        "reponse": reponse or HORS_SUJET,
        "sources": [{k: m[k] for k in ("oeuvre_id", "source", "score")} for m in morceaux],
    }
