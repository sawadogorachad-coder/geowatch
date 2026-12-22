/* ==========================================================================
   GéoWatch — APPLICATION
   Charge les trois fichiers préparés à l'avance, puis affiche les pages.
   Aucune collecte n'a lieu dans le navigateur : tout est prêt à l'ouverture.
   ========================================================================== */
(function () {
  'use strict';
  const G = window.GW, JOUR = GW.JOUR, HEURE = GW.HEURE;
  const $ = s => document.querySelector(s);
  const S = {}; GW_SOURCES.forEach(s => S[s.id] = s);
  const A = window.GWApp = { pages: {}, S, veille: null, stats: null, dossiers: null, groupes: [], avant: 0 };

  /* ---------- OUTILS D'AFFICHAGE ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const lien = u => /^https?:\/\//i.test(u || '') ? esc(u) : '#';                 // jamais d'adresse « javascript: »
  const i = n => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const nb = n => Number(n || 0).toLocaleString('fr-FR');
  const TZ = { timeZone: 'Africa/Ouagadougou' };
  const jourCourt = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...TZ });
  const jourLong = d => new Date(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', ...TZ });
  const dateFr = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', ...TZ });
  const heure = d => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', ...TZ }).replace(':', ' h ').replace(/^0/, '');
  const quand = d => { const j = GW.jourDe(d), auj = GW.jourDe(Date.now()), hier = GW.jourDe(Date.now() - JOUR); return j === auj ? heure(d) : j === hier ? 'hier, ' + heure(d) : jourCourt(d) + ', ' + heure(d); };
  const maj = s => s ? s[0].toUpperCase() + s.slice(1) : '';
  const pluriel = (n, un, des) => nb(n) + ' ' + (n > 1 ? des : un);
  const titre = x => x.f || x.t;
  const nomSource = x => (S[x.s] || {}).nom || x.s;
  const nomPays = c => (GW.PAYS[c] || {}).nom || c;
  function annoncer(t) { const a = $('#annonce'); a.textContent = t; a.classList.add('la'); clearTimeout(annoncer.t); annoncer.t = setTimeout(() => a.classList.remove('la'), 2600); }
  function niv(l) { const t = GW.NIVEAUX[l]; return l ? `<span class="niv niv${l}">${t}</span>` : ''; }
  /* Espaces insécables avant ; : ? ! et à l'intérieur des guillemets, pour qu'aucun signe ne parte seul à la ligne. */
  function typo(el) { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) if (/ [;:?!»]|« /.test(n.data)) n.data = n.data.replace(/ (?=[;:?!»])/g, '\u00a0').replace(/« /g, '«\u00a0'); }
  const vide = t => `<p class="vide">${t}</p>`;
  function telecharger(nom, contenu, type) { const u = URL.createObjectURL(new Blob(['\ufeff', contenu], { type })), a = document.createElement('a'); a.href = u; a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); }
  // Certains navigateurs interdisent la mémoire locale : le site doit alors fonctionner quand même.
  const memo = { lire(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } } };
  Object.assign(A, { $, esc, lien, i, nb, jourCourt, jourLong, dateFr, heure, quand, maj, pluriel, titre, nomSource, nomPays, annoncer, niv, vide, telecharger, memo, typo });

  /* ---------- DONNÉES ---------- */
  const avance = window.GW_AVANCE || {};
  async function json(nom) { const p = avance[nom]; delete avance[nom]; const r = p && await p || await fetch('data/generated/' + nom, { cache: 'no-cache' }); if (!r.ok) throw new Error(nom + ' : ' + r.status); return r.json(); }
  async function charger() {
    const [v, s, d] = await Promise.allSettled([json('veille.json'), json('stats-history.json'), json('dossiers.json')]);
    if (v.status === 'fulfilled') { poser(v.value); A.partiel = false; }
    if (s.status === 'fulfilled') A.stats = s.value;
    if (d.status === 'fulfilled') A.dossiers = d.value;
    A.controle = Date.now();
  }
  function poser(v) { v.items.forEach(x => { x.ms = Date.parse(x.d); }); A.veille = v; A.groupes = grouper(v.items); }
  /* À l'ouverture, un extrait léger suffit à l'accueil et aux alertes ; la liste entière, six fois plus lourde, arrive ensuite.
     A.entiere se résout quand elle est là ; si elle ne vient pas, A.partiel reste vrai et les pages concernées le disent. */
  A.entiere = Promise.resolve();
  async function ouvrir() {
    const [a, s, d] = await Promise.allSettled([json('accueil.json'), json('stats-history.json'), json('dossiers.json')]);
    if (s.status === 'fulfilled') A.stats = s.value; if (d.status === 'fulfilled') A.dossiers = d.value; A.controle = Date.now();
    if (a.status !== 'fulfilled') { try { poser(await json('veille.json')); } catch (e) { console.error(e); } return; }
    poser(a.value); A.partiel = true;
    A.entiere = json('veille.json').catch(() => new Promise(r => setTimeout(r, 4000)).then(() => json('veille.json'))).then(v => { if (A.partiel) { poser(v); A.partiel = false; } }).catch(e => { console.error(e); A.panne = true; });
  }
  const enAttente = () => A.panne ? 'La liste complète des dépêches n’a pas pu être chargée. Vérifie la connexion, puis recharge la page.' : 'Chargement de toutes les dépêches…';
  /* Une ligne par fait : la dépêche la plus sûre représente les autres. */
  const rangCote = c => 'EDCBA'.indexOf(c);
  function grouper(items) {
    const m = new Map(); items.forEach(x => { const k = x.k || x.id; if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
    return [...m.values()].map(l => {
      const v = x => (x.l || 0) * 100 + rangCote((S[x.s] || {}).cote) * 10 + ((S[x.s] || {}).langue === 'fr' ? 6 : 0);
      const tri = l.slice().sort((a, b) => v(b) - v(a) || b.ms - a.ms);
      return { tete: tri[0], autres: tri.slice(1), n: new Set(l.map(x => x.s)).size, ms: Math.max(...l.map(x => x.ms)), l: Math.max(...l.map(x => x.l || 0)) };
    }).sort((a, b) => b.ms - a.ms);
  }
  /* Le lieu dont parle une dépêche : le pays du conflit s'il est cité, sinon le premier pays nommé. */
  const TERRE = { c_aes: ['BF', 'ML', 'NE'], c_iran_il: ['IR', 'IL'], c_ukr: ['UA'], c_gaza: ['PS', 'LB', 'IL'], c_sdn: ['SD'], c_cod: ['CD'], c_yem: ['YE'], c_syr: ['SY'], c_tai: ['TW'], c_kor: ['KP', 'KR'] };
  const lieu = x => { const T = TERRE[x.c[0]], dans = T ? x.p.filter(p => T.includes(p)) : []; return dans.length ? dans.slice(0, 3).join() : x.p[0] || x.c[0] || ''; };
  const nomLieu = x => { const l = lieu(x); return GW.CONFLIT[l] ? GW.CONFLIT[l].court : l ? nomPays(l.split(',')[0]) : 'Monde'; };
  const estAES = x => x.c.includes('c_aes') || x.p.some(p => GW.AES.includes(p));
  Object.assign(A, { grouper, estAES, lieu });

  /* ---------- DÉPÊCHES ---------- */
  function ligne(g, o = {}) {
    const x = g.tete, s = S[x.s] || {};
    const bouts = [];
    const neuf = A.avant && g.ms > A.avant ? '<span class="neuf">Nouveau</span>' : '';
    if (g.l && !o.jalon) bouts.push(niv(g.l));
    if (!o.jalon) bouts.push(neuf);
    bouts.push(`<span>${esc(s.nom || x.s)}</span>`, `<span class="cote" title="Fiabilité de la source, de A (référence) à D (média d’État engagé)">${s.cote || '?'}</span>`);
    const date = `<time datetime="${x.d}">${x.i ? 'date non fournie' : quand(x.ms)}</time>`;
    if (!o.jalon) bouts.push(date);
    if (x.p.length && !o.jalon) bouts.push(`<span>${x.p.slice(0, 3).map(nomPays).join(', ')}</span>`);
    if (x.h && !o.court) bouts.push(`<span>${GW.THEME[x.h].label}</span>`);
    if (x.f) bouts.push(`<span title="Titre original : ${esc(x.t)}">titre traduit</span>`);
    const autres = g.autres.length ? `<details><summary>${g.n > 1 ? pluriel(g.n, 'source en parle', 'sources en parlent') : 'Autres dépêches de la même source'}</summary><ul class="reprises">${g.autres.slice(0, 14).map(y => `<li><a href="${lien(y.u)}" target="_blank" rel="noopener noreferrer">${esc(titre(y))}</a> <span class="discret">${esc(nomSource(y))}, ${quand(y.ms)}</span></li>`).join('')}${g.autres.length > 14 ? `<li class="discret">… et ${g.autres.length - 14} autres.</li>` : ''}</ul></details>` : '';
    const rs = o.resume && x.r && s.langue === 'fr' ? GW.sansTitre(x.r, x.t) : '', resume = rs ? `<p class="resume">${esc(rs)}</p>` : '';
    if (o.jalon) return `<p class="jalon" id="ancre">${niv(g.l)}${date}${neuf}</p><a class="titre" href="${lien(x.u)}" target="_blank" rel="noopener noreferrer">${esc(titre(x))}</a><p class="petit">${motif(g)}</p><div class="meta">${bouts.join('')}${g.n > 1 ? `<span>${g.n} sources en parlent</span>` : ''}</div>`;
    return `<li data-v="${lieu(x)}"><a class="titre" href="${lien(x.u)}" target="_blank" rel="noopener noreferrer">${esc(titre(x))}</a>${resume}<div class="meta">${bouts.join('')}</div>${o.motif ? `<p class="petit">${motif(g)}</p>` : ''}${autres}</li>`;
  }
  const liste = (l, o, rien) => l.length ? `<ul class="depeches">${l.map(g => ligne(g, o)).join('')}</ul>` : vide(rien || 'Aucune dépêche ne correspond.');
  /* Dit en clair pourquoi une dépêche est devenue une alerte. */
  function motif(g) {
    const x = g.tete, p = GW.proximite(x.p, []);   // le lieu se juge sur les pays seuls
    const ou = p === 4 ? 'au Burkina Faso' : p === 3 ? 'dans l’AES' : p === 2 ? 'dans un pays frontalier du Burkina Faso' : x.c.includes('c_aes') ? 'en lien avec la crise du Sahel' : x.c.length ? 'dans un conflit suivi' : 'dans le voisinage de l’AES';
    return `${GW.TYPE[x.y] ? GW.TYPE[x.y].label : 'Événement'} ${ou}${g.n > 1 ? '' : ', une seule source pour l’instant'}.`;
  }
  Object.assign(A, { ligne, liste, motif });

  /* ---------- EN-TÊTE DE PAGE, ET DATE DU RELEVÉ DANS LE BANDEAU ---------- */
  function fraicheur() {
    const z = $('#releve'); if (!A.veille) { z.textContent = ''; return; }
    const g = Date.parse(A.veille.genere), h = (Date.now() - g) / HEURE; z.dataset.etat = h < 18 ? 'frais' : 'vieux';
    z.innerHTML = `<b>Relevé : ${quand(g)}</b> &nbsp; ${h < 18 ? `<span>${A.veille.sources.repond} sources sur ${A.veille.sources.total} ont répondu</span>` : 'la collecte est en retard'}`;
  }
  A.entete = (h, p, droite) => `<div class="entete"><div><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}</div>${droite || ''}</div>`;

  /* ---------- SYNTHÈSE RÉDIGÉE : on la découpe pour la rendre lisible, sans en changer un mot ---------- */
  // Seule une suite (1), (2), (3)… fait une liste : « missiles balistiques (12) » reste dans sa phrase.
  const numerotes = t => { const s = String(t), c = []; for (const m of s.matchAll(/\((\d{1,2})\)/g)) if (+m[1] === c.length + 1) c.push([m.index, m.index + m[0].length]); return c.length > 1 ? { intro: s.slice(0, c[0][0]).trim(), l: c.map((p, k) => maj(s.slice(p[1], c[k + 1] ? c[k + 1][0] : undefined).trim().replace(/\s*;\s*$/, ''))) } : null; };
  A.enListe = (t, tag = 'ul') => { const n = numerotes(t); return n ? `${n.intro ? `<p>${esc(n.intro)}</p>` : ''}<${tag}>${n.l.map(x => `<li>${esc(x)}</li>`).join('')}</${tag}>` : `<p>${esc(t)}</p>`; };
  A.synthese = function () {
    const t = A.dossiers && A.dossiers.syntheseExecutive; if (!t) return null;
    const seg = String(t).split(/(?=Priorité \d+\s*:|Effets? croisés?\s*:|Points? de vigilance\s*:)/).map(s => s.trim()).filter(Boolean);
    const pri = seg.filter(s => /^Priorité \d/.test(s)).map(s => maj(s.replace(/^Priorité \d+\s*:\s*/, ''))); if (pri.length < 2) return { brut: t };
    const autre = re => seg.filter(s => re.test(s)).map(s => s.replace(/^[^:]+:\s*/, '')).join(' ');
    return { pri, croise: autre(/^Effet/), vigilance: autre(/^Point/) };
  };

  /* ---------- LE GLOBE ET LES TEXTES ---------- */
  const O = window.GWGlobe, large = () => matchMedia('(min-width:1080px)').matches;
  /* « ML,BF » ou « c_yem » : ce que le globe doit montrer. */
  function repere(cle) {
    if (!cle) return null; const k = GW.CONFLIT[cle]; if (k) return { cle, codes: TERRE[cle] || [], lo: k.lng, la: k.lat, nom: k.court };
    const codes = cle.split(',').filter(c => GW.PAYS[c]); if (!codes.length) return null; const p = GW.PAYS[codes[0]]; return { cle, codes, lo: p.lng, la: p.lat, nom: codes.slice(0, 2).map(nomPays).join(', ') };
  }
  A.viser = cle => { const r = repere(cle); if (r && O.pret()) O.viser(r); return r; };
  let pose = null;
  function poserGlobe(net) {
    if (!O.pret()) return; const p = document.body.dataset.page, L = innerWidth, H = innerHeight, v = $('#vue'), sc = $('.scene');
    if (p === 'carte') return O.poser({ a: 0, k: 0 }, net);
    if (!large() && L > 760 && sc) { const r = Math.min(L * .43 / 2.36, (H - 122) / 2 - 12, 230); return O.poser({ x: parseFloat(getComputedStyle(v).paddingLeft) + r + 4, y: 64 + 18 + r, r, a: 1, k: 1 }, true); }   // fenêtre moyenne : le globe à gauche, l'alerte à droite
    if (!large()) { const r = Math.min(L * .36, 168); document.documentElement.style.setProperty('--globe-h', Math.round(2 * r + 44) + 'px'); return O.poser(sc ? { x: r + 26, y: 64 + r + 14, r, a: 1, k: 1 } : { a: 0, k: 0 }, true); }
    /* Rangé : dans la marge gauche, sous le titre de la page. */
    const e = v.querySelector('.entete, .partie>header'), marge = parseFloat(getComputedStyle(v).paddingLeft), col = e ? e.offsetWidth : L * .24, bas = H - 58, haut = sc ? 190 : e ? 86 + e.offsetHeight + 22 : 200, rr = Math.max(52, Math.min(col * .56, (bas - haut) / 2 - 10)), range = { x: marge + Math.min(col * .47, rr + 24), y: Math.max(haut + rr, bas - rr - 26), r: rr, a: bas - haut < 96 ? 0 : 1, k: 0 };
    if (!sc) return O.poser(range, net);
    /* En scène : entre les deux colonnes de texte, puis il se range à mesure que l'on descend. */
    const g = $('.sc-g').getBoundingClientRect(), d = $('.sc-d').getBoundingClientRect(), hs = sc.offsetHeight, r = Math.min((d.left - g.right - 104) / 2.24, hs / 2 - 4), libre = d.left - g.right - 2.24 * r;
    const scene = { x: g.right + Math.max(56, libre * .5) + r, y: 64 + hs / 2, r, a: 1, k: 1 }, t = Math.max(0, Math.min(1, scrollY / (hs * .72))), m = t * t * (3 - 2 * t), o = {};
    for (const n in scene) o[n] = scene[n] + (range[n] - scene[n]) * m; o.k = Math.max(0, 1 - 2.4 * t);
    /* Un titre qui passe devant le globe l'emporte : le globe s'efface, puis revient. */
    if (t > .5) { let gene = 0; v.querySelectorAll('.partie>header').forEach(h => { const q = h.getBoundingClientRect(); gene = Math.max(gene, Math.min(1, (Math.min(q.bottom, range.y + rr) - Math.max(q.top, range.y - rr)) / 60)); }); o.a = 1 - .88 * Math.max(0, gene); }
    O.poser(o, net);
  }
  /* Teintes et anneaux : les mêmes mesures, et les mêmes paliers, que sur la page Carte. */
  const PALIERS = [5, 20, 60, 150, 400], rang = n => !n ? 0 : 1 + PALIERS.filter(s => n >= s).length;
  const semaine = () => GW.periode(A.stats.jours, GW.jourDe(Date.parse(A.stats.genere) - JOUR), 7);
  function chargerGlobe() {
    if (!A.stats) return; const J = A.stats.jours, js = semaine(), t = {}; GW.LISTE_PAYS.forEach(p => { t[p.code] = rang(GW.somme(J, js, d => d.p[p.code])); });
    const c = GW.CONFLITS.map(k => ({ id: k.id, lo: k.lng, la: k.lat, n: GW.somme(J, js, d => d.c[k.id]), nom: k.court })), max = Math.max(1, ...c.map(k => k.n));
    O.lirePays = p => { if (!GW.PAYS[p]) return null; const n = GW.somme(J, js, d => d.p[p]); return `${nomPays(p)}\n${n ? pluriel(n, 'article', 'articles') + ' en sept jours' : 'aucun article en sept jours'}`; };
    O.donnees(t, c.map(k => ({ ...k, f: Math.sqrt(k.n / max), b: `${k.nom}\n${pluriel(k.n, 'article', 'articles')} en sept jours` })));
  }
  const pct = x => (x * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + ' %';
  /* Part d'un sujet dans les articles de chaque jour, pour la couronne et sa légende. */
  function partParJour(f) {
    const J = A.stats.jours, auj = GW.jourDe(Date.parse(A.stats.genere)), js = Object.keys(J).sort().filter(j => j < auj && J[j].t).slice(-30), l = js.map(j => ({ j, n: f(J[j]) || 0, p: (f(J[j]) || 0) / J[j].t, partiel: J[j].m >= 3 })), max = Math.max(...l.map(x => x.p), 1e-9), lit = j => jourCourt(j + 'T12:00Z');
    const S = q => { const t = q.reduce((s, x) => s + J[x.j].t, 0); return t ? q.reduce((s, x) => s + x.n, 0) / t : 0; }, s7 = l.slice(-7), s14 = l.slice(-14, -7);
    return { l: l.map(x => ({ ...x, v: x.p / max, b: `${maj(jourLong(x.j + 'T12:00Z'))}\n${pluriel(x.n, 'article', 'articles')}, soit ${pct(x.p)} du jour${x.partiel ? '\nCollecte incomplète ce jour-là' : ''}` })), debut: lit(js[0]), fin: lit(js[js.length - 1]), haut: l.reduce((a, b) => b.p > a.p ? b : a), part: S(s7), avant: S(s14), n: s7.reduce((s, x) => s + x.n, 0), n0: s14.reduce((s, x) => s + x.n, 0) };
  }

  /* ---------- PAGE : SITUATION ---------- */
  let visite1 = null;
  A.pages[''] = { titre: 'Situation', fin() { if (visite1) visite1(); visite1 = null; O.relier(null); }, rendre(v) {
    const mnt = Date.parse(A.veille ? A.veille.genere : Date.now());
    const rec = h => A.groupes.filter(g => mnt - g.ms <= h * HEURE);
    const al = rec(48).filter(g => g.l).sort((a, b) => b.l - a.l || GW.proximite(b.tete.p, b.tete.c) - GW.proximite(a.tete.p, a.tete.c) || b.ms - a.ms), pris = new Set();
    const parConflit = {}, alertes = al.filter(g => { const c = g.tete.c[0]; return !c || (parConflit[c] = (parConflit[c] || 0) + 1) <= 2; }).slice(0, 6);   // deux alertes au plus par conflit, pour garder une vue d'ensemble
    alertes.forEach(g => pris.add(g));
    const poids = g => (g.tete.c.includes('c_aes') ? 3 : 0) + Math.min(g.n, 5) + g.l * 2 - (mnt - g.ms) / HEURE / 8;
    const aes = rec(48).filter(g => !pris.has(g) && estAES(g.tete)).sort((a, b) => poids(b) - poids(a)).slice(0, 11); aes.forEach(g => pris.add(g));
    const monde = rec(36).filter(g => !pris.has(g) && g.n >= 3 && !estAES(g.tete)).sort((a, b) => b.n - a.n).slice(0, 9);
    const s = A.synthese(), neufs = () => { const n = A.avant ? A.groupes.filter(g => g.ms > A.avant && estAES(g.tete)).length : 0; return n ? `${pluriel(n, 'fait nouveau concerne', 'faits nouveaux concernent')} l’AES depuis ta dernière visite.` : ''; };
    const J = A.stats && A.stats.jours, theatres = J ? GW.CONFLITS.map(c => [c, GW.somme(J, semaine(), d => d.c[c.id])]).sort((a, b) => b[1] - a[1]) : [];
    const partie = (h, p, corps) => `<section class="partie"><header><h2>${h}</h2>${p ? `<p>${p}</p>` : ''}</header><div>${corps}</div></section>`;
    v.innerHTML = `<h1 class="hors-vue">Situation du ${jourLong(Date.now())}</h1><section class="scene" aria-label="Alertes et conflits suivis">
      <div class="sc-g lit"><div class="une" id="une">${alertes.length ? '' : vide('Aucune alerte sur les dernières 48 heures.')}</div>
        <div><div class="fil-tete"><h2>Alertes sur 48 heures</h2>${alertes.length > 1 ? `<button type="button" id="b-pause"></button>` : ''}<a href="#/alertes">Toute la semaine</a></div><ol class="fil">${alertes.map((g, k) => `<li><button type="button" data-k="${k}"><i class="n n${g.l}"></i><span>${esc(nomLieu(g.tete))}</span><span>${esc(titre(g.tete))}</span></button></li>`).join('')}</ol></div></div>
      <a class="suite" href="#suite">Priorités, AES et monde</a>
      <div class="sc-d"><h2>Conflits, articles en 7 jours</h2><ul class="theatres">${theatres.map(([c, n]) => `<li><button type="button" data-c="${c.id}" aria-pressed="false"><span>${esc(c.court)}</span><b>${nb(n)}</b></button></li>`).join('')}</ul><div class="sujet" id="sujet"></div></div></section>
      <div class="parties"><section class="partie"><header><h2>${maj(jourLong(Date.now()))}</h2><p id="neufs">${A.partiel ? '' : neufs()}</p></header><p class="enonce">${enonce()}</p></section>`
      + partie('Priorités de la semaine', A.dossiers ? `Synthèse rédigée le ${dateFr(A.dossiers.generatedAt)}.` : '', !s ? vide('La synthèse n’est pas disponible.') : s.brut ? `<p>${esc(s.brut)}</p>` : `<ol class="priorites">${s.pri.map(p => `<li>${couper(p)}</li>`).join('')}</ol><div class="annexes">${s.vigilance ? `<details><summary>Points de vigilance</summary><div class="texte petit">${A.enListe(s.vigilance)}</div></details>` : ''}${s.croise ? `<details><summary>Effet croisé pour l’AES</summary><p class="petit">${esc(maj(s.croise))}</p></details>` : ''}</div>`)
      + partie('Burkina Faso et AES', 'Relevé automatique des dernières 48 heures. <a href="#/depeches?sujet=aes">Toutes les dépêches</a>', `<div class="deux">${liste(aes, {}, 'Aucune dépêche relevée sur les dernières 48 heures.')}</div>`)
      + partie('Ce dont parlent le plus de sources, hors AES', 'Relevé automatique des dernières 36 heures.', `<div class="deux">${liste(monde, { court: 1 }, 'Aucun fait n’est repris par au moins trois sources.')}</div>`) + '</div>';
    v.querySelector('.suite').onclick = e => { e.preventDefault(); v.querySelector('.parties').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
    if (A.partiel) A.entiere.then(() => { const z = $('#neufs'); if (z && !A.partiel) z.textContent = neufs(); });
    scene(v, alertes);
  } };
  /* Le relevé de la veille, dit en une phrase plutôt qu'en tuiles. */
  function enonce() {
    if (!A.stats) return ''; const J = A.stats.jours, auj = GW.jourDe(Date.parse(A.stats.genere)), pleins = Object.keys(J).sort().filter(j => j < auj); if (pleins.length < 8) return 'Les relevés sont trop récents pour être comparés.';
    const h = J[pleins[pleins.length - 1]], sem = pleins.slice(-8, -1).map(j => J[j]), T = sem.reduce((s, d) => s + d.t, 0), moy = Math.round(T / 7), p = h.bf / h.t, p0 = sem.reduce((s, d) => s + d.bf, 0) / T, chaud = GW.CONFLITS.map(c => [c, h.c[c.id] || 0]).sort((a, b) => b[1] - a[1])[0], s7 = A.groupes.filter(g => g.l >= 2).length, der = pleins[pleins.length - 1], qd = der === GW.jourDe(Date.now() - JOUR) ? 'hier' : 'le ' + jourLong(der + 'T12:00Z'), change = (A.stats.ruptures || []).some(r => pleins.slice(-8).includes(r.d));
    const e = p / p0 - 1, place = `Le Burkina Faso y occupe <b>${pct(p)}</b>, ${Math.abs(e) < .1 ? `une part presque inchangée par rapport à la semaine d’avant (${pct(p0)})` : e > 0 ? `davantage que la semaine d’avant (${pct(p0)})` : `moins que la semaine d’avant (${pct(p0)})`}`;
    return `L’agent a relevé <b>${nb(h.t)}</b> articles ${qd}, quand la semaine précédente en comptait ${nb(moy)} par jour${change ? ' ; la liste des sources a toutefois changé entre-temps, si bien que ces deux volumes se comparent avec prudence' : ''}. ${place}, tandis que <a href="#/dossiers/${chaud[0].id}">${esc(chaud[0].court)}</a> était ce jour-là le conflit le plus couvert, avec ${pluriel(chaud[1], 'article', 'articles')}. En sept jours, <a href="#/alertes?niveau=2&zone=tout">${pluriel(s7, 'alerte élevée ou critique', 'alertes élevées ou critiques')}</a> ${s7 > 1 ? 'ont' : 'a'} été signalée${s7 > 1 ? 's' : ''}.`;
  }
  /* La visite : une alerte à la fois. Le globe tourne vers le lieu, la couronne et la colonne de droite suivent. */
  function scene(v, alertes) {
    const DUREE = 11000, g = $('.sc-g'), une = $('#une'), pause = $('#b-pause'), calme = matchMedia('(prefers-reduced-motion: reduce)').matches; let k = 0, tours = 0, joue = alertes.length > 1 && !calme, reste = DUREE, avant = performance.now(), minuteur;
    g.style.setProperty('--duree', DUREE + 'ms');
    const sujet = o => {
      v.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c === o.c))); const z = $('#sujet'); if (!A.stats) return; const P = partParJour(o.f); O.couronne(P);
      const e = P.n0 >= 12 && P.avant ? P.part / P.avant - 1 : null;
      z.innerHTML = `<b class="num">${pct(P.part)}</b><p>des articles de la semaine portent sur ${o.c ? 'le dossier ' : ''}<a href="${o.url}">${esc(o.nom)}</a>${e === null ? '' : Math.abs(e) < .1 ? ', une part stable' : `, une part en ${e > 0 ? 'hausse' : 'baisse'} de ${Math.round(Math.abs(e) * 100)} %`}.</p><p class="discret">La couronne montre cette part jour par jour ; son maximum date du ${jourCourt(P.haut.j + 'T12:00Z')} (${pct(P.haut.p)}). La teinte d’un pays indique combien d’articles le citent.</p>`; typo(z);
    };
    const conflit = id => { A.viser(id); sujet({ c: id, nom: GW.CONFLIT[id].court, url: '#/dossiers/' + id, f: d => d.c[id] }); };
    const pays = p => sujet({ nom: nomPays(p), url: '#/depeches?sujet=p' + p, f: d => d.p[p] });
    function montrer(n, geste) {
      k = n; g.classList.remove('lache'); const x = alertes[k].tete, l = lieu(x); une.innerHTML = ligne(alertes[k], { jalon: 1, court: 1 }); typo(une); une.classList.remove('change'); void une.offsetWidth; une.classList.add('change');
      v.querySelectorAll('.fil button').forEach((b, q) => q === k ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); O.relier($('#ancre')); A.viser(l);
      const c = x.c[0] || (estAES(x) ? 'c_aes' : ''); if (c) sujet({ c, nom: GW.CONFLIT[c].court, url: '#/dossiers/' + c, f: d => d.c[c] }); else if (GW.PAYS[l.split(',')[0]]) pays(l.split(',')[0]);
      if (geste) lire(false); reste = DUREE; avant = performance.now();
    }
    const etiquette = () => { g.classList.toggle('lit', joue); if (pause) { pause.innerHTML = i(joue ? 'pause' : 'lire'); pause.title = joue ? 'Arrêter le défilement des alertes' : 'Faire défiler les alertes'; pause.setAttribute('aria-label', pause.title); } };
    function lire(o) { joue = o; tours = 0; reste = DUREE; avant = performance.now(); etiquette(); }
    /* La lecture attend que l'on ait fini : souris posée sur le texte, clavier dans la colonne, page masquée ou défilée. */
    const tenu = () => document.hidden || g.matches(':hover') || g.contains(document.activeElement) && document.activeElement.matches(':focus-visible') || scrollY > 160;
    minuteur = setInterval(() => { const t = performance.now(), h = tenu(); g.classList.toggle('tenu', h); if (joue && !h) { reste -= t - avant; if (reste <= 0) { montrer((k + 1) % alertes.length); if (++tours >= 8) lire(false); } } avant = t; }, 200);
    visite1 = () => clearInterval(minuteur);
    v.querySelectorAll('.fil button').forEach(b => b.onclick = () => montrer(+b.dataset.k, true)); if (pause) pause.onclick = () => { lire(!joue); if (joue && !v.querySelector('.fil [aria-current]')) montrer(k); };
    const quitter = () => { lire(false); g.classList.add('lache'); O.relier(null); v.querySelectorAll('.fil [aria-current]').forEach(b => b.removeAttribute('aria-current')); }, choisir = id => { quitter(); conflit(id); };
    O.surPays = p => { if (!GW.PAYS[p] || !A.stats) return; quitter(); A.viser(p); pays(p); };
    v.querySelectorAll('[data-c]').forEach(b => b.onclick = () => choisir(b.dataset.c)); O.surMarque = choisir;
    etiquette(); if (alertes.length) montrer(0); else if (A.stats) conflit('c_aes');
  }
  /* Première phrase visible, le reste au clic. */
  function couper(t) {
    let p = 0, k = -1; for (let n = 0; n < t.length - 25 && n < 280; n++) { if (t[n] === '(') p++; else if (t[n] === ')') p--; else if (!p && n > 30 && /[.;]/.test(t[n]) && /\s/.test(t[n + 1])) { k = n; break; } }   // jamais de coupure au milieu d'une parenthèse
    const m = k > 0 && [0, t.slice(0, k + 1), t.slice(k + 2).trim()]; return m ? `${esc(m[1].replace(/;$/, '.'))}<details><summary>Lire la suite</summary><p class="petit">${esc(maj(m[2]))}</p></details>` : esc(t);
  }

  /* ---------- PAGE : ALERTES ---------- */
  A.pages.alertes = { titre: 'Alertes', rendre(v, arg, q) {
    const f = { n: q.get('niveau') || '1', z: q.get('zone') || 'tout' };
    const dans = g => f.z === 'tout' || (f.z === 'aes' ? estAES(g.tete) : f.z === 'voisins' ? g.tete.p.some(p => GW.VOISINS.includes(p)) && !estAES(g.tete) : !estAES(g.tete) && !g.tete.p.some(p => GW.VOISINS.includes(p)));
    const tous = A.groupes.filter(g => g.l), l = tous.filter(g => g.l >= +f.n && dans(g)), parJour = {};
    l.forEach(g => { const j = GW.jourDe(g.tete.ms); (parJour[j] = parJour[j] || []).push(g); });
    const c = (nom, val, choix) => `<div class="choix" role="group" aria-label="${nom === 'n' ? 'Niveau' : 'Zone'}">${choix.map(([k, t]) => `<button type="button" data-f="${nom}" data-v="${k}" aria-pressed="${val === k}">${t}</button>`).join('')}</div>`;
    v.innerHTML = A.entete('Alertes', 'Faits graves des sept derniers jours, repérés d’après le titre des dépêches. Chaque niveau dépend de la gravité du fait, de sa proximité avec le Burkina Faso et du nombre de sources ; il baisse quand la source est cotée D. Il indique donc ce qu’il faut lire en premier, sans remplacer la vérification.')
      + `<div class="filtres">${c('n', f.n, [['1', 'Toutes'], ['2', 'Élevées et critiques'], ['3', 'Critiques']])}${c('z', f.z, [['tout', 'Partout'], ['aes', 'AES'], ['voisins', 'Voisinage'], ['monde', 'Monde']])}<button type="button" class="btn droite" id="b-kiosque">${i('ecran')}Afficher en grand écran</button></div>`
      + `<section>${Object.keys(parJour).sort().reverse().map(j => `<h2 class="jour">${maj(jourLong(j + 'T12:00Z'))}</h2>${liste(parJour[j].sort((a, b) => b.l - a.l || b.ms - a.ms), { court: 1, motif: 1 })}`).join('') || vide(tous.length ? 'Aucune alerte ne correspond à ces filtres.' : 'Aucune alerte sur les sept derniers jours.')}</section>`;
    v.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { f[b.dataset.f] = b.dataset.v; A.remplacer(`#/alertes?niveau=${f.n}&zone=${f.z}`); });
    $('#b-kiosque').onclick = kiosque;
  } };
  function kiosque() {
    let l = A.groupes.filter(g => g.l >= 2 && Date.now() - g.ms < 4 * JOUR); if (l.length < 4) l = A.groupes.filter(g => g.l && Date.now() - g.ms < 4 * JOUR); if (!l.length) return annoncer('Aucune alerte à afficher.');
    l = l.sort((a, b) => b.l - a.l || b.ms - a.ms).slice(0, 20);
    const k = document.createElement('div'); k.id = 'kiosque'; k.setAttribute('role', 'dialog'); k.setAttribute('aria-label', 'Alertes en grand écran'); document.body.appendChild(k); let n = 0, minuteur;
    const montrer = () => { const g = l[n], x = g.tete; k.innerHTML = `<header><span>GéoWatch, alertes</span><button type="button">Fermer</button></header><div class="k-corps"><div>${niv(g.l)}</div><p class="k-titre">${esc(titre(x))}</p><p class="k-meta">${esc(nomSource(x))}, ${quand(x.ms)}${g.n > 1 ? `, ${g.n} sources` : ''}. ${motif(g)}</p></div><footer><div class="k-piste"><i style="width:${(n + 1) / l.length * 100}%"></i></div><span>${n + 1} sur ${l.length}</span><span>Flèches pour naviguer, Échap pour quitter</span></footer>`; k.querySelector('button').onclick = fermer; clearInterval(minuteur); minuteur = setInterval(() => { n = (n + 1) % l.length; montrer(); }, 12000); };
    const touche = e => { if (e.key === 'Escape') fermer(); else if (e.key === 'ArrowRight') { n = (n + 1) % l.length; montrer(); } else if (e.key === 'ArrowLeft') { n = (n + l.length - 1) % l.length; montrer(); } };
    const sorti = () => { if (!document.fullscreenElement) fermer(); };
    function fermer() { clearInterval(minuteur); document.removeEventListener('keydown', touche); document.removeEventListener('fullscreenchange', sorti); removeEventListener('hashchange', fermer); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); k.remove(); }
    document.addEventListener('keydown', touche); addEventListener('hashchange', fermer); montrer(); k.querySelector('button').focus();
    if (k.requestFullscreen) k.requestFullscreen().then(() => document.addEventListener('fullscreenchange', sorti), () => {});
  }

  /* ---------- PAGE : DÉPÊCHES ---------- */
  A.pages.depeches = { titre: 'Dépêches', rendre(v, arg, q) {
    const f = { sujet: q.get('sujet') || '', theme: q.get('theme') || '', bloc: q.get('origine') || '', jours: q.get('jours') || '7', q: q.get('q') || '' }; let vus = 40;
    const opt = (val, l) => l.map(([k, t]) => `<option value="${k}"${k === val ? ' selected' : ''}>${esc(t)}</option>`).join('');
    v.innerHTML = A.entete('Dépêches', 'Tout ce qui touche l’AES est gardé sept jours. Pour les autres conflits, tout reste deux jours et demi, puis seulement les faits graves, repris par plusieurs sources ou venus d’une source cotée A. Le reste disparaît au bout d’un à deux jours.')
      + `<form class="filtres" onsubmit="return false"><input type="search" data-f="q" placeholder="Chercher un mot, un lieu, un nom" aria-label="Rechercher" value="${esc(f.q)}">
      <select data-f="sujet" aria-label="Sujet"><option value="">Tous les sujets</option>${opt(f.sujet, [['bf', 'Burkina Faso'], ['aes', 'AES'], ['voisins', 'Voisinage de l’AES']])}<optgroup label="Conflits suivis">${opt(f.sujet, GW.CONFLITS.map(c => [c.id, c.court]))}</optgroup><optgroup label="Zones">${opt(f.sujet, GW.ZONES.map(z => ['z' + z.id, z.label]))}</optgroup>${/^p[A-Z]{2}$/.test(f.sujet) ? `<optgroup label="Pays">${opt(f.sujet, [[f.sujet, nomPays(f.sujet.slice(1))]])}</optgroup>` : ''}</select>
      <select data-f="theme" aria-label="Thème"><option value="">Tous les thèmes</option>${opt(f.theme, GW.THEMES.map(t => [t.code, t.label]))}</select>
      <select data-f="bloc" aria-label="Origine des médias"><option value="">Toutes les origines</option>${opt(f.bloc, Object.entries(GW.BLOCS))}</select>
      <select data-f="jours" aria-label="Période">${opt(f.jours, [['1', 'Dernières 24 heures'], ['3', 'Trois derniers jours'], ['7', 'Sept derniers jours']])}</select></form><section class="bloc" id="liste"></section>`;
    const zone = $('#liste'), mnt = Date.parse(A.veille ? A.veille.genere : Date.now());
    const garde = x => (!f.sujet || (f.sujet === 'bf' ? x.p.includes('BF') : f.sujet === 'aes' ? estAES(x) : f.sujet === 'voisins' ? x.p.some(p => GW.VOISINS.includes(p)) : f.sujet[0] === 'z' ? x.z === +f.sujet.slice(1) : f.sujet[0] === 'p' ? x.p.includes(f.sujet.slice(1)) : x.c.includes(f.sujet)))
      && (!f.theme || x.h === f.theme) && (!f.bloc || (S[x.s] || {}).bloc === f.bloc) && mnt - x.ms <= f.jours * JOUR;
    function dessiner() {
      const mq = GW.norm(f.q).trim().split(' ').filter(Boolean), texte = x => x.q || (x.q = GW.norm(x.t + ' ' + (x.f || '') + ' ' + (x.r || '') + ' ' + nomSource(x)));
      const l = grouper((A.veille ? A.veille.items : []).filter(x => garde(x) && mq.every(m => texte(x).includes(m))));
      zone.innerHTML = `<header><h2>${pluriel(l.length, 'fait', 'faits')}</h2></header>` + liste(l.slice(0, vus), { resume: 1 }, 'Aucune dépêche ne correspond : élargis la période ou retire un filtre.') + (l.length > vus ? `<p style="text-align:center;margin-top:12px"><button type="button" class="btn" id="plus">Afficher la suite</button></p>` : '');
      typo(zone); const p = $('#plus'); if (p) p.onclick = () => { vus += 60; dessiner(); };
    }
    v.querySelectorAll('[data-f]').forEach(e => e.oninput = () => { f[e.dataset.f] = e.value; vus = 40; clearTimeout(e.t); e.t = setTimeout(() => { const u = new URLSearchParams(); if (f.sujet) u.set('sujet', f.sujet); if (f.theme) u.set('theme', f.theme); if (f.bloc) u.set('origine', f.bloc); if (f.jours !== '7') u.set('jours', f.jours); if (f.q) u.set('q', f.q); history.replaceState(null, '', '#/depeches' + (u.size ? '?' + u : '')); dessiner(); }, e.type === 'search' ? 180 : 0); });
    dessiner();
  } };

  /* ---------- PAGE : DOSSIERS ---------- */
  const serie = (id, n) => { if (!A.stats) return []; const J = A.stats.jours, fin = GW.jourDe(Date.parse(A.stats.genere) - JOUR); return GW.periode(J, fin, n).map(j => J[j] ? J[j].c[id] || 0 : 0); };
  A.serie = serie;
  A.courbette = (l, w = 120, h = 30) => { if (!l.some(Boolean)) return ''; const m = Math.max(...l), p = l.map((y, k) => [2 + k * (w - 6) / (l.length - 1), h - 4 - y / m * (h - 8)]); return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${p.map(x => x.map(n => n.toFixed(1)).join(',')).join(' ')}" fill="none" stroke="var(--s1)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${p[p.length - 1][0]}" cy="${p[p.length - 1][1]}" r="3" fill="var(--s1)"/></svg>`; };
  A.pages.dossiers = { titre: 'Dossiers', rendre(v, id) {
    const B = (A.dossiers && A.dossiers.byConflict) || {};
    if (id && GW.CONFLIT[id]) return dossier(v, id, B[id]);
    v.innerHTML = A.entete('Dossiers', 'Dix conflits suivis. Chaque dossier est rédigé, sourcé et réécrit à tour de rôle ; sa date indique quand il l’a été pour la dernière fois.', '')
      + `<ul class="dossiers">${GW.CONFLITS.map(c => { const d = B[c.id], s = serie(c.id, 14); return `<li data-v="${c.id}"><a href="#/dossiers/${c.id}"><h2>${esc(c.nom)}</h2><p>${esc(d ? d.enjeu : 'Dossier non rédigé.')}</p><div class="couv">${A.courbette(s, 190, 34)}${A.stats ? pluriel(s.slice(-7).reduce((a, b) => a + b, 0), 'article', 'articles') + ' en 7 jours' : 'Statistiques indisponibles'}${d ? `<br>Réécrit le ${jourCourt(d.maj)}` : ''}</div></a></li>`; }).join('')}</ul>`;
  } };
  function dossier(v, id, d) {
    const c = GW.CONFLIT[id], F = (window.GW_FICHES || {})[id] || {}, l = A.groupes.filter(g => g.tete.c.includes(id)), s = serie(id, 14), n7 = s.slice(-7).reduce((a, b) => a + b, 0), n0 = s.slice(0, 7).reduce((a, b) => a + b, 0);
    const ul = a => `<ul>${(a || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
    v.innerHTML = `<p class="retour"><a href="#/dossiers">Tous les dossiers</a></p>` + A.entete(esc(c.nom), d ? esc(d.enjeu) : '', `<a class="btn fort" href="#/livrables?type=note&conflit=${id}">${i('document')}En faire une note</a>`)
      + `<div class="grille g21"><div class="pile"><article class="bloc texte">${d ? `<h2>${esc(d.titre)}</h2><p class="petit">Dossier rédigé le ${dateFr(d.maj)}. Niveau de confiance : ${esc(d.confiance)}.</p>
        <h3>Situation</h3>${A.enListe(d.situation)}<h3>Causes</h3><p>${esc(d.causes)}</p><h3>Conséquences pour l’AES</h3><p>${esc(d.consequencesAES)}</p><h3>Scénarios</h3>${ul(d.scenarios)}<h3>À surveiller</h3>${ul(d.surveiller)}<h3>Acteurs</h3>${ul(d.acteurs)}<h3>Sources du dossier</h3>${ul(d.sources)}` : vide(A.dossiers ? 'Ce dossier n’a pas encore été rédigé.' : 'Le dossier n’a pas pu être chargé.')}</article></div>
      <div class="pile"><section class="bloc"><header><h2>Couverture</h2><span class="petit">14 derniers jours</span></header>${A.stats ? `${A.courbette(s, 260, 54) || vide('Aucun article relevé.')}<p class="petit">${pluriel(n7, 'article', 'articles')} sur sept jours, contre ${nb(n0)} la semaine précédente. Ce volume mesure l’attention des médias, pas l’intensité du conflit.</p>` : vide('Les statistiques n’ont pas pu être chargées.')}</section>
      <section class="bloc"><header><h2>Dernières dépêches</h2><a href="#/depeches?sujet=${id}">Toutes</a></header><div id="d-depeches" data-id="${id}">${A.partiel ? vide(enAttente()) : liste(l.slice(0, 8), { court: 1 }, 'Aucune dépêche sur sept jours.')}</div></section>
      <section class="bloc"><h2>Repères</h2>${F.cle ? `<p class="petit" style="margin:6px 0 10px">${esc(F.cle)}</p>` : ''}<ul class="frise">${(F.dates || []).slice().reverse().map(([j, t]) => `<li><time>${j.split('-').reverse().join('/')}</time><span>${esc(t)}</span></li>`).join('')}</ul></section>
      ${F.questions ? `<section class="bloc"><h2>Questions à garder en tête</h2><div class="texte petit">${ul(F.questions)}</div></section>` : ''}</div></div>`;
  }

  /* ---------- PAGE : CARTE (fond Natural Earth intégré au site, projection Equal Earth) ---------- */
  let monde = null, attente = null;
  const chargerMonde = () => attente || (attente = fetch('monde.json').then(r => r.ok ? r.json() : null).then(m => monde = m, () => null).then(m => { if (!m) attente = null; return m; }));
  const projeter = (lo, la) => { const r = Math.PI / 180, l = ((lo - monde.L0 + 540) % 360 - 180) * r, t = Math.asin(Math.sqrt(3) / 2 * Math.sin(la * r)), q = t * t, a = [1.340264, -0.081106, 0.000893, 0.003796]; return [2 * Math.sqrt(3) * l * Math.cos(t) / (3 * (9 * a[3] * q ** 4 + 7 * a[2] * q ** 3 + 3 * a[1] * q + a[0])) * monde.K, -t * (a[3] * q ** 4 + a[2] * q ** 3 + a[1] * q + a[0]) * monde.K]; };
  const CADRES = { monde: ['Monde', -1560, -800, 3140, 1480], afrique: ['Afrique', -435, -480, 1120, 960], sahel: ['Afrique de l’Ouest', -345, -345, 510, 330], orient: ['Moyen-Orient', 90, -560, 660, 440] };
  A.pages.carte = { titre: 'Carte', async rendre(v, arg, q) {
    const mode = q.get('vue') === 'pays' ? 'pays' : 'conflits', cadre = CADRES[q.get('cadre')] ? q.get('cadre') : 'monde', C = CADRES[cadre].slice(), bt = (n, val, l) => `<div class="choix" role="group">${l.map(([k, t]) => `<button type="button" data-${n}="${k}" aria-pressed="${k === val}">${t}</button>`).join('')}</div>`;
    v.innerHTML = A.entete('Carte', mode === 'pays' ? 'Nombre d’articles citant chaque pays sur les sept derniers jours. Les teintes, expliquées sous la carte, mesurent l’attention des médias et non le danger.' : 'Nombre d’articles sur chaque conflit suivi durant les sept derniers jours. Un grand cercle signale une forte couverture médiatique, ce qui n’équivaut pas à une forte violence.')
      + `<div class="filtres">${bt('m', mode, [['conflits', 'Conflits suivis'], ['pays', 'Pays cités']])}${bt('z', cadre, Object.entries(CADRES).map(([k, c]) => [k, c[0]]))}</div><div class="grille carte-g"><section class="bloc" id="carte">${vide('Chargement de la carte…')}</section><section class="bloc" id="c-detail"></section></div>`;
    v.querySelectorAll('[data-m]').forEach(b => b.onclick = () => A.remplacer(`#/carte?vue=${b.dataset.m}&cadre=${cadre}`)); v.querySelectorAll('[data-z]').forEach(b => b.onclick = () => A.remplacer(`#/carte?vue=${mode}&cadre=${b.dataset.z}`));
    if (!monde && !(await chargerMonde())) throw new Error('fond de carte absent');
    const el = $('#carte'); if (!el) return; if (!A.stats) { el.innerHTML = vide('Les statistiques n’ont pas pu être chargées.'); return; }
    /* Le cadre s'élargit à la forme de l'écran ; la marge gagnée à gauche, en mer, reçoit le titre. */
    const F = el.clientWidth / Math.max(200, el.clientHeight), lx = Math.max(C[3], C[4] * F), ly = Math.max(C[4], C[3] / F); C[1] -= (lx - C[3]) * (cadre === 'monde' ? .5 : .72); C[2] -= (ly - C[4]) / 2; C[3] = lx; C[4] = ly;
    const J = A.stats.jours, js = semaine(), [, X, Y, W, H] = C, u = W / Math.max(300, el.clientWidth);   // u : un pixel de l'écran, en unités de la carte
    const dedans = p => p.x > X + 4 * u && p.x < X + W - 4 * u && p.y > Y + 4 * u && p.y < Y + H - 4 * u;
    const pays = {}; GW.LISTE_PAYS.forEach(p => { const n = GW.somme(J, js, d => d.p[p.code]), [x, y] = projeter(p.lng, p.lat); pays[p.code] = { id: p.code, nom: p.nom, n, x, y }; });
    let s = Object.entries(monde.pays).map(([k, d]) => { const p = pays[k]; return `<path d="${d}" fill="var(--${mode === 'pays' ? 'q' + (p ? rang(p.n) : 0) : 'terre'})"${mode === 'pays' && p ? ` class="p" data-id="${k}" data-b="${esc(p.nom + '\n' + pluriel(p.n, 'article', 'articles'))}"` : ''}/>`; }).join('');
    const l = (mode === 'pays' ? Object.values(pays) : GW.CONFLITS.map(c => { const [x, y] = projeter(c.lng, c.lat); return { id: c.id, nom: c.court, n: GW.somme(J, js, d => d.c[c.id]), x, y }; })).filter(p => p.n).sort((a, b) => b.n - a.n), max = Math.max(1, ...l.map(p => p.n)), pris = [];
    /* Un nom ne s'écrit que s'il ne recouvre ni un autre nom ni un cercle. */
    const libre = (x, y, w, h) => { if (x < X || x + w > X + W || y < Y || y + h > Y + H || pris.some(r => x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1])) return false; pris.push([x, y, w, h]); return true; };
    const nom = (p, r) => { const t = mode === 'pays' ? p.nom : `${p.nom} (${nb(p.n)})`, w = t.length * 6.7 * u, h = 15 * u; for (const [x, y, a] of r ? [[p.x + r + 5 * u, p.y - h / 2, 'start'], [p.x - r - 5 * u - w, p.y - h / 2, 'end'], [p.x - w / 2, p.y + r + 2 * u, 'middle'], [p.x - w / 2, p.y - r - h - 2 * u, 'middle']] : [[p.x - w / 2, p.y - h / 2, 'middle'], [p.x - w / 2, p.y - h * 1.5, 'middle'], [p.x - w / 2, p.y + h * .5, 'middle'], [p.x - w / 2, p.y + h * 1.4, 'middle']]) if (libre(x, y, w, h)) return `<text x="${a === 'start' ? x : a === 'end' ? x + w : x + w / 2}" y="${y + h * .78}" text-anchor="${a}" style="font-size:${12.5 * u}px;stroke-width:${3 * u}px"${mode === 'pays' ? ` data-id="${p.id}"` : ''}>${esc(t)}</text>`; return ''; };
    const vus = l.filter(dedans);
    if (mode === 'conflits') { const R = p => (5 + 21 * Math.sqrt(p.n / max)) * u; vus.forEach(p => pris.push([p.x - R(p), p.y - R(p), 2 * R(p), 2 * R(p)])); s += vus.map(p => `<circle class="p" data-id="${p.id}" cx="${p.x}" cy="${p.y}" r="${R(p)}" tabindex="0" role="button" data-b="${esc(p.nom + '\n' + pluriel(p.n, 'article', 'articles'))}" aria-label="${esc(p.nom)}, ${pluriel(p.n, 'article', 'articles')}" stroke-width="${2 * u}"/>`).join('') + vus.map(p => nom(p, R(p))).join(''); }
    else s += vus.slice(0, cadre === 'monde' ? 16 : 40).map(p => nom(p, 0)).join('');
    el.innerHTML = `<svg viewBox="${X} ${Y} ${W} ${H}" class="fond" role="img" aria-label="Carte, ${C[0]}" style="--trait-carte:${.7 * u}px">${s}</svg><div class="pied-carte${cadre === 'monde' ? ' large' : ''}">${mode === 'pays' ? `<div class="echelle"><span>Moins de 5</span>${[1, 2, 3, 4, 5, 6].map(k => `<i style="background:var(--q${k})"></i>`).join('')}<span>400 articles et plus</span></div>` : ''}<p class="petit discret">Fond : Natural Earth. Tracés très simplifiés, sans valeur de position sur les frontières ni sur les territoires contestés.</p></div>`;
    const detail = id => {
      const z = $('#c-detail'), p = l.find(x => x.id === id); z.dataset.id = id || ''; el.querySelectorAll('.p').forEach(e => e.classList.toggle('choisi', e.dataset.id === id));
      if (!p) { z.innerHTML = `<h2>${cadre === 'monde' ? 'Les plus cités' : 'Les plus cités sur cette carte'}</h2><table style="margin-top:6px"><tbody>${vus.slice(0, 12).map(x => `<tr><td><button type="button" class="btn nu" data-d="${x.id}">${esc(x.nom)}</button></td><td class="n">${nb(x.n)}</td></tr>`).join('')}</tbody></table>`; z.querySelectorAll('[data-d]').forEach(b => b.onclick = () => detail(b.dataset.d)); return; }
      if (A.partiel && !A.panne) A.entiere.then(() => { if (z.isConnected && z.dataset.id === id) detail(id); });
      const g = A.groupes.filter(x => mode === 'pays' ? x.tete.p.includes(id) : x.tete.c.includes(id)).sort((a, b) => b.l - a.l || b.n - a.n || b.ms - a.ms).slice(0, 5);
      z.innerHTML = `<header><h2>${esc(p.nom)}</h2><a href="${mode === 'pays' ? '#/depeches?sujet=p' + id : '#/dossiers/' + id}">${mode === 'pays' ? 'Toutes les dépêches' : 'Ouvrir le dossier'}</a></header><p class="petit">${pluriel(p.n, 'article', 'articles')} en sept jours.</p>${A.partiel ? vide(enAttente()) : liste(g, { court: 1 }, 'Aucune dépêche conservée.')}<button type="button" class="btn nu" id="c-retour">Revenir au classement</button>`; $('#c-retour').onclick = () => detail(null);
    };
    el.onclick = e => { const p = e.target.closest('[data-id]'); if (p) detail(p.dataset.id); }; el.onkeydown = e => { const p = e.target.closest('[data-id]'); if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); detail(p.dataset.id); } }; detail(null);
  } };

  /* ---------- PAGE : SOURCES ---------- */
  const panne = e => /403|401/.test(e) ? 'refuse la lecture automatique' : /404|410/.test(e) ? 'adresse du flux introuvable' : /429/.test(e) ? 'limite les visites' : /5\d\d/.test(e) ? 'site en panne' : e || 'ne répond pas';
  A.pages.sources = { titre: 'Sources', rendre(v) {
    const st = A.stats || { genere: new Date().toISOString(), jours: {}, sources: {} }, js = GW.periode(st.jours, GW.jourDe(Date.parse(st.genere || Date.now())), 7);
    const L = GW_SOURCES.map(s => { const x = st.sources[s.id] || {}; return { s, n: GW.somme(st.jours, js, d => (d.s || {})[s.id]), x, muette: !!x.e, vieux: x.d && Date.parse(st.genere) - Date.parse(x.d) > 45 * JOUR }; });
    const f = { q: '', bloc: '', etat: '' }, ok = L.filter(l => !l.muette).length;
    v.innerHTML = A.entete('Sources', `${L.length} flux suivis${A.stats ? `, dont ${ok} ont répondu au dernier relevé` : ''}. La cote de fiabilité est un réglage de la cellule, attribué une fois pour toutes à chaque source : elle ne dit rien de l’exactitude d’un article précis.`)
      + `<form class="filtres" onsubmit="return false"><input type="search" data-f="q" placeholder="Chercher une source" aria-label="Chercher une source"><select data-f="bloc" aria-label="Origine"><option value="">Toutes les origines</option>${Object.entries(GW.BLOCS).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select><select data-f="etat" aria-label="État"><option value="">Tous les états</option><option value="ok">Répondent</option><option value="ko">Muettes</option></select></form>
      <section class="bloc"><div class="defile"><table><thead><tr><th>Source</th><th>Origine</th><th>Cote</th><th class="n">Articles en 7 jours</th><th>Dernier article</th><th>État</th></tr></thead><tbody id="ls"></tbody></table></div></section>
      <section class="bloc" style="margin-top:44px"><h2>À consulter à la main</h2><p class="petit" style="margin:5px 0 10px">Ces sources comptent, mais n’offrent pas de flux lisible par l’agent.</p><p>${GW_SOURCES_MANUELLES.map(s => `<a href="${lien(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.nom)}</a>`).join(', ')}.</p></section>`;
    const dess = () => { const q = GW.norm(f.q).trim(); $('#ls').innerHTML = L.filter(l => (!q || GW.norm(l.s.nom).includes(q)) && (!f.bloc || l.s.bloc === f.bloc) && (!f.etat || (f.etat === 'ko') === l.muette)).sort((a, b) => b.n - a.n).map(({ s, n, x, muette, vieux }) => `<tr><td><a href="${esc(new URL(s.url).origin)}" target="_blank" rel="noopener noreferrer">${esc(s.nom)}</a>${s.etat ? ' <span class="petit discret">média public ou d’État</span>' : ''}</td><td>${GW.BLOCS[s.bloc]}</td><td><span class="cote">${s.cote}</span></td><td class="n">${nb(n)}</td><td>${x.d ? jourCourt(x.d) + (x.d.slice(0, 4) !== String(new Date().getFullYear()) ? ' ' + x.d.slice(0, 4) : '') : ''}</td><td>${muette ? `<span class="niv niv1">Muette</span> <span class="petit">${esc(panne(x.e))}${x.ok ? `, dernière réponse le ${jourCourt(x.ok)}` : ''}</span>` : vieux ? 'Répond, mais ne publie plus' : 'Répond'}</td></tr>`).join('') || `<tr><td colspan="6">Aucune source ne correspond.</td></tr>`; };
    v.querySelectorAll('[data-f]').forEach(e => e.oninput = () => { f[e.dataset.f] = e.value; dess(); }); dess();
  } };

  /* ---------- NAVIGATION ---------- */
  let courante = null;
  function lireAdresse() { const [ch, q] = location.hash.replace(/^#\/?/, '').split('?'); const [p, ...r] = ch.split('/'); let arg = ''; try { arg = decodeURIComponent(r.join('/')); } catch (e) { /* adresse mal recopiée */ } return { p: A.pages[p] ? p : '', arg, q: new URLSearchParams(q || '') }; }
  function afficher(garder) {
    const { p, arg, q } = lireAdresse(), P = A.pages[p], v = $('#vue');
    if (courante && courante.fin) courante.fin(); courante = P; masquerBulle();
    document.title = (P.titre || 'GéoWatch') + ' — GéoWatch';
    document.querySelectorAll('#menu a').forEach(a => a.dataset.p === p ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    document.body.dataset.page = v.dataset.page = p || 'situation'; situer();
    // Une page en panne ne doit jamais emporter les autres.
    const rate = e => { console.error(e); if (courante !== P) return; v.innerHTML = A.entete(P.titre, '', '') + `<div class="avis grave">Cette page n’a pas pu s’afficher (${esc(e.message)}). Les autres restent utilisables.</div>`; };
    // Sans données, on affiche l'erreur seule : écrire « aucune alerte » serait faux.
    try { const r = !A.veille && ['', 'alertes', 'depeches', 'livrables'].includes(p) ? void (v.innerHTML = A.entete(P.titre, '', '')) : A.partiel && ['depeches', 'livrables'].includes(p) ? void (v.innerHTML = A.entete(P.titre, '', '') + `<div>${vide(enAttente())}</div>`) : P.rendre(v, arg, q); if (r && r.then) r.then(() => typo(v), rate); typo(v); const h = v.querySelector('.entete h1'); if (h) h.classList.toggle('long', h.textContent.length > 34); } catch (e) { rate(e); }
    if (!A.veille) v.insertAdjacentHTML(['', 'alertes', 'depeches', 'livrables'].includes(p) ? 'beforeend' : 'afterbegin', `<div class="avis grave" role="alert">${location.protocol === 'file:' ? 'Un double-clic sur le fichier ne suffit pas : le navigateur interdit alors la lecture des données. Ouvre GéoWatch par son adresse en ligne.' : 'La veille n’a pas pu être chargée. Vérifie la connexion, puis recharge la page.'}</div>`);
    if (!garder) { scrollTo(0, 0); v.focus({ preventScroll: true }); }
    if (p === 'dossiers' && GW.CONFLIT[arg]) A.viser(arg); else if (p && !garder && O.pret()) O.repos(-1.5, 12.3); poserGlobe();   // sans sujet précis, le globe revient sur le Burkina Faso
  }
  /* Le trait doré du menu s'arrête sous la page ouverte. */
  function situer() { const a = document.querySelector('#menu [aria-current]'), m = $('#menu'), r = m.firstElementChild; if (!a) return; if (r.scrollWidth > r.clientWidth + 4) r.scrollTo({ left: a.offsetLeft - r.clientWidth / 2 + a.offsetWidth / 2, behavior: 'smooth' }); m.style.setProperty('--ici', (a.offsetLeft + a.offsetWidth / 2 - (r.scrollWidth > r.clientWidth + 4 ? Math.max(0, Math.min(r.scrollWidth - r.clientWidth, a.offsetLeft - r.clientWidth / 2 + a.offsetWidth / 2)) : 0)) + 'px'); }
  // La page est réécrite : on rend le clavier au bouton ou à la liste qui vient de servir.
  A.remplacer = h => { const a = document.activeElement, k = a && a.dataset ? ['f', 'v', 'y', 'o', 'c', 'm', 'z'].filter(n => n in a.dataset).map(n => `[data-${n}="${CSS.escape(a.dataset[n])}"]`).join('') : ''; history.replaceState(null, '', h); afficher(true); const n = k && $('#vue').querySelector(k); if (n) n.focus({ preventScroll: true }); };
  A.afficher = afficher;
  function pastille() { const n = A.groupes.filter(g => g.l >= 2 && A.veille && Date.parse(A.veille.genere) - g.ms < 2 * JOUR).length, e = $('#n-alertes'); e.hidden = !n; e.textContent = n; e.title = n + ' alertes élevées ou critiques sur 48 heures'; }

  /* ---------- INFOBULLE COMMUNE AUX GRAPHIQUES ---------- */
  function masquerBulle() { $('#bulle').style.opacity = 0; }
  function bulle(t, x, y) { const b = $('#bulle'); b.textContent = t; const w = b.offsetWidth, h = b.offsetHeight; b.style.left = Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)) + 'px'; b.style.top = (y - h - 14 < 6 ? y + 18 : y - h - 14) + 'px'; b.style.opacity = 1; }
  document.addEventListener('pointermove', e => { const z = e.target.closest && e.target.closest('[data-b]'); if (z) bulle(z.dataset.b, e.clientX, e.clientY); else if (e.target.id !== 'globe') masquerBulle(); });
  document.addEventListener('focusin', e => { const z = e.target.closest('[data-b]'); if (z) { const r = z.getBoundingClientRect(); bulle(z.dataset.b, r.left + r.width / 2, r.top); } else masquerBulle(); });

  /* ---------- DÉMARRAGE ET MISE À JOUR ---------- */
  function visite() {
    const g = A.veille ? Date.parse(A.veille.genere) : 0, m = memo.lire('gw_visite', null), t = Date.now(); if (!g) return;
    if (!m) memo.ecrire('gw_visite', { avant: 0, vu: g, t }); else if (t - m.t > HEURE) { A.avant = m.vu; memo.ecrire('gw_visite', { avant: m.vu, vu: g, t }); } else A.avant = m.avant;
  }
  async function verifier() {
    if (Date.now() - A.controle < 30 * 60000) return; A.controle = Date.now(); const ancien = A.veille && A.veille.genere;
    try { await charger(); } catch (e) { return; } fraicheur(); if (!A.veille || A.veille.genere === ancien) return; if (O.pret()) chargerGlobe();
    pastille(); const p = lireAdresse().p;
    if (['livrables', 'hypotheses'].includes(p)) annoncer('Une nouvelle veille est arrivée.'); else { afficher(true); annoncer('Veille mise à jour.'); }   // on n'efface jamais un texte en cours de rédaction
  }
  function theme(t) { document.documentElement.dataset.theme = t; $('#b-theme').textContent = t === 'sombre' ? 'Fond clair' : 'Fond sombre'; O.theme(); }
  A.demarrer = async function () {
    theme(document.documentElement.dataset.theme);
    $('#b-theme').onclick = () => { const t = document.documentElement.dataset.theme === 'sombre' ? 'clair' : 'sombre'; try { localStorage.setItem('gw_theme', t); } catch (e) {} theme(t); if (lireAdresse().p === 'statistiques') afficher(true); };
    let ecran = null;   // sur papier, toujours le fond clair
    addEventListener('beforeprint', () => { ecran = document.documentElement.dataset.theme; document.documentElement.dataset.theme = 'clair'; });
    addEventListener('afterprint', () => { if (ecran) document.documentElement.dataset.theme = ecran; ecran = null; });
    const fond = chargerMonde(); await ouvrir(); visite(); fraicheur(); pastille(); afficher(true);
    if (A.partiel) A.entiere.then(() => { fraicheur(); pastille(); const { p, arg } = lireAdresse(), z = $('#d-depeches'); if (['depeches', 'livrables'].includes(p)) afficher(true); else if (z && p === 'dossiers') { z.innerHTML = A.partiel ? vide(enAttente()) : liste(A.groupes.filter(g => g.tete.c.includes(arg)).slice(0, 8), { court: 1 }, 'Aucune dépêche sur sept jours.'); typo(z); } });
    /* Le globe s'ajoute dès que son fond est prêt ; sans lui, le site reste entier. */
    fond.then(m => { if (!m) return; const t = $('#globe'); O.installer(t, m); chargerGlobe(); O.surPointe = (b, x, y) => b ? bulle(b, x, y) : masquerBulle(); poserGlobe(true); O.poser({}, false); const { p, arg } = lireAdresse(), c = document.querySelector('.fil [aria-current]'); if (p === '' && c) { const j = $('.sc-g').classList.contains('lit'); c.click(); if (j && $('#b-pause')) $('#b-pause').click(); } else if (p === 'dossiers' && GW.CONFLIT[arg]) A.viser(arg); else O.repos(-1.5, 12.3); }).catch(e => console.error(e));
    let vise = '', tv; const suivre = e => { const z = e.target.closest && e.target.closest('[data-v]'); if (!z || !large() || z.dataset.v === vise) return; clearTimeout(tv); tv = setTimeout(() => { vise = z.dataset.v; A.viser(vise); }, 130); }; document.addEventListener('pointerover', suivre); document.addEventListener('focusin', suivre);
    addEventListener('scroll', () => { if (document.body.dataset.page === 'situation' && large()) poserGlobe(); }, { passive: true });
    // Sur téléphone, la barre d'adresse qui se replie ne doit pas effacer le détail choisi sur la carte.
    let tr, lw = innerWidth; addEventListener('resize', () => { O.taille(); poserGlobe(true); situer(); clearTimeout(tr); tr = setTimeout(() => { if (innerWidth === lw && !large()) return; lw = innerWidth; if (document.body.dataset.page === 'carte') afficher(true); }, 200); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { situer(); poserGlobe(true); });
    addEventListener('hashchange', () => afficher());
    setInterval(verifier, 5 * 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) verifier(); });
  };
})();
