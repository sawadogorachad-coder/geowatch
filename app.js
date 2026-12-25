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
  function niv(l) { const t = GW.NIVEAUX[l]; return l ? `<span class="niv niv${l}">${l > 1 ? 'Alerte ' + t.toLowerCase() : t}</span>` : ''; }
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
  /* Un résumé de presse s'arrête avant la phrase qui emploie un mot que nos textes proscrivent ; « […] » signale la coupure. */
  const PROSCRITS = /(?<!\p{L})(?:junte|putschiste|régime militaire|supplétif|military (?:junta|regime))/iu;
  const convenable = r0 => { const r = r0.replace(/\s*(?:L’article .*)?est apparu en premier sur .*$/i, ''); if (!PROSCRITS.test(r)) return r; const p = r.split(/(?<=[.!?…])\s+/), k = p.findIndex(x => PROSCRITS.test(x)); return k > 0 ? p.slice(0, k).join(' ') + ' […]' : ''; };
  function ligne(g, o = {}) {
    const x = g.tete, s = S[x.s] || {}, bouts = [];
    if (g.l > 1 || g.l && o.niveau) bouts.push(niv(g.l));
    if (A.avant && g.ms > A.avant) bouts.push('<span class="neuf">Nouveau</span>');
    bouts.push(`<span><a class="lire" href="${lien(x.u)}" target="_blank" rel="noopener noreferrer" aria-label="Lire l’article de ${esc(s.nom || x.s)}">${esc(s.nom || x.s)}${i('sortir')}</a>${s.cote && !o.bref ? `, <span title="${A.COTES[s.cote]}">cote ${s.cote}</span>` : ''}</span>`);
    bouts.push(`<time datetime="${x.d}">${x.i ? 'date non fournie' : quand(x.ms)}</time>`);
    if (o.pays && x.p.length) bouts.push(`<span>${x.p.slice(0, 3).map(nomPays).join(', ')}</span>`);
    if (x.f) bouts.push(`<span title="Titre original : ${esc(x.t)}">${o.bref ? 'traduit' : 'titre traduit'}</span>`);
    if (g.autres.length) bouts.push(`<button type="button" class="plus" aria-expanded="false" title="${g.n > 1 ? `${nb(g.n)} sources en parlent : voir leurs titres` : 'Autres titres de la même source'}">${g.n > 1 ? pluriel(g.n, 'source', 'sources') : pluriel(g.autres.length, 'autre titre', 'autres titres')}</button>`);
    else if (o.seule) bouts.push('<span>une seule source</span>');
    const autres = g.autres.length ? `<ul class="reprises" hidden>${g.autres.slice(0, 14).map(y => `<li><a href="${lien(y.u)}" target="_blank" rel="noopener noreferrer">${esc(titre(y))}</a> <span class="discret">${esc(nomSource(y))}, ${quand(y.ms)}</span></li>`).join('')}${g.autres.length > 14 ? `<li class="discret">… et ${g.autres.length - 14} autres.</li>` : ''}</ul>` : '';
    const rs = o.resume && x.r && s.langue === 'fr' ? convenable(GW.sansTitre(x.r, x.t)) : '', resume = rs ? `<p class="resume">${esc(rs)}</p>` : '';
    return `<li data-v="${lieu(x)}"${o.une ? ' class="une"' : ''}><a class="titre" href="${lien(x.u)}"${o.bref ? ` title="${esc(titre(x))}"` : ''} target="_blank" rel="noopener noreferrer">${esc(titre(x))}</a>${resume}<div class="meta">${bouts.join('')}</div>${autres}</li>`;
  }
  const liste = (l, o, rien) => l.length ? `<ul class="depeches">${l.map(g => ligne(g, o)).join('')}</ul>` : vide(rien || 'Aucune dépêche ne correspond.');

  /* ---------- EN-TÊTE DE PAGE, ET DATE DU RELEVÉ DANS LE BANDEAU ---------- */
  function fraicheur() {
    const g = A.veille ? Date.parse(A.veille.genere) : 0, vieux = g && Date.now() - g > 12 * HEURE, j = g && GW.jourDe(g);
    document.querySelectorAll('.releve').forEach(z => { z.dataset.etat = vieux ? 'vieux' : 'frais'; z.textContent = g && (vieux || !z.dataset.retard) ? `Mis à jour ${j === GW.jourDe(Date.now()) ? 'à' : j === GW.jourDe(Date.now() - JOUR) ? 'hier à' : `le ${jourCourt(g)} à`} ${heure(g)}${vieux ? ' : la collecte est en retard' : ''}` : ''; });
  }
  /* Une seule règle pour tout le site : à gauche on choisit, à droite on lit. Le choix en cours est sur fond or. */
  A.VOLETS = {
    chiffres: [['#/carte', 'Carte'], ['#/statistiques', 'Évolution'], ['#/statistiques?vue=themes', 'Thèmes et médias']],
    propos: [['#/sources', 'Sources suivies'], ['#/sources/main', 'À consulter à la main'], ['#/methode', 'Méthode']]
  };
  A.choisir = (l, ici, nom) => `<nav class="choisir" aria-label="${nom || 'Que lire ?'}">${l.map(([h, t, n]) => h ? `<a href="${esc(h)}"${h === ici ? ' aria-current="true"' : ''}>${esc(t)}${n === undefined ? '' : ` <small>${nb(n)}</small>`}</a>` : `<h2>${esc(t)}</h2>`).join('')}</nav>`;
  A.entete = (h, p, choix) => `<div class="entete"><h1>${h}</h1>${p ? `<p>${p}</p>` : ''}${choix || ''}</div>`;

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
  const O = window.GWGlobe, large = () => matchMedia('(min-width:761px)').matches;
  /* « ML,BF » ou « c_yem » : ce que le globe doit montrer. */
  function repere(cle) {
    if (!cle) return null;
    const plus = cle.split(',').filter(c => GW.CONFLIT[c]); if (plus.length > 1) { const l = plus.map(c => GW.CONFLIT[c]), moy = n => l.reduce((s, c) => s + c[n], 0) / l.length; return { cle, codes: plus.flatMap(c => TERRE[c] || []), lo: moy('lng'), la: moy('lat'), nom: '', large: 1 }; }
    const k = GW.CONFLIT[cle]; if (k) return { cle, codes: TERRE[cle] || [], lo: k.lng, la: k.lat, nom: k.court };
    const codes = cle.split(',').filter(c => GW.PAYS[c]); if (!codes.length) return null; const p = GW.PAYS[codes[0]]; return { cle, codes, lo: p.lng, la: p.lat, nom: codes.slice(0, 2).map(nomPays).join(', ') };
  }
  A.viser = cle => { const r = repere(cle); if (r && O.pret()) O.viser(r); return r; };
  /* Il se tient sous les choix, à demi sorti du bas de l'écran ; sur téléphone, il se fait petit à côté du titre. */
  function poserGlobe(net) {
    if (!O.pret()) return; const p = document.body.dataset.page, L = document.documentElement.clientWidth, H = innerHeight, v = $('#vue'), e = v.querySelector('.entete'), k = ['actualite', 'dossiers'].includes(p) ? 1 : 0;
    if (p === 'carte' || !e) return O.poser({ a: 0, k: 0 }, net);
    if (!large()) return O.poser(p === 'actualite' ? { x: L - 74, y: 126, r: 54, a: 1, k: 0 } : { a: 0, k: 0 }, true);
    const marge = parseFloat(getComputedStyle(v).paddingLeft), col = e.offsetWidth, haut = parseFloat(getComputedStyle(e).top) + e.offsetHeight + 24, reste = H - haut, r = Math.min(col * .56, reste * .64);
    O.poser(reste < 130 ? { a: 0, k: 0 } : { x: marge + col * .5, y: haut + r, r, a: 1, k }, net);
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
  /* Le texte repart d'où l'intitulé s'arrête, pour ne pas le répéter ; si la phrase continue, on la donne entière. */
  function suite(p, t) { const r = p.slice(t.length); return t.endsWith('…') ? p : /^[.:]\s+\S/.test(r) ? maj(r.replace(/^[.:]\s+/, '')) : /^, où \S/.test(r) && !/ où /.test(r.slice(5)) ? maj(r.slice(5)) : r.length < 3 ? '' : p; }
  /* Les conflits dont parle une priorité : l'intitulé tranche ; s'il est général (« les médiations »), on lit la phrase morceau par morceau. */
  function sujets(p, t) {
    const de = x => { const y = GW.analyser(x, '', {}), k = y.conflits[0] || Object.keys(TERRE).find(c => TERRE[c].includes(y.pays[0])); return k ? [k] : []; };
    const l = de(t); return l.length ? l : [...new Set(p.split(/[;:()]|\.\s/).flatMap(de))].slice(0, 3);
  }
  A.priorites = () => { const s = A.synthese(); return s && s.pri ? s.pri.map(p => { const t = chapeau(p); return { titre: t, texte: suite(p, t), conflits: sujets(p, t) }; }) : []; };

  /* ---------- PAGE : ACTUALITÉ ----------
     C'est la page d'ouverture. À gauche, quatre choix et une recherche ; à droite, les faits. « L'essentiel » tient en un seul écran.
     Le globe tourne vers le fait que l'on survole, et chaque alerte grave y a son point. */
  let vise = null;
  /* Un fait repris partout se lit chez la source la mieux cotée, en français si possible, sans jamais revenir à une dépêche plus ancienne ;
     une alerte grave garde la dépêche qui l'a déclenchée. Un titre écrit pour les réseaux sociaux (« Bamako | le 23 décembre | #Sommet ») cède la place. */
  const brouille = x => /[#|]|rapport de situation|situation report/i.test(titre(x));
  const vitrine = g => { if (g.l > 1) return g; const v = x => rangCote((S[x.s] || {}).cote) * 10 + ((S[x.s] || {}).langue === 'fr' ? 6 : 0) - (brouille(x) ? 60 : 0), t = [g.tete, ...g.autres], m = t.filter(x => x.ms >= g.tete.ms - (brouille(g.tete) ? JOUR : 0)).sort((a, b) => v(b) - v(a) || b.ms - a.ms)[0]; return { ...g, tete: m, autres: t.filter(x => x !== m) }; };
  A.vitrine = vitrine;
  /* « L'essentiel » tient en un écran : un titre n'est coupé que si la place manque vraiment. */
  function ajuster() { document.querySelectorAll('.essentiel section').forEach(s => { s.classList.add('entier'); if (document.documentElement.scrollHeight > innerHeight + 1) s.classList.remove('entier'); }); }
  /* Deux listes, une par lieu, les faits graves d'abord : une nouvelle ne peut donc figurer que dans une seule.
     Au-delà de trois alertes, seules les critiques entrent : les autres se lisent sous « Alertes », et la place revient à l'actualité importante. */
  const doser = l => { const a = l.filter(g => g.l > 1), k = new Set(a.filter((g, n) => n < 3 || g.l === 3)); return l.filter(g => g.l < 2 || k.has(g)).slice(0, 7).map(vitrine); };
  function essentiel() {
    const mnt = Date.parse(A.veille.genere), age = g => (mnt - g.tete.ms) / HEURE, grave = g => g.l > 1 ? g.l : 0, poids = g => (g.c.includes('c_aes') ? 3 : 0) + Math.min(g.n, 5) + g.l * 2 - age(g) / 8;
    const aes = doser(A.groupes.filter(g => age(g) <= 48 && groupeAES(g)).sort((a, b) => grave(b) - grave(a) || poids(b) - poids(a)));
    /* Ailleurs, un seul fait par lieu, pour que ces nouvelles donnent une vue d'ensemble. */
    const portee = g => g.n + (g.c.length ? 2 : 0) + (GW.pertinence(g.tete.z, g.tete.h) === 'A' ? 2 : 0) + GW.proximite(g.tete.p, g.tete.c), vus = new Set();
    const monde = doser(A.groupes.filter(g => !groupeAES(g) && (g.l > 1 ? age(g) <= 48 : g.n >= 3 && g.tete.h && age(g) <= 36)).sort((a, b) => grave(b) - grave(a) || portee(b) - portee(a) || b.ms - a.ms).filter(g => { const q = nomLieu(g.tete); return !vus.has(q) && vus.add(q); }));
    return [aes, monde];
  }
  const VUES = [['', '#/', 'L’essentiel'], ['alertes', '#/alertes', 'Alertes'], ['aes', '#/depeches?sujet=aes', 'Burkina Faso et AES'], ['hors', '#/depeches?sujet=hors', 'Ailleurs dans le monde']];
  const nomSujet = s => s === 'bf' ? 'Burkina Faso' : s === 'voisins' ? 'Voisinage de l’AES' : GW.CONFLIT[s] ? GW.CONFLIT[s].court : s[0] === 'p' ? nomPays(s.slice(1)) : s[0] === 'z' ? (GW.ZONES.find(z => z.id === +s.slice(1)) || {}).label : 'Toutes les dépêches';
  const connu = s => ['bf', 'aes', 'hors', 'voisins'].includes(s) || !!GW.CONFLIT[s] || s[0] === 'p' && !!GW.PAYS[s.slice(1)] || s[0] === 'z' && GW.ZONES.some(z => z.id === +s.slice(1));   // un sujet inventé dans l'adresse est ignoré
  const membres = g => [g.tete, ...g.autres], duSujet = s => g => !s || (s === 'hors' ? !groupeAES(g) : membres(g).some(dansSujet(s)));
  const dansSujet = s => x => (s === 'bf' ? x.p.includes('BF') : s === 'aes' ? estAES(x) : s === 'voisins' ? x.p.some(p => GW.VOISINS.includes(p)) : s[0] === 'z' ? x.z === +s.slice(1) : s[0] === 'p' ? x.p.includes(s.slice(1)) : x.c.includes(s));
  /* Un nom de pays trouve ce pays, et non le Nigeria pour « niger » ; tout autre mot se cherche par son début : « attaque » trouve « attaques ». */
  const ALIAS = { burkina: 'BF', congo: 'CD', rdc: 'CD', emirats: 'AE' };
  function chercheur(mot) {
    let r = GW.norm(mot); const tests = [], entier = (n, c) => { const re = new RegExp(`(?<![a-z0-9])${n}(?![a-z0-9])`); tests.push(x => x.p.includes(c) || re.test(x.q[0])); };
    GW.LISTE_PAYS.map(p => [GW.norm(p.nom), p.code]).sort((a, b) => b[0].length - a[0].length).forEach(([n, c]) => { if (r.includes(n)) { r = r.replace(n, ' '); entier(n.trim(), c); } });
    r.trim().split(/\s+/).filter(Boolean).forEach(m => { if (ALIAS[m]) return entier(m, ALIAS[m]); const re = new RegExp('(?<![a-z0-9])' + m.replace(/[^a-z0-9]/g, '\\$&')); tests.push(x => re.test(x.q[1])); });
    // x.q : le texte seul, puis le même avec le média et les pays. « Anadolu (Turquie) » ne fait pas de ses articles des nouvelles de la Turquie.
    const nu = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'").toLowerCase();
    return x => { if (!x.q) { const t = GW.norm([x.t, x.f || '', x.r || ''].join(' ')); x.q = [t, t + GW.norm(nomSource(x).replace(/\s*\([^)]*\)$/, '')) + nu(x.p.map(nomPays).join(' '))]; } return !!tests.length && tests.every(t => t(x)); };
  }
  const hauteurs = {}; let reprise = null, etendue = 20, clic = false, depart = '', rendre = false, saisie = 0;   // où en était la lecture de chaque page ; un lien vient d'être suivi ; la page d'où part une recherche ; le clavier à rendre au champ ; l'attente entre deux lettres
  function actualite(v, page, q) {
    let mot = (q.get('q') || '').trim(), vus = reprise ? Math.max(20, reprise.n) : 20; const s0 = q.get('sujet') || '', sujet = page === 'depeches' && connu(s0) ? s0 : '', ici = page === 'depeches' ? sujet || (mot ? null : 'tout') : page, tous = q.get('niveau') === '1';
    const L = VUES.map(([k, h, t]) => k === 'alertes' ? [h, t, A.groupes.filter(g => g.l > 1).length] : [h, t]), cur = VUES.find(x => x[0] === ici); if (ici && !cur) L.push(['#/depeches?sujet=' + sujet, nomSujet(sujet)]);
    v.innerHTML = A.entete('Actualité', '<span class="releve"></span>', A.choisir(L, cur ? cur[1] : ici ? '#/depeches?sujet=' + sujet : '') + `<input class="champ chercher" type="search" data-f="q" placeholder="Chercher un mot" aria-label="Chercher une dépêche" value="${esc(mot)}">`) + '<div id="fil"></div>';
    const z = $('#fil'), champ = v.querySelector('[data-f="q"]');
    const poserPoints = (l, suite) => { const li = [...z.querySelectorAll('li[data-v]')]; O.marquer(l.map((g, n) => { const r = g.l > 1 && li[n] && li[n].offsetParent && repere(lieu(g.tete)); return r && { id: n, lo: r.lo, la: r.la, coul: 'a' + g.l, b: `${nomLieu(g.tete)}\n${titre(g.tete)}` }; }).filter(Boolean)); O.surMarque = n => { const e = li[n]; if (!e) return; suivre(e); e.scrollIntoView({ block: 'nearest', behavior: calme() }); }; if (!suite && li[0] && large()) suivre(li[0]); };
    const montrer = {
      essentiel() {
        const [aes, monde] = essentiel(), une = (t, l) => `<section><h2>${t}</h2>${l.length ? `<ul class="depeches">${l.map((g, k) => ligne(g, { une: !k, bref: 1 })).join('')}</ul>` : vide('Aucun fait marquant sur les dernières 48 heures.')}</section>`;
        z.innerHTML = `<div class="grille g2 essentiel">${une('Burkina Faso et AES', aes)}${une('Ailleurs dans le monde', monde)}</div>`; return [...aes, ...monde];
      },
      alertes() {
        const graves = A.groupes.filter(g => g.l > 1), l = tous ? A.groupes.filter(g => g.l) : graves, reste = A.groupes.filter(g => g.l === 1).length, parJour = {}, ordre = [];
        l.forEach(g => { const j = GW.jourDe(g.tete.ms); (parJour[j] = parJour[j] || []).push(g); });
        z.innerHTML = `<p class="mention">Les faits graves des sept derniers jours, jour par jour, les plus graves d’abord. <a href="#/methode">Comment sont-ils repérés ?</a> <a href="#/sources">Que veut dire « cote B » ?</a></p><div id="silence"></div>`
          + (Object.keys(parJour).sort().reverse().map(j => { const m = parJour[j].sort((a, b) => b.l - a.l || b.tete.ms - a.tete.ms); ordre.push(...m); return `<h2 class="jour">${maj(jourLong(j + 'T12:00Z'))}</h2>${liste(m, { niveau: 1, pays: 1, seule: 1 })}`; }).join('') || vide('Aucune alerte sur les sept derniers jours.'))
          + (reste ? `<p class="suite"><a class="btn" href="#/alertes${tous ? '' : '?niveau=1'}">${tous ? 'Ne garder que les plus graves' : `Voir aussi ${pluriel(reste, 'alerte moins grave', 'alertes moins graves')}`}</a></p>` : '');
        direSilence(); return ordre;
      },
      depeches() {
        if (A.partiel) { z.innerHTML = vide(enAttente()); return []; }
        const oui = mot && chercheur(mot), mnt = Date.parse(A.veille.genere), haut = g => !mot && g.l > 1 && mnt - g.tete.ms <= 2 * JOUR ? g.l : 0, o = { resume: 1, niveau: 1, pays: 1 };
        /* Une recherche montre la dépêche qui contient le mot, même si le fait se lit d'ordinaire sous un autre titre. */
        const trouve = g => { if (oui(g.tete)) return g; const m = g.autres.find(oui); return m && { ...g, tete: m, autres: membres(g).filter(x => x !== m) }; };
        const l = (mot ? A.groupes.map(trouve).filter(Boolean) : A.groupes.filter(duSujet(sujet))).sort((a, b) => !!a.tete.i - !!b.tete.i || haut(b) - haut(a) || b.tete.ms - a.tete.ms);   // sans date, un article ne peut pas passer pour le plus récent
        z.innerHTML = !l.length ? vide(mot ? `Aucune dépêche ne correspond à « ${esc(mot)} ». Essaie un mot plus court, ou un nom de pays.` : 'Aucune dépêche ne correspond.') : `<p class="mention">${pluriel(l.length, 'fait', 'faits')}${mot ? ` pour « ${esc(mot)} », du plus récent au plus ancien` : l.some(haut) ? ' : les alertes des deux derniers jours d’abord, puis le reste du plus récent au plus ancien' : ', du plus récent au plus ancien'}. Une dépêche est gardée un à sept jours selon son importance.</p><div id="silence"></div>` + liste(l.slice(0, vus), o) + (l.length > vus ? `<p class="suite"><button type="button" class="btn" id="plus">Afficher la suite</button></p>` : '');
        const p = $('#plus'); if (p) p.onclick = () => { const u = z.querySelector('.depeches'), n = vus; u.insertAdjacentHTML('beforeend', l.slice(n, etendue = vus += 40).map(g => ligne(g, o)).join('')); typo(u); if (vus >= l.length) p.parentNode.remove(); poserPoints(l.slice(0, vus), 1); u.children[n].querySelector('.titre').focus({ preventScroll: true }); };
        if (!mot && ['aes', 'bf'].includes(sujet)) direSilence(); return l.slice(0, vus);
      }
    };
    const dessiner = () => { const l = montrer[mot || page === 'depeches' ? 'depeches' : page || 'essentiel'](); typo(z); ajuster(); vise = null; poserPoints(l); };
    /* La première lettre ouvre une page dans l'historique : « Retour », comme un champ vidé, ramène donc là d'où l'on est parti. */
    champ.oninput = () => { clearTimeout(saisie); saisie = setTimeout(() => {
      const avant = mot; mot = champ.value.trim(); if (mot === avant) return; const n = vus; vus = etendue = 20;
      if (!mot) { if (!depart) return A.remplacer('#/'); rendre = true; return history.back(); }
      const h = '#/depeches?q=' + encodeURIComponent(mot); if (avant) history.replaceState(null, '', h); else { depart = location.hash || '#/'; hauteurs[location.hash] = { y: scrollY, n }; history.pushState(null, '', h); }
      v.querySelectorAll('.choisir [aria-current]').forEach(a => a.removeAttribute('aria-current')); nommer(v, A.pages.depeches); dessiner(); scrollTo(0, 0);
    }, 200); };
    A.redessiner = dessiner; etendue = vus; dessiner(); if (rendre) { rendre = false; champ.focus({ preventScroll: true }); }
  }
  const finActualite = () => { clearTimeout(saisie); depart = ''; A.redessiner = null; O.marquer([]); O.relier(null); O.surMarque = null; vise = null; };
  ['', 'alertes', 'depeches'].forEach(p => { A.pages[p] = { titre: 'Actualité', fin: finActualite, rendre: (v, arg, q) => actualite(v, p, q) }; });
  /* Le fait que l'on lit : un trait d'or devant son titre, et le même or sur le globe. */
  function suivre(z) {
    if (!z || z === vise) return; vise = z; document.querySelectorAll('li.vise').forEach(e => e.classList.remove('vise')); z.classList.add('vise');
    const t = z.querySelector('.titre') || z, e = $('.entete');
    // Le trait ne part que de la première colonne : de la seconde, il barrerait le texte.
    if (A.viser(z.dataset.v)) O.relier(e && t.getBoundingClientRect().left - e.getBoundingClientRect().right < 110 ? t : null); else { O.repos(-1.5, 12.3); O.relier(null); }
  }
  // Il faut la liste entière pour l'affirmer : tant qu'elle charge, la page ne dit rien.
  A.silence = () => (A.partiel || !A.veille ? '' : GW.silence(A.veille.items, Date.parse(A.veille.genere)));
  function direSilence() { const z = $('#silence'), t = z && A.silence(); if (t) { z.innerHTML = `<p class="mention">${esc(t)}</p>`; typo(z); } }

  /* ---------- PAGE : PRIORITÉS ET CONFLITS ---------- */
  /* Les scénarios sont rédigés avec les dossiers, sous quatre formes : « Probable - … », « Déclencheur : … Probabilité élevée… »,
     « … Probabilité : moyenne à trois mois », « … (probabilité moyenne) → … ». On en tire la probabilité et l'échéance, dites avec les mots de l'analyse : le degré de certitude ne change jamais. */
  A.scenarios = d => ((d && d.scenarios) || []).map(t => {
    let s = String(t).trim(), k = 1, quand = '', mots = ''; const m = /^(Probable|Plausible|Possible|Moins probable[^-–—:]*|Peu probable[^-–—:]*)\s*[-–—:]\s*/i.exec(s), dit = /\(?\s*probabilité\s*:?\s*(faible|moyenne|élevée)(?:\s+à\s+(moyenne|élevée))?\s*(?:à|sur)?\s*([^().→]*)\)?\.?/i.exec(s), bas = x => x.toLowerCase();
    if (m) { mots = maj(m[1].trim()); k = /^(moins|peu)/i.test(m[1]) ? 2 : /^prob/i.test(m[1]) ? 0 : 1; s = s.slice(m[0].length); const f = /\s*\(([^()]*\b(?:mois|ans?|semaines?)\b[^()]*)\)\.?$/.exec(s); if (f) { quand = f[1]; s = s.slice(0, f.index); } }
    else if (dit) { mots = 'Probabilité ' + bas(dit[1]) + (dit[2] ? ' à ' + bas(dit[2]) : ''); k = bas(dit[1]) === 'faible' ? 2 : bas(dit[1]) === 'élevée' || bas(dit[2] || '') === 'élevée' ? 0 : 1; quand = dit[3].trim(); s = (s.slice(0, dit.index) + s.slice(dit.index + dit[0].length)).replace(/\s+/g, ' ').trim(); }
    const [q, ...r] = s.replace(/^Déclencheur\s*:\s*/i, '').split('→'), net = x => maj(x.replace(/^\s*conséquence\s*:\s*/i, '').trim().replace(/[\s.;]+$/, ''));
    return { k, mots, quand: quand && !/^(?:dans|d[’']ici|avant|jusqu)/.test(quand) ? 'd’ici ' + quand.replace(/^([\p{L}\d]+)\s*[-–]\s*(?=[\p{L}\d])/u, '$1 à ') : quand, si: net(q), alors: net(r.join('→')) };
  }).sort((x, y) => x.k - y.k);
  const scenario = x => `<div class="scenario c${x.k}"><p class="chance">${esc(x.mots || 'Scénario')}${x.quand ? `<span>${esc(x.quand)}</span>` : ''}</p><p class="si">${esc(x.si)}</p>${x.alors ? `<p class="alors"><b>Conséquence.</b> ${esc(x.alors)}</p>` : ''}</div>`;
  A.pages.dossiers = { titre: 'Priorités et conflits', fin() { O.relier(null); vise = null; }, rendre(v, id, q) {
    const c = GW.CONFLIT[id], ici = c ? '#/dossiers/' + id : '#/dossiers', L = [['#/dossiers', 'Priorités de la semaine'], ['', 'Dix conflits suivis'], ...GW.CONFLITS.map(k => ['#/dossiers/' + k.id, k.court])];
    v.innerHTML = A.entete('Priorités et conflits', '', A.choisir(L, ici) + `<select class="champ choisir-tel" aria-label="Que lire ?">${L.filter(x => x[0]).map(([h, t]) => `<option value="${h}"${h === ici ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>`) + (c ? conflit(c, q.get('voir') || '') : semaineEcrite());
    v.querySelector('.choisir-tel').onchange = e => { clic = true; location.hash = e.target.value; };
    v.querySelectorAll('[data-o]').forEach(b => b.onclick = () => A.remplacer(`#/dossiers/${id}${b.dataset.o ? '?voir=' + b.dataset.o : ''}`));
    const p = !c && large() && v.querySelector('.priorites li[data-v]'); if (p) suivre(p);
  } };
  /* La synthèse entière, ouverte : rien à déplier. */
  function semaineEcrite() {
    const s = A.synthese(), date = A.dossiers && A.dossiers.generatedAt, vieille = date ? Date.now() - Date.parse(date) > 5 * JOUR : false; if (!s) return vide('La synthèse n’a pas pu être chargée. Vérifie la connexion, puis recharge la page.');
    const boutons = c => !c.length ? '' : `<p class="liens">${c.map(k => `<a class="btn" href="#/dossiers/${k}">${c.length === 1 ? 'Lire l’analyse : ' : ''}${esc(GW.CONFLIT[k].court)}</a>`).join('')}</p>`;
    return `<div><p class="mention"${vieille ? ' data-etat="vieux"' : ''}>Synthèse rédigée le ${dateFr(date)}${vieille ? ', à relire avec prudence' : ''}.</p>` + (s.brut ? `<p class="accroche">${esc(s.brut)}</p>`
      : `<div class="synthese"><ol class="priorites">${A.priorites().map(p => `<li${p.conflits.length ? ` data-v="${p.conflits.join()}"` : ''}><h2>${esc(p.titre)}</h2>${p.texte ? `<p>${esc(p.texte)}</p>` : ''}${boutons(p.conflits)}</li>`).join('')}</ol>`
      + (s.croise ? `<section class="bloc"><h2>Effets sur l’AES</h2><p>${esc(maj(s.croise))}</p></section>` : '') + (s.vigilance ? `<section class="bloc"><h2>À surveiller</h2>${A.enListe(s.vigilance)}</section>` : '') + '</div>') + '</div>';
  }
  const recentes = id => A.partiel ? vide(enAttente()) : A.veille ? liste(A.duConflit(id).slice(0, 8), { niveau: 1 }, 'Aucune dépêche sur sept jours.') : vide('Les dépêches n’ont pas pu être chargées.');
  /* La date de rédaction est déjà sous le titre : on ne la répète pas en tête du texte, sans rien retirer d'autre. */
  const sansDate = (t, d) => { const j = dateFr(d); if (!String(t).startsWith(j)) return t; const r = t.slice(j.length), m = /^ \(([^()]+)\)\. ?(?=\()/.exec(r); return m ? maj(m[1]) + '. ' + r.slice(m[0].length) : /^\. /.test(r) ? r.slice(2) : t; };
  A.sansDate = sansDate;
  /* Un conflit se lit en trois volets : comprendre, prévoir, suivre. */
  function conflit(c, voir) {
    const d = ((A.dossiers && A.dossiers.byConflict) || {})[c.id], F = (window.GW_FICHES || {})[c.id] || {}, ul = a => `<ul>${(a || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`, partie = (t, corps) => `<section class="bloc texte"><h2>${t}</h2>${corps}</section>`, deux = (a, b) => `<div class="grille g21"><div class="pile">${a}</div><div class="pile">${b}</div></div>`;
    const VOIR = [['', 'Situation et causes'], ['scenarios', 'Effets et scénarios'], ['depeches', 'Dépêches et repères']]; if (!VOIR.some(x => x[0] === voir)) voir = '';
    const absent = vide(A.dossiers ? 'Cette analyse n’a pas encore été rédigée.' : 'L’analyse n’a pas pu être chargée. Vérifie la connexion, puis recharge la page.');
    const corps = voir === 'depeches' ? deux(`<section class="bloc"><h2>Dépêches</h2><p class="petit">Les alertes d’abord, puis les plus récentes.</p><div id="d-depeches" data-id="${c.id}">${recentes(c.id)}</div><p class="suite"><a class="btn" href="#/depeches?sujet=${c.id}">Voir toutes les dépêches</a></p></section>`, `${F.cle ? `<section class="bloc"><h2>Clé de lecture</h2><p class="petit">${esc(F.cle)}</p></section>` : ''}<section class="bloc"><h2>Dates repères</h2><ul class="frise">${(F.dates || []).slice().reverse().map(([j, t]) => `<li><time>${j.split('-').reverse().join('/')}</time><span>${esc(t)}</span></li>`).join('')}</ul></section>`)
      : !d ? absent : voir === 'scenarios' ? deux(partie('Ce qui peut se passer', A.scenarios(d).map(scenario).join('')), partie('Effets sur l’AES', `<p>${esc(d.consequencesAES)}</p>`) + partie('À surveiller', ul(d.surveiller)))
      : deux(partie('Situation', A.enListe(sansDate(d.situation, d.maj))) + partie('Causes', `<p>${esc(d.causes)}</p>`), partie('Acteurs', ul(d.acteurs)) + partie('Sources de l’analyse', ul(d.sources)));
    return `<div><header class="sujet"><div><h2>${esc(c.nom)}</h2>${d ? `<p>${esc(d.enjeu)}</p><p class="petit discret">Analyse rédigée le ${dateFr(d.maj)}. Niveau de confiance : ${esc(d.confiance)}.</p>` : ''}</div><a class="btn fort" href="#/livrables?type=note&conflit=${c.id}">${i('document')}En faire une note</a></header>
      <div class="filtres"><div class="choix" role="group" aria-label="Partie de l’analyse">${VOIR.map(([k, t]) => `<button type="button" data-o="${k}" aria-pressed="${k === voir}">${t}</button>`).join('')}</div></div>${corps}</div>`;
  }

  /* ---------- PAGE : CARTE (fond Natural Earth intégré au site, projection Equal Earth) ---------- */
  let monde = null, attente = null; const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  const chargerMonde = () => attente || (attente = fetch('monde.json').then(r => r.ok ? r.json() : null).then(m => monde = m, () => null).then(m => { if (!m) attente = null; return m; }));
  const projeter = (lo, la) => { const r = Math.PI / 180, l = ((lo - monde.L0 + 540) % 360 - 180) * r, t = Math.asin(Math.sqrt(3) / 2 * Math.sin(la * r)), q = t * t, a = [1.340264, -0.081106, 0.000893, 0.003796]; return [2 * Math.sqrt(3) * l * Math.cos(t) / (3 * (9 * a[3] * q ** 4 + 7 * a[2] * q ** 3 + 3 * a[1] * q + a[0])) * monde.K, -t * (a[3] * q ** 4 + a[2] * q ** 3 + a[1] * q + a[0]) * monde.K]; };
  /* Le cadre de la carte, puis les zones du classement : une carte large montre aussi les voisins, mais la liste s'en tient à la région. */
  const CADRES = { monde: ['Monde', -1560, -800, 3140, 1480], afrique: ['Afrique', -435, -480, 1120, 960, [1, 2, 3, 4, 5, 6, 7]], sahel: ['Afrique de l’Ouest', -345, -345, 510, 330, [1, 2]], orient: ['Moyen-Orient', 90, -560, 660, 440, [8]] };
  A.pages.carte = { titre: 'Carte et chiffres', async rendre(v, arg, q) {
    const mode = q.get('vue') === 'pays' ? 'pays' : 'conflits', cadre = CADRES[q.get('cadre')] ? q.get('cadre') : 'monde', C = CADRES[cadre].slice(), bt = (n, nom, val, l) => `<div class="choix" role="group" aria-label="${nom}">${l.map(([k, t]) => `<button type="button" data-${n}="${k}" aria-pressed="${k === val}">${t}</button>`).join('')}</div>`;
    v.innerHTML = A.entete('Carte et chiffres', '', A.choisir(A.VOLETS.chiffres, '#/carte') + `<p id="c-notice">Articles parus en sept jours. La flèche dit si la part ${mode === 'pays' ? 'du pays' : 'du conflit'} dans l’ensemble monte ou baisse d’une semaine à l’autre.</p><section id="c-detail" tabindex="-1" aria-label="Classement et détail"></section>`)
      + `<div class="filtres">${bt('m', 'Que compter', mode, [['conflits', 'Conflits suivis'], ['pays', 'Pays cités']])}<span class="barre"></span>${bt('z', 'Région', cadre, Object.entries(CADRES).map(([k, c]) => [k, c[0]]))}</div><section id="carte"><div class="toile">${vide('Chargement de la carte…')}</div>${mode === 'pays' ? `<div class="legende">${['Moins de 20', '20 à 99', '100 à 299', '300 et plus'].map((t, k) => `<span><i style="background:var(--q${k + 1})"></i>${t}</span>`).join('')}</div>` : ''}<p class="petit discret">Un nombre d’articles mesure l’attention des médias, et non la gravité. Fond : Natural Earth. Tracés très simplifiés, sans valeur de position sur les frontières ni sur les territoires contestés.</p></section>`;
    v.querySelectorAll('[data-m]').forEach(b => b.onclick = () => A.remplacer(`#/carte?vue=${b.dataset.m}&cadre=${cadre}`)); v.querySelectorAll('[data-z]').forEach(b => b.onclick = () => A.remplacer(`#/carte?vue=${mode}&cadre=${b.dataset.z}`));
    const el = v.querySelector('.toile'), z = $('#c-detail'); if (!monde) await chargerMonde(); if (!el.isConnected) return;   // la page a changé pendant l'attente ; sans fond de carte, le classement reste
    if (!A.stats) { el.innerHTML = vide('Les statistiques n’ont pas pu être chargées.'); return; }
    /* Le cadre s'élargit à la forme de l'écran, pour que la carte occupe toute la place. */
    const F = el.clientWidth / Math.max(200, el.clientHeight), lx = Math.max(C[3], C[4] * F), ly = Math.max(C[4], C[3] / F); C[1] -= (lx - C[3]) / 2; C[2] -= (ly - C[4]) / 2; C[3] = lx; C[4] = ly;
    const J = A.stats.jours, js = semaine(), [, X, Y, W, H] = C, u = W / Math.max(300, el.clientWidth), e16 = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;   // u : un pixel de l'écran, en unités de la carte
    const dedans = p => p.x > X + 4 * u && p.x < X + W - 4 * u && p.y > Y + 4 * u && p.y < Y + H - 4 * u;
    const pays = {}, placer = monde ? projeter : () => [0, 0]; GW.LISTE_PAYS.forEach(p => { const n = GW.somme(J, js, d => d.p[p.code]), [x, y] = placer(p.lng, p.lat); pays[p.code] = { id: p.code, nom: p.nom, n, x, y }; });
    let s = Object.entries(monde ? monde.pays : {}).map(([k, d]) => { const p = pays[k]; return `<path d="${d}" fill="var(--${mode === 'pays' ? 'q' + (p ? rang(p.n) : 0) : 'terre'})"${mode === 'pays' && p ? ` class="p" data-id="${k}" data-b="${esc(p.nom + '\n' + pluriel(p.n, 'article', 'articles'))}"` : ''}/>`; }).join('');
    const l = (mode === 'pays' ? Object.values(pays) : GW.CONFLITS.map(c => { const [x, y] = placer(c.lng, c.lat); return { id: c.id, nom: c.court, n: GW.somme(J, js, d => d.c[c.id]), x, y }; })).filter(p => p.n).sort((a, b) => b.n - a.n), max = Math.max(1, ...l.map(p => p.n)), pris = [];
    /* Un nom ne s'écrit que s'il ne recouvre ni un autre nom ni un cercle ; les nombres se lisent dans le classement. */
    const libre = (x, y, w, h) => { if (x < X || x + w > X + W || y < Y || y + h > Y + H || pris.some(r => x < r[0] + r[2] && x + w > r[0] && y < r[1] + r[3] && y + h > r[1])) return false; pris.push([x, y, w, h]); return true; };
    const nom = (p, r) => { const w = p.nom.length * 7.1 * u * e16, h = 16 * u * e16, ecrire = (x, y, a) => `<text x="${a === 'start' ? x : a === 'end' ? x + w : x + w / 2}" y="${y + h * .78}" text-anchor="${a}" style="font-size:${13 * u * e16}px;stroke-width:${3 * u}px">${esc(p.nom)}</text>`; for (const [x, y, a] of r ? [[p.x + r + 5 * u, p.y - h / 2, 'start'], [p.x - r - 5 * u - w, p.y - h / 2, 'end'], [p.x - w / 2, p.y + r + 2 * u, 'middle'], [p.x - w / 2, p.y - r - h - 2 * u, 'middle']] : [[p.x - w / 2, p.y - h / 2, 'middle'], [p.x - w / 2, p.y - h * 1.5, 'middle'], [p.x - w / 2, p.y + h * .5, 'middle'], [p.x - w / 2, p.y + h * 1.4, 'middle']]) if (libre(x, y, w, h)) return ecrire(x, y, a);
      if (r) for (const d of [18, 34, 52, 74]) for (const g of [0, 180, 35, 145, -35, -145, 65, 115, -65, -115]) { const k = Math.cos(g * Math.PI / 180), s = Math.sin(g * Math.PI / 180), bx = p.x + k * (r + d * u), by = p.y + s * (r + d * u), dr = k >= 0; if (libre(dr ? bx + 3 * u : bx - w - 3 * u, by - h / 2, w, h)) return `<line x1="${p.x + k * r}" y1="${p.y + s * r}" x2="${bx}" y2="${by}" stroke-width="${1.2 * u}"/>` + ecrire(dr ? bx + 3 * u : bx - w - 3 * u, by - h / 2, dr ? 'start' : 'end'); }
      return ''; };
    const vus = monde ? l.filter(dedans) : l, Z = C[5], zone = c => (GW.PAYS[c] || {}).zone, rangs = Z ? l.filter(p => mode === 'pays' ? Z.includes(zone(p.id)) : (TERRE[p.id] || []).some(c => Z.includes(zone(c)))) : l;
    if (mode === 'conflits') { const e = Math.min(1, Math.max(.55, el.clientWidth / 900)), R = p => (5 + 21 * e * Math.sqrt(p.n / max)) * u; vus.forEach(p => pris.push([p.x - R(p), p.y - R(p), 2 * R(p), 2 * R(p)])); s += vus.map(p => `<circle class="p" data-id="${p.id}" cx="${p.x}" cy="${p.y}" r="${R(p)}" tabindex="0" role="button" data-b="${esc(p.nom + '\n' + pluriel(p.n, 'article', 'articles'))}" aria-label="${esc(p.nom)}, ${pluriel(p.n, 'article', 'articles')}" stroke-width="${2 * u}"/>`).join('') + vus.map(p => nom(p, R(p))).join(''); }
    else s += vus.slice(0, cadre === 'monde' ? 16 : 40).map(p => nom(p, 0)).join('');
    el.innerHTML = monde ? `<svg viewBox="${X} ${Y} ${W} ${H}" role="group" aria-label="Carte, ${C[0]}" style="--trait-carte:${.7 * u}px">${s}</svg>` : vide('Le fond de carte n’a pas pu être chargé. Le classement reste lisible.');
    /* Le classement dit aussi si l'attention monte ou retombe : part de chaque sujet, comparée à la semaine d'avant. */
    const evo = {}, M7 = A.mesurer(7), note = v.querySelector('#carte>.discret'); if (A.prudence(M7)) note.textContent += ' ' + A.prudence(M7); M7[mode].forEach(x => { evo[x.id] = x.evol; });
    const detail = (id, geste) => {
      const p = l.find(x => x.id === id); z.dataset.id = id || ''; $('#c-notice').hidden = !!p; el.querySelectorAll('.p').forEach(e => { const c = e.dataset.id === id; e.classList.toggle('choisi', c); if (c && e.matches('path')) e.parentNode.insertBefore(e, e.parentNode.querySelector('text')); else if (c) e.parentNode.insertBefore(e, e.parentNode.querySelector('line,text')); });   // au-dessus de ses voisins, pour que son contour d'or soit entier
      if (!p) z.innerHTML = rangs.length ? `<h2>Les plus cités${Z ? `, ${C[0]}` : ''}</h2><table><tbody>${rangs.slice(0, 10).map(x => `<tr><td><button type="button" class="btn nu" data-d="${x.id}">${esc(x.nom)}</button></td><td class="n">${nb(x.n)}</td><td class="evol">${evo[x.id] === undefined || evo[x.id] === null ? '<span title="Trop peu d’articles pour comparer">trop peu</span>' : A.evolution(evo[x.id])}</td></tr>`).join('')}</tbody></table>` : vide('Aucun article compté dans cette région.');
      else {
        if (A.partiel && !A.panne) A.entiere.then(() => { if (z.isConnected && z.dataset.id === id) detail(id); });
        const g = A.groupes.filter(x => mode === 'pays' ? x.tete.p.includes(id) : x.c.includes(id)).sort((a, b) => b.l - a.l || b.n - a.n || b.ms - a.ms).slice(0, large() ? 3 : 5);
        z.innerHTML = `<button type="button" class="btn" id="c-retour">Revenir au classement</button><h2>${esc(p.nom)}</h2><p class="petit">${pluriel(p.n, 'article', 'articles')} en sept jours. <a href="${mode === 'pays' ? '#/depeches?sujet=p' + id : '#/dossiers/' + id}">${mode === 'pays' ? 'Voir toutes ses dépêches' : 'Lire l’analyse'}</a></p>${A.partiel ? vide(enAttente()) : liste(g, { court: 1 }, A.veille ? 'Aucune dépêche conservée.' : 'Les dépêches n’ont pas pu être chargées.')}`; $('#c-retour').onclick = () => detail(null, 1);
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
    v.innerHTML = A.entete('Sources et méthode', main ? 'Ces sites comptent, mais aucun programme ne peut les lire. Voici donc leurs adresses.' : A.stats ? `Un programme automatique lit ${L.length} sources pour toi ; ${L.filter(l => !l.muette && !l.neuve).length} ont répondu au dernier relevé.` : 'Les chiffres du dernier relevé n’ont pas pu être chargés.', A.choisir(A.VOLETS.propos, main ? '#/sources/main' : '#/sources'))
      + (main ? `<div class="grille g2">${[['Sites officiels', GW_OFFICIELS_MANUELS], ['Médias et centres de recherche', GW_SOURCES_MANUELLES]].map(([t, l]) => `<section class="bloc"><h2>${t}</h2><ul class="simple">${l.map(s => `<li><a href="${lien(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.nom)}</a></li>`).join('')}</ul></section>`).join('')}</div>`
      : `<div class="cotes"><p>Chaque source porte une cote, de A à D :</p><ul>${Object.entries(A.COTES).map(([k, t]) => `<li><span class="cote">${k}</span> ${t}</li>`).join('')}</ul><details><summary>Qui reçoit quelle cote ?</summary><ul class="petit"><li>A : les grands centres de recherche et les agences internationales, dont celles de l’ONU.</li><li>B : la presse de référence, les ONG et les autres centres de recherche.</li><li>C : la presse locale ou généraliste, ainsi que le site de tout gouvernement et de toute armée, quel que soit le pays. Un tel site fait foi pour ses décisions, mais son récit des faits se recoupe.</li><li>D : un média qui exprime une position, notamment celle d’un État.</li></ul></details></div>
        <form class="filtres" onsubmit="return false"><input type="search" data-f="q" placeholder="Chercher une source" aria-label="Chercher une source"><select data-f="etat" aria-label="Lesquelles"><option value="">Toutes les sources</option><option value="of">Sites officiels</option><option value="ok">Celles qui répondent</option><option value="ko">Celles qui ne répondent pas</option></select><button type="button" class="btn" id="s-tout"></button></form><div id="familles"></div>`);
    if (main) return;
    const tete = '<thead><tr><th>Source</th><th>Cote</th><th class="n">Articles en 7 jours</th><th>Dernier article</th><th>État</th></tr></thead>', rangee = ({ s, n, x, muette, vieux, neuve }) => `<tr><td><a href="${esc(new URL(s.url).origin)}" target="_blank" rel="noopener noreferrer">${esc(s.nom)}</a>${s.officiel ? ' <span class="petit discret">site officiel</span>' : s.etat ? ' <span class="petit discret">média public ou d’État</span>' : ''}</td><td><span class="cote">${s.cote}</span></td><td class="n">${neuve ? '' : nb(n)}</td><td>${x.d ? jourCourt(x.d) + (x.d.slice(0, 4) !== String(new Date().getFullYear()) ? ' ' + x.d.slice(0, 4) : '') : ''}</td><td>${muette ? `<span class="niv niv1">Ne répond pas</span> <span class="petit">${esc(panne(x.e))}${x.ok ? `, dernière réponse le ${jourCourt(x.ok)}` : ''}</span>` : neuve ? A.stats ? 'Pas encore lue' : '' : vieux ? 'Répond, mais ne publie plus' : 'Répond'}</td></tr>`;
    /* Une famille par origine, repliée avec son nombre ; une recherche les ouvre d'elle-même. */
    const dess = () => {
      const q = GW.norm(f.q).trim(), l = L.filter(l => (!q || GW.norm(l.s.nom).includes(q)) && (!f.etat || (f.etat === 'of' ? l.s.officiel : f.etat === 'ko' ? l.muette : !l.muette && !l.neuve))).sort((a, b) => b.n - a.n), ouvrir = voir.tout || !!(q || f.etat);
      $('#familles').innerHTML = Object.entries(GW.BLOCS).map(([k, t]) => { const m = l.filter(x => x.s.bloc === k), ko = m.filter(x => x.muette).length; return m.length ? `<details class="famille"${ouvrir ? ' open' : ''}><summary><span class="nom">${esc(t)}</span><span class="combien">${pluriel(m.length, 'source', 'sources')}${ko ? `, dont ${ko > 1 ? nb(ko) + ' qui ne répondent pas' : 'une qui ne répond pas'}` : ''}</span></summary><div class="defile"><table>${tete}<tbody>${m.map(rangee).join('')}</tbody></table></div></details>` : ''; }).join('') || vide('Aucune source ne correspond.');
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
    document.querySelectorAll('#menu a,#bandeau .annexe').forEach(a => a.dataset.p.split(' ').includes(p) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    document.body.dataset.page = v.dataset.page = ['', 'alertes', 'depeches'].includes(p) ? 'actualite' : p; v.className = ''; situer();
    // Une page en panne ne doit jamais emporter les autres.
    const rate = e => { console.error(e); if (courante !== P) return; v.innerHTML = A.entete(P.titre) + `<div class="avis grave">Cette page n’a pas pu s’afficher (${esc(e.message)}). Les autres restent utilisables.</div>`; };
    // Sans données, on affiche l'erreur seule : écrire « aucune alerte » serait faux. Les analyses, elles, viennent d'un autre fichier.
    const sans = !A.veille && ['', 'alertes', 'depeches', 'livrables'].includes(p);
    try { const r = sans ? void (v.innerHTML = A.entete(P.titre)) : A.partiel && p === 'livrables' ? void (v.innerHTML = A.entete(P.titre) + `<div>${vide(enAttente())}</div>`) : P.rendre(v, arg, q); if (r && r.then) r.then(() => typo(v), rate); typo(v); nommer(v, P); } catch (e) { rate(e); }
    if (sans) v.insertAdjacentHTML('beforeend', `<div class="avis grave" role="alert">${location.protocol === 'file:' ? 'Un double-clic sur le fichier ne suffit pas : le navigateur interdit alors la lecture des données. Ouvre GéoWatch par son adresse en ligne.' : 'La veille n’a pas pu être chargée. Vérifie la connexion, puis recharge la page.'}</div>`);
    // Le retard de la collecte se dit aussi sur les pages qui comptent des articles.
    const h = ['dossiers', 'carte', 'statistiques'].includes(p) && v.querySelector('.entete h1'); if (h) h.insertAdjacentHTML('afterend', '<p class="releve" data-retard="1"></p>'); fraicheur();
    if (!garder) { scrollTo(0, 0); if (!v.contains(document.activeElement)) v.focus({ preventScroll: true }); }
    if (p === 'dossiers' && GW.CONFLIT[arg]) A.viser(arg); else if (!vise && !garder && O.pret()) O.repos(-1.5, 12.3); poserGlobe();   // sans sujet précis, le globe revient sur le Burkina Faso
  }
  /* L'onglet porte le nom de ce qui est ouvert. */
  function nommer(v, P) { const ac = v.querySelector('.choisir [aria-current]'), ch = v.querySelector('.chercher'); document.title = (ch && ch.value.trim() ? `Recherche : ${ch.value.trim()}` : ac ? ac.firstChild.textContent.trim() : P.titre) + ' | GéoWatch'; }
  /* Le trait doré du menu s'arrête sous la page ouverte. */
  function situer() { const a = document.querySelector('#menu [aria-current]'), m = $('#menu'), b = a && a.getBoundingClientRect(); m.classList.toggle('ailleurs', !a); m.style.setProperty('--ici', a ? b.left + b.width / 2 + 'px' : '0px'); }
  // La page est réécrite : on rend le clavier au bouton ou à la liste qui vient de servir.
  A.remplacer = h => { const a = document.activeElement, k = a && a.dataset ? ['f', 'v', 'y', 'o', 'c', 'm', 'z'].filter(n => n in a.dataset).map(n => `[data-${n}="${CSS.escape(a.dataset[n])}"]`).join('') : ''; history.replaceState(null, '', h); afficher(true); const n = k && $('#vue').querySelector(k); if (n) { n.focus({ preventScroll: true }); if (n.type === 'search') n.setSelectionRange(n.value.length, n.value.length); } };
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
    if (A.partiel) A.entiere.then(() => { fraicheur(); const { p, arg } = lireAdresse(), z = $('#d-depeches'); if (p === 'depeches' && A.redessiner) A.redessiner(); else if (p === 'livrables') A.remplacer(location.hash); else if (p === 'alertes') direSilence(); else if (z && p === 'dossiers') { z.innerHTML = recentes(arg); typo(z); } });
    /* Le globe s'ajoute dès que son fond est prêt ; sans lui, le site reste entier. */
    fond.then(m => { if (!m) return; const t = $('#globe'); O.installer(t, m); chargerGlobe(); O.surPointe = (b, x, y) => b ? bulle(b, x, y) : masquerBulle(); poserGlobe(true); O.poser({}, false); const { p, arg } = lireAdresse(), d = vise; vise = null; if (d && d.isConnected) suivre(d); else if (p === 'dossiers' && GW.CONFLIT[arg]) A.viser(arg); else O.repos(-1.5, 12.3); }).catch(e => console.error(e));
    let tv; const survol = e => { const z = e.target.closest && e.target.closest('li[data-v]'); if (!z || innerWidth < 761 || z === vise) return; clearTimeout(tv); tv = setTimeout(() => { if (z.isConnected) suivre(z); }, 130); }; document.addEventListener('pointerover', survol); document.addEventListener('focusin', survol);
    // « 3 sources » : le seul bouton qui déplie, et il est le même partout.
    document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.plus'); if (!b) return; const l = b.closest('li').querySelector('.reprises'), o = l.hidden; l.hidden = !o; b.setAttribute('aria-expanded', o); });
    addEventListener('scroll', () => { if (vise) O.redessiner(); }, { passive: true });   // le trait doré suit le titre qu'il relie
    // Sur téléphone, la barre d'adresse qui se replie ne doit pas effacer le détail choisi sur la carte.
    let tr, lw = innerWidth; addEventListener('resize', () => { O.taille(); poserGlobe(true); situer(); clearTimeout(tr); tr = setTimeout(() => { if (innerWidth === lw && !large()) return; lw = innerWidth; if (document.body.dataset.page === 'carte') afficher(true); else ajuster(); }, 200); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { ajuster(); situer(); poserGlobe(true); });
    $('#vue').addEventListener('pointerdown', () => { A.touche = true; }); $('#vue').addEventListener('keydown', () => { A.touche = true; });
    /* Un clic ouvre une page en haut ; « Retour » la rend là où on l'avait laissée. Recliquer sur ce qui est ouvert remet la page à zéro. */
    history.scrollRestoration = 'manual';
    document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; if (a.getAttribute('href') === (location.hash || '#/')) { e.preventDefault(); afficher(); } else clic = true; });
    addEventListener('hashchange', e => { hauteurs[new URL(e.oldURL).hash] = { y: scrollY, n: etendue }; etendue = 20; reprise = !clic && !rendre && hauteurs[location.hash] || null; clic = false; afficher(); if (reprise) scrollTo(0, reprise.y); reprise = null; });
    setInterval(verifier, 5 * 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) verifier(); });
  };
})();
