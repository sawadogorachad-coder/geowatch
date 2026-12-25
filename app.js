/* ==========================================================================
   GéoWatch — APPLICATION
   Charge les trois fichiers préparés à l'avance, puis affiche les pages.
   Aucune collecte n'a lieu dans le navigateur : tout est prêt à l'ouverture.
   ========================================================================== */
(function () {
  'use strict';
  const JOUR = GW.JOUR, HEURE = GW.HEURE;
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
  function annoncer(t, ms = 2600) { const a = $('#annonce'); a.textContent = t; a.classList.remove('agir'); a.classList.add('la'); clearTimeout(annoncer.t); annoncer.t = setTimeout(() => proposition ? proposer(proposition) : a.classList.remove('la'), ms); }
  /* Une proposition attend une réponse : un message passager l'interrompt sans l'effacer. */
  let proposition = null;
  function proposer(p) { const a = $('#annonce'); proposition = p; clearTimeout(annoncer.t); a.innerHTML = `<button type="button">${p.texte}</button>`; a.classList.add('la', 'agir'); a.firstChild.onclick = () => { proposition = null; p.faire(); }; }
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
    A.entiere = json('veille.json').catch(() => new Promise(r => setTimeout(r, 4000)).then(() => json('veille.json'))).then(v => { if (A.partiel) { poser(v); A.partiel = A.panne = false; } }).catch(e => { console.error(e); A.panne = true; });
  }
  const enAttente = () => A.panne ? 'La liste complète des dépêches n’a pas pu être chargée. Vérifie la connexion, puis recharge la page.' : 'Chargement de toutes les dépêches…';
  /* Une ligne par fait : la dépêche la plus sûre représente les autres. */
  const rangCote = c => 'EDCBA'.indexOf(c);
  function grouper(items) {
    const m = new Map(); items.forEach(x => { const k = x.k || x.id; if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
    return [...m.values()].map(l => {
      const v = x => (x.l || 0) * 100 + rangCote((S[x.s] || {}).cote) * 10 + ((S[x.s] || {}).langue === 'fr' ? 6 : 0);
      const tri = l.slice().sort((a, b) => v(b) - v(a) || b.ms - a.ms);
      // Quand le bilan a changé en cours de route, le titre qui donne le bilan précis le plus élevé passe devant les autres.
      const haut = Math.max(...l.map(x => x.l || 0)), bilans = haut ? l.filter(x => (x.l || 0) === haut).map(x => ({ x, T: GW.norm(x.f || x.t) })).map(q => ({ ...q, m: GW.morts(q.T) })).filter(q => q.m) : [];
      const precis = bilans.filter(q => !/ (?:dizaines?|centaines?|dozens|scores|hundreds|en direct|live) /.test(q.T)), fort = Math.max(...precis.map(q => q.m));   // « onze enfants tués » ne chasse pas « 28 morts »
      const dernier = new Set(bilans.map(q => q.m)).size > 1 && precis.filter(q => q.m === fort).sort((a, b) => b.x.ms - a.x.ms)[0];
      if (dernier) { const k = tri.findIndex(x => bilans.some(q => q.x === x && q.m === dernier.m)); tri.unshift(...tri.splice(k, 1)); }
      return { tete: tri[0], autres: tri.slice(1), c: [...new Set(l.flatMap(x => x.c))], n: new Set(l.map(x => x.s)).size, ms: Math.max(...l.map(x => x.ms)), l: Math.max(...l.map(x => x.l || 0)) };
    }).sort((a, b) => b.ms - a.ms);
  }
  /* Un fait relève d'un conflit dès qu'une de ses dépêches y est rattachée ; les alertes élevées et critiques passent devant. */
  A.duConflit = id => A.groupes.filter(g => g.c.includes(id)).sort((a, b) => (b.l > 1 && b.l) - (a.l > 1 && a.l) || b.ms - a.ms);
  const TERRE = { c_aes: ['BF', 'ML', 'NE'], c_iran_il: ['IR', 'IL'], c_ukr: ['UA'], c_gaza: ['PS', 'LB', 'IL'], c_sdn: ['SD'], c_cod: ['CD'], c_yem: ['YE'], c_syr: ['SY'], c_tai: ['TW'], c_kor: ['KP', 'KR'] };
  /* Le lieu écrit dans le titre passe d'abord (« en Irak », « au Mali », « Irak : ») ; à défaut, le pays du conflit, puis le conflit lui-même
     (« otages chinois détenus au Sahel » ne se passe pas en Chine), enfin le premier pays cité. */
  const situe = x => { const t = (x.f || x.t).replace(/’/g, "'"); let r = '', m = 1e9; for (const k of x.p) { const p = GW.PAYS[k]; if (!p) continue; const n = p.nom.replace(/’/g, "'").replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), a = t.search(new RegExp(`(^|[^\\p{L}])(en|au|aux) ${n}(?!\\p{L})|^(l'|la |le |les )?${n} ?:`, 'iu')); if (a >= 0 && a < m) { m = a; r = k; } } return r; };
  const lieu = x => { const y = situe(x); if (y) return y; if (x.c[0] === 'c_gaza' && x.p.includes('PS') && /gaza|cisjordanie|rafah/i.test(x.f || x.t)) return 'PS'; const T = TERRE[x.c[0]], dans = T ? x.p.filter(p => T.includes(p)) : []; return dans.length ? dans.slice(0, 3).join() : x.c[0] || x.p[0] || ''; };
  const nomLieu = x => { const l = lieu(x); return GW.CONFLIT[l] ? GW.CONFLIT[l].court : l ? nomPays(l.split(',')[0]) : 'Monde'; };
  const estAES = x => x.c.includes('c_aes') || x.p.some(p => GW.AES.includes(p));
  const groupeAES = g => [g.tete, ...g.autres].some(estAES);
  Object.assign(A, { grouper, estAES });
  A.COTES = { A: 'Référence', B: 'Habituellement fiable', C: 'Assez fiable, à recouper', D: 'Expression d’une position' };

  /* ---------- DÉPÊCHES ---------- */
  function ligne(g, o = {}) {
    const x = g.tete, s = S[x.s] || {};
    const bouts = [];
    if (g.l) bouts.push(niv(g.l));
    if (A.avant && g.ms > A.avant) bouts.push('<span class="neuf">Nouveau</span>');
    bouts.push(`<span>${esc(s.nom || x.s)}${s.cote ? ` <a class="cote" href="#/sources" title="Cote de la source : ${A.COTES[s.cote].toLowerCase()}">${s.cote}</a>` : ''}</span>`);
    bouts.push(`<time datetime="${x.d}">${x.i ? 'date non fournie' : quand(x.ms)}</time>`);
    if (o.seule && g.n < 2) bouts.push('<span>une seule source</span>');
    if (x.p.length) bouts.push(`<span>${x.p.slice(0, 3).map(nomPays).join(', ')}</span>`);
    if (x.h && !o.court) bouts.push(`<span>${GW.THEME[x.h].label}</span>`);
    if (x.f) bouts.push(`<span title="Titre original : ${esc(x.t)}">titre traduit</span>`);
    const autres = g.autres.length ? `<details><summary>${g.n > 1 ? pluriel(g.n, 'source en parle', 'sources en parlent') : 'Autres dépêches de la même source'}</summary><ul class="reprises">${g.autres.slice(0, 14).map(y => `<li><a href="${lien(y.u)}" target="_blank" rel="noopener noreferrer">${esc(titre(y))}</a> <span class="discret">${esc(nomSource(y))}, ${quand(y.ms)}</span></li>`).join('')}${g.autres.length > 14 ? `<li class="discret">… et ${g.autres.length - 14} autres.</li>` : ''}</ul></details>` : '';
    const rs = o.resume && x.r && s.langue === 'fr' ? GW.sansTitre(x.r, x.t) : '', resume = rs ? `<p class="resume">${esc(rs)}</p>` : '';
    return `<li data-v="${lieu(x)}"><a class="titre" href="${lien(x.u)}" target="_blank" rel="noopener noreferrer">${esc(titre(x))}</a>${resume}<div class="meta">${bouts.join('')}</div>${autres}</li>`;
  }
  const liste = (l, o, rien) => l.length ? `<ul class="depeches">${l.map(g => ligne(g, o)).join('')}</ul>` : vide(rien || 'Aucune dépêche ne correspond.');

  /* ---------- EN-TÊTE DE PAGE, ET DATE DU RELEVÉ DANS LE BANDEAU ---------- */
  function fraicheur() {
    const g = A.veille ? Date.parse(A.veille.genere) : 0, vieux = g && Date.now() - g > 12 * HEURE;
    document.querySelectorAll('.releve').forEach(z => { z.dataset.etat = vieux ? 'vieux' : 'frais'; z.textContent = g ? `Relevé : ${quand(g)}${vieux ? ', la collecte est en retard' : ''}` : ''; });
  }
  /* Ce qui se ressemble tient sur une même page, en volets nommés en haut : [adresse, intitulé]. */
  A.VOLETS = {
    actualite: [['#/alertes', 'Alertes'], ['#/depeches', 'Chercher une dépêche']],
    chiffres: [['#/carte', 'Carte'], ['#/statistiques', 'Évolution'], ['#/statistiques?vue=themes', 'Thèmes et médias']],
    propos: [['#/sources', 'Sources'], ['#/sources/main', 'À consulter'], ['#/methode', 'Méthode']]
  };
  A.volets = (l, ici, nom) => `<nav class="volets" aria-label="${nom || 'Volets de la page'}">${l.map(([h, t]) => `<a href="${h}"${h === ici ? ' aria-current="true"' : ''}>${t}</a>`).join('')}</nav>`;
  A.entete = (h, p, droite) => `<div class="entete"><div><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}</div>${droite || ''}</div>`;

  /* ---------- SYNTHÈSE RÉDIGÉE : on la découpe pour la rendre lisible, sans en changer un mot ---------- */
  // Seule une suite (1), (2), (3)… fait une liste : « missiles balistiques (12) » reste dans sa phrase.
  const numerotes = t => { const s = String(t), c = []; for (const m of s.matchAll(/\((\d{1,2})\)/g)) if (+m[1] === c.length + 1) c.push([m.index, m.index + m[0].length]); return c.length > 1 ? { intro: s.slice(0, c[0][0]).trim(), l: c.map((p, k) => maj(s.slice(p[1], c[k + 1] ? c[k + 1][0] : undefined).trim().replace(/\s*;\s*$/, ''))) } : null; };
  A.enListe = t => { const n = numerotes(t); return n ? `${n.intro ? `<p>${esc(n.intro)}</p>` : ''}<ul>${n.l.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : `<p>${esc(t)}</p>`; };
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
    if (!cle) return null;
    const plus = cle.split(',').filter(c => GW.CONFLIT[c]); if (plus.length > 1) { const l = plus.map(c => GW.CONFLIT[c]), moy = n => l.reduce((s, c) => s + c[n], 0) / l.length; return { cle, codes: plus.flatMap(c => TERRE[c] || []), lo: moy('lng'), la: moy('lat'), nom: '', large: 1 }; }
    const k = GW.CONFLIT[cle]; if (k) return { cle, codes: TERRE[cle] || [], lo: k.lng, la: k.lat, nom: k.court };
    const codes = cle.split(',').filter(c => GW.PAYS[c]); if (!codes.length) return null; const p = GW.PAYS[codes[0]]; return { cle, codes, lo: p.lng, la: p.lat, nom: codes.slice(0, 2).map(nomPays).join(', ') };
  }
  A.viser = cle => { const r = repere(cle); if (r && O.pret()) O.viser(r); return r; };
  function poserGlobe(net) {
    if (!O.pret()) return; const p = document.body.dataset.page, L = document.documentElement.clientWidth, H = innerHeight, v = $('#vue'), sc = $('.accueil'), pied = $('#menu').offsetHeight;
    if (p === 'carte') return O.poser({ a: 0, k: 0 }, net);
    /* Sur l'accueil, il tient la moitié droite, au-dessus des dernières nouvelles. */
    if (sc && L > 760) { const g = sc.getBoundingClientRect().right, x = (g + L) / 2, f = $('.fil'), bas = Math.min(H - pied - 20, Math.max(H * .55, f ? f.getBoundingClientRect().top + scrollY : H)), r = Math.min(L - x - 22, (bas - 64) / 2 - 6); return O.poser({ x, y: 64 + (bas - 64) / 2, r, a: 1, k: 1 }, net); }
    if (!large()) { const r = Math.min(L * .27, 130); document.documentElement.style.setProperty('--globe-h', Math.round(2 * r + 34) + 'px'); return O.poser(sc ? { x: L / 2, y: 64 + r + 10, r, a: 1, k: 1 } : { a: 0, k: 0 }, true); }
    /* Ailleurs, il se range dans la marge gauche, sous le titre de la page. */
    const e = v.querySelector('.entete'), marge = parseFloat(getComputedStyle(v).paddingLeft), col = e ? e.offsetWidth : L * .24, bas = H - pied, haut = e ? 86 + e.offsetHeight + 22 : 200, r = Math.max(52, Math.min(col * .56, (bas - haut) / 2 - 10));
    O.poser({ x: marge + Math.min(col * .47, r + 24), y: Math.max(haut + r, bas - r - 26), r, a: bas - haut < 96 ? 0 : 1, k: 0 }, net);
  }
  /* Quatre paliers seulement, pour que chaque teinte de la page Carte se reconnaisse sans hésiter. */
  const PALIERS = [20, 100, 300], rang = n => !n ? 0 : 1 + PALIERS.filter(s => n >= s).length;
  const semaine = () => GW.periode(A.stats.jours, GW.jourDe(Date.parse(A.stats.genere) - JOUR), 7);
  function chargerGlobe() {
    if (!A.stats) return; const J = A.stats.jours, js = semaine();
    O.lirePays = p => { if (!GW.PAYS[p]) return null; const n = GW.somme(J, js, d => d.p[p]); return `${nomPays(p)}\n${n ? pluriel(n, 'article', 'articles') + ' en sept jours' : 'aucun article en sept jours'}`; };
  }

  /* ---------- PRIORITÉS DE LA SEMAINE : la synthèse, rattachée aux conflits suivis ---------- */
  /* L'intitulé d'une priorité : ses premiers mots, repris tels quels jusqu'à la première ponctuation. */
  function chapeau(p) { const re = /(?<!(?:^|[\s(])(?:\p{Lu}|MM|Dr|Mme|Mgr))\.(?=\s|$)|[,;:](?=\s|$)|\s\(/gu; re.lastIndex = 4; const m = re.exec(p); if (m && m.index < 96) return p.slice(0, m.index); const c = p.slice(0, 88); return p.length > 88 ? c.slice(0, c.lastIndexOf(' ')) + '…' : p; }
  /* L'accueil donne les premières phrases, dans la limite d'une cinquantaine de mots ; la synthèse entière se lit dans le brief.
     Une phrase qui dit qu'un fait n'est pas confirmé reste toujours : sans elle, le texte paraîtrait plus sûr qu'il ne l'est. */
  const RESERVE = /(?:non|pas|ni) (?:encore |été |toutes |tous )*(?:confirmé|vérifié|recoupé|établi)|à vérifier|invérifiable|incertain|ne (?:peut|peuvent) être (?:confirmé|vérifié)/i;
  function court(t, max = 45) { const l = t.split(/(?<!(?:^|[\s(])(?:\p{Lu}|MM|Dr|Mme|Mgr)\.)(?<=[.!?])\s+(?=[\p{Lu}«])/u); let r = l[0], plein = false; for (const x of l.slice(1)) { if (plein || (r + ' ' + x).split(/\s+/).length > max) { plein = true; if (!RESERVE.test(x)) continue; } r += ' ' + x; } return r; }
  /* Le texte repart d'où l'intitulé s'arrête, pour ne pas le répéter ; une énumération entre parenthèses devient une liste. */
  function suite(p, t) {
    const r = p.slice(t.length), m = /^ \(([^()]*;[^()]*)\) (.+)$/s.exec(r); if (m) return { texte: '… ' + court(m[2], 24), points: m[1].split(/\s*;\s*/).map(maj) };
    return { points: [], texte: court(t.endsWith('…') ? p : /^[.:]\s+\S/.test(r) ? maj(r.replace(/^[.:]\s+/, '')) : /^, où \S/.test(r) ? maj(r.slice(5)) : r.length < 3 ? '' : p) };
  }
  /* Les conflits dont parle une priorité : l'intitulé tranche ; s'il est général (« les médiations »), on lit la phrase morceau par morceau. */
  function sujets(p, t) {
    const de = x => { const y = GW.analyser(x, '', {}), k = y.conflits[0] || Object.keys(TERRE).find(c => TERRE[c].includes(y.pays[0])); return k ? [k] : []; };
    const l = de(t); return l.length ? l : [...new Set(p.split(/[;:()]|\.\s/).flatMap(de))].slice(0, 3);
  }
  A.priorites = () => { const s = A.synthese(); return s && s.pri ? s.pri.map(p => { const t = chapeau(p), x = suite(p, t); return { titre: t, ...x, sur: x.points.map(q => sujets(q, q)[0] || ''), conflits: sujets(p, t) }; }) : []; };

  /* ---------- PAGE : ACCUEIL ----------
     Un seul écran. En tête, les priorités de la semaine, la première déjà ouverte ; en pied, les dernières nouvelles.
     Rien ne défile seul et rien n'attend plus bas. Le globe tourne vers ce qu'on lit. */
  let quitter = null, reprendre = null, surFait = null, vise = null;
  const versFait = g => { const x = g.tete; return `<a class="titre" href="${lien(x.u)}" target="_blank" rel="noopener noreferrer" title="${x.f ? 'Titre traduit. Original : ' + esc(x.t) : esc(x.t)}">${esc(titre(x))}</a>`; };
  /* Un fait repris partout se lit chez la source la mieux cotée, en français si possible, sans jamais revenir à une dépêche plus ancienne ;
     une alerte grave garde la dépêche qui l'a déclenchée. */
  const vitrine = g => { if (g.l > 1) return g; const v = x => rangCote((S[x.s] || {}).cote) * 10 + ((S[x.s] || {}).langue === 'fr' ? 6 : 0); return { ...g, tete: [g.tete, ...g.autres].filter(x => x.ms >= g.tete.ms).sort((a, b) => v(b) - v(a) || b.ms - a.ms)[0] }; };
  A.pages[''] = { titre: 'Accueil', fin() { if (quitter) quitter(); quitter = reprendre = surFait = null; O.relier(null); }, rendre(v) {
    const mnt = Date.parse(A.veille ? A.veille.genere : Date.now()), age = g => (mnt - g.ms) / HEURE, grave = g => g.l > 1 ? g.l : 0;
    /* Deux blocs, un par lieu, les faits graves d'abord : une nouvelle ne peut donc figurer que dans un seul. */
    const poids = g => (g.c.includes('c_aes') ? 3 : 0) + Math.min(g.n, 5) + g.l * 2 - age(g) / 8;
    const aes = A.groupes.filter(g => age(g) <= 48 && groupeAES(g)).sort((a, b) => grave(b) - grave(a) || poids(b) - poids(a)).slice(0, 5).map(vitrine);
    /* Ailleurs, un seul fait par lieu, pour que cinq nouvelles donnent une vue d'ensemble. */
    const portee = g => g.n + (g.c.length ? 2 : 0) + (GW.pertinence(g.tete.z, g.tete.h) === 'A' ? 2 : 0) + GW.proximite(g.tete.p, g.tete.c), vus = new Set();
    const monde = A.groupes.filter(g => !groupeAES(g) && (g.l > 1 ? age(g) <= 48 : g.n >= 3 && g.tete.h && age(g) <= 36)).sort((a, b) => grave(b) - grave(a) || portee(b) - portee(a) || b.ms - a.ms).filter(g => { const q = nomLieu(g.tete); return !vus.has(q) && vus.add(q); }).slice(0, 5).map(vitrine);
    const s = A.synthese(), date = A.dossiers && A.dossiers.generatedAt, vieille = date ? Date.now() - Date.parse(date) > 5 * JOUR : false;
    const liens = c => !c.length ? '' : `<p class="liens">${c.length === 1 ? `<a href="#/dossiers/${c[0]}">Lire l’analyse du conflit</a>` : `<span>Lire les analyses :</span>${c.map(k => `<a href="#/dossiers/${k}">${esc(GW.CONFLIT[k].court)}</a>`).join('')}`}</p>`;
    /* « Ukraine, sans cycle trilatéral… » : le nom du lieu ouvre l'analyse, ce qui évite une ligne de liens. */
    const nomme = x => { const n = x.indexOf(','); return n > 0 && n < 40 ? n : 0; }, relie = (x, c) => { const n = nomme(x); return c && n ? `<a href="#/dossiers/${c}">${esc(x.slice(0, n))}</a>${esc(x.slice(n))}` : esc(x); };
    const volet = (t, corps, o) => `<li${o.cle ? ` data-v="${o.cle}"` : ''}${o.sorte ? ` class="${o.sorte}"` : ''}>${corps ? `<details name="priorite"${o.ouvert ? ' open' : ''}><summary><span class="intitule">${esc(t)}</span></summary><div class="dedans">${corps}</div></details>` : `<p class="seul">${esc(t)}</p>`}</li>`;
    const P = A.priorites().map(p => ({ t: p.titre, cle: p.conflits.join(), corps: (p.texte ? `<p>${esc(p.texte)}</p>` : '') + (p.points.length ? `<ul>${p.points.map((x, k) => `<li>${relie(x, p.sur[k])}</li>`).join('')}</ul>` : '') + liens(p.conflits.filter(c => !p.sur.some((k, n) => k === c && nomme(p.points[n])))) })), premier = P.findIndex(p => p.corps);
    const garde = s && !s.brut && (s.croise || s.vigilance) ? volet(!s.croise ? 'À surveiller' : !s.vigilance ? 'Effets sur l’AES' : 'Effets sur l’AES, et points à surveiller', (s.croise ? `<p>${esc(maj(court(s.croise)))}</p>` : '') + (s.vigilance ? A.enListe(s.vigilance) : ''), { sorte: 'veiller' }) : '';
    const tete = !s ? vide('La synthèse n’a pas pu être chargée.') : `<ol class="priorites">${s.brut ? volet('Lire la synthèse', `<p>${esc(s.brut)}</p>`, { sorte: 'veiller', ouvert: 1 }) : P.map((p, k) => volet(p.t, p.corps, { cle: p.cle, ouvert: k === premier })).join('') + garde}</ol>`;
    const L = [aes, monde], NOMS = [['Burkina Faso et AES', '#/alertes?zone=aes'], ['Ailleurs dans le monde', '#/alertes?zone=hors']], rien = A.veille ? 'Aucun fait marquant sur les dernières 48 heures.' : 'Les nouvelles n’ont pas pu être chargées. Vérifie la connexion, puis recharge la page.';
    v.innerHTML = `<section class="accueil"><h1>Priorités de la semaine</h1>${date ? `<p class="sous"${vieille ? ' data-etat="vieux"' : ''}>Synthèse rédigée le ${dateFr(date)}${vieille ? ', à relire avec prudence' : ''}. <a href="#/livrables?type=jour">La lire en entier</a></p>` : ''}${tete}</section>
      <section class="fil" aria-label="Dernières nouvelles"><ul>${NOMS.map(([t, h], k) => `<li><header><h2><a href="${h}">${t}</a></h2>${L[k].length > 1 ? `<button type="button" data-n="${k}"></button>` : ''}</header><div class="fait">${L[k].length ? '' : vide(rien)}</div></li>`).join('')}</ul><p class="releve petit-ecran"></p></section>`;
    fraicheur(); scene(v, L);
  } };
  /* Les volets s'ouvrent un à un ; le globe suit la priorité ouverte, ou la nouvelle que l'on survole. */
  function scene(v, L) {
    const P = [...v.querySelectorAll('.priorites>li')], D = P.map(e => e.querySelector('details')).filter(Boolean), F = [...v.querySelectorAll('.fil li')], rang = L.map(() => 0); let retour;
    const ouverte = () => { const d = D.find(e => e.open); return d && d.parentNode; };
    surFait = li => {
      vise = li; const z = li || ouverte(), pri = z && z.closest('.priorites'); [...P, ...F].forEach(e => e.classList.toggle('vise', e === z));
      if (!z || !z.dataset.v || !A.viser(z.dataset.v)) { O.repos(-1.5, 12.3); return O.relier(null); }
      O.relier(pri ? z.querySelector('.intitule') : null);
    };
    function montrer(c, n, geste) {
      const l = L[c]; if (!l.length) return; rang[c] = n % l.length; const z = F[c], g = l[rang[c]], x = g.tete, f = z.querySelector('.fait'), b = z.querySelector('button'); z.dataset.v = lieu(x);
      f.innerHTML = `${versFait(g)}<p>${g.l > 1 ? niv(g.l) : ''}<span>${x.i ? 'Date non fournie' : maj(quand(x.ms))}, ${esc(nomSource(x))}${g.n > 1 ? `, ${nb(g.n)} sources` : ''}</span></p>`; typo(f);
      if (b) { b.textContent = `${rang[c] + 1} sur ${l.length}`; b.setAttribute('aria-label', `Nouvelle ${rang[c] + 1} sur ${l.length}. Voir la suivante`); }
      if (geste) { f.classList.remove('change'); void f.offsetWidth; f.classList.add('change'); surFait(z); }
    }
    L.forEach((l, c) => montrer(c, 0));
    v.querySelectorAll('.fil button').forEach(b => b.onclick = () => montrer(+b.dataset.n, rang[+b.dataset.n] + 1, true));
    D.forEach(d => { d.ontoggle = () => { if (d.open) D.forEach(q => { if (q !== d) q.open = false; }); surFait(null); }; });
    /* Quand la souris quitte les textes, le globe revient à la priorité ouverte. */
    v.querySelectorAll('.priorites,.fil ul').forEach(z => { z.onpointerleave = () => { clearTimeout(retour); retour = setTimeout(() => surFait && surFait(null), 700); }; z.onpointerenter = () => clearTimeout(retour); });
    /* Un point sur le globe par alerte élevée ou critique des deux blocs ; un clic l'affiche. */
    const points = () => O.marquer(L.flatMap((l, c) => l.map((g, n) => { const r = g.l > 1 && repere(lieu(g.tete)); return r && { id: c + '-' + n, lo: r.lo, la: r.la, coul: 'a' + g.l, b: `${nomLieu(g.tete)}\n${titre(g.tete)}` }; })).filter(Boolean));
    O.surMarque = id => { const [c, n] = id.split('-'); montrer(+c, +n, true); }; O.surPays = p => { if (GW.PAYS[p]) location.hash = '#/depeches?sujet=p' + p; };
    reprendre = () => { points(); surFait(null); }; quitter = () => clearTimeout(retour); reprendre();
  }

  /* ---------- PAGE : ALERTES ---------- */
  A.pages.alertes = { titre: 'Actualité', rendre(v, arg, q) {
    const f = { n: ['1', '2', '3'].includes(q.get('niveau')) ? q.get('niveau') : '2', z: ['aes', 'hors'].includes(q.get('zone')) ? q.get('zone') : 'tout' };
    const dans = g => f.z === 'tout' || (f.z === 'aes') === groupeAES(g);
    const tous = A.groupes.filter(g => g.l), l = tous.filter(g => g.l >= +f.n && dans(g)), parJour = {};
    l.forEach(g => { const j = GW.jourDe(g.tete.ms); (parJour[j] = parJour[j] || []).push(g); });
    const c = (nom, val, choix) => `<div class="choix" role="group" aria-label="${nom === 'n' ? 'Niveau' : 'Zone'}">${choix.map(([k, t]) => `<button type="button" data-f="${nom}" data-v="${k}" aria-pressed="${val === k}">${t}</button>`).join('')}</div>`;
    const compte = n => tous.filter(g => g.l >= n && dans(g)).length;
    v.innerHTML = A.entete('Actualité', 'Les faits graves des sept derniers jours, dans l’AES, dans son voisinage et dans les dix conflits suivis. <a href="#/methode">Comment sont-ils repérés ?</a>') + A.volets(A.VOLETS.actualite, '#/alertes')
      + `<div class="filtres">${c('n', f.n, [['2', `Élevées et critiques (${compte(2)})`], ['3', `Critiques (${compte(3)})`], ['1', `Toutes (${compte(1)})`]])}<span class="barre"></span>${c('z', f.z, [['tout', 'Partout'], ['aes', 'AES'], ['hors', 'Hors de l’AES']])}</div><div id="silence"></div>`
      + `<section>${Object.keys(parJour).sort().reverse().map(j => `<h2 class="jour">${maj(jourLong(j + 'T12:00Z'))}</h2>${liste(parJour[j].sort((a, b) => b.l - a.l || b.ms - a.ms), { court: 1, seule: 1 })}`).join('') || vide(tous.length ? 'Aucune alerte de ce niveau dans cette zone.' : 'Aucune alerte sur les sept derniers jours.')}</section>`;
    v.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { f[b.dataset.f] = b.dataset.v; A.remplacer(`#/alertes?niveau=${f.n}&zone=${f.z}`); });
    if (['tout', 'aes'].includes(f.z)) direSilence();
  } };
  // Il faut la liste entière pour l'affirmer : tant qu'elle charge, la page ne dit rien.
  A.silence = () => (A.partiel || !A.veille ? '' : GW.silence(A.veille.items, Date.parse(A.veille.genere)));
  function direSilence() { const z = $('#silence'), t = z && A.silence(); if (t) { z.innerHTML = `<p class="mention">${esc(t)}</p>`; typo(z); } }

  /* ---------- PAGE : DÉPÊCHES ---------- */
  A.pages.depeches = { titre: 'Actualité', rendre(v, arg, q) {
    const f = { sujet: q.get('sujet') || '', theme: q.get('theme') || '', bloc: q.get('origine') || '', jours: q.get('jours') || '7', q: q.get('q') || '' }; let vus = 20;
    const opt = (val, l) => l.map(([k, t]) => `<option value="${k}"${k === val ? ' selected' : ''}>${esc(t)}</option>`).join('');
    v.innerHTML = A.entete('Actualité', 'Les dépêches les plus utiles à l’AES, gardées un à sept jours selon leur importance.') + A.volets(A.VOLETS.actualite, '#/depeches')
      + `<form class="filtres cherche" onsubmit="return false"><input type="search" data-f="q" placeholder="Chercher un mot ou un lieu" aria-label="Rechercher" value="${esc(f.q)}">
      <select data-f="sujet" aria-label="Sujet"><option value="">Tous les sujets</option><optgroup label="Région">${opt(f.sujet, [['bf', 'Burkina Faso'], ['aes', 'AES, les trois pays'], ['voisins', 'Voisinage de l’AES']])}</optgroup><optgroup label="Conflits suivis">${opt(f.sujet, GW.CONFLITS.map(c => [c.id, c.court]))}</optgroup><optgroup label="Zones">${opt(f.sujet, GW.ZONES.map(z => ['z' + z.id, z.label]))}</optgroup>${/^p[A-Z]{2}$/.test(f.sujet) ? `<optgroup label="Pays">${opt(f.sujet, [[f.sujet, nomPays(f.sujet.slice(1))]])}</optgroup>` : ''}</select>
      <select data-f="theme" aria-label="Thème"><option value="">Tous les thèmes</option>${opt(f.theme, GW.THEMES.map(t => [t.code, t.label]))}</select>
      <select data-f="bloc" aria-label="Origine des médias"><option value="">Toutes les origines</option>${opt(f.bloc, Object.entries(GW.BLOCS))}</select>
      <select data-f="jours" aria-label="Période">${opt(f.jours, [['1', 'Dernières 24 heures'], ['3', 'Trois derniers jours'], ['7', 'Sept derniers jours']])}</select></form><section class="bloc" id="liste"></section>`;
    const zone = $('#liste'), mnt = Date.parse(A.veille ? A.veille.genere : Date.now());
    const garde = x => (!f.sujet || (f.sujet === 'bf' ? x.p.includes('BF') : f.sujet === 'aes' ? estAES(x) : f.sujet === 'voisins' ? x.p.some(p => GW.VOISINS.includes(p)) : f.sujet[0] === 'z' ? x.z === +f.sujet.slice(1) : f.sujet[0] === 'p' ? x.p.includes(f.sujet.slice(1)) : x.c.includes(f.sujet)))
      && (!f.theme || x.h === f.theme) && (!f.bloc || (S[x.s] || {}).bloc === f.bloc) && mnt - x.ms <= f.jours * JOUR;
    function dessiner() {
      const mq = GW.norm(f.q).trim().split(' ').filter(Boolean), texte = x => x.q || (x.q = GW.norm(x.t + ' ' + (x.f || '') + ' ' + (x.r || '') + ' ' + nomSource(x)));
      const l = grouper((A.veille ? A.veille.items : []).filter(x => garde(x) && mq.every(m => texte(x).includes(m)))).sort((a, b) => !!a.tete.i - !!b.tete.i);   // sans date, un article ne peut pas passer pour le plus récent
      zone.innerHTML = `<header><h2>${pluriel(l.length, 'fait', 'faits')}</h2>${l.length > vus ? `<span class="petit">Les ${vus} plus récents</span>` : ''}</header>` + liste(l.slice(0, vus), { resume: 1 }, 'Aucune dépêche ne correspond : élargis la période ou retire un filtre.') + (l.length > vus ? `<p style="text-align:center;margin-top:12px"><button type="button" class="btn" id="plus">Afficher la suite</button></p>` : '');
      typo(zone); const p = $('#plus'); if (p) p.onclick = () => { vus += 40; dessiner(); };
    }
    v.querySelectorAll('[data-f]').forEach(e => e.oninput = () => { f[e.dataset.f] = e.value; vus = 20; clearTimeout(e.t); e.t = setTimeout(() => { const u = new URLSearchParams(); if (f.sujet) u.set('sujet', f.sujet); if (f.theme) u.set('theme', f.theme); if (f.bloc) u.set('origine', f.bloc); if (f.jours !== '7') u.set('jours', f.jours); if (f.q) u.set('q', f.q); history.replaceState(null, '', '#/depeches' + (u.size ? '?' + u : '')); dessiner(); }, e.type === 'search' ? 180 : 0); });
    dessiner();
  } };

  /* ---------- PAGE : CONFLITS ---------- */
  /* Les scénarios sont rédigés avec les dossiers, sous quatre formes : « Probable - … », « Déclencheur : … Probabilité élevée… »,
     « … Probabilité : moyenne à trois mois », « … (probabilité moyenne) → … ». On en tire la probabilité et l'échéance, dites avec les mots de l'analyse : le degré de certitude ne change jamais. */
  A.scenarios = d => ((d && d.scenarios) || []).map(t => {
    let s = String(t).trim(), k = 1, quand = '', mots = ''; const m = /^(Probable|Plausible|Possible|Moins probable[^-–—:]*|Peu probable[^-–—:]*)\s*[-–—:]\s*/i.exec(s), dit = /\(?\s*probabilité\s*:?\s*(faible|moyenne|élevée)(?:\s+à\s+(moyenne|élevée))?\s*(?:à|sur)?\s*([^().→]*)\)?\.?/i.exec(s), bas = x => x.toLowerCase();
    if (m) { mots = maj(m[1].trim()); k = /^(moins|peu)/i.test(m[1]) ? 2 : /^prob/i.test(m[1]) ? 0 : 1; s = s.slice(m[0].length); const f = /\s*\(([^()]*\b(?:mois|ans?|semaines?)\b[^()]*)\)\.?$/.exec(s); if (f) { quand = f[1]; s = s.slice(0, f.index); } }
    else if (dit) { mots = 'Probabilité ' + bas(dit[1]) + (dit[2] ? ' à ' + bas(dit[2]) : ''); k = bas(dit[1]) === 'faible' ? 2 : bas(dit[1]) === 'élevée' || bas(dit[2] || '') === 'élevée' ? 0 : 1; quand = dit[3].trim(); s = (s.slice(0, dit.index) + s.slice(dit.index + dit[0].length)).replace(/\s+/g, ' ').trim(); }
    const [q, ...r] = s.replace(/^Déclencheur\s*:\s*/i, '').split('→'), net = x => maj(x.replace(/^\s*conséquence\s*:\s*/i, '').trim().replace(/[\s.;]+$/, ''));
    return { k, mots, quand: quand && !/^dans/.test(quand) ? 'à ' + quand.replace(/^(\d+) à (\d+)/, '$1-$2') : quand, si: net(q), alors: net(r.join('→')) };
  }).sort((x, y) => x.k - y.k);
  const scenario = x => `<div class="scenario c${x.k}"><p class="chance">${esc(x.mots || 'Scénario')}${x.quand ? `<span>${esc(x.quand)}</span>` : ''}</p><p class="si">${esc(x.si)}</p>${x.alors ? `<p class="alors">${esc(x.alors)}</p>` : ''}</div>`;
  A.pages.dossiers = { titre: 'Conflits', rendre(v, id) {
    const B = (A.dossiers && A.dossiers.byConflict) || {};
    if (id && GW.CONFLIT[id]) return dossier(v, id, B[id]);
    /* Les conflits liés aux priorités de la semaine passent devant. */
    const rang = {}; A.priorites().forEach((p, k) => p.conflits.forEach(c => { if (!rang[c]) rang[c] = k + 1; })); const l = GW.CONFLITS.slice().sort((x, y) => (rang[x.id] || 9) - (rang[y.id] || 9));
    v.innerHTML = A.entete('Conflits', 'Dix conflits suivis : ce qui est en jeu, et ce qui peut se passer ensuite. Un clic ouvre l’analyse complète.')
      + (A.dossiers ? '' : `<div class="avis">Les analyses n’ont pas pu être chargées. Vérifie la connexion, puis recharge la page.</div>`)
      + `<ul class="dossiers">${l.map(c => { const d = B[c.id], s = A.scenarios(d)[0]; return `<li data-v="${c.id}"><a href="#/dossiers/${c.id}"><div><h2>${esc(c.court)}</h2>${rang[c.id] ? `<span class="prio">Priorité ${rang[c.id]}</span>` : ''}</div><p>${d ? esc(d.enjeu) : A.dossiers ? 'Cette analyse n’a pas encore été rédigée.' : ''}</p>${s ? scenario(s) : ''}</a></li>`; }).join('')}</ul>`;
  } };
  const recentes = id => A.partiel ? vide(enAttente()) : A.veille ? liste(A.duConflit(id).slice(0, 5), { court: 1 }, 'Aucune dépêche sur sept jours.') : vide('Les dépêches n’ont pas pu être chargées.');
  function dossier(v, id, d) {
    const c = GW.CONFLIT[id], F = (window.GW_FICHES || {})[id] || {}, sc = A.scenarios(d);
    const ul = a => `<ul>${(a || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`, partie = (cle, t, corps) => `<h3 id="p-${cle}">${t}</h3>${corps}`;
    v.innerHTML = `<p class="retour"><a href="#/dossiers">Tous les conflits</a></p>` + A.entete(esc(c.nom), d ? esc(d.enjeu) : '', `<a class="btn fort" href="#/livrables?type=note&conflit=${id}">${i('document')}En faire une note</a>`)
      + (d ? `<div class="filtres sommaire"><div class="choix" role="group" aria-label="Aller à">${[['situation', 'Situation'], ['causes', 'Causes'], ['aes', 'Effets sur l’AES'], ['scenarios', 'Scénarios'], ['surveiller', 'À surveiller'], ['acteurs', 'Acteurs'], ['sources', 'Sources']].map(([k, t]) => `<button type="button" data-aller="p-${k}">${t}</button>`).join('')}</div></div>` : '')
      + `<div class="grille g21"><div class="pile"><article class="bloc texte">${d ? `<h2>${esc(d.titre)}</h2><p class="petit">Analyse rédigée le ${dateFr(d.maj)}. Niveau de confiance : ${esc(d.confiance)}.</p>
        ${partie('situation', 'Situation', A.enListe(d.situation))}${partie('causes', 'Causes', `<p>${esc(d.causes)}</p>`)}${partie('aes', 'Effets sur l’AES', `<p>${esc(d.consequencesAES)}</p>`)}${partie('scenarios', 'Scénarios', sc.map(scenario).join(''))}${partie('surveiller', 'À surveiller', ul(d.surveiller))}${partie('acteurs', 'Acteurs', ul(d.acteurs))}${partie('sources', 'Sources de l’analyse', ul(d.sources))}` : vide(A.dossiers ? 'Cette analyse n’a pas encore été rédigée.' : 'L’analyse n’a pas pu être chargée.')}</article></div>
      <div class="pile"><section class="bloc"><header><h2>Dernières dépêches</h2><a href="#/depeches?sujet=${id}">Toutes</a></header><div id="d-depeches" data-id="${id}">${recentes(id)}</div></section>
      <section class="bloc"><h2>Repères</h2>${F.cle ? `<p class="petit" style="margin:6px 0 10px">${esc(F.cle)}</p>` : ''}<ul class="frise">${(F.dates || []).slice().reverse().map(([j, t]) => `<li><time>${j.split('-').reverse().join('/')}</time><span>${esc(t)}</span></li>`).join('')}</ul></section>
      </div></div>`;
    v.querySelectorAll('[data-aller]').forEach(b => b.onclick = () => { const z = document.getElementById(b.dataset.aller), h = v.querySelector('.sommaire').offsetHeight; scrollTo({ top: z.getBoundingClientRect().top + scrollY - 64 - h - 8, behavior: calme() }); });
  }

  /* ---------- PAGE : CARTE (fond Natural Earth intégré au site, projection Equal Earth) ---------- */
  let monde = null, attente = null; const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  const chargerMonde = () => attente || (attente = fetch('monde.json').then(r => r.ok ? r.json() : null).then(m => monde = m, () => null).then(m => { if (!m) attente = null; return m; }));
  const projeter = (lo, la) => { const r = Math.PI / 180, l = ((lo - monde.L0 + 540) % 360 - 180) * r, t = Math.asin(Math.sqrt(3) / 2 * Math.sin(la * r)), q = t * t, a = [1.340264, -0.081106, 0.000893, 0.003796]; return [2 * Math.sqrt(3) * l * Math.cos(t) / (3 * (9 * a[3] * q ** 4 + 7 * a[2] * q ** 3 + 3 * a[1] * q + a[0])) * monde.K, -t * (a[3] * q ** 4 + a[2] * q ** 3 + a[1] * q + a[0]) * monde.K]; };
  const CADRES = { monde: ['Monde', -1560, -800, 3140, 1480], afrique: ['Afrique', -435, -480, 1120, 960], sahel: ['Afrique de l’Ouest', -345, -345, 510, 330], orient: ['Moyen-Orient', 90, -560, 660, 440] };
  A.pages.carte = { titre: 'Carte et chiffres', async rendre(v, arg, q) {
    const mode = q.get('vue') === 'pays' ? 'pays' : 'conflits', cadre = CADRES[q.get('cadre')] ? q.get('cadre') : 'monde', C = CADRES[cadre].slice(), bt = (n, nom, val, l) => `<div class="choix" role="group" aria-label="${nom}">${l.map(([k, t]) => `<button type="button" data-${n}="${k}" aria-pressed="${k === val}">${t}</button>`).join('')}</div>`;
    v.innerHTML = `<div class="entete"><div><h1>Carte et chiffres</h1><p>Articles ${mode === 'pays' ? 'citant chaque pays' : 'sur chaque conflit'} en sept jours : l’attention des médias, et non la gravité.</p></div><section id="c-detail" tabindex="-1" aria-label="Classement et détail"></section></div>` + A.volets(A.VOLETS.chiffres, '#/carte')
      + `<div class="filtres">${bt('m', 'Que compter', mode, [['conflits', 'Conflits suivis'], ['pays', 'Pays cités']])}<span class="barre"></span>${bt('z', 'Région', cadre, Object.entries(CADRES).map(([k, c]) => [k, c[0]]))}</div><section id="carte"><div class="toile">${vide('Chargement de la carte…')}</div>${mode === 'pays' ? `<div class="legende">${['Moins de 20', '20 à 99', '100 à 299', '300 et plus'].map((t, k) => `<span><i style="background:var(--q${k + 1})"></i>${t}</span>`).join('')}</div>` : ''}<p class="petit discret">Fond : Natural Earth. Tracés très simplifiés, sans valeur de position sur les frontières ni sur les territoires contestés.</p></section>`;
    v.querySelectorAll('[data-m]').forEach(b => b.onclick = () => A.remplacer(`#/carte?vue=${b.dataset.m}&cadre=${cadre}`)); v.querySelectorAll('[data-z]').forEach(b => b.onclick = () => A.remplacer(`#/carte?vue=${mode}&cadre=${b.dataset.z}`));
    if (!monde && !(await chargerMonde())) throw new Error('fond de carte absent');
    const el = v.querySelector('.toile'), z = $('#c-detail'); if (!el || !z) return; if (!A.stats) { el.innerHTML = vide('Les statistiques n’ont pas pu être chargées.'); return; }
    /* Le cadre s'élargit à la forme de l'écran, pour que la carte occupe toute la place. */
    const F = el.clientWidth / Math.max(200, el.clientHeight), lx = Math.max(C[3], C[4] * F), ly = Math.max(C[4], C[3] / F); C[1] -= (lx - C[3]) / 2; C[2] -= (ly - C[4]) / 2; C[3] = lx; C[4] = ly;
    const J = A.stats.jours, js = semaine(), [, X, Y, W, H] = C, u = W / Math.max(300, el.clientWidth);   // u : un pixel de l'écran, en unités de la carte
    const dedans = p => p.x > X + 4 * u && p.x < X + W - 4 * u && p.y > Y + 4 * u && p.y < Y + H - 4 * u;
    const pays = {}; GW.LISTE_PAYS.forEach(p => { const n = GW.somme(J, js, d => d.p[p.code]), [x, y] = projeter(p.lng, p.lat); pays[p.code] = { id: p.code, nom: p.nom, n, x, y }; });
    let s = Object.entries(monde.pays).map(([k, d]) => { const p = pays[k]; return `<path d="${d}" fill="var(--${mode === 'pays' ? 'q' + (p ? rang(p.n) : 0) : 'terre'})"${mode === 'pays' && p ? ` class="p" data-id="${k}" data-b="${esc(p.nom + '\n' + pluriel(p.n, 'article', 'articles'))}"` : ''}/>`; }).join('');
    const l = (mode === 'pays' ? Object.values(pays) : GW.CONFLITS.map(c => { const [x, y] = projeter(c.lng, c.lat); return { id: c.id, nom: c.court, n: GW.somme(J, js, d => d.c[c.id]), x, y }; })).filter(p => p.n).sort((a, b) => b.n - a.n), max = Math.max(1, ...l.map(p => p.n)), pris = [];
    /* Un nom ne s'écrit que s'il ne recouvre ni un autre nom ni un cercle ; les nombres se lisent dans le classement. */
    const libre = (x, y, w, h) => { if (x < X || x + w > X + W || y < Y || y + h > Y + H || pris.some(r => x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1])) return false; pris.push([x, y, w, h]); return true; };
    const nom = (p, r) => { const w = p.nom.length * 7.1 * u, h = 16 * u; for (const [x, y, a] of r ? [[p.x + r + 5 * u, p.y - h / 2, 'start'], [p.x - r - 5 * u - w, p.y - h / 2, 'end'], [p.x - w / 2, p.y + r + 2 * u, 'middle'], [p.x - w / 2, p.y - r - h - 2 * u, 'middle']] : [[p.x - w / 2, p.y - h / 2, 'middle'], [p.x - w / 2, p.y - h * 1.5, 'middle'], [p.x - w / 2, p.y + h * .5, 'middle'], [p.x - w / 2, p.y + h * 1.4, 'middle']]) if (libre(x, y, w, h)) return `<text x="${a === 'start' ? x : a === 'end' ? x + w : x + w / 2}" y="${y + h * .78}" text-anchor="${a}" style="font-size:${13 * u}px;stroke-width:${3 * u}px">${esc(p.nom)}</text>`; return ''; };
    const vus = l.filter(dedans);
    if (mode === 'conflits') { const e = Math.min(1, Math.max(.55, el.clientWidth / 900)), R = p => (5 + 21 * e * Math.sqrt(p.n / max)) * u; vus.forEach(p => pris.push([p.x - R(p), p.y - R(p), 2 * R(p), 2 * R(p)])); s += vus.map(p => `<circle class="p" data-id="${p.id}" cx="${p.x}" cy="${p.y}" r="${R(p)}" tabindex="0" role="button" data-b="${esc(p.nom + '\n' + pluriel(p.n, 'article', 'articles'))}" aria-label="${esc(p.nom)}, ${pluriel(p.n, 'article', 'articles')}" stroke-width="${2 * u}"/>`).join('') + vus.map(p => nom(p, R(p))).join(''); }
    else s += vus.slice(0, cadre === 'monde' ? 16 : 40).map(p => nom(p, 0)).join('');
    el.innerHTML = `<svg viewBox="${X} ${Y} ${W} ${H}" role="group" aria-label="Carte, ${C[0]}" style="--trait-carte:${.7 * u}px">${s}</svg>`;
    /* Le classement dit aussi si l'attention monte ou retombe : part de chaque sujet, comparée à la semaine d'avant. */
    const evo = {}, M7 = A.mesurer(7), note = v.querySelector('#carte>.discret'); if (A.prudence(M7)) note.textContent += ' ' + A.prudence(M7); M7[mode].forEach(x => { evo[x.id] = x.evol; });
    const detail = (id, geste) => {
      const p = l.find(x => x.id === id); z.dataset.id = id || ''; el.querySelectorAll('.p').forEach(e => e.classList.toggle('choisi', e.dataset.id === id));
      if (!p) z.innerHTML = vus.length ? `<h2>Les plus cités</h2><table><tbody>${vus.slice(0, 10).map(x => `<tr><td><button type="button" class="btn nu" data-d="${x.id}">${esc(x.nom)}</button></td><td class="n">${nb(x.n)}</td><td class="evol">${evo[x.id] === undefined || evo[x.id] === null ? '' : A.evolution(evo[x.id])}</td></tr>`).join('')}</tbody></table>` : vide('Aucun article compté dans cette région.');
      else {
        if (A.partiel && !A.panne) A.entiere.then(() => { if (z.isConnected && z.dataset.id === id) detail(id); });
        const g = A.groupes.filter(x => mode === 'pays' ? x.tete.p.includes(id) : x.c.includes(id)).sort((a, b) => b.l - a.l || b.n - a.n || b.ms - a.ms).slice(0, large() ? 3 : 5);
        z.innerHTML = `<h2>${esc(p.nom)}</h2><p class="petit">${pluriel(p.n, 'article', 'articles')} en sept jours. <a href="${mode === 'pays' ? '#/depeches?sujet=p' + id : '#/dossiers/' + id}">${mode === 'pays' ? 'Voir les dépêches gardées' : 'Lire l’analyse'}</a></p>${A.partiel ? vide(enAttente()) : liste(g, { court: 1 }, A.veille ? 'Aucune dépêche conservée.' : 'Les dépêches n’ont pas pu être chargées.')}<button type="button" class="btn nu" id="c-retour">Revenir au classement</button>`; $('#c-retour').onclick = () => detail(null, 1);
      }
      z.querySelectorAll('[data-d]').forEach(b => b.onclick = () => detail(b.dataset.d, 1)); typo(z);
      if (geste) { z.focus({ preventScroll: true }); if (!large()) z.scrollIntoView({ block: 'start', behavior: calme() }); }
    };
    el.onclick = e => { const p = e.target.closest('[data-id]'); if (p) detail(p.dataset.id, 1); }; el.onkeydown = e => { const p = e.target.closest('[data-id]'); if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); detail(p.dataset.id, 1); } }; detail(null);
  } };

  /* ---------- PAGE : SOURCES ---------- */
  const panne = e => /403|401/.test(e) ? 'refuse la lecture automatique' : /404|410/.test(e) ? 'adresse du flux introuvable' : /429/.test(e) ? 'limite les visites' : /5\d\d/.test(e) ? 'site en panne' : e || 'ne répond pas';
  A.pages.sources = { titre: 'Sources et méthode', rendre(v, arg) {
    const st = A.stats || { genere: new Date().toISOString(), jours: {}, sources: {} }, js = GW.periode(st.jours, GW.jourDe(Date.parse(st.genere || Date.now())), 7);
    const L = GW_SOURCES.map(s => { const x = st.sources[s.id]; return { s, n: GW.somme(st.jours, js, d => (d.s || {})[s.id]), x: x || {}, neuve: !x, muette: !!(x && x.e), vieux: x && x.d && Date.parse(st.genere) - Date.parse(x.d) > 45 * JOUR }; });
    const f = { q: '', etat: '' }, main = arg === 'main', voir = { tout: false };
    v.innerHTML = A.entete('Sources et méthode', main ? 'Ces sites comptent, mais l’agent ne peut pas les lire : c’est à toi de les ouvrir de temps en temps.' : A.stats ? `Un programme automatique, appelé ici l’agent, lit ${L.length} sources pour toi ; ${L.filter(l => !l.muette && !l.neuve).length} ont répondu au dernier relevé.` : 'Les chiffres du dernier relevé n’ont pas pu être chargés.')
      + A.volets(A.VOLETS.propos, main ? '#/sources/main' : '#/sources')
      + (main ? `<div class="grille g2">${[['Sites officiels', GW_OFFICIELS_MANUELS], ['Médias et centres de recherche', GW_SOURCES_MANUELLES]].map(([t, l]) => `<section class="bloc"><h2>${t}</h2><ul class="simple">${l.map(s => `<li><a href="${lien(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.nom)}</a></li>`).join('')}</ul></section>`).join('')}</div>`
      : `<div class="cotes"><p>Chaque source porte une cote, de A à D :</p><ul>${Object.entries(A.COTES).map(([k, t]) => `<li><span class="cote">${k}</span> ${t}</li>`).join('')}</ul><details><summary>Qui reçoit quelle cote ?</summary><ul class="petit"><li>A : les grands centres de recherche et les agences internationales, dont celles de l’ONU.</li><li>B : la presse de référence, les ONG et les autres centres de recherche.</li><li>C : la presse locale ou généraliste, ainsi que le site de tout gouvernement et de toute armée, quel que soit le pays. Un tel site fait foi pour ses décisions, mais son récit des faits se recoupe.</li><li>D : un média qui exprime une position, notamment celle d’un État.</li></ul></details></div>
        <form class="filtres" onsubmit="return false"><input type="search" data-f="q" placeholder="Chercher une source" aria-label="Chercher une source"><select data-f="etat" aria-label="Lesquelles"><option value="">Toutes les sources</option><option value="of">Sites officiels</option><option value="ok">Celles qui répondent</option><option value="ko">Celles qui sont muettes</option></select><button type="button" class="btn" id="s-tout"></button></form><div id="familles"></div>`);
    if (main) return;
    const tete = '<thead><tr><th>Source</th><th>Cote</th><th class="n">Articles en 7 jours</th><th>Dernier article</th><th>État</th></tr></thead>', rangee = ({ s, n, x, muette, vieux, neuve }) => `<tr><td><a href="${esc(new URL(s.url).origin)}" target="_blank" rel="noopener noreferrer">${esc(s.nom)}</a>${s.officiel ? ' <span class="petit discret">site officiel</span>' : s.etat ? ' <span class="petit discret">média public ou d’État</span>' : ''}</td><td><span class="cote">${s.cote}</span></td><td class="n">${neuve ? '' : nb(n)}</td><td>${x.d ? jourCourt(x.d) + (x.d.slice(0, 4) !== String(new Date().getFullYear()) ? ' ' + x.d.slice(0, 4) : '') : ''}</td><td>${muette ? `<span class="niv niv1">Muette</span> <span class="petit">${esc(panne(x.e))}${x.ok ? `, dernière réponse le ${jourCourt(x.ok)}` : ''}</span>` : neuve ? A.stats ? 'Pas encore lue' : '' : vieux ? 'Répond, mais ne publie plus' : 'Répond'}</td></tr>`;
    /* Une famille par origine, repliée avec son nombre ; une recherche les ouvre d'elle-même. */
    const dess = () => {
      const q = GW.norm(f.q).trim(), l = L.filter(l => (!q || GW.norm(l.s.nom).includes(q)) && (!f.etat || (f.etat === 'of' ? l.s.officiel : f.etat === 'ko' ? l.muette : !l.muette && !l.neuve))).sort((a, b) => b.n - a.n), ouvrir = voir.tout || !!(q || f.etat);
      $('#familles').innerHTML = Object.entries(GW.BLOCS).map(([k, t]) => { const m = l.filter(x => x.s.bloc === k), ko = m.filter(x => x.muette).length; return m.length ? `<details class="famille"${ouvrir ? ' open' : ''}><summary><span class="nom">${esc(t)}</span><span class="combien">${pluriel(m.length, 'source', 'sources')}${ko ? `, dont ${pluriel(ko, 'muette', 'muettes')}` : ''}</span></summary><div class="defile"><table>${tete}<tbody>${m.map(rangee).join('')}</tbody></table></div></details>` : ''; }).join('') || vide('Aucune source ne correspond.');
      $('#s-tout').textContent = voir.tout ? 'Tout replier' : 'Tout déplier'; $('#s-tout').hidden = !!(q || f.etat); typo($('#familles'));
    };
    $('#s-tout').onclick = () => { voir.tout = !voir.tout; dess(); };
    v.querySelectorAll('[data-f]').forEach(e => e.oninput = () => { f[e.dataset.f] = e.value; dess(); }); dess();
  } };

  /* ---------- NAVIGATION ---------- */
  let courante = null;
  function lireAdresse() { const [ch, q] = location.hash.replace(/^#\/?/, '').split('?'); let [p, ...r] = ch.split('/'); let arg = ''; try { arg = decodeURIComponent(r.join('/')); } catch (e) { /* adresse mal recopiée */ } if (p === 'hypotheses') { p = 'dossiers'; arg = ''; } if (p === 'methode' && arg === 'fiabilite') { p = 'sources'; arg = ''; }   // anciennes adresses : les scénarios sont dans chaque conflit, la cote dans les sources
    return { p: A.pages[p] ? p : '', arg, q: new URLSearchParams(q || '') }; }
  function afficher(garder) {
    const { p, arg, q } = lireAdresse(), P = A.pages[p], v = $('#vue');
    if (courante && courante.fin) courante.fin(); courante = P; A.touche = false; masquerBulle(); proposition = null; $('#annonce').classList.remove('la', 'agir');
    document.querySelectorAll('#menu a,#bandeau nav a').forEach(a => a.dataset.p.split(' ').includes(p) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    document.body.dataset.page = v.dataset.page = p || 'situation'; v.className = ''; situer();
    // Une page en panne ne doit jamais emporter les autres.
    const rate = e => { console.error(e); if (courante !== P) return; v.innerHTML = A.entete(P.titre, '', '') + `<div class="avis grave">Cette page n’a pas pu s’afficher (${esc(e.message)}). Les autres restent utilisables.</div>`; };
    // Sans données, on affiche l'erreur seule : écrire « aucune alerte » serait faux. L'accueil garde ses priorités, qui viennent d'un autre fichier.
    const sans = !A.veille && (['alertes', 'depeches', 'livrables'].includes(p) || !p && !A.dossiers);
    try { const r = sans ? void (v.innerHTML = A.entete(P.titre, '', '')) : A.partiel && ['depeches', 'livrables'].includes(p) ? void (v.innerHTML = A.entete(P.titre, '', '') + `<div>${vide(enAttente())}</div>`) : P.rendre(v, arg, q); if (r && r.then) r.then(() => typo(v), rate); typo(v); const h = v.querySelector('.entete h1'); if (h) h.classList.toggle('long', h.textContent.length > 34); nommer(v, P, p, arg); } catch (e) { rate(e); }
    if (sans) v.insertAdjacentHTML('beforeend', `<div class="avis grave" role="alert">${location.protocol === 'file:' ? 'Un double-clic sur le fichier ne suffit pas : le navigateur interdit alors la lecture des données. Ouvre GéoWatch par son adresse en ligne.' : 'La veille n’a pas pu être chargée. Vérifie la connexion, puis recharge la page.'}</div>`);
    if (!garder) { scrollTo(0, 0); v.focus({ preventScroll: true }); }
    if (p === 'dossiers' && GW.CONFLIT[arg]) A.viser(arg); else if (p && !garder && O.pret()) O.repos(-1.5, 12.3); poserGlobe();   // sans sujet précis, le globe revient sur le Burkina Faso
  }
  /* L'onglet porte le nom du conflit ou du volet ouvert ; sur téléphone, ce volet reste visible. */
  function nommer(v, P, p, arg) {
    const ac = v.querySelector('.volets [aria-current]'); document.title = (p === 'dossiers' && GW.CONFLIT[arg] ? GW.CONFLIT[arg].court : ac ? ac.textContent : P.titre) + ' | GéoWatch';
    if (ac && ac.parentNode.scrollWidth > ac.parentNode.clientWidth) ac.parentNode.scrollLeft += ac.getBoundingClientRect().left - ac.parentNode.getBoundingClientRect().left - 24;
  }
  /* Le trait doré du menu s'arrête sous la page ouverte. */
  function situer() { const a = document.querySelector('#menu [aria-current]'), m = $('#menu'), r = m.firstElementChild; m.classList.toggle('ailleurs', !a || !a.offsetWidth); if (!a || !a.offsetWidth) return m.style.setProperty('--ici', '0px'); if (r.scrollWidth > r.clientWidth + 4) r.scrollTo({ left: a.offsetLeft - r.clientWidth / 2 + a.offsetWidth / 2, behavior: 'smooth' }); m.style.setProperty('--ici', (a.offsetLeft + a.offsetWidth / 2 - (r.scrollWidth > r.clientWidth + 4 ? Math.max(0, Math.min(r.scrollWidth - r.clientWidth, a.offsetLeft - r.clientWidth / 2 + a.offsetWidth / 2)) : 0)) + 'px'); }
  // La page est réécrite : on rend le clavier au bouton ou à la liste qui vient de servir.
  A.remplacer = h => { const a = document.activeElement, k = a && a.dataset ? ['f', 'v', 'y', 'o', 'c', 'm', 'z'].filter(n => n in a.dataset).map(n => `[data-${n}="${CSS.escape(a.dataset[n])}"]`).join('') : ''; history.replaceState(null, '', h); afficher(true); const n = k && $('#vue').querySelector(k); if (n) n.focus({ preventScroll: true }); };
  A.afficher = afficher;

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
  /* Trois fichiers, trois dates : il suffit que l'une change pour qu'il y ait du neuf. */
  const etat = () => [A.veille && A.veille.genere, A.stats && A.stats.genere, A.dossiers && A.dossiers.generatedAt].join();
  async function verifier() {
    // Une liste restée incomplète se redemande plus vite qu'une veille qui n'a peut-être pas changé.
    if (Date.now() - A.controle < (A.panne ? 4 : 30) * 60000) return; A.controle = Date.now(); const ancien = etat(), partiel = A.partiel;
    try { await charger(); } catch (e) { return; } if (!A.partiel) A.panne = false; fraicheur(); if (etat() === ancien && partiel === A.partiel) return; if (O.pret()) chargerGlobe();
    /* On ne remet jamais une page à zéro pendant qu'elle est lue ou corrigée : on le propose. */
    if (A.touche || scrollY > 60 || lireAdresse().p === 'livrables') proposer({ texte: 'De nouvelles dépêches sont arrivées. Les afficher', faire() {
      if (lireAdresse().p === 'livrables' && A.brouillon && A.brouillon()) return annoncer('Ta feuille garde tes corrections. Pour la refaire avec les nouvelles dépêches, choisis « Revenir au texte d’origine ».', 7000);
      afficher(true); scrollTo(0, 0);
    } });
    else { afficher(true); annoncer('Veille mise à jour.'); }
  }
  function theme(t) { document.documentElement.dataset.theme = t; $('#b-theme').textContent = t === 'sombre' ? 'Fond clair' : 'Fond sombre'; O.theme(); }
  A.demarrer = async function () {
    theme(document.documentElement.dataset.theme);
    $('#b-theme').onclick = () => { const t = document.documentElement.dataset.theme === 'sombre' ? 'clair' : 'sombre'; try { localStorage.setItem('gw_theme', t); } catch (e) {} theme(t); };
    let ecran = null;   // sur papier, toujours le fond clair
    addEventListener('beforeprint', () => { ecran = document.documentElement.dataset.theme; document.documentElement.dataset.theme = 'clair'; });
    addEventListener('afterprint', () => { if (ecran) document.documentElement.dataset.theme = ecran; ecran = null; });
    const fond = chargerMonde(); await ouvrir(); visite(); fraicheur(); afficher(true);
    if (A.partiel) A.entiere.then(() => { fraicheur(); const { p, arg } = lireAdresse(), z = $('#d-depeches'); if (['depeches', 'livrables'].includes(p)) afficher(true); else if (p === 'alertes' && ['tout', null].concat('aes').includes(new URLSearchParams(location.hash.split('?')[1] || '').get('zone'))) direSilence(); else if (z && p === 'dossiers') { z.innerHTML = recentes(arg); typo(z); } });
    /* Le globe s'ajoute dès que son fond est prêt ; sans lui, le site reste entier. */
    fond.then(m => { if (!m) return; const t = $('#globe'); O.installer(t, m); chargerGlobe(); O.surPointe = (b, x, y) => b ? bulle(b, x, y) : masquerBulle(); poserGlobe(true); O.poser({}, false); const { p, arg } = lireAdresse(); if (reprendre) reprendre(); else if (p === 'dossiers' && GW.CONFLIT[arg]) A.viser(arg); else O.repos(-1.5, 12.3); }).catch(e => console.error(e));
    let tv; const suivre = e => { const z = e.target.closest && e.target.closest('li[data-v]'); if (!z || innerWidth < 761 || z === vise) return; clearTimeout(tv); tv = setTimeout(() => { if (!z.isConnected) return; vise = z; surFait ? surFait(z) : A.viser(z.dataset.v); }, 130); }; document.addEventListener('pointerover', suivre); document.addEventListener('focusin', suivre);
    addEventListener('scroll', () => { if (surFait) O.redessiner(); }, { passive: true });   // le trait doré suit le titre qu'il relie
    // Sur téléphone, la barre d'adresse qui se replie ne doit pas effacer le détail choisi sur la carte.
    let tr, lw = innerWidth; addEventListener('resize', () => { O.taille(); poserGlobe(true); situer(); clearTimeout(tr); tr = setTimeout(() => { if (innerWidth === lw && !large()) return; lw = innerWidth; if (document.body.dataset.page === 'carte') afficher(true); }, 200); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { situer(); poserGlobe(true); });
    $('#vue').addEventListener('pointerdown', () => { A.touche = true; }); $('#vue').addEventListener('keydown', () => { A.touche = true; });
    addEventListener('hashchange', () => afficher());
    setInterval(verifier, 5 * 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) verifier(); });
  };
})();
