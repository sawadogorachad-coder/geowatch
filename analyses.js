/* ==========================================================================
   GéoWatch — ANALYSES
   La lecture des textes rédigés (dossiers.json), commune à l'écran et aux documents, puis la page
   « Priorités et conflits ». Une idée par écran : la carte et l'idée centrale d'abord, le reste au choix.
   Le texte est découpé pour se lire d'un coup d'œil, jamais réécrit.
   ========================================================================== */
(function () {
  'use strict';
  const G = window.GW, A = window.GWApp, D = window.GWDessin, { esc, i, dateFr, maj, vide, typo } = A;

  /* ---------- LA LECTURE DES TEXTES : on coupe, on ne change pas un mot ---------- */
  /* Première coupure hors des parenthèses et des guillemets. */
  const abrege = new RegExp(A.ABREGE + '$', 'u');
  const hors = (t, re) => { let p = 0; for (let k = 0; k < t.length; k++) { const c = t[k]; if (c === '(' || c === '«') p++; else if (c === ')' || c === '»') p--; else if (p <= 0) { const m = re.exec(t.slice(k)); if (m && !m.index && !(c === '.' && abrege.test(t.slice(0, k)))) return [k, m[0].length]; } } return null; };
  /* Le fait, puis la précision : la première proposition se lit en grand, le reste en retrait. Une parenthèse courte (« Human Rights Watch ») reste dans le fait : isolée, elle ne voudrait plus rien dire. */
  function scinder(t, min = 60) {
    t = String(t).trim(); let sujet = '', c = hors(t, /^ : /); if (c && c[0] <= 34) { sujet = t.slice(0, c[0]); t = t.slice(c[0] + 3); }
    let fait = t, suite = '', de = 0; while ((c = hors(t.slice(de), /^(?: ; |\. (?=[A-ZÉÈÀÂÎÔ«]))/))) { const k = de + c[0]; fait = t.slice(0, k) + (t[k] === '.' ? '.' : ''); suite = t.slice(k + c[1]); if (fait.length >= min) break; de = k + c[1]; fait = t; suite = ''; }
    const m = !suite && /^(.{40,}?) (\([^()]{60,}\)\.?)$/.exec(fait); if (m) { fait = m[1]; suite = m[2].replace(/^\(|\)\.?$/g, '') + '.'; } return { sujet, fait, suite: maj(suite) };
  }
  const FIN = new RegExp(`(?<=[.!?])(?<!${A.ABREGE}\\.)\\s+(?=[A-ZÉÈÀÂÎÔ«])`, 'u'), phrases = t => String(t).split(FIN).filter(Boolean), lettres = t => /\p{L}/u.test(t || '') ? t : '', couper = t => { const m = /^(.*?)\s+[—–-]\s+(.*)$/.exec(t) || /^([^:]{3,60}?)\s*:\s+(.*)$/.exec(t); return m ? [m[1], maj(m[2])] : ['', t]; };
  const lieuTitre = t => { const c = hors(t, /^\s?: /); return c && c[0] < 40 ? [t.slice(0, c[0]).replace(/ [-–—] /g, '-'), t.slice(c[0] + c[1])] : ['', t]; };
  /* Quand la situation est numérotée, ce qui précède le premier point est une introduction : elle se lit en petit. */
  const situation = d => {
    const s = String(d.situation || '').trim(), n = A.numerotes(s), t = n ? n.intro : s, j = /^(?:(?:Situation|Point)?\s*au )?(\d{1,2}(?:er)? \p{L}+ \d{4})\s*(?:[.:,—–-]\s*(?:\(([^()]+)\)\s*[.:—–-]?)?|\(([^()]+)\)\s*[.:—–-]?|$)\s*(.*)$/siu.exec(t), reste = j ? j[4] : t, avant = [j && (j[2] || j[3]), n && reste].filter(lettres).map(maj);
    return { date: j ? j[1] : dateFr(d.maj), intro: avant.join(' '), l: (n ? n.l : phrases(maj(reste))).map(x => scinder(x)) };
  };
  /* Les causes se séparent quand l'analyse les sépare elle-même, par des numéros ou des points-virgules. Un raisonnement suivi (« Cette double assise… ») reste entier : isolées, ses phrases passeraient pour autant de causes. */
  const causes = d => { const s = String(d.causes || '').trim(), n = A.numerotes(s); return { intro: maj(n ? lettres(n.intro) : ''), l: (n ? n.l : s.includes(' ; ') && phrases(s).length === 1 ? s.split(' ; ') : s ? [s] : []).map(maj) }; };
  /* Les points à surveiller de la synthèse, avec la phrase qui les annonce. */
  const vigilance = t => { const n = A.numerotes(t); return { intro: maj(n ? lettres(n.intro) : ''), l: (n ? n.l : String(t).split(/\s*;\s*/)).map(x => maj(x.trim().replace(/\.$/, ''))).filter(Boolean) }; };
  const effets = d => { const s = String(d.consequencesAES || ''), n = A.numerotes(s); return n ? [n.intro, ...n.l].filter(Boolean) : phrases(s); };
  A.lire = { hors, scinder, phrases, couper, lieuTitre, situation, causes, effets, vigilance };

  /* ---------- LES CARTES ET LES FIGURES DE L'ÉCRAN ---------- */
  const clair = () => document.documentElement.dataset.theme === 'clair', palette = () => D.ecran(clair()), deux = P => clair() ? [P.tranche, P.accent] : [P.dessus, P.strate];
  let figures = [], silhouettes = null, tour = 0;
  /* Chaque figure sait se dessiner dans sa boîte ; on les refait toutes quand la fenêtre, le fond ou la hauteur du texte changent. */
  const poser = (z, c, dire) => { const v = z.querySelector('canvas'); if (v) v.remove(); if (!c) return; c.style.width = c.width / c.k + 'px'; c.style.height = c.height / c.k + 'px'; if (dire) { c.setAttribute('role', 'img'); c.setAttribute('aria-label', dire); } else c.setAttribute('aria-hidden', 'true'); z.prepend(c); };
  const net = () => Math.min(2, Math.max(1.5, window.devicePixelRatio || 1)), avec = c => { if (c) c.k = net(); return c; };
  function dessiner() { for (const [z, f] of figures) if (z.isConnected && z.clientWidth && getComputedStyle(z).display !== 'none') try { f(z); } catch (x) { console.error(x); } }
  let taille = new WeakMap(); const guet = new ResizeObserver(l => { for (const x of l) { const t = Math.round(x.contentRect.width) + '/' + Math.round(x.contentRect.height), a = taille.get(x.target); taille.set(x.target, t); if (a && a !== t) refaire(); } });
  const refaire = () => { clearTimeout(tour); tour = setTimeout(dessiner, 160); }; let large = innerWidth; addEventListener('resize', () => { if (innerWidth === large && !A.large()) return; large = innerWidth; refaire(); });   // sur téléphone, la barre d'adresse qui se replie ne change rien aux cartes
   new MutationObserver(dessiner).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-fond'] });
  const milieu = (el, z) => { const a = el.getBoundingClientRect(), b = z.getBoundingClientRect(); return (a.top + a.bottom) / 2 - b.top; }, haut = (el, z) => el.getBoundingClientRect().top - z.getBoundingClientRect().top;
  const nomsCarte = (id, leve) => D.cartes[id] ? 'Carte : ' + D.cartes[id].pays.filter(q => leve ? leve.includes(q.c) : q.coeur).map(q => q.n).join(', ') : '';
  /* La plaque d'un ou de plusieurs conflits, seule sur le fond. */
  function plaque(z, l, grande, dit) {
    const codes = l.flatMap(k => D.cartes[k] ? D.cartes[k].pays.filter(q => q.coeur).map(q => q.c) : []), tout = l.length > 1 && l.find(k => codes.every(c => D.connait(k, c))), id = tout || l[0]; if (!D.cartes[id]) return;
    const h = z.clientHeight, w = Math.round(grande ? z.clientWidth : Math.min(z.clientWidth, dit ? (h - 26) * D.forme(id) + 116 : 210)), dim = w < 400;
    poser(z, avec(D.carte(id, { w, h, k: net(), P: palette(), leve: tout ? [...new Set(codes)] : null, isole: true, noms: !!(grande || dit), villes: [], ht: grande ? dim ? 14 : 18 : dit ? 12 : 9, pas: grande ? 5.4 : dit ? 4.8 : 4.2, marge: { h: 4, d: dit ? 110 : 14, b: 10, g: 2 }, corps: { coeur: dim ? 12 : 15, pays: 12 } })), nomsCarte(id, tout && codes));
  }
  /* De petites silhouettes, à droite des noms de la colonne : on retrouve un conflit sans lire. */
  async function silhouetter(v) {
    if (!silhouettes) silhouettes = await fetch('cartes/silhouettes.json').then(r => r.ok ? r.json() : null).catch(() => null); if (!silhouettes) return;
    for (const c of G.CONFLITS) if (c.foyer && !silhouettes[c.id]) silhouettes[c.id] = ((await D.charger(c.id)) || {}).sil || '';
    v.querySelectorAll('.choisir a').forEach(a => { const s = silhouettes[a.getAttribute('href').split('/').pop()]; if (s && !a.querySelector('svg')) a.insertAdjacentHTML('beforeend', `<svg class="sil" viewBox="0 0 34 22" aria-hidden="true"><path d="${esc(s)}"/></svg>`); });
  }

  /* ---------- LES PRIORITÉS DE LA SEMAINE ---------- */
  function priorites() {
    const s = A.synthese(), date = A.dossiers && A.dossiers.generatedAt, vieille = date ? Date.now() - Date.parse(date) > 5 * G.JOUR : false; if (!s) return { html: vide('La synthèse n’a pas pu être chargée. Vérifie la connexion, puis recharge la page.'), cartes: [] };
    const mention = `<p class="mention"${vieille ? ' data-etat="vieux"' : ''}>Synthèse rédigée le ${dateFr(date)}${vieille ? ', à relire avec prudence' : ''}.</p>`.repeat(dateFr(date) ? 1 : 0); if (s.brut) return { html: `<div>${mention}<p class="accroche">${esc(s.brut)}</p></div>`, cartes: [] };
    const l = A.priorites(), boutons = c => c.length ? `<p class="liens">${c.map(k => `<a class="btn" href="#/dossiers/${k}">${c.length === 1 ? 'Lire l’analyse' : esc(G.CONFLIT[k].court)}</a>`).join('')}</p>` : '';
    const dit = p => { const c = scinder(p.texte || '', 40); return `<div><div class="tete"><h2>${esc(p.titre)}</h2>${boutons(p.conflits)}</div>${p.texte ? `<p class="fait">${esc(c.sujet ? c.sujet + ' : ' + c.fait : c.fait)}</p>${c.suite ? `<p class="precis">${esc(c.suite)}</p>` : ''}` : ''}</div>`; };
    const guets = s.vigilance ? vigilance(s.vigilance) : { l: [] }, points = guets.l;
    const un = (p, k) => `<li${p.conflits.length ? ` data-v="${p.conflits.join()}"` : ''}><div class="plaque" data-l="${p.conflits.join()}"${k ? '' : ' data-grande="1"'}></div>${dit(p)}</li>`;
    return { cartes: ['c_aes', ...l.flatMap(p => p.conflits)], html: `<div class="analyse"><div class="semaine"><div><ol class="priorites">${un(l[0], 0)}</ol>${mention}${s.croise ? `<section class="croise"><h2>Effets sur l’AES</h2><p>${esc(maj(s.croise))}</p></section>` : ''}</div><ol class="priorites" start="2">${l.slice(1).map((p, k) => un(p, k + 1)).join('')}</ol></div>`
      + (points.length ? `<section class="guets rang"><h2>À surveiller</h2>${guets.intro ? `<p class="precis">${esc(guets.intro)}</p>` : ''}<div>${points.map(x => `<p>${esc(x)}</p>`).join('')}</div></section>` : '') + '</div>' };
  }

  /* ---------- UN CONFLIT, EN CINQ ÉCRANS ---------- */
  const VOIR = [['', 'L’essentiel', 'Essentiel'], ['situation', 'Situation', 'Situation'], ['acteurs', 'Causes et acteurs', 'Causes'], ['scenarios', 'Scénarios et effets', 'Scénarios'], ['depeches', 'Dates et dépêches', 'Dates']];   // le troisième mot sert au téléphone
  const fait = (x, premier) => `<div class="${premier ? 'premier' : 'ligne'}"><p class="fait">${x.sujet ? `<b>${esc(x.sujet)} :</b> ` : ''}${esc(x.fait)}</p>${x.suite ? `<p class="precis">${esc(x.suite)}</p>` : ''}</div>`;
  const redige = d => d && dateFr(d.maj) ? `Analyse rédigée le ${dateFr(d.maj)}.` : '';
  const ECRANS = {
    ''(c, d) {
      const [ou, reste] = lieuTitre(d.titre || c.nom); return `<div class="essence"><div class="dit"><h2 class="grand-titre">${ou ? `<b>${esc(ou)} :</b> ` : ''}${esc(maj(reste))}</h2><p class="enjeu">${esc(d.enjeu)}</p><p class="confiance">${D.degre(d.confiance) ? '<span data-fig="confiance"></span>' : ''}${d.confiance ? `Niveau de confiance : ${esc(d.confiance)}. ` : ''}${redige(d)}</p></div><div class="carte-essence" data-fig="carte"><p class="legende-carte"></p></div></div>`;
    },
    situation(c, d) { const S = situation(d), [un, ...r] = S.l, quand = S.date ? `Situation au ${esc(S.date)}. ` : ''; return `<div class="faits"><div>${S.intro ? `<p class="precis avant">${quand}${esc(S.intro)}</p>` : ''}${un ? fait(un, 1) : ''}${quand && !S.intro ? `<p class="precis">${quand}</p>` : ''}</div><div>${r.map(x => fait(x)).join('')}</div></div>`; },
    acteurs(c, d, F) {
      const K = causes(d); return `<section class="causes"><div><h2>Causes</h2>${K.intro ? `<p class="precis">${esc(K.intro)}</p>` : ''}${K.l.map(x => `<p class="cause">${esc(x)}</p>`).join('')}</div><div data-fig="faisceau"></div><div class="foyer"><div class="plaque" data-l="${c.id}" data-noms="1"></div>${F.cle ? `<h2>Clé de lecture</h2><p class="fait cle">${esc(F.cle)}</p>` : ''}</div></section>`
        + `<section class="acteurs"><h2>Acteurs</h2><div>${(d.acteurs || []).map(x => { const [n, r] = couper(x); return `<div class="ligne">${n ? `<h3>${esc(n)}</h3>` : ''}<p>${esc(r)}</p></div>`; }).join('')}</div></section>`;
    },
    scenarios(c, d) {
      const l = A.scenarios(d), E = effets(d), sv = d.surveiller || []; return `<div class="avenir"><section class="chemins"><h2 class="hors-vue">Scénarios</h2><div data-fig="chemins"></div>${l.map(x => `<div class="sc" data-k="${x.k}"><div><p class="proba">${esc(x.mots || 'Scénario')}</p>${x.quand ? `<p class="precis">${esc(x.quand)}</p>` : ''}</div><div><h3>${esc(x.si)}</h3>${x.alors ? `<p>${esc(x.alors)}</p>` : ''}</div></div>`).join('')}</section>${sv.length ? `<section class="guets"><h2>À surveiller</h2>${sv.map(x => `<p>${esc(maj(x))}</p>`).join('')}</section>` : ''}</div>`
        + `<section class="effets"><div><h2>Effets sur l’AES</h2><div class="plaque" data-l="c_aes"></div></div><div>${E.map((x, n) => `<p class="${n ? 'precis' : 'fait'}">${esc(x)}</p>`).join('')}</div></section>`;
    },
    depeches(c, d, F) {
      const dates = F.dates || []; return `<div class="suivi${dates.length ? '' : ' seul'}">${dates.length ? `<section class="dates"><h2>Dates repères</h2><div data-fig="regle">${dates.map(([j, t]) => `<p class="date"><b>${dateFr(j + 'T12:00Z')}</b>${esc(t)}</p>`).join('')}</div></section>` : ''}<section><h2>Dernières dépêches</h2><div id="d-depeches" data-id="${c.id}">${A.recentes(c.id)}</div><p class="suite"><a class="btn" href="#/depeches?sujet=${c.id}">Voir toutes les dépêches</a></p></section></div>`
        + (d && (d.sources || []).length ? `<section class="origines"><h2>Sources de l’analyse</h2><div>${(d.sources || []).map(x => { const [n, r] = couper(x); return `<p>${n ? `<b>${esc(n)}</b> ` : ''}${esc(r)}</p>`; }).join('')}</div></section>` : '');
    }
  };
  const LEGENDE = 'Tracés sans valeur de position.', HACHURES = ' Hachures : territoire disputé.';
  /* Les figures d'un écran, dans l'ordre où elles se dessinent. Sur la carte, aucun nom ne se pose sous la légende ni sous le bord du texte. */
  const FIGURES = {
    carte: (z, c, d) => { const w = z.clientWidth, h = z.clientHeight, petit = w < 520, tel = !A.large(), dit = z.querySelector('.legende-carte'), a = z.getBoundingClientRect(); dit.textContent = LEGENDE + HACHURES; const b = dit.getBoundingClientRect(), g = avec(D.carte(c.id, { w, h, k: net(), P: palette(), pris: [[b.left - a.left - 10, b.top - a.top - 8, b.right - a.left + 10, b.bottom - a.top + 6], ...(tel ? [] : [[0, 0, 34, h]])], villes: D.villes(c.id, [d.titre, d.enjeu, d.situation].join(' '), tel ? 2 : 3), ht: petit ? 14 : 22, zoom: 2.1, marge: petit ? { h: 20, d: 24, b: 24, g: tel ? 14 : 56 } : { h: 30, d: 54, b: 60, g: 40 }, fondu: tel ? [24, 0, 24, 0] : petit ? [34, 30, 40, 50] : [40, 46, 60, 70], corps: { coeur: petit ? 15 : 20, ville: petit ? 14 : 17, pays: 13 }, pas: 5.8 })); poser(z, g, nomsCarte(c.id)); dit.textContent = g ? LEGENDE + (g.dispute ? HACHURES : '') : ''; },
    confiance: (z, c, d) => poser(z, avec(D.confiance(d.confiance, palette(), net()))),
    faisceau: z => { const s = z.closest('.causes'), P = palette(), h = s.clientHeight; if (z.clientWidth < 40) return; poser(z, avec(D.faisceau(z.clientWidth, h, [...s.querySelectorAll('.cause')].map(q => milieu(q, s)), milieu(s.querySelector('.plaque'), s), { k: net(), cols: deux(P) }))); },
    chemins: z => { const s = z.closest('.chemins'), l = [...s.querySelectorAll('.sc')], P = palette(), [a, b] = deux(P); if (!l.length || z.clientWidth < 60) return; poser(z, avec(D.chemins(z.clientWidth, s.clientHeight + 10, l.map(q => ({ y: haut(q.querySelector('h3'), s) + 23, k: +q.dataset.k })), { k: net(), coude: z.clientWidth < 150 ? 14 : 26, droite: 21, cols: [a, b, b] }))); },
    regle: (z, c, d, F) => { const l = [...z.querySelectorAll('.date')], P = palette(); poser(z, avec(D.regle(106, z.clientHeight, (F.dates || []).map(x => x[0]), l.map(q => haut(q, z) + 11), P, net()))); }
  };
  function conflit(c, voir) {
    const d = ((A.dossiers || {}).byConflict || {})[c.id], F = (window.GW_FICHES || {})[c.id] || {}, dit = !d && voir !== 'depeches', absent = vide(A.dossiers ? 'Cette analyse n’a pas encore été rédigée.' : 'L’analyse n’a pas pu être chargée. Vérifie la connexion, puis recharge la page.');
    return { d, F, html: `<div class="analyse" data-voir="${voir}"><div class="filtres"><div class="choix" role="group" aria-label="Partie de l’analyse">${VOIR.map(([k, t, bref]) => `<button type="button" data-o="${k}" aria-pressed="${k === voir}" aria-label="${t}">${A.large() ? t : bref}</button>`).join('')}</div><a class="btn fort" href="#/livrables?type=note&conflit=${c.id}">${i('document')}<span class="long">Ouvrir la note</span></a></div>${c.foyer && !d && A.dossiers ? `<p class="mention neuf">Ce foyer est suivi depuis le ${A.jourLong(c.foyer + 'T12:00Z')}. Son analyse n’est pas encore rédigée, mais ses dépêches sont déjà réunies ici.</p>` : ''}${dit ? absent : ECRANS[voir](c, d, F)}${voir && d ? `<p class="mention">${redige(d)}</p>` : ''}</div>` };
  }

  A.pages.dossiers = { titre: 'Priorités et conflits', fin() { figures = []; A.finSuivi(); }, rendre(v, id, q) {
    const c = G.CONFLIT[id], ici = c ? '#/dossiers/' + id : '#/dossiers', L = [['#/dossiers', 'Priorités de la semaine'], ...A.parRegion().flatMap(([nom, l]) => [['', nom], ...l.map(k => ['#/dossiers/' + k.id, k.court])])]; let voir = q.get('voir') || ''; if (!VOIR.some(x => x[0] === voir)) voir = '';
    if (c && c.foyer && !voir && A.dossiers && !(A.dossiers.byConflict || {})[id]) voir = 'depeches';   // un foyer tout neuf s'ouvre sur ses dépêches tant que son analyse n'est pas écrite
    const r = c ? conflit(c, voir) : priorites();
    v.innerHTML = A.entete('Priorités et conflits', '', A.choisir(L, ici) + `<select class="champ choisir-tel" aria-label="Que lire ?">${(o => o(L[0]) + A.parRegion().map(([nom, l]) => `<optgroup label="${esc(nom)}">${l.map(k => o(['#/dossiers/' + k.id, k.court])).join('')}</optgroup>`).join(''))(([h, t]) => `<option value="${h}"${h === ici ? ' selected' : ''}>${esc(t)}</option>`)}</select>`) + r.html;
    v.querySelector('.choisir-tel').onchange = ev => A.aller(ev.target.value);
    v.querySelectorAll('[data-o]').forEach(b => b.onclick = () => { A.remplacer(`#/dossiers/${id}${b.dataset.o ? '?voir=' + b.dataset.o : ''}`); scrollTo(0, 0); });
    figures = [...v.querySelectorAll('.plaque')].map(z => [z, z => z.dataset.l && plaque(z, z.dataset.l.split(','), z.dataset.grande, z.dataset.noms)]).concat(c && (r.d || voir === 'depeches') ? [...v.querySelectorAll('[data-fig]')].map(z => [z, z => FIGURES[z.dataset.fig](z, c, r.d, r.F)]) : []);
    guet.disconnect(); taille = new WeakMap(); figures.forEach(([z]) => guet.observe(z.parentNode)); v.querySelectorAll('.sc,.cause,.date').forEach(z => guet.observe(z));   // un texte qui change de hauteur, quand sa police arrive, déplace les traits qui le visent
    const utiles = c ? [voir === '' && c.id, voir === 'acteurs' && c.id, voir === 'scenarios' && 'c_aes'].filter(Boolean) : [...new Set(r.cartes)], miennes = figures; silhouetter(v);
    typo(v); Promise.all([D.polices(1), ...utiles.map(D.charger)]).then(() => { if (figures === miennes) dessiner(); });
    const p = !c && A.large() && v.querySelector('.priorites li[data-v]'); if (p) A.suivre(p);
  } };
})();
