/*
 * Netlify Function : remplir la mémoire du guide (la partie « ingestion » du RAG).
 * Plus besoin de Python ni d'un PC : tout se passe sur Netlify.
 *
 *   GET  /api/remplir  -> APERÇU : montre les textes qui seraient rangés (ne touche à rien)
 *   POST /api/remplir  -> REMPLIT la base Neon (efface l'ancien contenu et le remplace)
 *        en-tête obligatoire : x-mot-de-passe: <la valeur de REMPLIR_MOT_DE_PASSE>
 *
 * Ce qu'elle lit (les fichiers de l'équipe, sur le site lui-même) :
 *   data/periodes.json et data/technologies.json
 * Donc : on modifie ces fichiers -> on met le site à jour -> on relance POST /api/remplir.
 *
 * Variables d'environnement Netlify : NVIDIA_API_KEY, DATABASE_URL, REMPLIR_MOT_DE_PASSE
 */
import { neon } from "@neondatabase/serverless";
import { createHash, timingSafeEqual } from "node:crypto";

// Comparaison du mot de passe en temps constant (ne révèle rien par la durée de la réponse)
const empreinte = (t) => createHash("sha256").update(String(t)).digest();
const memeMotDePasse = (recu, attendu) => timingSafeEqual(empreinte(recu), empreinte(attendu));

const NVIDIA = "https://integrate.api.nvidia.com/v1";
const MODELE_EMBED = process.env.MODELE_EMBED || "nvidia/nemotron-3.5-embed-1b"; // le MÊME que guide.mjs

const json = (donnees, statut = 200) =>
  new Response(JSON.stringify(donnees, null, 2), {
    status: statut,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });

// Lit un fichier JSON du site (ex. /data/technologies.json)
async function lireDonnees(req, chemin) {
  const r = await fetch(new URL(chemin, req.url));
  if (!r.ok) throw new Error(`Impossible de lire ${chemin} (${r.status})`);
  return r.json();
}

// Fabrique les « morceaux » de texte que le guide pourra retrouver.
// Un morceau = un petit texte complet sur UN sujet (une technologie, une salle, le musée).
function fabriquerMorceaux(periodes, technologies) {
  const morceaux = [];
  const salleDe = (n) => periodes.find((p) => p.numero === n);

  // 1. Une fiche par technologie (oeuvre_id = son id : le guide la met en premier
  //    quand le visiteur est devant elle dans la VR)
  for (const t of technologies) {
    const p = salleDe(t.salle);
    const lignes = [
      `${t.nom} (domaine : ${t.domaine}).`,
      `Horizon prévu : ${t.horizon}.`,
      p ? `Présentée dans la salle ${p.numero} du Musée 2046, consacrée aux années ${p.debut} à ${p.fin}` +
          (p.actif && p.titre !== "À définir" ? ` : « ${p.titre} ».` : ".") : "",
      t.accroche,
      t.description,
      t.plus ? `Avantages : ${t.plus}` : "",
      t.moins ? `Limites et risques : ${t.moins}` : "",
    ];
    morceaux.push({
      oeuvre_id: t.id,
      source: "technologies.json",
      contenu: lignes.filter(Boolean).join("\n"),
    });
  }

  // 2. Une fiche par salle (période)
  for (const p of periodes) {
    const techs = technologies.filter((t) => t.salle === p.numero);
    let texte = `Salle ${p.numero} du Musée 2046 : les années ${p.debut} à ${p.fin}.`;
    if (p.actif && p.titre !== "À définir") texte += ` Thème : « ${p.titre} ».`;
    if (techs.length) {
      texte += ` On y découvre : ${techs.map((t) => `${t.nom} (vers ${t.horizon})`).join(", ")}.`;
    } else {
      texte += " Cette salle est encore en préparation.";
    }
    morceaux.push({ oeuvre_id: null, source: "periodes.json", contenu: texte });
  }

  // 3. Une présentation générale du musée
  const actives = periodes.filter((p) => p.actif);
  morceaux.push({
    oeuvre_id: null,
    source: "musee",
    contenu:
      `Le Musée 2046 est un musée virtuel qui présente les technologies qui pourraient ` +
      `changer notre vie entre ${periodes[0]?.debut} et ${periodes.at(-1)?.fin}. ` +
      `Il compte ${periodes.length} salles, une par période de quelques années ` +
      `(${actives.length} ouverte${actives.length > 1 ? "s" : ""} pour l'instant). ` +
      `Il se visite sur le site en 2D ou en visite 3D / VR (ordinateur, téléphone ou casque VR). ` +
      `Il présente ${technologies.length} technologies : ${technologies.map((t) => t.nom).join(", ")}.`,
  });

  return morceaux;
}

// Catalogue des objets (data/objets.json) : { numero, salle (thème), nom, statut, description }
const STATUTS = {
  "existant": "Cela existe déjà aujourd'hui.",
  "prototype ou en développement": "C'est un prototype, encore en développement.",
  "scénario futur": "C'est un scénario imaginé pour le futur : cela n'existe pas encore.",
};
// « Réacteur à fusion compact » -> « reacteur-a-fusion-compact » (identifiant pour oeuvre_id)
const identifiant = (nom) => nom.replace(/œ/g, "oe").replace(/æ/g, "ae").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 64);

function morceauxObjets(objets) {
  const morceaux = objets.map((o) => ({
    oeuvre_id: identifiant(o.nom),
    source: "objets.json",
    contenu: [
      `${o.nom} (salle « ${o.salle} » du Musée 2046, objet n°${o.numero}).`,
      STATUTS[o.statut] || `Statut : ${o.statut}.`,
      o.description,
    ].join("\n"),
  }));
  // Une fiche par salle thématique : la liste de ses objets
  const salles = [...new Set(objets.map((o) => o.salle))];
  for (const s of salles) {
    const liste = objets.filter((o) => o.salle === s).map((o) => o.nom);
    morceaux.push({
      oeuvre_id: null,
      source: "objets.json",
      contenu: `Salle « ${s} » du Musée 2046 : ${liste.length} objets exposés : ${liste.join(", ")}.`,
    });
  }
  // Vue d'ensemble des salles thématiques
  morceaux.push({
    oeuvre_id: null,
    source: "objets.json",
    contenu: `Le Musée 2046 expose ${objets.length} objets répartis en ${salles.length} salles thématiques : ` +
      `${salles.join(", ")}. Chaque objet est soit déjà existant, soit un prototype en développement, ` +
      `soit un scénario imaginé pour le futur.`,
  });
  return morceaux;
}

// Textes -> vecteurs de 1024 nombres (par paquets de 32)
async function vecteurs(textes) {
  const resultat = [];
  for (let i = 0; i < textes.length; i += 32) {
    const r = await fetch(`${NVIDIA}/embeddings`, {
      method: "POST",
      signal: AbortSignal.timeout(15000),
      headers: {
        "Authorization": `Bearer ${process.env.NVIDIA_API_KEY}`,
        "Content-Type": "application/json",
        "Accept": "application/json",
      },
      body: JSON.stringify({
        model: MODELE_EMBED,
        input: textes.slice(i, i + 32),
        input_type: "passage", // "passage" = texte rangé en base ("query" = question du visiteur)
        encoding_format: "float",
        truncate: "END",
        dimensions: 1024,
      }),
    });
    if (!r.ok) throw new Error(`NVIDIA ${r.status} : ${(await r.text()).slice(0, 200)}`);
    const data = (await r.json()).data.sort((a, b) => a.index - b.index);
    resultat.push(...data.map((d) => d.embedding));
  }
  return resultat;
}

export default async (req) => {
  try {
    const [periodes, technologies, objets] = await Promise.all([
      lireDonnees(req, "/data/periodes.json"),
      lireDonnees(req, "/data/technologies.json"),
      lireDonnees(req, "/data/objets.json"),
    ]);
    const morceaux = [...fabriquerMorceaux(periodes, technologies), ...morceauxObjets(objets)];

    // GET = aperçu, sans rien modifier
    if (req.method === "GET") {
      return json({ apercu: true, nombre: morceaux.length, morceaux });
    }
    if (req.method !== "POST") return json({ detail: "Utilise GET (aperçu) ou POST (remplir)" }, 405);

    // POST = on remplit, seulement avec le bon mot de passe
    const attendu = process.env.REMPLIR_MOT_DE_PASSE;
    if (!attendu) return json({ detail: "REMPLIR_MOT_DE_PASSE n'est pas réglé dans Netlify" }, 500);
    if (!memeMotDePasse(req.headers.get("x-mot-de-passe") || "", attendu)) {
      return json({ detail: "Mot de passe incorrect" }, 401);
    }

    const vecs = await vecteurs(morceaux.map((m) => m.contenu));

    // Une seule requête INSERT avec plusieurs lignes : ($1,$2,$3,$4::vector), ($5,...)...
    const valeurs = [];
    const params = [];
    morceaux.forEach((m, i) => {
      const n = i * 4;
      valeurs.push(`($${n + 1}, $${n + 2}, $${n + 3}, $${n + 4}::vector)`);
      params.push(m.oeuvre_id, m.source, m.contenu, JSON.stringify(vecs[i]));
    });

    // Transaction : on vide ET on remplit d'un coup (si ça rate, l'ancien contenu reste)
    const sql = neon(process.env.DATABASE_URL);
    await sql.transaction([
      sql.query("TRUNCATE documents RESTART IDENTITY"),
      sql.query(
        `INSERT INTO documents (oeuvre_id, source, contenu, embedding) VALUES ${valeurs.join(", ")}`,
        params
      ),
    ]);

    return json({ ok: true, ranges: morceaux.length, sujets: morceaux.map((m) => m.oeuvre_id || m.source) });
  } catch (e) {
    console.error("[remplir]", e);
    return json({ detail: "Échec du remplissage (détails dans les journaux Netlify)." }, 502); // pas de détail technique en public
  }
};

// Limite anti-abus : empêche de tester des mots de passe en rafale
export const config = {
  path: "/api/remplir",
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
