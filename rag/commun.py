"""Outils partagés : config (.env), connexion PostgreSQL, appels à l'API Mistral."""
import os
from pathlib import Path
from urllib.parse import urlparse

import httpx
import pg8000.native
from dotenv import load_dotenv

ICI = Path(__file__).resolve().parent
load_dotenv(ICI / ".env")

MISTRAL_URL = "https://api.mistral.ai/v1"
MODELE_EMBED = "mistral-embed"                                   # vecteurs de 1024 nombres
MODELE_CHAT = os.getenv("MISTRAL_MODEL", "mistral-small-latest")


def cle_mistral() -> str:
    cle = os.getenv("MISTRAL_API_KEY", "").strip()
    if not cle or cle == "colle-ta-cle-ici":
        raise RuntimeError("Clé Mistral manquante : ouvre rag/.env et colle ta clé après MISTRAL_API_KEY=")
    return cle


def connexion() -> pg8000.native.Connection:
    """Ouvre une connexion à PostgreSQL à partir de DATABASE_URL (dans .env)."""
    u = urlparse(os.environ["DATABASE_URL"])
    return pg8000.native.Connection(
        user=u.username,
        password=u.password,
        host=u.hostname,
        port=u.port or 5432,
        database=u.path.lstrip("/"),
    )


def vecteur_sql(v: list[float]) -> str:
    """Format texte accepté par pgvector : '[0.1,0.2,...]'."""
    return "[" + ",".join(repr(float(x)) for x in v) + "]"


def _appel_mistral(chemin: str, corps: dict) -> dict:
    r = httpx.post(
        f"{MISTRAL_URL}/{chemin}",
        headers={"Authorization": f"Bearer {cle_mistral()}"},
        json=corps,
        timeout=60,
    )
    if r.status_code != 200:
        raise RuntimeError(f"Erreur Mistral {r.status_code} : {r.text[:300]}")
    return r.json()


def embeddings(textes: list[str]) -> list[list[float]]:
    """Transforme une liste de textes en vecteurs (par paquets de 32)."""
    vecteurs = []
    for i in range(0, len(textes), 32):
        data = _appel_mistral("embeddings", {"model": MODELE_EMBED, "input": textes[i:i + 32]})["data"]
        vecteurs += [d["embedding"] for d in sorted(data, key=lambda d: d["index"])]
    return vecteurs


def chat(messages: list[dict]) -> str:
    rep = _appel_mistral("chat/completions", {
        "model": MODELE_CHAT,
        "messages": messages,
        "temperature": 0.3,
    })
    return rep["choices"][0]["message"]["content"]
