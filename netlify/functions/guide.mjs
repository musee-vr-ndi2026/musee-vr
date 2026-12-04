/*
 * Netlify Function : le guide du musée (RAG).
 * Adresse : POST /api/guide   corps JSON : { "question": "...", "oeuvre_id": "joconde" (optionnel) }
 * Réponse : { "reponse": "...", "sources": [ { oeuvre_id, source, score } ] }
 *
 * Variables d'environnement (réglées dans Netlify, JAMAIS dans le code) :
 *   NVIDIA_API_KEY  -> la clé nvapi-...
 *   DATABASE_URL    -> l'adresse de la base Neon (postgresql://...neon.tech/...)
 *
 * La base est remplie depuis un PC avec le script Python rag/ingestion.py.
 */
import { neon } from "@neondatabase/serverless";

const NVIDIA = "https://integrate.api.nvidia.com/v1";
const MODELE_EMBED = process.env.MODELE_EMBED || "nvidia/nemotron-3.5-embed-1b";
// Netlify coupe la fonction au bout de 30 s : on prend des modèles rapides (~1-2 s).
// (Mistral Large 4 chez NVIDIA dépassait souvent 60 s.)
const MODELE_CHAT = process.env.MODELE_CHAT || "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning";
const MODELE_SECOURS = "nvidia/nemotron-3.5-bolt-e4b"; // si le premier est lent ou en panne

const NB_MORCEAUX = 4;      // combien de textes on donne à l'IA
const SCORE_MINIMUM = 0.2;  // en dessous : la question n'a rien à voir avec le musée
const HORS_SUJET = "Je suis le guide du musée : je ne peux répondre qu'aux questions " +
  "sur ce qui est présenté ici.";
const CONSIGNE = "Tu es le guide d'un musée virtuel. Réponds en français, de façon claire et " +
  "courte (5 phrases maximum), sans mise en forme Markdown, en t'appuyant UNIQUEMENT sur le " +
  "contexte fourni. Si la réponse n'est pas dans le contexte, dis honnêtement que tu ne sais pas.";

// CORS : seuls les sites du musée ont le droit d'appeler le guide depuis un navigateur
// (avant : "*", n'importe quel site pouvait l'utiliser et consommer notre quota NVIDIA).
const ORIGINES_AUTORISEES = new Set([
  "https://musee-vr.netlify.app",
  "https://musee-vr-ndi2026.github.io",
  "http://localhost:8000", "http://127.0.0.1:8000",
  "http://localhost:8040", "http://127.0.0.1:8040",
]);
const corsPour = (origine) => ORIGINES_AUTORISEES.has(origine)
  ? { "Access-Control-Allow-Origin": origine, "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "600", "Vary": "Origin" }
  : { "Vary": "Origin" };

// Petit utilitaire : renvoyer du JSON (avec les en-têtes CORS de la requête en cours)
const jsonAvec = (cors) => (donnees, statut = 200) =>
  new Response(JSON.stringify(donnees), {
    status: statut,
    headers: { "Content-Type": "application/json; charset=utf-8", "X-Content-Type-Options": "nosniff",
               "Cache-Control": "no-store", ...cors },
  });

// Appel à l'API NVIDIA (même format qu'OpenAI)
async function nvidia(chemin, corps, delaiMs = 10000) {
  const r = await fetch(`${NVIDIA}/${chemin}`, {
    method: "POST",
    signal: AbortSignal.timeout(delaiMs), // on abandonne si NVIDIA met trop longtemps
    headers: {
      "Authorization": `Bearer ${process.env.NVIDIA_API_KEY}`,
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
    body: JSON.stringify(corps),
  });
  if (!r.ok) throw new Error(`NVIDIA ${r.status} : ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

export default async (req) => {
  // 0. Vérifications
  const origine = req.headers.get("origin");
  const CORS = corsPour(origine);
  const json = jsonAvec(CORS);
  // Appel depuis un navigateur sur un site qui n'est pas le nôtre : refusé
  if (origine && !ORIGINES_AUTORISEES.has(origine)) return json({ detail: "Origine non autorisée" }, 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ detail: "Utilise POST avec {question}" }, 405);
  let corps;
  try { corps = await req.json(); } catch { return json({ detail: "JSON invalide" }, 400); }
  const question = String(corps.question || "").trim();
  if (question.length < 2 || question.length > 500) {
    return json({ detail: "La question doit faire entre 2 et 500 caractères" }, 400);
  }
  // oeuvre_id : uniquement un identifiant simple (lettres, chiffres, tirets), sinon ignoré
  const oeuvreId = typeof corps.oeuvre_id === "string" && /^[a-z0-9-]{1,64}$/.test(corps.oeuvre_id)
    ? corps.oeuvre_id : null;

  try {
    // 1. La question devient un vecteur (1024 nombres)
    const emb = await nvidia("embeddings", {
      model: MODELE_EMBED,
      input: [question],
      input_type: "query",
      encoding_format: "float",
      truncate: "END",
      dimensions: 1024,
    });
    const vecteur = JSON.stringify(emb.data[0].embedding); // format "[0.1,0.2,...]" compris par pgvector

    // 2. Recherche des textes les plus proches dans PostgreSQL (Neon + pgvector)
    //    <=> = distance cosinus ; si on est devant une œuvre, son texte passe en premier
    const sql = neon(process.env.DATABASE_URL);
    const lignes = await sql.query(
      `SELECT oeuvre_id, source, contenu, 1 - (embedding <=> $1::vector) AS score
         FROM documents
        ORDER BY COALESCE(oeuvre_id = $2::text, false) DESC, embedding <=> $1::vector
        LIMIT ${NB_MORCEAUX}`,
      [vecteur, oeuvreId]
    );
    const morceaux = lignes.map((l) => ({ ...l, score: Math.round(Number(l.score) * 1000) / 1000 }));

    // Devant une œuvre, une question courte (« Quels sont les risques ? ») a un score faible
    // mais elle parle forcément de cette œuvre : on ne la refuse pas.
    const devantUneOeuvre = oeuvreId && morceaux.some((m) => m.oeuvre_id === oeuvreId);
    if (!devantUneOeuvre &&
        (!morceaux.length || Math.max(...morceaux.map((m) => m.score)) < SCORE_MINIMUM)) {
      return json({ reponse: HORS_SUJET, sources: [] }); // rien de pertinent : on n'appelle pas l'IA
    }

    // 3. L'IA rédige la réponse à partir des textes trouvés
    const contexte = morceaux.map((m) => m.contenu).join("\n---\n");
    // Si le visiteur est devant une œuvre, on le dit à l'IA (1re ligne de sa fiche = son nom)
    const oeuvreVue = devantUneOeuvre
      ? morceaux.find((m) => m.oeuvre_id === oeuvreId).contenu.split("\n")[0]
      : null;
    const precision = oeuvreVue
      ? `Le visiteur est devant : ${oeuvreVue} Sauf s'il demande une comparaison, ` +
        `réponds uniquement à propos de cette œuvre.\n\n`
      : "";
    const demander = (modele, delaiMs) => nvidia("chat/completions", {
      model: modele,
      temperature: 0.3,
      max_tokens: 1200,
      messages: [
        { role: "system", content: CONSIGNE },
        { role: "user", content: `Contexte :\n${contexte}\n\n${precision}Question : ${question}` },
      ],
    }, delaiMs);
    let chat;
    try {
      chat = await demander(MODELE_CHAT, 15000);      // 15 s max…
    } catch (e) {
      console.warn("[guide] modèle principal KO, on passe au secours :", e.message);
      chat = await demander(MODELE_SECOURS, 10000);   // …puis 10 s max : on reste sous 30 s
    }
    const reponse = (chat.choices?.[0]?.message?.content || "").trim();

    return json({
      reponse: reponse || HORS_SUJET,
      sources: morceaux.map(({ oeuvre_id, source, score }) => ({ oeuvre_id, source, score })),
    });
  } catch (e) {
    console.error("[guide]", e);
    return json({ detail: "Le guide n'est pas disponible pour le moment." }, 502);
  }
};

// Netlify : cette fonction répond à l'adresse /api/guide
// Limite anti-abus (par adresse IP) : chaque question consomme du quota NVIDIA
export const config = {
  path: "/api/guide",
  rateLimit: { windowLimit: 12, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
