/* GéoWatch, les écrans qui s'ouvrent sur un globe ou une carte : l'accueil, une nouvelle à la fois, et le choix d'un conflit. Ils remplacent, sur un grand écran, les pages de app.js
   et de analyses.js, qui servent encore sur un téléphone ou quand la veille manque. Ce fichier règle aussi le passage d'une page à l'autre et la couleur du fond. */
(function () {
  'use strict';
  const A = window.GWApp, G = window.GW, O = window.GWGlobe, { esc, maj, vide, typo } = A, $ = s => document.querySelector(s);
  const FLECHE = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`, GAUCHE = FLECHE('M15 5l-7 7 7 7'), DROITE = FLECHE('M9 5l7 7-7 7');
  const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- D'une page à l'autre ---------- */
  A.passer = f => { if (!document.startViewTransition || calme() || document.hidden) return f(); const t = document.startViewTransition(f); [t.ready, t.finished, t.updateCallbackDone].forEach(p => p.catch(() => {})); };

  /* ---------- L'ACCUEIL ---------- */
  const accueil = A.pages[''], avant = { rendre: accueil.rendre, fin: accueil.fin };
  let faits = [], rang = 0, pause = 0;
  const estLa = () => !!$('.recit');
  function montrer(k, sens) {
    rang = (k + faits.length) % faits.length; const g = faits[rang], x = g.tete, t = A.titre(x), z = $('.recit'), c = G.CONFLIT[x.c[0]], s = A.S[x.s] || {}, rs = x.r && s.langue === 'fr' ? A.convenable(G.sansTitre(x.r, x.t)).replace(/\s+\S*…$/, '…') : '';
    /* Si le titre vient d'un média étranger ou anglais et qu'un média français raconte le même fait, c'est lui que le bouton ouvre. */
    const fr = s.langue === 'fr' ? null : g.autres.filter(y => (A.S[y.s] || {}).langue === 'fr').sort((a, b) => (A.S[a.s].cote < A.S[b.s].cote ? -1 : A.S[a.s].cote > A.S[b.s].cote ? 1 : b.ms - a.ms))[0], nom = esc(s.nom || x.s);
    z.style.setProperty('--sens', sens || 1);
    z.innerHTML = `<div class="dit"><p class="ou"><b>${esc(A.nomLieu(x))}</b><time datetime="${x.d}">${A.quand(x.ms)}</time></p><h1 data-t="${t.length < 72 ? 1 : t.length < 115 ? 2 : 3}">${esc(t)}</h1>${rs ? `<p class="chapo">${esc(rs)}</p>` : ''}<p class="preuve">${g.l > 1 ? A.niv(g.l) : ''}${g.n < 2 ? '<span>Une seule source</span>' : g.l ? `<a href="#/alertes" class="sources" title="Lire les titres des autres sources">${g.n} sources en parlent</a>` : `<span>${g.n} sources en parlent</span>`}${fr ? `<span>Titre : ${nom}${x.f ? ', ' + A.traduit(x) : ''}</span>` : A.traduit(x)}</p><p class="agir"><a class="btn fort" href="${A.lien((fr || x).u)}" target="_blank" rel="noopener noreferrer">${fr ? `Lire en français : ${esc(A.S[fr.s].nom)}` : `Lire l’article : ${nom}`}</a>${c ? `<a class="btn" href="#/dossiers/${c.id}">Comprendre : ${esc(c.court)}</a>` : ''}</p></div>`;
    const src = z.querySelector('.sources'); if (src) src.onclick = e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); e.stopPropagation(); A.ouvrirFait(x.id, true); };
    document.querySelectorAll('.sommaire button').forEach((b, n) => n === rang ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'));
    $('.defiler span').textContent = `${rang + 1} sur ${faits.length}`; typo(z); couper(z.querySelector('.chapo'));
    if (A.viser(A.lieu(x))) O.relier(z.querySelector('.ou')); else { O.repos(-1.5, 12.3); O.relier(null); }
  }
  A.recit = () => { if (estLa()) montrer(rang, 1); };   // le globe arrive un peu après le texte
  /* Un texte trop long s'arrête sur un mot entier. */
  function couper(e) { if (!e || e.scrollHeight <= e.clientHeight + 2) return; const m = e.textContent.replace(/…$/, '').split(/\s+/); while (m.length > 3 && e.scrollHeight > e.clientHeight + 2) { m.pop(); e.textContent = m.join(' ').replace(/[\s,;:.«(]+$/, '') + '…'; } }
  const avancer = d => montrer(rang + d, d);
  accueil.rendre = (v, arg, q) => {
    if (!A.large() || !A.veille) return avant.rendre(v, arg, q);
    /* Une seule liste pour le monde entier, la plus récente en haut : l'heure, le pays, puis le fait. */
    const H = innerHeight, vu = faits[rang] && faits[rang].tete.id; const vieux = Date.now() - Date.parse(A.veille.genere) > 12 * 36e5; faits = A.essentiel((H < 620 ? 6 : H < 730 ? 7 : H < 860 ? 8 : 10) - vieux); if (!faits.length) return avant.rendre(v, arg, q);
    const bt = (g, k) => `<button type="button" data-k="${k}"><b><time datetime="${g.tete.d}">${A.quand(g.tete.ms)}</time>${esc(A.nomLieu(g.tete))}</b><span>${esc(A.titre(g.tete))}</span></button>`;
    v.innerHTML = `<nav class="entete sommaire" aria-label="Les nouvelles du jour"><h2>Le monde en 24 heures <span class="releve"></span></h2>${faits.map(bt).join('')}<p class="acces"><a class="btn" href="#/alertes">Voir les ${A.nb(A.compter().n)} alertes du jour</a></p></nav><article class="recit" aria-live="polite"></article><div class="defiler"><button type="button" aria-label="Nouvelle plus récente" title="Plus récente (flèche gauche)">${GAUCHE}</button><span></span><button type="button" aria-label="Nouvelle plus ancienne" title="Plus ancienne (flèche droite)">${DROITE}</button></div>`;
    v.querySelectorAll('.sommaire button').forEach(b => b.onclick = () => montrer(+b.dataset.k, +b.dataset.k < rang ? -1 : 1));
    const [p, s] = v.querySelectorAll('.defiler button'); p.onclick = () => avancer(-1); s.onclick = () => avancer(1);
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => v.querySelectorAll('.sommaire span').forEach(couper));
    /* Un seul repère par lieu : celui de la nouvelle la plus grave. */
    const chef = {}; faits.forEach((g, n) => { const r = A.repere(A.lieu(g.tete)), k = r && r.lo + '/' + r.la; if (k && (!(k in chef) || g.l > faits[chef[k]].l)) chef[k] = n; }); const gardes = new Set(Object.values(chef));
    O.marquer(faits.map((g, n) => { const r = gardes.has(n) && A.repere(A.lieu(g.tete)); return r && { id: n, lo: r.lo, la: r.la, coul: 'a' + Math.max(1, g.l), b: `${A.nomLieu(g.tete)}\n${A.titre(g.tete)}` }; }).filter(Boolean)); O.surMarque = n => montrer(n, n < rang ? -1 : 1);
    montrer(Math.max(0, faits.findIndex(g => g.tete.id === vu)), 1);
  };
  document.addEventListener('keydown', e => { if (!estLa() || e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input,select,textarea')) return; const d = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key]; if (d) { e.preventDefault(); avancer(d); } });
  addEventListener('wheel', e => { if (!estLa() || e.ctrlKey || Math.abs(e.deltaY) < 12 || document.documentElement.scrollHeight > innerHeight + 4) return; const t = Date.now(); if (t - pause < 750) return; pause = t; avancer(e.deltaY > 0 ? 1 : -1); }, { passive: true });

  /* ---------- LES CONFLITS ---------- */
  const doss = A.pages.dossiers, rendre = doss.rendre; let tenu = null;
  doss.rendre = (v, id, q) => {
    doss.titre = 'Conflits'; if (!A.large()) return rendre(v, id, q);
    const c = G.CONFLIT[id]; if (!c && id !== 'priorites') return atlas(v, q).catch(e => { console.error(e); if (v.querySelector('.atlas')) return rendre(v, '', q); });   // un fichier abîmé ne doit pas fermer l'accès aux conflits
    doss.titre = c ? c.court : 'Priorités de la semaine'; rendre(v, c ? id : '', q);
    const e = v.querySelector('.entete'), f = v.querySelector('.analyse .filtres'); e.classList.add('parties'); { const m = [...v.querySelectorAll('.analyse>.mention')].pop(), j = m && (m.textContent.match(/rédigée le (.+?)\.?\s*$/) || [])[1], s = j && v.querySelector('.analyse[data-voir="situation"]'); if (s && s.textContent.split(j).length > 2) m.remove(); }
    e.innerHTML = `<a class="retour" href="#/dossiers">${GAUCHE}Tous les conflits</a><h1>${esc(doss.titre)}</h1>`; if (f) e.append(f);
    const k = v.querySelector('.carte-essence'); if (k && tenu !== id) k.classList.add('leve'); tenu = c ? id : null;
  };
  async function atlas(v, q) {
    tenu = null;
    v.innerHTML = `<div class="entete choix-carte"><h1>Conflits</h1><div class="apercu"></div><nav class="choisir acces" aria-label="Autres lectures"><a href="#/dossiers/priorites">Priorités de la semaine</a><a href="#/statistiques">Chiffres et évolution</a></nav></div><section class="atlas">${vide('Chargement de la carte…')}</section>`;
    const el = v.querySelector('.atlas'), dit = v.querySelector('.apercu'), monde = await A.chargerMonde(); if (!el.isConnected) return; if (!monde) return rendre(v, '', q);   // sans fond de carte, la liste des conflits suffit
    const W = el.clientWidth, H = el.clientHeight, col = v.querySelector('.entete').offsetWidth + parseFloat(getComputedStyle(v).paddingLeft), evo = {}; if (A.stats) A.mesurer(7).conflits.forEach(x => { evo[x.id] = x; });
    const P = G.CONFLITS.map(c => { const [x, y] = A.projeter(c.lng, c.lat); return { c, x, y }; }), xs = P.map(p => p.x), ys = P.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    /* Le cadre tient tous les conflits à droite de la colonne de choix. */
    const mg = { g: col + 54, d: 92, h: 76, b: 62 }, k = Math.min((W - mg.g - mg.d) / (x1 - x0), (H - mg.h - mg.b) / (y1 - y0)), dx = mg.g + (W - mg.g - mg.d - k * (x1 - x0)) / 2 - k * x0, dy = mg.h + (H - mg.h - mg.b - k * (y1 - y0)) / 2 - k * y0;
    P.forEach(p => { p.X = p.x * k + dx; p.Y = p.y * k + dy; });
    const de = {}; G.CONFLITS.forEach(c => c.terre.forEach((t, n) => { if (!de[t] || n < de[t][1]) de[t] = [c.id, n]; }));
    /* Les territoires suivis, en petit : pour savoir sur quel pays un nom se pose, et quels conflits se touchent. */
    const Q = 3, petit = document.createElement('canvas'), gp = petit.getContext('2d', { willReadFrequently: true }), ordre = G.CONFLITS.map(c => c.id); petit.width = Math.ceil(W / Q); petit.height = Math.ceil(H / Q); gp.setTransform(k / Q, 0, 0, k / Q, dx / Q, dy / Q);
    Object.entries(monde.pays).forEach(([t, d]) => { if (de[t]) { gp.fillStyle = `rgb(${(ordre.indexOf(de[t][0]) + 1) * 12},0,0)`; gp.fill(new Path2D(d)); } });
    const img = gp.getImageData(0, 0, petit.width, petit.height).data, lu = (x, y) => { if (x < 0 || y < 0 || x >= petit.width || y >= petit.height) return 0; const n = (y * petit.width + x) * 4; return img[n + 3] > 200 && img[n] % 12 === 0 ? img[n] / 12 : 0; };
    const voisins = {}; for (let y = 0; y < petit.height; y++) for (let x = 0; x < petit.width; x++) { const a = lu(x, y); if (a) for (const [i, j] of [[3, 0], [0, 3], [2, 2], [-2, 2]]) { const b = lu(x + i, y + j); if (b && b !== a) { (voisins[a] = voisins[a] || new Set()).add(b); (voisins[b] = voisins[b] || new Set()).add(a); } } }
    const teinte = {}; Object.keys(voisins).sort((a, b) => voisins[b].size - voisins[a].size).forEach(a => { const p = new Set([...voisins[a]].map(b => teinte[b])); teinte[a] = [0, 1, 2].find(t => !p.has(t)) || 0; });
    const e16 = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16, h = 20 * e16, regle = gp; regle.setTransform(1, 0, 0, 1, 0, 0); regle.font = `600 ${13 * e16}px Montserrat,"Segoe UI",sans-serif`;
    const pose = window.GWNoms(P.map(p => ({ id: p.c.id, x: p.X, y: p.Y, r: 7, w: regle.measureText(p.c.court).width + 5 })), { W, H, g: col + 8, h, sur: (x, y) => { const a = lu(Math.round(x / Q), Math.round(y / Q)); return a ? ordre[a - 1] : 0; } });
    const nom = p => { const n = pose[p.c.id]; if (!n) return ''; const [x, y, w] = n.b, t = n.trait; return (t ? `<line class="dessous" x1="${t[0]}" y1="${t[1]}" x2="${t[2]}" y2="${t[3]}"/><line x1="${t[0]}" y1="${t[1]}" x2="${t[2]}" y2="${t[3]}"/>` : '') + `<rect class="prise" x="${x - 4}" y="${y - 3}" width="${w + 8}" height="${h + 6}"/><text x="${n.a === 'start' ? x + 2 : n.a === 'end' ? x + w - 2 : x + w / 2}" y="${y + h * .72}" text-anchor="${n.a}" style="font-size:${13 * e16}px">${esc(p.c.court)}</text>`; };
    const noms = P.slice().sort((a, b) => b.X - a.X).map(p => `<g class="lieu" data-id="${p.c.id}" tabindex="0" role="link" aria-label="${esc(p.c.court)}, ouvrir l’analyse">${nom(p)}<circle cx="${p.X}" cy="${p.Y}" r="5"/></g>`).join('');
    const voile = `<defs><linearGradient id="voile"><stop offset="0" style="stop-color:var(--fond)" stop-opacity=".86"/><stop offset=".72" style="stop-color:var(--fond)" stop-opacity=".8"/><stop offset="1" style="stop-color:var(--fond)" stop-opacity="0"/></linearGradient></defs><rect width="${col + 40}" height="${H}" fill="url(#voile)" pointer-events="none"/>`;
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Carte des conflits suivis"><g transform="translate(${dx} ${dy}) scale(${k})">${Object.entries(monde.pays).map(([t, d]) => `<path d="${d}" class="fond${de[t] ? ' suivi' : ''}"${de[t] ? ` data-id="${de[t][0]}" data-teinte="${teinte[ordre.indexOf(de[t][0]) + 1] || 0}"` : ''} data-t="${t}" vector-effect="non-scaling-stroke"/>`).join('')}</g>${voile}${noms}</svg>`;
    const svg = el.querySelector('svg'); let vu;
    const apercu = id => { if (id === vu) return; vu = id; const c = G.CONFLIT[id], d = c && A.dossiers && (A.dossiers.byConflict || {})[id], n = c && evo[id];
      svg.querySelectorAll('.vu').forEach(e => e.classList.remove('vu')); if (c) { const g = svg.querySelector(`.lieu[data-id="${id}"]`); g.classList.add('vu'); if (document.activeElement !== g) g.parentNode.append(g); c.terre.forEach(t => { const p = svg.querySelector(`[data-t="${t}"]`); if (p) p.classList.add('vu'); }); }
      dit.innerHTML = c ? `<h2>${esc(c.court)}</h2>${d && d.titre ? `<p class="titre-analyse">${esc(maj(d.titre))}</p>` : ''}${n && n.n ? `<p class="compte">${A.nb(n.n)} articles en sept jours${n.evol === undefined || n.evol === null ? '' : ', ' + A.evolution(n.evol)}</p>` : ''}` : `<p>${G.CONFLITS.length} conflits suivis. Passe sur un nom pour lire l’idée principale, clique pour ouvrir l’analyse.</p>`; typo(dit); };
    const ouvrir = id => { const p = P.find(q => q.c.id === id); svg.style.transformOrigin = `${p.X}px ${p.Y}px`; if (!calme()) svg.classList.add('plonge'); setTimeout(() => { if (svg.isConnected && /^#\/dossiers(?:\?|$)/.test(location.hash)) A.aller('#/dossiers/' + id); }, calme() ? 0 : 430); };
    const de2 = e => { const z = e.target.closest && e.target.closest('[data-id]'); return z && z.dataset.id; };
    svg.onpointerover = e => { const id = de2(e); if (id) apercu(id); }; svg.addEventListener('focusin', e => { const id = de2(e); if (id) apercu(id); }); svg.onclick = e => { const id = de2(e); if (id) ouvrir(id); }; svg.onkeydown = e => { const id = de2(e); if (id && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); ouvrir(id); } };
    apercu(null);
  }

  /* ---------- LE GLOBE : grand à l'accueil, il plonge vers le territoire quand on ouvre une analyse ---------- */
  let venait = '';
  A.scene = net => {
    const W = document.documentElement.clientWidth, H = innerHeight, page = estLa() ? 'accueil' : $('.carte-essence') ? 'essence' : $('.atlas') ? 'atlas' : document.body.dataset.page === 'dossiers' && !$('.priorites') ? 'partie' : ''; const avant2 = venait; venait = page; if (!page) { if (avant2 === 'accueil') O.poser({ a: 0, k: 0 }, true); return false; }   // le grand globe s'efface d'un coup : en fondu, il passerait sous le texte
    if (page === 'accueil') { const r = Math.min(H * .47, W * .236); O.poser({ x: W - r * .8, y: 64 + (H - 64) * .48, r, a: 1, k: 1 }, net); }
    else if (page === 'essence' && avant2 === 'accueil') { const b = $('.carte-essence').getBoundingClientRect(); O.poser({ x: b.left + b.width / 2, y: b.top + b.height / 2, r: H * 1.15, a: 0, k: 0 }); }
    else if (!(page === 'essence' && avant2 === 'essence' && !net)) O.poser({ a: 0, k: 0 }, net);
    return true;
  };

  /* Trois fonds : sable à l'ouverture, brume, nuit. Le choix est gardé pour la visite suivante. */
  const choixFond = [...document.querySelectorAll('.fonds button')], direFond = () => choixFond.forEach(b => b.setAttribute('aria-pressed', b.dataset.fond === document.documentElement.dataset.fond));
  choixFond.forEach(b => b.onclick = () => { const d = document.documentElement.dataset, f = b.dataset.fond; if (d.fond === f) return; try { localStorage.setItem('gw_couleur', f); } catch (e) {} d.fond = f; d.theme = f === 'nuit' ? 'sombre' : 'clair'; direFond(); O.theme(); }); direFond();
})();
