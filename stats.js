/* ==========================================================================
   GéoWatch — STATISTIQUES
   Tout est calculé à partir de data/generated/stats-history.json, qui compte chaque
   article une seule fois, le jour de sa publication. Graphiques dessinés ici, sans bibliothèque.
   ========================================================================== */
(function () {
  'use strict';
  const G = window.GW, A = window.GWApp, JOUR = G.JOUR, { esc, nb, i, pluriel, jourCourt, maj } = A;
  const pc = x => (x * 100).toLocaleString('fr-FR', { maximumFractionDigits: x < .1 ? 1 : 0, minimumFractionDigits: x && x < .1 ? 1 : 0 }) + ' %';
  const lit = j => jourCourt(j + 'T12:00Z');
  let etat = { n: 7, portee: 't', trois: ['c_aes', 'c_iran_il', 'c_ukr'] };

  /* ---------- CALCULS ---------- */
  A.mesurer = function (n) {
    const J = A.stats.jours, tous = Object.keys(J).sort(), veille = G.jourDe(Date.parse(A.stats.genere) - JOUR);   // la journée en cours est incomplète : on s'arrête à la veille
    const js = G.periode(J, veille, n).filter(j => J[j]), av = G.periode(J, G.jourDe(Date.parse(veille + 'T00:00Z') - n * JOUR), n).filter(j => J[j]);
    const S = f => G.somme(J, js, f), T = S(d => d.t), P = av.length >= n * .85 ? G.somme(J, av, d => d.t) : 0;
    // L'évolution compare des parts, et non des volumes : une journée de collecte incomplète ne la fausse donc pas.
    const ligne = (id, nom, f, extra) => { const v = S(f), p = P ? G.somme(J, av, f) : 0; return Object.assign({ id, nom, v, part: T ? v / T : 0, avant: P ? p / P : null, evol: P && p >= 12 && T ? (v / T) / (p / P) - 1 : null }, extra); };
    const tri = l => l.sort((a, b) => b.v - a.v);
    return {
      n, js, av, J, T, P, ligne, debut: tous[0],
      // Un conflit entré en cours de route n'est comparé qu'à des semaines où il était déjà compté : sinon, son entrée passerait pour une hausse.
      conflits: tri(G.CONFLITS.map(c => { const x = ligne(c.id, c.court, d => d.c[c.id]), des = c.compte; if (des && !(av[0] >= des)) x.evol = x.avant = null; return x; })),
      themes: tri(G.THEMES.map(t => ligne(t.code, t.label, d => d.h[t.code]))),
      pays: tri(G.LISTE_PAYS.map(p => ligne(p.code, p.nom, d => d.p[p.code]))).filter(x => x.v),
      sources: tri(GW_SOURCES.map(s => ligne(s.id, s.nom, d => (d.s || {})[s.id], { cote: s.cote }))).filter(x => x.v),
      bf: ligne('bf', 'Burkina Faso', d => d.bf), aes: ligne('aes', 'AES', d => d.aes),
      blocs: Object.entries(G.BLOCS).map(([k, nom]) => ({ k, nom, tout: S(d => d.b[k]), aes: S(d => (d.ba || {})[k]) })),
      zt: G.ZONES.map(z => ({ z, l: G.THEMES.map(t => S(d => d.zt[z.id + t.code])) })),
      al: js.map(j => J[j].al || [0, 0, 0]), partiels: js.filter(j => J[j].m >= 3), rupture: (A.stats.ruptures || []).filter(r => js.includes(r.d) || av.includes(r.d))
    };
  };
  const evol = e => e === null ? '<span class="discret">non comparable</span>' : Math.abs(e) < .1 ? 'stable' : `${e > 0 ? '▲ +' : '▼ −'}${Math.round(Math.abs(e) * 100)} %`;
  A.evolution = evol;
  /* Quand les sources ou les règles changent, une hausse peut venir du réglage : on le dit à côté des évolutions. */
  A.prudence = M => { const d = M.P ? [...new Set(M.rupture.map(r => r.d))].map(j => new Date(j + 'T12:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' })) : []; return d.length ? `Le programme de collecte a changé le ${d.length > 1 ? d.slice(0, -1).join(', le ') + ' et le ' + d[d.length - 1] : d[0]} : ces évolutions se lisent donc avec prudence.` : ''; };

  /* ---------- LECTURE EN FRANÇAIS ---------- */
  /* Le brief donne le classement ; la page Évolution s'en passe, car la carte le montre déjà. */
  A.lecture = function (M, page) {
    const c = M.conflits, hausse = c.filter(x => x.evol !== null && x.v >= 15).sort((a, b) => b.evol - a.evol)[0], p = [], avant = `aux ${M.n} jours précédents`;
    if (!page) p.push(`Sur ${pluriel(M.js.length, 'jour', 'jours')}, le programme de collecte a relevé ${nb(M.T)} articles, soit ${nb(Math.round(M.T / M.js.length))} par jour en moyenne.`, `Parmi les conflits suivis, « ${c[0].nom} » arrive en tête avec ${nb(c[0].v)} articles, devant « ${c[1].nom} » (${nb(c[1].v)}) et « ${c[2].nom} » (${nb(c[2].v)}).`);
    if (hausse && hausse.evol >= .1) p.push(page ? `Le conflit « ${hausse.nom} » est celui dont la part progresse le plus : elle augmente de ${Math.round(hausse.evol * 100)} % par rapport ${avant}.` : hausse.id === c[0].id ? `C’est aussi celui dont la part progresse le plus par rapport ${avant}.` : `La plus forte progression revient toutefois au conflit « ${hausse.nom} », dont la part augmente de ${Math.round(hausse.evol * 100)} % par rapport ${avant}.`);
    const ex = M.blocs.filter(b => !['bf', 'sahel'].includes(b.k)).sort((a, b) => b.aes - a.aes), ta = M.blocs.reduce((s, b) => s + b.aes, 0), loc = M.blocs.filter(b => ['bf', 'sahel'].includes(b.k)).reduce((s, b) => s + b.aes, 0);
    if (ta >= 20) p.push(`${page ? p.length ? `Quant aux articles sur l’AES, ${pc(loc / ta)}` : `Sur les articles consacrés à l’AES, ${pc(loc / ta)}` : `L’AES occupe ${pc(M.aes.part)} de l’ensemble, et ${pc(loc / ta)} de ces articles`} viennent de sources sahéliennes ; hors de la région, la première origine est « ${ex[0].nom} ».`);
    if (hausse && hausse.evol >= .1 && A.prudence(M)) p.push(A.prudence(M));
    return p;
  };

  /* ---------- DESSIN ---------- */
  /* L'échelle s'arrête juste au-dessus du maximum : [haut de l'échelle, nombre d'intervalles]. */
  const PAS = [[1, 5], [1.5, 3], [2, 4], [2.5, 5], [3, 3], [4, 4], [5, 5], [6, 3], [8, 4], [10, 5]];
  const echelle = m => { const e = Math.pow(10, Math.floor(Math.log10(m || 1))), k = PAS.find(k => k[0] * e >= m * .9999) || [10, 5]; return [k[0] * e, k[1]]; }, joli = m => echelle(m)[0];
  function axe(max, h, x0, x1, y) { const [haut, n] = echelle(max), pas = haut / n; let s = ''; for (let k = 0; k <= n; k++) { const v = pas * k; if (v % 1) continue; s += `<line x1="${x0}" x2="${x1}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grille)" stroke-width="1"/><text x="${x0 - 7}" y="${y(v) + 4}" text-anchor="end">${nb(v)}</text>`; } return s; }
  const barre = (x, y, l, h, r) => h <= 0 ? '' : r && h > r ? `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + l - r}Q${x + l},${y} ${x + l},${y + r}V${y + h}Z` : `M${x},${y}H${x + l}V${y + h}H${x}Z`;
  /* Colonnes par jour. couches : [{f(k), coul}], de bas en haut. */
  function colonnes(el, js, couches, bulle, o = {}) {
    const W = Math.max(280, el.clientWidth), H = o.h || 210, court = js.length <= 10, x0 = court ? 2 : 44, x1 = W - 4, bas = H - 26, tot = js.map((j, k) => couches.reduce((s, c) => s + c.f(k), 0)), haut = court ? Math.max(1, ...tot) : joli(Math.max(1, ...tot)), y = v => bas - v / haut * (bas - (court ? 28 : 12)), pas = (x1 - x0) / js.length, l = court ? Math.min(74, pas * .66) : Math.min(24, Math.max(3, pas - 4));
    const saut = Math.ceil(js.length / Math.max(2, Math.floor((x1 - x0) / 62)));
    let s = court ? `<line x1="${x0}" x2="${x1}" y1="${bas + .5}" y2="${bas + .5}" stroke="var(--trait2)"/>` : axe(Math.max(1, ...tot), H, x0, x1, y);
    js.forEach((j, k) => {
      const x = x0 + pas * k + (pas - l) / 2, der = couches.length > 1 && couches[couches.length - 1].f(k), leve = der ? Math.max(0, 5 - (y(tot[k] - der) - y(tot[k]))) : 0; let cum = 0, m = court ? `<text class="val" x="${x + l / 2}" y="${y(tot[k]) - leve - 8}" text-anchor="middle">${nb(tot[k])}</text>` : ''; 
      couches.forEach((c, n) => { const v = c.f(k); if (!v) return; const yb = y(cum), yh = y(cum + v) - (n && n === couches.length - 1 ? leve : 0), jeu = n && yb - yh > 3 ? 2 : 0; m += `<path class="m" d="${barre(x, yh, l, yb - yh - jeu, couches.slice(n + 1).some(q => q.f(k)) ? 0 : Math.min(6, l / 3))}" fill="${c.coul}"${o.partiel && o.partiel(j) ? ' fill-opacity=".45"' : ''}/>`; cum += v; });
      s += `<g class="z" data-b="${esc(bulle(j, k))}"><rect x="${x0 + pas * k}" y="8" width="${pas}" height="${bas - 8}" fill="transparent"/>${m}</g>`;
      if ((js.length - 1 - k) % saut === 0) s += `<text x="${x0 + pas * k + pas / 2}" y="${H - 7}" text-anchor="middle">${lit(j)}</text>`;
    });
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.titre || '')}">${s}</svg>`;
  }
  /* Courbes comparées : une seule échelle, noms écrits au bout des lignes. */
  function courbes(el, js, series) {
    const W = Math.max(280, el.clientWidth), H = 240, x0 = 40, x1 = W - 18 - 7.2 * Math.max(...series.map(q => q.nom.length)), bas = H - 26, max = Math.max(1, ...series.flatMap(s => s.v)), haut = joli(max), y = v => bas - v / haut * (bas - 14), x = k => x0 + (js.length < 2 ? 0 : k * (x1 - x0) / (js.length - 1)), saut = Math.ceil(js.length / Math.max(2, Math.floor((x1 - x0) / 62)));
    let s = axe(max, H, x0, x1, y); const bouts = series.map((q, n) => ({ n, y: y(q.v[q.v.length - 1]) })).sort((a, b) => a.y - b.y); for (let k = 1; k < bouts.length; k++) if (bouts[k].y - bouts[k - 1].y < 16) bouts[k].y = bouts[k - 1].y + 16;
    series.forEach(q => { const f = q.v[q.v.length - 1]; s += `<polyline points="${q.v.map((v, k) => x(k).toFixed(1) + ',' + y(v).toFixed(1)).join(' ')}" fill="none" stroke="${q.coul}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${x(js.length - 1)}" cy="${y(f)}" r="4" fill="${q.coul}" stroke="var(--fond)" stroke-width="2"/>`; });
    bouts.forEach(b => { s += `<text class="l" x="${x1 + 10}" y="${b.y + 4}">${esc(series[b.n].nom)}</text>`; });
    js.forEach((j, k) => { const l = js.length < 2 ? x1 - x0 : (x1 - x0) / (js.length - 1); s += `<g class="z" data-b="${esc(maj(lit(j)) + '\n' + series.map(q => q.nom + ' : ' + nb(q.v[k])).join('\n'))}"><rect x="${x(k) - l / 2}" y="8" width="${l}" height="${bas - 8}" fill="transparent"/><line class="fil" x1="${x(k)}" x2="${x(k)}" y1="10" y2="${bas}" stroke="var(--trait2)" stroke-width="1"/></g>`; if ((js.length - 1 - k) % saut === 0) s += `<text x="${x(k)}" y="${H - 7}" text-anchor="middle">${lit(j)}</text>`; });
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Articles par jour pour ${esc(series.map(q => q.nom).join(', '))}">${s}</svg>`;
  }
  function barres(l, o = {}) {
    const max = Math.max(1, ...l.map(x => x.v));
    return `<div class="barres${o.evol ? ' quatre' : ''}">${l.map(x => `<div>${esc(x.nom)}${x.cote ? ` <span class="cote">${x.cote}</span>` : ''}</div><div class="piste" data-b="${esc(`${x.nom}\n${pluriel(x.v, 'article', 'articles')}, soit ${pc(x.part)} du total${x.avant === null ? '' : ', contre ' + pc(x.avant) + ' sur la période précédente'}`)}"><i style="width:${(x.v / max * 100).toFixed(1)}%"></i></div><div class="n">${nb(x.v)}</div>${o.evol ? `<div class="evol">${evol(x.evol)}</div>` : ''}`).join('')}</div>`;
  }

  /* ---------- PAGE ---------- */
  let suivi = null;
  A.pages.statistiques = { titre: 'Carte et chiffres', rendre(v, arg, q) {
    const vue = q.get('vue') === 'themes' ? 'themes' : '', ici = '#/statistiques' + (vue ? '?vue=themes' : ''), haut = t => A.entete('Carte et chiffres', '', A.choisir(A.VOLETS.chiffres, ici) + (t ? `<p>${t}</p>` : ''));
    if (!A.stats) { v.innerHTML = haut('') + A.vide('Les statistiques n’ont pas pu être chargées.'); return; }
    if (q.get('jours')) etat.n = [7, 14, 30].includes(+q.get('jours')) ? +q.get('jours') : 7;
    const M = A.mesurer(etat.n); if (M.js.length < 2) { v.innerHTML = haut('') + A.vide('Il faut au moins deux jours complets de relevés.'); return; }
    const choix = (nom, val, l) => `<div class="choix" role="group" aria-label="${nom}">${l.map(([k, t]) => `<button type="button" data-c="${nom}" data-v="${k}" aria-pressed="${String(val) === String(k)}">${t}</button>`).join('')}</div>`;
    const tuile = (b, t, p) => `<div class="mesure"><b class="num">${b}</b><span>${t}</span>${p ? `<small>${p}</small>` : ''}</div>`, part = x => pc(x.part) + ' du total' + (x.avant === null ? '' : ', contre ' + pc(x.avant) + ' avant');
    v.innerHTML = haut(`Du ${lit(M.js[0])} au ${lit(M.js[M.js.length - 1]).replace(/\.$/, '')}. Ces chiffres mesurent l’attention des médias suivis, et non la gravité des événements.`)
      + `<div class="filtres">${choix('Période', etat.n, [[7, '7 jours'], [14, '14 jours'], [30, '30 jours']])}${vue ? '' : `<button type="button" class="btn droite" id="s-csv">${i('telecharger')}Tous les chiffres pour Excel</button>`}</div>
      ${M.js.length < etat.n ? `<div class="avis">Les relevés commencent le ${lit(M.debut)} : la période demandée ne compte donc que ${M.js.length} jours complets, et la comparaison avec la période précédente n’est pas possible.</div>` : ''}<div class="pile">
      ${vue ? themes(M) : `<div class="mesures">${tuile(nb(M.T), 'articles relevés', nb(Math.round(M.T / M.js.length)) + ' par jour')}${tuile(nb(M.aes.v), 'sur l’AES', part(M.aes))}${tuile(nb(M.bf.v), 'sur le Burkina Faso', part(M.bf))}</div><p class="accroche">${esc(A.lecture(M, true).join(' '))}</p>${evolution(M, choix)}`}
      ${vue ? '' : `<details class="notice"><summary>Comment lire ces chiffres ?</summary><p class="petit">${`Chaque article compte une fois, à sa date de publication. Le sport et le divertissement sont écartés des totaux, mais restent comptés dans l’activité de chaque source. Le pays, le thème et le conflit d’un article sont déduits automatiquement de son titre et de son résumé, ce qui laisse passer quelques erreurs de classement. L’évolution compare la part de chaque sujet dans l’ensemble des articles à celle de la période précédente, de sorte qu’un jour de collecte incomplet ne la fausse pas. Les relevés commencent le ${lit(M.debut)}${/\.$/.test(lit(M.debut)) ? '' : '.'}${(A.stats.ruptures || []).length ? ` Certains changements de réglage obligent toutefois à comparer avec prudence les jours qui les précèdent et ceux qui les suivent : ${A.stats.ruptures.map(r => `${esc(r.t.toLowerCase())} (${lit(r.d)})`).join(', ')}.` : ''}`}</p></details>`}</div>`;
    v.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { if (b.dataset.c === 'Période') etat.n = +b.dataset.v; else etat.portee = b.dataset.v; A.remplacer(`#/statistiques?${vue ? 'vue=themes&' : ''}jours=${etat.n}`); });
    if (vue) return; A.$('#s-csv').onclick = () => csv(M);
    v.querySelectorAll('[data-t]').forEach(s => s.onchange = () => { etat.trois[+s.dataset.t] = s.value; tracer(M); });
    tracer(M); if (window.ResizeObserver) { let w = 0; suivi = new ResizeObserver(() => { const l = A.$('#g-vol') && A.$('#g-vol').clientWidth; if (l && l !== w) { w = l; tracer(M); } }); suivi.observe(A.$('#g-vol')); }
  }, fin() { if (suivi) { suivi.disconnect(); suivi = null; } } };

  function tracer(M) {
    const J = M.J, p = etat.portee, f = d => p === 't' ? d.t : p === 'aes' ? d.aes : d.bf, moy = M.js.reduce((s, j) => s + f(J[j]), 0) / M.js.length;
    colonnes(A.$('#g-vol'), M.js, [{ f: k => f(J[M.js[k]]), coul: 'var(--s1)' }], j => `${maj(A.jourLong(j + 'T12:00Z'))}\n${pluriel(f(J[j]), 'article', 'articles')} (moyenne ${nb(Math.round(moy))})${J[j].m >= 3 ? `\nCollecte incomplète : environ ${Math.round(J[j].m)} h manquent` : ''}`, { partiel: j => J[j].m >= 3, titre: 'Articles relevés par jour' });
    courbes(A.$('#g-cmp'), M.js, etat.trois.map((id, n) => ({ id, n })).filter((x, k, l) => x.id && l.findIndex(y => y.id === x.id) === k).map(x => ({ nom: G.CONFLIT[x.id].court, coul: `var(--s${x.n + 1})`, v: M.js.map(j => J[j].c[x.id] || 0) })));
    const N = ['à suivre', 'élevée', 'critique']; colonnes(A.$('#g-al'), M.js, [{ f: k => M.al[k][0], coul: 'var(--a1)' }, { f: k => M.al[k][1], coul: 'var(--a2)' }, { f: k => M.al[k][2], coul: 'var(--a3)' }], (j, k) => `${maj(A.jourLong(j + 'T12:00Z'))}\n${N.map((t, n) => maj(t) + ' : ' + M.al[k][n]).join('\n')}`, { h: 190, titre: 'Alertes par jour' });
  }
  function evolution(M, choix) {
    const sel = n => `<select class="champ" data-t="${n}" aria-label="Conflit ${n + 1}">${n ? '<option value="">Aucun</option>' : ''}${A.parRegion().map(([nom, l]) => `<optgroup label="${esc(nom)}">${l.map(c => `<option value="${c.id}"${etat.trois[n] === c.id ? ' selected' : ''}>${esc(c.court)}</option>`).join('')}</optgroup>`).join('')}</select>`;
    return `<section class="bloc"><header><h2>Articles par jour</h2><div class="droite">${choix('Portée', etat.portee, [['t', 'Tout'], ['aes', 'AES'], ['bf', 'Burkina Faso']])}</div></header><div class="graphe" id="g-vol"></div>${M.partiels.length ? `<p class="petit discret" style="margin-top:6px">Les colonnes estompées signalent les journées où la collecte n’a pas tourné assez souvent : le volume réel était plus élevé.</p>` : ''}</section>
      <div class="grille g2"><section class="bloc"><header><h2>Comparer trois conflits</h2></header><div class="filtres trois">${[0, 1, 2].map(n => `<label><i class="pave" style="background:var(--s${n + 1})"></i>${sel(n)}</label>`).join('')}</div><div class="graphe" id="g-cmp"></div></section>
      <section class="bloc"><header><h2>Alertes par jour</h2></header><div class="legende">${[['var(--a1)', 'À suivre'], ['var(--a2)', 'Élevée'], ['var(--a3)', 'Critique']].map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}</div><div class="graphe" id="g-al"></div><p class="petit discret">Un fait qui se prolonge compte chaque jour où une dépêche en parle.</p></section></div>`;
  }
  function themes(M) {
    const ta = M.blocs.reduce((s, b) => s + b.aes, 0) || 1, tt = M.blocs.reduce((s, b) => s + b.tout, 0) || 1, mb = Math.max(...M.blocs.map(b => Math.max(b.aes / ta, b.tout / tt)));
    return `<div class="grille g2"><section class="bloc"><header><h2>De quoi parle-t-on ?</h2><span class="petit">Articles, et évolution de la part</span></header>${barres(M.themes, { evol: 1 })}</section>
      <section class="bloc"><header><h2>Qui en parle ?</h2></header><p class="petit">Le nombre écrit est la part des articles sur l’AES.</p><div class="legende"><span><i style="background:var(--s1)"></i>Articles sur l’AES</span><span><i style="background:var(--neutre)"></i>Tous les articles</span></div><div class="barres">${M.blocs.slice().sort((a, b) => b.aes - a.aes).map(b => `<div>${esc(b.nom)}</div><div class="double" data-b="${esc(`${b.nom}\nSur l’AES : ${nb(b.aes)} articles, ${pc(b.aes / ta)}\nEn tout : ${nb(b.tout)} articles, ${pc(b.tout / tt)}`)}"><i style="width:${(b.aes / ta / mb * 100).toFixed(1)}%;background:var(--s1)"></i><i style="width:${(b.tout / tt / mb * 100).toFixed(1)}%;background:var(--neutre)"></i></div><div class="n">${pc(b.aes / ta)}</div>`).join('')}</div></section></div>
      <section class="bloc"><header><h2>Quel thème dans quelle zone ?</h2><span class="petit">Nombre d’articles</span></header>${chaleur(M)}</section>`;
  }
  /* Dix-huit zones donneraient un tableau illisible : on les réunit en six régions, et le détail reste dans le fichier Excel. */
  function chaleur(M) {
    const R = G.DESKS.map(d => ({ nom: d.nom, l: G.THEMES.map((t, k) => M.zt.filter(z => d.zones.includes(z.z.id)).reduce((s, z) => s + z.l[k], 0)) })), T = G.THEMES.map((t, k) => ({ t, l: R.map(r => r.l[k]) })).sort((a, b) => b.l.reduce((s, n) => s + n, 0) - a.l.reduce((s, n) => s + n, 0));
    const tout = R.flatMap(r => r.l).filter(Boolean).sort((a, b) => a - b), seuils = [.5, .8, .95].map(q => tout[Math.floor(q * (tout.length - 1))] || 1), rang = n => !n ? 0 : 1 + seuils.filter(s => n > s).length;
    return `<div class="defile"><table class="chaleur"><thead><tr><th></th>${R.map(r => `<th scope="col">${esc(r.nom)}</th>`).join('')}</tr></thead><tbody>${T.map(({ t, l }) => `<tr><th scope="row">${esc(t.label)}</th>${l.map((n, k) => { const r = rang(n); return `<td style="background:var(--q${r});color:var(--e${r})" data-b="${esc(`${R[k].nom}\n${t.label} : ${pluriel(n, 'article', 'articles')}`)}">${nb(n)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  }

  /* ---------- EXPORT ---------- */
  function csv(M) {
    const q = x => /[;"\n]/.test(String(x)) ? '"' + String(x).replace(/"/g, '""') + '"' : String(x), fr = x => String(x).replace('.', ','), L = [['Tableau', 'Élément', 'Articles', 'Part du total (%)', 'Évolution de la part (%)']];
    [['Conflits', M.conflits], ['Thèmes', M.themes], ['Pays', M.pays], ['Sources', M.sources]].forEach(([t, l]) => l.forEach(x => L.push([t, x.nom, x.v, fr((x.part * 100).toFixed(2)), x.evol === null ? '' : fr((x.evol * 100).toFixed(1))])));
    L.push([], ['Jour', 'Articles', 'AES', 'Burkina Faso', 'Alertes à suivre', 'Alertes élevées', 'Alertes critiques', 'Heures sans relevé']); M.js.forEach((j, k) => L.push([j, M.J[j].t, M.J[j].aes, M.J[j].bf, ...M.al[k], fr(M.J[j].m || 0)]));
    L.push([], ['Origine des médias', 'Tous les articles', 'Articles sur l’AES']); M.blocs.forEach(b => L.push([b.nom, b.tout, b.aes]));
    L.push([], ['Zone', ...G.THEMES.map(t => t.label)]); M.zt.forEach(z => L.push([z.z.label, ...z.l]));
    A.telecharger(`GeoWatch_statistiques_${M.js[0]}_${M.js[M.js.length - 1]}.csv`, L.map(l => l.map(q).join(';')).join('\r\n'), 'text/csv;charset=utf-8'); A.annoncer('Fichier téléchargé.');
  }
})();
