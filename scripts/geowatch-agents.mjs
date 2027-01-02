/* ==========================================================================
   GéoWatch — AGENT DE COLLECTE
   Appelé très souvent par GitHub Actions, il ne travaille que si le dernier relevé a près de
   deux heures ou si le courriel du matin reste à envoyer. Il lit alors les flux, applique les règles de noyau.js (les mêmes que celles du site) et écrit :
     data/generated/veille.json          les dépêches des 7 derniers jours
     data/generated/accueil.json         l'extrait léger qui ouvre le site sans attendre la liste entière
     data/generated/stats-history.json   les statistiques, jour par jour
     data/generated/memoire-agent.json   les articles déjà comptés (pour ne jamais compter deux fois)
     data/generated/courriel.json        le jour du dernier courriel confié à l'envoi et, s'il n'est pas parti, la raison
   Lancé avec le mot « envoyer », il expédie le courriel du jour ; GitHub ne l'appelle ainsi qu'une fois la veille publiée.
   Il n'écrit AUCUNE analyse : il relève, date, classe et compte.
   Les dossiers rédigés (dossiers.json) sont produits ailleurs ; il n'y touche pas.
   ========================================================================== */
import fs from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';

const RACINE = process.cwd();
const SORTIE = path.join(RACINE, 'data', 'generated');
const EN_MEME_TEMPS = 12, DELAI = 25000, PAR_FLUX = 40, POIDS_MAX = 6e6;   // le flux le plus lourd pèse 0,8 Mo (27/12/2026)
const TRADUIRE_MAX = Number(process.env.TRADUIRE_MAX || 500);
const UA = 'Mozilla/5.0 (compatible; GeoWatch-Agent/4.0)';

/* ---------- Règles partagées avec le site ---------- */
async function charger() {
  const bac = { window: {} }; vm.createContext(bac);
  for (const f of ['noyau.js', 'sources.js']) vm.runInContext(await fs.readFile(path.join(RACINE, f), 'utf8'), bac, { filename: f });
  return { GW: bac.window.GW, sources: bac.window.GW_SOURCES };
}
async function lire(nom, defaut) {
  let texte; try { texte = await fs.readFile(path.join(SORTIE, nom), 'utf8'); } catch { return defaut; }
  // Un fichier présent mais illisible arrête tout : mieux vaut un passage manqué qu'un historique effacé.
  try { return JSON.parse(texte); } catch { throw new Error(nom + ' est illisible : passage annulé pour ne pas perdre l’historique.'); }
}

/* ---------- Faut-il travailler à ce passage ? ----------
   GitHub saute ou retarde beaucoup de passages : du 10 au 22 décembre 2026, il en a lancé 3 ou 4 par jour sur 9 demandés.
   On lui en demande donc un tous les quarts d'heure, et la plupart s'arrêtent ici. */
const ECART = 110 * 60000, HEURE_COURRIEL = 7, ESSAIS = 3;
export function decider(genere, courrier, maintenant, mode = {}) {
  const d = new Date(maintenant), jour = d.toISOString().slice(0, 10), c = courrier || {}, age = maintenant - Date.parse(genere || '');
  // Ouagadougou vit à l'heure universelle : 7 h ici sont 7 h là-bas. Un envoi raté est retenté, trois fois au plus dans la journée.
  const attendu = d.getUTCHours() >= HEURE_COURRIEL && (c.jour !== jour || (!!c.rate && c.essais < ESSAIS));
  const courriel = mode.courriel === 'oui' || (mode.courriel !== 'non' && attendu);
  return { relever: !!mode.force || courriel || !(age < ECART), courriel, jour, age };
}

/* ---------- Lecture des flux ---------- */
const ENTITES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', hellip: '…', ndash: '–', mdash: '—', euro: '€', deg: '°',
  eacute: 'é', egrave: 'è', ecirc: 'ê', euml: 'ë', agrave: 'à', acirc: 'â', auml: 'ä', aacute: 'á', ccedil: 'ç', ugrave: 'ù', ucirc: 'û', uuml: 'ü', uacute: 'ú', ocirc: 'ô', ouml: 'ö', oacute: 'ó', icirc: 'î', iuml: 'ï', iacute: 'í', ntilde: 'ñ', oelig: 'œ', aelig: 'æ', atilde: 'ã', otilde: 'õ', oslash: 'ø', szlig: 'ß' };
const caractere = n => { try { return String.fromCodePoint(n); } catch { return ''; } };
function decoder(s) {
  return s.replace(/&#x([0-9a-f]+);/gi, (_, n) => caractere(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => caractere(+n))
    .replace(/&([a-z]+);/gi, (tout, n) => { const c = ENTITES[n] ?? ENTITES[n.toLowerCase()]; return c === undefined ? tout : n[0] !== n[0].toLowerCase() ? c.toUpperCase() : c; });
}
/* Lecture des balises : chaque fonction avance sans jamais revenir en arrière. Un flux piégé, fait de milliers de balises jamais refermées,
   prendrait sinon des heures à lire et bloquerait toutes les autres. */
const BALISE = /<\/?[a-z!](?:[^<>]*|[^>]{0,500})>/gi;
function decouper(xml, nom) {
  const blocs = [], debut = new RegExp('<' + nom + '\\b', 'gi'), fin = new RegExp('</' + nom + '>', 'gi');
  for (let m; blocs.length < PAR_FLUX && (m = debut.exec(xml)); debut.lastIndex = fin.lastIndex) {
    fin.lastIndex = m.index; if (!fin.exec(xml)) break;
    blocs.push(xml.slice(m.index, fin.lastIndex));
  }
  return blocs;
}
function sansCode(t) {
  for (const nom of ['script', 'style']) {
    const debut = new RegExp('<' + nom + '\\b', 'gi'), fin = new RegExp('</' + nom + '>', 'gi'); let r = '', i = 0;
    for (let m; (m = debut.exec(t)); i = debut.lastIndex = fin.lastIndex) { r += t.slice(i, m.index) + ' '; fin.lastIndex = m.index; if (!fin.exec(t)) { i = t.length; break; } }   // jamais refermé : la suite est du code
    t = r + t.slice(i);
  }
  return t;
}
function texte(s, max = 3000) {
  // Deux passages : beaucoup de flux encodent leur HTML une première fois, puis encodent encore le résultat.
  let t = String(s || '').slice(0, max).replace(/<!\[CDATA\[|\]\]>/g, '');
  for (let i = 0; i < 2; i++) t = decoder(sansCode(t).replace(BALISE, ' '));
  return t.replace(BALISE, ' ').replace(/\s+/g, ' ').trim();
}
function balise(bloc, noms) {
  for (const n of noms) {
    const o = new RegExp('<' + n + '(?:\\s[^<>]*)?>', 'i').exec(bloc); if (!o) continue;
    const fin = new RegExp('</' + n + '>', 'gi'), i = fin.lastIndex = o.index + o[0].length, f = fin.exec(bloc);
    if (f && bloc.slice(i, f.index).trim()) return bloc.slice(i, f.index);
  }
  return '';
}
function lienDe(bloc) {
  const l = texte(balise(bloc, ['link'])); if (/^https?:/i.test(l)) return l;
  const liens = [...bloc.matchAll(/<link\b([^<>]*)>/gi)].map(m => m[1]);
  const bon = liens.find(a => /rel=["']alternate/i.test(a)) || liens.find(a => !/rel=/i.test(a)) || liens[0] || '';
  const h = bon.match(/href=["']([^"']+)/i); if (h) return decoder(h[1]);
  const g = texte(balise(bloc, ['guid'])) || (bloc.match(/rdf:about=["']([^"']+)/i) || [])[1] || '';
  return /^https?:/i.test(g) ? g : '';
}
export function lireFlux(xml) {
  let blocs = decouper(xml, 'item'); if (!blocs.length) blocs = decouper(xml, 'entry');
  return blocs.map(b => ({
    title: texte(balise(b, ['title'])), link: lienDe(b),
    // Aucune date inventée : si le flux n'en donne pas, le noyau l'indique.
    pubDate: texte(balise(b, ['pubDate', 'dc:date', 'published', 'updated', 'date'])),
    description: texte(balise(b, ['description', 'summary', 'content:encoded', 'content']), 60000)
  })).filter(x => x.title && x.link);
}
// Un site piraté ou en panne pourrait envoyer un fichier sans fin et bloquer toute la collecte : on coupe au-delà du poids permis.
export async function lireCorps(res, max) {
  if (!res.body) return new Uint8Array(0);
  const morceaux = []; let poids = 0;
  for (const lecteur = res.body.getReader(); ;) {
    const { done, value } = await lecteur.read(); if (done) break;
    if ((poids += value.length) > max) { await lecteur.cancel(); const e = new Error('réponse trop lourde'); e.definitif = true; throw e; }
    morceaux.push(value);
  }
  const tout = new Uint8Array(poids); let i = 0; for (const m of morceaux) { tout.set(m, i); i += m.length; }
  return tout;
}
async function telecharger(source) {
  const arret = AbortSignal.timeout(DELAI);
  const res = await fetch(source.url, { signal: arret, redirect: 'follow', headers: { 'user-agent': UA, accept: 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*;q=0.5' } });
  if (!res.ok) { await res.body?.cancel(); const e = new Error('HTTP ' + res.status); e.definitif = res.status < 500 && res.status !== 429; throw e; }
  const octets = await lireCorps(res, POIDS_MAX);
  const debut = new TextDecoder('latin1').decode(octets.slice(0, 200));
  const jeu = ((res.headers.get('content-type') || '').match(/charset=["']?([\w-]+)/i) || debut.match(/encoding=["']([\w-]+)/i) || [])[1] || 'utf-8';
  let t; try { t = new TextDecoder(jeu).decode(octets); } catch { t = new TextDecoder().decode(octets); }
  return lireFlux(t);
}
async function collecter(sources, GW) {
  const bruts = [], sante = {}, file = sources.slice();
  await Promise.all(Array.from({ length: EN_MEME_TEMPS }, async () => {
    for (let s; (s = file.shift());) {
      let erreur = '';
      for (let essai = 0; essai < 2; essai++) {
        try {
          const l = await telecharger(s); l.forEach(x => { x.sourceId = s.id; bruts.push(x); });
          const d = Math.max(0, ...l.map(x => GW.lireDate(x.pubDate) || 0));
          sante[s.id] = { n: l.length, d: d ? new Date(Math.min(d, Date.now())).toISOString().slice(0, 10) : undefined }; erreur = ''; break;
        } catch (e) { erreur = e.name === 'TimeoutError' ? 'délai dépassé' : e.message === 'fetch failed' ? 'site injoignable' : String(e.message).slice(0, 80); if (e.definitif) break; }
      }
      if (erreur) sante[s.id] = { n: 0, e: erreur };
    }
  }));
  return { bruts, sante };
}

/* ---------- Traduction des titres étrangers ----------
   Service gratuit et sans garantie : en cas d'échec, le titre original reste affiché. */
// Un média anglophone publie parfois en français : ce titre-là n'est pas à traduire.
const dejaFrancais = t => (t.replace(/c[ôo]te d['’]ivoire/ig, '').match(/\b(?:le|la|les|des|du|une|dans|sur|et|au|aux|est|en|de|pour|par)\b|\b[ldn]['’]/ig) || []).length > 1 && !/\b(?:the|of|and|to|in|for|with|is|are|over|from|by|as|at|after|into|says?)\b/i.test(t);
/* Envoie une liste de titres, langue par langue. Le service limite chaque adresse : au premier refus (429), on n'insiste plus de tout le passage. */
let refuse = false;
async function envoyerTitres(liste, langueDe, titreDe, recevoir, duree) {
  // Un envoi par langue : si on la laisse deviner, le service juge tout l'envoi d'après ses premières lignes.
  const lots = [], cours = {};
  for (const x of liste) {
    const g = langueDe(x), t = titreDe(x); let c = cours[g];
    if (!c || c.taille + t.length > 2500 || c.length >= 30) { c = cours[g] = []; c.langue = g; c.taille = 0; lots.push(c); }
    c.push(x); c.taille += t.length + 1;
  }
  let faits = 0, pannes = 0, souci = ''; const fin = Date.now() + duree;
  for (const l of lots) {
    // Une panne passagère ne condamne pas la suite ; trois d'affilée, si.
    if (refuse || pannes > 2) break; if (Date.now() > fin) { souci = souci || 'temps écoulé'; break; }
    try {
      const res = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=' + l.langue + '&tl=fr&dt=t', { method: 'POST', signal: AbortSignal.timeout(12000), headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8' }, body: 'q=' + encodeURIComponent(l.map(titreDe).join('\n').toWellFormed()) });
      if (!res.ok) { await res.body?.cancel(); refuse = res.status === 429; throw new Error('HTTP ' + res.status); }
      const lignes = (await res.json())[0].map(s => s[0]).join('').split('\n');
      // Un titre mal découpé ne doit pas faire perdre les autres : on recommence par moitiés.
      if (lignes.length !== l.length) { if (l.length > 1) { const m = Math.ceil(l.length / 2); lots.push(...[l.slice(0, m), l.slice(m)].map(z => Object.assign(z, { langue: l.langue }))); } continue; }
      l.forEach((x, i) => { const f = lignes[i].trim().slice(0, 400); if (f && recevoir(x, f)) faits++; });
      pannes = 0;
    } catch (e) { if (++pannes === 1 && !l.repris && !refuse) { l.repris = true; lots.push(l); } souci = e.message; }
  }
  return { faits, souci };
}
async function traduire(items, langue) {
  const rang = x => (x.l || 0) * 10 + (x.p.some(p => ['BF', 'ML', 'NE'].includes(p)) ? 8 : 0) + (x.c.length ? 3 : 0);
  const aFaire = items.filter(x => !x.f && langue[x.s] && langue[x.s] !== 'fr' && !(langue[x.s] === 'en' && dejaFrancais(x.t))).sort((a, b) => rang(b) - rang(a) || (a.d < b.d ? 1 : -1)).slice(0, TRADUIRE_MAX);
  const t = await envoyerTitres(aFaire, x => langue[x.s], x => x.t, (x, f) => f !== x.t && !!(x.f = f), 90000);
  return { demandes: aFaire.length, faits: t.faits, corriges: items.filter(frappes).length, souci: t.souci };
}
/* ---------- Médias qui ne publient ni en français ni en anglais ----------
   Leur titre est traduit AVANT le tri, car les règles ne lisent que ces deux langues. On n'envoie que les articles jamais lus, les plus récents d'abord.
   Un titre resté sans traduction n'est ni jugé ni compté : le passage suivant le reprendra. */
const ETRANGERS_MAX = Number(process.env.ETRANGERS_MAX || 1200), SEMAINE = 7 * 86400000;
const ARABE = /[\u0600-\u06ff]/, CYRILLIQUE = /[\u0400-\u04ff]/, ECRITURE = { ar: ARABE, fa: ARABE, ur: ARABE, ps: ARABE, he: /[\u0590-\u05ff]/, ru: CYRILLIQUE, uk: CYRILLIQUE, zh: /[\u3400-\u9fff]/, ko: /[\uac00-\ud7af]/, hi: /[\u0900-\u097f]/, bn: /[\u0980-\u09ff]/, my: /[\u1000-\u109f]/, am: /[\u1200-\u137f]/, ti: /[\u1200-\u137f]/ };
// Le service rend parfois un titre arabe ou hébreu en anglais : cinq sur 321 le 02/01/2027. On compte donc les petits mots des deux langues.
const MOTS_ANGLAIS = /(?<![\p{L}'’-])(?:the|of|and|is|are|was|were|has|have|with|from|by|to|in|for|at|after|against|his|their|that|will|says?|said|on|as|its?|this|be|been|not|who|over|amid|into|than|when|what|how|off|out|up|down|during|between|all|she|he|they|we|you|no|more|first|could|would|should|may|can)(?![\p{L}'’-])/giu, MOTS_FRANCAIS = /(?<![\p{L}'’-])(?:le|la|les|des|du|de|et|un|une|dans|sur|par|pour|au|aux|est|sont|en|à|ont|été|qui|que|ses|son|sa|après|contre)(?![\p{L}'’-])|(?<!\p{L})(?:[ldnsc]|qu)['’](?=\p{L})/giu;
export const anglais = t => { const n = re => (String(t || '').match(re) || []).length; return n(MOTS_ANGLAIS) > n(MOTS_FRANCAIS); };
export async function traduireEtrangers(bruts, vus, sources, GW, maintenant, gardes = []) {
  const S = Object.fromEntries(sources.filter(s => s.etranger).map(s => [s.id, s])), pris = new Set(), liste = [];
  for (const b of bruts) {
    const s = Object.hasOwn(S, b.sourceId) && S[b.sourceId]; if (!s || !b.title || !/^https?:\/\//i.test(b.link || '')) continue;
    const id = GW.numero(b.link, s), d = GW.lireDate(b.pubDate); if (vus[id] || pris.has(id) || !Number.isFinite(d) || d > maintenant + 86400000 || maintenant - d > SEMAINE) continue;
    const t = GW.propre(b.title, 260); if (!t) continue; pris.add(id);
    // Un site arabe ou russe publie parfois un titre en anglais : l'alphabet le montre.
    liste.push({ b, t, d, g: ECRITURE[s.langue] && !ECRITURE[s.langue].test(t) ? 'en' : s.langue === 'zh' ? 'zh-CN' : s.langue });
  }
  const aFaire = liste.sort((x, y) => y.d - x.d).slice(0, ETRANGERS_MAX), t = await envoyerTitres(aFaire, x => x.g, x => x.t, (x, f) => !!(x.b.fr = f), 150000);
  // Ces titres repassent une fois, de l'anglais au français, avec ceux qu'un relevé précédent a laissés en anglais.
  const restes = [...aFaire.filter(x => anglais(x.b.fr)).map(x => ({ t: x.b.fr, poser: f => { x.b.fr = f; } })), ...gardes.filter(x => Object.hasOwn(S, x.s) && anglais(x.f)).map(x => ({ t: x.f, poser: f => { x.f = GW.redresser(f, x.t, S[x.s]); } }))].slice(0, 120);
  const r = restes.length ? await envoyerTitres(restes, () => 'en', x => x.t, (x, f) => !anglais(f) && (x.poser(f), true), 30000) : { faits: 0 };
  return { nouveaux: liste.length, demandes: aFaire.length, ...t, souci: t.souci || r.souci, enAnglais: restes.length, repris: r.faits };
}
// Le traducteur rend parfois « strikes » par « grèves » : dans un fait de guerre, ce sont des frappes. Une grève de médecins reste une grève.
const TUERIE = /\b(?:killed|kills?|dead|deaths?|wounded|injured|missiles?|drones?)\b/i, SALAIRE = /\b(?:pilots?|walkout|pay|wages?|miners?|medics?|staff|strikers?|(?:begin|on|join|end|call off) (?:a |the )?strike)\b/i;
export function frappes(x) {
  if (!x.f || !/\bstrikes?\b/i.test(x.t) || /\b(?:workers?|unions?|doctors?|nurses?|teachers?|drivers?|hunger|general|nationwide)\b/i.test(x.t)) return false;
  if (!['attaque', 'operation'].includes(x.y) && !(TUERIE.test(x.t) && !SALAIRE.test(x.t)) && !/\b(?:ukrain\w*|russia\w*|israel\w*|u\.?s\.?|american|saudi|iran\w*|drone|air|missile)(?:['’]s)?(?: latest| fresh| new)? strikes?\b/i.test(x.t)) return false;
  const f = x.f.replace(/(?<![\p{L}])([Gg])r[èe]ve(s?)(?![\p{L}])/gu, (_, g, s) => (g === 'G' ? 'Frappe' : 'frappe') + s);
  if (f === x.f) return false; x.f = f; return true;
}

/* ---------- Courriel quotidien (facultatif) ----------
   Il part au premier passage qui suit 7 h, quelle que soit l'heure à laquelle GitHub le lance, et seulement si la veille a été publiée. */
const net = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function courriel(veille, GW, sources) {
  const nom = Object.fromEntries(sources.map(s => [s.id, s.nom])), depuis = Date.parse(veille.genere) - 86400000;
  // Un fait, une ligne : la même dépêche le représente ici et sur le site.
  const S = Object.fromEntries(sources.map(s => [s.id, s])), faits = new Map(); veille.items.forEach(x => { if (Date.parse(x.d) < depuis) return; const k = x.k || x.id; if (!faits.has(k)) faits.set(k, []); faits.get(k).push(x); });
  const jour = [...faits.values()].map(l => GW.ordonner(l, S)[0]);
  const ligne = x => `<li style="margin:0 0 9px"><a href="${net(x.u)}" style="color:#1757ac;text-decoration:none">${net(x.f || x.t)}</a><br><span style="color:#667;font-size:12px">${net(nom[x.s] || x.s)}${x.n > 1 ? ` · ${x.n} sources en parlent` : ''}${x.l ? ` · alerte ${GW.NIVEAUX[x.l].toLowerCase()}` : ''}</span></li>`;
  const bloc = (titre, l, vide) => `<h2 style="font-size:16px;color:#0e3d7e;margin:22px 0 10px">${titre}</h2>` + (l.length ? `<ul style="padding-left:18px;margin:0">${l.map(ligne).join('')}</ul>` : `<p style="color:#667;margin:0">${vide}</p>`);
  const alertes = jour.filter(x => x.l >= 2).sort((a, b) => b.l - a.l || (a.d < b.d ? 1 : -1)).slice(0, 8), pris = new Set(alertes.map(x => x.id));
  const silence = GW.silence(veille.items, Date.parse(veille.genere));
  const poids = x => (x.l || 0) * 4 + (x.n || 1) + (x.c.includes('c_aes') ? 3 : 0);
  const aes = jour.filter(x => !pris.has(x.id) && (x.c.includes('c_aes') || x.p.some(p => GW.AES.includes(p)))).sort((a, b) => poids(b) - poids(a)).slice(0, 12); aes.forEach(x => pris.add(x.id));
  const monde = jour.filter(x => !pris.has(x.id) && x.c.length && (x.n || 1) > 2).sort((a, b) => b.n - a.n).slice(0, 8);
  return `<div style="font-family:Segoe UI,Arial,sans-serif;max-width:660px;color:#1b2a3d;line-height:1.45"><p style="font-size:12px;color:#667;margin:0">Relevé automatique du ${new Date(veille.genere).toLocaleString('fr-FR', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Africa/Ouagadougou' })}</p>`
    + bloc('Alertes critiques et élevées des dernières 24 heures', alertes, 'Aucune alerte de ce niveau.') + bloc('Burkina Faso et AES', aes, 'Aucune dépêche relevée.') + (silence ? `<p style="font-size:13px;color:#667;margin:10px 0 0">${net(silence)}</p>` : '') + bloc('Ailleurs dans le monde', monde, 'Rien de repris par plusieurs sources.')
    + '<p style="font-size:12px;color:#667;margin-top:24px">Ces titres sont ceux des médias cités, repris tels quels ou traduits automatiquement : leurs mots n’engagent que leurs auteurs. Ils sont classés par un programme et doivent être vérifiés avant tout usage.</p></div>';
}
// Une clé collée avec un retour à la ligne serait citée en entier dans le message d'erreur : on retire tous les blancs, et on ne recopie jamais ce message.
const cleDe = nom => (process.env[nom] || '').replace(/\s+/g, '');
async function envoyer(html, genere) {
  const a = (process.env.EMAIL_TO || '').split(',').map(s => s.trim()).filter(Boolean); if (!a.length) return 'destinataire absent (secret EMAIL_TO)';
  const de = (process.env.EMAIL_FROM || '').trim() || 'GeoWatch <onboarding@resend.dev>', m = de.match(/^(.*?)<([^>]+)>$/), exp = m ? { name: m[1].trim(), email: m[2].trim() } : { email: de };
  const objet = 'GéoWatch — veille du ' + new Date(genere).toLocaleDateString('fr-FR', { timeZone: 'Africa/Ouagadougou' }), resend = cleDe('RESEND_API_KEY'), brevo = cleDe('BREVO_API_KEY'), sendgrid = cleDe('SENDGRID_API_KEY');
  const choix = resend ? ['Resend', 'https://api.resend.com/emails', { authorization: 'Bearer ' + resend }, { from: de, to: a, subject: objet, html }]
    : brevo ? ['Brevo', 'https://api.brevo.com/v3/smtp/email', { 'api-key': brevo }, { sender: exp, to: a.map(email => ({ email })), subject: objet, htmlContent: html }]
    : sendgrid ? ['SendGrid', 'https://api.sendgrid.com/v3/mail/send', { authorization: 'Bearer ' + sendgrid }, { personalizations: [{ to: a.map(email => ({ email })) }], from: exp, subject: objet, content: [{ type: 'text/html', value: html }] }] : null;
  if (!choix) return 'aucune clé d’envoi configurée';
  const res = await fetch(choix[1], { method: 'POST', signal: AbortSignal.timeout(30000), headers: { ...choix[2], 'content-type': 'application/json' }, body: JSON.stringify(choix[3]) });
  await res.body?.cancel();
  if (!res.ok) throw Object.assign(new Error(), { public: choix[0] + ' a répondu par une erreur ' + res.status });
  return 'envoyé par ' + choix[0];
}

/* ---------- Écriture : un article ou un jour par ligne, pour que l'historique du dépôt reste léger ---------- */
const lignes = l => '[\n' + l.map(x => JSON.stringify(x)).join(',\n') + '\n]';
const parCle = o => '{\n' + Object.entries(o).map(([k, v]) => JSON.stringify(k) + ':' + JSON.stringify(v)).join(',\n') + '\n}';
export function mettreEnForme(r, GW) {
  const parJour = {}; Object.entries(r.vus).forEach(([k, j]) => { (parJour[j] = parJour[j] || []).push(k); });
  const liste = v => `{"genere":${JSON.stringify(v.genere)},"sources":${JSON.stringify(v.sources)},"foyers":${JSON.stringify(v.foyers || [])},"mouvement":${JSON.stringify(v.mouvement || {})},"items":${lignes(v.items)}}\n`;
  return {
    'veille.json': liste(r.veille),
    'accueil.json': liste(GW.accueil(r.veille)),
    'stats-history.json': `{"genere":${JSON.stringify(r.stats.genere)},"ruptures":${JSON.stringify(r.stats.ruptures)},"jours":${parCle(r.stats.jours)},"sources":${parCle(r.stats.sources)}}\n`,
    'memoire-agent.json': parCle(Object.fromEntries(Object.entries(parJour).sort().map(([j, l]) => [j, l.join('')]))) + '\n'
  };
}
const deplier = m => { const o = {}; Object.entries(m || {}).forEach(([j, s]) => { for (let i = 0; i < s.length; i += 7) o[s.slice(i, i + 7)] = j; }); return o; };

async function principal() {
  const courrier = await note(), avant = (await lire('accueil.json', {}).catch(() => ({}))) || {};
  const plan = decider(avant.genere, courrier, Date.now(), { force: /^true$/i.test(process.env.FORCER || ''), courriel: process.env.COURRIEL });
  if (!plan.relever) return console.log(`Le dernier relevé date d’il y a ${Math.round(plan.age / 60000)} minutes : rien à faire à ce passage.`);
  const { GW, sources } = await charger();
  const etat = { veille: await lire('veille.json', null), stats: await lire('stats-history.json', null), vus: deplier(await lire('memoire-agent.json', {})) };
  if (etat.stats && !Object.keys(etat.vus).length) throw new Error('memoire-agent.json est absent ou vide : passage annulé pour ne pas compter deux fois les mêmes articles.');
  const { bruts, sante } = await collecter(sources, GW);
  const repond = Object.values(sante).filter(s => s.n).length;
  console.log(`Sources : ${repond} sur ${sources.length} ont répondu, ${bruts.length} articles lus.`);
  Object.entries(sante).filter(([, s]) => !s.n).forEach(([id, s]) => console.log(`  muette : ${id} (${s.e || 'aucun article'})`));
  if (repond < 10) throw new Error('Presque aucune source n’a répondu : rien n’est écrit.');
  const autres = await traduireEtrangers(bruts, etat.vus, sources, GW, Date.now(), (etat.veille && etat.veille.items) || []);
  console.log(`Titres en d’autres langues : ${autres.nouveaux} nouveaux, ${autres.faits} traduits sur ${autres.demandes} envoyés${autres.enAnglais ? `, ${autres.repris} repris sur ${autres.enAnglais} rendus en anglais` : ''}${autres.souci ? ` (incident : ${autres.souci})` : ''}.`);
  const maintenant = Date.now(), r = GW.passage(etat, bruts, sante, sources, maintenant);
  const t = await traduire(r.veille.items, Object.fromEntries(sources.map(s => [s.id, s.langue])));
  if (t.faits || t.corriges) GW.reordonner(r, sources, maintenant);
  if ((r.bilan.entres || []).length) console.log(`Nouveaux foyers suivis : ${r.bilan.entres.join(', ')}.`);
  console.log(`Articles nouveaux : ${r.bilan.nouveaux} (dont ${r.bilan.sansDate} sans date). Dépêches conservées : ${r.bilan.archives}. Titres traduits : ${t.faits} sur ${t.demandes}${t.souci ? ` (incident : ${t.souci})` : ''}.`);
  await fs.mkdir(SORTIE, { recursive: true });
  for (const [nom, contenu] of Object.entries(mettreEnForme(r, GW))) await fs.writeFile(path.join(SORTIE, nom), contenu, 'utf8');
  if (!plan.courriel) return console.log('Courriel : pas à ce passage.');
  // Le jour est noté avant l'envoi et publié avec la veille : si la publication échoue, rien ne part ; si elle réussit, rien ne part deux fois.
  if (new Date(maintenant).getUTCHours() >= HEURE_COURRIEL) await noter({ jour: plan.jour, essais: (courrier.jour === plan.jour ? courrier.essais || 0 : 0) + 1, etat: 'confié à l’envoi' });
  await signaler('courriel');
  console.log('Courriel : il partira une fois la veille publiée.');
}

/* ---------- Envoi, après la publication ---------- */
const note = async () => (await lire('courriel.json', {}).catch(() => ({}))) || {};
const noter = n => fs.writeFile(path.join(SORTIE, 'courriel.json'), JSON.stringify(n) + '\n', 'utf8');
// Transmet un « oui » aux étapes suivantes du passage GitHub.
const signaler = async nom => { if (process.env.GITHUB_OUTPUT) await fs.appendFile(process.env.GITHUB_OUTPUT, nom + '=oui\n', 'utf8'); };
async function expedier() {
  let etat, rate = false;
  try {
    const { GW, sources } = await charger(), veille = await lire('veille.json', null); if (!veille) throw new Error();
    etat = await envoyer(courriel(veille, GW, sources), veille.genere);
  } catch (e) { rate = true; etat = 'échec : ' + (e.public || 'envoi impossible'); }
  console.log('Courriel : ' + etat);
  const n = await note();
  // La note n'est réécrite que si rien n'est parti. « rate » autorise un nouvel essai ; un réglage absent n'en appelle aucun.
  if (!etat.startsWith('envoyé') && n.jour === new Date().toISOString().slice(0, 10)) { await noter(rate ? { ...n, etat, rate } : { ...n, etat }); await signaler('rate'); }
}
// GEOWATCH_ESSAI : permet de charger ce fichier pour le tester sans lancer de collecte.
if (!process.env.GEOWATCH_ESSAI) ((process.argv || [])[2] === 'envoyer' ? expedier() : principal()).then(() => process.exit(0), e => { console.error('ÉCHEC : ' + e.message); process.exit(1); });
