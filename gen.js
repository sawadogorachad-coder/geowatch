/* ==========================================================================
   GéoWatch — LIVRABLES
   Assemble des documents prêts à relire. Le texte rédigé (dossiers) porte sa date de
   rédaction ; le reste est un relevé automatique, présenté comme tel.
   ========================================================================== */
(function () {
  'use strict';
  const G = window.GW, A = window.GWApp, HEURE = G.HEURE, JOUR = G.JOUR, { esc, lien, i, nb, pluriel, titre, nomSource, dateFr } = A;
  const TYPES = { jour: ['Brief', 'Priorités, alertes et faits marquants des deux derniers jours, en une à deux pages.'], note: ['Note sur un conflit', 'L’analyse rédigée, suivie des dernières dépêches et des dates repères.'], revue: ['Revue de presse', 'Qui dit quoi : les titres sur un sujet, classés selon l’origine des médias.'], hebdo: ['Brief', 'Le bilan de sept jours, région par région.'] };
  let e = { type: 'jour', conflit: 'c_aes', sujet: 'aes', jours: 3 };
  const mnt = () => Date.parse(A.veille ? A.veille.genere : Date.now()), recents = h => A.groupes.filter(g => mnt() - g.ms <= h * HEURE);
  // Un document circule : ses dates sont écrites en entier, jamais « hier ».
  const date = x => x.i ? 'date non fournie' : `${A.jourCourt(x.ms)}, ${A.heure(x.ms)}`;
  /* Les corrections faites sur une feuille sont gardées tant que la page reste ouverte. */
  const brouillons = {}, cleDoc = () => e.type + '|' + ({ note: e.conflit, revue: e.sujet + e.jours }[e.type] || ''); let courrier = false; A.brouillon = () => !!brouillons[cleDoc()];
  addEventListener('beforeunload', ev => { if (Object.keys(brouillons).length && !courrier) { ev.preventDefault(); ev.returnValue = ''; } });
  const src = g => `<span class="src">(${esc(nomSource(g.tete))}, ${date(g.tete)}${g.n > 1 ? `, ${g.n} sources` : ''})</span>`;
  const puces = (l, rien) => l.length ? `<ul>${l.map(g => `<li><a href="${lien(g.tete.u)}">${esc(titre(g.tete))}</a> ${src(g)}</li>`).join('')}</ul>` : `<p>${rien}</p>`;
  const ul = a => `<ul>${(a || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul>`;
  const tete = (t, s) => `<div class="tete"><span>GéoWatch, veille géopolitique</span><span>${dateFr(Date.now())}</span></div><h1>${t}</h1>${s ? `<p class="src">${s}</p>` : ''}`;
  const pied = () => `<p class="src" style="margin-top:22px;border-top:1px solid #c9a227;padding-top:8px">Relevé automatique du ${dateFr(mnt())}, ${A.heure(mnt())}, ${A.veille ? A.veille.sources.repond : 0} sources consultées. Les titres sont ceux des médias cités, repris tels quels ou traduits par une machine : leurs mots n’engagent que leurs auteurs, et tout fait sensible est à vérifier avant diffusion.</p>`;
  const fort = (l, n) => l.sort((a, b) => b.l - a.l || G.proximite(b.tete.p, b.tete.c) - G.proximite(a.tete.p, a.tete.c) || b.ms - a.ms).slice(0, n);
  const utile = g => (g.tete.c.includes('c_aes') ? 3 : 0) + (G.pertinence(g.tete.z, g.tete.h) === 'A' ? 1 : 0) + Math.min(g.n, 5) + g.l * 2;
  function priorites() { const s = A.synthese(); if (!s) return ''; return `<h2>Priorités</h2><p class="src">Synthèse rédigée le ${dateFr(A.dossiers.generatedAt)}.</p>` + (s.brut ? `<p>${esc(s.brut)}</p>` : `<ol>${s.pri.map(p => `<li>${esc(p)}</li>`).join('')}</ol>${s.croise ? `<h3>Effets sur l’AES</h3><p>${esc(A.maj(s.croise))}</p>` : ''}`); }

  const DOC = {
    jour() {
      const pris = new Set(), garde = l => { l.forEach(g => pris.add(g)); return l; }, al = garde(fort(recents(48).filter(g => g.l), 6)), aes = garde(recents(48).filter(g => !pris.has(g) && A.estAES(g.tete)).sort((a, b) => utile(b) - utile(a)).slice(0, 7)), autres = recents(48).filter(g => !pris.has(g) && (g.n > 1 || g.tete.c.length) && !A.estAES(g.tete)).sort((a, b) => utile(b) - utile(a)).slice(0, 7), s = A.synthese();
      return tete('Brief du jour', `Faits relevés au cours des 48 dernières heures, arrêtés au ${dateFr(mnt())} à ${A.heure(mnt())}.`) + priorites() + `<h2>Alertes</h2>${al.length ? `<ul>${al.map(g => `<li><b>${G.NIVEAUX[g.l]}.</b> <a href="${lien(g.tete.u)}">${esc(titre(g.tete))}</a> ${src(g)}</li>`).join('')}</ul>` : '<p>Aucune alerte.</p>'}<h2>Burkina Faso et AES</h2>${puces(aes, 'Aucune dépêche marquante.')}${A.silence() ? `<p class="src">${esc(A.silence())}</p>` : ''}<h2>Ailleurs dans le monde</h2>${puces(autres, 'Aucune dépêche marquante.')}` + (s && s.vigilance ? `<h2>À surveiller</h2>${A.enListe(s.vigilance)}` : '') + pied();
    },
    note() {
      const c = G.CONFLIT[e.conflit], d = ((A.dossiers || {}).byConflict || {})[c.id], F = (window.GW_FICHES || {})[c.id] || {}, l = A.duConflit(c.id).sort((a, b) => utile(b) - utile(a)).slice(0, 10).sort((a, b) => b.tete.ms - a.tete.ms);
      return tete('Note de situation : ' + esc(c.nom), d ? `Analyse rédigée le ${dateFr(d.maj)}, niveau de confiance ${esc(d.confiance)}.` : A.dossiers ? 'Aucune analyse rédigée n’est disponible pour ce conflit.' : 'L’analyse n’a pas pu être chargée : cette note ne contient donc que des dépêches.')
        + (d ? `<h2>L’enjeu</h2><p>${esc(d.enjeu)}</p><h2>Situation</h2>${A.enListe(d.situation)}<h2>Causes</h2><p>${esc(d.causes)}</p><h2>Acteurs</h2>${ul(d.acteurs)}<h2>Effets sur l’AES</h2><p>${esc(d.consequencesAES)}</p><h2>Scénarios</h2>${ul(d.scenarios)}<h2>À surveiller</h2>${ul(d.surveiller)}` : '')
        + `<h2>Dépêches de la semaine</h2><p class="src">Relevé automatique, postérieur à l’analyse pour les plus récentes.</p>${puces(l, 'Aucune dépêche sur sept jours.')}` + (F.dates ? `<h2>Dates repères</h2><ul>${F.dates.slice(-8).map(([j, t]) => `<li>${dateFr(j + 'T12:00Z')} : ${esc(t)}</li>`).join('')}</ul>` : '') + (d ? `<h2>Sources de l’analyse</h2>${ul(d.sources)}` : '') + pied();
    },
    revue() {
      const dans = x => e.sujet === 'bf' ? x.p.includes('BF') : e.sujet === 'aes' ? A.estAES(x) : x.c.includes(e.sujet), nom = e.sujet === 'bf' ? 'Burkina Faso' : e.sujet === 'aes' ? 'AES' : G.CONFLIT[e.sujet].nom, l = (A.veille ? A.veille.items : []).filter(x => dans(x) && mnt() - x.ms <= e.jours * JOUR);
      const par = Object.entries(G.BLOCS).map(([k, t]) => [t, l.filter(x => (A.S[x.s] || {}).bloc === k)]).filter(([, a]) => a.length);
      return tete('Revue de presse : ' + esc(nom), `${pluriel(l.length, 'article conservé', 'articles conservés')} sur ${pluriel(e.jours, 'jour', 'jours')}, classés selon l’origine des médias afin de comparer ce que chacun met en avant.`)
        + (par.length ? par.map(([t, a]) => {
          // Un même fait repris par plusieurs médias du bloc tient en une ligne, qui nomme ces médias.
          const vus = {}, faits = A.grouper(a).sort((x, y) => y.l - x.l || y.n - x.n || y.tete.ms - x.tete.ms), choix = faits.filter(g => (vus[g.tete.s] = (vus[g.tete.s] || 0) + 1) <= 3).slice(0, 9);
          const aussi = g => { const m = [...new Set(g.autres.map(nomSource))].filter(x => x !== nomSource(g.tete)); return m.length ? ` ; aussi dans ${m.slice(0, 4).join(', ')}${m.length > 4 ? ` et ${pluriel(m.length - 4, 'autre média', 'autres médias')}` : ''}` : ''; };
          return `<h2>${esc(t)}</h2><p class="src">${pluriel(a.length, 'article', 'articles')} sur ${pluriel(faits.length, 'sujet', 'sujets')}${choix.length < faits.length ? `, dont ${choix.length} retenus` : ''}.</p><ul>${choix.map(g => `<li><a href="${lien(g.tete.u)}">${esc(titre(g.tete))}</a> <span class="src">(${esc(nomSource(g.tete))}, ${date(g.tete)}${esc(aussi(g))})</span></li>`).join('')}</ul>`;
        }).join('') : '<p>Aucun article sur cette période.</p>') + pied();
    },
    hebdo() {
      const M = A.stats && A.mesurer(7), l = recents(168), al = fort(l.filter(g => g.l >= 2), 8), pris = new Set(al);
      return tete('Brief de la semaine', `Du ${dateFr(mnt() - 7 * JOUR)} au ${dateFr(mnt())}.`) + priorites()
        + (M && M.js.length > 1 ? `<h2>La semaine en chiffres</h2><p class="src">Jours complets seulement, du ${dateFr(M.js[0] + 'T12:00Z')} au ${dateFr(M.js[M.js.length - 1] + 'T12:00Z')}.</p><p>${esc(A.lecture(M).join(' '))}</p><table><thead><tr><th>Conflit</th><th class="n">Articles</th><th class="n">Évolution de la part</th></tr></thead><tbody>${M.conflits.map(c => `<tr><td>${esc(c.nom)}</td><td class="n">${nb(c.v)}</td><td class="n">${A.evolution(c.evol)}</td></tr>`).join('')}</tbody></table>` : '')
        + `<h2>Alertes élevées et critiques</h2>${puces(al, 'Aucune alerte de ce niveau cette semaine.')}` + G.DESKS.map(d => { const c = l.filter(g => !pris.has(g) && d.zones.includes(g.tete.z) && G.pertinence(g.tete.z, g.tete.h) !== '.').sort((a, b) => utile(b) - utile(a) || b.ms - a.ms).slice(0, 7); return `<h2>${esc(d.nom)}</h2>${puces(c, 'Rien de marquant.')}`; }).join('') + pied();
    }
  };

  A.pages.livrables = { titre: 'Documents', rendre(v, arg, q) {
    if (q.get('type') && DOC[q.get('type')]) e.type = q.get('type'); if (G.CONFLIT[q.get('conflit')]) e.conflit = q.get('conflit');
    const opt = (l, val) => l.map(([k, t]) => `<option value="${k}"${String(k) === String(val) ? ' selected' : ''}>${esc(t)}</option>`).join(''), cf = G.CONFLITS.map(c => [c.id, c.court]);
    const bref = e.type === 'jour' || e.type === 'hebdo';
    v.innerHTML = A.entete('Documents', 'Trois documents déjà composés. Corrige directement sur la feuille, puis enregistre dans Word.')
      + `<nav class="volets sans-impression" aria-label="Type de document">${[['jour', bref], ['note', e.type === 'note'], ['revue', e.type === 'revue']].map(([k, o]) => `<a href="#/livrables?type=${k}"${o ? ' aria-current="true"' : ''}>${TYPES[k][0]}</a>`).join('')}</nav>`
      + `<div class="filtres sans-impression">${bref ? `<div class="choix" role="group" aria-label="Période">${[['jour', 'Du jour'], ['hebdo', 'De la semaine']].map(([k, t]) => `<button type="button" data-y="${k}" aria-pressed="${k === e.type}">${t}</button>`).join('')}</div>` : ''}
      ${e.type === 'note' ? `<select data-o="conflit" aria-label="Conflit">${opt(cf, e.conflit)}</select>` : e.type === 'revue' ? `<select data-o="sujet" aria-label="Sujet">${opt([['bf', 'Burkina Faso'], ['aes', 'AES'], ...cf.filter(c => c[0] !== 'c_aes')], e.sujet)}</select><select data-o="jours" aria-label="Période">${opt([[1, '24 heures'], [3, 'Trois jours'], [7, 'Sept jours']], e.jours)}</select>` : ''}<span class="petit discret">${TYPES[e.type][1]}</span></div>
      <div class="actions sans-impression"><button type="button" class="btn fort" data-a="word">${i('document')}Word</button><button type="button" class="btn" data-a="imprimer">${i('imprimer')}Imprimer ou PDF</button><button type="button" class="btn" data-a="copier">${i('copier')}Copier</button><button type="button" class="btn" data-a="mail">${i('mail')}Envoyer par courriel</button><button type="button" class="btn nu" data-a="origine"${brouillons[cleDoc()] ? '' : ' hidden'}>Revenir au texte d’origine</button></div>
      <article class="feuille" id="feuille" contenteditable="true" spellcheck="false" aria-label="Document modifiable">${brouillons[cleDoc()] || DOC[e.type]()}</article>`;
    const f = A.$('#feuille'), cle = cleDoc(); f.addEventListener('input', () => { brouillons[cle] = f.innerHTML; v.querySelector('[data-a="origine"]').hidden = false; });
    v.querySelectorAll('[data-y]').forEach(b => b.onclick = () => { e.type = b.dataset.y; A.remplacer('#/livrables?type=' + e.type); });
    v.querySelectorAll('[data-o]').forEach(s => s.onchange = () => { e[s.dataset.o] = s.dataset.o === 'jours' ? +s.value : s.value; A.remplacer(`#/livrables?type=${e.type}${e.type === 'note' ? '&conflit=' + e.conflit : ''}`); });
    f.addEventListener('click', ev => { const a = ev.target.closest('a'); if (a && (ev.ctrlKey || ev.metaKey)) open(a.href, '_blank', 'noopener'); });
    f.addEventListener('paste', ev => { ev.preventDefault(); document.execCommand('insertText', false, (ev.clipboardData || window.clipboardData).getData('text/plain')); });
    const nom = () => 'GeoWatch_' + { jour: 'Brief', note: 'Note_' + G.CONFLIT[e.conflit].court.normalize('NFD').replace(/[^\w]+/g, '-'), revue: 'Revue-de-presse', hebdo: 'Brief-semaine' }[e.type] + '_' + G.jourDe(Date.now());
    const act = {
      word() { A.telecharger(nom() + '.doc', enWord(f), 'application/msword'); A.annoncer('Document Word téléchargé.'); }, imprimer() { const t = document.title; document.title = nom(); print(); document.title = t; },
      async copier() { try { await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([f.innerHTML], { type: 'text/html' }), 'text/plain': new Blob([f.innerText], { type: 'text/plain' }) })]); A.annoncer('Document copié.'); } catch (x) { const s = getSelection(), r = document.createRange(); r.selectNodeContents(f); s.removeAllRanges(); s.addRange(r); A.annoncer(document.execCommand('copy') ? 'Document copié.' : 'La copie est bloquée : utilise Ctrl + C.'); s.removeAllRanges(); } },
      mail() { let t = f.innerText.replace(/\n{3,}/g, '\n\n').trim(); const court = t.length > 1500; if (court) t = t.slice(0, 1500).replace(/\s+\S*$/, '') + ' […]'; courrier = true; setTimeout(() => { courrier = false; }, 1000); location.href = 'mailto:?subject=' + encodeURIComponent(f.querySelector('h1') ? f.querySelector('h1').innerText : TYPES[e.type][0]) + '&body=' + encodeURIComponent(t); if (court) A.annoncer('Le courriel ne reprend que le début : joins le fichier Word.'); },
      origine() { if (confirm('Tes corrections sur cette feuille seront effacées. Continuer ?')) { delete brouillons[cle]; A.afficher(true); } }
    };
    v.querySelectorAll('[data-a]').forEach(b => b.onclick = act[b.dataset.a]);
  } };
  const enWord = f => `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="fr"><head><meta charset="utf-8"><title>GéoWatch</title><!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]--><style>@page{size:21cm 29.7cm;margin:2.2cm}body{font-family:Calibri,sans-serif;font-size:11pt;line-height:1.35}h1{font-size:18pt;color:#0f3b4a;margin:6pt 0}h2{font-size:13pt;color:#0f3b4a;margin:14pt 0 4pt;border-bottom:1px solid #c9a227}p{margin:4pt 0}li{margin:3pt 0}a{color:#176379;text-decoration:none}.src,.tete{color:#566b73;font-size:9.5pt}table{border-collapse:collapse}td,th{border:1px solid #b9c5c9;padding:3pt 7pt;text-align:left}.n{text-align:right}</style></head><body>${f.innerHTML.replace(/(<div class="tete"><span>[^<]*)<\/span><span>/, '$1, ')}</body></html>`;
})();
