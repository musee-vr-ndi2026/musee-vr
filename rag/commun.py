"""Outils partagés : config (.env), connexion PostgreSQL, appels à l'API d'IA (Mistral ou NVIDIA)."""
import os
from pathlib import Path
from urllib.parse import urlparse

import httpx
import pg8000.native
from dotenv import load_dotenv

ICI = Path(__file__).resolve().parent
load_dotenv(ICI / ".env")

# Choix du fournisseur dans .env : FOURNISSEUR=mistral ou FOURNISSEUR=nvidia
# Les deux modèles d'embedding donnent des vecteurs de 1024 nombres (comme la table).
# ⚠️ Si on change de fournisseur, il faut relancer ingestion.py (vecteurs incompatibles).
FOURNISSEURS = {
    "mistral": {
        "url": "https://api.mistral.ai/v1",
        "variable_cle": "MISTRAL_API_KEY",
        "embed": "mistral-embed",
        "chat": "mistral-small-latest",
    },
    "nvidia": {
        "url": "https://integrate.api.nvidia.com/v1",
        "variable_cle": "NVIDIA_API_KEY",
        "embed": "nvidia/nv-embedqa-e5-v5",
        "chat": "meta/llama-3.3-70b-instruct",
    },
}

FOURNISSEUR = os.getenv("FOURNISSEUR", "mistral").strip().lower()
if FOURNISSEUR not in FOURNISSEURS:
    raise RuntimeError(f"FOURNISSEUR inconnu dans .env : {FOURNISSEUR!r} (mistral ou nvidia)")
CONF = FOURNISSEURS[FOURNISSEUR]
MODELE_EMBED = os.getenv("MODELE_EMBED", CONF["embed"])
MODELE_CHAT = os.getenv("MODELE_CHAT", CONF["chat"])


def cle_api() -> str:
    variable = CONF["variable_cle"]
    cle = os.getenv(variable, "").strip()
    if not cle or cle.startswith("colle-ta-cle"):
        raise RuntimeError(f"Clé manquante : ouvre rag/.env et colle ta clé après {variable}=")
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


def _appel(chemin: str, corps: dict) -> dict:
    r = httpx.post(
        f"{CONF['url']}/{chemin}",
        headers={"Authorization": f"Bearer {cle_api()}", "Accept": "application/json"},
        json=corps,
        timeout=90,
    )
    if r.status_code != 200:
        raise RuntimeError(f"Erreur {FOURNISSEUR} {r.status_code} : {r.text[:300]}")
    return r.json()


def embeddings(textes: list[str], type_texte: str = "passage") -> list[list[float]]:
    """Transforme des textes en vecteurs (par paquets de 32).
    type_texte : "passage" pour les documents rangés en base, "query" pour la question
    (obligatoire chez NVIDIA, ignoré par Mistral)."""
    vecteurs = []
    for i in range(0, len(textes), 32):
        corps = {"model": MODELE_EMBED, "input": textes[i:i + 32]}
        if FOURNISSEUR == "nvidia":
            corps |= {"input_type": type_texte, "encoding_format": "float", "truncate": "END"}
        data = _appel("embeddings", corps)["data"]
        vecteurs += [d["embedding"] for d in sorted(data, key=lambda d: d["index"])]
    return vecteurs


def chat(messages: list[dict]) -> str:
    rep = _appel("chat/completions", {
        "model": MODELE_CHAT,
        "messages": messages,
        "temperature": 0.3,
        "max_tokens": 500,
    })
    return rep["choices"][0]["message"]["content"]
