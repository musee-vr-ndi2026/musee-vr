-- Schéma du RAG : une table de "morceaux" de texte avec leur vecteur.
-- mistral-embed produit des vecteurs de 1024 nombres.

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS documents (
    id         SERIAL PRIMARY KEY,
    oeuvre_id  TEXT,                 -- lien vers l'id dans data/oeuvres.json (peut être NULL)
    source     TEXT NOT NULL,        -- d'où vient le texte (ex : "oeuvres.json", "textes/impressionnisme.md")
    contenu    TEXT NOT NULL,        -- le morceau de texte lui-même
    embedding  vector(1024) NOT NULL -- son vecteur
);

-- Index pour chercher vite les vecteurs les plus proches (distance cosinus)
CREATE INDEX IF NOT EXISTS documents_embedding_idx
    ON documents USING hnsw (embedding vector_cosine_ops);
