import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, GoogleAuthProvider, signInWithPopup, sendSignInLinkToEmail, isSignInWithEmailLink, signInWithEmailLink, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, onSnapshot, doc, setDoc, addDoc, updateDoc, deleteDoc, serverTimestamp, writeBatch } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig, ADMINS, TARIFS } from "./config.js";
import { SEED } from "./donnees-depart.js";

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/* ---------- Outils ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const today = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const parse = s => { const [y, m, d] = String(s).split("-").map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const iso = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
const fmtD = (s, long) => s ? parse(s).toLocaleDateString("fr-CA", long ? { weekday: "long", day: "numeric", month: "long", year: "numeric" } : { day: "numeric", month: "short", year: "numeric" }) : "";
const days = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
const money = n => (Number(n) || 0).toLocaleString("fr-CA", { style: "currency", currency: "CAD" });
const num = v => { const n = parseFloat(String(v ?? "").replace(",", ".").replace(/[^\d.-]/g, "")); return isNaN(n) ? 0 : n; };
function toast(t) { const e = document.createElement("div"); e.className = "toast"; e.textContent = t; document.body.appendChild(e); setTimeout(() => e.remove(), 2400); }
const me = () => (auth.currentUser?.email || "").toLowerCase().startsWith("v.clavel") ? "Virginie" : "Valérie";

/* ---------- Étapes du suivi (décalage en jours par rapport à la formation) ---------- */
const ETAPES = [
  { k: "entente", t: "Entente de service envoyée et signée", off: null },
  { k: "questionnaire", t: "Questionnaire préparatoire envoyé", off: -60 },
  { k: "questionnaireRecu", t: "Réponses au questionnaire reçues", off: -21 },
  { k: "aideMemoire", t: "Aide-mémoire logistique envoyé", off: -21 },
  { k: "participantes", t: "Liste des participantes reçue", off: -7 },
  { k: "documents", t: "Documents à imprimer envoyés", off: -2 },
  { k: "attestations", t: "Attestations envoyées", off: 3 },
  { k: "facture", t: "Facture envoyée", off: 3 },
  { k: "paiement", t: "Paiement reçu", off: 33 },
  { k: "enrichissement", t: "Proposition d'enrichissement envoyée", off: 14 }
];
const STATUTS = ["Prospect", "Réservée", "Terminée", "Annulée"];
const actif = m => m.statut === "Réservée" || m.statut === "Terminée";
function stepState(m, e) {
  const done = isDone(m, e.k);
  const due = m.date && e.off !== null ? addDays(m.date, e.off) : null;
  let cls = done ? "done" : "";
  if (!done && due && (m.statut === "Réservée" || (m.statut === "Terminée" && e.off > 0))) { const d = days(today(), due); if (d < 0) cls = "late"; else if (d <= 7) cls = "soon"; }
  return { done, due, cls };
}
function isDone(m, k) {
  if (m.etapes?.[k]?.fait) return true;
  if (k === "questionnaireRecu") return D.reponses.some(r => r.milieuId === m.id && !r.essai);
  return false;
}
const progress = m => Math.round(100 * ETAPES.filter(e => isDone(m, e.k)).length / ETAPES.length);
const partV = f => (num(f.vHeuresFormation) + num(f.vHeuresPrep)) * TARIFS.heure + num(f.vHeuresDepl) * TARIFS.deplacementHeure + num(f.vKm) * TARIFS.km;

/* ---------- Données en direct ---------- */
const COLLS = ["milieux", "reponses", "factures", "soumissions", "taches", "idees", "courriels", "documents"];
const D = Object.fromEntries(COLLS.map(c => [c, []]));
let unsub = [], loaded = new Set();
function listen() {
  unsub.forEach(u => u()); unsub = []; loaded = new Set();
  COLLS.forEach(c => unsub.push(onSnapshot(collection(db, c), snap => {
    D[c] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    loaded.add(c); render();
  }, err => { $("#main").innerHTML = `<div class="card"><h2>Accès refusé</h2><p>Les données n'ont pas pu être lues (${esc(err.code)}). Vérifiez les règles de sécurité de Firestore (LISEZMOI.md, étape 3).</p></div>`; })));
}
const save = async (c, id, data) => { try { id ? await setDoc(doc(db, c, id), data, { merge: true }) : await addDoc(collection(db, c), { ...data, creeLe: serverTimestamp() }); return true; } catch (e) { toast("L'enregistrement a échoué."); return false; } };
const del = async (c, id, what) => { if (!confirm(`Supprimer ${what} ? Cette action est définitive.`)) return; try { await deleteDoc(doc(db, c, id)); toast("Supprimé"); } catch (e) { toast("La suppression a échoué."); } };
async function syncPublic(id, m) {
  if (!m.nom) return;
  await setDoc(doc(db, "publics", id), { nom: m.nom, dateTexte: m.date ? fmtD(m.date, true) : "", limiteTexte: m.date ? fmtD(addDays(m.date, -21), true).replace(/^\w+ /, "") : "" });
}
const qLink = id => location.origin + location.pathname.replace(/index\.html$/, "") + "questionnaire.html?m=" + encodeURIComponent(id);

/* ---------- Connexion ---------- */
function loginView(msg) {
  $("#nav").hidden = true; $("#who").textContent = "";
  $("#main").innerHTML = `<div class="login card">
    <img src="logo.png" alt="Logo Valérie Ferron, ergothérapeute">
    <h2>Tableau de bord des formations</h2>
    ${msg ? `<p class="pill red">${esc(msg)}</p>` : ""}
    <button id="g">Se connecter avec Google</button>
    <p class="muted small" style="margin:4px 0 0">ou recevoir un lien de connexion par courriel</p>
    <div class="row" style="width:100%"><input type="email" id="em" placeholder="votre@courriel.com" style="flex:1" autocomplete="email"><button class="alt" id="lk">Envoyer le lien</button></div>
  </div>`;
  $("#g").onclick = () => signInWithPopup(auth, new GoogleAuthProvider()).catch(e => toast("Connexion annulée ou refusée."));
  $("#lk").onclick = async () => {
    const em = $("#em").value.trim().toLowerCase();
    if (!ADMINS.includes(em)) { toast("Cette adresse n'a pas accès au tableau de bord."); return; }
    try { await sendSignInLinkToEmail(auth, em, { url: location.href.split("#")[0], handleCodeInApp: true }); localStorage.setItem("emailLien", em); toast("Lien envoyé ! Ouvrez votre courriel sur cet appareil."); }
    catch (e) { toast("L'envoi du lien a échoué (" + e.code + ")."); }
  };
}
if (isSignInWithEmailLink(auth, location.href)) {
  let em = localStorage.getItem("emailLien") || prompt("Confirmez votre adresse courriel :");
  if (em) signInWithEmailLink(auth, em, location.href).then(() => { localStorage.removeItem("emailLien"); history.replaceState(null, "", location.pathname); }).catch(() => toast("Ce lien de connexion n'est plus valide."));
}
onAuthStateChanged(auth, u => {
  if (!u) { unsub.forEach(f => f()); unsub = []; loginView(); return; }
  if (!ADMINS.includes((u.email || "").toLowerCase())) { signOut(auth); loginView("L'adresse " + u.email + " n'a pas accès."); return; }
  $("#who").innerHTML = `${esc(u.email)}<br><button class="ghost small" id="out" style="padding-left:0">Déconnexion</button>`;
  $("#out").onclick = () => signOut(auth);
  $("#nav").hidden = false; listen(); render();
});

/* ---------- Navigation ---------- */
const TABS = [["accueil", "Accueil"], ["milieux", "Milieux"], ["reponses", "Réponses"], ["documents", "Documents"], ["facturation", "Facturation"], ["taches", "À faire"], ["idees", "Idées pour la suite"]];
window.addEventListener("hashchange", () => { render(); scrollTo(0, 0); });
function render() {
  if (!auth.currentUser || !ADMINS.includes((auth.currentUser.email || "").toLowerCase())) return;
  if (loaded.size < COLLS.length) { $("#main").innerHTML = `<p class="muted">Chargement des données…</p>`; return; }
  const h = location.hash.slice(1) || "accueil";
  const tab = h.startsWith("milieu-") ? "milieux" : h;
  const nNew = D.reponses.filter(r => !r.lu && !r.essai).length, nTodo = D.taches.filter(t => !t.fait).length;
  $("#nav").innerHTML = TABS.map(([k, t]) => `<a href="#${k}" class="${tab === k ? "on" : ""}">${t}${k === "reponses" && nNew ? `<span class="n">${nNew}</span>` : ""}${k === "taches" && nTodo ? `<span class="n">${nTodo}</span>` : ""}</a>`).join("");
  const V = { documents: vDocuments, accueil: vAccueil, milieux: vMilieux, reponses: vReponses, facturation: vFacturation, taches: vTaches, idees: vIdees };
  $("#main").innerHTML = h.startsWith("milieu-") ? vMilieu(h.slice(7)) : (V[tab] || vAccueil)();
}

/* ---------- Formulaire générique (boîte de dialogue) ---------- */
function openForm(title, fields, values, onSave, extra = "") {
  const dlg = $("#dlg");
  const inp = f => {
    const v = values?.[f.k] ?? f.def ?? "";
    const id = "fld-" + f.k;
    if (f.type === "select") return `<select id="${id}">${f.options.map(o => { const [val, lab] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(val)}" ${String(val) === String(v) ? "selected" : ""}>${esc(lab)}</option>`; }).join("")}</select>`;
    if (f.type === "textarea") return `<textarea id="${id}">${esc(v)}</textarea>`;
    return `<input id="${id}" type="${f.type || "text"}" value="${esc(v)}" ${f.type === "number" ? 'step="any" inputmode="decimal"' : ""}>`;
  };
  dlg.innerHTML = `<form method="dialog"><h2>${esc(title)}</h2>${extra}<div class="two">${fields.map(f => `<label class="f" style="${f.wide ? "grid-column:1/-1" : ""}">${esc(f.label)}${inp(f)}</label>`).join("")}</div>
  <div class="row" style="justify-content:flex-end"><button type="button" class="alt" id="cx">Annuler</button><button type="submit" id="ok">Enregistrer</button></div></form>`;
  dlg.querySelector("#cx").onclick = () => dlg.close();
  dlg.querySelector("form").onsubmit = async e => {
    e.preventDefault();
    const out = {}; fields.forEach(f => { out[f.k] = dlg.querySelector("#fld-" + f.k).value.trim(); });
    if (fields[0] && !out[fields[0].k]) { dlg.querySelector("#fld-" + fields[0].k).focus(); return; }
    dlg.querySelector("#ok").disabled = true;
    if (await onSave(out) !== false) dlg.close(); else dlg.querySelector("#ok").disabled = false;
  };
  dlg.showModal();
  dlg.querySelector("input,select,textarea")?.focus();
}

/* ---------- Accueil ---------- */
function vAccueil() {
  const t = today();
  const upcoming = D.milieux.filter(m => m.statut === "Réservée" && m.date && m.date >= t).sort((a, b) => a.date.localeCompare(b.date));
  const alerts = [];
  D.milieux.filter(actif).forEach(m => ETAPES.forEach(e => { const s = stepState(m, e); if (s.cls === "late" || s.cls === "soon") alerts.push({ m, e, s }); }));
  alerts.sort((a, b) => a.s.due.localeCompare(b.s.due));
  const todo = D.taches.filter(x => !x.fait).sort((a, b) => (a.echeance || "9").localeCompare(b.echeance || "9")).slice(0, 6);
  const news = D.reponses.filter(r => !r.lu && !r.essai);
  let h = "";
  if (!D.milieux.length) h += `<div class="card" style="background:var(--lilac2)"><h3>Bienvenue !</h3><p>Votre tableau de bord est vide. Voulez-vous y mettre les milieux, factures et soumissions que vous avez déjà (CPE Doux réveil, La maison des amis, Rayons de soleil) ?</p><button id="seed">Importer nos données de départ</button></div>`;
  h += `<section><h2>Prochaines formations</h2><div class="grid">${upcoming.map(m => `<a class="card" href="#milieu-${esc(m.id)}" style="text-decoration:none;color:inherit"><h3>${esc(m.nom)}</h3><div>${esc(fmtD(m.date, true))}</div><div class="muted small">${esc(m.lieu || "")}${m.horaire ? " · " + esc(m.horaire) : ""}</div><div class="bar"><i style="width:${progress(m)}%"></i></div><div class="small muted" style="margin-top:4px">Dans ${days(t, m.date)} jours · ${progress(m)} % du suivi</div></a>`).join("") || `<p class="empty">Aucune formation réservée à venir.</p>`}</div></section>`;
  h += `<section class="card"><h3>À surveiller</h3>${alerts.map(a => `<div class="alert ${a.s.cls}" style="margin-top:8px"><div style="flex:1"><b>${esc(a.m.nom)}</b> : ${esc(a.e.t)}<div class="small muted">${a.s.cls === "late" ? "En retard depuis le " : "À faire d'ici le "}${esc(fmtD(a.s.due))}</div></div><button class="small" data-step="${esc(a.m.id)}|${a.e.k}">C'est fait</button></div>`).join("") || `<p class="empty">Rien en retard. Bravo !</p>`}</section>`;
  h += `<div class="grid"><section class="card"><h3>À faire</h3>${todo.map(taskRow).join("") || `<p class="empty">Aucune tâche.</p>`}<p><a href="#taches">Voir toutes les tâches</a></p></section>
  <section class="card"><h3>Nouvelles réponses</h3>${news.map(r => `<div class="task"><span class="t"><b>${esc(r.milieuNom)}</b><br><span class="small muted">${esc(r.nom)}</span></span><button class="small" data-rep="${esc(r.id)}">Lire</button></div>`).join("") || `<p class="empty">Aucune nouvelle réponse.</p>`}</section></div>`;
  setTimeout(bindCommon);
  return h;
}

/* ---------- Milieux ---------- */
const MFIELDS = [
  { k: "nom", label: "Nom du milieu", wide: true },
  { k: "statut", label: "Statut", type: "select", options: STATUTS, def: "Réservée" },
  { k: "date", label: "Date de la formation", type: "date" },
  { k: "horaire", label: "Horaire", def: "8 h 45 à 11 h 45 et 12 h 30 à 15 h 30" },
  { k: "mode", label: "Mode", type: "select", options: ["Présentiel", "Virtuel"] },
  { k: "lieu", label: "Lieu (ville)" },
  { k: "adresse", label: "Adresse de la salle" },
  { k: "participantes", label: "Nombre de participantes", type: "number" },
  { k: "contact", label: "Personne-ressource" },
  { k: "courriel", label: "Courriel", type: "email" },
  { k: "telephone", label: "Téléphone", type: "tel" },
  { k: "notes", label: "Notes", type: "textarea", wide: true }
];
function milieuForm(m) {
  openForm(m ? "Modifier le milieu" : "Nouveau milieu", MFIELDS, m, async v => {
    let id = m?.id;
    if (id) { if (!await save("milieux", id, v)) return false; }
    else { try { const r = await addDoc(collection(db, "milieux"), { ...v, etapes: {}, creeLe: serverTimestamp() }); id = r.id; } catch (e) { toast("L'enregistrement a échoué."); return false; } }
    await syncPublic(id, v); toast("Enregistré"); if (!m) location.hash = "milieu-" + id;
  });
}
function vMilieux() {
  const order = { "Réservée": 0, "Prospect": 1, "Terminée": 2, "Annulée": 3 };
  const list = [...D.milieux].sort((a, b) => (order[a.statut] ?? 9) - (order[b.statut] ?? 9) || (a.date || "").localeCompare(b.date || ""));
  setTimeout(() => { $("#newM").onclick = () => milieuForm(); });
  return `<div class="row" style="justify-content:space-between"><h2 style="margin:0">Milieux</h2><button id="newM">+ Nouveau milieu</button></div>
  <div class="grid">${list.map(m => `<a class="card" href="#milieu-${esc(m.id)}" style="text-decoration:none;color:inherit"><div class="row" style="justify-content:space-between"><h3 style="margin:0">${esc(m.nom)}</h3><span class="pill ${m.statut === "Terminée" ? "ok" : m.statut === "Prospect" ? "lilac" : m.statut === "Annulée" ? "rose" : ""}">${esc(m.statut || "")}</span></div><div style="margin-top:6px">${m.date ? esc(fmtD(m.date, true)) : '<span class="muted">Date à confirmer</span>'}</div><div class="muted small">${esc(m.lieu || "")}${m.contact ? " · " + esc(m.contact) : ""}</div>${actif(m) ? `<div class="bar"><i style="width:${progress(m)}%"></i></div>` : ""}</a>`).join("") || `<p class="empty">Aucun milieu pour l'instant.</p>`}</div>`;
}
function vMilieu(id) {
  const m = D.milieux.find(x => x.id === id);
  if (!m) return `<div class="card">Ce milieu n'existe plus. <a href="#milieux">Retour aux milieux</a></div>`;
  const reps = D.reponses.filter(r => r.milieuId === id);
  const fact = D.factures.filter(f => f.milieu === m.nom);
  const tasks = D.taches.filter(t => t.milieuId === id);
  const docs = D.documents.filter(d => d.milieuId === id);
  const mails = D.courriels.filter(c => c.milieuId === id).sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.creeLe?.seconds || 0) - (a.creeLe?.seconds || 0));
  setTimeout(() => {
    $("#editM").onclick = () => milieuForm(m);
    $("#delM").onclick = () => del("milieux", id, "ce milieu").then(() => { if (!D.milieux.find(x => x.id === id)) location.hash = "milieux"; });
    $("#copyL").onclick = async () => { await syncPublic(id, m); try { await navigator.clipboard.writeText(qLink(id)); toast("Lien copié !"); } catch (e) { prompt("Copiez ce lien :", qLink(id)); } };
    $("#addT").onclick = () => taskForm(null, id);
    $("#writeM").onclick = () => mailForm(m);
    $("#addD").onclick = () => docForm(null, id);
    bindDocs();
    $("#pasteM").onclick = () => pasteForm(m);
    document.querySelectorAll("[data-mdel]").forEach(b => b.onclick = () => del("courriels", b.dataset.mdel, "ce courriel du journal"));
    bindCommon();
  });
  const info = [["Date", m.date ? fmtD(m.date, true) : "À confirmer"], ["Horaire", m.horaire], ["Mode", m.mode], ["Lieu", [m.lieu, m.adresse].filter(Boolean).join(" – ")], ["Participantes", m.participantes], ["Contact", [m.contact, m.courriel, m.telephone].filter(Boolean).join(" · ")]].filter(x => x[1]);
  return `<p><a href="#milieux">← Tous les milieux</a></p>
  <div class="row" style="justify-content:space-between"><h2 style="margin:0">${esc(m.nom)} <span class="pill">${esc(m.statut || "")}</span></h2><div class="row"><button class="alt" id="editM">Modifier</button><button class="danger" id="delM">Supprimer</button></div></div>
  <div class="grid">
    <section class="card"><h3>Informations</h3><table>${info.map(([a, b]) => `<tr><th>${a}</th><td>${esc(b)}</td></tr>`).join("")}</table>${m.notes ? `<p style="white-space:pre-wrap">${esc(m.notes)}</p>` : ""}</section>
    <section class="card"><h3>Questionnaire préparatoire</h3><p class="small">Lien à envoyer au milieu. Les réponses arrivent ici${reps.length ? "" : " dès qu'il est rempli"}.</p><p class="small" style="word-break:break-all;background:var(--mint2);padding:8px 10px;border-radius:10px">${esc(qLink(id))}</p><div class="row"><button id="copyL">Copier le lien</button><a class="btn alt" href="${esc(qLink(id))}&essai=1" target="_blank" rel="noopener" title="Ouvre le questionnaire en mode essai : votre réponse sera marquée « essai »">Faire un essai</a></div>
      ${reps.map(r => `<div class="task"><span class="t">Réponse de <b>${esc(r.nom)}</b>${r.essai ? ' <span class="pill lilac">essai</span>' : r.lu ? "" : ' <span class="pill rose">nouvelle</span>'}</span><button class="small" data-rep="${esc(r.id)}">Lire</button></div>`).join("")}</section>
  </div>
  <section class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Courriels</h3><div class="row"><button class="small" id="writeM">Écrire un courriel</button><button class="small alt" id="pasteM">Coller une réponse reçue</button></div></div>
  <p class="small muted" style="margin:6px 0 10px">Tout ce qui est écrit ou collé ici est visible par vous deux.</p>
  ${mails.map(c => `<details class="mail ${c.sens === "reçu" ? "in" : "out"}"><summary><span class="pill ${c.sens === "reçu" ? "rose" : ""}">${c.sens === "reçu" ? "Reçu" : "Envoyé"}</span> <b>${esc(c.sujet || "(sans objet)")}</b><span class="small muted"> · ${esc(fmtD(c.date))} · ${c.sens === "reçu" ? "de " + esc(c.de || "") : "par " + esc(c.par || "") + (c.a ? " à " + esc(c.a) : "")}</span></summary><div class="mbody">${esc(c.corps)}</div><button class="danger small" data-mdel="${esc(c.id)}">Retirer du journal</button></details>`).join("") || `<p class="empty">Aucun courriel pour l'instant.</p>`}</section>
  <section class="card"><h3>Suivi</h3><div class="steps">${ETAPES.map(e => { const s = stepState(m, e); const auto = e.k === "questionnaireRecu" && reps.length; return `<label class="step ${s.cls}"><input type="checkbox" data-step="${esc(id)}|${e.k}" ${s.done ? "checked" : ""} ${auto ? "disabled" : ""}><span class="t">${esc(e.t)}</span><span class="d">${s.done && m.etapes?.[e.k]?.date ? "fait le " + esc(fmtD(m.etapes[e.k].date)) : s.due ? (s.cls === "late" ? "en retard · " : "") + "d'ici le " + esc(fmtD(s.due)) : ""}</span></label>`; }).join("")}</div></section>
  <div class="grid">
    <section class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Tâches</h3><button class="small alt" id="addT">+ Tâche</button></div>${tasks.map(taskRow).join("") || `<p class="empty">Aucune tâche pour ce milieu.</p>`}</section>
    <section class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Documents du milieu</h3><button class="small alt" id="addD">+ Document</button></div>${docs.map(docRow).join("") || `<p class="empty">Aucun document. Ajoutez l'aide-mémoire, l'entente signée, la soumission…</p>`}</section>
    <section class="card"><h3>Factures</h3>${fact.map(f => `<div class="task"><span class="t">${esc(f.numero)} · ${money(f.montant)}</span><span class="pill ${f.statut === "Payée" ? "ok" : ""}">${esc(f.statut)}</span></div>`).join("") || `<p class="empty">Aucune facture.</p>`}<p><a href="#facturation">Facturation</a></p></section>
  </div>`;
}

/* ---------- Courriels ---------- */
const prenom = m => (m.contact || "").trim().split(/[\s(]/)[0] || "";
const sign = () => "Au plaisir,\nValérie et Virginie\nValérie Ferron et Virginie Clavel, ergothérapeutes";
const MODELES = {
  libre: { t: "Message libre", sujet: m => m.nom + " – formation", corps: m => `Bonjour ${prenom(m)},\n\n\n\n${sign()}` },
  horaire: { t: "Horaire et logistique", etape: "aideMemoire", sujet: m => "Formation du " + fmtD(m.date, true) + " – horaire", corps: m => `Bonjour ${prenom(m)},\n\nVoici l'horaire de la formation du ${fmtD(m.date, true)} :\n${m.horaire || "[horaire]"}\n\nVous trouverez ci-joint notre aide-mémoire logistique, qui rassemble ce dont nous aurons besoin sur place.\n\n${sign()}` },
  questionnaire: { t: "Questionnaire préparatoire", etape: "questionnaire", sujet: m => "Questionnaire préparatoire – formation du " + fmtD(m.date, true), corps: m => `Bonjour ${prenom(m)},\n\nPour nous aider à adapter la formation à la réalité de vos équipes, pourriez-vous remplir ce court questionnaire${m.date ? " d'ici le " + fmtD(addDays(m.date, -21)) : ""} ?\n${qLink(m.id)}\n\nCela prend quelques minutes. Merci de ne nommer ni identifier aucun enfant.\n\n${sign()}` },
  entente: { t: "Entente de service", etape: "entente", sujet: m => "Entente de service – formation du " + fmtD(m.date, true), corps: m => `Bonjour ${prenom(m)},\n\nMerci de nous faire confiance ! Vous trouverez ci-joint l'entente de service pour la formation du ${fmtD(m.date, true)}. Pourriez-vous nous la retourner signée ?\n\n${sign()}` },
  documents: { t: "Documents à imprimer (48 h avant)", etape: "documents", sujet: m => "Documents à imprimer – formation du " + fmtD(m.date, true), corps: m => `Bonjour ${prenom(m)},\n\nLa formation approche ! Vous trouverez ci-joint les documents à imprimer, à raison d'une copie par participante.\n\nNous arriverons environ 30 minutes avant le début pour nous installer.\n\n${sign()}` },
  attestations: { t: "Attestations", etape: "attestations", sujet: m => "Attestations de participation – " + m.nom, corps: m => `Bonjour ${prenom(m)},\n\nMerci encore pour votre accueil ! Vous trouverez ci-joint les attestations de participation de vos éducatrices.\n\n${sign()}` },
  facture: { t: "Facture", etape: "facture", sujet: m => "Facture – formation du " + fmtD(m.date, true), corps: m => `Bonjour ${prenom(m)},\n\nVous trouverez ci-joint la facture pour la formation du ${fmtD(m.date, true)}. Elle est payable en 30 jours, par chèque ou virement Interac à l'ordre de Valérie Ferron.\n\nMerci de votre confiance !\n\n${sign()}` },
  enrichissement: { t: "Proposition d'enrichissement", etape: "enrichissement", sujet: m => "Pour la suite : rencontre d'enrichissement", corps: m => `Bonjour ${prenom(m)},\n\nPour aider vos équipes à réinvestir la formation, nous offrons une rencontre d'enrichissement en virtuel. Vous trouverez les options ci-jointes.\n\n${sign()}` }
};
const otherAdmin = () => ADMINS.find(a => a !== (auth.currentUser?.email || "").toLowerCase()) || "";
function composeUrl(to, cc, su, body) {
  const e = encodeURIComponent, u = (auth.currentUser?.email || "").toLowerCase();
  if (u.endsWith("@gmail.com")) return `https://mail.google.com/mail/?authuser=${e(u)}&view=cm&fs=1&to=${e(to)}&cc=${e(cc)}&su=${e(su)}&body=${e(body)}`;
  if (/@(hotmail|outlook|live)\./.test(u)) return `https://outlook.live.com/mail/0/deeplink/compose?to=${e(to)}&cc=${e(cc)}&subject=${e(su)}&body=${e(body)}`;
  return `mailto:${e(to)}?cc=${e(cc)}&subject=${e(su)}&body=${e(body)}`;
}
function mailForm(m, k = "libre") {
  const M = MODELES[k], et = M.etape && ETAPES.find(e => e.k === M.etape);
  const dlg = $("#dlg");
  dlg.innerHTML = `<form method="dialog"><h2>Écrire à ${esc(m.nom)}</h2>
  <label class="f">Modèle<select id="mk">${Object.entries(MODELES).map(([kk, x]) => `<option value="${kk}" ${kk === k ? "selected" : ""}>${esc(x.t)}</option>`).join("")}</select></label>
  <div class="two"><label class="f">À<input id="mto" type="email" value="${esc(m.courriel || "")}"></label><label class="f">Cc<input id="mcc" value="${esc(otherAdmin())}"></label></div>
  <label class="f">Objet<input id="msu" value="${esc(M.sujet(m))}"></label>
  <label class="f">Message<textarea id="mbo" style="min-height:240px">${esc(M.corps(m))}</textarea></label>
  ${pickDocs(m)}
  ${et && !isDone(m, et.k) ? `<label class="row small"><input type="checkbox" id="met" checked style="width:20px;height:20px"> Cocher l'étape « ${esc(et.t)} » comme faite</label>` : ""}
  <p class="small muted" style="margin:0">Votre boîte courriel s'ouvre avec ce message prêt, puis vous cliquez sur Envoyer. Gmail et Outlook ne permettent pas à une application d'ajouter une pièce jointe toute seule : les documents cochés sont ajoutés au message sous forme de liens. Pour une vraie pièce jointe, cliquez sur le nom du document pour le télécharger, puis glissez-le dans le courriel.</p>
  <div class="row" style="justify-content:flex-end"><button type="button" class="alt" id="cx">Annuler</button><button type="submit" id="ok">Ouvrir dans ma boîte courriel</button></div></form>`;
  dlg.querySelector("#mk").onchange = e => mailForm(m, e.target.value);
  dlg.querySelector("#cx").onclick = () => dlg.close();
  dlg.querySelector("form").onsubmit = async e => {
    e.preventDefault();
    const v = i => dlg.querySelector(i).value.trim();
    if (!v("#mto")) { dlg.querySelector("#mto").focus(); return; }
    const picked = [...dlg.querySelectorAll("[data-pick]:checked")].map(c => D.documents.find(d => d.id === c.dataset.pick)).filter(Boolean);
    let body = dlg.querySelector("#mbo").value;
    if (picked.length) { const list = (picked.length > 1 ? "Documents :\n" : "Document :\n") + picked.map(d => "- " + d.nom + " : " + absUrl(d.lien)).join("\n") + "\n\n"; body = body.includes("Au plaisir,") ? body.replace("Au plaisir,", list + "Au plaisir,") : body + "\n\n" + list; dlg.querySelector("#mbo").value = body; }
    const url = composeUrl(v("#mto"), v("#mcc"), v("#msu"), body);
    window.open(url, "_blank", "noopener");
    await save("courriels", null, { milieuId: m.id, sens: "envoyé", a: v("#mto"), cc: v("#mcc"), sujet: v("#msu"), corps: body, date: today(), par: me(), modele: k });
    if (dlg.querySelector("#met")?.checked) await save("milieux", m.id, { etapes: { ...(m.etapes || {}), [et.k]: { fait: true, date: today() } } });
    dlg.close(); toast("Gardé dans le journal du milieu");
  };
  dlg.showModal();
}
function pasteForm(m) {
  openForm("Coller une réponse de " + m.nom, [
    { k: "corps", label: "Le courriel reçu (copiez-collez le texte)", type: "textarea", wide: true },
    { k: "de", label: "De", def: m.contact || m.courriel || "" },
    { k: "date", label: "Reçu le", type: "date", def: today() },
    { k: "sujet", label: "Objet" }
  ], null, v => save("courriels", null, { ...v, milieuId: m.id, sens: "reçu", par: me() }));
}

/* ---------- Documents ---------- */
const DCATS = ["À envoyer aux CPE", "Modèles", "Pour la formation", "Administration", "Autre"];
const absUrl = u => /^https?:\/\//.test(u || "") ? u : new URL(u || "", location.href).href;
const ext = u => ((u || "").split("?")[0].match(/\.(\w{2,4})$/)?.[1] || (/docs\.google|drive\.google/.test(u || "") ? "drive" : /claude\.ai/.test(u || "") ? "web" : "lien")).toUpperCase().slice(0, 5);
function docRow(d) {
  const m = d.milieuId && D.milieux.find(x => x.id === d.milieuId);
  return `<div class="doc"><span class="ic">${esc(ext(d.lien))}</span><span class="t"><a href="${esc(absUrl(d.lien))}" target="_blank" rel="noopener">${esc(d.nom)}</a><br><span class="small muted">${esc(d.categorie || "")}${m ? " · " + esc(m.nom) : ""}${d.notes ? " · " + esc(d.notes) : ""}</span></span><button class="ghost" data-dcopy="${esc(d.id)}" title="Copier le lien">Copier</button><button class="ghost" data-dedit="${esc(d.id)}" title="Modifier">✎</button><button class="danger" data-ddel="${esc(d.id)}" aria-label="Supprimer">✕</button></div>`;
}
function bindDocs() {
  document.querySelectorAll("[data-dcopy]").forEach(b => b.onclick = async () => { const d = D.documents.find(x => x.id === b.dataset.dcopy); try { await navigator.clipboard.writeText(absUrl(d.lien)); toast("Lien copié"); } catch (e) { prompt("Copiez ce lien :", absUrl(d.lien)); } });
  document.querySelectorAll("[data-dedit]").forEach(b => b.onclick = () => docForm(D.documents.find(x => x.id === b.dataset.dedit)));
  document.querySelectorAll("[data-ddel]").forEach(b => b.onclick = () => del("documents", b.dataset.ddel, "ce document de la liste (le fichier lui-même n'est pas effacé)"));
}
function docForm(d, milieuId) {
  openForm(d ? "Modifier le document" : "Ajouter un document", [
    { k: "nom", label: "Nom du document", wide: true },
    { k: "lien", label: "Lien (Google Drive, Dropbox, site…)", wide: true },
    { k: "categorie", label: "Catégorie", type: "select", options: DCATS },
    { k: "milieuId", label: "Milieu (facultatif)", type: "select", options: [["", "— Tous les milieux"], ...D.milieux.map(m => [m.id, m.nom])] },
    { k: "notes", label: "Note", wide: true }
  ], d || { milieuId: milieuId || "", categorie: milieuId ? "À envoyer aux CPE" : "Modèles" }, v => save("documents", d?.id, v),
  `<p class="small muted" style="margin:0">Astuce : dans Google Drive, clic droit sur le fichier › Partager › Copier le lien (choisissez « Tous les utilisateurs disposant du lien » si le CPE doit pouvoir l'ouvrir).</p>`);
}
function pickDocs(m) {
  const L = D.documents.filter(d => d.milieuId === m.id || (!d.milieuId && d.categorie === "À envoyer aux CPE"));
  if (!L.length) return "";
  return `<div class="pick"><b class="small">Documents à inclure</b>${L.map(d => `<label><input type="checkbox" data-pick="${esc(d.id)}"> <a href="${esc(absUrl(d.lien))}" target="_blank" rel="noopener">${esc(d.nom)}</a></label>`).join("")}</div>`;
}
let dFilter = "Tous";
function vDocuments() {
  let L = [...D.documents];
  if (dFilter !== "Tous") L = L.filter(d => (d.categorie || "Autre") === dFilter);
  setTimeout(() => {
    $("#newD").onclick = () => docForm();
    $("#dcat").onchange = e => { dFilter = e.target.value; render(); };
    const sd = $("#seedD"); if (sd) sd.onclick = async () => { sd.disabled = true; const b = writeBatch(db); SEED.documents.forEach(r => b.set(doc(collection(db, "documents")), { ...r, creeLe: serverTimestamp() })); try { await b.commit(); toast("Documents ajoutés"); } catch (e) { toast("L'ajout a échoué."); sd.disabled = false; } };
    bindDocs();
  });
  const groups = DCATS.map(c => [c, L.filter(d => (d.categorie || "Autre") === c)]).filter(([, l]) => l.length);
  return `<div class="row" style="justify-content:space-between"><h2 style="margin:0">Documents</h2><div class="row"><select id="dcat" style="width:auto">${["Tous", ...DCATS].map(c => `<option ${c === dFilter ? "selected" : ""}>${c}</option>`).join("")}</select><button id="newD">+ Ajouter un document</button></div></div>
  ${D.documents.length ? "" : `<div class="card" style="background:var(--lilac2)"><p style="margin-top:0">Rassemblez ici tous vos documents : modèles, aide-mémoire, sondage d'appréciation, dossier Drive… Voulez-vous ajouter ceux que nous avons déjà préparés ?</p><button id="seedD">Ajouter nos documents de départ</button></div>`}
  ${groups.map(([c, l]) => `<section class="card"><h3>${esc(c)}</h3>${l.map(docRow).join("")}</section>`).join("")}`;
}

/* ---------- Réponses ---------- */
function vReponses() {
  const list = [...D.reponses].sort((a, b) => (b.creeLe?.seconds || 0) - (a.creeLe?.seconds || 0));
  setTimeout(bindCommon);
  return `<h2>Réponses aux questionnaires</h2><section class="card">${list.map(r => `<div class="task"><span class="t"><b>${esc(r.milieuNom)}</b> · ${esc(r.nom)}<br><span class="small muted">${r.creeLe ? esc(fmtD(iso(new Date(r.creeLe.seconds * 1000)))) : ""} · ${esc(r.nb)} éducatrices</span></span>${r.essai ? '<span class="pill lilac">essai</span>' : r.lu ? "" : '<span class="pill rose">nouvelle</span>'}<button class="small" data-rep="${esc(r.id)}">Lire</button></div>`).join("") || `<p class="empty">Aucune réponse pour l'instant. Copiez le lien du questionnaire dans la fiche d'un milieu pour l'envoyer.</p>`}</section>`;
}
function showRep(id) {
  const r = D.reponses.find(x => x.id === id); if (!r) return;
  if (!r.lu) updateDoc(doc(db, "reponses", id), { lu: true }).catch(() => { });
  const L = a => a?.length ? a.map(esc).join("<br>") : "—";
  const rows = [["Nom et rôle", esc(r.nom)], ["Nombre d'éducatrices", esc(r.nb)], ["Défis observés", L(r.defis)], ["Moments de la journée", L(r.moments)], ["Situation fréquente", esc(r.situation) || "—"], ["Ce qu'elles aimeraient retirer", esc(r.retirer) || "—"], ["Leurs questions", esc(r.questions) || "—"], ["Autre chose à savoir", esc(r.autre) || "—"], ["Dîner", esc(r.diner) || "—"], ["Salle", esc(r.salle) || "—"]];
  const dlg = $("#dlg");
  dlg.innerHTML = `<form method="dialog"><h2>${esc(r.milieuNom)}</h2><dl class="ans">${rows.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl><div class="row" style="justify-content:space-between"><button type="button" class="danger" id="dr">Supprimer</button><button>Fermer</button></div></form>`;
  dlg.querySelector("#dr").onclick = () => { dlg.close(); del("reponses", id, "cette réponse"); };
  dlg.showModal();
}

/* ---------- Facturation ---------- */
const FFIELDS = () => [
  { k: "numero", label: "Numéro (ex. 2027-001)" },
  { k: "milieu", label: "Milieu", type: "select", options: ["", ...D.milieux.map(m => m.nom)] },
  { k: "service", label: "Service", def: "Formation 6 h" },
  { k: "dateService", label: "Date du service", type: "date" },
  { k: "emise", label: "Émise le", type: "date" },
  { k: "montant", label: "Montant total ($)", type: "number" },
  { k: "echeance", label: "Échéance", type: "date" },
  { k: "statut", label: "Statut", type: "select", options: ["À envoyer", "Envoyée", "Payée"] },
  { k: "datePaiement", label: "Payée le", type: "date" },
  { k: "vHeuresFormation", label: "Virginie : heures de formation", type: "number", def: 6 },
  { k: "vHeuresPrep", label: "Virginie : heures de préparation", type: "number", def: 6 },
  { k: "vHeuresDepl", label: "Virginie : heures de déplacement", type: "number" },
  { k: "vKm", label: "Virginie : kilométrage (km)", type: "number" },
  { k: "vPayee", label: "Part de Virginie payée ?", type: "select", options: ["Non", "Oui"] },
  { k: "notes", label: "Notes", type: "textarea", wide: true }
];
const SFIELDS = () => [
  { k: "milieu", label: "Milieu", wide: true },
  { k: "numero", label: "Numéro" },
  { k: "date", label: "Date", type: "date" },
  { k: "service", label: "Service", wide: true },
  { k: "montant", label: "Montant" },
  { k: "statut", label: "Statut", type: "select", options: ["Brouillon", "Envoyée", "Acceptée", "Refusée"] },
  { k: "notes", label: "Notes", type: "textarea", wide: true }
];
let year = String(new Date().getFullYear());
function vFacturation() {
  const yrs = [...new Set(D.factures.map(f => (f.dateService || f.emise || "").slice(0, 4)).filter(Boolean).concat(year))].sort();
  const F = D.factures.filter(f => (f.dateService || f.emise || "").startsWith(year)).sort((a, b) => (a.numero || "").localeCompare(b.numero || ""));
  const tot = F.reduce((s, f) => s + num(f.montant), 0), paid = F.filter(f => f.statut === "Payée").reduce((s, f) => s + num(f.montant), 0);
  const owedV = D.factures.filter(f => f.vPayee !== "Oui" && partV(f) > 0).reduce((s, f) => s + partV(f), 0);
  const S = [...D.soumissions].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  setTimeout(() => {
    $("#yr").onchange = e => { year = e.target.value; render(); };
    $("#newF").onclick = () => openForm("Nouvelle facture", FFIELDS(), null, v => save("factures", null, v));
    $("#newS").onclick = () => openForm("Nouvelle soumission", SFIELDS(), null, v => save("soumissions", null, v));
    document.querySelectorAll("[data-f]").forEach(b => b.onclick = () => { const f = D.factures.find(x => x.id === b.dataset.f); openForm("Facture " + (f.numero || ""), FFIELDS(), f, v => save("factures", f.id, v), `<p class="small muted" style="margin:0">Part de Virginie calculée : <b>${money(partV(f))}</b> · Part de Valérie : <b>${money(num(f.montant) - partV(f))}</b></p>`); });
    document.querySelectorAll("[data-fdel]").forEach(b => b.onclick = () => del("factures", b.dataset.fdel, "cette facture"));
    document.querySelectorAll("[data-s]").forEach(b => b.onclick = () => { const s = D.soumissions.find(x => x.id === b.dataset.s); openForm("Soumission", SFIELDS(), s, v => save("soumissions", s.id, v)); });
    document.querySelectorAll("[data-sdel]").forEach(b => b.onclick = () => del("soumissions", b.dataset.sdel, "cette soumission"));
  });
  return `<div class="row" style="justify-content:space-between"><h2 style="margin:0">Facturation</h2><label class="row small">Année <select id="yr" style="width:auto">${yrs.map(y => `<option ${y === year ? "selected" : ""}>${y}</option>`).join("")}</select></label></div>
  <div class="kpi"><div>Facturé en ${year}<b>${money(tot)}</b></div><div>Payé<b>${money(paid)}</b></div><div>En attente<b>${money(tot - paid)}</b></div><div>À payer à Virginie<b>${money(owedV)}</b></div></div>
  <section class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Factures au milieu</h3><button class="small" id="newF">+ Facture</button></div>
  <div class="scroll"><table><thead><tr><th>N°</th><th>Milieu</th><th>Service</th><th>Montant</th><th>Échéance</th><th>Statut</th><th>Part Virginie</th><th></th></tr></thead><tbody>${F.map(f => `<tr><td>${esc(f.numero)}</td><td>${esc(f.milieu)}</td><td>${esc(f.service)}<br><span class="small muted">${esc(fmtD(f.dateService))}</span></td><td>${money(f.montant)}</td><td>${esc(fmtD(f.echeance))}</td><td><span class="pill ${f.statut === "Payée" ? "ok" : f.statut === "Envoyée" && f.echeance && f.echeance < today() ? "red" : ""}">${esc(f.statut)}</span></td><td>${money(partV(f))}<br><span class="small ${f.vPayee === "Oui" ? "" : "muted"}">${f.vPayee === "Oui" ? "payée" : "à payer"}</span></td><td style="white-space:nowrap"><button class="ghost" data-f="${esc(f.id)}">Modifier</button><button class="danger" data-fdel="${esc(f.id)}" aria-label="Supprimer">✕</button></td></tr>`).join("") || `<tr><td colspan="8" class="empty">Aucune facture pour ${year}.</td></tr>`}</tbody></table></div>
  <p class="small muted">Part de Virginie = la moitié des heures (formation et préparation, ${TARIFS.heure} $/h) + ses heures de déplacement (${TARIFS.deplacementHeure} $/h) + son kilométrage (${TARIFS.km.toFixed(2).replace(".", ",")} $/km).</p></section>
  <section class="card"><div class="row" style="justify-content:space-between"><h3 style="margin:0">Soumissions</h3><button class="small" id="newS">+ Soumission</button></div>
  <div class="scroll"><table><thead><tr><th>Milieu</th><th>Date</th><th>Service</th><th>Montant</th><th>Statut</th><th></th></tr></thead><tbody>${S.map(s => `<tr><td>${esc(s.milieu)}${s.numero ? `<br><span class="small muted">${esc(s.numero)}</span>` : ""}</td><td>${esc(fmtD(s.date))}</td><td>${esc(s.service)}</td><td>${esc(s.montant)}</td><td><span class="pill ${s.statut === "Acceptée" ? "ok" : s.statut === "Refusée" ? "rose" : "lilac"}">${esc(s.statut)}</span></td><td style="white-space:nowrap"><button class="ghost" data-s="${esc(s.id)}">Modifier</button><button class="danger" data-sdel="${esc(s.id)}" aria-label="Supprimer">✕</button></td></tr>`).join("") || `<tr><td colspan="6" class="empty">Aucune soumission.</td></tr>`}</tbody></table></div></section>`;
}

/* ---------- À faire ---------- */
const TFIELDS = () => [
  { k: "texte", label: "Tâche", wide: true },
  { k: "qui", label: "Qui ?", type: "select", options: ["Les deux", "Valérie", "Virginie"] },
  { k: "echeance", label: "Pour le", type: "date" },
  { k: "milieuId", label: "Milieu (facultatif)", type: "select", options: [["", "—"], ...D.milieux.map(m => [m.id, m.nom])] }
];
function taskForm(t, milieuId) { openForm(t ? "Modifier la tâche" : "Nouvelle tâche", TFIELDS(), t || { milieuId: milieuId || "" }, v => save("taches", t?.id, t ? v : { ...v, fait: false })); }
function taskRow(t) {
  const late = !t.fait && t.echeance && t.echeance < today();
  const m = t.milieuId && D.milieux.find(x => x.id === t.milieuId);
  return `<div class="task ${t.fait ? "done" : ""}"><input type="checkbox" data-task="${esc(t.id)}" ${t.fait ? "checked" : ""} aria-label="Fait"><span class="t">${esc(t.texte)}<br><span class="small muted">${esc(t.qui || "")}${t.echeance ? ` · <span style="${late ? "color:var(--red);font-weight:700" : ""}">${esc(fmtD(t.echeance))}</span>` : ""}${m ? " · " + esc(m.nom) : ""}</span></span><button class="ghost" data-tedit="${esc(t.id)}" aria-label="Modifier" title="Modifier">✎</button><button class="danger" data-tdel="${esc(t.id)}" aria-label="Supprimer">✕</button></div>`;
}
let showDone = false, who = "Tous";
function vTaches() {
  let L = D.taches.filter(t => showDone || !t.fait);
  if (who !== "Tous") L = L.filter(t => t.qui === who || t.qui === "Les deux");
  L.sort((a, b) => (a.fait - b.fait) || (a.echeance || "9").localeCompare(b.echeance || "9"));
  setTimeout(() => {
    $("#newT").onclick = () => taskForm();
    $("#sd").onchange = e => { showDone = e.target.checked; render(); };
    $("#who2").onchange = e => { who = e.target.value; render(); };
    bindCommon();
  });
  return `<div class="row" style="justify-content:space-between"><h2 style="margin:0">À faire</h2><button id="newT">+ Nouvelle tâche</button></div>
  <div class="row"><label class="row small">Pour <select id="who2" style="width:auto">${["Tous", "Valérie", "Virginie"].map(x => `<option ${x === who ? "selected" : ""}>${x}</option>`).join("")}</select></label><label class="row small"><input type="checkbox" id="sd" ${showDone ? "checked" : ""} style="width:20px;height:20px"> Afficher les tâches faites</label></div>
  <section class="card">${L.map(taskRow).join("") || `<p class="empty">Tout est fait !</p>`}</section>`;
}

/* ---------- Idées pour la suite ---------- */
const CATS = ["Formation", "Outils et documents", "Nouveaux milieux", "Marketing", "Autre"];
function vIdees() {
  setTimeout(() => {
    $("#addI").onsubmit = async e => { e.preventDefault(); const t = $("#itxt").value.trim(); if (!t) return; if (await save("idees", null, { texte: t, categorie: $("#icat").value, par: me(), retenue: false })) { $("#itxt").value = ""; toast("Idée ajoutée"); } };
    document.querySelectorAll("[data-ikeep]").forEach(b => b.onclick = () => { const i = D.idees.find(x => x.id === b.dataset.ikeep); save("idees", i.id, { retenue: !i.retenue }); });
    document.querySelectorAll("[data-iedit]").forEach(b => b.onclick = () => { const i = D.idees.find(x => x.id === b.dataset.iedit); openForm("Modifier l'idée", [{ k: "texte", label: "Idée", type: "textarea", wide: true }, { k: "categorie", label: "Catégorie", type: "select", options: CATS }], i, v => save("idees", i.id, v)); });
    document.querySelectorAll("[data-idel]").forEach(b => b.onclick = () => del("idees", b.dataset.idel, "cette idée"));
    document.querySelectorAll("[data-itask]").forEach(b => b.onclick = () => { const i = D.idees.find(x => x.id === b.dataset.itask); taskForm({ texte: i.texte, qui: "Les deux" }); });
  });
  return `<h2>Idées pour la suite</h2>
  <form class="card" id="addI" style="display:flex;flex-direction:column;gap:10px"><textarea id="itxt" placeholder="Une idée, une envie, un nouveau projet…" style="min-height:70px"></textarea><div class="row"><select id="icat" style="width:auto">${CATS.map(c => `<option>${c}</option>`).join("")}</select><button>Ajouter l'idée</button></div></form>
  ${CATS.map(c => { const L = D.idees.filter(i => (i.categorie || "Autre") === c).sort((a, b) => (b.retenue - a.retenue) || (b.creeLe?.seconds || 0) - (a.creeLe?.seconds || 0)); return L.length ? `<section><h3>${c}</h3><div class="grid">${L.map(i => `<div class="idea ${i.retenue ? "keep" : ""}"><p>${esc(i.texte)}</p><div class="row small muted">${i.retenue ? '<span class="pill ok">Retenue</span>' : ""}${esc(i.par || "")}</div><div class="row"><button class="small alt" data-ikeep="${esc(i.id)}">${i.retenue ? "Retirer" : "On la garde !"}</button><button class="ghost" data-itask="${esc(i.id)}">En faire une tâche</button><button class="ghost" data-iedit="${esc(i.id)}">Modifier</button><button class="danger" data-idel="${esc(i.id)}" aria-label="Supprimer">✕</button></div></div>`).join("")}</div></section>` : ""; }).join("") || `<p class="empty">Aucune idée pour l'instant.</p>`}`;
}

/* ---------- Boutons communs ---------- */
function bindCommon() {
  document.querySelectorAll("[data-step]").forEach(el => {
    const h = async () => {
      const [id, k] = el.dataset.step.split("|"); const m = D.milieux.find(x => x.id === id); if (!m) return;
      const fait = el.type === "checkbox" ? el.checked : true;
      await save("milieux", id, { etapes: { ...(m.etapes || {}), [k]: { fait, date: fait ? today() : "" } } });
    };
    if (el.type === "checkbox") el.onchange = h; else el.onclick = h;
  });
  document.querySelectorAll("[data-task]").forEach(el => el.onchange = () => save("taches", el.dataset.task, { fait: el.checked }));
  document.querySelectorAll("[data-tedit]").forEach(el => el.onclick = () => taskForm(D.taches.find(t => t.id === el.dataset.tedit)));
  document.querySelectorAll("[data-tdel]").forEach(el => el.onclick = () => del("taches", el.dataset.tdel, "cette tâche"));
  document.querySelectorAll("[data-rep]").forEach(el => el.onclick = () => showRep(el.dataset.rep));
  const sd = $("#seed"); if (sd) sd.onclick = importSeed;
}
async function importSeed() {
  if (D.milieux.length) return;
  $("#seed").disabled = true;
  try {
    const b = writeBatch(db);
    for (const [c, rows] of Object.entries(SEED)) rows.forEach(r => { const { id, ...data } = r; b.set(id ? doc(db, c, id) : doc(collection(db, c)), { ...data, creeLe: serverTimestamp() }); });
    await b.commit();
    for (const m of SEED.milieux) await syncPublic(m.id, m);
    toast("Données importées !");
  } catch (e) { toast("L'import a échoué (" + e.code + ")."); $("#seed").disabled = false; }
}
