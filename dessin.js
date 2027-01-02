/* ==========================================================================
   GéoWatch — DESSIN
   Les cartes gravées et les figures des analyses et des documents.
   Le territoire dont on parle est une plaque gravée qui se lève ; ses voisins restent à plat.
   Chaque région a sa matière dans les documents (laiton pour le Sahel, acier pour les Corées…) ;
   à l'écran, la plaque est bleu glacier, car l'or y dit seulement ce qui est choisi.
   Un territoire disputé (Crimée, Golan, Abyei, Halaïb) est hachuré : il n'est levé avec aucun pays.
   ========================================================================== */
(function () {
  'use strict';
  const D = window.GWDessin = { cartes: {} }, attente = {};
  D.charger = id => attente[id] || (attente[id] = fetch(`cartes/${id}.json`).then(r => r.ok ? r.json() : null, () => null).then(c => { if (c) D.cartes[id] = c; else delete attente[id]; return c; }));
  D.polices = tout => Promise.all(['600 20px Rajdhani', '700 20px Rajdhani', ...(tout ? ['400 16px Inter', '400 16px Montserrat'] : [])].map(f => document.fonts.load(f, 'Aé’'))).catch(() => 0);

  /* ---------- COULEURS ---------- */
  const MATIERES = {   // papier, terre voisine, eau, dessus de la plaque, taille du burin, tranche, encre d'accent
    neutre: ['#E9ECEA', '#DADFDC', '#A4B4B5', '#C3CBC7', '#4A5653', '#39443F', '#2F4A4E'],
    rouge: ['#E9ECEA', '#DADFDC', '#A4B4B5', '#D9696A', '#6E121C', '#4A0B13', '#A3121F'],
    c_aes: ['#E8ECE8', '#D8DFD9', '#A3B5B3', '#D9A94E', '#5E4312', '#453413', '#7A5410'],
    c_kor: ['#E7ECEF', '#D5DDE3', '#9FB4C1', '#92B4CB', '#1D4361', '#17374F', '#235A80'],
    c_cod: ['#E9ECE5', '#D9DFD3', '#A7B7AC', '#7DB792', '#15492F', '#143D29', '#1F663F'],
    c_ukr: ['#E8EBEE', '#D7DDE2', '#A4B4C0', '#D8C46E', '#5B4D16', '#443A14', '#5F4F0E'],
    c_gaza: ['#EAEBE7', '#DADCD5', '#A5B5B8', '#CFBA95', '#5A4830', '#43361F', '#6B5330'],
    c_iran_il: ['#E7ECEB', '#D5DEDC', '#9DB6B6', '#72BAB8', '#115358', '#0F4347', '#12646A'],
    c_sdn: ['#EAEBE7', '#DBDED7', '#A6B5B4', '#D29D73', '#5F3518', '#482A14', '#83461F'],
    c_yem: ['#E9EAEF', '#D9DBE4', '#A6AEC6', '#9DA6D0', '#2B3260', '#252B52', '#3D4685'],
    c_syr: ['#EAECE5', '#DADDD2', '#A6B4AF', '#B4B873', '#474A17', '#373A16', '#595C1C'],
    c_tai: ['#E7ECEA', '#D5DEDA', '#9FB7B1', '#90C3AF', '#155244', '#124237', '#1B6652'],
    c_tch: ['#E6ECEE', '#D4DEE1', '#9CB5BE', '#74B4C8', '#14465A', '#113A4A', '#17566E'],
    c_eth: ['#EDEAEB', '#DFDADC', '#AEB1B9', '#CF9AAE', '#5E2438', '#481C2C', '#843350'],
    c_som: ['#E7EBF0', '#D6DDE5', '#A0B0C4', '#8FB4DC', '#1C3E66', '#183250', '#24548A'],
    c_ssd: ['#EAECE4', '#DBDED1', '#A8B4AC', '#A9BE6B', '#3C4C14', '#303C12', '#48601A'],
    c_moz: ['#ECEAE7', '#DDD9D4', '#A9B4B5', '#D98F76', '#632A16', '#4B2012', '#8E3A1E'],
    c_pak: ['#E9ECE8', '#D9DFD8', '#A6B5B0', '#A3C09B', '#2C4A2A', '#243B22', '#3A6236'],
    c_cub: ['#ECE9ED', '#DDD8E0', '#ABAFBE', '#C49AC6', '#4F2354', '#3C1C40', '#70337A']
  };
  D.matiere = id => { const [papier, terre, eau, dessus, taille, tranche, accent] = MATIERES[id] || MATIERES.neutre; return { papier, terre, eau, dessus, taille, tranche, accent, strate: dessus, cote: '#FAFBFA', fleuve: '#7FA3AE', fleuveHaut: '#215E76', ombre: '#7D8B86', voile: .34, rainure: '#FBF8EE', arete: tranche, lettre: '#1C2422', voisin: '#525F5B', surPlaque: tranche, hachure: '#8D9994', encre: '#1B211F', encre2: '#4A5552' }; };
  const ECRANS = { brume: {"papier": "#d2dedd", "terre": "#b7c8ca", "eau": "#4f8f9f", "dessus": "#eab04a", "taille": "#5c3907", "tranche": "#8c5a0c", "accent": "#8c5a0c", "strate": "#eab04a", "cote": "#e6efee", "fleuve": "#2f7f96", "fleuveHaut": "#7a4f06", "ombre": "#16343d", "voile": 0.4, "rainure": "#fff3d2", "arete": "#8c5a0c", "lettre": "#08242d", "voisin": "#36535c", "surPlaque": "#241703", "hachure": "#5f8088", "encre": "#08242d", "encre2": "#24434c"}, sable: {"papier": "#e5dac3", "terre": "#d3c5a5", "eau": "#5c95a0", "dessus": "#dd8a52", "taille": "#57200a", "tranche": "#8b3d15", "accent": "#7a6200", "strate": "#dd8a52", "cote": "#f4ecd9", "fleuve": "#2f7c90", "fleuveHaut": "#7a2f0c", "ombre": "#3a2f1c", "voile": 0.4, "rainure": "#ffe8d4", "arete": "#8b3d15", "lettre": "#1b2422", "voisin": "#504f40", "surPlaque": "#260d03", "hachure": "#8b7f60", "encre": "#1b2422", "encre2": "#3d4239"} };   // les couleurs des cartes sur les fonds sable et brume
  D.ecran = clair => clair && ECRANS[document.documentElement.dataset.fond] ? ECRANS[document.documentElement.dataset.fond] : clair
    ? { papier: '#fbfaf6', terre: '#e6e9e4', eau: '#bcd2d6', dessus: '#e3c070', taille: '#6e4a0a', tranche: '#a87c22', accent: '#a87c22', strate: '#e9bf55', cote: '#ffffff', fleuve: '#7fb0bd', fleuveHaut: '#9a6f1c', ombre: '#5d7278', voile: .3, rainure: '#fffaf0', arete: '#a87c22', lettre: '#092631', voisin: '#5b727a', surPlaque: '#2a1c04', hachure: '#9fb0b4', encre: '#092631', encre2: '#3d5862' }
    : { papier: '#061c25', terre: '#0f323f', eau: '#2a6274', dessus: '#e6c883', taille: '#5f3d08', tranche: '#7c5c2c', accent: '#efd070', strate: '#c99a3c', cote: '#24505f', fleuve: '#3a7488', fleuveHaut: '#a87f33', ombre: '#000a0f', voile: .6, rainure: '#fff4d2', arete: '#8a6224', lettre: '#f5f1e8', voisin: '#8fb0b9', surPlaque: '#2a1c04', hachure: '#3d6b7b', encre: '#f5f1e8', encre2: '#c9d8d8' };

  /* ---------- OUTILS ---------- */
  const toile = (w, h, k, lire) => { const c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k); const g = c.getContext('2d', lire ? { willReadFrequently: true } : undefined); g.scale(k, k); return [c, g]; };
  const meler = (a, b, t) => '#' + [1, 3, 5].map(n => Math.round(parseInt(a.slice(n, n + 2), 16) * (1 - t) + parseInt(b.slice(n, n + 2), 16) * t).toString(16).padStart(2, '0')).join('');
  const emprise = L => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const r of L) for (const q of r) { if (q[0] < a) a = q[0]; if (q[0] > c) c = q[0]; if (q[1] < b) b = q[1]; if (q[1] > d) d = q[1]; } return [a, b, c, d]; };
  const borne = (v, a, b) => a > b ? (a + b) / 2 : Math.max(a, Math.min(b, v));
  function flou(a, w, h, r) {   // trois passes de moyenne glissante : la gravure se bombe près des bords
    const b = new Float32Array(w * h);
    for (let n = 0; n < 3; n++) {
      for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += a[o + Math.max(0, Math.min(w - 1, x))]; for (let x = 0; x < w; x++) { b[o + x] = s / (2 * r + 1); s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
      const c = new Float32Array(w * h);
      for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[Math.max(0, Math.min(h - 1, y)) * w + x]; for (let y = 0; y < h; y++) { c[y * w + x] = s / (2 * r + 1); s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; } }
      a = c;
    }
    return a;
  }
  const trames = (g, col, pas, k) => { const n = Math.max(2, Math.round(pas * k * 2)), t = document.createElement('canvas'); t.width = t.height = n; const q = t.getContext('2d'); q.strokeStyle = col; q.lineWidth = .85 * k; q.beginPath(); for (const d of [-n, -n / 2, 0, n / 2, n, 1.5 * n]) { q.moveTo(d, n); q.lineTo(d + n, 0); } q.stroke(); const p = g.createPattern(t, 'repeat'); p.setTransform(new DOMMatrix().scale(1 / k)); return p; };
  const dansAnneau = (r, x, y) => { let d = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) d = !d; return d; };

  /* Les lieux à nommer : les capitales, puis trois lieux au plus parmi ceux que le texte cite. v[3] : 0 ville citée, 1 capitale, 2 ville toujours nommée sans le signe d'une capitale
     (Jérusalem, au statut disputé ; Taipei), 3 détroit, 4 région. v[4] : le nom à écrire, s'il diffère du mot cherché. */
  const toujours = v => v[3] === 1 || v[3] === 2 || !!v[5];
  D.villes = (id, texte, n = 3) => {
    const C = D.cartes[id]; if (!C) return []; const t = String(texte || '').replace(/’/g, "'"), vus = [];
    const cite = C.villes.filter(v => !toujours(v)).map(v => [v, t.search(new RegExp(`(?<![\\p{L}-])${v[0].replace(/’/g, "'").replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}-])`, 'u'))]).filter(x => x[1] >= 0).sort((a, b) => a[1] - b[1]).map(x => x[0]).filter(v => !vus.some(u => Math.hypot(u[1] - v[1], u[2] - v[2]) < .02) && vus.push(v)).slice(0, n);
    return [...C.villes.filter(toujours), ...cite];
  };
  const COTE = { Ouagadougou: 3, Niamey: 2, Tombouctou: 2 }, RELIEF = { c_cod: .45 }, RECUL = { c_syr: 96 };   // une plaque épaisse remonterait Uvira à la hauteur de Kigali
    // côté préféré du nom : 0 à droite, 1 à gauche, 2 dessus, 3 dessous

  /* ---------- LA CARTE GRAVÉE ----------
     o : w, h (taille), P (couleurs), k (points par pixel), leve (pays levés), ht (épaisseur), marge, noms, villes, isole (la plaque seule), fondu (les bords s'effacent). */
  D.carte = function (id, o) {
    const C = D.cartes[id]; if (!C) return null; const P = o.P, w = o.w, h = o.h, k = o.k || 2, H = (o.ht === undefined ? 20 : o.ht) * .5 * (o.isole ? 1 : RELIEF[id] || 1), ec = o.ecrase || 1;
    const leve = o.leve && o.leve.length ? o.leve : C.pays.filter(p => p.coeur).map(p => p.c), f = Math.cos((C.b[1] + C.b[3]) / 2 * Math.PI / 180), tout = C.b, cadre = C.pays.filter(p => (o.cadre || leve).includes(p.c));
    const cle = emprise((cadre.length ? cadre : C.pays.filter(p => p.coeur)).flatMap(p => p.r)), M = { h: 24, d: 24, b: 24, g: 24, ...o.marge }; if (!o.isole) M.g += (RECUL[id] || 0) * Math.min(1, w / 760);   // la Syrie se décale vers la droite : ses voisins à nommer sont à l'ouest
    const large = w / ((tout[2] - tout[0]) * f), plein = Math.max(large, h / ((tout[3] - tout[1]) * ec)), tient = Math.min((w - M.g - M.d) / ((cle[2] - cle[0]) * f), (h - M.h - M.b - H) / ((cle[3] - cle[1]) * ec));
    const s = o.isole ? tient : Math.max((o.fondu ? large : plein) * 1.004, Math.min(tient, plein * (o.zoom || 1.9)));
    let cx = (cle[0] + cle[2]) / 2 + (M.d - M.g) / 2 / (s * f), cy = (cle[1] + cle[3]) / 2 + (M.h + H - M.b) / 2 / (s * ec);
    // Un pays plus grand que l'image : on montre le côté dont le texte parle.
    if (!o.isole && (cle[2] - cle[0]) * f * s > w - 20 && o.villes && o.villes.length) { const l = o.villes.filter(v => !toujours(v)).concat(o.villes).slice(0, 3); cx = l.reduce((a, v) => a + v[1], 0) / l.length; cy = l.reduce((a, v) => a + v[2], 0) / l.length; }
    if (!o.isole) { cx = borne(cx, tout[0] + w / 2 / (s * f), tout[2] - w / 2 / (s * f)); cy = borne(cy, tout[1] + h / 2 / (s * ec), tout[3] - h / 2 / (s * ec)); }
    const X = x => w / 2 + (x - cx) * f * s, Y = y => h / 2 - (y - cy) * s * ec, [c, g] = toile(w, h, k), vide = o.isole ? [0, 0] : [Math.max(0, Y(tout[3])), Math.max(0, h - Y(tout[1]))];   // dans une boîte plus haute que le fond, la carte flotte entre deux bandes vides
    g.lineJoin = g.lineCap = 'round';
    const memo = new Map(), traces = (p, m) => { const cl = p.c + m + (p.haut ? 'h' : ''); if (!memo.has(cl)) memo.set(cl, p.r.map(r => { const v = []; let a = 1e9, b = 1e9; for (const t of r) { const x = X(t[0]), y = Y(t[1]); if (Math.abs(x - a) + Math.abs(y - b) >= m) { v.push([x, y]); a = x; b = y; } } return v; }).filter(v => v.length > 2 && v.some(t => t[0] > -60 && t[0] < w + 60 && t[1] > -60 && t[1] < h + 60))); return memo.get(cl); };
    const chemin = (L, dy, m) => { const p = new Path2D(); for (const q of L) for (const r of traces(q, m || .8)) { r.forEach((t, i) => i ? p.lineTo(t[0], t[1] - dy) : p.moveTo(t[0], t[1] - dy)); p.closePath(); } return p; };
    const flanc = (L, ht) => { const p = new Path2D(); for (const q of L) for (const r of traces(q, .8)) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { let a = r[j], b = r[i]; if (a[0] > b[0]) [a, b] = [b, a]; p.moveTo(a[0], a[1] + .3); p.lineTo(b[0] + .3, b[1] + .3); p.lineTo(b[0] + .3, b[1] - ht); p.lineTo(a[0], a[1] - ht); p.closePath(); } return p; };
    const aire = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += X(r[j][0]) * Y(r[i][1]) - X(r[i][0]) * Y(r[j][1]); return Math.abs(a / 2); };
    /* Un îlot trop petit pour être gravé s'efface ; la bande de Gaza, jamais : elle est un peu agrandie pour rester visible, puis écartée de la Cisjordanie si elle la touche. */
    const enfler = (r, k) => { const e = emprise([r]), a = (e[0] + e[2]) / 2, b = (e[1] + e[3]) / 2; return r.map(t => [a + (t[0] - a) * k, b + (t[1] - b) * k]); };
    const palestine = R => { const [[, cis], ...l] = R.sort((a, b) => b[0] - a[0]); return [cis, ...l.map(q => { if (q[0] >= 70) return q[1]; const z = enfler(q[1], Math.min(o.isole ? 2.6 : 1.9, Math.sqrt(70 / q[0]))), touche = emprise([z])[2] + 4 / (s * f) - emprise([cis])[0]; return touche > 0 ? z.map(t => [t[0] - touche, t[1]]) : z; })]; };
    const hauts = C.pays.filter(p => leve.includes(p.c)).map(p => { const R = p.r.map(r => [aire(r), r]), gr = Math.max(...R.map(q => q[0])); return { ...p, haut: 1, r: p.c === 'PSX' ? palestine(R) : R.filter(q => q[0] >= Math.min(gr, 90)).map(q => q[1]) }; }), plats = C.pays.filter(p => !leve.includes(p.c));
    /* Un territoire disputé n'est hachuré et nommé que si son milieu visible échappe au fondu des bords. */
    const bord = o.fondu || [0, 0, 0, 0], disputeVu = p => traces(p, 1).some(r => { const [a, b, c1, d] = emprise([r]), x = (Math.max(a, 0) + Math.min(c1, w)) / 2, y = (Math.max(b, 0) + Math.min(d, h)) / 2; return c1 - a > 2.5 && d - b > 2.5 && x > bord[3] * .8 + 8 && x < w - bord[1] * .8 - 8 && y > vide[0] + bord[0] * .8 + 8 && y < h - vide[1] - bord[2] * .8 - 8; }), vus = o.isole ? [] : plats.filter(p => p.dispute && disputeVu(p));

    if (!o.isole) {
      const terre = chemin(C.pays, 0), rive = chemin(C.pays, 0, 2.2), [c2, g2] = toile(w, h, k); g2.lineJoin = 'round';
      g2.lineCap = 'round'; g2.strokeStyle = P.eau; g2.globalAlpha = .075; for (let l = 118; l > 2; l -= l > 56 ? 11 : 4.5) { g2.lineWidth = l; g2.stroke(rive); }
      g.drawImage(c2, 0, 0, w, h); g.fillStyle = P.terre; g.fill(terre); g.strokeStyle = P.cote; g.lineWidth = .9; g.stroke(terre);
      if (C.fleuves.length) { g.strokeStyle = P.fleuve; g.lineWidth = o.fleuve || 1.6; for (const q of C.fleuves) { g.beginPath(); q[1].forEach((t, i) => i ? g.lineTo(X(t[0]), Y(t[1])) : g.moveTo(X(t[0]), Y(t[1]))); g.stroke(); } }
    }

    /* Les noms d'abord : la gravure s'interrompt autour des lettres. */
    const boites = [...(o.pris || [])], reserves = [], textes = [], points = [], traits = [], T = { pays: 13, coeur: 18, ville: 16, ...o.corps }, police = (t, gras) => `${gras || 600} ${t}px Rajdhani, Bahnschrift, sans-serif`;
    const dedans = b => b[0] >= 5 && b[1] >= 5 + vide[0] && b[2] <= w - 5 && b[3] <= h - 5 - vide[1], croise = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1], cours = o.isole ? [] : C.fleuves.flatMap(q => q[1]);
    const eau = z => cours.some(t => { const x = X(t[0]), y = Y(t[1]) - H; return x > z[0] && x < z[2] && y > z[1] && y < z[3]; }), dansPays = (L, x, y) => L.some(p => traces(p, 2).some(r => dansAnneau(r, x, y))), calque = (...L) => { const [m, q] = toile(w, h, 1, true); for (const t of L) q.fill(t); const px = q.getImageData(0, 0, m.width, m.height).data, W = m.width, Q = m.height; return (x, y) => x >= 0 && y >= 0 && x < W && y < Q && px[((y | 0) * W + (x | 0)) * 4 + 3] > 127; };
    const jamais = () => false, surPlaque = hauts.length ? calque(chemin(hauts, H)) : jamais, derriere = hauts.length ? H > 0 ? calque(chemin(hauts, 0), flanc(hauts, H), chemin(hauts, H)) : surPlaque : jamais, surTerre = !o.isole && plats.length ? calque(chemin(plats, 0)) : jamais;   // un calque par question posée des milliers de fois : la réponse se lit au lieu de se calculer
    const grille = z => { const r = []; for (let a = 0; a <= 6; a++) for (const b of [0, .5, 1]) r.push([z[0] + 2 + (z[2] - z[0] - 4) * a / 6, z[1] + 2 + (z[3] - z[1] - 4) * b]); return r; }, libre = (z, soi) => dedans(z) && !boites.some(b => b !== soi && croise(b, z)), terres = z => { const l = grille(z); return l.filter(t => surTerre(...t)).length / l.length; };
    const passe = (x, y, a, b, z) => { for (let i = 1; i < 30; i++) { const u = i / 30, p = x + (a - x) * u, q = y + (b - y) * u; if (p > z[0] - 1 && p < z[2] + 1 && q > z[1] - 1 && q < z[3] + 1) return true; } return false; }, sens = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), coupe = (a, b, t) => { const c = [t[0], t[1]], d = [t[2], t[3]]; return sens(a, b, c) * sens(a, b, d) < 0 && sens(c, d, a) * sens(c, d, b) < 0; };
    /* Un nom posé à côté de son lieu, relié par un trait : au plus près, de préférence sur la mer, sans que le trait traverse un autre nom. l : largeur, e : demi-hauteur, soi : la boîte du point. */
    const disputes = C.pays.filter(p => p.dispute), PAS = [.15, .3, .45, .6, .75, .9], FIN = Array.from({ length: 30 }, (_, i) => (i + 1) / 31);
    const ecarter = (x, y, l, e, soi, plat, essai, chez) => {   // chez : le territoire du lieu ; le trait ne passe sur aucun autre territoire en relief, ni sur un territoire disputé, et il quitte le sien au plus court
      const autres = chez ? hauts.filter(p => !chez.includes(p)) : [], barres = disputes.filter(p => !(chez || []).includes(p) && !dansPays([p], x, y)), voisins = plat ? plats.filter(p => !chez.includes(p)) : [], siens = plat || !chez ? [] : chez;
      let m = null; for (const dir of [1, -1]) for (const dy of [0, -9, 9, -18, 18, -27, 27, -40, 40, -54, 54, -70, 70, -88, 88]) for (let d = 14; d < Math.min(w, 190); d += 4) {
        const a = x + dir * d, z = dir > 0 ? [a - 2, y + dy - e, a + l + 2, y + dy + e] : [a - l - 2, y + dy - e, a + 2, y + dy + e], cout = d + Math.abs(dy) * 1.2; if (z[0] < 5 || z[2] > w - 5 || m && cout >= m.n) break;
        const G1 = grille(z), chezSoi = siens.length && G1.every(t => dansPays(siens, t[0], t[1] + H)); if (!libre(z) || !chezSoi && G1.some(t => derriere(...t)) || boites.some(b => b !== soi && !(x > b[0] && x < b[2] && y > b[1] && y < b[3]) && passe(x, y, a - dir * 4, y + dy, b)) || plat && [.3, .5, .7, .9].some(u => derriere(x + (a - x) * u, y + dy * u)) || autres.length && FIN.some(u => dansPays(autres, x + (a - x) * u, y + dy * u + H)) || barres.length && !chezSoi && (FIN.some(u => dansPays(barres, x + (a - x) * u, y + dy * u)) || grille(z).some(t => dansPays(barres, ...t))) || traits.some(t => coupe([x, y], [a - dir * 4, y + dy], t) || passe(t[0], t[1], t[2], t[3], z))) continue;
        const sur = (L, h) => L.length ? PAS.filter(u => dansPays(L, x + (a - x) * u, y + dy * u + h)).length / PAS.length : 0, n = cout + 45 * (sur(autres, H * .5) + sur(autres, 0)) + (chezSoi ? 12 : 70 * terres(z) + 60 * sur(voisins, 0) + 60 * sur(siens, H)); if (!m || n < m.n) m = { n, a, dir, dy, z, x, y, chezSoi };
      }
      return m && !essai ? tirer(m) : m;
    }, tirer = m => { boites.push(m.z); if (m.chezSoi) reserves.push([m.z[0] + 4, m.z[1] + 5, m.z[2] - 4, m.z[3] - 5]); traits.push([m.x, m.y, m.a - m.dir * 4, m.y + m.dy]); return m; };
    /* La plaque qui porte un lieu. Un port tombe parfois en mer, car la côte est simplifiée : il monte avec la plaque la plus proche. */
    const cote = (r, x, y) => { let m = 9; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const a = r[j], b = r[i], u = b[0] - a[0], v = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * u + (y - a[1]) * v) / (u * u + v * v || 1))); m = Math.min(m, Math.hypot(x - a[0] - t * u, y - a[1] - t * v)); } return m; };
    const tenu = ([, x, y, type]) => { const l = hauts.filter(p => p.r.some(r => dansAnneau(r, x, y))); if (l.length || type > 2 || plats.some(p => p.r.some(r => dansAnneau(r, x, y)))) return l; const q = hauts.map(p => [Math.min(...p.r.map(r => cote(r, x, y))), p]).sort((a, b) => a[0] - b[0])[0]; return q && q[0] < .3 ? [q[1]] : []; };
    if (o.noms !== false) {
      const villes = (o.villes || C.villes.filter(toujours)).map(v => { const chez = tenu(v), haut = chez.length > 0; const x = X(v[1]), y = Y(v[2]); return { nom: v[4] || v[0], tot: v[5], chez, type: v[3], cap: v[3] === 1, haut, ou: [v[1], v[2]], x, y: y - (haut || derriere(x, y) ? H : 0) }; }).filter(v => v.x > 8 && v.y > 8 && v.x < w - 8 && v.y < h - 8);
      // Un lieu au sol que cache une plaque (Jérusalem, dans l'échancrure de la Cisjordanie) se lit à la hauteur de cette plaque, sinon il glisserait vers le sud.
      for (const v of villes) if (v.type !== 4) { points.push(v); boites.push(v.b = [v.x - 7, v.y - 7, v.x + 7, v.y + 7]); if (v.haut) reserves.push([v.x - 3, v.y - 3, v.x + 3, v.y + 3, 8]); }
      const aCote = (p, haut) => {   // un territoire trop petit pour porter son nom le reçoit à côté, relié par un trait
        const R = traces(p, 1).sort((a, b) => aireDe(b) - aireDe(a))[0]; if (!R) return false; const t = T.pays * (haut ? 1.05 : .96), esp = t * .14, nom = p.n.toUpperCase(), po = police(t, haut ? 700 : 600), dy = haut ? H : 0;
        g.font = po; g.letterSpacing = esp + 'px'; const l = g.measureText(nom).width; g.letterSpacing = '0px';
        /* Le trait part du cœur visible du territoire : un point franchement à l'intérieur, loin de ses bords et de toute plaque levée. Le milieu du contour ne convient pas : celui d'Israël tombe en Cisjordanie. */
        const e = emprise([R]), dedansP = [], n = 15; for (let i = 1; i < n; i++) for (let j = 1; j < n; j++) { const a = e[0] + (e[2] - e[0]) * i / n, b = e[1] + (e[3] - e[1]) * j / n; if (a < 8 || b - dy < 8 || a > w - 8 || b - dy > h - 8 || !dansAnneau(R, a, b) || !haut && derriere(a, b) || !libre([a - 4, b - dy - 4, a + 4, b - dy + 4])) continue; dedansP.push([Math.min(cote(R, a, b), ...(haut ? [] : hauts.flatMap(q => traces(q, 2)).map(r => cote(r, a, b + H)))), a, b - dy]); }
        dedansP.sort((a, b) => b[0] - a[0]); const fond = dedansP.length ? dedansP[0][0] : 0, choix = []; for (const q of dedansP) if (q[0] >= fond * .5 && choix.length < 7 && !choix.some(c => Math.hypot(c[1] - q[1], c[2] - q[2]) < fond * 1.2)) choix.push(q);
        let m = null; for (const [, a, b] of choix) { const q = ecarter(a, b, l, t * .62, null, !haut, true, [p]); if (q && (!m || q.n < m.n)) m = q; if (m && m.n < 26) break; } if (m && !haut && Math.abs(m.a - m.x) > 66) m = null; if (m) tirer(m);   // un voisin qu'il faudrait nommer de trop loin reste sans nom
        if (m) textes.push([nom, m.a, m.y + m.dy + t * .34, m.dir > 0 ? 'left' : 'right', po, haut ? P.lettre : P.voisin, esp, false]); return !!m;
      };
      const aireDe = r => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return Math.abs(a / 2); };
      const nommer = (p, haut, red = 1, mini = Math.max(.6, 10.5 / T.coeur), dessus) => {   // dessus : sur la plaque, ou pas du tout
        if (!p.n) return false; const e = emprise(p.r), t = (haut ? T.coeur : T.pays) * red, esp = t * .14, dy = haut ? H : 0, secours = () => haut ? !dessus && aCote(p, true) : p.nommer || p.dispute && (X(e[2]) - X(e[0]) > 9) ? aCote(p, false) : false; g.font = police(t, haut ? 700 : 600); g.letterSpacing = esp + 'px';
        const mots = p.n.toUpperCase().split(' '), formes = mots.length > 1 ? [[mots.join(' ')], [mots[0], mots.slice(1).join(' ')]] : [mots], x0 = Math.max(8, X(e[0])), x1 = Math.min(w - 8, X(e[2])), y0 = Math.max(8, Y(e[3])), y1 = Math.min(h - 8, Y(e[1])); if (x1 - x0 < 20 || y1 - y0 < 14) { g.letterSpacing = '0px'; return secours(); }
        let mieux = null; const R = traces(p, 3), [px, py, pas] = haut && red < .85 ? [2, 0, 26] : [5, 3, 16];   // sur une petite plaque, le nom se cherche plus finement
        for (const L of formes) {
          const l = Math.max(...L.map(m => g.measureText(m).width)), ht = L.length * t * 1.02;
          for (let iy = 1; iy < pas; iy++) for (let ix = 1; ix < pas; ix++) {
            const x = x0 + (x1 - x0) * ix / pas, y = y0 + (y1 - y0) * iy / pas - dy, b = [x - l / 2 - px, y - ht / 2 - py, x + l / 2 + px, y + ht / 2 + py]; if (!dedans(b) || boites.some(q => croise(q, b)) || traits.some(q => passe(...q, b))) continue;
            const loin = Math.hypot((x - (x0 + x1) / 2) / (x1 - x0), (y - (y0 + y1) / 2) / (y1 - y0)) * 3 + (L.length - 1) * .4; if (mieux && 10 - loin <= mieux[0]) continue;
            let n = 0; for (let a = 0; a <= 4; a++) for (let z = 0; z <= 2; z++) if (R.some(r => dansAnneau(r, b[0] + (b[2] - b[0]) * a / 4, b[1] + (b[3] - b[1]) * z / 2 + dy))) n++;
            if (n / 15 < (p.dispute ? .73 : haut ? 1 : .93)) continue; const note = n / 15 * 10 - (haut && eau(b) ? 2.5 : 0) - loin;
            if (!haut && [0, .14, .28, .42, .57, .71, .85, 1].some(a => [b[1] - 2, b[3] + 2].some(z => derriere(b[0] + (b[2] - b[0]) * a, z)))) continue;
            if (!mieux || note > mieux[0]) mieux = [note, x, y, L, b, ht];
          }
        }
        g.letterSpacing = '0px'; if (!mieux && haut && red > mini) return nommer(p, haut, Math.max(mini, red - .06), mini, dessus); if (!mieux) return secours(); const z = mieux[4]; boites.push(z); if (haut) reserves.push([z[0] + px + 3, z[1] + py + 3, z[2] - px - 3, z[3] - py - 3]);
        mieux[3].forEach((m, i) => textes.push([m, mieux[1] + esp / 2, mieux[2] - mieux[5] / 2 + t * (.82 + i * 1.02), 'center', police(t, haut ? 700 : 600), haut ? P.surPlaque : P.voisin, esp, haut])); return true;
      };
      /* Le nom d'un lieu, contre son point ; dedans : seulement si ce nom tient sur la plaque. */
      const situer = (v, dessus, red = 1) => {
        const { x, y, haut } = v, C1 = T.ville * red, esp = v.type === 4 ? C1 * .07 : 0, po = police(C1, v.type === 4 ? 600 : 700); g.font = po; g.letterSpacing = esp + 'px'; const l = g.measureText(v.nom).width, m = C1 * .33, e = C1 * .62, ici = COTE[v.nom]; g.letterSpacing = '0px';
        if (v.type === 4) { for (const dy of [0, -12, 12, -24, 24, -36, 36]) for (const dx of [0, -16, 16, -32, 32]) { const z = [x + dx - l / 2 - 3, y + dy - e, x + dx + l / 2 + 3, y + dy + e]; if (!libre(z) || !grille(z).every(t => haut ? surPlaque(...t) : !derriere(...t))) continue; boites.push(z); if (haut) reserves.push([z[0] + 4, z[1] + 5, z[2] - 4, z[3] - 5]); textes.push([v.nom, x + dx, y + dy + m, 'center', po, haut ? P.surPlaque : P.lettre, esp, haut]); return true; } return false; }
        const choix = [[x + 11, y + m, 'left', [x + 9, y - e, x + 13 + l, y + e]], [x - 11, y + m, 'right', [x - 13 - l, y - e, x - 9, y + e]], [x, y - 12, 'center', [x - l / 2 - 3, y - 12 - C1, x + l / 2 + 3, y - 9]], [x, y + 13 + C1 * .6, 'center', [x - l / 2 - 3, y + 9, x + l / 2 + 3, y + 16 + C1 * .7]]];
        let q = v.type === 3 ? null : choix.filter(q => libre(q[3], v.b) && !traits.some(t => passe(...t, q[3])) && grille(q[3]).every(t => haut ? surPlaque(...t) : !derriere(...t)) && (!haut || grille(q[3]).filter(t => dansPays(v.chez, t[0], t[1] + H)).length > 15)).sort((a, b) => eau(a[3]) - eau(b[3]) + (a === choix[ici] ? -2 : 0) - (b === choix[ici] ? -2 : 0))[0], dehors = !haut; if (!q && dessus) return false;
        if (!q) { const k = ecarter(x, y, l, e, v.b, false, false, v.chez) || !haut && ecarter(x, y, l, e, v.b, false, false, null); if (k) { textes.push([v.nom, k.a, y + k.dy + m, k.dir > 0 ? 'left' : 'right', po, k.chezSoi ? P.surPlaque : P.lettre, 0, !!k.chezSoi]); return true; } }
        if (!q) { const nette = z => { const n = grille(z).filter(t => derriere(...t)).length; return !n || n === 21; }; q = choix.find(q => libre(q[3], v.b) && nette(q[3]) && !traits.some(t => passe(...t, q[3]))); if (!q && red > .8) return situer(v, dessus, red - .1); if (!q && v.type) q = choix.find(q => libre(q[3], v.b) && !traits.some(t => passe(...t, q[3]))); dehors = !haut; }   // faute de place, le nom rapetisse ; à cheval sur un bord, seulement pour une capitale ; barré par un trait, jamais
        if (q) { boites.push(q[3]); if (!dehors) { const z = q[3]; reserves.push([z[0] + 4, z[1] + 5, z[2] - 4, z[3] - 5]); } textes.push([v.nom, q[0], q[1], q[2], po, dehors ? P.lettre : P.surPlaque, 0, !dehors]); } return !!q;
      };
      /* Sur chaque plaque, la capitale et le nom du pays tiennent ensemble si la place le permet ; sinon on garde, des deux ordres possibles, celui qui demande les traits les plus courts. */
      const L4 = [boites, reserves, textes, traits];
      const petit = Math.max(.6, 10.5 / T.coeur);
      villes.filter(v => v.tot).forEach(v => { if (situer(v)) v.mis = 1; });   // la région où se joue tout le conflit passe avant le nom du pays
      for (const p of hauts) {
        const m = L4.map(q => q.length), c = villes.filter(v => (v.type === 1 || v.type === 2) && !v.mis && v.chez.includes(p));
        const bien = c.length && [[1, .8], [.92, petit], [.8, petit]].some(([ville, nom]) => { if (c.every(v => situer(v, true, ville)) && nommer(p, true, 1, nom, true)) return true; L4.forEach((q, i) => { q.length = m[i]; }); return false; }); const chacun = () => c.every(v => situer(v)); let sinon = null; if (!bien && c.length) for (const f of [() => nommer(p, true) && chacun(), () => chacun() && nommer(p, true)]) { const ok = f(), long = traits.slice(m[3]).reduce((n, t) => n + Math.hypot(t[2] - t[0], t[3] - t[1]), 0); if (ok && (!sinon || long < sinon.long)) sinon = { long, l: L4.map((q, i) => q.slice(m[i])) }; L4.forEach((q, i) => { q.length = m[i]; }); }
        if (sinon) L4.forEach((q, i) => { q.push(...sinon.l[i]); }); if (bien || sinon) c.forEach(v => { v.mis = 1; }); else nommer(p, true);
      }
      const tour = v => ({ 3: 0, 0: 1, 4: 3 }[v.type] ?? 2); villes.filter(v => !v.mis).sort((a, b) => tour(a) - tour(b)).forEach(v => { if (situer(v) || v.type === 4) return; points.splice(points.indexOf(v), 1); boites.splice(boites.indexOf(v.b), 1); const k = reserves.findIndex(z => z[4] === 8 && z[0] === v.x - 3 && z[1] === v.y - 3); if (k >= 0) reserves.splice(k, 1); });   // les lieux dont parle le texte, puis les capitales, puis les régions
      const grand = p => { const e = emprise(p.r); return (e[2] - e[0]) * (e[3] - e[1]); }; if (!o.isole) { plats.filter(p => p.nommer).forEach(p => nommer(p, false)); vus.forEach(p => nommer(p, false)); plats.filter(p => !p.dispute && !p.nommer).sort((a, b) => grand(b) - grand(a)).slice(0, o.voisins === undefined ? 9 : o.voisins).forEach(p => nommer(p, false)); }
    }
    c.dispute = vus.length > 0;   // la légende ne parle de hachures que si l'image en montre

    /* L'ombre est un voile uni : les hachures ne disent qu'une chose, un territoire disputé. */
    if (hauts.length && H > 0 && o.ombre !== 0) { g.save(); g.shadowColor = P.ombre + (P.voile > .5 ? 'd9' : '66'); g.shadowBlur = Math.max(10, H * 2.6) * k; g.shadowOffsetX = (6000 + H * .5) * k; g.shadowOffsetY = H * 1.1 * k; g.translate(-6000, 0); g.fillStyle = '#000'; g.fill(chemin(hauts, 0, 1.5)); g.restore(); }
    if (vus.length) { const q = chemin(vus, 0); g.fillStyle = trames(g, P.hachure, 2.6, k); g.fill(q); g.setLineDash([4, 3]); g.strokeStyle = P.voisin; g.lineWidth = 1; g.stroke(q); g.setLineDash([]); }

    if (hauts.length) {
      if (H > 0) {
        g.fillStyle = P.encre === '#1B211F' ? meler(P.tranche, P.dessus, .42) : P.tranche; g.fill(chemin(hauts, 0)); g.fill(flanc(hauts, H));
      }
      const dessus = chemin(hauts, H), zz = emprise(hauts.flatMap(q => traces(q, .8))), jour = g.createLinearGradient(zz[0], zz[1] - H, zz[0] + (zz[2] - zz[0]) * .35, zz[3]); jour.addColorStop(0, meler(P.dessus, '#ffffff', .14)); jour.addColorStop(.55, P.dessus); jour.addColorStop(1, meler(P.dessus, P.taille, .15)); g.fillStyle = jour; g.fill(dessus);
      const [m, gm] = toile(w, h, 1); gm.fillStyle = '#000'; gm.fill(dessus); const px = gm.getImageData(0, 0, m.width, m.height).data, W = m.width, Q = m.height, R = new Float32Array(W * Q); for (let i = 0; i < R.length; i++) R[i] = px[i * 4 + 3] / 255;
      const r1 = Math.max(1, Math.round(Math.min(w, h) * .006)), r2 = Math.max(3, Math.round(Math.min(w, h) * .04)), F1 = flou(R, W, Q, r1), F2 = flou(R, W, Q, r2), im = gm.createImageData(W, Q), rgb = n => parseInt(P.taille.slice(n, n + 2), 16), T0 = [rgb(1), rgb(3), rgb(5)];
      for (let y = 1; y < Q - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (!R[i]) continue; const v = (F1[i + W + 1] - F1[i - W - 1]) * r1 * .5 + (F2[i + W + 1] - F2[i - W - 1]) * r2 * .17, a = Math.min(.5, Math.abs(v)), q = i * 4; im.data[q] = v > 0 ? 255 : T0[0]; im.data[q + 1] = v > 0 ? 250 : T0[1]; im.data[q + 2] = v > 0 ? 235 : T0[2]; im.data[q + 3] = a * 255; }
      gm.putImageData(im, 0, 0); g.save(); g.clip(dessus); g.drawImage(m, 0, 0, w, h); g.restore();
      if (C.fleuves.length && !o.isole) { g.save(); g.clip(dessus); for (const [col, l] of [[P.dessus, (o.fleuve || 1.6) + 3], [P.fleuveHaut, (o.fleuve || 1.6) + .4]]) { g.strokeStyle = col; g.lineWidth = l; for (const q of C.fleuves) { g.beginPath(); q[1].forEach((t, i) => i ? g.lineTo(X(t[0]), Y(t[1]) - H) : g.moveTo(X(t[0]), Y(t[1]) - H)); g.stroke(); } } g.restore(); }
      const fin = o.isole && Math.min(w, h) < 120 ? .55 : 1; g.strokeStyle = P.rainure; g.lineWidth = 1.5 * fin; g.globalAlpha = .8; g.save(); g.clip(dessus); g.stroke(dessus); g.restore(); g.globalAlpha = 1;
    }
    /* Les bords s'effacent : l'image se fond dans la page sans dessiner de rectangle. */
    if (o.fondu) { g.globalCompositeOperation = 'destination-in'; const z = o.fondu; for (const [a, b, c1, d, t] of [[0, 0, w, 0, w], [0, 0, 0, h, h]]) { const q = g.createLinearGradient(a, b, c1, d), n = c1 ? [z[3], z[1]] : [z[0], z[2]], r = c1 ? [0, 0] : vide; for (let i = 0; i <= 8; i++) { const u = i / 8, e = u * u * (3 - 2 * u); if (n[0]) q.addColorStop(Math.min(.5, (r[0] + n[0] * u) / t), `rgba(0,0,0,${e})`); if (n[1]) q.addColorStop(Math.max(.5, 1 - (r[1] + n[1] * u) / t), `rgba(0,0,0,${e})`); } if (!n[0]) q.addColorStop(0, '#000'); if (!n[1]) q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(0, 0, w, h); } g.globalCompositeOperation = 'source-over'; }
    for (const [x, y, a, b] of traits) for (const [col, l] of [[P.papier, 3.4], [P.lettre, 1.1]]) { g.strokeStyle = col; g.lineWidth = l; g.beginPath(); g.moveTo(x, y); g.lineTo(a, b); g.stroke(); }
    for (const v of points) { const a = 4.4, disque = (r, col) => { g.beginPath(); g.arc(v.x, v.y, r, 0, 7); g.fillStyle = col; g.fill(); }, fd = v.haut ? P.dessus : P.terre; if (v.type === 3) { for (const [r, col] of [[7.4, P.papier], [5, P.lettre], [2.2, P.papier]]) { g.fillStyle = col; g.beginPath(); g.moveTo(v.x - r, v.y); g.lineTo(v.x, v.y - r); g.lineTo(v.x + r, v.y); g.lineTo(v.x, v.y + r); g.closePath(); g.fill(); } continue; } disque(v.cap ? a + 2.6 : a * .72 + 2, fd); disque(v.cap ? a : a * .72, v.haut ? P.surPlaque : P.lettre); if (v.cap) disque(a * .38, fd); }
    for (const [t, x, y, al, po, col, esp, haut] of textes) { g.font = po; g.textAlign = al; g.letterSpacing = esp + 'px'; g.lineWidth = 3.2; g.strokeStyle = haut ? P.dessus : P.terre; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); g.letterSpacing = '0px'; }
    return c;
  };
  /* Largeur d'un pays pour une hauteur donnée : une plaque étroite (Gaza, Taïwan) ne prend pas la place d'une large. */
  D.forme = (id, leve) => { const C = D.cartes[id]; if (!C) return 1.6; const e = emprise(C.pays.filter(p => leve ? leve.includes(p.c) : p.coeur).flatMap(p => p.r)); return (e[2] - e[0]) * Math.cos((e[1] + e[3]) / 2 * Math.PI / 180) / (e[3] - e[1]); };
  D.connait = (id, code) => { const C = D.cartes[id], p = C && C.pays.find(p => p.c === code); if (!p) return false; const e = emprise(p.r), b = C.b; return e[0] > b[0] + .05 && e[1] > b[1] + .05 && e[2] < b[2] - .05 && e[3] < b[3] - .05; };

  /* ---------- LES FIGURES : des traits qui se lisent sans légende ---------- */
  /* Un trait plein, coudé à angle vif et taillé en biais à son extrémité. */
  function trait(g, pts, e, col, fin) {
    g.strokeStyle = g.fillStyle = col; g.lineWidth = e; g.lineJoin = 'miter'; g.lineCap = 'butt'; g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.stroke();
    if (fin) { const [x, y] = pts[pts.length - 1], a = e / 2 + (fin === 2 ? 7 : 0); g.beginPath(); g.moveTo(x - .5, y - a); g.lineTo(x + a * 1.15, y); g.lineTo(x - .5, y + a); g.closePath(); g.fill(); }
  }
  const EPAIS = [20, 11, 5];
  /* Les scénarios : des chemins qui partent d'aujourd'hui. Plus le trait est épais, plus le scénario est probable. lignes : [{ y, k }] ; k va de 0 (le plus probable) à 2. */
  D.chemins = function (w, h, lignes, o) {
    const [c, g] = toile(w, h, o.k || 2), x = 9, R = 16, y0 = lignes[0].y, X = w - 16, col = o.cols[0]; g.strokeStyle = g.fillStyle = col; g.lineCap = 'round';
    lignes.forEach((l, i) => { const e = [3, 2, 1.3][l.k], a = [7, 6, 6][l.k]; g.globalAlpha = [1, .85, .7][l.k]; g.lineWidth = e; g.beginPath(); g.moveTo(x, y0); if (i) { g.lineTo(x, l.y - R); g.quadraticCurveTo(x, l.y, x + R, l.y); } g.lineTo(X - a - 4, l.y); g.stroke(); g.globalAlpha = 1; g.lineWidth = 1.8; g.beginPath(); g.arc(X, l.y, a, 0, 7); g.stroke(); if (l.k < 2) { g.beginPath(); g.arc(X, l.y, l.k ? 2.6 : a, 0, 7); g.fill(); } });
    g.beginPath(); g.arc(x, y0, 4.5, 0, 7); g.fill(); return c;
  };
  /* Les causes : autant de traits, partis de chaque ligne, qui se rejoignent et débouchent sur la clé de lecture. ys : départs ; yc : arrivée. */
  D.faisceau = function (w, h, ys, yc, o) {
    if (!ys.length) return null;
    const [c, g] = toile(w, h, o.k || 2), X = w - 15, col = o.cols[0]; g.strokeStyle = g.fillStyle = col; g.lineCap = 'round';
    for (const y of ys) { const q = g.createLinearGradient(0, 0, X, 0); q.addColorStop(0, col + '55'); q.addColorStop(1, col); g.strokeStyle = q; g.lineWidth = 1.7; g.beginPath(); g.moveTo(6, y); g.bezierCurveTo(X * .55, y, X * .45, yc, X, yc); g.stroke(); g.beginPath(); g.arc(4, y, 2.8, 0, 7); g.fill(); }
    g.beginPath(); g.arc(X, yc, 5.5, 0, 7); g.fill(); g.globalAlpha = .35; g.strokeStyle = col; g.lineWidth = 1.5; g.beginPath(); g.arc(X, yc, 11, 0, 7); g.stroke(); g.globalAlpha = 1; return c;
  };
  /* Le calendrier des points à surveiller : une bande gravée par point, sur les mois qu'il cite. l : [{ y, de, a }], en millisecondes. */
  D.calendrier = function (w, h, l, P, k) {
    if (!l.length) return null;
    const [c, g] = toile(w, h, k || 2), j0 = new Date(Math.min(...l.map(q => q.de))), j1 = new Date(Math.max(...l.map(q => q.a))), mois = []; for (let y = j0.getUTCFullYear(), m = j0.getUTCMonth(); ; m++) { const t = Date.UTC(y, m, 1); mois.push(t); if (!(t < +j1) || mois.length > 600) break; }
    const t0 = mois[0], t1 = mois[mois.length - 1], X = t => 1 + (t - t0) / (t1 - t0) * (w - 2); g.font = '600 15px Rajdhani, Bahnschrift, sans-serif'; g.textBaseline = 'top'; const large = (w - 2) / (mois.length - 1), saut = large > 44 ? 1 : Math.ceil(86 / large), place = large * saut;   // une échéance lointaine serre les mois : on n'en nomme alors qu'un sur quelques-uns
    mois.forEach((t, i) => { if (large < 9 && i % saut) return; g.strokeStyle = P.eau; g.lineWidth = 1; g.beginPath(); g.moveTo(X(t), i % saut ? 22 : 0); g.lineTo(X(t), h); g.stroke(); if (i < mois.length - 1) { if (i % saut) return; const d = new Date(t), n = d.toLocaleDateString('fr-FR', { month: saut < 2 && place > 74 ? 'long' : 'short', timeZone: 'UTC' }) + (saut > 1 || place > 104 && (!i || !d.getUTCMonth()) ? ' ' + d.getUTCFullYear() : ''); g.fillStyle = P.encre; if (t < t1 && X(t) + 7 + g.measureText(n).width < w) g.fillText(n, X(t) + 7, 0); } });
    g.fillStyle = P.accent; for (const q of l) { g.beginPath(); g.roundRect(X(q.de), q.y - 6, Math.max(10, X(q.a) - X(q.de)), 10, 5); g.fill(); } return c;
  };
  /* Des barres qui partent du même bord. l : [{ y, v }]. */
  D.barres = function (w, h, l, P, k) { const [c, g] = toile(w, h, k || 2), m = Math.max(1, ...l.map(q => q.v)); for (const q of l) { const L = Math.max(3, q.v / m * w); g.fillStyle = P.accent; g.beginPath(); g.roundRect(0, q.y - 5, L, 10, 5); g.fill(); } return c; };
  /* Les dates, à leur place sur une règle à l'échelle du temps. ys : hauteur de chaque ligne de texte. */
  D.regle = function (w, h, dates, ys, P, k) {
    if (!dates.length) return null;
    const [c, g] = toile(w, h, k || 2), X = w - 20; g.strokeStyle = P.eau; g.lineWidth = 2; g.beginPath(); g.moveTo(X, ys[0]); g.lineTo(X, ys[ys.length - 1]); g.stroke(); g.textBaseline = 'middle'; g.textAlign = 'right'; g.font = '600 19px Rajdhani, Bahnschrift, sans-serif'; let an = '';
    dates.forEach((d, i) => { g.fillStyle = P.papier; g.beginPath(); g.arc(X, ys[i], 8, 0, 7); g.fill(); g.fillStyle = P.accent; g.beginPath(); g.arc(X, ys[i], d.slice(0, 4) === an ? 3.6 : 5.4, 0, 7); g.fill(); if (d.slice(0, 4) !== an) { an = d.slice(0, 4); g.fillStyle = P.encre; g.fillText(an, X - 16, ys[i] + 1); } }); return c;
  };
  /* Le niveau de confiance : trois feuilles superposées, pleines autant que l'analyse est sûre. */
  D.degre = mot => ({ __proto__: null, faible: 1, moyen: 2, moyenne: 2, 'élevé': 3, 'élevée': 3 }[String(mot || '').trim().toLowerCase()] || 0);
  D.confiance = function (mot, P, k) { const n = D.degre(mot); if (!n) return null; const [c, g] = toile(40, 26, k || 3); for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(6 + i * 13, 13, 4.6, 0, 7); g.lineWidth = 1.6; g.fillStyle = g.strokeStyle = i < n ? P.accent : P.eau; if (i < n) g.fill(); g.stroke(); } return c; };
  D.aplat = col => { const [c, g] = toile(4, 4, 1); g.fillStyle = col; g.fillRect(0, 0, 4, 4); return c; };
})();
