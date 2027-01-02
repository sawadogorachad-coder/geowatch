/* ==========================================================================
   GéoWatch — GLOBE
   Le même fond que la page Carte (monde.json), replié en sphère et dessiné ici,
   sans bibliothèque. Le globe reste en place d'une page à l'autre, sous les choix
   de la colonne de gauche.
   Chaque couleur n'y dit qu'une chose : l'or montre le lieu dont parle le titre lu,
   le rouge et l'orange les autres alertes ; tout le reste de la terre est uni.
   ========================================================================== */
(function () {
  'use strict';
  const R = Math.PI / 180, calme = matchMedia('(prefers-reduced-motion: reduce)');
  const B = window.GWGlobe = {};
  let toile, c, L = 0, H = 0, D = 1, anneaux = null, reseau = [], enMarche = false, avant = 0, touche = 0, sale = true;
  let C = {}, marques = [], cible = null, ancre = null, survol = null, places = [], saisie = null, arrivee = 0;

  /* Chaque grandeur rejoint sa valeur visée en douceur, et peut changer d'avis en route. */
  const V = { x: 0, y: 0, r: 1, a: 0, lo: 5, la: 14, k: 0 }, W = { x: 0, y: 0, r: 1, a: 0, lo: 5, la: 14, k: 0 }, Q = { x: 0, y: 0, r: 0, a: 0, lo: 0, la: 0, k: 0 };
  function approcher(n, dt, t) {
    if (n === 'lo') W.lo = V.lo + ((W.lo - V.lo + 540) % 360 + 360) % 360 - 180;
    const w = 2 / t, z = w * dt, e = 1 / (1 + z + .48 * z * z + .235 * z * z * z), d = V[n] - W[n], u = (Q[n] + w * d) * dt;
    Q[n] = (Q[n] - w * u) * e; V[n] = W[n] + (d + u) * e;
    const fin = n === 'a' || n === 'k' ? .003 : n === 'lo' || n === 'la' ? .02 : .2;
    if (Math.abs(V[n] - W[n]) < fin && Math.abs(Q[n]) < fin * 4) { V[n] = W[n]; Q[n] = 0; return false; } return true;
  }

  /* ---------- DU PLAN À LA SPHÈRE : inverse de la projection Equal Earth ---------- */
  const E = [1.340264, -.081106, .000893, .003796];
  function versSphere(x, y, m) {
    const Y = -y / m.K; let t = Y / E[0];
    for (let n = 0; n < 9; n++) { const q = t * t, f = t * (E[0] + E[1] * q + E[2] * q ** 3 + E[3] * q ** 4) - Y, g = E[0] + 3 * E[1] * q + 7 * E[2] * q ** 3 + 9 * E[3] * q ** 4; t -= f / g; }
    const q = t * t, g = E[0] + 3 * E[1] * q + 7 * E[2] * q ** 3 + 9 * E[3] * q ** 4;
    return [m.L0 + x / m.K * 3 * g / (2 * Math.sqrt(3) * Math.cos(t)) / R, Math.asin(Math.max(-1, Math.min(1, 2 * Math.sin(t) / Math.sqrt(3)))) / R];
  }
  const unite = (lo, la) => { const p = Math.cos(la * R); return [p * Math.cos(lo * R), p * Math.sin(lo * R), Math.sin(la * R)]; };
  function decoder(m) {
    const l = [];
    for (const [code, chemin] of Object.entries(m.pays)) for (const bout of chemin.split('M').slice(1)) {
      const v = (bout.match(/-?\d+\.?\d*/g) || []).map(Number); let x = v[0], y = v[1]; const pts = [versSphere(x, y, m)];
      for (let n = 2; n + 1 < v.length; n += 2) { x += v[n]; y += v[n + 1]; const p = versSphere(x, y, m), d = pts[pts.length - 1], pas = Math.ceil(Math.max(Math.abs(p[0] - d[0]) * Math.cos(p[1] * R), Math.abs(p[1] - d[1])) / 5); for (let s = 1; s <= pas; s++) pts.push([d[0] + (p[0] - d[0]) * s / pas, d[1] + (p[1] - d[1]) * s / pas]); }
      const f = new Float32Array(pts.length * 3), couture = new Uint8Array(pts.length); pts.forEach((p, n) => { f.set(unite(p[0], p[1]), n * 3); couture[n] = Math.abs(Math.abs(p[0] - m.L0) - 180) < .35 || p[1] < -89 ? 1 : 0; });
      l.push({ code, f, couture, n: pts.length });
    }
    return l;
  }
  for (let la = -60; la <= 60; la += 30) reseau.push(Array.from({ length: 73 }, (_, n) => unite(n * 5, la)));
  for (let lo = 0; lo < 360; lo += 30) reseau.push(Array.from({ length: 33 }, (_, n) => unite(lo, n * 5 - 80)));

  /* ---------- DESSIN ---------- */
  let s0, c0, s1, c1;
  const tourner = (X, Y, Z) => { const k = X * c0 + Y * s0; return [V.x + (Y * c0 - X * s0) * V.r, V.y - (c1 * Z - s1 * k) * V.r, s1 * Z + c1 * k]; };
  const point = (lo, la) => tourner(...unite(lo, la));
  /* Un point passé derrière l'horizon est ramené sur le bord : les pays coupés restent bien fermés. */
  function tracer(a, bord) {
    const f = a.f, X = [], Y = []; let vus = 0;
    for (let n = 0; n < a.n; n++) { const p = tourner(f[n * 3], f[n * 3 + 1], f[n * 3 + 2]); let x = p[0], y = p[1]; if (p[2] < 0) { const dx = x - V.x, dy = y - V.y, d = Math.hypot(dx, dy) || 1; x = V.x + dx / d * V.r; y = V.y + dy / d * V.r; } else vus++; X.push(x); Y.push(y); }
    if (!vus) return false;
    c.moveTo(X[0], Y[0]); for (let n = 1; n < a.n; n++) bord && a.couture[n] && a.couture[n - 1] ? c.moveTo(X[n], Y[n]) : c.lineTo(X[n], Y[n]);
    c.closePath(); return true;
  }
  const lueur = (x, y, r0, r1, l) => { const g = c.createRadialGradient(x, y, r0, x, y, r1); l.forEach(([p, k]) => g.addColorStop(p, k)); return g; };
  const voile = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; };
  function dessiner(t) {
    c.setTransform(D, 0, 0, D, 0, 0); c.clearRect(0, 0, L, H); if (V.a < .01 || !anneaux) return;
    s0 = Math.sin(V.lo * R); c0 = Math.cos(V.lo * R); s1 = Math.sin(V.la * R); c1 = Math.cos(V.la * R);
    const { x, y, r } = V, rond = q => { c.beginPath(); c.arc(x, y, q, 0, 7); };
    c.globalAlpha = V.a;
    c.fillStyle = lueur(x, y, r * .96, r * 1.55, [[0, voile(C.halo, C.sombre ? .30 : .20)], [.12, voile(C.halo, .13)], [.45, voile(C.halo, .045)], [1, voile(C.halo, 0)]]); rond(r * 1.55); c.fill();
    c.fillStyle = lueur(x - r * .35, y - r * .42, 0, r * 1.5, [[0, C.mer1], [.55, C.mer2], [1, C.mer3]]); rond(r); c.fill();
    c.save(); rond(r); c.clip();
    c.lineWidth = .6; c.strokeStyle = C.reseau; c.beginPath(); for (const l of reseau) { let leve = true; for (const p of l) { const q = tourner(...p); if (q[2] < 0) { leve = true; continue; } leve ? c.moveTo(q[0], q[1]) : c.lineTo(q[0], q[1]); leve = false; } } c.stroke();
    const choisi = new Set(cible && cible.codes || []);
    c.beginPath(); for (const a of anneaux) if (!choisi.has(a.code)) tracer(a); c.fillStyle = C.terre; c.fill();
    c.beginPath(); for (const a of anneaux) if (choisi.has(a.code)) tracer(a); c.fillStyle = C.vise; c.fill();
    c.beginPath(); for (const a of anneaux) tracer(a, true); c.lineWidth = Math.max(.5, r / 520); c.strokeStyle = C.mer2; c.stroke();
    c.fillStyle = lueur(x - r * .3, y - r * .38, r * .35, r * 1.42, C.sombre ? [[0, 'rgba(3,14,20,0)'], [.55, 'rgba(3,14,20,.22)'], [1, 'rgba(3,14,20,.86)']] : [[0, 'rgba(9,38,49,0)'], [.6, 'rgba(9,38,49,.05)'], [1, 'rgba(9,38,49,.30)']]); rond(r); c.fill();
    c.restore();
    c.lineWidth = 1; c.strokeStyle = voile(C.halo, C.sombre ? .55 : .7); rond(r); c.stroke();
    if (V.k > .01) pointer();
    if (C.orP === C.orT) viser(t); else { const or = C.orT, disque = () => c.arc(V.x, V.y, V.r, 0, 7); c.save(); c.beginPath(); c.rect(0, 0, L, H); disque(); c.clip('evenodd'); C.orT = C.orP; viser(t); c.restore(); c.save(); c.beginPath(); disque(); c.clip(); const en = C.encre; C.orT = C.encre = C.mer3; gras = 2.6; viser(t); gras = 0; C.orT = or; C.encre = en; viser(t); c.restore(); }
    c.globalAlpha = 1;
  }
  /* Un point par fait de l'écran affiché ; sa couleur est celle de son niveau d'alerte. */
  function pointer() {
    c.globalAlpha = V.a * V.k; places = [];
    for (const m of marques.slice().sort((a, b) => a.coul < b.coul ? -1 : 1)) { const p = point(m.lo, m.la); if (p[2] < .06) continue; const q = (V.r < 200 ? 4 : 6) + (m.coul === 'a3' ? 1 : 0) + (survol === m.id ? 2 : 0); places.push([p[0], p[1], q, m]); c.beginPath(); c.arc(p[0], p[1], q + (V.r < 200 ? 1.4 : 2), 0, 7); c.fillStyle = C.cerne || C.mer3; c.fill(); c.beginPath(); c.arc(p[0], p[1], q, 0, 7); c.fillStyle = C[m.coul]; c.fill(); }
    c.globalAlpha = V.a;
  }
  /* Le viseur, et le trait qui relie le titre lu au lieu dont il parle. */
  let gras = 0;
  function viser(t) {
    if (!cible || cible.large) return; const p = point(cible.lo, cible.la); if (p[2] < .08) return;
    const g = Math.max(9, Math.min(17, V.r * .07)), [x, y] = p, k = Math.max(0, Math.min(1, (t - arrivee) / 900));
    c.strokeStyle = C.encre; c.lineWidth = 1.3 + gras; c.globalAlpha = V.a; c.beginPath(); c.arc(x, y, g, 0, 7); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { c.moveTo(x + i * (g - 4), y + j * (g - 4)); c.lineTo(x + i * (g + 6), y + j * (g + 6)); } c.stroke();
    if (k < 1 && !calme.matches) sale = true; if (k > 0 && k < 1 && !calme.matches) { c.globalAlpha = V.a * (1 - k) * .8; c.beginPath(); c.arc(x, y, g + 46 * k, 0, 7); c.stroke(); }
    c.globalAlpha = V.a * V.k; if (V.k < .01) return;
    const q = ancre && ancre.isConnected && ancre.getBoundingClientRect(), o = toile.getBoundingClientRect(), b = q && { top: q.top - o.top, left: q.left - o.left, height: q.height };
    if (b && b.height && b.left > x + g + 20 && b.top > 50) { const y0 = b.top + Math.min(b.height / 2, 14), x0 = b.left - 16, coude = x0 - 9, pente = (coude - x) * .55, y1 = y0 < y ? Math.max(y0, y - pente, V.y - V.r * .82) : Math.min(y0, y + pente), a = Math.atan2(y1 - y, coude - x); c.strokeStyle = C.orT; c.lineWidth = 1.1 + gras; c.beginPath(); c.moveTo(x0, y0); c.lineTo(coude, y0); c.lineTo(coude, y1); c.lineTo(x + Math.cos(a) * g, y + Math.sin(a) * g); c.stroke(); c.fillStyle = C.orT; c.beginPath(); c.arc(x0, y0, 2.6, 0, 7); c.fill(); }
    if (q && q.height && q.right < V.x && p[2] > .08) { const y0 = q.top - o.top + q.height / 2, x0 = q.right - o.left + 14, dx = Math.abs(y - y0), xc = Math.max(x0 + 8, x - dx), a = Math.atan2(y0 - y, xc - x); c.strokeStyle = C.orT; c.lineWidth = 1.2 + gras; c.beginPath(); c.moveTo(x0, y0); c.lineTo(xc, y0); c.lineTo(x + Math.cos(a) * g, y + Math.sin(a) * g); c.stroke(); }
    if (cible.nom) { c.font = '600 14px Montserrat,sans-serif'; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = C.mer3; c.fillStyle = C.encre; const lx = x, ly = y + g + 24; c.strokeText(cible.nom, lx, ly); c.fillText(cible.nom, lx, ly); }
    c.globalAlpha = V.a;
  }

  /* ---------- MOUVEMENT : le globe ne se redessine que s'il bouge ---------- */
  const balance = t => V.k > .5 && !calme.matches && !saisie && t - touche < 90000;   // une minute et demie sans geste : il se repose
  function image(t) {
    const dt = Math.min(.25, (t - avant) / 1000 || .016), bal = balance(t); if (bal && !sale && t - avant < 30 && !bouge) return requestAnimationFrame(image); avant = t;
    let m = false; if (calme.matches) { Object.assign(V, W); } else { for (const n of ['x', 'y', 'r', 'a', 'k']) m = approcher(n, dt, .42) || m; const v = W.lo; if (bal && cible) W.lo = cible.lo + base + 5 * Math.sin(t / 5200); for (const n of ['lo', 'la']) m = approcher(n, dt, .62) || m; if (bal && cible) W.lo = v; }
    bouge = m; if (m || bal || sale) { sale = false; try { dessiner(t); } catch (e) { console.error(e); } }
    if (m || bal || sale) requestAnimationFrame(image); else enMarche = false;
  }
  let bouge = false, base = 0;
  function reveiller() { sale = true; if (!enMarche && toile && !document.hidden) { enMarche = true; avant = performance.now(); requestAnimationFrame(image); } }

  /* ---------- COMMANDES ---------- */
  function couleurs() {
    const g = getComputedStyle(document.documentElement), l = n => (g.getPropertyValue('--g-' + n) || g.getPropertyValue('--' + n)).trim();
    C = { sombre: document.documentElement.dataset.theme !== 'clair', terre: l('terre'), vise: l('vise'), a1: l('a1'), a2: l('a2'), a3: l('a3'), orT: l('or-t'), orP: g.getPropertyValue('--or-t').trim(), encre: l('encre'), cerne: l('cerne'), halo: l('halo'), mer1: l('mer1'), mer2: l('mer2'), mer3: l('mer3'), reseau: l('reseau') };
  }
  function mesurer() { D = Math.min(1.75, devicePixelRatio || 1); L = toile.clientWidth || innerWidth; H = toile.clientHeight || innerHeight; toile.width = Math.round(L * D); toile.height = Math.round(H * D); }   // la feuille de style fixe la taille : un téléphone tourné reste juste
  B.installer = function (el, monde) { toile = el; c = el.getContext('2d'); anneaux = decoder(monde); couleurs(); mesurer(); ecouter(); reveiller(); };
  B.pret = () => !!anneaux;
  B.theme = () => { if (toile) { couleurs(); reveiller(); } };
  B.taille = () => { if (toile) { mesurer(); reveiller(); } };
  /* Où se tient le globe : centre, rayon, présence (a), et k = 1 quand il est en scène avec ses repères. */
  B.poser = function (o, net) { if (toile && toile.clientWidth && toile.clientWidth !== L) mesurer(); if (V.a < .06 && o.a) for (const n of ['x', 'y', 'r']) if (n in o) { V[n] = o[n]; Q[n] = 0; } Object.assign(W, o); if (net) { Object.assign(V, o); for (const n in o) Q[n] = 0; } touche = performance.now(); reveiller(); };
  B.viser = function (o) { cible = o; base = 0; if (o) { W.lo = o.lo; W.la = Math.max(-32, Math.min(46, o.la * .82 + 3)); arrivee = performance.now() + 420; } touche = performance.now(); reveiller(); };
  B.repos = function (lo, la) { cible = null; W.lo = lo; W.la = la; reveiller(); };
  B.marquer = function (l) { marques = l; survol = null; reveiller(); };
  B.redessiner = () => reveiller();
  B.relier = el => { ancre = el; reveiller(); };
  B.surMarque = null; B.lirePays = null;
  /* Quel pays se trouve sous la souris ? */
  function pays(x, y) { c.save(); c.setTransform(1, 0, 0, 1, 0, 0); let r = null; for (const a of anneaux) { c.beginPath(); if (tracer(a) && c.isPointInPath(x, y)) { r = a.code; break; } } c.restore(); return r; }

  /* On saisit le globe pour le tourner ; un point se lit au survol. */
  function ecouter() {
    const ou = e => { const k = V.k > .5; if (!k) return null; const b = toile.getBoundingClientRect(), X = e.clientX - b.left, Y = e.clientY - b.top; const loin = q => Math.hypot(X - q[0], Y - q[1]), m = places.filter(q => loin(q) < q[2] + 7).sort((a, b) => loin(a) - loin(b))[0]; if (m) return { m: m[3] }; return Math.hypot(X - V.x, Y - V.y) < V.r ? { g: 1, p: saisie ? null : pays(X, Y) } : null; };
    toile.addEventListener('pointerdown', e => { const q = ou(e); if (!q) return; saisie = { x: e.clientX, y: e.clientY, lo: V.lo, la: V.la, m: q.m, loin: 0 }; toile.style.cursor = 'grabbing'; if (B.surPointe) B.surPointe(null); toile.setPointerCapture(e.pointerId); });
    toile.addEventListener('pointermove', e => {
      touche = performance.now();
      if (saisie) { const dx = e.clientX - saisie.x, dy = e.clientY - saisie.y; saisie.loin = Math.max(saisie.loin, Math.hypot(dx, dy)); const f = 57 / V.r; V.lo = W.lo = saisie.lo - dx * f; V.la = W.la = Math.max(-60, Math.min(70, saisie.la + dy * f)); Q.lo = Q.la = 0; base = cible ? ((W.lo - cible.lo + 540) % 360 + 360) % 360 - 180 : 0; reveiller(); return; }
      const q = ou(e), id = q && q.m ? q.m.id : null; toile.style.cursor = q ? q.m ? 'pointer' : 'grab' : '';
      if (id !== survol) { survol = id; reveiller(); }
      if (B.surPointe) B.surPointe(q && (q.m ? q.m.b : q.p && B.lirePays ? B.lirePays(q.p) : null), e.clientX, e.clientY);
    });
    toile.addEventListener('pointerup', () => { const s = saisie; saisie = null; toile.style.cursor = ''; if (s && s.loin < 5) { if (s.m && B.surMarque) B.surMarque(s.m.id); } reveiller(); });
    toile.addEventListener('pointercancel', () => { saisie = null; });
    toile.addEventListener('pointerleave', () => { survol = null; if (B.surPointe) B.surPointe(null); reveiller(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reveiller(); });
  }
})();
