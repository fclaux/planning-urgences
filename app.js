(function () {
  const { TYPES, parse } = window.PlanningParser;
  const DAY = 864e5;
  // Google Sheet du planning (partagé « Tous les utilisateurs disposant du lien : lecteur »)
  const SHEET_ID = '1lOqGkYUcEz__S4lN_yYr6M7-RDnqdXuEUVMjvkAeVBg';
  const SHEET_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=xlsx`;
  const DATA_CACHE = 'planning-donnees';
  const DATA_KEY = 'planning-sheet.xlsx';
  const MOON = '<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M6.8 1.2A4 4 0 1 0 8.8 7.6 3.3 3.3 0 0 1 6.8 1.2Z" fill="#ffd27a"/></svg>';
  const NO_EVENT = new Set(['REPOS', 'WEEKEND']);
  const VTIMEZONE_PARIS = [
    'BEGIN:VTIMEZONE', 'TZID:Europe/Paris',
    'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
    'END:VTIMEZONE',
  ];

  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } },
  };

  const $app = document.getElementById('app');
  const S = { plan: null, view: 'perso', me: null, month: null, sel: null, teamDate: null };

  // ---------- Dates ----------
  const pad = (n) => String(n).padStart(2, '0');
  const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const addDays = (iso, n) => new Date(Date.parse(iso) + n * DAY).toISOString().slice(0, 10);
  const dow = (iso) => (new Date(Date.parse(iso)).getUTCDay() + 6) % 7; // 0 = lundi
  const fmt = (iso, opts) => new Date(Date.parse(iso)).toLocaleDateString('fr-FR', { timeZone: 'UTC', ...opts });
  const longDate = (iso) => fmt(iso, { weekday: 'long', day: 'numeric', month: 'long' });
  const shortDate = (iso) => fmt(iso, { weekday: 'short', day: 'numeric', month: 'short' });
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const first = () => S.plan.days[0];
  const last = () => S.plan.days[S.plan.days.length - 1];
  const clampDate = (iso) => (iso < first() ? first() : iso > last() ? last() : iso);
  const months = () => [...new Set(S.plan.days.map((d) => d.slice(0, 7)))];

  const entry = (name, iso) => S.plan.data[name] && S.plan.data[name][iso];
  const isGarde = (e) => e && (TYPES[e.type].garde || e.gardeVeille);

  // ---------- Pastilles ----------
  function pill(e, short) {
    if (!e) return '<span class="pill" style="background:var(--line)">—</span>';
    const t = TYPES[e.type];
    const txt = short ? (t.short || e.label) : e.label;
    let h = `<span class="pill" style="background:${t.bg};color:${t.fg}">${esc(txt)}</span>`;
    if (e.gardeVeille) h += '<span class="pill garde">+ garde</span>';
    return h;
  }

  // ---------- Vue perso ----------
  function namesBar() {
    return `<div class="names" role="group" aria-label="Choisir un interne">${S.plan.names
      .map((n) => `<button data-name="${esc(n)}" aria-pressed="${n === S.me}">${esc(n)}</button>`).join('')}</div>`;
  }

  function nextGarde(name, from) {
    for (const d of S.plan.days) if (d >= from && isGarde(entry(name, d))) return d;
    return null;
  }

  function renderPerso() {
    if (!S.me) {
      $app.innerHTML = `<p class="hello">Bienvenue&nbsp;!</p><p class="lead">Choisis ton prénom pour afficher ton planning.</p>${namesBar()}`;
      return;
    }
    const today = todayISO();
    const t = clampDate(today);
    const ng = nextGarde(S.me, today);
    const inRange = today >= first() && today <= last();

    const cards = `
      <div class="cards">
        <div class="card"><div class="k">${inRange ? "Aujourd'hui" : 'Premier jour'}</div><div class="v">${pill(entry(S.me, t))}</div><div class="d">${shortDate(t)}</div></div>
        <div class="card"><div class="k">Demain</div><div class="v">${pill(entry(S.me, addDays(t, 1)))}</div><div class="d">${shortDate(addDays(t, 1))}</div></div>
        <div class="card next"><div class="k">Prochaine garde</div>${ng
          ? `<div class="v">${esc(TYPES[entry(S.me, ng).type].garde ? entry(S.me, ng).label : 'Garde (nuit)')}</div><div class="d">${shortDate(ng)}</div>`
          : '<div class="v">Aucune</div>'}</div>
      </div>`;

    const ms = months();
    const mi = ms.indexOf(S.month);
    const [y, m] = S.month.split('-').map(Number);
    const firstDay = `${S.month}-01`;
    const nDays = new Date(Date.UTC(y, m, 0)).getUTCDate();
    let cells = ['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d) => `<div class="dow">${d}</div>`).join('');
    for (let i = 0; i < dow(firstDay); i++) cells += '<div class="day empty"></div>';
    for (let i = 1; i <= nDays; i++) {
      const iso = `${S.month}-${pad(i)}`;
      const e = entry(S.me, iso);
      const cls = ['day'];
      if (iso === today) cls.push('today');
      if (iso === S.sel) cls.push('sel');
      if (!e) {
        cells += `<div class="${cls.join(' ')} out"><span class="n">${i}</span></div>`;
        continue;
      }
      const ty = TYPES[e.type];
      cells += `<button class="${cls.join(' ')}" data-date="${iso}" style="background:${ty.bg};color:${ty.fg}" aria-label="${longDate(iso)} : ${esc(e.label)}${e.gardeVeille ? ' + garde' : ''}">
        <span class="n">${i}</span><span class="l">${esc(ty.short || '')}</span>${e.gardeVeille ? `<span class="g">${MOON}</span>` : ''}</button>`;
    }

    let detail = '';
    const se = S.sel && entry(S.me, S.sel);
    if (se) {
      const notes = [];
      if (se.gardeVeille) notes.push('Garde le soir / la nuit, repos de garde le lendemain.');
      if (se.type === 'REPOS_GARDE') notes.push('Repos de sécurité après la garde de la veille.');
      if (se.type === 'AUTRE' && se.text) notes.push(`Texte de la case : « ${esc(se.text)} »`);
      detail = `<div class="detail"><div class="date">${longDate(S.sel)}</div><div class="row">${pill(se)}</div>${notes.map((n) => `<div class="note">${n}</div>`).join('')}</div>`;
    }

    const usedTypes = new Set(Object.values(S.plan.data).flatMap((p) => Object.values(p).map((e) => e.type)));
    const legend = `<details class="legend"><summary>Légende</summary><ul>${Object.entries(TYPES)
      .filter(([k]) => usedTypes.has(k) && k !== 'AUTRE')
      .map(([, t]) => `<li><span class="sw" style="background:${t.bg}"></span>${t.label}</li>`).join('')}
      <li><span class="sw" style="background:var(--night)">${MOON}</span>Garde le soir (repos le lendemain)</li></ul></details>`;

    $app.innerHTML = `
      <p class="hello">Bonjour ${esc(S.me)}</p>
      <p class="lead">Ton planning aux Urgences, de novembre à avril.</p>
      ${namesBar()}
      ${cards}
      <div class="panel">
      <div class="monthbar">
        <button class="iconbtn" data-month="-1" ${mi <= 0 ? 'disabled' : ''} aria-label="Mois précédent">‹</button>
        <strong>${fmt(firstDay, { month: 'long', year: 'numeric' })}</strong>
        <button class="iconbtn" data-month="1" ${mi >= ms.length - 1 ? 'disabled' : ''} aria-label="Mois suivant">›</button>
      </div>
      <div class="cal">${cells}</div>
      ${detail}
      </div>
      <div class="actions">
        <button class="btn" id="ics">Ajouter à mon agenda</button>
      </div>
      <p class="fine">Télécharge un fichier .ics à ouvrir sur ton téléphone (iPhone : il s'ajoute au Calendrier ; Android : ouvre-le avec Google Agenda). Si le planning change, supprime les anciens événements avant de réimporter.</p>
      ${legend}`;
  }

  // ---------- Vue équipe ----------
  function renderEquipe() {
    const d = S.teamDate;
    const today = todayISO();
    const rows = S.plan.names.map((n) => {
      const e = entry(n, d);
      return `<div class="r ${n === S.me ? 'me' : ''}"><span class="nm">${esc(n)}</span><span class="pills">${pill(e)}</span></div>`;
    }).join('');

    const gardeTonight = S.plan.names.filter((n) => isGarde(entry(n, d)));
    const off = S.plan.names.filter((n) => { const e = entry(n, d); return e && e.type === 'CONGE'; });

    // Semaine (lundi -> dimanche) contenant la date
    const monday = addDays(d, -dow(d));
    const week = [...Array(7)].map((_, i) => addDays(monday, i));
    const head = week.map((w) => `<th class="${w === today ? 'today' : ''}">${S.plan.days.includes(w)
      ? `<button class="dbtn" data-goto="${w}" aria-label="${longDate(w)}">${fmt(w, { weekday: 'short' })}<br>${fmt(w, { day: 'numeric' })}</button>`
      : `${fmt(w, { weekday: 'short' })}<br>${fmt(w, { day: 'numeric' })}`}</th>`).join('');
    const body = S.plan.names.map((n) => `<tr class="${n === S.me ? 'me' : ''}"><td class="nm">${esc(n)}</td>${week.map((w) => {
      const e = entry(n, w);
      if (!e) return '<td class="c"></td>';
      const t = TYPES[e.type];
      return `<td class="c"><span class="${e.gardeVeille ? 'gv' : ''}" style="background:${t.bg};color:${t.fg}" title="${esc(e.label)}">${esc(t.short || 'WE')}</span></td>`;
    }).join('')}</tr>`).join('');

    $app.innerHTML = `
      <p class="hello">L'équipe</p>
      <p class="lead">Qui fait quoi, jour par jour.</p>
      <div class="datebar">
        <button class="iconbtn" data-day="-1" ${d <= first() ? 'disabled' : ''} aria-label="Jour précédent">‹</button>
        <strong>${longDate(d)}</strong>
        <button class="iconbtn" data-day="1" ${d >= last() ? 'disabled' : ''} aria-label="Jour suivant">›</button>
      </div>
      <div class="actions" style="justify-content:center;margin-top:8px">
        <button class="btn ghost" data-day="today">Aujourd'hui</button>
        <input type="date" id="pick" value="${d}" min="${first()}" max="${last()}" class="btn ghost" aria-label="Choisir une date">
      </div>
      <div class="callout"><b>De garde :</b> ${gardeTonight.length ? gardeTonight.map(esc).join(', ') : 'personne'}${off.length ? ` · <b>En congé :</b> ${off.map(esc).join(', ')}` : ''}</div>
      <div class="team">${rows}</div>
      <div class="weekbar">
        <button class="iconbtn" data-day="-7" ${monday <= first() ? 'disabled' : ''} aria-label="Semaine précédente">‹</button>
        <h2>Semaine du ${fmt(monday, { day: 'numeric', month: 'long' })}</h2>
        <button class="iconbtn" data-day="7" ${week[6] >= last() ? 'disabled' : ''} aria-label="Semaine suivante">›</button>
      </div>
      <div class="scroll"><table><thead><tr><th class="nm"></th>${head}</tr></thead><tbody>${body}</tbody></table></div>
      <p class="fine">+G = garde le soir, repos de garde le lendemain. Touche un jour pour l'afficher en haut.</p>`;
  }

  // ---------- Export agenda ----------
  function exportICS(name) {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Planning Urgences//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      `X-WR-CALNAME:Urgences – ${name}`, 'X-WR-TIMEZONE:Europe/Paris', ...VTIMEZONE_PARIS];
    const ics = (s) => s.replace(/[\\,;]/g, (c) => '\\' + c);
    const dt = (d, hm) => `DTSTART;TZID=Europe/Paris:${d.replace(/-/g, '')}T${hm}00`;
    const dtEnd = (d, hm) => `DTEND;TZID=Europe/Paris:${d.replace(/-/g, '')}T${hm}00`;

    for (const [d, e] of Object.entries(S.plan.data[name]).sort()) {
      const t = TYPES[e.type];
      const next = addDays(d, 1);
      let summary = e.label, when, desc = '';
      if (t.garde) {
        // Garde de week-end / férié : 24 h
        when = [dt(d, '0830'), dtEnd(next, '0830')];
        desc = 'Garde de 24 h, de 8h30 à 8h30 le lendemain.';
      } else if (e.gardeVeille) {
        // Journée suivie d'une garde jusqu'au lendemain 8h30
        summary = t.work ? `${e.label} + garde` : 'Garde';
        when = [dt(d, t.work ? '0830' : '1830'), dtEnd(next, '0830')];
        desc = t.work ? `${e.label} de 8h30 à 18h30, puis garde jusqu'au lendemain 8h30.` : "Garde jusqu'au lendemain 8h30.";
      } else if (NO_EVENT.has(e.type)) {
        continue;
      } else if (e.type === 'SAMEDI_MATIN') {
        when = [dt(d, '0830'), dtEnd(d, '1230')];
      } else if (t.work && e.type !== 'SEMINAIRE_DEMI') {
        when = [dt(d, '0830'), dtEnd(d, '1830')];
      }
      const timing = when || [`DTSTART;VALUE=DATE:${d.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${next.replace(/-/g, '')}`];
      lines.push('BEGIN:VEVENT', `UID:${d}-${name.replace(/\W/g, '')}@planning-urgences`, `DTSTAMP:${stamp}`,
        ...timing, `SUMMARY:${ics(summary)}`, ...(desc ? [`DESCRIPTION:${ics(desc)}`] : []),
        `TRANSP:${when ? 'OPAQUE' : 'TRANSPARENT'}`, 'END:VEVENT');
    }
    lines.push('END:VCALENDAR');
    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `planning-urgences-${name}.ics`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  // ---------- Rendu & événements ----------
  function render() {
    document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-selected', b.dataset.view === S.view));
    ({ perso: renderPerso, equipe: renderEquipe })[S.view]();
  }

  document.querySelector('.tabs').addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-view]');
    if (!b || !S.plan) return;
    S.view = b.dataset.view;
    render();
  });

  $app.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.name) {
      S.me = b.dataset.name; store.set('me', S.me);
      const u = new URL(location.href); u.searchParams.set('nom', S.me); history.replaceState(null, '', u);
    } else if (b.dataset.month) {
      const ms = months();
      S.month = ms[ms.indexOf(S.month) + Number(b.dataset.month)] || S.month;
      S.sel = null;
    } else if (b.dataset.date) {
      S.sel = S.sel === b.dataset.date ? null : b.dataset.date;
    } else if (b.dataset.day) {
      S.teamDate = b.dataset.day === 'today' ? clampDate(todayISO()) : clampDate(addDays(S.teamDate, Number(b.dataset.day)));
    } else if (b.dataset.goto) {
      S.teamDate = clampDate(b.dataset.goto);
    } else if (b.id === 'ics') {
      exportICS(S.me); return;
    } else return;
    render();
  });

  $app.addEventListener('change', (ev) => {
    if (ev.target.id === 'pick' && ev.target.value) { S.teamDate = clampDate(ev.target.value); render(); }
  });

  function setPlan(plan, sourceText) {
    if (!plan.names.length || !plan.days.length) throw new Error('Aucun planning reconnu dans ce fichier.');
    S.plan = plan;
    const params = new URLSearchParams(location.search);
    const urlName = params.get('nom');
    if (['perso', 'equipe'].includes(params.get('vue'))) S.view = params.get('vue');
    const saved = urlName || store.get('me');
    S.me = plan.names.find((n) => n.toLowerCase() === String(saved || '').toLowerCase()) || null;
    const t = clampDate(todayISO());
    S.month = t.slice(0, 7);
    S.sel = t;
    S.teamDate = t;
    document.getElementById('source').textContent = sourceText;
    render();
  }

  function showError(msg) {
    $app.innerHTML = `<p class="status err">${esc(msg)}</p>`;
  }

  async function loadBuffer(buf) {
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buf);
    return parse(wb);
  }

  const when = (t) => new Date(t).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });

  // Télécharge le Google Sheet (format xlsx, couleurs comprises)
  async function fetchSheet() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(SHEET_URL, { cache: 'no-store', signal: ctrl.signal });
      if (!res.ok) {
        const e = new Error(`Google Sheets a répondu ${res.status}.`);
        e.denied = [401, 403, 404].includes(res.status);
        throw e;
      }
      return await res.arrayBuffer();
    } finally {
      clearTimeout(timer);
    }
  }

  async function saveCopy(buf) {
    try {
      const c = await caches.open(DATA_CACHE);
      await c.put(DATA_KEY, new Response(buf, { headers: { 'X-Saved': String(Date.now()) } }));
    } catch (e) { /* stockage indisponible : tant pis */ }
  }

  async function readCopy() {
    try {
      const res = await (await caches.open(DATA_CACHE)).match(DATA_KEY);
      if (!res) return null;
      return { buf: await res.arrayBuffer(), saved: Number(res.headers.get('X-Saved')) || null };
    } catch (e) { return null; }
  }

  async function init() {
    let err;
    try {
      const buf = await fetchSheet();
      const plan = await loadBuffer(buf);
      if (!plan.names.length) throw new Error('Aucun interne trouvé dans le Google Sheet.');
      await saveCopy(buf); // seulement une version lisible remplace la copie enregistrée
      setPlan(plan, `Planning à jour (Google Sheets), chargé le ${when(Date.now())}.`);
      return;
    } catch (e) {
      err = e;
    }
    const copy = await readCopy();
    if (copy) {
      try {
        setPlan(await loadBuffer(copy.buf),
          `Google Sheets inaccessible : dernière version enregistrée${copy.saved ? ` le ${when(copy.saved)}` : ''}.`);
        return;
      } catch (e) { /* copie illisible */ }
    }
    if (err && err.denied) showError("Le Google Sheet du planning n'est plus accessible : il doit être partagé en « Tous les utilisateurs disposant du lien : lecteur ».");
    else if (!navigator.onLine) showError('Pas de réseau et aucun planning enregistré sur cet appareil. Ouvre la page une fois avec une connexion.');
    else showError('Impossible de charger le planning : ' + ((err && err.message) || err));
  }

  const $offline = document.getElementById('offline');
  const updateOnline = () => { $offline.hidden = navigator.onLine; };
  window.addEventListener('online', updateOnline);
  window.addEventListener('offline', updateOnline);
  updateOnline();

  document.getElementById('file').addEventListener('change', async (ev) => {
    const f = ev.target.files[0];
    if (!f) return;
    try {
      setPlan(await loadBuffer(await f.arrayBuffer()), `Aperçu local du fichier « ${f.name} » (les autres ne le voient pas). Recharge la page pour revenir au planning officiel.`);
    } catch (e) {
      showError('Fichier illisible : ' + (e.message || e));
    }
    ev.target.value = '';
  });

  init();
})();
