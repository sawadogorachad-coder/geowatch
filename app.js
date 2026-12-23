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
  const TERRE = { c_aes: ['BF', 'ML', 'NE'], c_iran_il: ['IR', 'IL'], c_ukr: ['UA'], c_gaza: ['PS', 'LB', 'IL'], c_sdn: ['SD'], c_cod: ['CD'], c_yem: ['YE'], c_syr: ['SY'], c_tai: ['TW'], c_kor: ['KP', 'KR'] };
  /* Le lieu écrit dans le titre passe d'abord (« en Irak », « au Mali », « Irak : ») ; à défaut, le pays du conflit, puis le conflit lui-même
     (« otages chinois détenus au Sahel » ne se passe pas en Chine), enfin le premier pays cité. */
  const situe = x => { const t = (x.f || x.t).replace(/’/g, "'"); let r = '', m = 1e9; for (const k of x.p) { const p = GW.PAYS[k]; if (!p) continue; const n = p.nom.replace(/’/g, "'").replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), a = t.search(new RegExp(`(^|[^\\p{L}])(en|au|aux) ${n}(?!\\p{L})|^(l'|la |le |les )?${n} ?:`, 'iu')); if (a >= 0 && a < m) { m = a; r = k; } } return r; };
  const lieu = x => { const y = situe(x); if (y) return y; if (x.c[0] === 'c_gaza' && x.p.includes('PS') && /gaza|cisjordanie|rafah/i.test(x.f || x.t)) return 'PS'; const T = TERRE[x.c[0]], dans = T ? x.p.filter(p => T.includes(p)) : []; return dans.length ? dans.slice(0, 3).join() : x.c[0] || x.p[0] || ''; };
  const nomLieu = x => { const l = lieu(x); return GW.CONFLIT[l] ? GW.CONFLIT[l].court : l ? nomPays(l.split(',')[0]) : 'Monde'; };
  const estAES = x => x.c.includes('c_aes') || x.p.some(p => GW.AES.includes(p));
  Object.assign(A, { grouper, estAES, lieu });

  /* ---------- DÉPÊCHES ---------- */
  function ligne(g, o = {}) {
    const x = g.tete, s = S[x.s] || {};
    const bouts = [];
    const neuf = A.avant && g.ms > A.avant ? '<span class="neuf">Nouveau</span>' : '';
    if (g.l) bouts.push(niv(g.l));
    bouts.push(neuf);
    bouts.push(`<span>${esc(s.nom || x.s)}</span>`, `<span class="cote" title="Fiabilité de la source, de A (référence) à D (média à lire comme l’expression d’une position)">${s.cote || '?'}</span>`);
    const date = `<time datetime="${x.d}">${x.i ? 'date non fournie' : quand(x.ms)}</time>`;
    bouts.push(date);
    if (x.p.length) bouts.push(`<span>${x.p.slice(0, 3).map(nomPays).join(', ')}</span>`);
    if (x.h && !o.court) bouts.push(`<span>${GW.THEME[x.h].label}</span>`);
    if (x.f) bouts.push(`<span title="Titre original : ${esc(x.t)}">titre traduit</span>`);
    const autres = g.autres.length ? `<details><summary>${g.n > 1 ? pluriel(g.n, 'source en parle', 'sources en parlent') : 'Autres dépêches de la même source'}</summary><ul class="reprises">${g.autres.slice(0, 14).map(y => `<li><a href="${lien(y.u)}" target="_blank" rel="noopener noreferrer">${esc(titre(y))}</a> <span class="discret">${esc(nomSource(y))}, ${quand(y.ms)}</span></li>`).join('')}${g.autres.length > 14 ? `<li class="discret">… et ${g.autres.length - 14} autres.</li>` : ''}</ul></details>` : '';
    const rs = o.resume && x.r && s.langue === 'fr' ? GW.sansTitre(x.r, x.t) : '', resume = rs ? `<p class="resume">${esc(rs)}</p>` : '';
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
    const g = Date.parse(A.veille.genere), h = (Date.now() - g) / HEURE; z.dataset.etat = h < 12 ? 'frais' : 'vieux';
    z.innerHTML = `<a href="#/sources" title="${A.veille.sources.repond} sources sur ${A.veille.sources.total} ont répondu">Relevé : ${quand(g)}${h < 12 ? '' : ', la collecte est en retard'}</a>`;
  }
  A.entete = (h, p, droite) => `<div class="entete"><div><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}</div>${droite || ''}</div>`;

  /* ---------- SYNTHÈSE RÉDIGÉE : on la découpe pour la rendre lisible, sans en changer un mot ---------- */
  // Seule une suite (1), (2), (3)… fait une liste : « missiles balistiques (12) » reste dans sa phrase.
  const numerotes = t => { const s = String(t), c = []; for (const m of s.matchAll(/\((\d{1,2})\)/g)) if (+m[1] === c.length + 1) c.push([m.index, m.index + m[0].length]); return c.length > 1 ? { intro: s.slice(0, c[0][0]).trim(), l: c.map((p, k) => maj(s.slice(p[1], c[k + 1] ? c[k + 1][0] : undefined).trim().replace(/\s*;\s*$/, ''))) } : null; };
  A.enListe = (t, tag = 'ul') => { const n = numerotes(t); return n ? `${n.intro ? `<p>${esc(n.intro)}</p>` : ''}<${tag}>${n.l.map(x => `<li>${esc(x)}</li>`).join('')}</${tag}>` : `<p>${esc(t)}</p>`; };
  A.synthese = function () {
    const t = A.dossiers && A.dossiers.syntheseExecutive; if (!t) return null;
    // Deux façons d'écrire coexistent dans les synthèses : « Priorité 1 : » et « Première priorité : ».
    const P = '(?:Priorité \\d+|(?:Première|Deuxième|Troisième|Quatrième|Cinquième) priorité)\\s*:', V = '(?:(?:Deux|Trois|Quatre|Cinq) p|P)oints? de vigilance\\s*:', tete = new RegExp('^' + P + '\\s*');
    const seg = String(t).split(new RegExp(`(?=${P}|Effets? croisés?\\s*:|${V})`)).map(s => s.trim()).filter(Boolean);
    const pri = seg.filter(s => tete.test(s)).map(s => maj(s.replace(tete, ''))); if (pri.length < 2) return { brut: t };
    const autre = re => seg.filter(s => re.test(s)).map(s => s.replace(/^[^:]+:\s*/, '')).join(' ');
    return { pri, croise: autre(/^Effet/), vigilance: autre(new RegExp('^' + V)) };
  };

  /* ---------- LE GLOBE ET LES TEXTES ---------- */
  const O = window.GWGlobe, large = () => matchMedia('(min-width:1080px)').matches;
  /* « ML,BF » ou « c_yem » : ce que le globe doit montrer. */
  function repere(cle) {
    if (!cle) return null; const k = GW.CONFLIT[cle]; if (k) return { cle, codes: TERRE[cle] || [], lo: k.lng, la: k.lat, nom: k.court };
    const codes = cle.split(',').filter(c => GW.PAYS[c]); if (!codes.length) return null; const p = GW.PAYS[codes[0]]; return { cle, codes, lo: p.lng, la: p.lat, nom: codes.slice(0, 2).map(nomPays).join(', ') };
  }
  A.viser = cle => { const r = repere(cle); if (r && O.pret()) O.viser(r); return r; };
  function poserGlobe(net) {
    if (!O.pret()) return; const p = document.body.dataset.page, L = innerWidth, H = innerHeight, v = $('#vue'), sc = $('.etape');
    if (p === 'carte') return O.poser({ a: 0, k: 0 }, net);
    /* Sur l'accueil, il tient toute la moitié droite et n'en bouge plus. */
    if (sc && L > 760) { const g = sc.getBoundingClientRect().right, x = (g + L) / 2; return O.poser({ x, y: 64 + (H - 122) / 2, r: Math.min(L - x - 22, (H - 122) / 2 - 8), a: 1, k: 1 }, net); }
    if (!large()) { const r = Math.min(L * .36, 168); document.documentElement.style.setProperty('--globe-h', Math.round(2 * r + 44) + 'px'); return O.poser(sc ? { x: L / 2, y: 64 + r + 14, r, a: 1, k: 1 } : { a: 0, k: 0 }, true); }
    /* Ailleurs, il se range dans la marge gauche, sous le titre de la page. */
    const e = v.querySelector('.entete'), marge = parseFloat(getComputedStyle(v).paddingLeft), col = e ? e.offsetWidth : L * .24, bas = H - 58, haut = e ? 86 + e.offsetHeight + 22 : 200, r = Math.max(52, Math.min(col * .56, (bas - haut) / 2 - 10));
    O.poser({ x: marge + Math.min(col * .47, r + 24), y: Math.max(haut + r, bas - r - 26), r, a: bas - haut < 96 ? 0 : 1, k: 0 }, net);
  }
  /* Quatre paliers seulement, pour que chaque teinte de la page Carte se reconnaisse sans hésiter. */
  const PALIERS = [20, 100, 300], rang = n => !n ? 0 : 1 + PALIERS.filter(s => n >= s).length;
  const semaine = () => GW.periode(A.stats.jours, GW.jourDe(Date.parse(A.stats.genere) - JOUR), 7);
  function chargerGlobe() {
    if (!A.stats) return; const J = A.stats.jours, js = semaine();
    O.lirePays = p => { if (!GW.PAYS[p]) return null; const n = GW.somme(J, js, d => d.p[p]); return `${nomPays(p)}\n${n ? pluriel(n, 'article', 'articles') + ' en sept jours' : 'aucun article en sept jours'}`; };
  }

  /* ---------- PAGE : SITUATION ----------
     Une idée et un visuel par écran, comme sur une diapositive : l'alerte, l'AES, le monde, les priorités.
     Le globe reste en place et tourne vers ce qu'on lit. Tout le détail est sur les autres pages. */
  let quitter = null, defiler = null, reprendre = null, surFait = null, vise = null;
  const autres = g => g.n < 2 ? '' : g.n === 2 ? ' et une autre source' : ` et ${nb(g.n - 1)} autres sources`;
  const versFait = g => { const x = g.tete; return `<a class="titre" href="${lien(x.u)}" target="_blank" rel="noopener noreferrer"${x.f ? ` title="Titre traduit. Original : ${esc(x.t)}"` : ''}>${esc(titre(x))}</a>`; };
  /* Un fait repris partout se lit chez la source la mieux cotée, en français si possible, sans jamais revenir à une dépêche plus ancienne ;
     une alerte grave garde la dépêche qui l'a déclenchée. */
  const vitrine = g => { if (g.l > 1) return g; const v = x => rangCote((S[x.s] || {}).cote) * 10 + ((S[x.s] || {}).langue === 'fr' ? 6 : 0); return { ...g, tete: [g.tete, ...g.autres].filter(x => x.ms >= g.tete.ms).sort((a, b) => v(b) - v(a) || b.ms - a.ms)[0] }; };
  A.pages[''] = { titre: 'Situation', fin() { if (quitter) quitter(); quitter = defiler = reprendre = surFait = null; O.relier(null); }, rendre(v) {
    const mnt = Date.parse(A.veille ? A.veille.genere : Date.now()), rec = h => A.groupes.filter(g => mnt - g.ms <= h * HEURE), pris = new Set();
    /* Un seul fait par lieu : l'accueil donne la vue d'ensemble, les autres pages donnent la suite. */
    const parLieu = (l, n) => { const vus = new Set(), r = []; for (const g of l) { const q = nomLieu(g.tete); if (r.length < n && !vus.has(q)) { vus.add(q); r.push(g); } } r.forEach(g => pris.add(g)); return r; };
    const alertes = parLieu(rec(48).filter(g => g.l).sort((a, b) => b.l - a.l || GW.proximite(b.tete.p, b.tete.c) - GW.proximite(a.tete.p, a.tete.c) || b.ms - a.ms), 5);
    const poids = g => (g.tete.c.includes('c_aes') ? 3 : 0) + Math.min(g.n, 5) + g.l * 2 - (mnt - g.ms) / HEURE / 8;
    const aes = rec(48).filter(g => !pris.has(g) && estAES(g.tete)).sort((a, b) => poids(b) - poids(a)).slice(0, 4).map(g => { pris.add(g); return vitrine(g); });
    const portee = g => g.n + (g.tete.c.length ? 2 : 0) + (GW.pertinence(g.tete.z, g.tete.h) === 'A' ? 2 : 0);
    const monde = parLieu(rec(36).filter(g => !pris.has(g) && g.n >= 3 && g.tete.h && !estAES(g.tete)).sort((a, b) => portee(b) - portee(a)).map(vitrine), 4);
    const s = A.synthese(), neufs = () => { const n = A.avant && !A.partiel ? A.groupes.filter(g => g.ms > A.avant && estAES(g.tete)).length : 0; return n ? pluriel(n, 'nouveauté', 'nouveautés') + ' depuis ta dernière visite' : ''; };
    const faits = (l, rien) => l.length ? `<ul class="faits">${l.map(g => `<li data-v="${lieu(g.tete)}">${versFait(g)}<p>${g.l > 1 ? niv(g.l) : ''}${esc(nomSource(g.tete))}${autres(g)}, ${g.tete.i ? 'date non fournie' : quand(g.tete.ms)}${g.tete.f ? ', titre traduit' : ''}</p></li>`).join('')}</ul>` : vide(rien);
    const etape = (id, corps, suite) => `<section class="etape${id === 'e-alerte' ? ' ici' : ''}" id="${id}"><div class="corps">${corps}</div>${suite ? `<a class="suite" href="#${suite[0]}">${suite[1]}</a>` : ''}</section>`;
    v.innerHTML = `<h1 class="hors-vue">Situation du ${jourLong(Date.now())}</h1>`
      + etape('e-alerte', `<div class="une" id="une">${alertes.length ? '' : vide('Aucune alerte sur les dernières 48 heures.')}</div>${alertes.length > 1 ? `<div class="lieux"><ol aria-label="Autres alertes des dernières 48 heures">${alertes.map((g, k) => `<li><button type="button" data-k="${k}" title="${esc(titre(g.tete))}"><i class="n${g.l}"></i>${esc(nomLieu(g.tete))}</button></li>`).join('')}<li><button type="button" id="b-pause"></button></li></ol></div>` : ''}`, ['e-aes', 'Burkina Faso et AES'])
      + etape('e-aes', `<h2>Burkina Faso et AES</h2><p class="sous" id="neufs">${neufs()}</p>${faits(aes, 'Aucune dépêche relevée sur les dernières 48 heures.')}<a class="tout" href="#/depeches?sujet=aes">Toutes les dépêches de l’AES</a>`, ['e-monde', 'Ailleurs dans le monde'])
      + etape('e-monde', `<h2>Ailleurs dans le monde</h2><p class="sous">Faits repris par au moins trois sources</p>${faits(monde, 'Aucun fait n’est repris par au moins trois sources.')}<a class="tout" href="#/depeches">Toutes les dépêches</a>`, ['e-priorites', 'Priorités de la semaine'])
      + etape('e-priorites', `<h2>Priorités de la semaine</h2>${A.dossiers ? `<p class="sous">Synthèse rédigée le ${dateFr(A.dossiers.generatedAt)}</p>` : ''}${!s ? vide('La synthèse n’est pas disponible.') : s.brut ? `<details class="brut"><summary>Lire la synthèse</summary><p>${esc(s.brut)}</p></details>` : `<ol class="priorites">${s.pri.map(p => { const c = chapeau(p); return `<li>${c.length + 2 > p.length ? `<p>${esc(c)}</p>` : `<details name="priorite"><summary>${esc(c)}</summary><p>${esc(p)}</p></details>`}</li>`; }).join('')}</ol>`}<a class="tout" href="#/livrables?type=jour">Le brief du jour, avec les points de vigilance</a>`);
    v.querySelectorAll('.suite').forEach(b => b.onclick = e => { e.preventDefault(); $(b.getAttribute('href')).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
    if (A.partiel) A.entiere.then(() => { const z = $('#neufs'); if (z) z.textContent = neufs(); });
    scene(v, alertes, monde);
  } };
  /* L'intitulé d'une priorité : ses premiers mots, repris tels quels jusqu'à la première ponctuation. */
  function chapeau(p) { const m = /[,.;:](?=\s|$)|\s\(/.exec(p.slice(4)); if (m && m.index < 92) return p.slice(0, m.index + 4); const c = p.slice(0, 88); return p.length > 88 ? c.slice(0, c.lastIndexOf(' ')) + '…' : p; }
  /* Une alerte à la fois, puis le globe suit l'écran affiché et le titre survolé. */
  function scene(v, alertes, monde) {
    const DUREE = 11000, E = [...v.querySelectorAll('.etape')], une = $('#une'), pause = $('#b-pause'), rangee = $('.lieux'), calme = matchMedia('(prefers-reduced-motion: reduce)').matches; let k = 0, tours = 0, ici = -1, joue = alertes.length > 1 && !calme, reste = DUREE, avant = performance.now();
    if (rangee) rangee.style.setProperty('--duree', DUREE + 'ms');
    const points = l => l.map((g, n) => { const r = repere(lieu(g.tete)); return r && { id: n, lo: r.lo, la: r.la, coul: g.l ? 'a' + g.l : 'encre', b: `${nomLieu(g.tete)}\n${titre(g.tete)}` }; }).filter(Boolean);
    const viserAlerte = () => { O.relier($('#ancre')); A.viser(lieu(alertes[k].tete)); };
    function montrer(n, geste) {
      k = n; const g = alertes[k], x = g.tete, t = titre(x);
      une.innerHTML = `<p class="jalon" id="ancre">${niv(g.l)}<time datetime="${x.d}">${x.i ? 'date non fournie' : quand(x.ms)}</time></p>${versFait(g)}<p class="source">${esc(nomSource(x))}${autres(g) || ', seule source pour l’instant'}${x.f ? ', titre traduit' : ''}</p>`; une.classList.toggle('long', t.length > 95); typo(une); if (ici >= 0) { une.classList.remove('change'); void une.offsetWidth; une.classList.add('change'); }   // à l'ouverture, le titre est là tout de suite
      v.querySelectorAll('[data-k]').forEach((b, q) => q === k ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')); viserAlerte();
      if (geste) lire(false); reste = DUREE; avant = performance.now();
    }
    function lire(o) { joue = o; tours = 0; reste = DUREE; avant = performance.now(); if (!pause) return; rangee.classList.toggle('lit', joue); pause.innerHTML = i(joue ? 'pause' : 'lire'); pause.title = joue ? 'Arrêter le défilement des alertes' : 'Faire défiler les alertes'; pause.setAttribute('aria-label', pause.title); }
    surFait = li => { vise = li; v.querySelectorAll('.faits .vise').forEach(e => e.classList.remove('vise')); if (!li || !li.closest('.faits')) return; li.classList.add('vise'); if (!A.viser(li.dataset.v)) O.repos(-1.5, 12.3); O.relier(li.querySelector('.titre')); };
    function entrer(n) { ici = n; vise = null; E.forEach((e, q) => e.classList.toggle('ici', q === n)); tourner(n); }
    /* Ce que le globe montre pour l'écran affiché ; le texte, lui, n'est pas récrit. */
    function tourner(n) {
      surFait(null); O.relier(null); O.marquer(n === 0 ? points(alertes) : n === 2 ? points(monde).filter(q => { const li = E[2].querySelectorAll('.faits li')[q.id]; return li && li.offsetParent; }) : []);
      if (n === 0) alertes.length ? viserAlerte() : A.viser('c_aes'); else if (n === 1) A.viser('c_aes'); else if (n === 2 && monde.length) surFait(E[2].querySelector('li')); else O.repos(-1.5, 12.3);
    }
    defiler = () => { const y = innerHeight / 2, n = E.findIndex(e => e.getBoundingClientRect().bottom > y); if (n >= 0 && n !== ici) entrer(n); };
    reprendre = () => tourner(ici);
    O.surMarque = n => { if (ici === 0) montrer(n, true); else surFait(E[ici].querySelectorAll('.faits li')[n]); };
    O.surPays = p => { if (GW.PAYS[p]) location.hash = '#/depeches?sujet=p' + p; };
    /* La lecture attend que l'on ait fini : souris posée sur le texte, clavier dans la page, onglet masqué ou autre écran. */
    const tenu = () => document.hidden || ici !== 0 || E[0].firstElementChild.matches(':hover') || E[0].contains(document.activeElement) && document.activeElement.matches(':focus-visible');
    const minuteur = setInterval(() => { const t = performance.now(), h = tenu(); if (rangee) rangee.classList.toggle('tenu', h); if (joue && !h) { reste -= t - avant; if (reste <= 0) { montrer((k + 1) % alertes.length); if (++tours >= 8) lire(false); } } avant = t; }, 200);
    quitter = () => clearInterval(minuteur);
    v.querySelectorAll('[data-k]').forEach(b => b.onclick = () => montrer(+b.dataset.k, true)); if (pause) pause.onclick = () => lire(!joue);
    lire(joue); if (alertes.length) montrer(0); entrer(0); defiler();
  }

  /* ---------- PAGE : ALERTES ---------- */
  A.pages.alertes = { titre: 'Alertes', rendre(v, arg, q) {
    const f = { n: q.get('niveau') || '1', z: q.get('zone') || 'tout' };
    const dans = g => f.z === 'tout' || (f.z === 'aes' ? estAES(g.tete) : f.z === 'voisins' ? g.tete.p.some(p => GW.VOISINS.includes(p)) && !estAES(g.tete) : !estAES(g.tete) && !g.tete.p.some(p => GW.VOISINS.includes(p)));
    const tous = A.groupes.filter(g => g.l), l = tous.filter(g => g.l >= +f.n && dans(g)), parJour = {};
    l.forEach(g => { const j = GW.jourDe(g.tete.ms); (parJour[j] = parJour[j] || []).push(g); });
    const c = (nom, val, choix) => `<div class="choix" role="group" aria-label="${nom === 'n' ? 'Niveau' : 'Zone'}">${choix.map(([k, t]) => `<button type="button" data-f="${nom}" data-v="${k}" aria-pressed="${val === k}">${t}</button>`).join('')}</div>`;
    v.innerHTML = A.entete('Alertes', 'Faits graves des sept derniers jours, repérés d’après le titre des dépêches. Chaque niveau dépend de la gravité du fait, de sa proximité avec le Burkina Faso et du nombre de sources ; il baisse quand la source est cotée D. Il indique donc ce qu’il faut lire en premier, sans remplacer la vérification.')
      + `<div class="filtres">${c('n', f.n, [['1', 'Toutes'], ['2', 'Élevées et critiques'], ['3', 'Critiques']])}${c('z', f.z, [['tout', 'Partout'], ['aes', 'AES'], ['voisins', 'Voisinage'], ['monde', 'Monde']])}<button type="button" class="btn droite" id="b-kiosque">${i('ecran')}Afficher en grand écran</button></div><div id="silence"></div>`
      + `<section>${Object.keys(parJour).sort().reverse().map(j => `<h2 class="jour">${maj(jourLong(j + 'T12:00Z'))}</h2>${liste(parJour[j].sort((a, b) => b.l - a.l || b.ms - a.ms), { court: 1, motif: 1 })}`).join('') || vide(tous.length ? 'Aucune alerte ne correspond à ces filtres.' : 'Aucune alerte sur les sept derniers jours.')}</section>`;
    v.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { f[b.dataset.f] = b.dataset.v; A.remplacer(`#/alertes?niveau=${f.n}&zone=${f.z}`); });
    $('#b-kiosque').onclick = kiosque; if (['tout', 'aes'].includes(f.z)) direSilence();
  } };
  // Il faut la liste entière pour l'affirmer : tant qu'elle charge, la page ne dit rien.
  A.silence = () => (A.partiel || !A.veille ? '' : GW.silence(A.veille.items, Date.parse(A.veille.genere)));
  function direSilence() { const z = $('#silence'), t = z && A.silence(); if (t) { z.innerHTML = `<p class="avis">${esc(t)}</p>`; typo(z); } }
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
    const F = el.clientWidth / Math.max(200, el.clientHeight), lx = Math.max(C[3], C[4] * F), ly = Math.max(C[4], C[3] / F); v.classList.toggle('gros-plan', cadre !== 'monde'); C[1] -= (lx - C[3]) * (cadre === 'monde' ? .5 : .72); C[2] -= (ly - C[4]) / 2; C[3] = lx; C[4] = ly;
    const J = A.stats.jours, js = semaine(), [, X, Y, W, H] = C, u = W / Math.max(300, el.clientWidth);   // u : un pixel de l'écran, en unités de la carte
    const dedans = p => p.x > X + 4 * u && p.x < X + W - 4 * u && p.y > Y + 4 * u && p.y < Y + H - 4 * u;
    const pays = {}; GW.LISTE_PAYS.forEach(p => { const n = GW.somme(J, js, d => d.p[p.code]), [x, y] = projeter(p.lng, p.lat); pays[p.code] = { id: p.code, nom: p.nom, n, x, y }; });
    let s = Object.entries(monde.pays).map(([k, d]) => { const p = pays[k]; return `<path d="${d}" fill="var(--${mode === 'pays' ? 'q' + (p ? rang(p.n) : 0) : 'terre'})"${mode === 'pays' && p ? ` class="p" data-id="${k}" data-b="${esc(p.nom + '\n' + pluriel(p.n, 'article', 'articles'))}"` : ''}/>`; }).join('');
    const l = (mode === 'pays' ? Object.values(pays) : GW.CONFLITS.map(c => { const [x, y] = projeter(c.lng, c.lat); return { id: c.id, nom: c.court, n: GW.somme(J, js, d => d.c[c.id]), x, y }; })).filter(p => p.n).sort((a, b) => b.n - a.n), max = Math.max(1, ...l.map(p => p.n)), pris = [];
    /* Un nom ne s'écrit que s'il ne recouvre ni un autre nom ni un cercle. */
    const libre = (x, y, w, h) => { if (x < X || x + w > X + W || y < Y || y + h > Y + H || pris.some(r => x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1])) return false; pris.push([x, y, w, h]); return true; };
    const nom = (p, r) => { const t = mode === 'pays' ? p.nom : `${p.nom} (${nb(p.n)})`, w = t.length * 6.7 * u, h = 15 * u; for (const [x, y, a] of r ? [[p.x + r + 5 * u, p.y - h / 2, 'start'], [p.x - r - 5 * u - w, p.y - h / 2, 'end'], [p.x - w / 2, p.y + r + 2 * u, 'middle'], [p.x - w / 2, p.y - r - h - 2 * u, 'middle']] : [[p.x - w / 2, p.y - h / 2, 'middle'], [p.x - w / 2, p.y - h * 1.5, 'middle'], [p.x - w / 2, p.y + h * .5, 'middle'], [p.x - w / 2, p.y + h * 1.4, 'middle']]) if (libre(x, y, w, h)) return `<text x="${a === 'start' ? x : a === 'end' ? x + w : x + w / 2}" y="${y + h * .78}" text-anchor="${a}" style="font-size:${12.5 * u}px;stroke-width:${3 * u}px"${mode === 'pays' ? ` data-id="${p.id}"` : ''}>${esc(t)}</text>`; return ''; };
    const vus = l.filter(dedans), f = cadre !== 'monde' && innerWidth > 1079 && v.querySelector('.filtres');
    if (f) { const a = f.getBoundingClientRect(), b = el.getBoundingClientRect(); pris.push([X, Y + (a.top - b.top) * u, (a.right - b.left) * u, H], [X, Y + H - 62 * u, W, 62 * u]); }   // aucun nom à moitié caché par la marge
    if (mode === 'conflits') { const R = p => (5 + 21 * Math.sqrt(p.n / max)) * u; vus.forEach(p => pris.push([p.x - R(p), p.y - R(p), 2 * R(p), 2 * R(p)])); s += vus.map(p => `<circle class="p" data-id="${p.id}" cx="${p.x}" cy="${p.y}" r="${R(p)}" tabindex="0" role="button" data-b="${esc(p.nom + '\n' + pluriel(p.n, 'article', 'articles'))}" aria-label="${esc(p.nom)}, ${pluriel(p.n, 'article', 'articles')}" stroke-width="${2 * u}"/>`).join('') + vus.map(p => nom(p, R(p))).join(''); }
    else s += vus.slice(0, cadre === 'monde' ? 16 : 40).map(p => nom(p, 0)).join('');
    el.innerHTML = `<svg viewBox="${X} ${Y} ${W} ${H}" class="fond" role="img" aria-label="Carte, ${C[0]}" style="--trait-carte:${.7 * u}px">${s}</svg><div class="pied-carte${cadre === 'monde' ? ' large' : ''}">${mode === 'pays' ? `<div class="legende">${['Moins de 20', '20 à 99', '100 à 299', '300 et plus'].map((t, k) => `<span><i style="background:var(--q${k + 1})"></i>${t}</span>`).join('')}</div>` : ''}<p class="petit discret">Fond : Natural Earth. Tracés très simplifiés, sans valeur de position sur les frontières ni sur les territoires contestés.</p></div>`;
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
      + `<form class="filtres" onsubmit="return false"><input type="search" data-f="q" placeholder="Chercher une source" aria-label="Chercher une source"><select data-f="bloc" aria-label="Origine"><option value="">Toutes les origines</option><option value="officiel">Sites officiels</option>${Object.entries(GW.BLOCS).map(([k, t]) => `<option value="${k}">${t}</option>`).join('')}</select><select data-f="etat" aria-label="État"><option value="">Tous les états</option><option value="ok">Répondent</option><option value="ko">Muettes</option></select></form>
      <section class="bloc"><div class="defile"><table><thead><tr><th>Source</th><th>Origine</th><th>Cote</th><th class="n">Articles en 7 jours</th><th>Dernier article</th><th>État</th></tr></thead><tbody id="ls"></tbody></table></div></section>
      <section class="bloc" style="margin-top:44px"><h2>À consulter à la main</h2><p class="petit" style="margin:5px 0 10px">Ces sources comptent, mais n’offrent pas de flux lisible par l’agent.</p>${[['Sites officiels', GW_OFFICIELS_MANUELS], ['Médias et centres de recherche', GW_SOURCES_MANUELLES]].map(([t, l]) => `<p class="petit" style="margin:14px 0 4px">${t}</p><p>${l.map(s => `<a href="${lien(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.nom)}</a>`).join(', ')}.</p>`).join('')}</section>`;
    const dess = () => { const q = GW.norm(f.q).trim(); $('#ls').innerHTML = L.filter(l => (!q || GW.norm(l.s.nom).includes(q)) && (!f.bloc || (f.bloc === 'officiel' ? l.s.officiel : l.s.bloc === f.bloc)) && (!f.etat || (f.etat === 'ko') === l.muette)).sort((a, b) => b.n - a.n).map(({ s, n, x, muette, vieux }) => `<tr><td><a href="${esc(new URL(s.url).origin)}" target="_blank" rel="noopener noreferrer">${esc(s.nom)}</a>${s.officiel ? ' <span class="petit discret">site officiel</span>' : s.etat ? ' <span class="petit discret">média public ou d’État</span>' : ''}</td><td>${GW.BLOCS[s.bloc]}</td><td><span class="cote">${s.cote}</span></td><td class="n">${nb(n)}</td><td>${x.d ? jourCourt(x.d) + (x.d.slice(0, 4) !== String(new Date().getFullYear()) ? ' ' + x.d.slice(0, 4) : '') : ''}</td><td>${muette ? `<span class="niv niv1">Muette</span> <span class="petit">${esc(panne(x.e))}${x.ok ? `, dernière réponse le ${jourCourt(x.ok)}` : ''}</span>` : vieux ? 'Répond, mais ne publie plus' : 'Répond'}</td></tr>`).join('') || `<tr><td colspan="6">Aucune source ne correspond.</td></tr>`; };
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
    document.body.dataset.page = v.dataset.page = p || 'situation'; v.className = ''; situer();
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
    if (A.partiel) A.entiere.then(() => { fraicheur(); pastille(); const { p, arg } = lireAdresse(), z = $('#d-depeches'); if (['depeches', 'livrables'].includes(p)) afficher(true); else if (p === 'alertes' && ['tout', null].concat('aes').includes(new URLSearchParams(location.hash.split('?')[1] || '').get('zone'))) direSilence(); else if (z && p === 'dossiers') { z.innerHTML = A.partiel ? vide(enAttente()) : liste(A.groupes.filter(g => g.tete.c.includes(arg)).slice(0, 8), { court: 1 }, 'Aucune dépêche sur sept jours.'); typo(z); } });
    /* Le globe s'ajoute dès que son fond est prêt ; sans lui, le site reste entier. */
    fond.then(m => { if (!m) return; const t = $('#globe'); O.installer(t, m); chargerGlobe(); O.surPointe = (b, x, y) => b ? bulle(b, x, y) : masquerBulle(); poserGlobe(true); O.poser({}, false); const { p, arg } = lireAdresse(); if (reprendre) reprendre(); else if (p === 'dossiers' && GW.CONFLIT[arg]) A.viser(arg); else O.repos(-1.5, 12.3); }).catch(e => console.error(e));
    let tv; const suivre = e => { const z = e.target.closest && e.target.closest('li[data-v]'); if (!z || innerWidth < 761 || z === vise) return; clearTimeout(tv); tv = setTimeout(() => { if (!z.isConnected) return; vise = z; surFait ? surFait(z) : A.viser(z.dataset.v); }, 130); }; document.addEventListener('pointerover', suivre); document.addEventListener('focusin', suivre);
    addEventListener('scroll', () => { if (defiler) { defiler(); O.redessiner(); } }, { passive: true });
    // Sur téléphone, la barre d'adresse qui se replie ne doit pas effacer le détail choisi sur la carte.
    let tr, lw = innerWidth; addEventListener('resize', () => { O.taille(); poserGlobe(true); situer(); if (defiler) defiler(); clearTimeout(tr); tr = setTimeout(() => { if (innerWidth === lw && !large()) return; lw = innerWidth; if (document.body.dataset.page === 'carte') afficher(true); }, 200); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { situer(); poserGlobe(true); });
    addEventListener('hashchange', () => afficher());
    setInterval(verifier, 5 * 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) verifier(); });
  };
})();
