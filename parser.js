/*
 * Lecture du planning Excel (classeur ExcelJS) -> { names, days, data }
 * data[nom][AAAA-MM-JJ] = { type, label, text, gardeVeille }
 *
 * Le type est déduit d'abord du texte de la case, puis de sa couleur de fond.
 */
(function (root) {
  const TYPES = {
    LONG:           { label: 'Long',                 short: 'Long',     bg: '#a4c2f4', fg: '#14243f', work: true },
    AMBU:           { label: 'Ambulatoire',          short: 'Ambu',     bg: '#ffe599', fg: '#3d3000', work: true },
    REPOS:          { label: 'Repos',                short: 'Repos',    bg: '#b6d7a8', fg: '#1d3a12' },
    WEEKEND:        { label: 'Week-end libre',       short: '',         bg: '#fce5cd', fg: '#5a3a1a' },
    REPOS_GARDE:    { label: 'Repos de garde',       short: 'R. garde', bg: '#d93025', fg: '#ffffff' },
    GARDE_SAMEDI:   { label: 'Garde du samedi',      short: 'Garde',    bg: '#ff9900', fg: '#2e1a00', work: true, garde: true },
    GARDE_DIMANCHE: { label: 'Garde du dimanche',    short: 'Garde',    bg: '#fbbc04', fg: '#2e2200', work: true, garde: true },
    GARDE_FERIE:    { label: 'Garde jour férié',     short: 'Garde',    bg: '#fbbc04', fg: '#2e2200', work: true, garde: true },
    SAMEDI_MATIN:   { label: 'Samedi matin (sans garde)', short: 'Sam. mat.', bg: '#f9cb9c', fg: '#4a2a08', work: true },
    REUNION:        { label: 'Réunion',              short: 'Réunion',  bg: '#ea9999', fg: '#3f0d0d', work: true },
    SEMINAIRE:      { label: 'Séminaire',            short: 'Sémin.',   bg: '#ea9999', fg: '#3f0d0d', work: true },
    SEMINAIRE_DEMI: { label: 'Séminaire (demi-journée)', short: 'Sémin. ½', bg: '#f4cccc', fg: '#3f0d0d', work: true },
    CONGE:          { label: 'Congé',                short: 'Congé',    bg: '#e94fd0', fg: '#ffffff' },
    AUTRE:          { label: 'Autre',                short: '?',        bg: '#e0e0e0', fg: '#222222' },
  };

  // Couleurs de fond utilisées dans le fichier Excel
  const COLORS = [
    ['A4C2F4', 'LONG'], ['FFE599', 'AMBU'], ['B6D7A8', 'REPOS'], ['FCE5CD', 'WEEKEND'],
    ['FF0000', 'REPOS_GARDE'], ['FF00FF', 'CONGE'], ['FF9900', 'GARDE_SAMEDI'],
    ['FBBC04', 'GARDE_DIMANCHE'], ['EA9999', 'SEMINAIRE'], ['F9CB9C', 'SAMEDI_MATIN'],
    ['F4CCCC', 'SEMINAIRE_DEMI'],
  ];
  // Couleurs du thème (Google Sheets) pour les cases colorées « par thème »
  const THEME = ['FFFFFF', '000000', 'FFFFFF', '000000', '4285F4', 'EA4335', 'FBBC04', '34A853', 'FF6D01', '46BDC6'];

  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();

  function fromText(t) {
    if (!t) return null;
    if (t.includes('repos') && t.includes('garde')) return 'REPOS_GARDE';
    if (t.includes('samedi') && t.includes('garde')) return 'GARDE_SAMEDI';
    if (t.includes('samedi')) return 'SAMEDI_MATIN';
    if (t.includes('dimanche')) return 'GARDE_DIMANCHE';
    if (t.includes('ferie')) return 'GARDE_FERIE';
    if (t.includes('garde')) return 'GARDE_DIMANCHE';
    if (t.includes('long')) return 'LONG';
    if (t.includes('ambu')) return 'AMBU';
    if (t.includes('reunion')) return 'REUNION';
    if (t.includes('seminaire')) return 'SEMINAIRE';
    if (t === 'matin' || t.includes('apres-midi') || t.includes('apres midi')) return 'SEMINAIRE_DEMI';
    if (t.includes('conge') || t.includes('vacance')) return 'CONGE';
    if (t.includes('repos')) return 'REPOS';
    return null;
  }

  function hexToRgb(h) { return [0, 2, 4].map((i) => parseInt(h.substr(i, 2), 16)); }

  function fillHex(cell) {
    const f = cell.fill;
    if (!f || f.type !== 'pattern' || !f.pattern || f.pattern === 'none') return null;
    const c = f.fgColor || {};
    if (c.argb) return c.argb.slice(-6).toUpperCase();
    if (typeof c.theme === 'number' && THEME[c.theme]) return THEME[c.theme];
    return null;
  }

  function fromColor(hex) {
    if (!hex) return null;
    const [r, g, b] = hexToRgb(hex);
    let best = null, bestD = Infinity;
    for (const [h, type] of COLORS) {
      const [r2, g2, b2] = hexToRgb(h);
      const d = Math.hypot(r - r2, g - g2, b - b2);
      if (d < bestD) { bestD = d; best = type; }
    }
    return bestD <= 45 ? best : null;
  }

  function cellText(cell) {
    const v = cell.value;
    if (v == null) return '';
    if (typeof v === 'object') {
      if (v.richText) return v.richText.map((p) => p.text).join('');
      if (v.text) return String(v.text);
      if (v.result != null) return String(v.result);
    }
    return String(v).trim();
  }

  function cellDate(cell) {
    let v = cell.value;
    if (v && typeof v === 'object' && v.result != null) v = v.result;
    if (v instanceof Date && !isNaN(v)) return new Date(Date.UTC(v.getUTCFullYear(), v.getUTCMonth(), v.getUTCDate()));
    if (typeof v === 'number' && v > 40000 && v < 60000) return new Date(Date.UTC(1899, 11, 30) + v * 864e5);
    return null;
  }

  const iso = (d) => d.toISOString().slice(0, 10);
  const DAY = 864e5;

  function parse(workbook) {
    const data = {};
    const names = [];
    const days = new Set();
    let maxDate = null;

    workbook.eachSheet((ws) => {
      let cols = {}; // n° de colonne -> date ISO de l'en-tête courant
      ws.eachRow({ includeEmpty: false }, (row) => {
        // Ligne d'en-tête : contient des dates
        const found = {};
        row.eachCell({ includeEmpty: false }, (cell, col) => {
          let d = cellDate(cell);
          if (!d) return;
          // Corrige une année erronée (ex. janvier 2026 au lieu de 2027)
          while (maxDate && d < maxDate - 7 * DAY) d = new Date(Date.UTC(d.getUTCFullYear() + 1, d.getUTCMonth(), d.getUTCDate()));
          if (!maxDate || d > maxDate) maxDate = d;
          found[col] = iso(d);
        });
        if (Object.keys(found).length >= 2) { cols = found; return; }

        // Ligne d'un interne : nom en colonne A
        const name = cellText(row.getCell(1));
        if (!name || !Object.keys(cols).length) return;
        if (!data[name]) { data[name] = {}; names.push(name); }
        for (const [col, date] of Object.entries(cols)) {
          const cell = row.getCell(Number(col));
          const text = cellText(cell);
          const type = fromText(norm(text)) || fromColor(fillHex(cell)) || (text ? 'AUTRE' : null);
          if (!type) continue;
          let label = TYPES[type].label;
          if (type === 'SEMINAIRE_DEMI') label = norm(text).startsWith('apres') ? 'Séminaire (après-midi)' : 'Séminaire (matin)';
          if (type === 'AUTRE') label = text;
          data[name][date] = { type, label, text, gardeVeille: false };
          days.add(date);
        }
      });
    });

    // Un repos de garde implique une garde la veille (en plus de l'activité du jour)
    for (const name of names) {
      for (const [date, e] of Object.entries(data[name])) {
        if (e.type !== 'REPOS_GARDE') continue;
        const prev = data[name][iso(new Date(Date.parse(date) - DAY))];
        if (prev && !TYPES[prev.type].garde) prev.gardeVeille = true;
      }
    }

    return { names, days: [...days].sort(), data };
  }

  const api = { TYPES, parse };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PlanningParser = api;
})(this);
