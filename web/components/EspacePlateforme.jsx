"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  GraduationCap, Lock, Mail, LogOut, Loader2, AlertTriangle, Check,
  Plus, Upload, FileText, Trash2, Building2, Power, Copy, BookMarked,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Configuration API                                                  */
/* ------------------------------------------------------------------ */

const API_BASE_URL = "http://178.104.56.200:8000";

class ErreurApi extends Error {
  constructor(message, status) {
    super(message);
    this.status = status;
  }
}

async function apiFetch(path, { method = "GET", token, body, params } = {}) {
  let url = `${API_BASE_URL}${path}`;
  if (params) {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null)
    ).toString();
    if (qs) url += `?${qs}`;
  }
  const estFormData = typeof FormData !== "undefined" && body instanceof FormData;
  let reponse;
  try {
    reponse = await fetch(url, {
      method,
      headers: {
        ...(body && !estFormData ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? (estFormData ? body : JSON.stringify(body)) : undefined,
    });
  } catch {
    throw new ErreurApi(`Impossible de joindre l'API (${API_BASE_URL}). Vérifiez qu'elle tourne et que CORS est activé.`);
  }
  if (reponse.status === 204) return null;
  let donnees = null;
  try { donnees = await reponse.json(); } catch { /* corps vide */ }
  if (!reponse.ok) {
    const message = donnees?.detail || `Erreur ${reponse.status}`;
    throw new ErreurApi(typeof message === "string" ? message : JSON.stringify(message), reponse.status);
  }
  return donnees;
}

/* ------------------------------------------------------------------ */
/*  Styles + palette (identiques au reste de la plateforme)            */
/* ------------------------------------------------------------------ */

const STYLES = `
  @import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,500;9..144,600;9..144,700&family=IBM+Plex+Sans:wght@400;500;600;700&family=Space+Mono:wght@400;700&display=swap');
  .eduai-root { font-family: 'IBM Plex Sans', sans-serif; }
  .eduai-display { font-family: 'Fraunces', serif; font-optical-sizing: auto; }
  .eduai-mono { font-family: 'Space Mono', monospace; letter-spacing: 0.02em; }
  .eduai-fade-in { animation: eduai-fade 320ms ease-out forwards; }
  @keyframes eduai-fade { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
  .eduai-spin { animation: eduai-spin 1.1s linear infinite; }
  @keyframes eduai-spin { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .eduai-fade-in { animation: none !important; } .eduai-spin { animation-duration: 2.4s; } }
  .eduai-focus:focus-visible { outline: 2px solid #B08D57; outline-offset: 2px; border-radius: 6px; }
`;

const C = {
  fond: "#FAF8F3",
  surface: "#FFFFFF",
  surfaceOmbre: "0 12px 32px -16px rgba(34,48,74,0.16), 0 2px 8px -4px rgba(34,48,74,0.08)",
  ligne: "#E7E2D6",
  encre: "#22304A",
  encreDoux: "#5B6472",
  encreAttenue: "#8891A0",
  accent: "#B08D57",
  accentClair: "#C7A574",
  accentFonce: "#8F7140",
  rouge: "#A23E38",
  vert: "#3F7A5C",
  vertFond: "#E7F1EA",
  ambre: "#B0813A",
  ambreFond: "#F5EBD8",
  rougeFond: "#F3E1DF",
  bleuFond: "#E4EAF2",
};

function Chargement({ label = "Chargement..." }) {
  return (
    <div className="flex items-center gap-2 py-10 justify-center" style={{ color: C.encreDoux }}>
      <Loader2 size={16} className="eduai-spin" /><span className="text-sm">{label}</span>
    </div>
  );
}
function BandeauErreur({ message }) {
  if (!message) return null;
  return (
    <div className="rounded-lg px-4 py-3 mb-4 flex items-start gap-2 text-sm" style={{ backgroundColor: C.rougeFond, color: C.rouge }}>
      <AlertTriangle size={15} className="mt-0.5 flex-shrink-0" /><span>{message}</span>
    </div>
  );
}
function BandeauSucces({ message }) {
  if (!message) return null;
  return (
    <div className="rounded-lg px-4 py-3 mb-4 flex items-start gap-2 text-sm" style={{ backgroundColor: C.vertFond, color: C.vert }}>
      <Check size={15} className="mt-0.5 flex-shrink-0" /><span>{message}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Connexion                                                           */
/* ------------------------------------------------------------------ */

function EcranConnexion({ onConnexion, connexionEnCours, erreurConnexion }) {
  const [email, setEmail] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  return (
    <div className="min-h-screen flex items-center justify-center px-6 eduai-root" style={{ backgroundColor: C.fond }}>
      <div className="w-full max-w-sm eduai-fade-in">
        <div className="flex items-center gap-2 mb-10 justify-center">
          <GraduationCap size={26} color={C.encre} strokeWidth={1.75} />
          <span className="eduai-display text-2xl" style={{ color: C.encre }}>Oskar<span style={{ color: C.accent }}>AI</span></span>
        </div>
        <div className="rounded-2xl p-8 border" style={{ backgroundColor: C.surface, boxShadow: C.surfaceOmbre, borderColor: C.ligne }}>
          <h1 className="eduai-display text-xl mb-1" style={{ color: C.encre }}>Admin Plateforme</h1>
          <p className="text-sm mb-7" style={{ color: C.encreDoux }}>Supervision de tous les établissements de la plateforme.</p>
          <BandeauErreur message={erreurConnexion} />
          <form onSubmit={(e) => { e.preventDefault(); onConnexion(email, motDePasse); }} className="space-y-4">
            <label className="block">
              <span className="text-xs font-medium mb-1.5 flex items-center gap-1.5" style={{ color: C.encreDoux }}><Mail size={13} /> Adresse email</span>
              <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="plateforme@eduai.africa"
                className="eduai-focus w-full rounded-lg px-3.5 py-2.5 text-sm outline-none border" style={{ borderColor: C.ligne, backgroundColor: C.fond, color: C.encre }} />
            </label>
            <label className="block">
              <span className="text-xs font-medium mb-1.5 flex items-center gap-1.5" style={{ color: C.encreDoux }}><Lock size={13} /> Mot de passe</span>
              <input type="password" required value={motDePasse} onChange={(e) => setMotDePasse(e.target.value)} placeholder="••••••••"
                className="eduai-focus w-full rounded-lg px-3.5 py-2.5 text-sm outline-none border" style={{ borderColor: C.ligne, backgroundColor: C.fond, color: C.encre }} />
            </label>
            <button type="submit" disabled={connexionEnCours}
              className="eduai-focus w-full flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold mt-2 transition-colors disabled:opacity-60"
              style={{ backgroundColor: C.encre, color: C.surface }}>
              {connexionEnCours && <Loader2 size={14} className="eduai-spin" />} Se connecter
            </button>
          </form>
        </div>
        <p className="text-center text-xs mt-6" style={{ color: C.encreAttenue }}>API : <span className="eduai-mono">{API_BASE_URL}</span></p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Navigation                                                          */
/* ------------------------------------------------------------------ */

function BarreNav({ vue, setVue, onDeconnexion }) {
  const items = [
    { id: "etablissements", label: "Établissements" },
    { id: "documents", label: "Documents" },
    { id: "bibliotheque", label: "Bibliothèque commune" },
    { id: "pays", label: "Pays" },
    { id: "modules", label: "Modules" },
    { id: "enseignants", label: "Enseignants" },
    { id: "monitoring", label: "Monitoring" },
  ];
  return (
    <div className="sticky top-0 z-10 px-4 sm:px-8 py-3.5 flex items-center justify-between border-b flex-wrap gap-y-2"
      style={{ backgroundColor: "rgba(250,248,243,0.92)", backdropFilter: "blur(6px)", borderColor: C.ligne }}>
      <div className="flex items-center gap-2">
        <GraduationCap size={20} color={C.encre} strokeWidth={1.75} />
        <span className="eduai-display text-base hidden sm:inline" style={{ color: C.encre }}>OskarAI</span>
        <span className="text-[10px] font-semibold uppercase tracking-wide rounded-full px-2 py-0.5 ml-1" style={{ backgroundColor: C.bleuFond, color: C.encre }}>Plateforme</span>
      </div>
      <nav className="flex items-center gap-4 overflow-x-auto">
        {items.map((it) => (
          <button key={it.id} onClick={() => setVue(it.id)}
            className="eduai-focus relative pb-1 text-xs font-medium transition-colors whitespace-nowrap"
            style={{ color: vue === it.id ? C.encre : C.encreAttenue }}>
            {it.label}
            {vue === it.id && <span className="absolute left-0 right-0 -bottom-[15px] h-[2px]" style={{ backgroundColor: C.accent }} />}
          </button>
        ))}
      </nav>
      <button onClick={onDeconnexion} className="eduai-focus flex items-center gap-1.5 text-xs font-medium" style={{ color: C.encreDoux }}>
        <LogOut size={14} /><span className="hidden sm:inline">Déconnexion</span>
      </button>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Écran : Établissements                                              */
/* ------------------------------------------------------------------ */

function FormulaireCreationEtablissement({ token, onCree }) {
  const [ouvert, setOuvert] = useState(false);
  const [nom, setNom] = useState("");
  const [pays, setPays] = useState("Cameroun");
  const [ville, setVille] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminNom, setAdminNom] = useState("");
  const [adminPrenom, setAdminPrenom] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(null);

  async function soumettre(e) {
    e.preventDefault();
    setEnvoi(true); setErreur(null);
    try {
      const resultat = await apiFetch("/plateforme/etablissements", {
        method: "POST", token,
        body: { nom, pays, ville: ville || null, admin_email: adminEmail, admin_nom: adminNom, admin_prenom: adminPrenom },
      });
      setNom(""); setVille(""); setAdminEmail(""); setAdminNom(""); setAdminPrenom(""); setOuvert(false);
      onCree(resultat);
    } catch (e) { setErreur(e.message); }
    finally { setEnvoi(false); }
  }

  if (!ouvert) {
    return (
      <button onClick={() => setOuvert(true)} className="eduai-focus flex items-center gap-1.5 text-xs font-medium" style={{ color: C.accentFonce }}>
        <Plus size={13} /> Créer un établissement
      </button>
    );
  }

  return (
    <form onSubmit={soumettre} className="rounded-lg p-4 border space-y-2.5" style={{ borderColor: C.ligne, backgroundColor: C.fond }}>
      <BandeauErreur message={erreur} />
      <p className="text-xs font-semibold" style={{ color: C.encre }}>Informations de l'établissement</p>
      <div className="grid grid-cols-2 gap-2">
        <input required value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Nom de l'établissement"
          className="eduai-focus rounded-lg px-3 py-2 text-sm outline-none border" style={{ borderColor: C.ligne, backgroundColor: C.surface, color: C.encre }} />
        <input required value={pays} onChange={(e) => setPays(e.target.value)} placeholder="Pays"
          className="eduai-focus rounded-lg px-3 py-2 text-sm outline-none border" style={{ borderColor: C.ligne, backgroundColor: C.surface, color: C.encre }} />
      </div>
      <input value={ville} onChange={(e) => setVille(e.target.value)} placeholder="Ville (optionnel)"
        className="eduai-focus w-full rounded-lg px-3 py-2 text-sm outline-none border" style={{ borderColor: C.ligne, backgroundColor: C.surface, color: C.encre }} />

      <p className="text-xs font-semibold pt-2" style={{ color: C.encre }}>Premier compte administratif</p>
      <input required type="email" value={adminEmail} onChange={(e) => setAdminEmail(e.target.value)} placeholder="Email du responsable"
        className="eduai-focus w-full rounded-lg px-3 py-2 text-sm outline-none border" style={{ borderColor: C.ligne, backgroundColor: C.surface, color: C.encre }} />
      <div className="grid grid-cols-2 gap-2">
        <input required value={adminNom} onChange={(e) => setAdminNom(e.target.value)} placeholder="Nom"
          className="eduai-focus rounded-lg px-3 py-2 text-sm outline-none border" style={{ borderColor: C.ligne, backgroundColor: C.surface, color: C.encre }} />
        <input required value={adminPrenom} onChange={(e) => setAdminPrenom(e.target.value)} placeholder="Prénom"
          className="eduai-focus rounded-lg px-3 py-2 text-sm outline-none border" style={{ borderColor: C.ligne, backgroundColor: C.surface, color: C.encre }} />
      </div>

      <div className="flex gap-2 pt-1">
        <button type="submit" disabled={envoi} className="eduai-focus rounded-lg px-3.5 py-2 text-xs font-semibold disabled:opacity-60" style={{ backgroundColor: C.encre, color: C.surface }}>
          {envoi ? <Loader2 size={12} className="eduai-spin" /> : "Créer"}
        </button>
        <button type="button" onClick={() => setOuvert(false)} className="eduai-focus text-xs font-medium" style={{ color: C.encreDoux }}>Annuler</button>
      </div>
    </form>
  );
}

function BandeauCompteCree({ compte, onFerme }) {
  const [copie, setCopie] = useState(false);
  if (!compte) return null;
  function copier() {
    navigator.clipboard?.writeText(`${compte.email} / ${compte.mot_de_passe_provisoire}`);
    setCopie(true); setTimeout(() => setCopie(false), 1500);
  }
  return (
    <div className="rounded-lg px-4 py-3 mb-4 text-sm" style={{ backgroundColor: C.vertFond, color: C.vert }}>
      <p className="font-semibold mb-1">Établissement créé — identifiants du premier compte (à transmettre une seule fois) :</p>
      <div className="flex items-center gap-2 flex-wrap">
        <span className="eduai-mono text-xs">{compte.email} / {compte.mot_de_passe_provisoire}</span>
        <button onClick={copier} className="eduai-focus flex items-center gap-1 text-xs font-medium underline">
          <Copy size={11} /> {copie ? "Copié !" : "Copier"}
        </button>
        <button onClick={onFerme} className="eduai-focus text-xs underline ml-auto">Fermer</button>
      </div>
    </div>
  );
}

function EcranEtablissements({ token }) {
  const [etablissements, setEtablissements] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [compteCree, setCompteCree] = useState(null);

  const charger = useCallback(() => {
    setChargement(true); setErreur(null);
    apiFetch("/plateforme/etablissements", { token })
      .then(setEtablissements).catch((e) => setErreur(e.message)).finally(() => setChargement(false));
  }, [token]);

  useEffect(() => { charger(); }, [charger]);

  async function basculerActif(etab) {
    try {
      await apiFetch(`/plateforme/etablissements/${etab.id}/${etab.actif ? "desactiver" : "reactiver"}`, { method: "PATCH", token });
      charger();
    } catch (e) { setErreur(e.message); }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-8 py-10 eduai-fade-in">
      <h1 className="eduai-display text-3xl mb-2" style={{ color: C.encre }}>Établissements</h1>
      <p className="text-sm mb-8" style={{ color: C.encreDoux }}>Toutes les écoles clientes de la plateforme.</p>

      <BandeauErreur message={erreur} />
      <BandeauCompteCree compte={compteCree} onFerme={() => setCompteCree(null)} />

      <div className="rounded-2xl p-6 border" style={{ backgroundColor: C.surface, boxShadow: C.surfaceOmbre, borderColor: C.ligne }}>
        <FormulaireCreationEtablissement token={token} onCree={(r) => { setCompteCree(r.compte_admin); charger(); }} />

        {chargement ? <Chargement /> : (
          <div className="space-y-2 mt-5">
            {etablissements.map((e) => (
              <div key={e.id} className="flex items-center justify-between rounded-lg border px-3 py-2.5" style={{ borderColor: C.ligne }}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <Building2 size={15} color={C.encreAttenue} className="flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate" style={{ color: C.encre }}>{e.nom}</p>
                    <p className="text-xs" style={{ color: C.encreAttenue }}>
                      {[e.ville, e.pays].filter(Boolean).join(", ")} · {e.nombre_utilisateurs} utilisateur{e.nombre_utilisateurs > 1 ? "s" : ""} · {e.nombre_eleves} élève{e.nombre_eleves > 1 ? "s" : ""} · {e.niveau_abonnement}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <span className="rounded-full px-2 py-0.5 text-[11px] font-medium" style={e.actif ? { backgroundColor: C.vertFond, color: C.vert } : { backgroundColor: C.rougeFond, color: C.rouge }}>
                    {e.actif ? "Actif" : "Désactivé"}
                  </span>
                  <button onClick={() => basculerActif(e)} className="eduai-focus flex items-center gap-1 text-xs font-medium" style={{ color: C.encreDoux }}>
                    <Power size={12} /> {e.actif ? "Désactiver" : "Réactiver"}
                  </button>
                </div>
              </div>
            ))}
            {etablissements.length === 0 && <p className="text-sm text-center py-6" style={{ color: C.encreAttenue }}>Aucun établissement pour l'instant.</p>}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Écran : Documents (programmes officiels)                           */
/* ------------------------------------------------------------------ */

function BadgeStatutDocument({ statut }) {
  const map = {
    en_traitement: { label: "Indexation en cours...", bg: C.bleuFond, fg: C.encre },
    indexe: { label: "Indexé", bg: C.vertFond, fg: C.vert },
    erreur: { label: "Erreur d'indexation", bg: C.rougeFond, fg: C.rouge },
  };
  const s = map[statut] || map.en_traitement;
  return <span className="rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ backgroundColor: s.bg, color: s.fg }}>{s.label}</span>;
}

const PAYS_DISPONIBLES = [
  "Bénin", "Burkina Faso", "Burundi", "Cameroun", "Comores", "Côte d'Ivoire",
  "Djibouti", "Gabon", "Guinée", "Guinée équatoriale", "Madagascar", "Mali", "Niger",
  "République centrafricaine", "République démocratique du Congo", "République du Congo",
  "Rwanda", "Sénégal", "Seychelles", "Tchad", "Togo",
];

function FormulaireDepotProgramme({ token, onDepose }) {
  const [ouvert, setOuvert] = useState(false);
  const [titre, setTitre] = useState("");
  const [pays, setPays] = useState("Côte d'Ivoire");
  const [classes, setClasses] = useState([]);
  const [matieres, setMatieres] = useState([]);
  const [classeId, setClasseId] = useState("");
  const [matiereId, setMatiereId] = useState("");
  const [fichier, setFichier] = useState(null);
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(null);

  // Classes du référentiel du pays choisi (migration 017) ; les matières sont communes.
  useEffect(() => {
    if (!ouvert) return;
    apiFetch("/plateforme/referentiel", { token, params: { pays } })
      .then((ref) => {
        setClasses(ref.classes);
        setMatieres(ref.matieres);
        setClasseId("");
      })
      .catch((e) => setErreur(e.message));
  }, [ouvert, pays, token]);

  async function soumettre(e) {
    e.preventDefault();
    if (!fichier) { setErreur("Choisissez un fichier PDF."); return; }
    if (!classeId || !matiereId) { setErreur("Choisissez la classe et la matière."); return; }
    setEnvoi(true); setErreur(null);
    try {
      const formData = new FormData();
      formData.append("fichier", fichier);
      await apiFetch("/plateforme/documents", {
        method: "POST", token,
        params: { titre, pays, matiere_id: matiereId, classe_ref_id: classeId },
        body: formData,
      });
      setTitre(""); setFichier(null); setMatiereId(""); setClasseId(""); setOuvert(false);
      onDepose();
    } catch (e) { setErreur(e.message); }
    finally { setEnvoi(false); }
  }

  if (!ouvert) {
    return (
      <button onClick={() => setOuvert(true)} className="eduai-focus flex items-center gap-1.5 text-xs font-medium" style={{ color: C.accentFonce }}>
        <Plus size={13} /> Déposer un programme officiel
      </button>
    );
  }

  const styleChamp = { borderColor: C.ligne, backgroundColor: C.surface, color: C.encre };
  return (
    <form onSubmit={soumettre} className="rounded-lg p-4 border space-y-2.5" style={{ borderColor: C.ligne, backgroundColor: C.fond }}>
      <BandeauErreur message={erreur} />
      <input required value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="Titre (ex : Programme Maths 6ème — MINESEC)"
        className="eduai-focus w-full rounded-lg px-3 py-2 text-sm outline-none border" style={styleChamp} />
      <select value={pays} onChange={(e) => setPays(e.target.value)} required
        className="eduai-focus w-full rounded-lg px-3 py-2 text-sm outline-none border" style={styleChamp}>
        {PAYS_DISPONIBLES.map((p) => <option key={p} value={p}>{p}</option>)}
      </select>
      <select value={classeId} onChange={(e) => setClasseId(e.target.value)} required
        className="eduai-focus w-full rounded-lg px-3 py-2 text-sm outline-none border" style={styleChamp}>
        <option value="">{classes.length ? "Classe…" : "Aucune classe configurée pour ce pays"}</option>
        {classes.map((c) => <option key={c.id} value={c.id}>{c.nom}</option>)}
      </select>
      <select value={matiereId} onChange={(e) => setMatiereId(e.target.value)} required
        className="eduai-focus w-full rounded-lg px-3 py-2 text-sm outline-none border" style={styleChamp}>
        <option value="">Matière…</option>
        {matieres.map((m) => <option key={m.id} value={m.id}>{m.nom}</option>)}
      </select>
      <label className="eduai-focus flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium border cursor-pointer w-fit" style={{ borderColor: C.ligne, color: C.encre, backgroundColor: C.surface }}>
        <Upload size={12} />{fichier ? fichier.name : "Choisir un PDF"}
        <input type="file" accept="application/pdf" className="hidden" onChange={(e) => setFichier(e.target.files[0] || null)} />
      </label>
      <div className="flex gap-2 pt-1">
        <button type="submit" disabled={envoi} className="eduai-focus rounded-lg px-3.5 py-2 text-xs font-semibold disabled:opacity-60" style={{ backgroundColor: C.encre, color: C.surface }}>
          {envoi ? <Loader2 size={12} className="eduai-spin" /> : "Déposer"}
        </button>
        <button type="button" onClick={() => setOuvert(false)} className="eduai-focus text-xs font-medium" style={{ color: C.encreDoux }}>Annuler</button>
      </div>
    </form>
  );
}

function FormulaireImportMasse({ token, onImporte }) {
  const [ouvert, setOuvert] = useState(false);
  const [texte, setTexte] = useState("");
  const [envoi, setEnvoi] = useState(false);
  const [erreur, setErreur] = useState(null);
  const [rapport, setRapport] = useState(null);

  function parserLignes() {
    return texte.split("\n").map((l) => l.trim()).filter(Boolean).map((ligne) => {
      const [titre, url, matiere, pays, classe] = ligne.split(";").map((c) => c.trim());
      return { titre, url, matiere, pays, classe: classe || null };
    });
  }

  async function soumettre(e) {
    e.preventDefault();
    setEnvoi(true); setErreur(null); setRapport(null);
    try {
      const documents = parserLignes();
      if (documents.some((d) => !d.titre || !d.url || !d.matiere || !d.pays)) {
        setErreur("Chaque ligne doit avoir au moins 4 champs séparés par des point-virgules : titre;url;matière;pays (puis classe, facultatif)");
        return;
      }
      const resultat = await apiFetch("/plateforme/documents/import", { method: "POST", token, body: { documents } });
      setRapport(resultat);
      if (resultat.nombre_crees > 0) onImporte();
    } catch (e) { setErreur(e.message); }
    finally { setEnvoi(false); }
  }

  if (!ouvert) {
    return (
      <button onClick={() => setOuvert(true)} className="eduai-focus flex items-center gap-1.5 text-xs font-medium ml-4" style={{ color: C.accentFonce }}>
        <Upload size={13} /> Importer en masse (par URL)
      </button>
    );
  }

  return (
    <form onSubmit={soumettre} className="rounded-lg p-4 border space-y-2.5" style={{ borderColor: C.ligne, backgroundColor: C.fond }}>
      <BandeauErreur message={erreur} />
      <p className="text-xs" style={{ color: C.encreDoux }}>
        Une ligne par document, format : <span className="eduai-mono">titre;url;matière;pays;classe</span>
        {" "}(classe facultative : 6e, 5e, 4e, 3e, 2nde, 1ere ou tle)
      </p>
      <textarea required value={texte} onChange={(e) => setTexte(e.target.value)} rows={6}
        placeholder={"Programme Maths 6ème CI;https://exemple.gouv.ci/maths6e.pdf;Mathématiques;Côte d'Ivoire;6e\nProgramme SVT 5ème CI;https://exemple.gouv.ci/svt5e.pdf;SVT;Côte d'Ivoire;5e"}
        className="eduai-focus eduai-mono w-full rounded-lg px-3 py-2 text-xs outline-none border" style={{ borderColor: C.ligne, backgroundColor: C.surface, color: C.encre }} />
      <div className="flex gap-2 pt-1">
        <button type="submit" disabled={envoi} className="eduai-focus rounded-lg px-3.5 py-2 text-xs font-semibold disabled:opacity-60" style={{ backgroundColor: C.encre, color: C.surface }}>
          {envoi ? <Loader2 size={12} className="eduai-spin" /> : "Importer"}
        </button>
        <button type="button" onClick={() => { setOuvert(false); setRapport(null); }} className="eduai-focus text-xs font-medium" style={{ color: C.encreDoux }}>Fermer</button>
      </div>
      {envoi && (
        <p className="text-xs" style={{ color: C.encreAttenue }}>
          Téléchargement et indexation en cours, peut prendre plusieurs minutes selon le nombre de documents...
        </p>
      )}
      {rapport && (
        <div className="rounded-lg p-3 mt-2" style={{ backgroundColor: C.surface, border: `1px solid ${C.ligne}` }}>
          <p className="text-xs font-semibold mb-2" style={{ color: C.encre }}>
            {rapport.nombre_crees} réussi{rapport.nombre_crees > 1 ? "s" : ""} / {rapport.total} — {rapport.nombre_erreurs} erreur{rapport.nombre_erreurs > 1 ? "s" : ""}
          </p>
          <div className="space-y-1">
            {rapport.resultats.map((r, i) => (
              <p key={i} className="text-[11px]" style={{ color: r.statut === "cree" ? C.vert : C.rouge }}>
                {r.statut === "cree" ? "✓" : "✗"} {r.titre}{r.erreur ? ` — ${r.erreur}` : ""}
              </p>
            ))}
          </div>
        </div>
      )}
    </form>
  );
}

function EcranDocuments({ token }) {
  const [documents, setDocuments] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);

  const charger = useCallback(() => {
    setChargement(true); setErreur(null);
    apiFetch("/plateforme/documents", { token }).then(setDocuments).catch((e) => setErreur(e.message)).finally(() => setChargement(false));
  }, [token]);

  useEffect(() => { charger(); }, [charger]);

  const [rapportClassement, setRapportClassement] = useState(null);

  async function classerAutomatiquement() {
    setErreur(null);
    try {
      const rapport = await apiFetch("/plateforme/documents/classer-automatiquement", { method: "POST", token });
      setRapportClassement(rapport);
      charger();
    } catch (e) { setErreur(e.message); }
  }

  async function supprimer(id) {
    try {
      await apiFetch(`/plateforme/documents/${id}`, { method: "DELETE", token });
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    } catch (e) { setErreur(e.message); }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-10 eduai-fade-in">
      <h1 className="eduai-display text-3xl mb-2" style={{ color: C.encre }}>Documents</h1>
      <p className="text-sm mb-8" style={{ color: C.encreDoux }}>
        Programmes officiels utilisés par l'IA pour ancrer ses générations, visibles par toute la plateforme.
        Seul l'Admin Plateforme peut en déposer — les établissements peuvent seulement consulter la liste.
      </p>

      <BandeauErreur message={erreur} />

      <div className="rounded-2xl p-6 border" style={{ backgroundColor: C.surface, boxShadow: C.surfaceOmbre, borderColor: C.ligne }}>
        <h2 className="eduai-display text-lg mb-4" style={{ color: C.encre }}>Programmes officiels</h2>
        <div className="flex items-center flex-wrap gap-y-2">
          <FormulaireDepotProgramme token={token} onDepose={charger} />
          <FormulaireImportMasse token={token} onImporte={charger} />
          <button onClick={classerAutomatiquement} className="eduai-focus flex items-center gap-1.5 text-xs font-medium ml-4" style={{ color: C.accentFonce }}>
            Classer les documents sans classe (d'après leur titre)
          </button>
        </div>
        {rapportClassement && (
          <div className="rounded-lg p-3 mt-3 text-xs" style={{ backgroundColor: C.fond, border: `1px solid ${C.ligne}`, color: C.encre }}>
            <p className="font-semibold">{rapportClassement.nombre_classes} document{rapportClassement.nombre_classes > 1 ? "s" : ""} classé{rapportClassement.nombre_classes > 1 ? "s" : ""}.</p>
            {rapportClassement.sans_correspondance.length > 0 && (
              <>
                <p className="mt-1" style={{ color: C.encreDoux }}>Classe non reconnue dans le titre (à renseigner à la main) :</p>
                {rapportClassement.sans_correspondance.map((t, i) => <p key={i} style={{ color: C.rouge }}>• {t}</p>)}
              </>
            )}
          </div>
        )}

        {chargement ? <Chargement /> : (
          <div className="space-y-2 mt-5">
            {documents.map((d) => (
              <div key={d.id} className="flex items-center justify-between rounded-lg border px-3 py-2.5" style={{ borderColor: C.ligne }}>
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileText size={15} color={C.encreAttenue} className="flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate" style={{ color: C.encre }}>{d.titre}</p>
                    <p className="text-xs" style={{ color: C.encreAttenue }}>
                      {d.pays ? `${d.pays} · ` : ""}{[d.classe, d.matiere].filter(Boolean).join(" · ") || "Classe/matière non précisées"}
                      {!d.classe && d.matiere ? " · classe à renseigner" : ""}{d.classe && !d.matiere ? " · matière à renseigner" : ""}
                      {d.nombre_pages ? ` · ${d.nombre_pages} page${d.nombre_pages > 1 ? "s" : ""}` : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-3 flex-shrink-0">
                  <BadgeStatutDocument statut={d.statut} />
                  <button onClick={() => supprimer(d.id)} className="eduai-focus" aria-label="Supprimer" style={{ color: C.encreAttenue }}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
            {documents.length === 0 && <p className="text-sm text-center py-6" style={{ color: C.encreAttenue }}>Aucun programme officiel déposé pour l'instant.</p>}
          </div>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Écran : Bibliothèque commune d'exercices                           */
/* ------------------------------------------------------------------ */

function badgeColorForDifficulte(d) {
  if (d === "facile") return { bg: C.vertFond, fg: C.vert };
  if (d === "moyen") return { bg: C.ambreFond, fg: C.ambre };
  return { bg: C.rougeFond, fg: C.rouge };
}

function EcranBibliotheque({ token }) {
  const [exercices, setExercices] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);

  const charger = useCallback(() => {
    setChargement(true); setErreur(null);
    apiFetch("/plateforme/exercices", { token }).then(setExercices).catch((e) => setErreur(e.message)).finally(() => setChargement(false));
  }, [token]);

  useEffect(() => { charger(); }, [charger]);

  async function retirer(id) {
    try {
      await apiFetch(`/plateforme/exercices/${id}`, { method: "DELETE", token });
      setExercices((prev) => prev.filter((e) => e.id !== id));
    } catch (e) { setErreur(e.message); }
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-10 eduai-fade-in">
      <h1 className="eduai-display text-3xl mb-2" style={{ color: C.encre }}>Bibliothèque commune</h1>
      <p className="text-sm mb-8" style={{ color: C.encreDoux }}>
        Exercices partagés entre tous les établissements de la plateforme (banque commune, pas rattachée à une école en particulier).
      </p>

      <BandeauErreur message={erreur} />

      <div className="rounded-2xl p-6 border" style={{ backgroundColor: C.surface, boxShadow: C.surfaceOmbre, borderColor: C.ligne }}>
        {chargement ? <Chargement /> : (
          <div className="space-y-2">
            {exercices.map((e) => {
              const badge = badgeColorForDifficulte(e.difficulte);
              return (
                <div key={e.id} className="flex items-center justify-between rounded-lg border px-3 py-2.5" style={{ borderColor: C.ligne }}>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BookMarked size={15} color={C.encreAttenue} className="flex-shrink-0" />
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate" style={{ color: C.encre }}>{e.theme}</p>
                      <p className="text-xs" style={{ color: C.encreAttenue }}>{e.matiere} · {e.niveau} · {e.statut}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span className="rounded-full px-2 py-0.5 text-[11px] font-medium" style={{ backgroundColor: badge.bg, color: badge.fg }}>{e.difficulte}</span>
                    <button onClick={() => retirer(e.id)} className="eduai-focus" aria-label="Retirer" style={{ color: C.encreAttenue }}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
            {exercices.length === 0 && <p className="text-sm text-center py-6" style={{ color: C.encreAttenue }}>Aucun exercice dans la bibliothèque commune pour l'instant.</p>}
          </div>
        )}
      </div>
    </div>
  );
}

function EcranPays({ token }) {
  const [pays, setPays] = useState([]);
  const [listeAttente, setListeAttente] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [enCours, setEnCours] = useState(null);

  const charger = useCallback(() => {
    setChargement(true); setErreur(null);
    Promise.all([
      apiFetch("/plateforme/pays", { token }),
      apiFetch("/plateforme/liste-attente", { token }),
    ]).then(([p, l]) => { setPays(p); setListeAttente(l); })
      .catch((e) => setErreur(e.message)).finally(() => setChargement(false));
  }, [token]);

  useEffect(() => { charger(); }, [charger]);

  async function basculer(nomPays, actifActuel) {
    setEnCours(nomPays);
    try {
      await apiFetch(`/plateforme/pays/${encodeURIComponent(nomPays)}`, { method: "PATCH", token, body: { actif: !actifActuel } });
      setPays((prev) => prev.map((p) => p.pays === nomPays ? { ...p, actif: !actifActuel } : p));
    } catch (e) { setErreur(e.message); }
    finally { setEnCours(null); }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-8 py-10 eduai-fade-in">
      <h1 className="eduai-display text-3xl mb-2" style={{ color: C.encre }}>Pays</h1>
      <p className="text-sm mb-8" style={{ color: C.encreDoux }}>
        Un pays reste bloqué à l'inscription tant qu'il n'est pas activé ici — même s'il contient déjà quelques
        documents. Tant qu'un pays est inactif, toute tentative d'inscription y est ajoutée à la liste d'attente
        ci-dessous, sans créer de compte.
      </p>

      <BandeauErreur message={erreur} />

      {chargement ? <Chargement /> : (
        <>
          <div className="rounded-2xl border divide-y mb-10" style={{ backgroundColor: C.surface, boxShadow: C.surfaceOmbre, borderColor: C.ligne }}>
            {pays.map((p) => (
              <div key={p.pays} className="flex items-center justify-between px-5 py-3.5" style={{ borderColor: C.ligne }}>
                <span className="text-sm font-medium" style={{ color: C.encre }}>{p.pays}</span>
                <button onClick={() => basculer(p.pays, p.actif)} disabled={enCours === p.pays}
                  className="eduai-focus rounded-full px-3 py-1 text-xs font-semibold disabled:opacity-60"
                  style={p.actif ? { backgroundColor: C.vertFond, color: C.vert } : { backgroundColor: C.rougeFond, color: C.rouge }}>
                  {enCours === p.pays ? <Loader2 size={11} className="eduai-spin" /> : (p.actif ? "Actif" : "Bloqué")}
                </button>
              </div>
            ))}
          </div>

          <h2 className="eduai-display text-lg mb-3" style={{ color: C.encre }}>Liste d'attente ({listeAttente.length})</h2>
          {listeAttente.length === 0 ? (
            <p className="text-sm" style={{ color: C.encreDoux }}>Personne en attente pour l'instant.</p>
          ) : (
            <div className="space-y-1.5">
              {listeAttente.map((item, i) => (
                <div key={i} className="flex items-center justify-between rounded-lg border px-3 py-2" style={{ borderColor: C.ligne }}>
                  <span className="text-sm" style={{ color: C.encre }}>{item.email}</span>
                  <span className="text-xs" style={{ color: C.encreAttenue }}>{item.pays}</span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

const LABELS_MODULE = {
  eleve: "Élève", enseignant: "Enseignant", direction: "Direction",
  parent: "Parent", administration: "Administration",
};

function EcranModules({ token }) {
  const [modules, setModules] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [enCours, setEnCours] = useState(null);

  const charger = useCallback(() => {
    setChargement(true); setErreur(null);
    apiFetch("/modules-actifs", { token }).then(setModules).catch((e) => setErreur(e.message)).finally(() => setChargement(false));
  }, [token]);

  useEffect(() => { charger(); }, [charger]);

  async function basculer(module, actifActuel) {
    setEnCours(module);
    try {
      await apiFetch(`/plateforme/modules/${module}`, { method: "PATCH", token, body: { actif: !actifActuel } });
      setModules((prev) => prev.map((m) => m.module === module ? { ...m, actif: !actifActuel } : m));
    } catch (e) { setErreur(e.message); }
    finally { setEnCours(null); }
  }

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-8 py-10 eduai-fade-in">
      <h1 className="eduai-display text-3xl mb-2" style={{ color: C.encre }}>Modules</h1>
      <p className="text-sm mb-8" style={{ color: C.encreDoux }}>
        Quelles cartes apparaissent sur le portail public (<span className="eduai-mono text-xs">/</span>) — les
        modules bloqués sont totalement invisibles, pas grisés. Admin Plateforme n'apparaît jamais ici : outil interne
        retiré définitivement du portail, accessible uniquement par lien direct.
      </p>

      <BandeauErreur message={erreur} />

      {chargement ? <Chargement /> : (
        <div className="rounded-2xl border divide-y" style={{ backgroundColor: C.surface, boxShadow: C.surfaceOmbre, borderColor: C.ligne }}>
          {modules.map((m) => (
            <div key={m.module} className="flex items-center justify-between px-5 py-3.5" style={{ borderColor: C.ligne }}>
              <span className="text-sm font-medium" style={{ color: C.encre }}>{LABELS_MODULE[m.module] || m.module}</span>
              <button onClick={() => basculer(m.module, m.actif)} disabled={enCours === m.module}
                className="eduai-focus rounded-full px-3 py-1 text-xs font-semibold disabled:opacity-60"
                style={m.actif ? { backgroundColor: C.vertFond, color: C.vert } : { backgroundColor: C.rougeFond, color: C.rouge }}>
                {enCours === m.module ? <Loader2 size={11} className="eduai-spin" /> : (m.actif ? "Actif" : "Bloqué")}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EcranEnseignants({ token }) {
  const [enseignants, setEnseignants] = useState([]);
  const [listeAttente, setListeAttente] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreur, setErreur] = useState(null);
  const [filtre, setFiltre] = useState("tous"); // tous | actifs | inactifs | en_attente

  useEffect(() => {
    setChargement(true); setErreur(null);
    Promise.all([
      apiFetch("/plateforme/enseignants", { token }),
      apiFetch("/plateforme/liste-attente", { token }),
    ]).then(([e, l]) => { setEnseignants(e); setListeAttente(l.filter((x) => x.role === "enseignant")); })
      .catch((err) => setErreur(err.message)).finally(() => setChargement(false));
  }, [token]);

  const actifs = enseignants.filter((e) => e.actif);
  const inactifs = enseignants.filter((e) => !e.actif);

  const lignesAffichees =
    filtre === "actifs" ? actifs.map((e) => ({ ...e, statutAffiche: "actif" })) :
    filtre === "inactifs" ? inactifs.map((e) => ({ ...e, statutAffiche: "inactif" })) :
    filtre === "en_attente" ? listeAttente.map((e) => ({ ...e, statutAffiche: "en_attente" })) :
    [
      ...enseignants.map((e) => ({ ...e, statutAffiche: e.actif ? "actif" : "inactif" })),
      ...listeAttente.map((e) => ({ ...e, statutAffiche: "en_attente" })),
    ];

  const badgeStatut = {
    actif: { label: "Actif", bg: C.vertFond, fg: C.vert },
    inactif: { label: "Inactif", bg: C.rougeFond, fg: C.rouge },
    en_attente: { label: "En attente (pays non couvert)", bg: C.ambreFond, fg: C.ambre },
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-10 eduai-fade-in">
      <h1 className="eduai-display text-3xl mb-2" style={{ color: C.encre }}>Enseignants</h1>
      <p className="text-sm mb-6" style={{ color: C.encreDoux }}>
        {enseignants.length} compte{enseignants.length !== 1 ? "s" : ""} ({actifs.length} actif{actifs.length !== 1 ? "s" : ""},{" "}
        {inactifs.length} inactif{inactifs.length !== 1 ? "s" : ""}) · {listeAttente.length} en attente d'un pays non couvert.
      </p>

      <div className="flex gap-2 mb-6 flex-wrap">
        {[
          { id: "tous", label: "Tous" },
          { id: "actifs", label: `Actifs (${actifs.length})` },
          { id: "inactifs", label: `Inactifs (${inactifs.length})` },
          { id: "en_attente", label: `En attente (${listeAttente.length})` },
        ].map((f) => (
          <button key={f.id} onClick={() => setFiltre(f.id)}
            className="eduai-focus rounded-full px-3 py-1.5 text-xs font-medium border"
            style={filtre === f.id ? { backgroundColor: C.encre, color: C.surface, borderColor: C.encre } : { borderColor: C.ligne, color: C.encreDoux }}>
            {f.label}
          </button>
        ))}
      </div>

      <BandeauErreur message={erreur} />

      {chargement ? <Chargement /> : (
        <div className="rounded-2xl border divide-y" style={{ backgroundColor: C.surface, boxShadow: C.surfaceOmbre, borderColor: C.ligne }}>
          {lignesAffichees.map((e, i) => (
            <div key={e.id || `${e.email}-${i}`} className="flex items-center justify-between px-5 py-3.5">
              <div>
                <p className="text-sm font-medium" style={{ color: C.encre }}>
                  {e.prenom ? `${e.prenom} ${e.nom}` : e.email}
                </p>
                <p className="text-xs mt-0.5" style={{ color: C.encreAttenue }}>
                  {e.prenom ? `${e.email} · ` : ""}
                  {e.pays || "Pays non renseigné"}
                  {e.etablissement_nom ? ` · ${e.etablissement_nom}` : e.statutAffiche !== "en_attente" ? " · Indépendant" : ""}
                </p>
              </div>
              <span className="eduai-mono text-[10px] px-2 py-0.5 rounded-full flex-shrink-0 text-center"
                style={{ backgroundColor: badgeStatut[e.statutAffiche].bg, color: badgeStatut[e.statutAffiche].fg }}>
                {badgeStatut[e.statutAffiche].label}
              </span>
            </div>
          ))}
          {lignesAffichees.length === 0 && (
            <p className="text-sm text-center py-8" style={{ color: C.encreDoux }}>Aucun enseignant dans cette catégorie.</p>
          )}
        </div>
      )}
    </div>
  );
}

const LABELS_TYPE_ERREUR = {
  generation_ia: "Génération IA",
  plantage_navigateur: "Plantage navigateur",
  indexation_document: "Document mal indexé",
  autre: "Autre",
};
const COULEURS_TYPE_ERREUR = {
  generation_ia: { bg: "#FBE7E7", fg: "#A32D2D" },
  plantage_navigateur: { bg: "#F5EBD8", fg: "#B0813A" },
  indexation_document: { bg: "#E7E2D6", fg: "#5B6472" },
  autre: { bg: "#E7E2D6", fg: "#5B6472" },
};

function EcranMonitoring({ token }) {
  const [erreurs, setErreurs] = useState([]);
  const [chargement, setChargement] = useState(true);
  const [erreurChargement, setErreurChargement] = useState(null);
  const [filtre, setFiltre] = useState("tous");
  const [ouvert, setOuvert] = useState(null);

  const charger = useCallback(() => {
    setChargement(true); setErreurChargement(null);
    apiFetch("/plateforme/erreurs", { token }).then(setErreurs).catch((e) => setErreurChargement(e.message)).finally(() => setChargement(false));
  }, [token]);

  useEffect(() => { charger(); }, [charger]);

  const compteurs = erreurs.reduce((acc, e) => { acc[e.type_erreur] = (acc[e.type_erreur] || 0) + 1; return acc; }, {});
  const lignesAffichees = filtre === "tous" ? erreurs : erreurs.filter((e) => e.type_erreur === filtre);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-10 eduai-fade-in">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="eduai-display text-3xl mb-1" style={{ color: C.encre }}>Monitoring</h1>
          <p className="text-sm" style={{ color: C.encreDoux }}>{erreurs.length} événement{erreurs.length !== 1 ? "s" : ""} récent{erreurs.length !== 1 ? "s" : ""} (200 derniers, tous types confondus).</p>
        </div>
        <button onClick={charger} className="eduai-focus rounded-lg px-3 py-1.5 text-xs font-medium border" style={{ borderColor: C.ligne, color: C.encreDoux }}>
          Actualiser
        </button>
      </div>

      <div className="flex gap-2 mb-6 flex-wrap">
        {["tous", "generation_ia", "plantage_navigateur", "indexation_document"].map((f) => (
          <button key={f} onClick={() => setFiltre(f)}
            className="eduai-focus rounded-full px-3 py-1.5 text-xs font-medium border"
            style={filtre === f ? { backgroundColor: C.encre, color: C.surface, borderColor: C.encre } : { borderColor: C.ligne, color: C.encreDoux }}>
            {f === "tous" ? `Tous (${erreurs.length})` : `${LABELS_TYPE_ERREUR[f]} (${compteurs[f] || 0})`}
          </button>
        ))}
      </div>

      <BandeauErreur message={erreurChargement} />

      {chargement ? <Chargement /> : (
        <div className="space-y-2">
          {lignesAffichees.map((e) => {
            const couleur = COULEURS_TYPE_ERREUR[e.type_erreur] || COULEURS_TYPE_ERREUR.autre;
            const estOuvert = ouvert === e.id;
            return (
              <div key={e.id} className="rounded-xl border overflow-hidden" style={{ backgroundColor: C.surface, borderColor: C.ligne }}>
                <button onClick={() => setOuvert(estOuvert ? null : e.id)} className="eduai-focus w-full flex items-start justify-between gap-3 px-4 py-3 text-left">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="eduai-mono text-[10px] px-2 py-0.5 rounded-full flex-shrink-0" style={{ backgroundColor: couleur.bg, color: couleur.fg }}>
                        {LABELS_TYPE_ERREUR[e.type_erreur] || e.type_erreur}
                      </span>
                      <span className="text-[11px]" style={{ color: C.encreAttenue }}>
                        {new Date(e.created_at).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    <p className="text-sm truncate" style={{ color: C.encre }}>{e.message}</p>
                  </div>
                </button>
                {estOuvert && e.contexte && (
                  <div className="px-4 pb-3.5 pt-1 border-t" style={{ borderColor: C.ligne }}>
                    <pre className="text-[11px] whitespace-pre-wrap eduai-mono" style={{ color: C.encreDoux }}>
                      {JSON.stringify(e.contexte, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            );
          })}
          {lignesAffichees.length === 0 && (
            <p className="text-sm text-center py-8" style={{ color: C.encreDoux }}>Aucun événement dans cette catégorie — tout va bien.</p>
          )}
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [token, setToken] = useState(null);
  const [connexionEnCours, setConnexionEnCours] = useState(false);
  const [erreurConnexion, setErreurConnexion] = useState(null);
  const [vue, setVue] = useState("etablissements");

  async function connecter(email, motDePasse) {
    setConnexionEnCours(true); setErreurConnexion(null);
    try {
      const { access_token } = await apiFetch("/auth/login", { method: "POST", body: { email, mot_de_passe: motDePasse } });
      await apiFetch("/plateforme/etablissements", { token: access_token });
      setToken(access_token);
    } catch (e) {
      setErreurConnexion(e.status === 401 ? "Ce compte n'a pas accès à cet espace." : e.message);
    }
    finally { setConnexionEnCours(false); }
  }

  function deconnecter() { setToken(null); setVue("etablissements"); }

  return (
    <div className="eduai-root min-h-screen" style={{ backgroundColor: C.fond }}>
      <style>{STYLES}</style>
      {!token ? (
        <EcranConnexion onConnexion={connecter} connexionEnCours={connexionEnCours} erreurConnexion={erreurConnexion} />
      ) : (
        <>
          <BarreNav vue={vue} setVue={setVue} onDeconnexion={deconnecter} />
          {vue === "etablissements" && <EcranEtablissements token={token} />}
          {vue === "documents" && <EcranDocuments token={token} />}
          {vue === "bibliotheque" && <EcranBibliotheque token={token} />}
          {vue === "pays" && <EcranPays token={token} />}
          {vue === "modules" && <EcranModules token={token} />}
          {vue === "enseignants" && <EcranEnseignants token={token} />}
          {vue === "monitoring" && <EcranMonitoring token={token} />}
        </>
      )}
    </div>
  );
}
