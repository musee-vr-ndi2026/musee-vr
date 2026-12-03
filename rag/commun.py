"""Outils partagés : config (.env), connexion PostgreSQL, appels à l'API d'IA (Mistral ou NVIDIA)."""
import os
import ssl
import time
from pathlib import Path
from urllib.parse import unquote, urlparse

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
        "embed": "nvidia/nemotron-3.5-embed-1b",        # réglé sur 1024 nombres
        "chat": "mistralai/mistral-large-4-1t-a52b",    # Mistral Large 4 hébergé par NVIDIA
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
    """Ouvre une connexion à PostgreSQL à partir de DATABASE_URL (.env en local,
    réglages secrets sur Render). Base en ligne (Neon…) -> connexion chiffrée SSL."""
    # La base en ligne (Neon) est prioritaire ; DATABASE_URL sert de secours (base locale)
    url = os.getenv("DATABASE_URL_NEON", "").strip()
    if not url or url.startswith("colle-ta"):
        url = os.environ["DATABASE_URL"]
    u = urlparse(url)
    en_local = u.hostname in ("localhost", "127.0.0.1")
    return pg8000.native.Connection(
        user=unquote(u.username or ""),
        password=unquote(u.password or ""),
        host=u.hostname,
        port=u.port or 5432,
        database=u.path.lstrip("/"),
        ssl_context=None if en_local else ssl.create_default_context(),
    )


def vecteur_sql(v: list[float]) -> str:
    """Format texte accepté par pgvector : '[0.1,0.2,...]'."""
    return "[" + ",".join(repr(float(x)) for x in v) + "]"


def _appel(chemin: str, corps: dict, essais: int = 3) -> dict:
    """Appelle l'API ; réessaie en cas de surcharge (429/5xx) ou de délai dépassé."""
    for essai in range(1, essais + 1):
        try:
            r = httpx.post(
                f"{CONF['url']}/{chemin}",
                headers={"Authorization": f"Bearer {cle_api()}", "Accept": "application/json"},
                json=corps,
                timeout=120,
            )
        except httpx.HTTPError as e:
            if essai == essais:
                raise RuntimeError(f"{FOURNISSEUR} injoignable : {type(e).__name__}") from e
            time.sleep(2 * essai)
            continue
        if r.status_code == 200:
            return r.json()
        if r.status_code in (429, 500, 502, 503, 504) and essai < essais:
            time.sleep(2 * essai)
            continue
        raise RuntimeError(f"Erreur {FOURNISSEUR} {r.status_code} : {r.text[:300]}")


def embeddings(textes: list[str], type_texte: str = "passage") -> list[list[float]]:
    """Transforme des textes en vecteurs (par paquets de 32).
    type_texte : "passage" pour les documents rangés en base, "query" pour la question
    (obligatoire chez NVIDIA, ignoré par Mistral)."""
    vecteurs = []
    for i in range(0, len(textes), 32):
        corps = {"model": MODELE_EMBED, "input": textes[i:i + 32]}
        if FOURNISSEUR == "nvidia":
            corps |= {"input_type": type_texte, "encoding_format": "float", "truncate": "END",
                      "dimensions": 1024}
        data = _appel("embeddings", corps)["data"]
        vecteurs += [d["embedding"] for d in sorted(data, key=lambda d: d["index"])]
    return vecteurs


def chat(messages: list[dict]) -> str:
    rep = _appel("chat/completions", {
        "model": MODELE_CHAT,
        "messages": messages,
        "temperature": 0.3,
        "max_tokens": 1200,
    })
    return (rep["choices"][0]["message"].get("content") or "").strip()
