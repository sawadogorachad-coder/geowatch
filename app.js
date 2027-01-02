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
  const jourCourt = d => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', ...TZ }).replace(/^1 /, '1er ');
  const jourLong = d => new Date(d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', ...TZ }).replace(/ 1 /, ' 1er ');
  const dateFr = d => d == null || isNaN(new Date(d)) ? '' : new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', ...TZ }).replace(/^1 /, '1er ');   // une date absente ne s'écrit pas
  const heure = d => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', ...TZ }).replace(':', ' h ').replace(/^0/, '');
  const quand = d => { const j = GW.jourDe(d), auj = GW.jourDe(Date.now()), hier = GW.jourDe(Date.now() - JOUR); return j === auj ? heure(d) : j === hier ? 'hier, ' + heure(d) : jourCourt(d) + ', ' + heure(d); };
  const maj = s => s ? s[0].toUpperCase() + s.slice(1) : '';
  const pluriel = (n, un, des) => nb(n) + ' ' + (n > 1 ? des : un);
  const titre = x => x.f || x.t, LANGUE = {"ar": "de l’arabe", "he": "de l’hébreu", "fa": "du persan", "es": "de l’espagnol", "pt": "du portugais", "ru": "du russe", "uk": "de l’ukrainien", "tr": "du turc", "zh": "du chinois", "ko": "du coréen", "ur": "de l’ourdou", "ps": "du pachto", "hi": "du hindi", "bn": "du bengali", "my": "du birman", "am": "de l’amharique", "ti": "du tigrigna", "so": "du somali", "sw": "du swahili", "ha": "du haoussa", "en": "de l’anglais"};
  const nomSource = x => (S[x.s] || {}).nom || x.s;
  // Une adresse ou une donnée ne doit pas pouvoir nommer « constructor » et tomber sur un mécanisme interne du navigateur.
  [GW.PAYS, GW.CONFLIT].forEach(o => Object.setPrototypeOf(o, null));
  const nomPays = c => (GW.PAYS[c] || {}).nom || String(c).replace(/[^\w -]/g, '');
  function annoncer(t, ms = 2600) { const a = $('#annonce'); a.textContent = t; a.classList.remove('agir'); a.classList.add('la'); clearTimeout(annoncer.t); annoncer.t = setTimeout(() => proposition ? proposer(proposition) : a.classList.remove('la'), ms); }
  /* Une proposition attend une réponse : un message passager l'interrompt sans l'effacer. */
  let proposition = null;
  function proposer(p) { const a = $('#annonce'); proposition = p; clearTimeout(annoncer.t); a.innerHTML = `<button type="button">${p.texte}</button>`; a.classList.add('la', 'agir'); a.firstChild.onclick = () => { proposition = null; p.faire(); }; }
  function niv(l) { const t = GW.NIVEAUX[l]; return l ? `<span class="niv niv${l}">${l > 1 ? 'Alerte ' + t.toLowerCase() : t}</span>` : ''; }
  /* Typographie : espaces insécables avant ; : ? ! et dans les guillemets, apostrophes courbes, dates et nombres qui ne se coupent pas. Les mots, eux, ne changent jamais. */
  const LETTRE = [[/ (?=[;:?!»])/g, '\u00a0'], [/« /g, '«\u00a0'], [/(\p{L})'(?=[\p{L}\d« ])/gu, '$1’'], [/(\d) (?=\d{3}(?!\d))/g, '$1\u00a0'], [/(\d{1,2}|1er) (?=(?:janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre)\b)/g, '$1\u00a0']];
  function typo(el) { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) if (/['«\d] ?| [;:?!»]/.test(n.data)) { const t = LETTRE.reduce((t, [r, x]) => t.replace(r, x), n.data); if (t !== n.data) n.data = t; } }
  const vide = t => `<p class="vide">${t}</p>`;
  function telecharger(nom, contenu, type) { const u = URL.createObjectURL(new Blob(['\ufeff', contenu], { type })), a = document.createElement('a'); a.href = u; a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 2000); }
  // Certains navigateurs interdisent la mémoire locale : le site doit alors fonctionner quand même.
  const memo = { lire(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, ecrire(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } } };
  A.version = ((document.currentScript || {}).src || '').replace(/^[^?]*/, '');   // le « ?v= » de la page, pour les fichiers chargés à la demande
  Object.assign(A, { $, esc, lien, i, nb, jourCourt, jourLong, dateFr, heure, quand, maj, pluriel, titre, nomSource, nomPays, annoncer, niv, vide, telecharger, memo, typo });

  /* ---------- DONNÉES ---------- */
  const avance = window.GW_AVANCE || {};
  async function json(nom, o) { const p = avance[nom]; delete avance[nom]; const r = p && await p || await fetch('data/generated/' + nom, { cache: 'no-cache', ...o }); if (!r.ok) throw new Error(nom + ' : ' + r.status); return r.json(); }
  async function charger() {
    // Au réveil du PC, une demande peut rester sans réponse pour toujours : on l'abandonne au bout de deux minutes, et `verifier` recommence.
    // Tant qu'aucune page n'a demandé la liste entière, l'extrait suffit aussi à la mise à jour.
    const leger = A.partiel && !demandee, o = window.AbortSignal && AbortSignal.timeout ? { signal: AbortSignal.timeout(120000) } : {}, [v, s, d] = await Promise.allSettled([json(leger ? 'accueil.json' : 'veille.json', o), json('stats-history.json', o), json('dossiers.json', o)]);
    A.echec = v.status !== 'fulfilled'; if (!A.echec) { if (!leger || !demandee) { adopter(v.value); poser(v.value); } if (!leger) A.partiel = false; A.reussi = Date.now(); }
    if (s.status === 'fulfilled') A.stats = s.value;
    if (d.status === 'fulfilled') A.dossiers = propre(d.value);
    A.controle = Date.now();
  }
  function poser(v) { v.items.forEach(x => { x.ms = Date.parse(x.d); x.c = x.c.filter(k => GW.CONFLIT[k]); }); A.veille = v; A.groupes = grouper(v.items); }
  /* À l'ouverture, un extrait léger suffit à l'accueil, aux conflits et aux notifications. La liste entière, quatre fois plus lourde, n'est demandée que par une page
     qui en a besoin (`A.reclamer`). A.entiere se résout quand elle est là ; si elle ne vient pas, A.partiel reste vrai et les pages concernées le disent. */
  let demandee = false, livrer; A.entiere = new Promise(r => { livrer = r; });
  A.reclamer = () => {
    if (demandee || !A.partiel) return; demandee = true;
    json('veille.json').catch(() => new Promise(r => setTimeout(r, 4000)).then(() => json('veille.json'))).then(v => { if (A.partiel) { adopter(v); poser(v); A.partiel = A.panne = false; } }).catch(e => { console.error(e); A.panne = true; }).then(livrer);
  };
  async function ouvrir() {
    const [a, s, d] = await Promise.allSettled([json('accueil.json'), json('stats-history.json'), json('dossiers.json')]);
    if (a.status === 'fulfilled') adopter(a.value); if (s.status === 'fulfilled') A.stats = s.value; if (d.status === 'fulfilled') A.dossiers = propre(d.value); A.controle = A.reussi = Date.now();
    if (a.status !== 'fulfilled') { try { const v = await json('veille.json'); adopter(v); poser(v); } catch (e) { console.error(e); } return; }
    poser(a.value); A.partiel = true;
  }
  const enAttente = () => { A.reclamer(); return A.panne ? 'La liste complète des dépêches n’a pas pu être chargée. Vérifie la connexion, puis recharge la page.' : 'Chargement de toutes les dépêches…'; };
  /* Une ligne par fait : la dépêche la plus sûre représente les autres. */
  const rangCote = c => 'EDCBA'.indexOf(c);
  function grouper(items) {
    const m = new Map(); items.forEach(x => { const k = x.k || x.id; if (!m.has(k)) m.set(k, []); m.get(k).push(x); });
    return [...m.values()].map(l => {
      const tri = GW.ordonner(l, S);
      return { tete: tri[0], autres: tri.slice(1), c: [...new Set(l.flatMap(x => x.c))], n: new Set(l.map(x => x.s)).size, ms: Math.max(...l.map(x => x.ms)), l: Math.max(...l.map(x => x.l || 0)) };
    }).sort((a, b) => b.ms - a.ms);
  }
  /* Un fait relève d'un conflit quand une part de ses dépêches y est rattachée (un quart, un dixième pour le Sahel) : une condamnation venue d'Israël ne fait pas d'une attaque au Tchad une nouvelle de Gaza. Les alertes élevées et critiques passent devant. */
  const relie = (g, id) => g.tete.c.includes(id) || g.autres.filter(x => x.c.includes(id)).length * (id === 'c_aes' ? 10 : 4) >= g.autres.length + 1;
  A.duConflit = id => A.groupes.filter(g => g.c.includes(id) && relie(g, id)).sort((a, b) => (b.l > 1 && b.l) - (a.l > 1 && a.l) || b.ms - a.ms);
  const TERRE = {}, terres = () => GW.CONFLITS.forEach(c => { TERRE[c.id] = c.terre; }); terres();
  /* Les nouveaux foyers repérés par l'agent rejoignent la liste des conflits avant tout affichage. */
  const adopter = v => { GW.suivre(v && v.foyers); terres(); };
  A.parRegion = () => [['n', 'Nouveaux foyers'], ...GW.REGIONS].map(([r, nom]) => [nom, GW.CONFLITS.filter(c => c.region === r)]).filter(g => g[1].length);
  /* Le lieu écrit dans le titre passe d'abord (« en Irak », « au Mali », « Irak : ») ; à défaut, le pays du conflit, puis le conflit lui-même
     (« otages chinois détenus au Sahel » ne se passe pas en Chine), enfin le premier pays cité. */
  const situe = x => { const t = (x.f || x.t).replace(/’/g, "'"); let r = '', m = 1e9; for (const k of x.p) { const p = GW.PAYS[k]; if (!p) continue; const n = p.nom.replace(/’/g, "'").replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), a = t.search(new RegExp(`(^|[^\\p{L}])(en|au|aux) ${n}(?!\\p{L})|^(l'|la |le |les )?${n} ?:`, 'iu')); if (a >= 0 && a < m) { m = a; r = k; } } return r || cite(x); };
  const VERS = / (?:en|au|aux|a|dans|sur|contre|vers|depuis|in|at|on|against|near|from)(?: (?:sud|nord|est|ouest|centre) (?:du|de la|de))?(?: (?:le|la|les|the)| l')?[ ']*$| (?:sud|nord|est|ouest) (?:du|de la|de l')[ ']*$/;
  const SUBIT = /^[ ']*(?:(?:affirme|dit|declare|annonce)(?: avoir)? )?(?:ferme|suspend|intercept\w*|touchee?|visee?|attaquee?|bombardee?|frappee?|closes|intercepts|hit by|under) /;
  const DE_QUI = /^(?:americ(?:ain|ano|an)|israel(?:ien|o|i)|russ(?:e|o|ian)|iran(?:ien|o|ian)|saoud(?:ien|o)|saudi|ukrain(?:ien|o|ian)|ira(?:k|q)i|liban(?:ais|o)|lebanese|syri(?:en|an)|yemeni|tur(?:c|que|kish)|chinois|chinese|pakistan(?:ais|i)|indi(?:en|an)|britanni|british|francais|french)/;   // « une frappe américaine » dit qui frappe, pas où
  // « L'armée koweïtienne annonce trois morts après des attaques iraniennes » : le fait est au Koweït, pas chez celui qui attaque.
  const MENE = / (?:attaques?|frappes?|agressions?|raids?|drones?|missiles?|bombardements?|tirs?)(?: (?:aeriennes?|menees? par|de (?:missiles?|drones?|roquettes?)))?(?: \S+ et)?(?: l')?(?: (?:americano|israelo)[- ])?[ ']*$/, VICTIMES = / (?:morts?|mort de|deces|tue\w*|blesse\w*|perdu la vie|ciblent|visent|frappent|touchent) /;
  const subit = x => { const T = GW.norm(titre(x)); if (!VICTIMES.test(T)) return ''; const auteurs = new Set(), autres = []; for (const k of x.p) { const p = GW.PAYS[k]; if (!p || !p.re) continue; p.re.lastIndex = 0; for (let q; (q = p.re.exec(T)) && q[0];) { if (MENE.test(T.slice(0, q.index))) auteurs.add(k); else if (q.index < 90) autres.push([q.index, k]); } p.re.lastIndex = 0; } const l = autres.filter(([, k]) => !auteurs.has(k)).sort((a, b) => a[0] - b[0]); return auteurs.size && l.length ? l[0][1] : ''; };
  // « Israël frappe l'installation iranienne de Natanz » : le pays frappé, pas celui qui frappe.
  const AGIT = /^[ ']*(?:(?:affirment?|dit|disent|annonce|confirme)(?: avoir)? )?(?:frappe|frappent|bombarde|bombardent|pilonne|attaque|attaquent|cible|ciblent|(?:a|ont) (?:frappe|bombarde|attaque|cible|vise))(?: a nouveau)? (?!par )/;
  const visePar = x => { const T = GW.norm(titre(x)); let auteur = '', rang = 0; const autres = []; for (const k of x.p) { const p = GW.PAYS[k]; if (!p || !p.re) continue; p.re.lastIndex = 0; for (let q; (q = p.re.exec(T)) && q[0];) { if (q.index < 45 && AGIT.test(T.slice(q.index + q[0].length))) { auteur = k; rang = q.index; } else autres.push([q.index, k]); } p.re.lastIndex = 0; } const l = autres.filter(([i, k]) => k !== auteur && i > rang).sort((a, b) => a[0] - b[0]); return auteur && l.length ? (l.find(([i]) => VERS.test(T.slice(0, i))) || l[0])[1] : ''; };
  const cite = x => { const T = GW.norm(titre(x)); let r = '', m = 1e9; for (const k of x.p) { const p = GW.PAYS[k]; if (!p || !p.re) continue; p.re.lastIndex = 0; for (let q; (q = p.re.exec(T));) { if (q.index < m && (VERS.test(T.slice(0, q.index)) || !DE_QUI.test(q[0]) && / (?:attaque|frappe|frappent|bombarde|bombardent|vise|visent|strikes?|struck|attacked|hit|bombs)(?: (?:le|la|les|the)| l')?[ ']*$|^ *(?:en direct|live)(?: (?:le|la|les|the)| l')?[ ']*$/.test(T.slice(0, q.index)) || SUBIT.test(T.slice(q.index + q[0].length)) && /^ *(?:(?:le|la|les|the) |l')?[ ']*$/.test(T.slice(0, q.index)))) { m = q.index; r = k; break; } if (!q[0]) break; } p.re.lastIndex = 0; } return visePar(x) || r || subit(x); };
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
  const traduit = x => x.f ? `<span class="traduit" title="Titre original : ${esc(x.t)}">traduit ${LANGUE[(S[x.s] || {}).langue] || ''}</span>` : ''; A.traduit = traduit;
  function ligne(g, o = {}) {
    const x = g.tete, s = S[x.s] || {}, bouts = [];
    if (g.l > 1 || g.l && o.niveau) bouts.push(niv(g.l));
    if (A.avant && g.ms > A.avant) bouts.push('<span class="neuf">Nouveau</span>');
    bouts.push(`<span><a class="lire" href="${lien(x.u)}" target="_blank" rel="noopener noreferrer" aria-label="Lire l’article de ${esc(s.nom || x.s)}">${esc(s.nom || x.s)}${i('sortir')}</a>${s.cote && !o.bref ? `, <span title="${A.COTES[s.cote]}">cote ${s.cote}</span>` : ''}</span>`);
    bouts.push(`<time datetime="${x.d}">${x.i ? 'date non fournie' : quand(x.ms)}</time>`);
    if (o.pays && x.p.length) bouts.push(`<span>${x.p.slice(0, 3).map(nomPays).join(', ')}</span>`);
    if (x.f) bouts.push(traduit(x));
    if (g.autres.length) bouts.push(`<button type="button" class="plus" aria-expanded="false" title="${g.n > 1 ? `${nb(g.n)} sources en parlent : voir leurs titres` : 'Autres titres de la même source'}">${g.n > 1 ? pluriel(g.n, 'source', 'sources') : pluriel(g.autres.length, 'autre titre', 'autres titres')}</button>`);
    else if (o.seule) bouts.push('<span>une seule source</span>');
    const autres = g.autres.length ? `<ul class="reprises" hidden>${g.autres.slice(0, 14).map(y => `<li><a href="${lien(y.u)}" target="_blank" rel="noopener noreferrer">${esc(titre(y))}</a> <span class="discret">${esc(nomSource(y))}, ${quand(y.ms)}</span></li>`).join('')}${g.autres.length > 14 ? `<li class="discret">… et ${g.autres.length - 14} autres.</li>` : ''}</ul>` : '';
    const rs = o.resume && x.r && s.langue === 'fr' ? convenable(GW.sansTitre(x.r, x.t)) : '', resume = rs ? `<p class="resume">${esc(rs)}</p>` : '';
    return `<li data-v="${lieu(x)}"${o.une ? ' class="une"' : ''}><a class="titre" href="${lien(x.u)}"${o.bref ? ` title="${esc(titre(x))}"` : ''} target="_blank" rel="noopener noreferrer">${esc(titre(x))}</a>${resume}<div class="meta">${bouts.join('')}</div>${autres}</li>`;
  }
  const liste = (l, o, rien) => l.length ? `<ul class="depeches">${l.map(g => ligne(g, o)).join('')}</ul>` : vide(rien || 'Aucune dépêche ne correspond.');

  /* ---------- EN-TÊTE DE PAGE, ET DATE DU RELEVÉ DANS LE BANDEAU ---------- */
  /* Un vieux relevé a deux causes, à ne pas confondre : la collecte s'est arrêtée, ou bien cette page n'a pas pu se mettre à jour.
     Le 31/12/2026, Rachad a lu « la collecte est en retard » alors qu'elle tournait toutes les deux heures. */
  function fraicheur() {
    const g = A.veille ? Date.parse(A.veille.genere) : 0, vieux = g && Date.now() - g > 12 * HEURE, j = g && GW.jourDe(g), pourquoi = A.echec ? 'pas de connexion' : A.encours || Date.now() - A.reussi > 40 * 60000 ? 'mise à jour en cours' : 'la collecte est en retard';
    document.querySelectorAll('.releve').forEach(z => { z.dataset.etat = vieux ? 'vieux' : 'frais'; z.textContent = g && (vieux || !z.dataset.retard) ? `Mis à jour ${j === GW.jourDe(Date.now()) ? 'à' : j === GW.jourDe(Date.now() - JOUR) ? 'hier à' : `le ${jourCourt(g)} à`} ${heure(g)}${vieux ? ' : ' + pourquoi : ''}` : ''; });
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
  A.numerotes = numerotes;
  /* Les analyses sont rédigées par une tâche automatique : une liste rendue comme un texte, ou l'inverse, ne doit jamais bloquer une page. */
  const mot = x => x == null ? '' : typeof x === 'object' ? Object.values(x).map(mot).filter(Boolean).join(' : ') : String(x).trim();
  /* Un texte se coupe aux points-virgules, sauf dans une parenthèse ou une citation. */
  const morceaux = t => { const l = ['']; let p = 0; for (const c of t) { if (c === '(' || c === '«') p++; else if ((c === ')' || c === '»') && p) p--; if (!p && (c === ';' || c === '\n')) l.push(''); else l[l.length - 1] += c; } return p ? t.split(/[;\n]/) : l; };
  const enListe = x => { if (typeof x === 'string') { const n = numerotes(x); x = n ? [/\p{L}/u.test(n.intro) ? n.intro : '', ...n.l] : morceaux(x); } return (Array.isArray(x) ? x : []).map(mot).filter(Boolean); };
  const SEULE = /^(?:(?:situation|point)\s+)?(?:au\s+)?\d{1,2}(?:er)?\s+\p{L}+\s+\d{4}\s*[.:,]?$/iu;   // un premier élément qui n'est qu'une date annonce les autres
  const enTexte = x => { if (!Array.isArray(x)) return mot(x); const l = x.map(mot).map(t => t.replace(/^\(\d{1,2}\)\s*/, '')).filter(Boolean), tete = l.length > 1 && SEULE.test(l[0]) ? l.shift().replace(/\s*[.:,]?$/, '. ') : ''; return tete + (l.length > 1 ? l.map((t, k) => `(${k + 1}) ${t}`).join(' ; ') : l.join('')); };
  function propre(D) {
    if (!D || typeof D !== 'object') return null; const par = {}; for (const [k, d] of Object.entries(D.byConflict || {})) if ((GW.CONFLIT[k] || /^n_[A-Z]{2}$/.test(k)) && d && typeof d === 'object') { const n = par[k] = { ...d }; for (const c of ['titre', 'enjeu', 'confiance', 'maj']) n[c] = [].concat(d[c]).map(mot).filter(Boolean).join(' '); for (const c of ['situation', 'causes', 'consequencesAES']) n[c] = enTexte(d[c]); for (const c of ['acteurs', 'scenarios', 'surveiller', 'sources']) n[c] = enListe(d[c]); }
    return { ...D, syntheseExecutive: [].concat(D.syntheseExecutive).map(mot).filter(Boolean).join(' '), byConflict: par };
  }
  A.synthese = function () {
    let t = A.dossiers && A.dossiers.syntheseExecutive; if (!t) return null; t = String(t);
    // Trois façons d'écrire coexistent dans les synthèses : « Priorité 1 : », « Première priorité : » et « 1) ». Un chiffre entre deux parenthèses, « (1) », numérote autre chose.
    const P = '(?:Priorité \\d+|(?:Première|Deuxième|Troisième|Quatrième|Cinquième) priorité)\\s*:', E = '(?:Les e|E)ffets? croisés?(?:\\s*:|(?=\\s+\\p{Ll}))', V = '(?:(?:(?:Deux|Trois|Quatre|Cinq) p|P)oints? de vigilance|Vigilance)\\s*:', tete = new RegExp('^' + P + '\\s*');
    if (!new RegExp(P).test(t)) { let n = 0; const u = t.replace(/(?<![(\d])(\d{1,2})\)\s+/g, (m, k) => +k === n + 1 ? `Priorité ${++n} : ` : m); if (n > 1) t = u; }
    const seg = t.split(new RegExp(`(?=${P}|(?<=[.;]\\s+)${E}|${V})`, 'u')).map(s => s.trim()).filter(Boolean);
    const pri = seg.filter(s => tete.test(s)).map(s => maj(s.replace(tete, ''))); if (pri.length < 2) return { brut: t };
    // « Les effets croisés passent par… » est une phrase entière : seul un intitulé suivi de deux-points s'efface.
    const autre = (re, titre) => seg.filter(s => re.test(s)).map(s => s.replace(titre, '')).join(' ');
    return { pri, croise: autre(new RegExp('^' + E, 'u'), /^Effets? croisés?\s*:\s*/), vigilance: autre(new RegExp('^' + V), new RegExp('^' + V + '\\s*')) };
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
    if (!O.pret()) return; if (large() && A.scene && A.scene(net)) return; const p = document.body.dataset.page, L = document.documentElement.clientWidth, H = innerHeight, v = $('#vue'), e = v.querySelector('.entete'), k = ['actualite', 'dossiers'].includes(p) ? 1 : 0;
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
  /* Un point après une initiale ou un titre abrégé (« le général A. Tiani », « M. Traoré ») ne termine pas une phrase. */
  const ABREGE = A.ABREGE = '(?:^|[\\s(«’])(?:\\p{Lu}|MM|Mme|Mlle|Mgr|Dr|Pr|Me|St|Ste|Gal|Col|Cel|Cdt|Cne|Lt|Cf|cf|art|al|env|n°)';
  function chapeau(p) { const re = new RegExp(`(?<!${ABREGE})\\.(?=\\s|$)|[,;:](?=\\s|$)|\\s\\(`, 'gu'); re.lastIndex = 4; const m = re.exec(p); if (m && m.index < 96) return p.slice(0, m.index); const c = p.slice(0, 88); return p.length > 88 ? c.slice(0, c.lastIndexOf(' ')) + '…' : p; }
  /* Le texte repart d'où l'intitulé s'arrête, pour ne pas le répéter ; si la phrase continue, on la donne entière. */
  function suite(p, t) { const r = p.slice(t.length); return t.endsWith('…') ? p : /^[.:]\s+\S/.test(r) ? maj(r.replace(/^[.:]\s+/, '')) : /^, où \S/.test(r) && !/ où /.test(r.slice(5)) ? maj(r.slice(5)) : r.length < 3 ? '' : p; }
  /* Les conflits dont parle une priorité : l'intitulé tranche ; s'il est général (« les médiations »), on lit la phrase morceau par morceau. */
  function sujets(p, t) {
    const de = x => { const y = GW.analyser(x, '', {}); return [...y.conflits, ...y.pays.map(q => Object.keys(TERRE).find(c => TERRE[c].includes(q)))].filter(Boolean); };
    const l = de(t); return l.length ? l.slice(0, 1) : [...new Set(p.split(/[;:(),]|\.\s/).flatMap(de))].slice(0, 4);
  }
  A.priorites = () => { const s = A.synthese(); return s && s.pri ? s.pri.map(p => { const t = chapeau(p); return { titre: t, texte: suite(p, t), conflits: sujets(p, t) }; }) : []; };

  /* ---------- PAGE : ACTUALITÉ ----------
     C'est la page d'ouverture. À gauche, quatre choix et une recherche ; à droite, les faits. « L'essentiel » tient en un seul écran.
     Le globe tourne vers le fait que l'on survole, et chaque alerte grave y a son point. */
  let vise = null;
  /* Un fait repris partout se lit chez la source la mieux cotée, en français si possible, sans jamais revenir à une dépêche plus ancienne ;
     une alerte grave garde la dépêche qui l'a déclenchée. Un titre écrit pour les réseaux sociaux (« Bamako | le 23 décembre | #Sommet ») cède la place. */
  const brouille = x => /[#|]|rapport de situation|situation report/i.test(titre(x));
  const vitrine = g => { if (g.l > 1) return g; const v = x => rangCote((S[x.s] || {}).cote) * 10 + ((S[x.s] || {}).langue === 'fr' ? 6 : 0) - ((S[x.s] || {}).etranger ? 30 : 0) - (brouille(x) ? 60 : 0), t = [g.tete, ...g.autres], m = t.filter(x => x.ms >= g.tete.ms - (brouille(g.tete) ? JOUR : 0)).sort((a, b) => v(b) - v(a) || b.ms - a.ms)[0]; return { ...g, tete: m, autres: t.filter(x => x !== m) }; };
  A.vitrine = vitrine;
  /* « L'essentiel » tient en un écran : un titre n'est coupé que si la place manque vraiment. */
  function ajuster() { document.querySelectorAll('.essentiel section').forEach(s => { s.classList.add('entier'); if (document.documentElement.scrollHeight > innerHeight + 1) s.classList.remove('entier'); }); }
  /* Deux listes, une par lieu : une nouvelle ne peut donc figurer que dans une seule. D'abord les dernières vingt-quatre heures, les faits graves en tête ;
     la veille ne vient que compléter, et rien n'est plus ancien : Rachad ouvrait le site sur des nouvelles d'avant-hier.
     Au-delà de trois alertes, seules les critiques entrent : les autres se lisent sous « Alertes », et la place revient à l'actualité importante. */
  /* Les faits qui comptent, où qu'ils se passent, rangés par heure. Un lieu en crise peut en prendre trois, les autres un seul : la guerre en Iran ne cache
     pas l'attaque du même jour au Mozambique. Deux places restent à l'AES quand il s'y passe quelque chose. À gravité égale, l'heure pèse plus que le nombre de médias :
     le 02/01/2027, une attaque en Irak (42 morts, deux sources, une heure plus tôt) cédait sa place à une nouvelle de la veille que dix-neuf médias reprenaient. Deux titres qui disent la même chose n'en font qu'un. */
  function essentiel(n = 8) {
    const mnt = Date.parse(A.veille.genere), age = g => (mnt - g.tete.ms) / HEURE, foyer = {}, pris = [], par = {}, mots_ = g => GW.empreinte(titre(g.tete));
    A.groupes.forEach(g => { if (g.l && age(g) <= 24) { const k = nomLieu(g.tete); foyer[k] = (foyer[k] || 0) + 1; } });
    const note = g => g.l * 3 + Math.min(g.n, 6) / 3 + (g.c.length ? 1 : 0) - age(g) / 8, possible = h => A.groupes.filter(g => age(g) <= h && (g.l || g.n >= 3 && g.tete.h || groupeAES(g))).map(vitrine).sort((a, b) => note(b) - note(a));
    const semblable = (x, y) => { const c = x.filter(m => y.includes(m)).length; return c >= 3 && c / Math.min(x.length, y.length) >= .5; };
    const ajouter = (l, max) => { for (const g of l) { if (pris.length >= max) return; const k = nomLieu(g.tete), q = mots_(g); if (pris.some(p => p.tete.id === g.tete.id || semblable(mots_(p), q)) || (par[k] || 0) >= (foyer[k] >= 12 ? 3 : foyer[k] >= 6 ? 2 : 1)) continue; par[k] = (par[k] || 0) + 1; pris.push(g); } };
    const jour = possible(24); ajouter(jour.filter(g => groupeAES(g) && (g.l || g.n > 1)), 2); ajouter(jour, n); if (pris.length < n) ajouter(possible(48), n);
    return pris.sort((a, b) => b.tete.ms - a.tete.ms);
  }
  /* Les alertes se choisissent par région ; chaque fait n'est que dans une seule, celle où il se passe. */
  const REGIONS = [['mo', 'Moyen-Orient', z => z === 8], ['aes', 'Burkina Faso et AES', () => false], ['af', 'Ailleurs en Afrique', z => z <= 7], ['eu', 'Europe et Russie', z => z === 9 || z === 10], ['am', 'Amériques', z => z >= 16], ['as', 'Asie et Pacifique', z => z >= 11 && z <= 15]];
  const paysDe = g => { const l = lieu(g.tete); return GW.CONFLIT[l] ? (TERRE[l] || [])[0] || '' : l.split(',')[0]; };
  const region = g => { const k = paysDe(g); if (GW.AES.includes(k) || !k && groupeAES(g)) return 'aes'; const z = (GW.PAYS[k] || {}).zone, r = z && REGIONS.find(r => r[2](z)); return r ? r[0] : ''; };
  function compter() {
    const mnt = Date.parse(A.veille.genere), R = {}; let n = 0; A.groupes.forEach(g => { if (!g.l || mnt - g.tete.ms > JOUR) return; n++; const r = region(g), k = paysDe(g); if (!r) return; const q = R[r] = R[r] || { n: 0, p: {} }; q.n++; if (k) q.p[k] = (q.p[k] || 0) + 1; });
    return { n, l: REGIONS.map(([id, nom]) => ({ id, nom, n: (R[id] || { n: 0 }).n, p: Object.entries((R[id] || { p: {} }).p).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${nomPays(k)}\u00a0${v}`) })).sort((a, b) => b.n - a.n) };
  }
  A.compter = compter;
  /* Une ligne du fil : l'heure, le pays, puis le fait. Le point de la frise dit la gravité. */
  function rangee(g, o = {}) {
    const x = g.tete, s = S[x.s] || {}, k = paysDe(g), nom = nomLieu(x);
    return `<li class="fait n${g.l}" data-v="${lieu(x)}"><time datetime="${x.d}">${x.i ? '' : o.jour ? quand(x.ms) : heure(x.ms)}</time>${o.fixe ? '' : k ? `<a class="pays" href="#/alertes?pays=${k}" title="Toutes les alertes : ${esc(nomPays(k))}">${esc(nom)}</a>` : `<b class="pays">${esc(nom)}</b>`}<a class="titre" href="${lien(x.u)}" target="_blank" rel="noopener noreferrer">${esc(titre(x))}</a><div class="meta">${g.l > 1 ? niv(g.l) : ''}<span><a class="lire" href="${lien(x.u)}" target="_blank" rel="noopener noreferrer" aria-label="Lire l’article de ${esc(s.nom || x.s)}">${esc(s.nom || x.s)}${i('sortir')}</a>${s.cote ? `, <span title="${A.COTES[s.cote]}">cote ${s.cote}</span>` : ''}</span>${g.n > 1 ? `<button type="button" class="plus" aria-expanded="false">${g.n} sources en parlent</button>` : g.l > 1 ? '<span>une seule source</span>' : ''}${traduit(x)}${x.i ? '<span>date non fournie</span>' : ''}</div>${g.n > 1 ? `<ul class="reprises" hidden>${g.autres.slice(0, 14).map(y => `<li><a href="${lien(y.u)}" target="_blank" rel="noopener noreferrer">${esc(titre(y))}</a> <span class="discret">${esc(nomSource(y))}, ${quand(y.ms)}</span></li>`).join('')}${g.autres.length > 14 ? `<li class="discret">… et ${pluriel(g.autres.length - 14, 'autre titre', 'autres titres')}.</li>` : ''}</ul>` : ''}</li>`;
  }
  /* Pendant une crise, des dizaines de faits moins graves viennent du même pays : ils se replient sous le dernier fait de ce pays, par tranche de trois heures.
     Un fait élevé ou critique ne se replie jamais. */
  function ranger(l, plier) {
    const R = [], bas = {}; l.forEach(g => { const k = nomLieu(g.tete), b = bas[k]; if (plier && g.l < 2 && b && b.g.tete.ms - g.tete.ms <= 3 * HEURE && GW.jourDe(b.g.tete.ms) === GW.jourDe(g.tete.ms)) return b.s.push(g); const r = { g, s: [] }; R.push(r); if (!b || b.g.tete.ms - g.tete.ms > 3 * HEURE || GW.jourDe(b.g.tete.ms) !== GW.jourDe(g.tete.ms)) bas[k] = r; });
    return R;
  }
  const replis = r => !r.s.length ? '' : `<li class="replis"><button type="button" class="plus" aria-expanded="false">${esc(nomLieu(r.g.tete))}\u00a0: ${pluriel(r.s.length, 'autre fait', 'autres faits')}${r.s.length > 1 ? `, de ${heure(r.s[r.s.length - 1].tete.ms)} à ${heure(r.s[0].tete.ms)}` : `, à ${heure(r.s[0].tete.ms)}`}</button><ul class="reprises" hidden>${r.s.map(g => `<li><a href="${lien(g.tete.u)}" target="_blank" rel="noopener noreferrer">${esc(titre(g.tete))}</a> <span class="discret">${esc(nomSource(g.tete))}, ${heure(g.tete.ms)}</span></li>`).join('')}</ul></li>`;
  A.rangee = rangee;
  const nomVue = s => s === 'aes' ? 'Burkina Faso et AES, toutes les dépêches' : s === 'hors' ? 'Monde, hors AES' : nomSujet(s);
  const nomSujet = s => s === 'bf' ? 'Burkina Faso' : s === 'voisins' ? 'Voisinage de l’AES' : GW.CONFLIT[s] ? GW.CONFLIT[s].court : s[0] === 'p' ? nomPays(s.slice(1)) : s[0] === 'z' ? (GW.ZONES.find(z => z.id === +s.slice(1)) || {}).label : 'Toutes les dépêches';
  const connu = s => ['bf', 'aes', 'hors', 'voisins'].includes(s) || !!GW.CONFLIT[s] || s[0] === 'p' && !!GW.PAYS[s.slice(1)] || s[0] === 'z' && GW.ZONES.some(z => z.id === +s.slice(1));   // un sujet inventé dans l'adresse est ignoré
  const membres = g => [g.tete, ...g.autres], duSujet = s => g => !s || (s === 'hors' ? !groupeAES(g) : membres(g).some(dansSujet(s)));
  const dansSujet = s => x => (s === 'bf' ? x.p.includes('BF') : s === 'aes' ? estAES(x) : s === 'voisins' ? x.p.some(p => GW.VOISINS.includes(p)) : s[0] === 'z' ? x.z === +s.slice(1) : s[0] === 'p' ? x.p.includes(s.slice(1)) : x.c.includes(s));
  /* Un nom de pays trouve ce pays, et non le Nigeria pour « niger » ; tout autre mot se cherche par son début : « attaque » trouve « attaques ». */
  const ALIAS = { burkina: 'BF', congo: 'CD', rdc: 'CD', emirats: 'AE' };
  function chercheur(mot) {
    let r = GW.norm(mot.slice(0, 200)); const tests = [], entier = (n, c) => { const re = new RegExp(`(?<![a-z0-9])${n}(?![a-z0-9])`); tests.push(x => x.p.includes(c) || re.test(x.q[0])); };
    GW.LISTE_PAYS.map(p => [GW.norm(p.nom), p.code]).sort((a, b) => b[0].length - a[0].length).forEach(([n, c]) => { if (r.includes(n)) { r = r.replace(n, ' '); entier(n.trim(), c); } });
    r.trim().split(/\s+/).filter(Boolean).forEach(m => { if (ALIAS[m]) return entier(m, ALIAS[m]); const re = new RegExp('(?<![a-z0-9])' + m.replace(/[^a-z0-9]/g, '\\$&')); tests.push(x => re.test(x.q[1])); });
    // x.q : le texte seul, puis le même avec le média et les pays. « Anadolu (Turquie) » ne fait pas de ses articles des nouvelles de la Turquie.
    const nu = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/’/g, "'").toLowerCase();
    return x => { if (!x.q) { const t = GW.norm([x.t, x.f || '', x.r || ''].join(' ')); x.q = [t, t + GW.norm(nomSource(x).replace(/\s*\([^)]*\)$/, '')) + nu(x.p.map(nomPays).join(' '))]; } return !!tests.length && tests.every(t => t(x)); };
  }
  const hauteurs = {}; let reprise = null, etendue = 20, clic = false, depart = '', rendre = false, saisie = 0;   // où en était la lecture de chaque page ; un lien vient d'être suivi ; la page d'où part une recherche ; le clavier à rendre au champ ; l'attente entre deux lettres
  function actualite(v, page, q) {
    let mot = (q.get('q') || '').trim(), vus = reprise ? Math.max(20, reprise.n) : 20; const s0 = q.get('sujet') || '', sujet = page === 'depeches' && connu(s0) ? s0 : '', ici = page === 'depeches' ? sujet || (mot ? null : 'tout') : page, graves = q.get('graves') === '1', r0 = q.get('region'), p0 = q.get('pays'), reg = page === 'alertes' && REGIONS.some(r => r[0] === r0) ? r0 : '', pays = page === 'alertes' && GW.PAYS[p0] ? p0 : '';
    /* À gauche, où l'on regarde : le nombre dit où il se passe quelque chose, et les pays les plus touchés sont nommés dessous. */
    const C = compter(), L = [['#/', 'L’essentiel'], ['', 'Alertes des dernières 24 heures'], ['#/alertes', 'Monde entier', C.n], ...C.l.map(r => ['#/alertes?region=' + r.id, r.nom, r.n, r.p.join(', ')]), ['#/depeches', 'Toutes les dépêches gardées']];
    const actuel = pays ? '#/alertes?pays=' + pays : reg ? '#/alertes?region=' + reg : page === 'alertes' ? '#/alertes' : page === 'depeches' ? (sujet ? '#/depeches?sujet=' + sujet : mot ? '' : '#/depeches') : '#/';
    if (pays) L.splice(3 + C.l.length, 0, [actuel, nomPays(pays), A.groupes.filter(g => g.l && paysDe(g) === pays && Date.parse(A.veille.genere) - g.tete.ms <= JOUR).length]); if (page === 'depeches' && sujet) L.push([actuel, nomVue(sujet)]);
    v.innerHTML = A.entete('Actualité', '<span class="releve"></span>', `<nav class="choisir ou" aria-label="Que lire ?">${L.map(([h, t, n, p]) => h ? `<a href="${esc(h)}"${h === actuel ? ' aria-current="true"' : ''}><span>${esc(t)}${p ? `<i>${esc(p)}</i>` : ''}</span>${n === undefined ? '' : ` <small>${nb(n)}</small>`}</a>` : `<h2>${esc(t)}</h2>`).join('')}</nav><select class="champ choisir-tel" aria-label="Que lire ?">${L.filter(([h]) => h).map(([h, t, n]) => `<option value="${esc(h)}"${h === actuel ? ' selected' : ''}>${esc(t)}${n === undefined ? '' : ` : ${nb(n)}`}</option>`).join('')}</select>` + `<input class="champ chercher" type="search" data-f="q" placeholder="Chercher un mot ou un pays" aria-label="Chercher une dépêche" value="${esc(mot)}">`) + '<div id="fil"></div>'; const tel = v.querySelector('.choisir-tel'); tel.onchange = () => A.aller(tel.value);
    const direTel = () => { if (!mot || tel.querySelector('[disabled]')) return; const o = new Option('Résultats de la recherche', '', true, true); o.disabled = true; tel.prepend(o); tel.selectedIndex = 0; }; direTel();   // sinon « L'essentiel » paraît déjà choisi, et le toucher ne fait rien
    const z = $('#fil'), champ = v.querySelector('[data-f="q"]');
    const poserPoints = (l, suite) => { const li = [...z.querySelectorAll('li[data-v]')]; O.marquer(l.map((g, n) => { const r = g.l > 1 && li[n] && li[n].offsetParent && repere(lieu(g.tete)); return r && { id: n, lo: r.lo, la: r.la, coul: 'a' + g.l, b: `${nomLieu(g.tete)}\n${titre(g.tete)}` }; }).filter(Boolean)); O.surMarque = n => { const e = li[n]; if (!e) return; suivre(e); e.scrollIntoView({ block: 'nearest', behavior: calme() }); }; if (!suite && li[0] && large()) suivre(li[0]); };
    const montrer = {
      essentiel() {
        const l = essentiel(10); z.innerHTML = l.length ? `<h2 class="jour">Les dernières 24 heures, dans le monde entier</h2><ul class="fil">${l.map(g => rangee(g, { jour: GW.jourDe(g.tete.ms) !== GW.jourDe(Date.now()) })).join('')}</ul><p class="suite"><a class="btn" href="#/alertes">Toutes les alertes, heure par heure</a></p>` : vide('Aucun fait marquant depuis hier.'); return l;
      },
      alertes() {
        A.reclamer();
        const tout = A.groupes.filter(g => g.l && (!graves || g.l > 1) && (!pays || paysDe(g) === pays) && (!reg || region(g) === reg)).sort((a, b) => b.tete.ms - a.tete.ms), R = ranger(tout, !pays), montres = R.slice(0, vus + 40), ordre = [], q = new URLSearchParams(location.hash.split('?')[1] || ''), vers = g => { const u = new URLSearchParams(q); g ? u.set('graves', '1') : u.delete('graves'); return '#/alertes' + (String(u) ? '?' + u : ''); };
        const parJour = {}; montres.forEach(r => { const j = GW.jourDe(r.g.tete.ms); (parJour[j] = parJour[j] || []).push(r); ordre.push(r.g); }); const neufs = A.avant ? R.filter(r => r.g.tete.ms > A.avant) : [], borne = neufs.length && neufs.length < R.length && neufs[neufs.length - 1], combien = neufs.reduce((n, r) => n + 1 + r.s.length, 0), passe = r => r !== borne ? '' : `<li class="visite"><p>Depuis ta dernière visite\u00a0: ${pluriel(combien, 'fait nouveau', 'faits nouveaux')} au-dessus de cette ligne</p></li>`;
        const auj = GW.jourDe(Date.now()), hier = GW.jourDe(Date.now() - JOUR), dit = j => (j === auj ? 'Aujourd’hui, ' : j === hier ? 'Hier, ' : '') + jourLong(j + 'T12:00Z'), ou = pays ? nomPays(pays) : reg ? REGIONS.find(r => r[0] === reg)[1] : 'Monde entier', plusLarge = pays ? '#/depeches?sujet=p' + pays : reg === 'mo' ? '#/depeches?sujet=z8' : reg === 'aes' ? '#/depeches?sujet=aes' : '';
        z.innerHTML = `<div class="tete-fil"><h1>${esc(ou)}</h1><div class="choix" role="group" aria-label="Gravité"><button type="button" data-h="${esc(vers(0))}" aria-pressed="${!graves}">Toutes les alertes</button><button type="button" data-h="${esc(vers(1))}" aria-pressed="${graves}">Les plus graves</button></div></div><p class="mention">Le fait le plus récent est en haut.${pays ? '' : ' Clique sur un pays pour ne voir que lui.'} <a href="#/methode">Comment ces faits sont-ils repérés ?</a></p><div id="silence"></div>`
          + (Object.entries(parJour).map(([j, l]) => `<h2 class="jour colle">${maj(dit(j))}</h2><ul class="fil${pays ? ' seul' : ''}">${l.map(r => rangee(r.g, { fixe: pays }) + replis(r) + passe(r)).join('')}</ul>`).join('') || vide(`Aucune alerte sur les sept derniers jours${ou === 'Monde entier' ? '' : ' : ' + esc(ou)}.`))
          + `<p class="suite">${R.length > montres.length ? '<button type="button" class="btn" id="avant">Remonter plus loin dans le temps</button>' : A.partiel ? `<span class="discret">${enAttente()}</span>` : ''}${plusLarge ? `<a class="btn" href="${plusLarge}">Lire aussi les nouvelles qui ne sont pas des alertes</a>` : ''}</p>`;
        z.querySelectorAll('.tete-fil button').forEach(b => b.onclick = () => A.remplacer(b.dataset.h)); const p = $('#avant'); if (p) p.onclick = () => { const n = montres.length; etendue = vus += 60; dessiner(); const e = z.querySelectorAll('li.fait')[n]; if (e) e.querySelector('.titre').focus({ preventScroll: true }); };
        if (!pays && (!reg || reg === 'aes')) direSilence(); return ordre;
      },
      depeches() {
        if (A.partiel) { z.innerHTML = vide(enAttente()); return []; }
        const oui = mot && chercheur(mot), o = { resume: 1, niveau: 1, pays: 1 };
        /* Une recherche montre la dépêche qui contient le mot, même si le fait se lit d'ordinaire sous un autre titre. */
        const trouve = g => { if (oui(g.tete)) return g; const m = g.autres.find(oui); return m && { ...g, tete: m, autres: membres(g).filter(x => x !== m) }; };
        const l = (mot ? A.groupes.map(trouve).filter(Boolean) : A.groupes.filter(duSujet(sujet))).sort((a, b) => !!a.tete.i - !!b.tete.i || b.tete.ms - a.tete.ms);   // sans date, un article ne peut pas passer pour le plus récent
        z.innerHTML = !l.length ? vide(mot ? `Aucune dépêche ne correspond à « ${esc(mot)} ». Essaie un mot plus court, ou un nom de pays.` : 'Aucune dépêche ne correspond.') : `<p class="mention">${pluriel(l.length, 'fait', 'faits')}${mot ? ` pour « ${esc(mot)} », du plus récent au plus ancien` : ', du plus récent au plus ancien'}. Une dépêche est gardée un à sept jours selon son importance.</p><div id="silence"></div>` + liste(l.slice(0, vus), o) + (l.length > vus ? `<p class="suite"><button type="button" class="btn" id="plus">Afficher la suite</button></p>` : '');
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
      v.querySelectorAll('.choisir [aria-current]').forEach(a => a.removeAttribute('aria-current')); direTel(); nommer(v, A.pages.depeches); dessiner(); scrollTo(0, 0);
    }, 200); };
    /* La liste entière arrive pendant la lecture : ce qui était déplié le reste, et la ligne que l'on lisait ne bouge pas. */
    const cleLi = li => { const r = li.classList.contains('replis'), t = (r ? li.previousElementSibling || li : li).querySelector('.titre'); return (r ? 'r' : '') + (t ? t.getAttribute('href') : ''); }, lignes = () => [...z.querySelectorAll('li.fait,li.replis,.depeches>li')];
    A.redessiner = () => {
      const ouverts = new Set(lignes().filter(li => li.querySelector('.reprises:not([hidden])')).map(cleLi)), lus = scrollY > 60 ? lignes().map(li => [cleLi(li), li.getBoundingClientRect().top]).filter(([, y]) => y > 0) : []; dessiner();
      const M = new Map(lignes().map(li => [cleLi(li), li])); ouverts.forEach(c => { const b = M.has(c) && M.get(c).querySelector('.plus'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); });
      const r = lus.find(([c]) => M.has(c)); if (r) scrollBy(0, M.get(r[0]).getBoundingClientRect().top - r[1]);
    };
    etendue = vus; dessiner(); v.querySelector('.choisir').classList.toggle('compte', true); if (rendre) { rendre = false; champ.focus({ preventScroll: true }); }
  }
  const finActualite = () => { clearTimeout(saisie); depart = ''; A.redessiner = null; O.marquer([]); O.relier(null); O.surMarque = null; vise = null; };
  ['', 'alertes', 'depeches'].forEach(p => { A.pages[p] = { titre: 'Actualité', fin: finActualite, rendre: (v, arg, q) => actualite(v, p, q) }; });
  /* Le fait que l'on lit : un trait d'or devant son titre, et le même or sur le globe. */
  function suivre(z) {
    if (!z || z === vise) return; vise = z; document.querySelectorAll('li.vise').forEach(e => e.classList.remove('vise')); z.classList.add('vise');
    const t = z.querySelector('.titre,h2') || z, e = $('.entete');
    // Le trait ne part que de la première colonne : de la seconde, il barrerait le texte.
    if (A.viser(z.dataset.v)) O.relier(e && t.getBoundingClientRect().left - e.getBoundingClientRect().right < 110 ? t : null); else { O.repos(-1.5, 12.3); O.relier(null); }
  }
  // Il faut la liste entière pour l'affirmer : tant qu'elle charge, la page ne dit rien.
  A.silence = () => (A.partiel || !A.veille ? '' : GW.silence(A.veille.items, Date.parse(A.veille.genere)));
  function direSilence() { const z = $('#silence'), t = z && A.silence(); if (t) { z.innerHTML = `<p class="mention">${esc(t)}</p>`; typo(z); } }

  /* ---------- POUR LA PAGE « PRIORITÉS ET CONFLITS » (analyses.js) ---------- */
  Object.assign(A, { ouvrirFait: (...x) => ouvrirFait(...x), suivre, large, aller: h => { clic = true; location.hash = h; }, finSuivi: () => { O.relier(null); vise = null; } });
  /* Les scénarios sont rédigés avec les dossiers, sous quatre formes : « Probable - … », « Déclencheur : … Probabilité élevée… »,
     « … Probabilité : moyenne à trois mois », « … (probabilité moyenne) → … ». On en tire la probabilité et l'échéance, dites avec les mots de l'analyse : le degré de certitude ne change jamais. */
  const DEGRE = '(?:très |assez |plutôt |extrêmement )?(?:faible|nulle|moyenne|modérée|élevée|forte|importante|incertaine)';
  A.scenarios = d => ((d && d.scenarios) || []).map(t => {
    let s = String(t).trim(), k = 1, net2 = 0, quand = '', mots = ''; const m = /^(Quasi[- ]certaine?|(?:Très|Assez|Plutôt|Hautement) probable|Probable|Plausible|Possible|Improbable|(?:Très |Assez )?(?:Moins|Peu) probable[^-–—:]*)\s*[-–—:]\s*/i.exec(s), dit = new RegExp(`\\(?\\s*probabilité\\s*:?\\s*(${DEGRE})(?:\\s+à\\s+(${DEGRE}))?\\s*(?:à|sur)?\\s*([^().→]*)\\)?\\.?`, 'i').exec(s), bas = x => x.toLowerCase(), fort = x => /élevée|forte|importante/i.test(x || ''), bon = x => /faible|nulle/i.test(x || '');
    if (m) { mots = maj(m[1].trim()); k = /moins|peu|improb/i.test(m[1]) ? 2 : /certain|prob/i.test(m[1]) ? 0 : 1; net2 = /certain|très|hautement/i.test(m[1]) ? (k === 2 ? 1 : -1) : 0; s = s.slice(m[0].length); const f = /\s*\(([^()]*\b(?:mois|ans?|semaines?)\b[^()]*)\)\.?$/.exec(s); if (f) { quand = f[1]; s = s.slice(0, f.index); } }
    else if (dit) { mots = 'Probabilité ' + bas(dit[1]) + (dit[2] ? ' à ' + bas(dit[2]) : ''); k = bon(dit[1]) ? 2 : fort(dit[1]) || fort(dit[2]) ? 0 : 1; net2 = /très|extrêmement/i.test(dit[1]) ? (k === 2 ? 1 : -1) : 0; quand = dit[3].trim(); s = (s.slice(0, dit.index) + s.slice(dit.index + dit[0].length)).replace(/\s+/g, ' ').trim(); }
    quand = quand.replace(/^horizon\s*:?\s*(?:de\s+|d[’']\s*)?/i, '');
    const [q, ...r] = s.replace(/^Déclencheur\s*:\s*/i, '').split('→'), net = x => maj(x.replace(/^\s*conséquence\s*:\s*/i, '').trim().replace(/[\s.;]+$/, ''));
    return { k, rang: k + net2 / 4, mots, quand: (!quand || /^(?:dans|d[’']ici|avant|après|jusqu|en |au |à |sur )/i.test(quand) ? quand : (/terme/i.test(quand) ? 'à ' : /\b(?:mois|ans?|semaines?|jours?)\b/i.test(quand) ? 'à l’horizon de ' : 'horizon : ') + quand.replace(/^([\p{L}\d]+)\s*[-–]\s*(?=[\p{L}\d])/u, '$1 à ')).replace(/\bde (?=une? )/, 'd’'), si: net(q), alors: net(r.join('→')) };
  }).sort((x, y) => x.rang - y.rang);
  const recentes = A.recentes = id => A.partiel ? vide(enAttente()) : A.veille ? liste(A.duConflit(id).slice(0, 6), { niveau: 1 }, 'Aucune dépêche sur sept jours.') : vide('Les dépêches n’ont pas pu être chargées.');

  /* ---------- PAGE : CARTE (fond Natural Earth intégré au site, projection Equal Earth) ---------- */
  let monde = null, attente = null; const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  const chargerMonde = () => attente || (attente = fetch('monde.json').then(r => r.ok ? r.json() : null).then(m => monde = m, () => null).then(m => { if (!m) attente = null; return m; }));
  const projeter = (lo, la) => { const r = Math.PI / 180, l = ((lo - monde.L0 + 540) % 360 - 180) * r, t = Math.asin(Math.sqrt(3) / 2 * Math.sin(la * r)), q = t * t, a = [1.340264, -0.081106, 0.000893, 0.003796]; return [2 * Math.sqrt(3) * l * Math.cos(t) / (3 * (9 * a[3] * q ** 4 + 7 * a[2] * q ** 3 + 3 * a[1] * q + a[0])) * monde.K, -t * (a[3] * q ** 4 + a[2] * q ** 3 + a[1] * q + a[0]) * monde.K]; };
  /* Le cadre de la carte, puis les zones du classement : une carte large montre aussi les voisins, mais la liste s'en tient à la région. */
  const CADRES = { monde: ['Monde', -1560, -800, 3140, 1480], afrique: ['Afrique', -435, -480, 1120, 960, [1, 2, 3, 4, 5, 6, 7]], sahel: ['Afrique de l’Ouest', -345, -345, 510, 330, [1, 2]], orient: ['Moyen-Orient', 90, -560, 660, 440, [8]] };
  A.pages.carte = { titre: 'Carte et chiffres', async rendre(v, arg, q) {
    const mode = q.get('vue') === 'pays' ? 'pays' : 'conflits', cadre = Object.hasOwn(CADRES, q.get('cadre') || '') ? q.get('cadre') : 'monde', C = CADRES[cadre].slice(), bt = (n, nom, val, l) => `<div class="choix" role="group" aria-label="${nom}">${l.map(([k, t]) => `<button type="button" data-${n}="${k}" aria-pressed="${k === val}">${t}</button>`).join('')}</div>`;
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
    /* Sans trait, un nom doit être nettement plus près de son cercle que des autres ; sinon il est écarté et relié. */
    let ronds = []; const net = (p, x, y, w, h) => ronds.every(q => q[0] === p || Math.hypot(Math.max(x - q[0].x, 0, q[0].x - x - w), Math.max(y - q[0].y, 0, q[0].y - y - h)) > q[1] + 11 * u);
    const nom = (p, r) => { const w = p.nom.length * 7.1 * u * e16, h = 16 * u * e16, ecrire = (x, y, a) => `<text x="${a === 'start' ? x : a === 'end' ? x + w : x + w / 2}" y="${y + h * .78}" text-anchor="${a}" style="font-size:${13 * u * e16}px;stroke-width:${3 * u}px">${esc(p.nom)}</text>`; for (const [x, y, a] of r ? [[p.x + r + 5 * u, p.y - h / 2, 'start'], [p.x - r - 5 * u - w, p.y - h / 2, 'end'], [p.x - w / 2, p.y + r + 2 * u, 'middle'], [p.x - w / 2, p.y - r - h - 2 * u, 'middle']] : [[p.x - w / 2, p.y - h / 2, 'middle'], [p.x - w / 2, p.y - h * 1.5, 'middle'], [p.x - w / 2, p.y + h * .5, 'middle'], [p.x - w / 2, p.y + h * 1.4, 'middle']]) if ((!r || net(p, x, y, w, h)) && libre(x, y, w, h)) return ecrire(x, y, a);
      if (r) for (const d of [18, 34, 52, 74]) for (const g of [0, 180, 35, 145, -35, -145, 65, 115, -65, -115]) { const k = Math.cos(g * Math.PI / 180), s = Math.sin(g * Math.PI / 180), bx = p.x + k * (r + d * u), by = p.y + s * (r + d * u), dr = k >= 0; if (libre(dr ? bx + 3 * u : bx - w - 3 * u, by - h / 2, w, h)) return `<line x1="${p.x + k * r}" y1="${p.y + s * r}" x2="${bx}" y2="${by}" stroke-width="${1.2 * u}"/>` + ecrire(dr ? bx + 3 * u : bx - w - 3 * u, by - h / 2, dr ? 'start' : 'end'); }
      return ''; };
    const vus = monde ? l.filter(dedans) : l, Z = C[5], zone = c => (GW.PAYS[c] || {}).zone, rangs = Z ? l.filter(p => mode === 'pays' ? Z.includes(zone(p.id)) : (TERRE[p.id] || []).some(c => Z.includes(zone(c)))) : l;
    if (mode === 'conflits') { const e = Math.min(1, Math.max(.55, el.clientWidth / 900)), R = p => (5 + 21 * e * Math.sqrt(p.n / max)) * u; ronds = vus.map(p => [p, R(p)]); vus.forEach(p => pris.push([p.x - R(p), p.y - R(p), 2 * R(p), 2 * R(p)])); s += vus.map(p => `<circle class="p" data-id="${p.id}" cx="${p.x}" cy="${p.y}" r="${R(p)}" tabindex="0" role="button" data-b="${esc(p.nom + '\n' + pluriel(p.n, 'article', 'articles'))}" aria-label="${esc(p.nom)}, ${pluriel(p.n, 'article', 'articles')}" stroke-width="${2 * u}"/>`).join('') + (() => { const P = window.GWNoms(vus.map(p => ({ id: p.id, x: (p.x - X) / u, y: (p.y - Y) / u, r: R(p) / u, w: p.nom.length * 7.1 * e16 })), { W: W / u, H: H / u, g: 5, h: 16 * e16 }), x = v => X + v * u, y = v => Y + v * u; return vus.map(p => { const n = P[p.id]; if (!n) return ''; const [a, b, w, h] = n.b, t = n.trait; return (t ? `<line x1="${x(t[0])}" y1="${y(t[1])}" x2="${x(t[2])}" y2="${y(t[3])}" stroke-width="${1.2 * u}"/>` : '') + `<text x="${x(n.a === 'start' ? a : n.a === 'end' ? a + w : a + w / 2)}" y="${y(b + h * .78)}" text-anchor="${n.a}" style="font-size:${13 * u * e16}px;stroke-width:${3 * u}px">${esc(p.nom)}</text>`; }).join(''); })(); }
    else s += vus.slice(0, cadre === 'monde' ? 16 : 40).map(p => nom(p, 0)).join('');
    el.innerHTML = monde ? `<svg viewBox="${X} ${Y} ${W} ${H}" role="group" aria-label="Carte, ${C[0]}" style="--trait-carte:${.7 * u}px">${s}</svg>` : vide('Le fond de carte n’a pas pu être chargé. Le classement reste lisible.');
    /* Le classement dit aussi si l'attention monte ou retombe : part de chaque sujet, comparée à la semaine d'avant. */
    const evo = {}, M7 = A.mesurer(7), note = v.querySelector('#carte>.discret'); if (A.prudence(M7)) note.textContent += ' ' + A.prudence(M7); M7[mode].forEach(x => { evo[x.id] = x.evol; });
    const detail = (id, geste) => {
      const p = l.find(x => x.id === id); z.dataset.id = id || ''; $('#c-notice').hidden = !!p; el.querySelectorAll('.p').forEach(e => { const c = e.dataset.id === id; e.classList.toggle('choisi', c); if (c && e.matches('path')) e.parentNode.insertBefore(e, e.parentNode.querySelector('text')); else if (c) e.parentNode.insertBefore(e, e.parentNode.querySelector('line,text')); });   // au-dessus de ses voisins, pour que son contour d'or soit entier
      if (!p) z.innerHTML = rangs.length ? `<h2>Les plus cités${Z ? `, ${C[0]}` : ''}</h2><table><tbody>${rangs.slice(0, 10).map(x => `<tr><td><button type="button" class="btn nu" data-d="${x.id}">${esc(x.nom)}</button></td><td class="n">${nb(x.n)}</td><td class="evol">${evo[x.id] === undefined || evo[x.id] === null ? (x.n >= 30 ? '<span title="Trop peu d’articles comptés la semaine précédente pour comparer">nouveau</span>' : '<span title="Trop peu d’articles pour comparer">trop peu</span>') : A.evolution(evo[x.id])}</td></tr>`).join('')}</tbody></table>` : vide('Aucun article compté dans cette région.');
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
        <form class="filtres"><input type="search" data-f="q" placeholder="Chercher une source" aria-label="Chercher une source"><select data-f="etat" aria-label="Lesquelles"><option value="">Toutes les sources</option><option value="of">Sites officiels</option><option value="et">Autres langues que le français et l’anglais</option><option value="ok">Celles qui répondent</option><option value="ko">Celles qui ne répondent pas</option></select><button type="button" class="btn" id="s-tout"></button></form><div id="familles"></div>`);
    if (main) return;
    const tete = '<thead><tr><th>Source</th><th>Cote</th><th class="n">Articles en 7 jours</th><th>Dernier article</th><th>État</th></tr></thead>', rangee = ({ s, n, x, muette, vieux, neuve }) => `<tr><td><a href="${esc(new URL(s.url).origin)}" target="_blank" rel="noopener noreferrer">${esc(s.nom)}</a>${s.officiel ? ' <span class="petit discret">site officiel</span>' : s.etat ? ' <span class="petit discret">média public ou d’État</span>' : ''}${s.etranger && !s.nom.includes(', en ') ? ` <span class="petit discret">en ${LANGUE[s.langue].replace(/^(?:du |de l’)/, '')}</span>` : ''}</td><td><span class="cote">${s.cote}</span></td><td class="n">${neuve ? '' : nb(n)}</td><td>${x.d ? jourCourt(x.d) + (x.d.slice(0, 4) !== String(new Date().getFullYear()) ? ' ' + x.d.slice(0, 4) : '') : ''}</td><td>${muette ? `<span class="niv niv1">Ne répond pas</span> <span class="petit">${esc(panne(x.e))}${x.ok ? `, dernière réponse le ${jourCourt(x.ok)}` : ''}</span>` : neuve ? A.stats ? 'Pas encore lue' : '' : vieux ? 'Répond, mais ne publie plus' : 'Répond'}</td></tr>`;
    /* Une famille par origine, repliée avec son nombre ; une recherche les ouvre d'elle-même. */
    const dess = () => {
      const q = GW.norm(f.q).trim(), l = L.filter(l => (!q || GW.norm(l.s.nom + ' ' + (LANGUE[l.s.langue] || 'français').replace(/^(?:du |de l’)/, '')).includes(q)) && (!f.etat || (f.etat === 'et' ? l.s.etranger : f.etat === 'of' ? l.s.officiel : f.etat === 'ko' ? l.muette : !l.muette && !l.neuve))).sort((a, b) => b.n - a.n), ouvrir = voir.tout || !!(q || f.etat);
      $('#familles').innerHTML = Object.entries(GW.BLOCS).map(([k, t]) => { const m = l.filter(x => x.s.bloc === k), ko = m.filter(x => x.muette).length; return m.length ? `<details class="famille"${ouvrir ? ' open' : ''}><summary><span class="nom">${esc(t)}</span><span class="combien">${pluriel(m.length, 'source', 'sources')}${ko ? `, dont ${ko > 1 ? nb(ko) + ' qui ne répondent pas' : 'une qui ne répond pas'}` : ''}</span></summary><div class="defile"><table>${tete}<tbody>${m.map(rangee).join('')}</tbody></table></div></details>` : ''; }).join('') || vide('Aucune source ne correspond.');
      $('#s-tout').textContent = voir.tout ? 'Tout replier' : 'Tout déplier'; $('#s-tout').hidden = !!(q || f.etat); typo($('#familles'));
    };
    v.querySelector('form').onsubmit = e => e.preventDefault();
    $('#s-tout').onclick = () => { voir.tout = !voir.tout; dess(); };
    v.querySelectorAll('[data-f]').forEach(e => e.oninput = () => { f[e.dataset.f] = e.value; dess(); }); dess();
  } };

  /* ---------- NAVIGATION ---------- */
  let courante = null;
  function lireAdresse() { const [ch, q] = location.hash.replace(/^#\/?/, '').split('?'); let [p, ...r] = ch.split('/'); let arg = ''; try { arg = decodeURIComponent(r.join('/')); } catch (e) { /* adresse mal recopiée */ } if (p === 'hypotheses') { p = 'dossiers'; arg = ''; } if (p === 'methode' && arg === 'fiabilite') { p = 'sources'; arg = ''; }   // anciennes adresses : les scénarios sont dans chaque conflit, la cote dans les sources
    return { p: Object.hasOwn(A.pages, p) ? p : '', arg, q: new URLSearchParams(q || '') }; }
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
    if (p === 'dossiers' && GW.CONFLIT[arg]) A.viser(arg); else if (!vise && !garder && O.pret() && !document.querySelector('.recit')) O.repos(-1.5, 12.3); poserGlobe();   // sans sujet précis, le globe revient sur le Burkina Faso
  }
  /* L'onglet porte le nom de ce qui est ouvert. */
  function nommer(v, P) { const ac = v.querySelector('.choisir [aria-current]'), ch = v.querySelector('.chercher'); document.title = (ch && ch.value.trim() ? `Recherche : ${ch.value.trim()}` : ac ? (ac.querySelector('span') || ac).firstChild.textContent.trim() : P.titre) + ' | GéoWatch'; }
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

  /* ---------- NOTIFICATIONS ----------
     Retirées à la refonte du 22/12/2026, remises le 02/01/2027 à la demande de Rachad. Le navigateur prévient d'un fait critique où qu'il survienne, et d'un fait élevé
     qui touche le Burkina Faso, le Mali ou le Niger, une seule fois par fait. C'est l'onglet ouvert qui surveille les relevés : aucun serveur n'intervient. */
  const SONNERIE = 'gw_alertes', possible = 'Notification' in window && window.isSecureContext && !/Android/i.test(navigator.userAgent);   // sur Android, une page ne peut pas notifier d'elle-même
  /* Si le navigateur refuse d'écrire, ce que l'onglet sait déjà l'emporte : sans cela, la même alerte reviendrait à chaque relevé. Les alertes ne s'activent alors que sur un clic, car un arrêt serait oublié. */
  let souvenir = { t: 0 };
  const garde = possible && memo.ecrire(SONNERIE, memo.lire(SONNERIE, null) || souvenir);
  const reglage = () => { const m = memo.lire(SONNERIE, null); return m && typeof m === 'object' && m.t >= souvenir.t ? m : souvenir; }, retenir = m => { souvenir = { ...m, t: Date.now() }; memo.ecrire(SONNERIE, souvenir); };
  const actives = () => possible && Notification.permission === 'granted' && (reglage().oui ?? garde), auSahel = g => membres(g).some(x => x.p.some(p => GW.AES.includes(p))), sonne = g => g.l === 3 || g.l === 2 && auSahel(g);
  let dessin = '';
  function embleme() {
    if (dessin) return dessin; const c = document.createElement('canvas'), x = c.getContext('2d'), trait = (d, t) => { x.strokeStyle = t; x.stroke(new Path2D(d)); }; c.width = c.height = 192; x.scale(192 / 38, 192 / 38); x.translate(3, 3); x.lineWidth = 3.4;
    x.fillStyle = '#061c25'; x.fillRect(-3, -3, 38, 38); trait('M25.200 7.600A12.400 12.400 0 1 0 28.400 16', '#f5f1e8'); trait('M28.400 16H16', '#efd070'); x.fillStyle = '#efd070'; x.fill(new Path2D('M12 16a4 4 0 1 0 8 0a4 4 0 1 0-8 0')); return dessin = c.toDataURL('image/png');
  }
  /* Une notification encore affichée perd son clic si la page se recharge : `verifier` les compte donc avant de recharger. */
  const affichees = new Map(); let montre = 0; const aGarder = () => !garde || [...affichees.values()].some(t => Date.now() - t < JOUR) || Date.now() - montre < 60000;
  function notifier(t, corps, o, faire) { try { const n = new Notification(t, { body: corps, icon: embleme(), lang: 'fr', ...o }), fin = () => affichees.delete(n); if (faire) affichees.set(n, Date.now()); n.onclose = fin; n.onclick = () => { fin(); n.close(); window.focus(); if (faire) faire(); }; } catch (e) { console.error(e); } }
  /* La première fois, les faits déjà en ligne sont tenus pour connus. Ensuite, un fait est nouveau si aucune de ses dépêches n'a déjà été vue, et s'il a fait parler de lui depuis moins d'un jour.
     Un fait connu par une seule dépêche sans date attend : il sera signalé quand une dépêche datée le rapportera. */
  function relever() {
    const m = reglage(), mnt = Date.now(), vus = Object.create(null), neufs = []; if (!actives() || !A.veille) return;
    Object.entries(m.vus || {}).forEach(([k, t]) => { if (mnt - t < 10 * JOUR) vus[k] = t; });
    A.groupes.filter(sonne).forEach(g => { const l = membres(g), connu = l.some(x => vus[x.id]); if (!connu && m.vus && l.every(x => x.i)) return; if (!connu && l.some(x => !x.i && mnt - x.ms < JOUR)) neufs.push(g); l.forEach(x => { vus[x.id] = vus[x.id] || mnt; }); });
    retenir({ oui: true, vus }); if (!m.vus) return notifier('Les alertes de GéoWatch sont activées', 'Un message comme celui-ci s’affichera quand un fait grave sera relevé.', { tag: 'gw-essai' });
    /* Pendant une crise, dix faits graves viennent du même pays : il ne reçoit qu'un message, qui porte le plus grave et dit combien d'autres suivent. */
    const lieux = new Map(); neufs.sort((a, b) => b.l - a.l || auSahel(b) - auSahel(a) || b.ms - a.ms).forEach(g => { const k = nomLieu(g.tete); if (!lieux.has(k)) lieux.set(k, []); lieux.get(k).push(g); }); const lots = [...lieux], n = lots.length > 4 ? 3 : 4, autres = lots.slice(n).reduce((s, [, l]) => s + l.length, 0);
    lots.slice(0, n).forEach(([k, l]) => { const g = l[0], x = g.tete; notifier(`Alerte ${GW.NIVEAUX[g.l].toLowerCase()}\u00a0: ${k}`, `${titre(x)}\n${nomSource(x)}, ${x.i ? 'date non fournie' : quand(x.ms)}${g.n > 1 ? `. ${nb(g.n)} sources en parlent.` : ''}${l.length > 1 ? `\n${k}\u00a0: ${pluriel(l.length - 1, 'autre fait grave', 'autres faits graves')} dans GéoWatch.` : ''}`, { tag: 'gw-' + x.id, requireInteraction: g.l === 3 }, () => ouvrirArticle(x)); });
    if (autres) notifier(`${nb(autres)} autres alertes`, `${lots.slice(n).map(([k]) => k).slice(0, 5).join(', ')}${lots.length > n + 5 ? '…' : '.'} Clique ici pour les lire dans GéoWatch.`, { tag: 'gw-suite' }, () => ouvrirFait());
  }
  /* Deux onglets ouverts ne préviennent pas deux fois : le verrou les fait passer l'un après l'autre. Un second verrou, gardé tant que l'onglet vit, dissuade le navigateur de le mettre en pause. */
  let eveil = null;
  function signaler() {
    bouton(); if (!actives()) return; const k = navigator.locks; let passe = false; if (!k) return relever();
    k.request(SONNERIE, () => { passe = true; relever(); }).catch(e => { if (passe) console.error(e); else relever(); });
    eveil = eveil || k.request('gw_eveil', { mode: 'shared' }, () => new Promise(() => {})).catch(() => {});
  }
  /* Un clic sur une notification ouvre l'article d'origine dans un nouvel onglet, celui du média qu'elle nomme (demande de Rachad, 02/01/2027).
     Si le navigateur bloque cet onglet, ou si l'adresse manque, le fait s'ouvre dans GéoWatch. `noopener` rendrait toujours « rien » : on coupe donc le lien entre les deux pages à la main. */
  function ouvrirArticle(x) { const w = /^https?:\/\//i.test(x.u || '') && window.open(x.u, '_blank'); if (w) w.opener = null; else ouvrirFait(x.id); }
  /* Montre un fait dans la page « Alertes », avec ses sources : depuis l'accueil, ou depuis la notification qui résume plusieurs pays. */
  function ouvrirFait(id, deplier) {
    montre = Date.now();
    /* La page du pays montre tous ses faits dépliés. Elle peut arriver après une transition, puis se refaire quand la liste entière est là : on cherche donc le fait jusqu'à le voir. */
    const trouver = () => id && A.groupes.find(g => membres(g).some(x => x.id === id)), k = trouver() ? paysDe(trouver()) : '', h = '#/alertes' + (k ? '?pays=' + k : ''), avant = $('#fil'); let essais = 0;
    const montrer = () => {
      const g = trouver(), voir = () => $('#fil') !== avant && g && [...document.querySelectorAll('#fil li[data-v]>.titre')].find(t => t.getAttribute('href') === g.tete.u); let t = voir(); if (!g) return;
      for (let n = 0; !t && n < 9 && $('#fil') !== avant && $('#avant'); n++) { $('#avant').click(); t = voir(); } if (t) { const b = deplier && t.parentNode.querySelector('.plus'); if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); suivre(t.parentNode); t.scrollIntoView({ block: 'center' }); } else if (essais++ < 40) setTimeout(montrer, 50);
    };
    if (location.hash === h) afficher(); else { clic = true; location.hash = h; } montrer(); if (A.partiel) A.entiere.then(() => setTimeout(montrer, 80));
  }
  let arret = 0, depuis = 0;   // l'arrêt demande deux clics, et un double-clic n'en vaut qu'un
  function bouton() {
    const b = $('#b-alertes'); if (!b) return; const e = actives() ? arret ? 'arret' : 'oui' : possible && Notification.permission === 'denied' ? 'bloque' : 'non', t = { oui: 'Alertes activées', arret: 'Les arrêter ?', bloque: 'Alertes bloquées', non: 'Recevoir les alertes' }[e];
    b.hidden = !possible; b.dataset.etat = e; b.setAttribute('aria-label', t);
    b.title = t + (e === 'bloque' ? '. Clique pour savoir comment les autoriser.' : '\u00a0: une notification pour les alertes critiques du monde entier, et pour les alertes élevées qui touchent le Burkina Faso, le Mali ou le Niger. Un même pays ne donne qu’un message par relevé, et un clic sur ce message ouvre l’article.'); b.lastElementChild.textContent = t;
  }
  async function basculer() {
    const bloque = 'Ton navigateur bloque les notifications de GéoWatch. Pour les autoriser, clique sur l’icône placée à gauche de l’adresse du site.';
    if (actives()) {
      if (!arret) { depuis = Date.now(); arret = setTimeout(() => { arret = 0; bouton(); }, 6000); bouton(); return annoncer('Tu reçois les alertes. Pour les arrêter, clique encore une fois sur ce bouton.', 6000); }
      if (Date.now() - depuis < 800) return; clearTimeout(arret); arret = 0; retenir({ oui: false }); bouton(); return annoncer('Tu ne recevras plus de notifications. Les alertes restent à lire dans la page Actualité.', 6000);
    }
    if (Notification.permission === 'denied') return annoncer(bloque, 9000);
    retenir({ oui: true }); const p = await Notification.requestPermission(); signaler();
    annoncer(p === 'granted' ? 'Les alertes sont activées. Garde cet onglet ouvert, même derrière tes autres fenêtres.' : p === 'denied' ? bloque : 'Les alertes ne sont pas activées. Clique de nouveau sur le bouton, puis choisis « Autoriser ».', 9000);
  }
  function surveiller() {
    const b = $('#b-alertes'); bouton(); if (!possible || !b) return; b.onclick = basculer; addEventListener('storage', e => { if (e.key === SONNERIE) bouton(); });
    if (navigator.permissions) navigator.permissions.query({ name: 'notifications' }).then(p => { p.onchange = signaler; }).catch(() => {});
    signaler();
  }

  /* ---------- DÉMARRAGE ET MISE À JOUR ---------- */
  function visite() {
    const g = A.veille ? Date.parse(A.veille.genere) : 0, m = memo.lire('gw_visite', null), t = Date.now(); if (!g) return;
    if (!m) memo.ecrire('gw_visite', { avant: 0, vu: g, t }); else if (t - m.t > HEURE) { A.avant = m.vu; memo.ecrire('gw_visite', { avant: m.vu, vu: g, t }); } else A.avant = m.avant;
  }
  /* Trois fichiers, trois dates : il suffit que l'une change pour qu'il y ait du neuf. */
  const etat = () => [A.veille && A.veille.genere, A.stats && A.stats.genere, A.dossiers && A.dossiers.generatedAt].join();
  async function verifier() {
    // Une liste restée incomplète se redemande plus vite qu'une veille qui n'a peut-être pas changé.
    if (A.encours || Date.now() - A.controle < (A.echec ? .3 : A.panne ? 4 : actives() ? 10 : 30) * 60000) return; A.controle = Date.now(); const ancien = etat(), partiel = A.partiel, dormi = Date.now() - A.reussi > 3 * HEURE;
    A.encours = true; fraicheur(); try { await charger(); } catch (e) { return; } finally { A.encours = false; fraicheur(); } if (!A.partiel) A.panne = false;
    /* Un onglet laissé ouvert pendant la nuit : la page se rouvre d'elle-même, avec les nouvelles et la dernière version du site. Une feuille corrigée n'est jamais perdue. */
    const rouvrir = dormi && !A.echec && etat() !== ancien && !(A.corrections && A.corrections()); if (rouvrir && !aGarder()) return location.reload(); if (etat() === ancien && partiel === A.partiel) return; const neuve = rouvrir && Date.now() - montre > 60000; signaler(); if (O.pret()) chargerGlobe();
    /* On ne remet jamais une page à zéro pendant qu'elle est lue ou corrigée : on le propose. */
    if (!neuve && (A.touche || scrollY > 60 || lireAdresse().p === 'livrables')) proposer({ texte: 'De nouvelles dépêches sont arrivées. Les afficher', faire() {
      if (lireAdresse().p === 'livrables' && A.brouillon && A.brouillon()) return annoncer('Ta feuille garde tes corrections. Pour la refaire avec les nouvelles dépêches, choisis « Revenir au texte d’origine ».', 7000);
      afficher(true); scrollTo(0, 0);
    } });
    else { afficher(true); if (neuve) scrollTo(0, 0); annoncer('Veille mise à jour.'); }
  }
  function theme(t) { document.documentElement.dataset.theme = t; O.theme(); }
  Object.assign(A, { lieu, nomLieu, essentiel, convenable, repere, projeter, chargerMonde });
  A.demarrer = async function () {
    theme(document.documentElement.dataset.theme);
    let ecran = null;   // sur papier, toujours le fond clair
    let teinte = null; addEventListener('beforeprint', () => { const d = document.documentElement.dataset; ecran = d.theme; teinte = d.fond; d.fond = 'papier'; d.theme = 'clair'; });
    addEventListener('afterprint', () => { const d = document.documentElement.dataset; if (ecran) { d.fond = teinte; d.theme = ecran; } ecran = null; });
    const fond = chargerMonde(); await ouvrir(); visite(); fraicheur(); afficher(true); surveiller();
    if (A.partiel) A.entiere.then(() => { fraicheur(); const { p, arg } = lireAdresse(), z = $('#d-depeches'); if (p === 'depeches' && A.redessiner) A.redessiner(); else if (p === 'livrables') A.remplacer(location.hash); else if (p === 'alertes' && A.redessiner) A.redessiner(); else if (z && p === 'dossiers') { z.innerHTML = recentes(arg); typo(z); } });
    /* Le globe s'ajoute dès que son fond est prêt ; sans lui, le site reste entier. */
    fond.then(m => { if (!m) return; const t = $('#globe'); O.installer(t, m); chargerGlobe(); O.surPointe = (b, x, y) => b ? bulle(b, x, y) : masquerBulle(); poserGlobe(true); O.poser({}, false); const { p, arg } = lireAdresse(), d = vise; vise = null; if (d && d.isConnected) suivre(d); else if (p === 'dossiers' && GW.CONFLIT[arg]) A.viser(arg); else O.repos(-1.5, 12.3); if (A.recit) A.recit(); }).catch(e => console.error(e));
    let tv; const survol = e => { const z = e.target.closest && e.target.closest('li[data-v]'); if (!z || innerWidth < 761 || z === vise) return; clearTimeout(tv); tv = setTimeout(() => { if (z.isConnected) suivre(z); }, 130); }; document.addEventListener('pointerover', survol); document.addEventListener('focusin', survol);
    // « 3 sources » : le seul bouton qui déplie, et il est le même partout.
    document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.plus'); if (!b) return; const l = b.closest('li').querySelector('.reprises'), o = l.hidden; l.hidden = !o; b.setAttribute('aria-expanded', o); });
    addEventListener('scroll', () => { if (vise) O.redessiner(); }, { passive: true });   // le trait doré suit le titre qu'il relie
    // Sur téléphone, la barre d'adresse qui se replie ne doit pas effacer le détail choisi sur la carte.
    let tr, lw = innerWidth, grandEcran = large(); addEventListener('resize', () => { O.taille(); poserGlobe(true); situer(); clearTimeout(tr); tr = setTimeout(() => { if (innerWidth === lw && !large()) return; lw = innerWidth; const change = grandEcran !== large(); grandEcran = large(); if (document.body.dataset.page === 'carte' || $('.recit,.atlas') || change && $('#fil,.analyse,.priorites')) afficher(true); else ajuster(); }, 200); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { ajuster(); situer(); poserGlobe(true); });
    $('#vue').addEventListener('pointerdown', () => { A.touche = true; }); $('#vue').addEventListener('keydown', () => { A.touche = true; });
    /* Un clic ouvre une page en haut ; « Retour » la rend là où on l'avait laissée. Recliquer sur ce qui est ouvert remet la page à zéro. */
    history.scrollRestoration = 'manual';
    document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="#/"]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return; if (a.getAttribute('href') === (location.hash || '#/')) { e.preventDefault(); afficher(); } else clic = true; });
    addEventListener('hashchange', e => { hauteurs[new URL(e.oldURL).hash] = { y: scrollY, n: etendue }; etendue = 20; reprise = !clic && !rendre && hauteurs[location.hash] || null; clic = false; (A.passer || (f => f()))(() => { afficher(); if (reprise) scrollTo(0, reprise.y); reprise = null; }); });
    /* Après une veille du PC, la connexion revient souvent quelques secondes après l'écran : on regarde donc chaque minute, et dès que le réseau est là. */
    const relancer = () => { if (!document.hidden) { fraicheur(); verifier(); } }; setInterval(() => { fraicheur(); verifier(); }, 60000);
    document.addEventListener('visibilitychange', relancer); addEventListener('focus', relancer); addEventListener('pageshow', relancer); addEventListener('online', () => { if (A.echec) A.controle = 0; relancer(); });
  };
})();
