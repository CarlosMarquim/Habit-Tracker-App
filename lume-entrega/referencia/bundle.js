/* @ds-bundle: {"format":4,"namespace":"Lume","components":[{"name":"Flame"},{"name":"FireHeader"},{"name":"MilestoneMoment"},{"name":"Button"},{"name":"GlassTabBar"},{"name":"Fab"},{"name":"HabitCheck"},{"name":"HabitRow"},{"name":"HabitGrid"},{"name":"DaySheet"},{"name":"AgendaBlock"},{"name":"DurationSheet"},{"name":"TaskRow"},{"name":"Toast"},{"name":"Sheet"},{"name":"ProgressBar"},{"name":"Card"},{"name":"Icon"},{"name":"TextField"},{"name":"CodeInput"},{"name":"SegmentedControl"},{"name":"IconPicker"},{"name":"ConfirmDialog"},{"name":"Stepper"},{"name":"DateField"},{"name":"ListRow"},{"name":"Banner"},{"name":"Skeleton"},{"name":"ListGroup"},{"name":"Calendar"},{"name":"ChipGroup"},{"name":"Switch"},{"name":"ColorSwatches"},{"name":"PeriodNav"},{"name":"WeekStrip"},{"name":"ScreenHeader"},{"name":"EmptyState"},{"name":"SideNav"},{"name":"AmbientLight"}]} */
(function () {
  var React = window.React;
  var h = React.createElement;
  var seq = 0;
  function useUid(p) { var r = React.useRef(null); if (r.current === null) { seq += 1; r.current = p + seq; } return r.current; }
  function cx() { return Array.prototype.filter.call(arguments, Boolean).join(' '); }

  /* ---------- Regras do fogo ---------- */
  /* Com 3 hábitos ou mais, o dia acende se faltar no máximo 1. Com 1 ou 2, é preciso fazer todos. */
  function fireNeed(total) { return total >= 3 ? total - 1 : total; }
  function fireMissing(done, total) { return Math.max(fireNeed(total) - done, 0); }

  /* ---------- Ícones (traço 1.8, herdam currentColor) ---------- */
  var ICONS = {
    hoje: [['path', { d: 'M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5.5h-5V20H5a1 1 0 0 1-1-1z' }]],
    tarefas: [['circle', { cx: 12, cy: 12, r: 9 }], ['path', { d: 'm8 12.3 2.7 2.7L16 9.6' }]],
    habitos: [['rect', { x: 4, y: 4, width: 7, height: 7, rx: 2 }], ['rect', { x: 13, y: 4, width: 7, height: 7, rx: 2 }], ['rect', { x: 4, y: 13, width: 7, height: 7, rx: 2 }], ['rect', { x: 13, y: 13, width: 7, height: 7, rx: 2 }]],
    agenda: [['rect', { x: 3.5, y: 5, width: 17, height: 15.5, rx: 3.5 }], ['path', { d: 'M3.5 10h17M8 3v4M16 3v4' }]],
    metas: [['circle', { cx: 12, cy: 12, r: 9 }], ['circle', { cx: 12, cy: 12, r: 5 }], ['circle', { cx: 12, cy: 12, r: 1.2 }]],
    mais: [['path', { d: 'M12 5v14M5 12h14' }]],
    menos: [['path', { d: 'M5 12h14' }]],
    ajustes: [['circle', { cx: 12, cy: 12, r: 3 }], ['path', { d: 'M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1' }]],
    check: [['path', { d: 'm5.5 12.5 4.2 4.2L18.5 8' }]],
    gelo: [['path', { d: 'M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M9.5 4.5 12 7l2.5-2.5M9.5 19.5 12 17l2.5 2.5' }]],
    fogo: [['path', { d: 'M12 3c.8 3.2 4.6 5 5.6 9 1 4.4-1.8 8.5-5.6 8.5s-6.5-3.4-5.7-7.4c.4-2 1.8-3 2.2-5 1.1 1.2 1.5 2.4 1.3 3.7C11.6 10 12.6 6.5 12 3z' }]],
    livro: [['path', { d: 'M4 5.5c2.7-.9 5.4-.6 8 1.2 2.6-1.8 5.3-2.1 8-1.2V19c-2.7-.9-5.4-.6-8 1.2-2.6-1.8-5.3-2.1-8-1.2z' }], ['path', { d: 'M12 6.7v13.5' }]],
    codigo: [['path', { d: 'm8.5 8-4 4 4 4M15.5 8l4 4-4 4M13.3 5.5l-2.6 13' }]],
    corrida: [['circle', { cx: 15, cy: 4.8, r: 1.8 }], ['path', { d: 'm7 21 3.2-5.2 3 2.2V22M6 11.5l3-3.3 4 .8 2 3.5h3.5M10.2 15.8 12 9' }]],
    agua: [['path', { d: 'M12 3.5s6 6.4 6 10.6a6 6 0 0 1-12 0c0-4.2 6-10.6 6-10.6z' }]],
    lua: [['path', { d: 'M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z' }]],
    idioma: [['path', { d: 'M4 6h9M8.5 4v2M6 6c.5 3 2.5 5.5 5.5 7M11 6c-.7 3.5-3 6.5-6.5 8M13 20l4-9 4 9M14.3 17h5.4' }]],
    lixo: [['path', { d: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13' }]],
    cadeado: [['rect', { x: 5, y: 10.5, width: 14, height: 10, rx: 2.5 }], ['path', { d: 'M8 10.5V8a4 4 0 0 1 8 0v2.5' }]],
    relogio: [['circle', { cx: 12, cy: 12, r: 8.5 }], ['path', { d: 'M12 7.5V12l3 2' }]],
    seta: [['path', { d: 'm9.5 6 6 6-6 6' }]],
    voltar: [['path', { d: 'm14.5 6-6 6 6 6' }]],
    fechar: [['path', { d: 'M6.5 6.5l11 11M17.5 6.5l-11 11' }]],
    'halter': [['path', { d: 'M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10' }]],
    'prato': [['path', { d: 'M7 3v7a2 2 0 0 0 4 0V3M9 3v18M17 21V3c-2.5 1.5-3 5-3 9h3' }]],
    'vela': [['path', { d: 'M9 11h6v10H9zM12 11V9M12 3c2 2.2 2 4.2 0 4.6C10 7.2 10 5.2 12 3z' }]],
    'sol': [['path', { d: 'M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2' }]],
    'coracao': [['path', { d: 'M12 20S4 15 4 9.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15 12 20 12 20z' }]],
    'pena': [['path', { d: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3' }]],
    'compartilhar': [['path', { d: 'M12 15V4M8 7.5 12 3.5l4 4M6 11H5v9h14v-9h-1' }]],
    'adicionar-tela': [['path', { d: 'M8 4h8a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4zM12 8.5v7M8.5 12h7' }]],
    'semrede': [['path', { d: 'M3 3l18 18M7 18h9M5 15a4 4 0 0 1 1.5-7M10 6.2A6 6 0 0 1 17.5 10a4 4 0 0 1 2.5 6.5' }]],
    'arquivo': [['path', { d: 'M3.5 5h17v4h-17zM5 9v10h14V9M10 13h4' }]],
    'baixo': [['path', { d: 'm6 9.5 6 6 6-6' }]],
    'repetir': [['path', { d: 'M5 11V9a3 3 0 0 1 3-3h11M16 3l3 3-3 3M19 13v2a3 3 0 0 1-3 3H5M8 21l-3-3 3-3' }]],
    'arrastar': [['path', { d: 'M5 9h14M5 15h14' }]]
  };
  function Icon(p) {
    var size = p.size || 24;
    var kids = (ICONS[p.name] || []).map(function (s, i) { return h(s[0], Object.assign({ key: i }, s[1])); });
    return h('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: p.filled ? 'currentColor' : 'none', stroke: 'currentColor', strokeWidth: p.strokeWidth || 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false' }, kids);
  }

  /* ---------- Fogo ---------- */
  var OUTER = 'M32 3C36 15 49 24 52 40c3 18-7 35-20 37C19 75 9 63 11 47c1-9 6-15 9-22 2 6 4 10 7 12-1-12 1-24 5-34z';
  var INNER = 'M32 36c3 9 10 14 10 24 0 9-5 14-10 14s-10-5-10-13c0-7 5-11 7-17 1 4 2 6 4 7-1-5-2-10-1-15z';
  var FLAME_LABEL = { aceso: 'Fogo aceso', pendente: 'Fogo ainda não aceso hoje', brasa: 'Fogo em brasa: ontem não acendeu, o congelamento protegeu', apagado: 'Fogo recomeçando', marco: 'Fogo aceso, marco alcançado' };

  function Flame(p) {
    var state = p.state || 'aceso';
    var size = p.size || 64;
    var id = useUid('lmf');
    var lit = state === 'aceso' || state === 'marco';
    var br = state === 'brasa';
    var defs = h('defs', null,
      h('linearGradient', { id: id + 'o', x1: 0, y1: 1, x2: 0, y2: 0 },
        h('stop', { offset: '0', stopColor: br ? 'var(--accent-900)' : 'var(--accent-700)' }),
        h('stop', { offset: '.55', stopColor: br ? 'var(--accent-700)' : 'var(--accent-500)' }),
        h('stop', { offset: '1', stopColor: br ? 'var(--accent-500)' : 'var(--accent-300)' })),
      h('linearGradient', { id: id + 'i', x1: 0, y1: 1, x2: 0, y2: 0 },
        h('stop', { offset: '0', stopColor: 'var(--accent-100)' }),
        h('stop', { offset: '1', stopColor: 'var(--accent-300)' })));
    var body;
    if (lit) {
      body = h('g', null, h('path', { d: OUTER, fill: 'url(#' + id + 'o)' }), h('path', { d: INNER, fill: 'url(#' + id + 'i)', opacity: .95 }));
    } else if (br) {
      body = h('g', null,
        h('g', { transform: 'translate(0 35) scale(1 .56)' }, h('path', { d: OUTER, fill: 'url(#' + id + 'o)' })),
        h('circle', { cx: 22, cy: 30, r: 1.8, fill: 'var(--accent-500)', opacity: .7 }),
        h('circle', { cx: 41, cy: 24, r: 1.4, fill: 'var(--accent-300)', opacity: .6 }),
        h('circle', { cx: 33, cy: 16, r: 1.1, fill: 'var(--accent-500)', opacity: .5 }));
    } else if (state === 'pendente') {
      body = h('path', { d: OUTER, fill: 'var(--accent-soft)', stroke: 'var(--accent-text)', strokeWidth: 2, strokeDasharray: '4 4', strokeLinejoin: 'round' });
    } else {
      body = h('g', null,
        h('path', { d: OUTER, fill: 'none', stroke: 'var(--label-3)', strokeWidth: 1.5, strokeDasharray: '1.5 4', strokeLinecap: 'round', opacity: .8 }),
        h('ellipse', { cx: 32, cy: 72, rx: 6, ry: 3.2, fill: 'var(--accent-700)' }),
        h('circle', { cx: 32, cy: 70.5, r: 1.8, fill: 'var(--accent-300)' }));
    }
    return h('span', { className: cx('lm-flame', 'lm-flame--' + state, p.className), role: 'img', 'aria-label': p.label || FLAME_LABEL[state], style: { width: size, height: size * 1.25 } },
      h('span', { className: 'lm-flame__halo' }),
      state === 'marco' ? h('span', { className: 'lm-flame__ring' }) : null,
      h('svg', { key: state, viewBox: '0 0 64 80', width: size, height: size * 1.25, 'aria-hidden': true }, defs, body));
  }

  /* ---------- Cabeçalho do fogo (topo da Hoje) ----------
     Hoje só pode estar pendente ou aceso. Brasa e recomeço vêm de ontem
     e aparecem enquanto hoje ainda não acendeu. */
  function fireState(p) {
    if (p.state) return p.state;
    var total = p.total || 0, done = p.done || 0;
    if (total > 0 && done >= fireNeed(total)) return p.milestone ? 'marco' : 'aceso';
    if (p.yesterday === 'brasa') return 'brasa';
    if (p.yesterday === 'apagado') return 'apagado';
    return 'pendente';
  }
  function fireMessage(state, p) {
    switch (state) {
      case 'aceso': return 'Dia ' + p.caveDay + '. Fogo aceso.';
      case 'marco': return p.streak + ' dias. Marco alcançado.';
      case 'brasa': return 'Brasa. Hoje você reacende.';
      case 'apagado': return 'De volta à caverna. Hoje o fogo recomeça.';
      default: return 'Falta ' + fireMissing(p.done || 0, p.total || 0) + ' para acender.';
    }
  }
  function FireHeader(p) {
    var state = fireState(p);
    var total = p.total || 0, done = p.done || 0;
    var lit = state === 'aceso' || state === 'marco';
    var falta = fireMissing(done, total);
    var sq = [];
    for (var i = 0; i < total; i++) {
      sq.push(h('span', { key: i, className: cx('lm-today__sq', i < done && 'lm-today__sq--done') }, i < done ? h(Icon, { name: 'check', size: 14, strokeWidth: 2.6 }) : null));
    }
    var freezeUsed = p.freeze === 'usado';
    return h('section', { className: cx('lm-root lm-card lm-fire', 'lm-fire--' + state, lit && 'lm-card--glow', p.className), 'aria-label': 'Fogo de hoje' },
      h(Flame, { state: state, size: p.flameSize || 64 }),
      h('div', null,
        h('div', { className: 'lm-fire__count' },
          h('span', { className: 'lm-fire__n lm-num' }, p.streak),
          h('span', { className: 'lm-fire__unit' }, p.streak === 1 ? 'dia de fogo' : 'dias de fogo')),
        h('div', { className: 'lm-fire__day' }, 'Dia ', h('b', null, p.caveDay), ' na caverna')),
      h('p', { className: 'lm-fire__msg', role: 'status' }, p.message || fireMessage(state, Object.assign({}, p, { done: done, total: total }))),
      h('div', { className: 'lm-fire__foot' },
        h('div', { className: 'lm-today', 'aria-label': done + ' de ' + total + ' hábitos feitos hoje' + (lit ? '' : ', falta ' + falta + ' para acender') },
          sq, h('span', { className: 'lm-today__count', 'aria-hidden': true }, done + '/' + total,
            !lit && (state === 'brasa' || state === 'apagado') ? h('span', { className: 'lm-today__miss' }, ' · falta ' + falta) : null)),
        h('span', { className: cx('lm-chip', freezeUsed ? 'lm-chip--used' : 'lm-chip--on') },
          h(Icon, { name: 'gelo', size: 15 }), freezeUsed ? 'Congelamento usado' : 'Congelamento disponível')));
  }

  /* ---------- Momento do marco ---------- */
  var MILESTONES = [7, 30, 100, 180, 365, 730];
  var MILESTONE_LINE = { 7: 'Uma semana inteira de fogo.', 30: 'Um mês na caverna sem apagar.', 100: 'Cem dias. Isso já é quem você é.', 180: 'Meio ano de fogo.', 365: 'Um ano inteiro. Olhe para trás.', 730: 'Dois anos. A caverna é sua.' };
  function MilestoneMoment(p) {
    var ref = React.useRef(null);
    React.useEffect(function () { if (ref.current) ref.current.focus(); }, []);
    return h('div', { ref: ref, tabIndex: -1, className: 'lm-root lm-marco', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Marco de ' + p.days + ' dias', onClick: p.onDone, onKeyDown: function (e) { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') p.onDone && p.onDone(); } },
      h('div', { className: 'lm-marco__inner' },
        h(Flame, { state: 'marco', size: 112 }),
        h('div', { className: 'lm-marco__n lm-num' }, p.days),
        h('div', { className: 'lm-marco__unit' }, 'dias de fogo'),
        h('p', { className: 'lm-marco__line' }, p.line || MILESTONE_LINE[p.days] || 'Marco alcançado.'),
        h('p', { className: 'lm-marco__hint' }, 'Toque para continuar')));
  }

  /* ---------- Botão ---------- */
  function Button(p) {
    var variant = p.variant || 'primary', size = p.size || 'md';
    return h('button', { type: p.type || 'button', className: cx('lm-btn', 'lm-btn--' + variant, size !== 'md' && 'lm-btn--' + size, p.fullWidth && 'lm-btn--full', p.className), onClick: p.onClick, disabled: p.disabled || p.loading, 'aria-busy': p.loading || undefined },
      p.loading ? h('span', { className: 'lm-spin', 'aria-hidden': true }) : (p.icon ? h(Icon, { name: p.icon, size: 20 }) : null),
      p.loading ? (p.loadingLabel || 'Salvando...') : p.children);
  }

  /* ---------- Tab bar de vidro e FAB ---------- */
  var TABS = [{ id: 'hoje', label: 'Hoje' }, { id: 'tarefas', label: 'Tarefas' }, { id: 'habitos', label: 'Hábitos' }, { id: 'agenda', label: 'Agenda' }, { id: 'metas', label: 'Metas' }];
  function GlassTabBar(p) {
    var items = p.items || TABS;
    var active = p.active || items[0].id;
    return h('nav', { className: cx('lm-root lm-glass lm-tabbar', p.className), 'aria-label': 'Navegação principal' },
      items.map(function (t) {
        var on = t.id === active;
        return h('button', { key: t.id, type: 'button', className: 'lm-tab', 'aria-current': on ? 'page' : undefined, onClick: p.onChange ? function () { p.onChange(t.id); } : undefined },
          h(Icon, { name: t.icon || t.id, size: 24, strokeWidth: on ? 2.1 : 1.8 }), t.label);
      }));
  }
  function Fab(p) {
    return h('button', { type: 'button', className: cx('lm-root lm-glass lm-fab', p.accent && 'lm-fab--accent', p.className), 'aria-label': p.label || 'Anotar tarefa', onClick: p.onClick },
      h(Icon, { name: p.icon || 'mais', size: 26, strokeWidth: 2.2 }));
  }

  /* ---------- Check de hábito: pendente, feito, neutro ---------- */
  function HabitCheck(p) {
    var state = p.state || 'pendente';
    var neutro = state === 'neutro';
    var locked = p.locked || neutro;
    var name = p.label ? p.label + ': ' : '';
    return h('button', { type: 'button', className: cx('lm-check', 'lm-check--' + state, locked && 'lm-check--locked', p.className), role: 'checkbox', 'aria-checked': state === 'feito' ? 'true' : 'false', 'aria-disabled': locked ? 'true' : undefined,
      'aria-label': name + (neutro ? 'o hábito não existia neste dia' : state === 'feito' ? 'feito' : 'pendente') + (p.locked && !neutro ? ', só leitura' : ''),
      onClick: locked ? undefined : p.onToggle },
      h('span', { className: 'lm-check__dot' }, state === 'feito' ? h(Icon, { name: 'check', size: 18, strokeWidth: 2.6 }) : null));
  }
  function HabitRow(p) {
    var state = p.state || 'pendente';
    return h('div', { className: cx('lm-root lm-row', 'lm-row--' + state, p.className) },
      h('span', { className: 'lm-row__icon', 'aria-hidden': true }, h(Icon, { name: p.icon || 'habitos', size: 22 })),
      h('div', { className: 'lm-row__body' },
        h('p', { className: 'lm-row__name' }, p.name),
        p.meta ? h('p', { className: 'lm-row__meta' }, p.meta) : null),
      p.month ? h('span', { className: 'lm-row__month', 'aria-label': p.month.replace('/', ' de ') + ' dias no mês' }, p.month) : null,
      h(HabitCheck, { state: state, label: p.name, onToggle: p.onToggle, locked: p.locked }));
  }

  /* ---------- Grade do mês (só leitura; tocar abre o detalhe do dia) ---------- */
  var LEGEND = [['f', 'Feito'], ['x', 'Não feito'], ['e', 'Vazio'], ['n', 'Neutro'], ['aceso', 'Aceso'], ['brasa', 'Brasa'], ['apagado', 'Apagado']];
  function HabitGrid(p) {
    var days = p.days || 31;
    var today = p.today;
    var nums = [];
    for (var d = 1; d <= days; d++) nums.push(h('span', { key: d }, (d === today || ((d === 1 || d % 7 === 1) && !(today && Math.abs(d - today) < 3))) ? d : ''));
    function pick(e) {
      if (!p.onDayClick) return;
      var r = e.currentTarget.getBoundingClientRect();
      var day = Math.min(days, Math.max(1, Math.floor((e.clientX - r.left) / r.width * days) + 1));
      p.onDayClick(day);
    }
    function strip(arr, label, key) {
      var out = [];
      for (var i = 0; i < days; i++) out.push(h('span', { key: i, className: cx('lm-c', 'lm-c--' + (arr[i] || 'e'), today === i + 1 && 'lm-c--today') }));
      return h('div', { key: key, className: cx('lm-strip', p.onDayClick && 'lm-strip--tap'), role: p.onDayClick ? 'button' : 'img', tabIndex: p.onDayClick ? 0 : undefined, 'aria-label': label + (p.onDayClick ? '. Enter abre o dia de hoje.' : ''), onClick: pick, onKeyDown: p.onDayClick ? function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); p.onDayClick(today || 1); } } : undefined }, out);
    }
    var states = p.dayStates || [];
    var lit = states.filter(function (s) { return s === 'aceso'; }).length;
    return h('section', { className: cx('lm-root lm-card lm-grid', p.className), 'aria-label': 'Grade de ' + (p.month || 'mês') },
      h('div', { className: 'lm-grid__head' },
        p.onPrev ? h('button', { type: 'button', className: 'lm-iconbtn', 'aria-label': 'Mês anterior', onClick: p.onPrev }, h(Icon, { name: 'voltar', size: 20 })) : null,
        h('h3', { className: 'lm-grid__title' }, p.month || 'Mês'),
        p.onNext ? h('button', { type: 'button', className: 'lm-iconbtn', 'aria-label': 'Próximo mês', onClick: p.onNext, disabled: p.nextDisabled }, h(Icon, { name: 'seta', size: 20 })) : null,
        h('span', { className: 'lm-grid__sub' }, lit + ' dias acesos')),
      h('div', null,
        h('div', { className: 'lm-strip__label' }, h('span', null, 'Fogo do dia'), h('span')),
        strip(states, 'Estado de cada dia: ' + lit + ' acesos', 'fogo'),
        h('div', { className: 'lm-days', 'aria-hidden': true, style: { marginTop: 4 } }, nums)),
      (p.habits || []).map(function (hb) {
        var done = hb.days.filter(function (v) { return v === 'f'; }).length;
        var due = hb.days.filter(function (v) { return v === 'f' || v === 'x'; }).length;
        return h('div', { key: hb.name },
          h('div', { className: 'lm-strip__label' }, h('span', null, hb.name), h('span', null, done + '/' + due)),
          strip(hb.days, hb.name + ': ' + done + ' de ' + due + ' dias feitos', hb.name));
      }),
      h('div', { className: 'lm-legend', 'aria-hidden': true },
        LEGEND.map(function (l) { return h('span', { key: l[0] }, h('span', { className: 'lm-c lm-c--' + l[0] }), l[1]); })),
      p.onDayClick ? h('p', { className: 'lm-grid__hint' }, 'Toque num dia para ver o detalhe.') : null);
  }

  /* ---------- Sheet ---------- */
  function Sheet(p) {
    if (p.open === false) return null;
    return h('div', { className: cx('lm-root lm-sheet-wrap', p.inline && 'lm-sheet-wrap--inline') },
      h('div', { className: 'lm-scrim', onClick: p.onClose, 'aria-hidden': true }),
      h('div', { className: 'lm-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': p.title },
        h('div', { className: 'lm-sheet__bar' },
          h('span', { className: 'lm-sheet__grab', 'aria-hidden': true }),
          h('div', { className: 'lm-sheet__head' },
            h('button', { type: 'button', className: 'lm-textbtn', onClick: p.onClose }, p.cancelLabel || (p.onSave ? 'Cancelar' : 'Fechar')),
            h('h2', { className: 'lm-sheet__title' }, p.title),
            p.onSave ? h('button', { type: 'button', className: 'lm-textbtn lm-textbtn--strong', onClick: p.onSave }, p.saveLabel || 'Salvar') : h('span', { className: 'lm-textbtn', 'aria-hidden': true }))),
        p.subtitle ? h('p', { className: 'lm-sheet__sub' }, p.subtitle) : null,
        h('div', { className: 'lm-sheet__body' }, p.children)));
  }

  /* ---------- Detalhe do dia (hoje e ontem editáveis; anteriores travados) ---------- */
  function DaySheet(p) {
    var editable = p.editable !== false;
    var habits = p.habits || [];
    var done = habits.filter(function (x) { return x.state === 'feito'; }).length;
    var total = habits.filter(function (x) { return x.state !== 'neutro'; }).length;
    var lit = total > 0 && done >= fireNeed(total);
    return h(Sheet, { title: p.title, subtitle: p.subtitle, onClose: p.onClose, inline: p.inline },
      h('div', { className: 'lm-daysum' },
        h(Flame, { state: lit ? 'aceso' : (p.unlitState || (editable ? 'pendente' : 'apagado')), size: 30 }),
        h('div', null,
          h('p', { className: 'lm-daysum__t' }, lit ? 'Dia aceso' : (editable ? 'Falta ' + fireMissing(done, total) + ' para acender' : 'Dia não acendeu')),
          h('p', { className: 'lm-daysum__s lm-num' }, done + ' de ' + total + ' hábitos'))),
      p.onPrevDay || p.onNextDay ? h(PeriodNav, { label: p.title, prevLabel: 'Dia anterior', nextLabel: 'Próximo dia', onPrev: p.onPrevDay, onNext: p.onNextDay, prevDisabled: !p.onPrevDay, nextDisabled: !p.onNextDay }) : null,
      !editable ? h('p', { className: 'lm-lockline' }, h(Icon, { name: 'cadeado', size: 15 }), 'Dias anteriores a ontem ficam só para ver.') : null,
      h('div', { className: 'lm-list' }, habits.map(function (x, i) {
        return h(HabitRow, { key: x.name, name: x.name, meta: x.state === 'neutro' ? 'Ainda não existia' : x.meta, icon: x.icon, state: x.state, locked: !editable, onToggle: function () { p.onToggle && p.onToggle(i); } });
      })));
  }

  /* ---------- Bloco de agenda (independente dos hábitos) ---------- */
  function fmtMin(m) { var hh = Math.floor(m / 60), mm = m % 60; return (hh ? hh + 'h' : '') + (mm ? (hh ? String(mm).padStart(2, '0') : mm + ' min') : (hh ? '' : '0 min')); }
  function AgendaBlock(p) {
    var color = p.category === 'accent' ? 'var(--accent-500)' : 'var(--cat-' + (p.category || 'aco') + ')';
    var differs = p.done && p.actual != null && p.planned != null && p.actual !== p.planned;
    return h('div', { className: cx('lm-root lm-block', p.now && 'lm-block--now', p.past && !p.done && 'lm-block--past', p.done && 'lm-block--done', p.className), 'aria-current': p.now ? 'time' : undefined },
      h('span', { className: 'lm-block__bar', style: { background: color }, 'aria-hidden': true }),
      h('div', { className: 'lm-block__body' },
        h('p', { className: 'lm-block__time' }, p.start + (p.end ? ' – ' + p.end : ''),
          p.now && !p.done ? h('span', { className: 'lm-now' }, 'Agora') : null,
          differs ? h('span', { className: 'lm-block__real' }, 'feito em ' + fmtMin(p.actual)) : null),
        h('p', { className: 'lm-block__title' }, p.type, p.detail ? h('span', { className: 'lm-block__detail' }, ' · ' + p.detail) : null)),
      p.onToggle || p.done != null ? h('button', { type: 'button', className: cx('lm-check', p.done && 'lm-check--feito'), role: 'checkbox', 'aria-checked': p.done ? 'true' : 'false',
        'aria-label': p.type + (p.done ? ': feito. Toque para ajustar a duração' : ': marcar bloco como feito'),
        onClick: p.done ? p.onAdjust : p.onToggle },
        h('span', { className: 'lm-check__dot' }, p.done ? h(Icon, { name: 'check', size: 18, strokeWidth: 2.6 }) : null)) : null);
  }

  /* ---------- Ajuste da duração realizada ---------- */
  function DurationSheet(p) {
    var st = React.useState(p.actual != null ? p.actual : p.planned);
    var v = st[0], set = st[1];
    var step = 15;
    return h(Sheet, { title: 'Duração realizada', subtitle: p.block, onClose: p.onClose, onSave: function () { p.onSave && p.onSave(v); }, inline: p.inline },
      h('div', { className: 'lm-dur' },
        h('button', { type: 'button', className: 'lm-dur__btn', 'aria-label': 'Menos 15 minutos', onClick: function () { set(Math.max(step, v - step)); } }, h(Icon, { name: 'menos', size: 22, strokeWidth: 2.2 })),
        h('div', { className: 'lm-dur__val', 'aria-live': 'polite' }, h('span', { className: 'lm-num' }, fmtMin(v)), h('small', null, 'planejado ' + fmtMin(p.planned))),
        h('button', { type: 'button', className: 'lm-dur__btn', 'aria-label': 'Mais 15 minutos', onClick: function () { set(v + step); } }, h(Icon, { name: 'mais', size: 22, strokeWidth: 2.2 }))),
      h('div', { className: 'lm-chips' },
        [-30, 0, 30].map(function (d) {
          var val = Math.max(step, p.planned + d);
          return h('button', { key: d, type: 'button', className: cx('lm-chipbtn', v === val && 'lm-chipbtn--on'), 'aria-pressed': v === val, onClick: function () { set(val); } }, d === 0 ? 'Como planejado' : (d > 0 ? '+' : '−') + Math.abs(d) + ' min');
        })),
      h('p', { className: 'lm-sheet__note' }, 'A duração entra nas metas automáticas da semana.'),
      h(Button, { variant: 'ghost', fullWidth: true, onClick: p.onUnmark }, 'Desmarcar bloco'));
  }

  /* ---------- Tarefa ---------- */
  function TaskRow(p) {
    var done = !!p.done;
    return h('div', { className: cx('lm-root lm-task', done && 'lm-task--done', p.overdue && 'lm-task--late', p.className) },
      h('button', { type: 'button', className: 'lm-check', role: 'checkbox', 'aria-checked': done ? 'true' : 'false', 'aria-label': p.title + (done ? ': concluída' : ': concluir'), onClick: p.onToggle },
        h('span', { className: cx('lm-tbox', done && 'lm-tbox--on') }, done ? h(Icon, { name: 'check', size: 16, strokeWidth: 2.6 }) : null)),
      h('div', { className: 'lm-task__body', onClick: p.onOpen, role: p.onOpen ? 'button' : undefined, tabIndex: p.onOpen ? 0 : undefined, onKeyDown: p.onOpen ? function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); p.onOpen(); } } : undefined },
        h('p', { className: 'lm-task__title' }, p.title),
        p.due ? h('p', { className: 'lm-task__due' }, p.overdue ? h('span', { className: 'lm-since' }, h(Icon, { name: 'relogio', size: 13 }), p.due) : p.due) : null));
  }

  /* ---------- Aviso rápido com Desfazer ---------- */
  function Toast(p) {
    return h('div', { className: cx('lm-root lm-glass lm-toast', p.className), role: 'status', 'aria-live': 'polite' },
      h('span', { className: 'lm-toast__icon', 'aria-hidden': true }, h(Icon, { name: p.icon || 'check', size: 16, strokeWidth: 2.4 })),
      h('span', { className: 'lm-toast__msg' }, p.message),
      p.onUndo ? h('button', { type: 'button', className: 'lm-toast__undo', onClick: p.onUndo }, p.undoLabel || 'Desfazer') : null);
  }

  /* ---------- Barra de progresso ---------- */
  function ProgressBar(p) {
    var max = p.max || 100, val = Math.max(0, Math.min(p.value || 0, max));
    var pct = Math.round((val / max) * 100);
    var fmt = p.format || function (v, m) { return v + ' de ' + m; };
    return h('div', { className: cx('lm-root lm-prog', p.size === 'lg' && 'lm-prog--lg', p.className) },
      (p.label || p.showValue !== false) ? h('div', { className: 'lm-prog__top' },
        p.label ? h('span', { className: 'lm-prog__label' }, p.label) : h('span'),
        p.showValue !== false ? h('span', { className: 'lm-prog__val' }, fmt(val, max)) : null) : null,
      h('div', { className: 'lm-prog__track', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': max, 'aria-valuenow': val, 'aria-label': p.label || 'Progresso' },
        h('div', { className: cx('lm-prog__bar', val === 0 && 'lm-prog__bar--zero'), style: { width: pct + '%' } })));
  }

  /* ---------- Cartão ---------- */
  function Card(p) {
    return h('section', { className: cx('lm-root lm-card', p.glow && 'lm-card--glow', p.className), style: p.style },
      p.eyebrow ? h('p', { className: 'lm-card__eyebrow' }, p.eyebrow) : null, p.children);
  }


  /* ========== Formulários, navegação e avisos ========== */
  var noopf = function () {};
  function TextField(p) {
    var id = useUid('lmt');
    var msg = p.error || p.hint;
    return h('div', { className: cx('lm-root lm-field', p.error && 'lm-field--error', p.disabled && 'lm-field--disabled', p.className) },
      h('label', { className: 'lm-field__label', htmlFor: id }, p.label),
      h('input', { id: id, className: cx('lm-input', p.forceState && 'is-' + p.forceState), type: p.type || 'text', value: p.value, defaultValue: p.defaultValue, placeholder: p.placeholder, disabled: p.disabled, autoFocus: p.autoFocus, autoComplete: p.autoComplete, inputMode: p.inputMode, maxLength: p.maxLength,
        'aria-invalid': p.error ? 'true' : undefined, 'aria-describedby': msg ? id + 'm' : undefined,
        onChange: p.onChange ? function (e) { p.onChange(e.target.value); } : undefined }),
      msg ? h('p', { id: id + 'm', className: 'lm-field__msg', role: p.error ? 'alert' : undefined }, msg) : null);
  }

  /* Um único input real por baixo: colar, autofill de SMS/e-mail e leitor de tela funcionam. */
  function CodeInput(p) {
    var len = p.length || 6;
    var st = React.useState(p.value || ''), inner = st[0], setInner = st[1];
    var fc = React.useState(!!p.autoFocus), focused = fc[0], setFocused = fc[1];
    var val = p.value != null && p.onChange ? p.value : inner;
    var status = p.status || 'idle', sending = status === 'enviando';
    function set(v) {
      var d = String(v).replace(/\D/g, '').slice(0, len);
      setInner(d); p.onChange && p.onChange(d);
      if (d.length === len && d !== val && p.onComplete) p.onComplete(d);
    }
    var boxes = [];
    for (var i = 0; i < len; i++) boxes.push(h('span', { key: i, className: cx('lm-code__box', focused && !sending && i === Math.min(val.length, len - 1) && 'lm-code__box--cur') }, val[i] || ''));
    return h('div', { className: cx('lm-root lm-code', 'lm-code--' + status, p.pasted && 'lm-code--pasted', p.className) },
      h('div', { className: 'lm-code__wrap' },
        h('input', { className: 'lm-code__input', inputMode: 'numeric', autoComplete: 'one-time-code', 'aria-label': p.label || 'Código de ' + len + ' dígitos', 'aria-invalid': status === 'erro' ? 'true' : undefined, value: val, disabled: sending, autoFocus: p.autoFocus,
          onFocus: function () { setFocused(true); }, onBlur: function () { setFocused(false); },
          onPaste: function (e) { e.preventDefault(); set(e.clipboardData.getData('text')); },
          onChange: function (e) { set(e.target.value); } }),
        h('div', { className: 'lm-code__boxes', 'aria-hidden': true }, boxes)),
      h('p', { className: 'lm-code__msg', role: status === 'erro' ? 'alert' : 'status' },
        status === 'erro' ? (p.error || 'Código errado ou vencido. Peça outro.') : sending ? [h('span', { key: 's', className: 'lm-spin', 'aria-hidden': true }), 'Conferindo o código...'] : (p.hint || '')));
  }

  /* Grupo de opções com setas do teclado (radiogroup). */
  function arrowNav(e, i, n, pick) {
    var d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    var j = (i + d + n) % n; pick(j);
    var el = e.currentTarget.parentNode.children[j]; el && el.focus();
  }
  function SegmentedControl(p) {
    var opts = p.options || [];
    var cur = Math.max(0, opts.indexOf(p.value));
    return h('div', { className: cx('lm-root lm-seg', p.className), role: 'radiogroup', 'aria-label': p.label },
      opts.map(function (o, i) {
        return h('button', { key: o, type: 'button', role: 'radio', 'aria-checked': i === cur ? 'true' : 'false', tabIndex: i === cur ? 0 : -1, disabled: p.disabled,
          className: cx('lm-seg__opt', p.forceState && i === p.forceIndex && 'is-' + p.forceState),
          onClick: function () { p.onChange && p.onChange(o); },
          onKeyDown: function (e) { arrowNav(e, i, opts.length, function (j) { p.onChange && p.onChange(opts[j]); }); } }, o);
      }));
  }

  var HABIT_ICONS = ['livro', 'vela', 'halter', 'prato', 'codigo', 'corrida', 'agua', 'lua', 'idioma', 'sol', 'coracao', 'pena'];
  function IconPicker(p) {
    var icons = p.icons || HABIT_ICONS, cur = Math.max(0, icons.indexOf(p.value));
    return h('div', { className: cx('lm-root lm-icons', p.className), role: 'radiogroup', 'aria-label': p.label || 'Ícone' },
      icons.map(function (n, i) {
        return h('button', { key: n, type: 'button', role: 'radio', 'aria-checked': n === p.value ? 'true' : 'false', 'aria-label': 'Ícone ' + n, tabIndex: i === cur ? 0 : -1, disabled: p.disabled,
          className: cx('lm-icons__opt', p.forceState && i === p.forceIndex && 'is-' + p.forceState),
          onClick: function () { p.onChange && p.onChange(n); },
          onKeyDown: function (e) { arrowNav(e, i, icons.length, function (j) { p.onChange && p.onChange(icons[j]); }); } }, h(Icon, { name: n, size: 24 }));
      }));
  }

  /* Foco começa em Cancelar (a saída segura), fica preso no diálogo e volta a quem abriu. */
  function ConfirmDialog(p) {
    var ref = React.useRef(null), id = useUid('lmd');
    React.useEffect(function () {
      if (p.open === false || p.inline) return;
      var before = document.activeElement;
      var c = ref.current && ref.current.querySelector('[data-cancel]'); c && c.focus();
      return function () { before && before.focus && before.focus(); };
    }, [p.open]);
    if (p.open === false) return null;
    function key(e) {
      if (e.key === 'Escape') { p.onCancel && p.onCancel(); }
      if (e.key !== 'Tab') return;
      var f = ref.current.querySelectorAll('button:not([disabled])'); if (!f.length) return;
      var a = f[0], z = f[f.length - 1];
      if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
      else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
    }
    var danger = p.tone !== 'neutral';
    return h('div', { className: cx('lm-root lm-dialog-wrap', p.inline && 'lm-dialog-wrap--inline'), onKeyDown: key },
      h('div', { ref: ref, className: cx('lm-dialog', p.className), role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': id + 't', 'aria-describedby': id + 'd' },
        h('h2', { id: id + 't', className: 'lm-dialog__title' }, p.title),
        h('p', { id: id + 'd', className: 'lm-dialog__text' }, p.text),
        h(Button, { variant: danger ? 'destructive' : 'primary', size: 'lg', fullWidth: true, loading: p.loading, onClick: p.onConfirm }, p.confirmLabel),
        h('button', { type: 'button', 'data-cancel': true, className: 'lm-btn lm-btn--ghost lm-btn--full', onClick: p.onCancel }, p.cancelLabel || 'Cancelar')));
  }

  function Stepper(p) {
    var step = p.step || 1, min = p.min != null ? p.min : 0, max = p.max != null ? p.max : Infinity, v = p.value || 0;
    function set(n) { p.onChange && p.onChange(Math.max(min, Math.min(max, n))); }
    function btn(dir) {
      var off = p.disabled || (dir < 0 ? v <= min : v >= max);
      return h('button', { type: 'button', className: cx('lm-dur__btn', p.forceState && dir > 0 && 'is-' + p.forceState), disabled: off, 'aria-label': (dir < 0 ? 'Menos ' : 'Mais ') + step, onClick: function () { set(v + dir * step); } }, h(Icon, { name: dir < 0 ? 'menos' : 'mais', size: 22, strokeWidth: 2.2 }));
    }
    return h('div', { className: cx('lm-root lm-stepper', p.className) },
      h('div', { className: 'lm-dur' }, btn(-1),
        h('div', { className: 'lm-dur__val' },
          h('input', { className: 'lm-stepper__input lm-num', inputMode: 'numeric', 'aria-label': p.label || 'Valor', value: v, disabled: p.disabled, onChange: function (e) { set(Number(e.target.value.replace(/\D/g, '')) || 0); } }),
          p.unit ? h('small', null, p.unit) : null), btn(1)),
      p.quickSteps ? h('div', { className: 'lm-chips' }, p.quickSteps.map(function (q) { return h('button', { key: q, type: 'button', className: 'lm-chipbtn', disabled: p.disabled, onClick: function () { set(v + q); } }, '+' + q); })) : null,
      p.note ? h('p', { className: 'lm-sheet__note' }, p.note) : null);
  }

  function ChipGroup(p) {
    var multi = !!p.multiple, sel = multi ? (p.value || []) : [p.value];
    return h('div', { className: cx('lm-root lm-chips lm-chips--start', p.className), role: 'group', 'aria-label': p.label },
      (p.options || []).map(function (o) {
        var on = sel.indexOf(o) >= 0;
        return h('button', { key: o, type: 'button', 'aria-pressed': on, disabled: p.disabled, className: cx('lm-chipbtn', on && 'lm-chipbtn--on'),
          onClick: function () { p.onChange && p.onChange(multi ? (on ? sel.filter(function (x) { return x !== o; }) : sel.concat(o)) : o); } }, o);
      }));
  }

  /* Datas como 'AAAA-MM-DD', sem fuso. */
  var MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  function pdate(s) { var a = s.split('-'); return new Date(+a[0], +a[1] - 1, +a[2]); }
  function sdate(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function addDays(s, n) { var d = pdate(s); d.setDate(d.getDate() + n); return sdate(d); }
  function Calendar(p) {
    var base = pdate(p.value || p.today);
    var st = React.useState([base.getFullYear(), base.getMonth()]), ym = st[0], set = st[1];
    var first = new Date(ym[0], ym[1], 1), pad = (first.getDay() + 6) % 7, n = new Date(ym[0], ym[1] + 1, 0).getDate();
    function move(k) { var d = new Date(ym[0], ym[1] + k, 1); set([d.getFullYear(), d.getMonth()]); }
    var cells = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map(function (w, i) { return h('span', { key: 'w' + i, className: 'lm-cal__wd', 'aria-hidden': true }, w); });
    for (var i = 0; i < pad; i++) cells.push(h('span', { key: 'p' + i }));
    for (var d = 1; d <= n; d++) (function (d) {
      var iso = sdate(new Date(ym[0], ym[1], d)), on = iso === p.value;
      cells.push(h('button', { key: d, type: 'button', className: cx('lm-cal__day', on && 'lm-cal__day--on', iso === p.today && 'lm-cal__day--today'), disabled: p.min ? iso < p.min : false, 'aria-pressed': on, 'aria-label': d + ' de ' + MONTHS[ym[1]], onClick: function () { p.onChange && p.onChange(iso); } }, d));
    })(d);
    var title = MONTHS[ym[1]];
    return h('div', { className: cx('lm-root lm-cal', p.className) },
      h(PeriodNav, { label: title.charAt(0).toUpperCase() + title.slice(1) + ' de ' + ym[0], onPrev: function () { move(-1); }, onNext: function () { move(1); } }),
      h('div', { className: 'lm-cal__grid' }, cells));
  }
  function DateField(p) {
    var today = p.today || sdate(new Date());
    var st = React.useState(!!p.open), open = st[0], setOpen = st[1];
    var nextMon = addDays(today, 7 - ((pdate(today).getDay() + 6) % 7));
    var quick = [['Hoje', today], ['Amanhã', addDays(today, 1)], ['Semana que vem', nextMon]];
    var match = quick.filter(function (q) { return q[1] === p.value; })[0];
    var custom = p.value && !match;
    var cd = custom ? pdate(p.value) : null;
    return h('div', { className: cx('lm-root lm-date', p.className), role: 'group', 'aria-label': p.label || 'Prazo' },
      p.label !== '' ? h('span', { className: 'lm-field__label' }, p.label || 'Prazo') : null,
      h('div', { className: 'lm-chips lm-chips--start' },
        quick.map(function (q) { var on = match && match[0] === q[0]; return h('button', { key: q[0], type: 'button', 'aria-pressed': !!on, disabled: p.disabled, className: cx('lm-chipbtn', on && 'lm-chipbtn--on'), onClick: function () { setOpen(false); p.onChange && p.onChange(q[1]); } }, q[0]); }),
        h('button', { type: 'button', 'aria-pressed': !!custom, 'aria-expanded': open, disabled: p.disabled, className: cx('lm-chipbtn', custom && 'lm-chipbtn--on'), onClick: function () { setOpen(!open); } }, custom ? cd.getDate() + ' de ' + MONTHS[cd.getMonth()] : 'Escolher dia')),
      open ? h(Calendar, { value: p.value, today: today, min: today, onChange: function (v) { setOpen(false); p.onChange && p.onChange(v); } }) : null);
  }

  function ListRow(p) {
    var Tag = p.onClick ? 'button' : 'div';
    return h('div', { className: cx('lm-root lm-item', p.dragging && 'lm-item--drag', p.disabled && 'lm-item--disabled', p.forceState && 'is-' + p.forceState, p.className) },
      h(Tag, { className: 'lm-item__main', type: p.onClick ? 'button' : undefined, onClick: p.onClick, disabled: p.onClick ? p.disabled : undefined },
        p.icon ? h('span', { className: 'lm-item__icon', 'aria-hidden': true }, h(Icon, { name: p.icon, size: 22 })) : null,
        h('span', { className: 'lm-item__body' }, h('span', { className: 'lm-item__title' }, p.title), p.subtitle ? h('span', { className: 'lm-item__sub' }, p.subtitle) : null),
        p.chevron ? h('span', { className: 'lm-item__chev', 'aria-hidden': true }, h(Icon, { name: 'seta', size: 18 })) : null),
      p.trailing || null,
      p.dragHandle ? h('button', Object.assign({ type: 'button', className: 'lm-item__handle', 'aria-label': 'Reordenar ' + p.title + '. Setas movem a linha.', onKeyDown: function (e) { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); p.onMove && p.onMove(e.key === 'ArrowUp' ? -1 : 1); } } }, p.handleProps), h(Icon, { name: 'arrastar', size: 22 })) : null);
  }
  function ListGroup(p) {
    var st = React.useState(p.defaultOpen !== false), open = st[0], set = st[1];
    var head = p.title ? (p.collapsible
      ? h('button', { type: 'button', className: 'lm-group__toggle', 'aria-expanded': open, onClick: function () { set(!open); } }, p.title, h(Icon, { name: open ? 'baixo' : 'seta', size: 18 }))
      : h('p', { className: 'lm-group__title' }, p.title)) : null;
    return h('section', { className: cx('lm-root lm-group', p.className) }, head,
      !p.collapsible || open ? h('div', { className: 'lm-list' }, p.children) : null,
      p.footer ? h('p', { className: 'lm-sheet__note' }, p.footer) : null);
  }

  var BANNER = { offline: ['semrede', 'Sem conexão'], salvando: [null, 'Salvando...'], 'exige-internet': ['semrede', 'Conecte-se à internet para continuar.'] };
  function Banner(p) {
    var k = p.kind || 'offline', b = BANNER[k];
    return h('div', { className: cx('lm-root lm-banner', 'lm-banner--' + k, k === 'exige-internet' && 'lm-glass', p.className), role: 'status', 'aria-live': 'polite' },
      h('span', { className: 'lm-banner__icon', 'aria-hidden': true }, b[0] ? h(Icon, { name: b[0], size: 18 }) : h('span', { className: 'lm-spin' })),
      h('span', null, h('b', null, p.message || b[1]), p.pending ? ' · ' + p.pending + (p.pending === 1 ? ' ação esperando' : ' ações esperando') + ' para enviar' : ''));
  }

  var SKEL = { hoje: [['t', 1], ['hero', 1], ['s', 1], ['row', 4], ['s', 1], ['block', 2]], habitos: [['t', 1], ['seg', 1], ['row', 5]], agenda: [['t', 1], ['week', 1], ['block', 5]] };
  function Skeleton(p) {
    var out = [];
    (SKEL[p.variant || 'hoje']).forEach(function (g) { for (var i = 0; i < g[1]; i++) out.push(h('span', { key: g[0] + out.length, className: 'lm-skel__b lm-skel__b--' + g[0] })); });
    return h('div', { className: cx('lm-root lm-skel', p.className), role: 'status', 'aria-label': 'Carregando', 'aria-busy': 'true' }, out);
  }

  function ScreenHeader(p) {
    return h('header', { className: cx('lm-root lm-head', p.className) },
      p.onBack ? h('button', { type: 'button', className: 'lm-head__btn', 'aria-label': 'Voltar', onClick: p.onBack }, h(Icon, { name: 'voltar', size: 20 })) : null,
      h('div', { className: 'lm-head__text' }, p.eyebrow ? h('p', null, p.eyebrow) : null, h('h1', null, p.title)),
      p.action ? h('button', { type: 'button', className: 'lm-head__btn', 'aria-label': p.action.label, onClick: p.action.onClick }, h(Icon, { name: p.action.icon, size: 22 })) : null);
  }
  function PeriodNav(p) {
    function b(dir, label, fn, off) { return h('button', { type: 'button', className: 'lm-pnav__btn', 'aria-label': label, onClick: fn, disabled: off }, h(Icon, { name: dir, size: 20 })); }
    return h('div', { className: cx('lm-root lm-pnav', p.className) }, b('voltar', p.prevLabel || 'Anterior', p.onPrev, p.prevDisabled),
      h('div', null, h('p', { className: 'lm-pnav__label', 'aria-live': 'polite' }, p.label), p.sub ? h('p', { className: 'lm-pnav__sub' }, p.sub) : null),
      b('seta', p.nextLabel || 'Próximo', p.onNext, p.nextDisabled));
  }
  function WeekStrip(p) {
    return h('div', { className: cx('lm-root lm-week', p.className), role: 'group', 'aria-label': 'Dias da semana' },
      (p.days || []).map(function (d) {
        var on = d.date === p.value;
        return h('button', { key: d.date, type: 'button', className: cx('lm-week__day', on && 'lm-week__day--on', d.date === p.today && 'lm-week__day--today'), 'aria-pressed': on, 'aria-current': d.date === p.today ? 'date' : undefined, onClick: function () { p.onChange && p.onChange(d.date); } },
          h('small', null, d.weekday), h('b', { className: 'lm-num' }, d.day));
      }));
  }
  function Switch(p) {
    return h('label', { className: cx('lm-root lm-switch', p.disabled && 'lm-switch--disabled', p.className) }, h('span', null, p.label),
      h('button', { type: 'button', role: 'switch', 'aria-checked': p.checked ? 'true' : 'false', 'aria-label': p.label, disabled: p.disabled, className: 'lm-switch__track', onClick: function () { p.onChange && p.onChange(!p.checked); } }, h('span', null)));
  }
  var CATS = [['ardosia', 'Ardósia'], ['musgo', 'Musgo'], ['areia', 'Areia'], ['argila', 'Argila'], ['nevoa', 'Névoa'], ['aco', 'Aço']];
  function ColorSwatches(p) {
    var cur = Math.max(0, CATS.map(function (c) { return c[0]; }).indexOf(p.value));
    return h('div', { className: cx('lm-root lm-swatches', p.className), role: 'radiogroup', 'aria-label': p.label || 'Cor' },
      CATS.map(function (c, i) {
        return h('button', { key: c[0], type: 'button', role: 'radio', 'aria-checked': c[0] === p.value ? 'true' : 'false', tabIndex: i === cur ? 0 : -1, className: 'lm-swatches__opt',
          onClick: function () { p.onChange && p.onChange(c[0]); }, onKeyDown: function (e) { arrowNav(e, i, CATS.length, function (j) { p.onChange && p.onChange(CATS[j][0]); }); } },
          h('span', { style: { background: 'var(--cat-' + c[0] + ')' } }, c[0] === p.value ? h(Icon, { name: 'check', size: 16, strokeWidth: 2.8 }) : null), h('small', null, c[1]));
      }));
  }
  function EmptyState(p) {
    return h('div', { className: cx('lm-root lm-empty', p.className) },
      h('span', { className: 'lm-empty__icon', 'aria-hidden': true }, h(Icon, { name: p.icon, size: 30 })),
      h('p', null, p.text),
      p.actionLabel ? h(Button, { onClick: p.onAction }, p.actionLabel) : null);
  }
  function SideNav(p) {
    return h('nav', { className: cx('lm-root lm-glass lm-side', p.className), 'aria-label': 'Navegação principal' },
      h('p', { className: 'lm-side__brand' }, h(Icon, { name: 'fogo', size: 20 }), 'Lume'),
      TABS.map(function (t) { var on = t.id === p.active; return h('button', { key: t.id, type: 'button', className: 'lm-side__item', 'aria-current': on ? 'page' : undefined, onClick: function () { p.onChange && p.onChange(t.id); } }, h(Icon, { name: t.id, size: 20 }), t.label); }),
      h('div', { className: 'lm-side__foot' },
        h(Button, { fullWidth: true, onClick: p.onAdd }, 'Anotar tarefa'),
        h('button', { type: 'button', className: 'lm-btn lm-btn--ghost lm-btn--full', onClick: p.onSettings }, 'Ajustes')));
  }
  function AmbientLight(p) {
    var s = p.state === 'aceso' || p.state === 'marco' ? 'lit' : p.state === 'brasa' ? 'ember' : p.state === 'pendente' ? 'idle' : null;
    return s ? h('div', { className: cx('lm-ambient', 'lm-ambient--' + s, p.className), 'aria-hidden': true }) : null;
  }

  window.Lume = { TextField: TextField, CodeInput: CodeInput, SegmentedControl: SegmentedControl, IconPicker: IconPicker, ConfirmDialog: ConfirmDialog, Stepper: Stepper, DateField: DateField, ListRow: ListRow, Banner: Banner, Skeleton: Skeleton, ListGroup: ListGroup, Calendar: Calendar, ChipGroup: ChipGroup, Switch: Switch, ColorSwatches: ColorSwatches, PeriodNav: PeriodNav, WeekStrip: WeekStrip, ScreenHeader: ScreenHeader, EmptyState: EmptyState, SideNav: SideNav, AmbientLight: AmbientLight, Flame: Flame, FireHeader: FireHeader, MilestoneMoment: MilestoneMoment, MILESTONES: MILESTONES, fireNeed: fireNeed, fireMissing: fireMissing,
    Button: Button, GlassTabBar: GlassTabBar, Fab: Fab, HabitCheck: HabitCheck, HabitRow: HabitRow, HabitGrid: HabitGrid, DaySheet: DaySheet,
    AgendaBlock: AgendaBlock, DurationSheet: DurationSheet, TaskRow: TaskRow, Toast: Toast, Sheet: Sheet, ProgressBar: ProgressBar, Card: Card, Icon: Icon, fmtMin: fmtMin };
})();
