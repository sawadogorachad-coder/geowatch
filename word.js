/* ==========================================================================
   GéoWatch — FICHIER WORD
   Un vrai .docx, fabriqué dans le navigateur à partir de la feuille affichée : mêmes pages, mêmes
   cartes, même police de titres (elle voyage dans le fichier), et un texte qui se corrige normalement.
   Principe : on relève la place de chaque bloc à l'écran, puis on la redonne à Word par des
   interlignes exacts, des tableaux sans bordure et des images placées derrière le texte.
   Chargé seulement au premier clic sur « Word ».
   ========================================================================== */
(function () {
  'use strict';
  const MG = 52, HT = 28, tw = p => Math.round(p * 15), emu = p => Math.round(p * 9525);   // un pixel vaut 15 vingtièmes de point
  const x = t => String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const hexa = c => { const m = /rgba?\(([\d.]+)[, ]+([\d.]+)[, ]+([\d.]+)(?:[,/ ]+([\d.]+))?/.exec(c); return !m || m[4] === '0' ? '' : [1, 2, 3].map(k => Math.round(+m[k]).toString(16).padStart(2, '0')).join('').toUpperCase(); };
  const CLES = ['5B1D7A40-3C92-4E6F-A817-0D94C2E6B351', '8E40F6C3-71AD-4B28-9D5E-C37A10F2864B'], NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"', TETE = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';

  /* ---------- ARCHIVE ZIP, sans compression : les images sont déjà compressées ---------- */
  const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  const crc = d => { let c = 0xFFFFFFFF; for (let i = 0; i < d.length; i++) c = TABLE[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(l) {
    const enc = new TextEncoder(), corps = [], index = []; let pos = 0;
    for (const [nom, d0] of l) {
      const n = enc.encode(nom), d = typeof d0 === 'string' ? enc.encode(d0) : d0, c = crc(d), a = new DataView(new ArrayBuffer(30)), b = new DataView(new ArrayBuffer(46));
      a.setUint32(0, 0x04034b50, true); a.setUint16(4, 20, true); a.setUint16(6, 0x800, true); a.setUint16(12, 0x21, true); a.setUint32(14, c, true); a.setUint32(18, d.length, true); a.setUint32(22, d.length, true); a.setUint16(26, n.length, true);
      b.setUint32(0, 0x02014b50, true); b.setUint16(4, 20, true); b.setUint16(6, 20, true); b.setUint16(8, 0x800, true); b.setUint16(14, 0x21, true); b.setUint32(16, c, true); b.setUint32(20, d.length, true); b.setUint32(24, d.length, true); b.setUint16(28, n.length, true); b.setUint32(42, pos, true);
      corps.push(new Uint8Array(a.buffer), n, d); index.push(new Uint8Array(b.buffer), n); pos += 30 + n.length + d.length;
    }
    const t = index.reduce((s, y) => s + y.length, 0), e = new DataView(new ArrayBuffer(22)); e.setUint32(0, 0x06054b50, true); e.setUint16(8, l.length, true); e.setUint16(10, l.length, true); e.setUint32(12, t, true); e.setUint32(16, pos, true);
    return new Blob([...corps, ...index, new Uint8Array(e.buffer)], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }
  const octets = src => { const b = atob(src.slice(src.indexOf(',') + 1)), d = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) d[i] = b.charCodeAt(i); return d; };
  /* Word n'accepte une police embarquée que brouillée par une clé écrite à côté d'elle. */
  const brouiller = (d, cle) => { const h = cle.replace(/-/g, ''), k = Array.from({ length: 16 }, (_, i) => parseInt(h.substr(i * 2, 2), 16)), o = d.slice(); for (let i = 0; i < 32; i++) o[i] ^= k[15 - i % 16]; return o; };

  /* f : la feuille, déjà affichée à sa taille réelle. Rend le fichier. */
  window.GWWord = async function (f, titre) {
    const medias = new Map(), liens = new Map(), fichiers = []; let num = 0, E = null;
    const police = async n => { const r = await fetch('polices/' + n); if (!r.ok) throw new Error(n); return new Uint8Array(await r.arrayBuffer()); }, polices = await Promise.all(['Rajdhani-600.ttf', 'Rajdhani-700.ttf'].map(police)).catch(() => null);
    const media = src => { if (!medias.has(src)) { const n = 'image' + (medias.size + 1) + '.png'; medias.set(src, 'm' + (medias.size + 1)); fichiers.push(['word/media/' + n, octets(src)]); } return medias.get(src); };
    const lien = u => { if (!liens.has(u)) liens.set(u, 'h' + (liens.size + 1)); return liens.get(u); };
    const boite = el => { const r = el.getBoundingClientRect(), p = E.page; return { h: r.top - p.top, b: r.bottom - p.top, g: r.left - p.left, d: r.right - p.left, l: r.width, t: r.height }; };

    /* ---------- LE TEXTE ---------- */
    /* Un texte qui fait face à un dessin (dates, causes, points à surveiller) garde les mêmes lignes qu'à l'écran, sans quoi le dessin se décalerait. */
    function lignes(n, t) {
      if (!n.parentNode.closest('.date,.cause,.guet')) return [t]; const r = document.createRange(), l = []; let haut = null, m; const mots = /\S+\s*/g;
      while ((m = mots.exec(n.data))) { r.setStart(n, m.index); r.setEnd(n, m.index + 1); const y = r.getBoundingClientRect().top; if (haut === null || y > haut + 4) { l.push(''); haut = y; } l[l.length - 1] += m[0].replace(/[\t\r\n ]+/g, ' '); }
      return l.length > 1 ? l.map((q, i) => i < l.length - 1 ? q.replace(/ $/, '') : q) : [t];
    }
    function bouts(n) {
      let s = '';
      for (const c of n.childNodes) {
        if (c.nodeType === 3) {
          const t = c.data.replace(/[\t\r\n ]+/g, ' '); if (!t || t === ' ' && !s && !c.previousSibling) continue; const cs = getComputedStyle(n), p = +cs.fontWeight, raj = /^"?Rajdhani/.test(cs.fontFamily), nom = raj ? (p >= 700 ? 'Rajdhani' : 'Rajdhani SemiBold') : p >= 600 && p < 700 ? 'Segoe UI Semibold' : 'Segoe UI', gras = p >= 700, esp = parseFloat(cs.letterSpacing) || 0;
          s += `<w:r><w:rPr><w:rFonts w:ascii="${nom}" w:hAnsi="${nom}" w:cs="${nom}" w:eastAsia="${nom}"/>${gras ? '<w:b/>' : ''}${cs.fontStyle === 'italic' ? '<w:i/>' : ''}<w:color w:val="${hexa(cs.color) || '000000'}"/>${esp ? `<w:spacing w:val="${tw(esp)}"/>` : ''}<w:sz w:val="${Math.round(parseFloat(cs.fontSize) * 1.5)}"/><w:szCs w:val="${Math.round(parseFloat(cs.fontSize) * 1.5)}"/></w:rPr>${lignes(c, t).map(q => `<w:t xml:space="preserve">${x(q)}</w:t>`).join('<w:br/>')}</w:r>`;
        } else if (c.nodeType === 1) {
          if (c.tagName === 'BR') { if (c.nextSibling) s += '<w:r><w:br/></w:r>'; } else if (c.tagName === 'IMG' || getComputedStyle(c).display === 'none') continue;
          else if (c.tagName === 'A' && /^https?:/.test(c.href)) s += `<w:hyperlink r:id="${lien(c.href)}" w:history="1">${bouts(c)}</w:hyperlink>`; else s += bouts(c);
        }
      }
      return s;
    }
    function paragraphe(el, avant, retrait) {
      const cs = getComputedStyle(el), h = /^H([1-3])$/.exec(el.tagName), al = { right: 'right', end: 'right', center: 'center' }[cs.textAlign];
      return `<w:p><w:pPr>${h ? `<w:pStyle w:val="Titre${h[1]}"/>` : ''}<w:spacing w:before="${Math.max(0, tw(avant))}" w:after="0" w:line="${tw(parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.4)}" w:lineRule="exact"/>${retrait > 1 ? `<w:ind w:left="${tw(retrait)}"/>` : ''}${al ? `<w:jc w:val="${al}"/>` : ''}</w:pPr>${bouts(el)}</w:p>`;
    }
    const BLOC = /^(P|H[1-6]|DIV|SECTION|UL|OL|LI|HEADER|FOOTER)$/, estTexte = el => ![...el.children].some(c => BLOC.test(c.tagName)) && el.textContent.trim();

    /* ---------- LES IMAGES : placées derrière le texte, par rapport au paragraphe qui les porte ---------- */
    const image = (src, b, y, alt) => { const id = ++num, r = media(src); return `<w:r><w:drawing><wp:anchor distT="0" distB="0" distL="0" distR="0" simplePos="0" relativeHeight="${251658240 + id * 1024}" behindDoc="1" locked="0" layoutInCell="1" allowOverlap="1"><wp:simplePos x="0" y="0"/><wp:positionH relativeFrom="page"><wp:posOffset>${emu(b.g)}</wp:posOffset></wp:positionH><wp:positionV relativeFrom="paragraph"><wp:posOffset>${emu(b.h - y)}</wp:posOffset></wp:positionV><wp:extent cx="${emu(b.l)}" cy="${emu(b.t)}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:wrapNone/><wp:docPr id="${id}" name="Image ${id}" descr="${x(alt || '')}"/><wp:cNvGraphicFramePr/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="${id}" name="Image ${id}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${r}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${emu(b.l)}" cy="${emu(b.t)}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing></w:r>`; };
    /* Une cale : un paragraphe vide, haut du blanc mesuré à l'écran, qui porte les images du bloc suivant. */
    function cale(haut, saut) {
      const y = E.y, g = Math.max(1.34, haut - y), im = E.attente.map(i => image(i.src, i.b, y, i.alt)).join(''); E.attente = []; E.y = y + g;
      E.s.push(`<w:p><w:pPr>${saut ? '<w:pageBreakBefore/>' : ''}<w:spacing w:before="0" w:after="0" w:line="${Math.max(20, tw(g))}" w:lineRule="exact"/><w:rPr><w:sz w:val="2"/></w:rPr></w:pPr>${im}</w:p>`); E.table = false;
    }
    const garder = el => { const src = el.getAttribute('src') || ''; if (src.startsWith('data:image/png')) E.attente.push({ src, b: boite(el), alt: el.alt }); };

    /* ---------- LES COLONNES : un tableau sans bordure, un seul par rangée ---------- */
    function cellule(el, haut, gauche) { let y = haut, s = ''; (function lire(n) { if (estTexte(n) && BLOC.test(n.tagName)) { const b = boite(n); s += paragraphe(n, b.h - y, b.g - gauche); y = b.b; return; } for (const c of n.children) { if (c.tagName === 'IMG' || getComputedStyle(c).display === 'none') continue; if (BLOC.test(c.tagName)) lire(c); } })(el); return s || '<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="20" w:lineRule="exact"/></w:pPr></w:p>'; }
    function tableau(t) {
      t.querySelectorAll('img').forEach(garder); const b = boite(t); cale(b.h); const cs = getComputedStyle(t), fil = parseFloat(cs.borderTopWidth) ? hexa(cs.borderTopColor) : '', rangs = [];
      for (const c of t.children) { if (getComputedStyle(c).position === 'absolute') continue; const q = boite(c), r = rangs[rangs.length - 1]; if (r && q.g > r[r.length - 1].q.g + 2) r.push({ c, q }); else rangs.push([{ c, q }]); } if (!rangs.length) return;
      const cols = rangs[0], larg = cols.map((c, i) => tw((i < cols.length - 1 ? cols[i + 1].q.g : b.d) - c.q.g)), jeu = cols.map((c, i) => i < cols.length - 1 ? Math.max(0, tw(cols[i + 1].q.g - c.q.d - 4)) : 0);
      let y = E.y; const lignes = rangs.map((r, n) => { const bas = n < rangs.length - 1 ? Math.min(...rangs[n + 1].map(c => c.q.h)) : b.b, s = `<w:tr><w:trPr><w:cantSplit/><w:trHeight w:val="${tw(bas - y)}" w:hRule="atLeast"/></w:trPr>${larg.map((l, i) => `<w:tc><w:tcPr><w:tcW w:w="${l}" w:type="dxa"/>${fil && !n ? `<w:tcBorders><w:top w:val="single" w:sz="6" w:space="0" w:color="${fil}"/></w:tcBorders>` : ''}<w:tcMar><w:right w:w="${jeu[i]}" w:type="dxa"/></w:tcMar></w:tcPr>${r[i] ? cellule(r[i].c, y, r[i].q.g) : cellule(document.createElement('div'), y)}</w:tc>`).join('')}</w:tr>`; y = bas; return s; }).join('');
      E.s.push(`<w:tbl><w:tblPr><w:tblW w:w="${larg.reduce((a, l) => a + l, 0)}" w:type="dxa"/><w:tblInd w:w="${tw(cols[0].q.g - MG)}" w:type="dxa"/><w:tblLayout w:type="fixed"/><w:tblCellMar><w:left w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar></w:tblPr><w:tblGrid>${larg.map(l => `<w:gridCol w:w="${l}"/>`).join('')}</w:tblGrid>${lignes}</w:tbl>`); E.y = b.b; E.table = true;
    }
    function suite(n) {
      for (const c of n.children) {
        const cs = getComputedStyle(c); if (cs.display === 'none') continue;
        if (c.tagName === 'IMG') garder(c); else if (c.classList.contains('t')) tableau(c);
        else if (BLOC.test(c.tagName) && estTexte(c)) { c.querySelectorAll('img').forEach(garder); const b = boite(c); if (E.attente.length) cale(b.h); E.s.push(paragraphe(c, b.h - E.y, b.g - MG)); E.y = b.b; E.table = false; }
        else { const fond = hexa(cs.backgroundColor); if (fond) E.attente.push({ src: window.GWDessin.aplat('#' + fond).toDataURL(), b: boite(c), alt: '' }); suite(c); }
      }
    }
    const corps = [...f.querySelectorAll('.page')].map((p, i) => { E = { page: p.getBoundingClientRect(), y: HT, s: [], attente: [] }; cale(HT + 1.34, i > 0); suite(p); if (E.attente.length || E.table) cale(E.y + 1.34); return E.s.join(''); }).join('');

    /* ---------- LES PIÈCES DU FICHIER ---------- */
    const papier = hexa(getComputedStyle(f.querySelector('.page')).backgroundColor) || 'FFFFFF', p0 = document.createElement('i'); p0.textContent = titre; const T = x(p0.textContent), n = polices ? polices.length : 0;
    const doc = `${TETE}<w:document ${NS}><w:background w:color="${papier}"/><w:body>${corps}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${tw(HT)}" w:right="${tw(MG) - 12}" w:bottom="${tw(14)}" w:left="${tw(MG)}" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>`;
    const styles = `${TETE}<w:styles ${NS}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Segoe UI" w:hAnsi="Segoe UI" w:cs="Segoe UI" w:eastAsia="Segoe UI"/><w:kern w:val="2"/><w:sz w:val="21"/><w:szCs w:val="21"/><w:lang w:val="fr-FR" w:eastAsia="fr-FR" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:widowControl w:val="0"/><w:spacing w:before="0" w:after="0"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${[1, 2, 3].map(k => `<w:style w:type="paragraph" w:styleId="Titre${k}"><w:name w:val="heading ${k}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:outlineLvl w:val="${k - 1}"/></w:pPr><w:rPr><w:rFonts w:ascii="Rajdhani SemiBold" w:hAnsi="Rajdhani SemiBold" w:cs="Rajdhani SemiBold"/></w:rPr></w:style>`).join('')}</w:styles>`;
    const reglages = `${TETE}<w:settings ${NS}>${n ? '<w:embedTrueTypeFonts/>' : ''}<w:displayBackgroundShape/><w:defaultTabStop w:val="708"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat><w:themeFontLang w:val="fr-FR"/></w:settings>`;
    const table = `${TETE}<w:fonts ${NS}>${n ? `<w:font w:name="Rajdhani SemiBold"><w:altName w:val="Rajdhani"/><w:charset w:val="00"/><w:family w:val="auto"/><w:pitch w:val="variable"/><w:embedRegular r:id="f1" w:fontKey="{${CLES[0]}}"/></w:font><w:font w:name="Rajdhani"><w:charset w:val="00"/><w:family w:val="auto"/><w:pitch w:val="variable"/><w:embedBold r:id="f2" w:fontKey="{${CLES[1]}}"/></w:font>` : ''}<w:font w:name="Segoe UI"><w:charset w:val="00"/><w:family w:val="swiss"/><w:pitch w:val="variable"/></w:font></w:fonts>`;
    const rels = l => `${TETE}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${l.map(([id, t, c, ext]) => `<Relationship Id="${id}" Type="${t.startsWith('http') ? t : REL + t}" Target="${x(c)}"${ext ? ' TargetMode="External"' : ''}/>`).join('')}</Relationships>`;
    return zip([
      ['[Content_Types].xml', `${TETE}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="odttf" ContentType="application/vnd.openxmlformats-officedocument.obfuscatedFont"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/fontTable.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.fontTable+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`],
      ['_rels/.rels', rels([['r1', 'officeDocument', 'word/document.xml'], ['r2', 'http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties', 'docProps/core.xml']])],
      ['docProps/core.xml', `${TETE}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${T}</dc:title><dc:creator>GéoWatch</dc:creator><dc:language>fr-FR</dc:language></cp:coreProperties>`],
      ['word/document.xml', doc], ['word/styles.xml', styles], ['word/settings.xml', reglages], ['word/fontTable.xml', table],
      ['word/_rels/document.xml.rels', rels([['s1', 'styles', 'styles.xml'], ['s2', 'settings', 'settings.xml'], ['s3', 'fontTable', 'fontTable.xml'], ...[...medias.values()].map((id, i) => [id, 'image', `media/image${i + 1}.png`]), ...[...liens].map(([u, id]) => [id, 'hyperlink', u, 1])])],
      ...(n ? [['word/_rels/fontTable.xml.rels', rels([['f1', 'font', 'fonts/font1.odttf'], ['f2', 'font', 'fonts/font2.odttf']])], ...polices.map((d, i) => [`word/fonts/font${i + 1}.odttf`, brouiller(d, CLES[i])])] : []), ...fichiers]);
  };
})();
