/* Vista de la tutoría: Hoy, Calendario, Faltas, Mensajes, Familias y Datos. */
(function () {
  'use strict';
  var App = window.App, D = App.data, Dates = App.dates, store = App.store, ui = App.ui, h = ui.h, t = App.t;
  var T = store.tutor;

  var SECTIONS = ['hoy', 'calendario', 'faltas', 'mensajes', 'familias', 'datos'];
  var LEVEL = { entendido: 'correcto', duda: 'pendiente', hablar: 'urgente', motivo: 'info' };
  var PARTS = ['que', 'hacer', 'cuando', 'casa'];
  var STATUS = ['presente', 'retraso', 'falta', 'justificada'];
  function valueTag(value) { return ui.tag(t('answer.' + value), LEVEL[value]); }
  // ¿Lo ha entendido? Con «Entendido», sí; si no, depende de su contestación.
  function clearTag(r) {
    if (r.value === 'entendido') return ui.tag(t('si'), 'correcto');
    return r.clear ? ui.tag(t('estadoc.' + r.clear), r.clear === 'no' ? 'pendiente' : 'info') : ui.tag(t('estadoc.sin'), 'info');
  }
  function itemTags(x, noReason) {
    return App.itemTags(x).filter(function (tag) { return !noReason || tag.key !== 'tipoc.motivo'; })
      .map(function (tag) { return ui.tag(t(tag.key), tag.level); });
  }

  /* ---------- Editor de mensajes (con guardado automático del borrador) ---------- */
  var draft = null;
  var saveTimer = null, onCopy = function () {};
  var EDITING_KEY = 'puente.editando';  // qué borrador se redacta en esta pestaña (solo su identificador)

  function remember(id) {
    try {
      if (id) window.sessionStorage.setItem(EDITING_KEY, id); else window.sessionStorage.removeItem(EDITING_KEY);
    } catch (e) { /* sin almacenamiento: tras recargar no se reabre solo */ }
  }
  // Tras recargar (o volver atrás) se reabre el borrador que se estaba redactando.
  function resume() {
    var id = null;
    try { id = window.sessionStorage.getItem(EDITING_KEY); } catch (e) { /* sin almacenamiento */ }
    var m = id && T.drafts().filter(function (x) { return x.id === id; })[0];
    return m ? fromMessage(m) : null;
  }
  // Solo se llama cuando la tutoría escribe o cambia algo.
  function touch() {
    draft.dirty = draft.changed = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 600);
  }
  function empty(d) {
    return d.type === 'libre' && !d.studentId && !d.pictos.length && PARTS.every(function (p) { return !d.fields[p].trim() && !(d.tr && d.tr.fields[p].trim()); });
  }
  function saveEditing(d) {
    var r = T.saveDraft(Object.assign(toMessage(d), { rev: d.rev }));
    d.id = r.id; d.rev = r.rev; d.dirty = false;
    remember(d.id);
    return r;
  }
  function flush() {
    clearTimeout(saveTimer);
    if (!draft || !draft.dirty || (!draft.id && empty(draft))) return;
    var r = saveEditing(draft);
    if (r.copied) { draft.copied = r.copied; onCopy(); }
  }
  // Devuelve true si hay que decir que se ha guardado un borrador (una sola vez, al salir).
  function leaveEditor() {
    if (!draft) return false;
    flush();
    var saved = !!(draft.changed && draft.id);
    draft = null;
    return saved;
  }
  function forget() { clearTimeout(saveTimer); draft = null; remember(null); }
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') flush(); });

  function trimmed(fields) {
    var f = {};
    PARTS.forEach(function (p) { f[p] = (fields[p] || '').trim(); });
    return f;
  }
  function sameText(fields, prepared) {
    return PARTS.every(function (p) { return (fields[p] || '').trim() === prepared[p]; });
  }
  // Texto en lectura fácil ya escrito para la plantilla, en las dos lenguas. Se calcula con las fechas
  // del día en que se empezó ("base"), para que un borrador recuperado otro día siga coincidiendo.
  function prepared(d) {
    var tpl = D.templates[d.type];
    if (!tpl) return [];
    var base = d.base || {};
    return [tpl.facil(D.context(d.studentId, d.absenceDate || base.date, d.event || base.event))];
  }
  function baseFor(day, event) {
    var ctx = D.context(null, day, event);
    return { date: ctx.date, event: ctx.event };
  }
  // Ejemplo preparado que coincide exactamente con el texto escrito.
  function matching(d) {
    return d.known.filter(function (k) { return sameText(d.fields, k[d.lang]); })[0] || null;
  }
  function blank(studentId) {
    return { id: null, rev: null, type: 'libre', studentId: studentId || null, lang: App.lang, ai: false, event: null, absenceDate: null, base: null,
      fields: { que: '', hacer: '', cuando: '', casa: '' }, known: [], pictos: [], extra: { fecha: '', hora: '' }, preview: null, tr: null, dirty: false, changed: false, copied: null };
  }
  function absenceDay(type, studentId) {
    return studentId && (type === 'falta' || type === 'retraso') ? T.pendingDay(studentId, type) : null;
  }
  function fromTemplate(type, studentId, event, day, lang) {
    var d = blank(studentId);
    d.type = type;
    d.lang = lang || d.lang;
    d.absenceDate = day || absenceDay(type, studentId);
    // Una reunión usa, por defecto, la próxima que haya en el calendario.
    if (type === 'reunion' && !event) {
      var next = T.dates().filter(function (x) { return x.kind === 'reunion' && !x.familyId && x.date >= Dates.today(); })[0];
      event = next && next.date;
    }
    d.event = event || null;
    d.base = baseFor(d.absenceDate, d.event);
    d.known = prepared(d);
    d.fields = Object.assign({}, d.known[0][d.lang]);
    d.ai = true;  // empieza con el ejemplo preparado
    d.pictos = D.sequence(type);
    return d;
  }
  // Las fechas y horas de los dibujos salen de los datos del mensaje. Un mensaje sin plantilla, de lo que añada la tutoría.
  function drawingDates(d) {
    if (!D.templates[d.type]) return { fecha: d.extra.fecha, hora: d.extra.hora };
    var base = d.base || {};
    return D.pictoDates(d.type, D.context(d.studentId, d.absenceDate || base.date, d.event || base.event));
  }
  // ¿Ha cambiado el texto preparado en algo que los dibujos cuentan?
  function drawingsMayDiffer(d) {
    if (!D.templates[d.type]) return false;
    function changed(fields, lang) {
      return !d.known.some(function (k) {
        return ['que', 'hacer', 'cuando'].every(function (p) { return (fields[p] || '').trim() === k[lang][p]; });
      });
    }
    // También cuenta una traducción retocada a mano: es el texto que leerá parte de las familias.
    return changed(d.fields, d.lang) || (translationReady(d) && changed(d.tr.fields, App.other(d.lang)));
  }
  // ¿Se ha cambiado el original después de traducirlo?
  function outdated(d) { return !!d.tr && d.tr.source !== JSON.stringify(trimmed(d.fields)); }
  function translationReady(d) {
    return !!d.tr && d.tr.reviewed && !outdated(d) && PARTS.every(function (p) { return d.tr.fields[p].trim(); });
  }
  // Pasa el borrador al formato de mensaje. La otra lengua solo se incluye si la tutoría la ha marcado como revisada.
  function toMessage(d) {
    var tpl = D.templates[d.type], content = { lang: d.lang }, title = {}, translation = null;
    content[d.lang] = trimmed(d.fields);
    if (translationReady(d)) {
      var other = App.other(d.lang);
      content[other] = trimmed(d.tr.fields);
      translation = { from: d.lang, to: other, assisted: d.tr.assisted, reviewed: true };
    }
    // El asunto concreto ("Tarea de Ciencias") solo vale si el texto es el preparado.
    var known = !!matching(d);
    ['es', 'eu'].forEach(function (l) {
      if (!content[l]) return;
      var que = content[l].que;
      title[l] = tpl ? (known ? tpl.title[l] : tpl.general[l])
        : (que.length > 45 ? que.slice(0, 45) + '…' : (que || App.tIn(l, 'ed.nuevo')));
    });
    return { id: d.id, type: d.type, studentId: d.studentId, ai: d.ai, event: d.event, absenceDate: d.absenceDate, base: d.base,
      title: title, content: content, translation: translation, tr: d.tr,
      pictos: d.pictos.map(function (x) { return Object.assign({}, x); }), pictoDates: drawingDates(d) };
  }
  function subject(m) {
    var base = App.local(m.title).text;
    return m.studentId ? base + ' · ' + App.studentCode(m.studentId) : base;
  }
  function codes(studentId) {
    return store.familiesOf(studentId).map(function (f) { return App.familyCode(f.id); }).join(t('y'));
  }
  function recipientsText(studentId) {
    return studentId ? codes(studentId) : t('para.grupo', { n: D.families.length });
  }
  function openEditor(d) {
    flush();
    draft = d;
    remember(d.id);
    ui.closeDialog(true);
    App.go('#/tutor/mensajes/editor');
  }
  function fromMessage(m) {
    var d = blank(m.studentId);
    d.id = m.id; d.rev = m.rev || null; d.type = m.type; d.ai = m.ai; d.lang = m.content.lang;
    d.fields = Object.assign({}, m.content[m.content.lang]);
    d.event = m.event || null;
    d.absenceDate = m.absenceDate || null;
    d.tr = m.tr ? JSON.parse(JSON.stringify(m.tr)) : null;
    var day = m.createdAt.slice(0, 10);
    d.base = m.base || { date: m.absenceDate || day, event: m.event || Dates.addSchool(day, 6) };
    d.known = prepared(d);
    d.pictos = (m.pictos || []).map(function (x) { return Object.assign({}, x); });
    if (!D.templates[d.type] && m.pictoDates) d.extra = { fecha: m.pictoDates.fecha || '', hora: m.pictoDates.hora || '' };
    return d;
  }
  function editDraft(m) { openEditor(fromMessage(m)); }
  // «Crear mensaje»: si hay borradores, primero se ofrece continuarlos.
  function compose() {
    var drafts = T.drafts().sort(function (a, b) { return (b.updatedAt || b.createdAt).localeCompare(a.updatedAt || a.createdAt); });
    if (!drafts.length) return openEditor(blank(null));
    ui.dialog(t('borr.continuarTitulo'), [
      h('ul', { class: 'lista' }, drafts.map(function (m, i) {
        return h('li', {}, h('div', {}, h('p', { class: 'destacado' }, subject(m)), ui.tag(t('pend.marca'), 'pendiente')),
          ui.button(t('borr.continuar'), { class: i ? 'boton' : 'boton principal', 'data-autofocus': !i, 'aria-label': t('borr.continuarAsunto', { asunto: subject(m) }), onclick: function () { editDraft(m); } }));
      })),
      h('div', { class: 'acciones' }, ui.button(t('borr.nuevo'), { onclick: function () { openEditor(blank(null)); } }))
    ], { focusKey: 'crear' });
  }

  /* ---------- Consultas de las familias (generales o sobre un mensaje) ---------- */
  var replies = {};
  function written(value, cls) {
    var x = App.local(value);
    return h('p', { class: 'texto-libre ' + (cls || ''), lang: x.lang }, x.text);
  }
  // Una consulta con su respuesta o el formulario para contestar. "after" repinta la pantalla.
  function inquiryBlock(c, prefix, after) {
    var head = [
      c.kind === 'motivo' || c.edited ? h('p', { class: 'etiquetas' },
        c.kind === 'motivo' ? ui.tag(t('tipoc.motivo'), 'info') : null,
        c.edited ? ui.tag(t('editar.corregido'), 'info corregido') : null) : null,
      h('p', { class: 'secundario' }, t('fam.recibida', { fecha: Dates.long(c.at.slice(0, 10)) })),
      written(c.text, 'destacado'),
      c.kind === 'motivo' ? h('p', { class: 'nota' }, t('fam.motivoNota')) : null];
    if (c.reply) return h('div', { class: 'consulta' }, head, h('div', { class: 'respuesta-tutor' }, h('h4', {}, t('fam.tuRespuesta')), written(c.reply.text)));
    var error = h('p', { class: 'error', role: 'alert' });
    var area = h('textarea', { rows: '3', maxlength: '500', value: replies[c.id] || '', 'data-key': prefix + c.id, oninput: function () { replies[c.id] = area.value; error.textContent = ''; } });
    return h('form', { class: 'consulta', novalidate: true, onsubmit: function (e) {
      e.preventDefault();
      if (!area.value.trim()) { error.textContent = t('fam.errorRespuesta'); area.focus(); return; }
      T.reply(c.id, area.value.trim()); delete replies[c.id]; App.render();
      ui.announce(t('fam.respuestaEnviada')); after();
    } }, head, field(t('fam.tuRespuesta'), area, prefix + c.id), error, h('button', { type: 'submit', class: 'boton principal', 'data-key': prefix + 'enviar-' + c.id }, t('fam.enviar')));
  }

  /* ---------- Piezas ---------- */
  function card(id, title, iconName, body, opts) {
    opts = opts || {};
    return h('section', { class: 'tarjeta ' + (opts.class || ''), 'aria-labelledby': 't-' + id },
      h('div', { class: 'tarjeta-titulo' },
        ui.icon(iconName), h('h2', { id: 't-' + id }, title),
        opts.href ? h('a', { class: 'boton redondo', href: opts.href, 'aria-label': t('abrir.apartado', { apartado: opts.label }) }, ui.icon('flecha')) : null),
      body);
  }
  function responsesCell(s) {
    return h('span', { class: 'con-barra' }, ui.bar(s.answered, s.total), h('span', {}, s.answered + '/' + s.total));
  }
  function showMessage(m, focusKey) {
    var rs = T.responses().filter(function (r) { return r.messageId === m.id; });
    var linked = T.inquiries().filter(function (c) { return c.messageId === m.id; }).reverse();
    // Una entrada por familia, con todo lo que ha escrito sobre este mensaje.
    var open = T.pending().filter(function (x) { return x.messageId === m.id; });
    var writers = linked.map(function (c) { return c.familyId; }).filter(function (id, i, all) { return all.indexOf(id) === i; });
    var talks = linked.length ? h('section', {}, h('h3', { tabindex: '-1', 'data-conversaciones': true }, t('fam.conversaciones')),
      h('ul', { class: 'lista conversaciones' }, writers.map(function (fid) {
        var item = open.filter(function (x) { return x.familyId === fid; })[0];
        return h('li', {}, h('p', { class: 'etiquetas' }, h('strong', {}, App.familyCode(fid)), item ? itemTags(item, true) : null),
          linked.filter(function (c) { return c.familyId === fid; }).map(function (c) {
            return inquiryBlock(c, 'd-', function () {
              showMessage(m, focusKey);
              document.querySelector('[data-conversaciones]').focus();
            });
          }));
      }))) : null;
    ui.dialog(subject(m), [
      h('p', { class: 'secundario' }, t('para') + ' ' + recipientsText(m.studentId)),
      m.pictos && m.pictos.length >= 3 ? h('p', { class: 'nota' }, t('dib.nota')) : null,
      App.family.messageCard(m, m.content[App.lang] ? App.lang : m.content.lang, { preview: true, pictos: true }),
      h('h3', {}, t('respuestas')),
      h('ul', { class: 'lista' }, m.familyIds.map(function (fid) {
        var r = rs.filter(function (x) { return x.familyId === fid; })[0] || {};
        return h('li', {}, h('span', {}, App.familyCode(fid)),
          h('span', { class: 'etiquetas' }, r.value ? valueTag(r.value) : ui.tag(t('msg.sinResponder'), 'info'), r.value && r.value !== 'entendido' ? clearTag(r) : null));
      })),
      talks
    ], { focusKey: focusKey });
  }
  function table(headers, rows, caption) {
    return h('table', { class: 'tabla' },
      h('caption', { class: 'oculto' }, caption),
      h('thead', {}, h('tr', {}, headers.map(function (x) { return h('th', { scope: 'col' }, x); }))),
      h('tbody', {}, rows.map(function (r) {
        return h('tr', {}, r.map(function (c, i) {
          return h(i === 0 ? 'th' : 'td', { 'data-label': headers[i], scope: i === 0 ? 'row' : null }, c);
        }));
      })));
  }
  function sentTable() {
    var sent = T.sent();
    if (!sent.length) return h('p', { class: 'vacio' }, t('tabla.vacio'));
    return table(['asunto', 'respuestas', 'fecha', 'estado', 'detalle'].map(function (k) { return t('tabla.' + k); }), sent.map(function (m) {
      var s = T.summary(m);
      return [subject(m), responsesCell(s), Dates.short(m.sentAt.slice(0, 10)),
        h('span', { class: 'etiquetas' },
          s.pending ? ui.tag(t('tabla.faltan', { n: s.pending }), 'pendiente')
            : s.incomplete ? ui.tag(t('tabla.sinCompletar', { n: s.incomplete }), 'pendiente') : ui.tag(t('tabla.completo'), 'correcto'),
          s.clearSi ? ui.tag(t('tabla.pregunta', { n: s.clearSi }), 'info') : null,
          s.clearNo ? ui.tag(t('tabla.explicacion', { n: s.clearNo }), 'pendiente') : null),
        ui.button(t('ver'), { 'data-key': 'ver-' + m.id, 'aria-label': t('ver.asunto', { asunto: subject(m) }), onclick: function () { showMessage(m, 'ver-' + m.id); } })];
    }), t('tabla.enviados'));
  }

  /* ---------- HOY ---------- */
  function when(date, time) {
    var day = Dates.long(date);
    return time ? t('fechas.aLas', { fecha: day, hora: time }) : day;
  }
  function week() {
    var d = Dates.today(), w = Dates.parse(d).getDay();
    // En fin de semana se enseña la semana siguiente.
    var monday = Dates.addDays(d, w === 0 ? 1 : w === 6 ? 2 : 1 - w);
    var all = T.dates();
    return h('ol', { class: 'semana' }, [0, 1, 2, 3, 4].map(function (i) {
      var day = Dates.addDays(monday, i), events = all.filter(function (x) { return x.date === day; });
      return h('li', { class: day === d ? 'es-hoy' : '' },
        h('p', { class: 'dia' }, h('span', {}, Dates.weekday(day)), ' ', h('strong', {}, Dates.short(day))),
        day === d ? ui.tag(t('semana.hoy'), 'info') : null,
        events.length ? h('ul', {}, events.map(function (e) {
          var title = App.local(e.title);
          return h('li', { lang: title.lang }, (e.time ? e.time + ' · ' : '') + title.text + (e.familyId ? ' (' + App.familyCode(e.familyId) + ')' : ''));
        })) : h('p', { class: 'secundario' }, t('semana.nada')));
    }));
  }
  function todos() {
    var list = [];
    T.inquiries().forEach(function (c) {
      if (!c.reply && !c.messageId) list.push({ key: 'c-' + c.id, text: t('todo.consulta', { familia: App.familyCode(c.familyId) }), due: Dates.addSchool(c.at.slice(0, 10), 2), href: '#/tutor/familias/' + c.familyId });
    });
    T.pending().forEach(function (x) {
      var onlyReason = !x.clear && x.value !== 'duda' && x.value !== 'hablar' && x.texts.every(function (c) { return c.kind === 'motivo'; });
      var kind = x.value === 'hablar' ? 'cita' : x.clear === 'no' && x.value !== 'entendido' ? 'noclaro' : onlyReason ? 'motivo' : 'duda';
      list.push({ key: 'r-' + x.messageId + '-' + x.familyId + '-' + x.at, text: t('todo.' + kind, { familia: App.familyCode(x.familyId) }), item: x, due: Dates.addSchool(x.at.slice(0, 10), 2), href: '#/tutor/familias/' + x.familyId });
    });
    T.drafts().forEach(function (m) {
      list.push({ key: 'b-' + m.id, text: t('todo.borrador', { asunto: subject(m) }), due: Dates.addSchool(m.createdAt.slice(0, 10), 1), href: '#/tutor/mensajes' });
    });
    T.dates().forEach(function (e) {
      if (e.kind === 'reunion' && e.date >= Dates.today()) list.push({ key: 'f-' + e.id, text: t('todo.preparar', { titulo: App.local(e.title).text }), due: e.date, href: '#/tutor/calendario' });
    });
    return list.sort(function (a, b) { return a.due.localeCompare(b.due); });
  }
  function todoList() {
    var list = todos();
    if (!list.length) return h('p', { class: 'vacio' }, t('todo.vacio'));
    return h('ul', { class: 'por-hacer' }, list.map(function (x) {
      var done = T.isDone(x.key), id = 'h-' + x.key;
      var due = done ? t('todo.hecha') : t(x.due < Dates.today() ? 'todo.pasado' : 'todo.limite', { fecha: Dates.long(x.due) });
      return h('li', { class: done ? 'hecho' : '' },
        h('input', { type: 'checkbox', id: id, checked: done, 'data-key': id, onchange: function (e) {
          var value = e.target.checked;
          T.setDone(x.key, value);
          App.render();
          ui.announce(t(value ? 'todo.marcada' : 'todo.desmarcada'));
        } }),
        h('div', {}, h('label', { for: id }, x.text),
          x.item ? h('p', { class: 'etiquetas asunto' }, itemTags(x.item)) : null,
          h('p', { class: 'secundario' }, due),
          h('a', { href: x.href, 'aria-label': t('ir.a', { texto: x.text }) }, t('ir'))));
    }));
  }
  function donut(pct) {
    var NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 42 42'); svg.setAttribute('class', 'rosco'); svg.setAttribute('aria-hidden', 'true');
    ['fondo-rosco', 'valor-rosco'].forEach(function (cls, i) {
      var c = document.createElementNS(NS, 'circle');
      c.setAttribute('cx', 21); c.setAttribute('cy', 21); c.setAttribute('r', 15.915); c.setAttribute('class', cls);
      if (i) { c.setAttribute('stroke-dasharray', pct + ' ' + (100 - pct)); c.setAttribute('stroke-dashoffset', 25); if (!pct) c.style.display = 'none'; }
      svg.appendChild(c);
    });
    return h('div', { class: 'rosco-caja' }, svg, h('span', { class: 'rosco-cifra' }, pct + ' %'));
  }
  function contactItem(c) {
    return h('li', {},
      h('a', { href: '#/tutor/familias/' + c.family.id }, App.familyCode(c.family.id)), ui.tag(t(c.tag), c.level),
      h('p', { class: 'secundario' }, c.reasons.map(function (r) { return t(r.key, { n: r.n }); }).join(' · ')));
  }
  function helpCard() {
    // Ofrece revisar un ejemplo ya escrito que tenga sentido ahora.
    var rep = T.repeated()[0];
    var meeting = T.dates().filter(function (d) { return d.kind === 'reunion' && d.date >= Dates.today(); })[0];
    var options = [];
    if (rep) options.push({ key: 'ayuda-falta-' + rep.student.id, type: 'falta', studentId: rep.student.id, text: t('ayuda.falta', { alumno: App.studentCode(rep.student.id), n: rep.count }) });
    if (meeting) options.push({ key: 'ayuda-reunion-' + meeting.id, type: 'reunion', studentId: null, event: meeting.date, text: t('ayuda.reunion') });
    var o = options.filter(function (x) { return !T.isHidden(x.key); })[0];
    return card('ayuda', t('ayuda.titulo'), 'ia', o ? [
      h('p', {}, o.text),
      h('p', { class: 'secundario' }, t('ayuda.nota')),
      h('div', { class: 'acciones' },
        ui.button(t('ayuda.revisar'), { class: 'boton principal', 'data-key': 'ayuda-revisar', onclick: function () {
          var d = fromTemplate(o.type, o.studentId, o.event);
          openEditor(d);
        } }),
        ui.button(t('ayuda.ahoraNo'), { class: 'boton texto', onclick: function () {
          T.hide(o.key); App.render(); ui.announce(t('ayuda.oculta'));
          document.getElementById('contenido').focus({ preventScroll: true });
        } }))
    ] : h('p', { class: 'vacio' }, t('ayuda.vacio')), { class: 'ayuda' });
  }
  function hoy() {
    var today = Dates.today(), totals = T.totals();
    var meeting = T.dates().filter(function (d) { return d.kind === 'reunion' && d.date >= today; })[0];
    var pendingMsgs = T.sent().filter(function (m) { return T.summary(m).pending; });
    var contacts = T.contacts();

    return h('div', { class: 'hoy' },
      h('div', { class: 'hoy-principal' },
        h('div', { class: 'fila-tres' },
          card('reunion', t('hoy.reunion'), 'calendario', meeting ? [
            h('p', { class: 'destacado' }, App.local(meeting.title).text),
            h('p', { class: 'cuando' }, when(meeting.date, meeting.time)),
            h('a', { class: 'boton principal', href: '#/tutor/calendario', 'aria-label': t('hoy.abrirCalendario') }, t('hoy.abrir'))
          ] : [h('p', { class: 'vacio' }, t('hoy.sinReunion')),
            h('a', { class: 'boton', href: '#/tutor/calendario' }, t('hoy.abrirCalendario'))], { class: 'reunion' }),
          card('participacion', t('hoy.participacion'), 'datos', [h('div', { class: 'participacion' }, donut(totals.percent),
            h('dl', {}, [['hoy.entendido', totals.entendido], ['hoy.dudas', totals.duda], ['hoy.hablar', totals.hablar], ['estadoc.si', totals.clearSi], ['estadoc.no', totals.clearNo]]
              .concat(totals.motivo ? [['answer.motivo', totals.motivo]] : []).map(function (x) {
              return h('div', {}, h('dt', {}, t(x[0])), h('dd', {}, x[1]));
            }))), h('p', { class: 'secundario' }, t('hoy.esperadas', { a: totals.answered, t: totals.total }))],
          { href: '#/tutor/datos', label: t('nav.datos') }),
          card('sin-respuesta', t('hoy.sinRespuesta'), 'mensajes', [
            h('p', { class: 'cifra' }, totals.pending),
            h('p', { class: 'secundario' }, t('hoy.respuestasFaltan')),
            h('ul', { class: 'progresos' }, pendingMsgs.slice(0, 3).map(function (m) {
              var s = T.summary(m);
              return h('li', {}, h('span', {}, subject(m)), h('span', { class: 'con-barra' }, ui.bar(s.pending, s.total), h('span', {}, t('hoy.faltan', { n: s.pending }))));
            }))
          ], { href: '#/tutor/mensajes', label: t('nav.mensajes') })),
        h('div', { class: 'fila-dos' },
          card('semana', t('semana.titulo'), 'calendario', week(), { href: '#/tutor/calendario', label: t('nav.calendario') }),
          card('contactar', t('hoy.contactar'), 'familias', contacts.length ? [h('ul', { class: 'contactos' }, contacts.slice(0, 4).map(contactItem)), contacts.length > 4 ? h('details', {}, h('summary', {}, t('hoy.verMas', { n: contacts.length - 4 })),
            h('ul', { class: 'contactos' }, contacts.slice(4).map(contactItem))) : null]
            : h('p', { class: 'vacio' }, t('hoy.nadie')), { href: '#/tutor/familias', label: t('nav.familias') })),
        card('enviados', t('tabla.enviados'), 'mensajes', sentTable())),
      h('div', { class: 'hoy-lateral' },
        card('por-hacer', t('hoy.porHacer'), 'hacer', todoList()),
        helpCard()));
  }

  /* ---------- CALENDARIO ---------- */
  function emptyDate() { return { title: '', date: '', time: '', familyId: '', kind: 'otra' }; }
  var dateForm = emptyDate();
  function field(label, control, id) {
    control.id = id;
    return h('div', { class: 'campo' }, h('label', { for: id }, label), control);
  }
  function calendario() {
    var today = Dates.today(), all = T.dates();
    var next = all.filter(function (d) { return d.date >= today; }), past = all.filter(function (d) { return d.date < today; });
    function list(items, emptyText) {
      if (!items.length) return h('p', { class: 'vacio' }, emptyText);
      return h('ul', { class: 'lista fechas' }, items.map(function (d) {
        var title = App.local(d.title);
        return h('li', {}, h('div', {}, h('p', { class: 'destacado', lang: title.lang }, title.text),
          h('p', {}, when(d.date, d.time))),
          ui.tag(d.familyId ? t('cal.solo', { familia: App.familyCode(d.familyId) }) : t('cal.grupo'), 'info'));
      }));
    }
    var error = h('p', { class: 'error', role: 'alert' });
    function bind(key, el) {
      el.value = dateForm[key];
      el.setAttribute('data-key', 'fecha-' + key);
      el.addEventListener('input', function () { dateForm[key] = el.value; error.textContent = ''; });
      return el;
    }
    var familyChoices = [h('option', { value: '' }, t('cal.grupo'))].concat(D.families.map(function (f) { return h('option', { value: f.id }, App.familyCode(f.id)); }));
    var form = h('form', { novalidate: true, onsubmit: function (e) {
      e.preventDefault();
      if (!dateForm.title.trim() || !dateForm.date) { error.textContent = t('cal.error'); return; }
      T.addDate({ title: dateForm.title.trim(), lang: App.lang, date: dateForm.date, time: dateForm.time, familyId: dateForm.familyId, kind: dateForm.kind });
      dateForm = emptyDate();
      App.render();
      ui.announce(t('cal.anadida'));
      document.getElementById('f-titulo').focus();
    } },
      field(t('cal.titulo'), bind('title', h('input', { type: 'text', maxlength: '80' })), 'f-titulo'),
      field(t('cal.tipo'), bind('kind', h('select', {}, ['otra', 'reunion', 'cita'].map(function (k) { return h('option', { value: k }, t('cal.' + k)); }))), 'f-tipo'),
      field(t('cal.dia'), bind('date', h('input', { type: 'date', min: today })), 'f-dia'),
      field(t('cal.hora'), bind('time', h('input', { type: 'time' })), 'f-hora'),
      field(t('cal.quien'), bind('familyId', h('select', {}, familyChoices)), 'f-quien'),
      error,
      h('button', { type: 'submit', class: 'boton principal', 'data-key': 'fecha-anadir' }, t('cal.anadir')));
    return h('div', { class: 'dos-columnas' },
      h('div', { class: 'pila' },
        card('cal-semana', t('semana.titulo'), 'calendario', week()),
        card('proximas', t('cal.proximas'), 'calendario', list(next, t('cal.proximasVacio'))),
        past.length ? card('pasadas', t('cal.pasadas'), 'cuando', list(past, '')) : null),
      h('div', { class: 'pila' }, card('anadir', t('cal.anadirTitulo'), 'mas', form)));
  }

  /* ---------- FALTAS ---------- */
  var NOTE = { presente: 'falt.notaPresente', retraso: 'falt.notaRetraso', falta: 'falt.notaFalta', justificada: 'falt.notaJustificada' };
  var STATUS_LEVEL = { presente: 'correcto', retraso: 'pendiente', falta: 'urgente', justificada: 'info' };
  function openStudent(st, anchor) {
    var today = Dates.today();
    var content = h('div', {});
    function current() { return T.attendance(today)[st.id] || 'presente'; }
    function paint() {
      var status = current();
      content.replaceChildren(
        h('fieldset', { class: 'opciones' }, h('legend', {}, t('falt.hoy')),
          STATUS.map(function (o) {
            var checked = status === o;
            return h('label', {}, h('input', { type: 'radio', name: 'estado', value: o, checked: checked, 'data-autofocus': checked, onchange: function () {
              T.setAttendance(today, st.id, o);
              App.render();
              paint();
              content.querySelector('input[value="' + o + '"]').focus();
              ui.announce(App.studentCode(st.id) + ': ' + t('estado.' + o) + '.');
            } }), h('span', {}, t('estado.' + o)));
          })),
        ui.button(t(status === 'justificada' ? 'falt.blanco' : 'falt.preparar'), { class: 'boton principal', onclick: function () {
          var now = current();
          openEditor(now === 'falta' || now === 'retraso' ? fromTemplate(now, st.id, null, today) : blank(st.id));
        } }, 'mensajes'),
        h('p', { class: 'secundario' }, t(NOTE[status])));
    }
    paint();
    ui.dialog(App.studentCode(st.id), content, { anchor: anchor, focusKey: 'ficha-' + st.id });
  }
  function faltas() {
    var today = Dates.today(), att = T.attendance(today);
    var count = { presente: 0, retraso: 0, falta: 0, justificada: 0 };
    var grid = h('ul', { class: 'fichas' }, D.students.map(function (st) {
      var status = att[st.id] || 'presente';
      count[status]++;
      return h('li', {}, h('button', { type: 'button', class: 'ficha ' + status, 'data-key': 'ficha-' + st.id, 'aria-haspopup': 'dialog',
        onclick: function (e) { openStudent(st, e.currentTarget); } },
        h('span', { class: 'iniciales', 'aria-hidden': 'true' }, st.id.slice(1)),
        h('span', { class: 'nombre' }, App.studentCode(st.id)),
        h('span', { class: 'valor' }, t('estado.' + status))));
    }));
    var repeated = T.repeated(), drafts = T.drafts();
    return h('div', { class: 'dos-columnas' },
      h('div', { class: 'pila' },
        h('p', { class: 'contadores' }, STATUS.map(function (s) { return ui.tag(t('falt.cuenta.' + s, { n: count[s] }), STATUS_LEVEL[s]); })),
        h('p', { class: 'secundario' }, t('falt.intro')),
        grid),
      h('div', { class: 'pila' },
        card('repetidas', t('falt.repetidas'), 'cuando', repeated.length ? repeated.map(function (x) {
          var code = App.studentCode(x.student.id);
          return h('div', { class: 'repetida' },
            h('p', {}, h('strong', {}, code), t('falt.repetida', { n: x.count })),
            h('ol', { class: 'tira', 'aria-label': t('falt.tira', { alumno: code }) }, x.days.map(function (d) {
              return h('li', { class: d.status },
                h('span', { 'aria-hidden': 'true' }, t('letraEstado.' + d.status)),
                h('span', { class: 'oculto' }, Dates.long(d.date) + ': ' + t('estado.' + d.status)));
            })),
            h('p', { class: 'secundario' }, t('falt.leyenda')));
        }) : h('p', { class: 'vacio' }, t('falt.sinRepetidas'))),
        card('pendientes', t('pend.titulo'), 'mensajes', drafts.length ? draftList(drafts) : h('p', { class: 'vacio' }, t('pend.vacio')))));
  }
  function draftList(drafts) {
    return h('ul', { class: 'lista' }, drafts.map(function (m) {
      return h('li', {}, h('div', {}, h('p', { class: 'destacado' }, subject(m)), ui.tag(t('pend.marca'), 'pendiente')),
        h('div', { class: 'acciones' },
          ui.button(t('pend.revisar'), { 'data-key': 'revisar-' + m.id, 'aria-label': t('pend.revisarAsunto', { asunto: subject(m) }), onclick: function () { editDraft(m); } }),
          ui.button(t('pend.borrar'), { class: 'boton texto', 'aria-label': t('pend.borrarAsunto', { asunto: subject(m) }), 'data-key': 'borrar-' + m.id, onclick: function () {
            ui.confirm(t('pend.confirmaTitulo'), t('pend.confirmaTexto'), t('pend.borrar'), function () {
              T.removeDraft(m.id); App.render(); ui.announce(t('pend.borrado')); document.getElementById('contenido').focus();
            });
          } })));
    }));
  }

  /* ---------- MENSAJES ---------- */
  function mensajes() {
    var drafts = T.drafts();
    return h('div', { class: 'pila' },
      card('plantillas', t('plant.titulo'), 'mas', h('div', { class: 'acciones' },
        Object.keys(D.templates).map(function (k) {
          return ui.button(t('plant.' + k), { 'data-key': 'plantilla-' + k, onclick: function () { openEditor(fromTemplate(k, null)); } }, D.templates[k].icon);
        }))),
      card('pend-mensajes', t('pend.titulo'), 'cuando', drafts.length ? draftList(drafts) : h('p', { class: 'vacio' }, t('pend.vacio'))),
      card('lista-enviados', t('tabla.enviados'), 'mensajes', sentTable()));
  }

  // Al cambiar de destinatario, los textos preparados se actualizan con el nuevo código.
  function changeStudent(d, next) {
    var old = d.studentId;
    if (old === next) return;
    var before = prepared(d);
    d.studentId = next;
    if (!D.templates[d.type]) return;
    d.absenceDate = absenceDay(d.type, next);
    d.base = baseFor(d.absenceDate, d.event);
    var after = prepared(d);
    function swap(fields, lang) {
      var same = -1;
      before.forEach(function (p, i) { if (sameText(fields, p[lang])) same = i; });
      if (same >= 0) return Object.assign({}, after[same][lang]);
      var from = D.context(old)[lang], to = D.context(next)[lang], out = {};
      PARTS.forEach(function (p) { out[p] = fields[p].split(from).join(to); });
      return out;
    }
    d.fields = swap(d.fields, d.lang);
    d.known = after;
    if (d.tr) {
      d.tr.fields = swap(d.tr.fields, App.other(d.lang));
      d.tr.reviewed = false;
      d.tr.source = JSON.stringify(trimmed(d.fields));
    }
  }

  // Aviso permanente sobre los textos de IA. Siempre con icono y texto, no solo color.
  function aiNotice(detail) {
    return h('div', { class: 'etiqueta-ia aviso-ia' }, ui.icon('ia'),
      h('div', {}, h('p', {}, t('ia.revisar')), detail ? h('p', { class: 'detalle-ia' }, detail) : null));
  }
  function editor() {
    if (!draft) draft = resume() || blank(null);
    var d = draft;
    var preview = h('div', {}), translationBox = h('div', {}), error = h('p', { class: 'error', role: 'alert' });
    var copyBox = h('p', { class: 'etiqueta-ia', role: 'status' });
    var controls = {}, revertBox, staleBox, reviewedBox;
    var other = App.other(d.lang);
    function previewLangNow() { return d.preview || App.lang; }
    var drawingsBox = h('div', {}), drawingsWarning, drawingsPreview;
    function paintCopy() {
      copyBox.hidden = !d.copied;
      copyBox.textContent = d.copied ? t(d.copied === 'cambiado' ? 'borr.copiaCambiado' : 'borr.copiaAusente') : '';
    }
    onCopy = paintCopy;

    function paintPreview() {
      var m = toMessage(d);
      var shown = Object.assign({}, m, { content: JSON.parse(JSON.stringify(m.content)) });
      PARTS.forEach(function (p) { if (!shown.content[d.lang][p]) shown.content[d.lang][p] = App.tIn(d.lang, 'ed.sinEscribir'); });
      preview.replaceChildren(App.family.messageCard(shown, previewLangNow(), { preview: true }));
      paintDrawingsPreview();
    }
    /* ---------- Dibujos del mensaje ---------- */
    function paintDrawingsPreview() {
      if (!drawingsPreview) return;
      var shown = App.sequence(d.pictos, drawingDates(d), previewLangNow(), 'h4');
      drawingsPreview.replaceChildren(shown || h('p', { class: 'nota' }, t(d.pictos.length ? 'dib.faltan' : 'dib.ninguno')));
      drawingsWarning.hidden = !(d.pictos.length && drawingsMayDiffer(d));
    }
    function kindOf(item) { return t('nom.' + item.p); }
    function changeDrawings(focusKey, message) {
      touch();
      error.textContent = '';
      paintDrawings(); paintDrawingsPreview();
      var el = focusKey && drawingsBox.querySelector('[data-key="' + focusKey + '"]');
      if (el) el.focus();
      if (message) ui.announce(message);
    }
    function move(i, step) {
      var j = i + step, x = d.pictos[i];
      d.pictos[i] = d.pictos[j]; d.pictos[j] = x;
      // El foco sigue al dibujo; en un extremo pasa al otro botón.
      var edge = j === 0 || j === d.pictos.length - 1;
      var dir = step < 0 ? (edge && j === 0 ? 'bajar' : 'subir') : (edge && j > 0 ? 'subir' : 'bajar');
      changeDrawings('dib-' + dir + '-' + j, t('dib.movido', { nombre: kindOf(x), n: j + 1 }));
    }
    // Dibujos que se pueden añadir. Los de día y hora enseñan una fecha concreta del mensaje.
    function palette() {
      var templated = !!D.templates[d.type], dates = drawingDates(d);
      var when = [];
      if (d.type === 'falta' || d.type === 'retraso') when = [{ p: 'dia', l: 'ese', f: 'dia' }, { p: 'plazo', l: 'antes', f: 'plazo' }];
      else if (d.type === 'reunion') when = [{ p: 'dia', l: 'dia', f: 'evento' }, { p: 'hora', l: 'hora', f: 'hora' }];
      else if (d.type === 'tarea') when = [{ p: 'plazo', l: 'entrega', f: 'evento' }];
      else if (!templated) when = [{ p: 'dia', l: 'dia', f: 'fecha' }, { p: 'plazo', l: 'antes', f: 'fecha' }, { p: 'hora', l: 'hora', f: 'hora' }];
      var rest = [['alumno', 'hijo'], ['falta', 'noVenido'], ['retraso', 'tarde'], ['reunion', 'reunion'], ['ven', 'ven'], ['tarea', 'tarea'],
        ['preguntarComo', 'preguntaComo'], ['rato', 'rato'], ['entregar', 'entregar'], ['casa', 'hablarCasa'], ['escribir', 'motivo'],
        ['escribirSi', 'motivoSi'], ['hablar', 'habla'], ['traer', 'traer'], ['firmar', 'firmar'], ['llamar', 'llamar'], ['salida', 'salida'], ['leer', 'leer']]
        .map(function (x) { return { p: x[0], l: x[1] }; });
      return { list: when.concat(rest), dates: dates };
    }
    var LABELS = ['hijo', 'noVenido', 'tarde', 'ese', 'dia', 'antes', 'entrega', 'hora', 'motivo', 'motivoSi', 'reunion', 'ven', 'tarea',
      'preguntaComo', 'rato', 'entregar', 'hablarCasa', 'escribe', 'habla', 'traer', 'firmar', 'llamar', 'salida', 'leer'];
    function miniature(item, dates) {
      var value = item.f && dates[item.f];
      if (item.p === 'hora') return App.clock(value || '12:00');
      if (item.p === 'dia' || item.p === 'plazo') return value ? App.leaf(value, item.p === 'plazo') : App.picto('cuando');
      return App.picto(item.p);
    }
    function paintDrawings() {
      var source = palette(), dates = source.dates, full = d.pictos.length >= 5;
      drawingsWarning = h('p', { class: 'etiqueta-ia', role: 'status' }, t('dib.revisar'));
      drawingsPreview = h('div', {});
      var extra = null;
      if (!D.templates[d.type]) {
        var date = h('input', { type: 'date', value: d.extra.fecha, 'data-key': 'dib-fecha', onchange: function () { d.extra.fecha = date.value; changeDrawings('dib-fecha'); } });
        var time = h('input', { type: 'time', value: d.extra.hora, 'data-key': 'dib-hora', onchange: function () { d.extra.hora = time.value; changeDrawings('dib-hora'); } });
        extra = h('div', { class: 'campos-dos' }, field(t('dib.fecha'), date, 'dib-fecha'), field(t('dib.hora'), time, 'dib-hora'));
      }
      var chosen = d.pictos.length ? h('ol', { class: 'elegidos', 'aria-label': t('dib.elegidos') }, d.pictos.map(function (x, i) {
        var value = x.f && dates[x.f];
        var name = kindOf(x) + (value ? ' (' + (x.f === 'hora' ? value : Dates.long(value)) + ')' : '');
        var select = h('select', { 'data-key': 'dib-texto-' + i, onchange: function () { x.l = select.value; changeDrawings('dib-texto-' + i); } },
          LABELS.map(function (l) { return h('option', { value: l }, t('rot.' + l)); }));
        select.value = x.l;
        function act(key, label, disabled, fn) {
          return h('button', { type: 'button', class: 'boton', disabled: disabled, 'data-key': 'dib-' + key + '-' + i,
            'aria-label': t('dib.accion', { accion: label, n: i + 1, nombre: kindOf(x) }), onclick: fn }, label);
        }
        return h('li', {}, h('span', { class: 'paso-num', 'aria-hidden': 'true' }, i + 1), miniature(x, dates),
          h('span', { class: 'destacado' }, name),
          field(t('dib.texto', { n: i + 1 }), select, 'dib-texto-' + i),
          h('span', { class: 'acciones' },
            act('subir', t('dib.subir'), i === 0, function () { move(i, -1); }),
            act('bajar', t('dib.bajar'), i === d.pictos.length - 1, function () { move(i, 1); }),
            act('quitar', t('dib.quitar'), false, function () {
              d.pictos.splice(i, 1);
              changeDrawings(d.pictos.length ? 'dib-quitar-' + Math.min(i, d.pictos.length - 1) : 'dib-anadir-0', t('dib.quitado', { nombre: kindOf(x) }));
            })));
      })) : null;
      var add = h('div', { class: 'paleta', role: 'group', 'aria-label': t('dib.anadir') }, source.list.map(function (x, i) {
        var missing = !!x.f && !dates[x.f];
        var value = x.f && dates[x.f];
        return h('button', { type: 'button', class: 'boton', disabled: full || missing, 'data-key': 'dib-anadir-' + i, onclick: function () {
          d.pictos.push(Object.assign({}, x));
          changeDrawings(d.pictos.length >= 5 ? 'dib-quitar-4' : 'dib-anadir-' + i, t('dib.anadido', { nombre: kindOf(x) }));
        } }, miniature(x, dates), h('span', {}, kindOf(x) + (value ? ': ' + (x.f === 'hora' ? value : Dates.short(value)) : '')));
      }));
      drawingsBox.replaceChildren(h('section', { class: 'dibujos-editor', 'aria-labelledby': 'dib-titulo' },
        h('h3', { id: 'dib-titulo' }, t('dib.editor')),
        h('p', { class: 'secundario' }, t('dib.ayuda')),
        drawingsWarning,
        D.templates[d.type] ? null : h('p', { class: 'nota' }, t('dib.revisarLibre')),
        extra, chosen,
        h('details', { open: !!d.paletteOpen, ontoggle: function (e) { d.paletteOpen = e.target.open; } },
          h('summary', { 'data-key': 'dib-abrir' }, t('dib.anadir')),
          full ? h('p', { class: 'nota' }, t('dib.lleno')) : null, add),
        h('div', { class: 'acciones' },
          D.templates[d.type] ? ui.button(t('dib.plantilla'), { 'data-key': 'dib-plantilla', onclick: function () { d.pictos = D.sequence(d.type); changeDrawings('dib-plantilla'); } }) : null,
          d.pictos.length ? ui.button(t('dib.todos'), { class: 'boton texto', 'data-key': 'dib-todos', onclick: function () { d.pictos = []; changeDrawings('dib-abrir'); } }) : null),
        h('h4', {}, t('dib.previa')), drawingsPreview));
    }
    // Avisa si el original ha cambiado después de traducirlo: hay que volver a marcarlo.
    function checkOutdated() {
      if (!d.tr) return;
      var stale = outdated(d);
      if (stale) d.tr.reviewed = false;
      if (staleBox) staleBox.hidden = !stale;
      if (reviewedBox) reviewedBox.checked = d.tr.reviewed;
    }
    // Una plantilla cambiada puede volver al texto preparado.
    function checkChanged() { if (revertBox) revertBox.hidden = !!matching(d); }
    function revert() {
      ui.confirm(t('ed.volverFacil'), t('ed.volverTexto'), t('ed.volver'), function () {
        d.fields = Object.assign({}, d.known[0][d.lang]); d.ai = true;
        touch();
        App.render();
        document.getElementById('e-que').focus();
        ui.announce(t('ed.vuelto'));
      });
    }

    function translate() {
      var match = matching(d);
      var example = match ? match[other] : null;
      function apply() {
        touch();
        d.tr = {
          to: other, reviewed: false, assisted: !!example, honest: !example,
          fields: example ? Object.assign({}, example) : { que: '', hacer: '', cuando: '', casa: '' },
          source: JSON.stringify(trimmed(d.fields))
        };
        paintTranslation(); paintPreview();
        document.getElementById(example ? 'tr-estado' : 'tr-que').focus();
        ui.announce(t(example ? 'tr.lista' : 'tr.sinEjemplo'));
      }
      var written = d.tr && PARTS.some(function (p) { return d.tr.fields[p].trim(); });
      if (!written) return apply();
      // Sin ejemplo para este texto, se conserva lo que ya haya.
      if (!example) {
        d.tr.honest = true;
        touch();
        paintTranslation();
        document.getElementById('tr-que').focus();
        return ui.announce(t('tr.sinEjemplo'));
      }
      if (sameText(d.tr.fields, example)) return apply();
      ui.confirm(t('tr.sustituirTitulo'), t('tr.sustituirTexto'), t('tr.sustituir'), apply);
    }
    function paintTranslation() {
      var button = ui.button(t('tr.boton'), { 'data-key': 'e-traducir', onclick: translate }, 'ia');
      var head = [h('h3', { id: 'tr-titulo' }, t('tr.titulo', { lengua: t('lengua.' + other) })), h('div', {}, button)];
      staleBox = reviewedBox = null;
      if (!d.tr) {
        translationBox.replaceChildren(h('section', { class: 'traduccion', 'aria-labelledby': 'tr-titulo' }, head,
          h('p', { class: 'secundario' }, t('tr.sinMarcar'))));
        return;
      }
      staleBox = h('p', { class: 'etiqueta-ia desfasada', role: 'status' }, t('tr.desfasada'));
      reviewedBox = h('input', { type: 'checkbox', id: 'tr-revisada', checked: d.tr.reviewed, 'data-key': 'tr-revisada', onchange: function () {
        d.tr.reviewed = reviewedBox.checked;
        touch();
        // Al marcarla, la tutoría da por buena la traducción del texto tal como está ahora.
        if (d.tr.reviewed) d.tr.source = JSON.stringify(trimmed(d.fields));
        error.textContent = '';
        checkOutdated(); paintPreview();
      } });
      var status = d.tr.assisted ? h('p', { id: 'tr-estado', tabindex: '-1', class: 'etiqueta-ia' }, t('tr.etiqueta'))
        : h('p', { id: 'tr-estado', class: 'nota' }, t(d.tr.honest ? 'tr.sinEjemplo' : 'tr.aMano'));
      translationBox.replaceChildren(h('section', { class: 'traduccion', 'aria-labelledby': 'tr-titulo' }, head, status,
        d.tr.assisted && d.tr.honest ? h('p', { class: 'nota' }, t('tr.sinEjemplo')) : null,
        staleBox,
        PARTS.map(function (p) {
          var el = h('textarea', { rows: '3', maxlength: '400', value: d.tr.fields[p], lang: other, 'data-key': 'tr-' + p,
            oninput: function () { d.tr.fields[p] = el.value; el.removeAttribute('aria-invalid'); error.textContent = ''; touch(); paintPreview(); } });
          return field(t('tr.campo', { campo: t('msg.' + p), lengua: t('lengua.' + other) }), el, 'tr-' + p);
        }),
        h('label', { class: 'casilla', for: 'tr-revisada' }, reviewedBox, h('span', {}, t('tr.revisada'))),
        h('p', { class: 'secundario' }, t('tr.sinMarcar')),
        ui.button(t('tr.quitar'), { class: 'boton texto', onclick: function () {
          d.tr = null; touch(); paintTranslation(); paintPreview();
          translationBox.querySelector('[data-key="e-traducir"]').focus();
        } })));
      checkOutdated();
    }

    function area(key) {
      var el = h('textarea', { rows: '3', maxlength: '400', value: d.fields[key], required: true, lang: d.lang, 'data-key': 'e-' + key,
        oninput: function () { d.fields[key] = el.value; el.removeAttribute('aria-invalid'); error.textContent = ''; touch(); checkOutdated(); checkChanged(); paintPreview(); } });
      controls[key] = el;
      return field(t('msg.' + key), el, 'e-' + key);
    }
    function complete() {
      var missing = Object.keys(controls).filter(function (k) { return !d.fields[k].trim(); });
      missing.forEach(function (k) { controls[k].setAttribute('aria-invalid', 'true'); });
      if (missing.length) { error.textContent = t('ed.incompleto'); controls[missing[0]].focus(); return false; }
      if (d.tr && d.tr.reviewed) {
        var gaps = PARTS.filter(function (p) { return !d.tr.fields[p].trim(); });
        gaps.forEach(function (p) { document.getElementById('tr-' + p).setAttribute('aria-invalid', 'true'); });
        if (gaps.length) { error.textContent = t('tr.incompleta'); document.getElementById('tr-' + gaps[0]).focus(); return false; }
      }
      // Los dibujos son opcionales, pero a medias no se envían.
      var dates = drawingDates(d);
      var noData = d.pictos.some(function (x) { return x.f && !dates[x.f]; });
      if (noData || (d.pictos.length && d.pictos.length < 3)) {
        error.textContent = t(noData ? 'dib.sinFecha' : 'dib.faltan');
        drawingsBox.querySelector('h3').setAttribute('tabindex', '-1');
        drawingsBox.querySelector('h3').focus();
        return false;
      }
      return true;
    }

    var typeSelect = h('select', { value: d.type, 'data-key': 'e-tipo', onchange: function () {
      var type = typeSelect.value;
      function apply() {
        var next = type === 'libre' ? blank(d.studentId) : fromTemplate(type, d.studentId, null, null, d.lang);
        next.id = d.id; next.rev = d.rev; next.lang = d.lang; next.copied = d.copied;
        draft = next;
        touch();
        App.render();
        ui.announce(t(type === 'libre' ? 'ed.enBlanco' : 'ed.aplicada'));
      }
      var written = PARTS.some(function (p) { return d.fields[p].trim(); }) && !matching(d);
      // Solo se pregunta si se perdería algo escrito a mano; un ejemplo sin tocar se puede volver a pedir.
      var match = matching(d);
      var translated = d.tr && PARTS.some(function (p) { return d.tr.fields[p].trim(); }) && !(match && sameText(d.tr.fields, match[other]));
      var chosen = d.pictos.length && JSON.stringify(d.pictos) !== JSON.stringify(D.sequence(d.type));
      if (written || translated || chosen) {
        typeSelect.value = d.type;
        ui.confirm(t('ed.cambiarTitulo'), t('ed.cambiarTexto'), t('ed.cambiar'), apply);
      } else apply();
    } }, h('option', { value: 'libre' }, t('tipo.libre')),
      Object.keys(D.templates).map(function (k) { return h('option', { value: k }, t('tipo.' + k)); }));

    var studentSelect = h('select', { value: d.studentId || '', 'data-key': 'e-para', onchange: function () {
      changeStudent(d, studentSelect.value || null);
      touch();
      App.render();
    } }, h('option', { value: '' }, t('cal.grupo')), D.students.map(function (s) {
      return h('option', { value: s.id }, codes(s.id) + ' (' + App.studentCode(s.id) + ')');
    }));

    var langSelect = h('select', { value: d.lang, 'data-key': 'e-lengua', onchange: function () {
      var match = matching(d);
      d.lang = langSelect.value; d.preview = d.lang; d.tr = null;
      // Un texto preparado que no se ha tocado cambia de lengua; lo escrito a mano se deja igual.
      if (match) d.fields = Object.assign({}, match[d.lang]);
      touch();
      App.render();
    } }, h('option', { value: 'es' }, t('lengua.Es')), h('option', { value: 'eu' }, t('lengua.Eu')));

    var previewLang = h('div', { class: 'selector', role: 'group', 'aria-label': t('ed.previaLengua') },
      [['es', 'Castellano'], ['eu', 'Euskara']].map(function (l) {
        return h('button', { type: 'button', class: 'boton', lang: l[0], 'aria-pressed': previewLangNow() === l[0] ? 'true' : 'false', 'data-key': 'previa-' + l[0], onclick: function (e) {
          d.preview = l[0];
          var pressed = e.currentTarget;
          Array.prototype.forEach.call(pressed.parentNode.children, function (b) { b.setAttribute('aria-pressed', b === pressed ? 'true' : 'false'); });
          paintPreview();
        } }, l[1]);
      }));

    function review() {
      if (!complete()) return;
      var m = toMessage(d);
      var state = d.id ? T.draftState(d.id, d.rev) : 'ok';
      ui.dialog(t('ed.revisarTitulo'), [
        state === 'ok' ? null : h('p', { class: 'etiqueta-ia' }, t(state === 'cambiado' ? 'borr.avisoCambiado' : 'borr.avisoAusente')),
        h('p', {}, h('strong', {}, t('para') + ' '), recipientsText(d.studentId)),
        h('p', { class: 'secundario' }, m.translation ? t('ed.dosLenguas') : t('ed.unaLengua', { lengua: t('lengua.' + d.lang) })),
        m.pictos.length ? h('p', { class: 'nota' }, t('dib.nota')) : h('p', { class: 'nota' }, t('dib.ninguno')),
        m.pictos.length && drawingsMayDiffer(d) ? h('p', { class: 'etiqueta-ia' }, t('dib.revisar')) : null,
        App.family.messageCard(m, previewLangNow(), { preview: true, pictos: true }),
        h('p', { class: 'nota' }, t('ed.simulado')),
        d.tr && !m.translation ? h('p', { class: 'etiqueta-ia' }, t('ed.trFuera')) : null,
        // Junto a los botones: es lo que está a la vista al abrirse el diálogo, también en el móvil.
        m.ai || (m.translation && m.translation.assisted) ? aiNotice() : null,
        h('div', { class: 'acciones' },
          ui.button(t('ed.enviar'), { class: 'boton principal', 'data-key': 'e-enviar', onclick: function () {
            clearTimeout(saveTimer);
            T.send(saveEditing(d).id);
            forget();
            ui.closeDialog(true);
            App.go('#/tutor/mensajes');
            ui.announce(t('ed.enviado'));
          } }),
          ui.button(t('ed.seguir'), { onclick: function () { ui.closeDialog(); }, 'data-autofocus': true }))
      ], { focusKey: 'e-revisar' });
    }

    var form = h('form', { class: 'tarjeta', novalidate: true, onsubmit: function (e) { e.preventDefault(); review(); } },
      aiNotice(d.ai ? t('ed.usaIa') : null),
      copyBox,
      h('div', { class: 'campos-dos' }, field(t('ed.plantilla'), typeSelect, 'e-tipo'), field(t('ed.lengua'), langSelect, 'e-lengua')),
      field(t('ed.para'), studentSelect, 'e-para'),
      h('p', { class: 'secundario' }, t('ed.recibiran', { quien: recipientsText(d.studentId) })),
      D.templates[d.type] ? null : h('section', { class: 'guia-facil', 'aria-labelledby': 'guia-titulo' },
        h('h3', { id: 'guia-titulo' }, t('guia.titulo')), h('p', {}, t('guia.nota')),
        h('ul', {}, [1, 2, 3, 4].map(function (i) { return h('li', {}, t('guia.' + i)); }))),
      PARTS.map(area),
      revertBox = D.templates[d.type] ? h('div', {}, ui.button(t('ed.volverFacil'), { 'data-key': 'e-volver', onclick: revert })) : null,
      translationBox,
      drawingsBox,
      error,
      h('div', { class: 'acciones' },
        h('button', { type: 'submit', class: 'boton principal', 'data-key': 'e-revisar' }, t('ed.revisar')),
        ui.button(t('ed.guardar'), { 'data-key': 'e-guardar', onclick: function () {
          clearTimeout(saveTimer);
          var r = saveEditing(d);
          draft = null;
          App.go('#/tutor/mensajes');
          ui.announce(t(r.copied ? (r.copied === 'cambiado' ? 'borr.copiaCambiado' : 'borr.copiaAusente') : 'ed.guardado'));
        } }),
        h('a', { class: 'boton texto', href: '#/tutor/mensajes' }, t('borr.salir'))));
    paintDrawings(); paintTranslation(); paintPreview(); paintCopy(); checkChanged();
    return h('div', { class: 'editor' }, form,
      h('section', { class: 'vista-previa', 'aria-labelledby': 'vp-titulo' },
        h('h2', { id: 'vp-titulo' }, t('ed.asiLoVera')), previewLang, preview));
  }

  /* ---------- FAMILIAS ---------- */
  var meetingForm = {};
  function pendingOf(fid) {
    return T.inquiries().filter(function (c) { return c.familyId === fid && !c.reply && !c.messageId; }).length +
      T.pending().filter(function (x) { return x.familyId === fid; }).length;
  }
  var logroForms = {};
  // Las dos partes de «Familias».
  function familyParts(current) {
    return h('nav', { class: 'partes', 'aria-label': t('logros.apartados') },
      [['', t('nav.familias')], ['logros', t('logros.titulo')]].map(function (x) {
        return h('a', { class: 'boton', href: '#/tutor/familias' + (x[0] ? '/' + x[0] : ''), 'aria-current': x[0] === current ? 'page' : null, 'data-key': 'parte-' + (x[0] || 'familias') }, x[1]);
      }));
  }
  function noRecent(studentId) {
    return T.recentAchievement(studentId) ? null : ui.tag(t('logros.sinReciente'), 'info');
  }
  function categoryTag(a) { return a.category ? ui.tag(t('logros.cat.' + a.category), 'info') : null; }
  function logros(studentId) {
    var st = studentId && store.studentInfo(studentId);
    var list = h('nav', { class: 'tarjeta lista-familias', 'aria-label': t('logros.alumnado') }, h('ul', {}, D.students.map(function (s) {
      return h('li', {}, h('a', { href: '#/tutor/familias/logros/' + s.id, 'aria-current': st && s.id === st.id ? 'page' : null, 'data-key': 'logro-' + s.id },
        h('span', {}, App.studentCode(s.id)), noRecent(s.id)));
    })));
    var about = h('p', { class: 'secundario' }, t('logros.sinRecienteNota'));
    if (!st) return h('div', { class: 'familias sin-eleccion logros' }, list, h('div', { class: 'pila' },
      h('p', { class: 'vacio' }, t('logros.elige')), about));

    var code = App.studentCode(st.id);
    var f = logroForms[st.id] || (logroForms[st.id] = { id: null, es: '', eu: '', category: '' });
    var shared = T.achievements(st.id);
    var error = h('p', { id: 'logro-error', class: 'error', role: 'alert' });
    // La casilla nunca viene marcada: el acuerdo se confirma cada vez.
    var agree = h('input', { type: 'checkbox', id: 'logro-acuerdo', required: true, 'data-key': 'logro-acuerdo', onchange: function () { error.textContent = ''; agree.removeAttribute('aria-invalid'); } });
    var areas = ['es', 'eu'].map(function (l) {
      var el = h('textarea', { rows: '3', maxlength: '200', lang: l, value: f[l], 'data-key': 'logro-texto-' + l, oninput: function () { f[l] = el.value; error.textContent = ''; el.removeAttribute('aria-invalid'); } });
      return el;
    });
    var category = h('select', { 'data-key': 'logro-tipo', onchange: function () { f.category = category.value; } },
      ['', 'esfuerzo', 'avance', 'convivencia'].map(function (k) { return h('option', { value: k }, t('logros.cat.' + (k || 'ninguna'))); }));
    category.value = f.category;
    function focusTitle() { document.getElementById('logro-alumno').focus(); }
    var form = h('form', { novalidate: true, onsubmit: function (e) {
      e.preventDefault();
      if (!f.es.trim() && !f.eu.trim()) { error.textContent = t('logros.errorTexto'); areas[0].setAttribute('aria-invalid', 'true'); areas[0].focus(); return; }
      if (!agree.checked) { error.textContent = t('logros.errorAcuerdo'); agree.setAttribute('aria-invalid', 'true'); agree.focus(); return; }
      var correcting = !!f.id;
      if (!T.shareAchievement({ id: f.id, studentId: st.id, es: f.es, eu: f.eu, category: f.category, consent: agree.checked })) return;
      delete logroForms[st.id];
      App.render();
      focusTitle();
      ui.announce(t(correcting ? 'logros.cambiado' : 'logros.compartido'));
    } },
      h('p', { class: 'nota' }, t('logros.recordatorio')),
      ['es', 'eu'].map(function (l, i) { return field(t('logro.campo', { lengua: t('lengua.' + l) }), areas[i], 'logro-' + l); }),
      h('p', { class: 'secundario' }, t('logros.lenguas')),
      field(t('logros.tipo'), category, 'logro-categoria'),
      h('label', { class: 'casilla', for: 'logro-acuerdo' }, agree, h('span', {}, t('logros.acuerdo', { alumno: code }))),
      error,
      h('div', { class: 'acciones' },
        h('button', { type: 'submit', class: 'boton principal', 'data-key': 'logro-compartir' }, t(f.id ? 'logros.guardarCambios' : 'logros.compartir')),
        f.id ? ui.button(t('cancelar'), { 'data-key': 'logro-cancelar', onclick: function () { delete logroForms[st.id]; App.render(); focusTitle(); } }) : null));

    var history = shared.length ? h('ul', { class: 'lista logros-lista' }, shared.map(function (a, i) {
      var x = App.local(a.text);
      return h('li', {}, h('div', {},
        h('p', { class: 'texto-libre', lang: x.lang }, x.text),
        h('p', { class: 'secundario' }, t('logros.fecha', { fecha: Dates.long(a.at.slice(0, 10)) })),
        h('p', { class: 'etiquetas' }, categoryTag(a), i ? null : ui.tag(t('logros.visible'), 'correcto'))),
        h('div', { class: 'acciones' },
          ui.button(t('editar.boton'), { 'data-key': 'corregir-' + a.id, 'aria-label': t('editar.botonDe', { texto: x.text }), onclick: function () {
            logroForms[st.id] = { id: a.id, es: a.text.es, eu: a.text.eu, category: a.category };
            App.render();
            document.getElementById('logro-' + (a.text.es ? 'es' : 'eu')).focus();
          } }),
          ui.button(t('logros.retirar'), { class: 'boton texto', 'data-key': 'retirar-' + a.id, 'aria-label': t('logros.retirarDe', { texto: x.text }), onclick: function () {
            ui.confirm(t('logros.retirarTitulo'), t('logros.retirarTexto'), t('logros.retirar'), function () {
              T.withdrawAchievement(a.id); delete logroForms[st.id]; App.render(); focusTitle(); ui.announce(t('logros.retirado'));
            });
          } })));
    })) : h('p', { class: 'vacio' }, t('logros.vacio'));

    return h('div', { class: 'familias con-eleccion logros' }, list, h('div', { class: 'pila' },
      h('div', {}, h('a', { class: 'volver', href: '#/tutor/familias/logros' }, t('logros.todos')),
        h('h2', { id: 'logro-alumno', tabindex: '-1' }, code),
        h('p', { class: 'secundario' }, t('logros.quien', { quien: codes(st.id) })),
        noRecent(st.id)),
      card('logro-nuevo', t('logros.personal'), 'entendido', form),
      card('logros-compartidos', t('logros.lista'), 'familias', history),
      about));
  }
  function familias(fid, item) {
    if (fid === 'logros') return h('div', { class: 'pila' }, familyParts('logros'), logros(item));
    var chosen = fid && store.familyInfo(fid);
    var list = h('nav', { class: 'tarjeta lista-familias', 'aria-label': t('fam.lista') }, h('ul', {}, D.families.map(function (f) {
      var n = pendingOf(f.id);
      return h('li', {}, h('a', { href: '#/tutor/familias/' + f.id, 'aria-current': chosen && f.id === fid ? 'page' : null, 'data-key': 'fam-' + f.id },
        h('span', {}, App.familyCode(f.id)), n ? ui.tag(t('fam.porResponder', { n: n }), 'urgente') : null));
    })));
    if (!chosen) {
      var waiting = D.families.filter(function (f) { return pendingOf(f.id); });
      return h('div', { class: 'pila' }, familyParts(''), h('div', { class: 'familias sin-eleccion' }, list, h('div', { class: 'pila' },
        card('por-responder', t('fam.tituloPorResponder'), 'preguntar', waiting.length ? h('ul', { class: 'lista' }, waiting.map(function (f) {
          return h('li', {}, h('a', { href: '#/tutor/familias/' + f.id }, App.familyCode(f.id)), ui.tag(t('fam.porResponder', { n: pendingOf(f.id) }), 'urgente'));
        })) : h('p', { class: 'vacio' }, t('fam.nada'))),
        h('p', { class: 'vacio' }, t('fam.elige')))));
    }

    var api = store.family(fid), student = store.studentInfo(chosen.studentId), code = App.familyCode(fid);
    var open = T.pending().filter(function (x) { return x.familyId === fid; });
    // Lo que tiene textos sin contestar se atiende en «Consultas»; aquí, el resto. Sin repetir.
    var requests = open.filter(function (x) { return !x.texts.length; });
    var inquiries = T.inquiries().filter(function (c) { return c.familyId === fid; });
    var appointments = T.dates().filter(function (d) { return d.familyId === fid; });
    var messages = api.messages();
    function focusMain() { document.getElementById('contenido').focus({ preventScroll: true }); }

    var requestCard = requests.length ? card('atender', t('fam.atender'), 'hablar', h('ul', { class: 'lista' }, requests.map(function (r) {
      return h('li', {}, h('div', {}, h('p', { class: 'etiquetas' }, itemTags(r)), h('p', {}, subject(r.message))),
        ui.button(t('fam.atendida'), { 'aria-label': t('fam.atendidaAsunto', { asunto: subject(r.message) }), onclick: function () {
          T.attend(r.messageId, fid); App.render(); ui.announce(t('fam.marcada')); focusMain();
        } }));
    }))) : null;

    var all = T.messages();
    // Las consultas sobre un mismo mensaje van juntas, bajo una sola cabecera.
    var groups = [], byMessage = {};
    inquiries.forEach(function (c) {
      var group = c.messageId && byMessage[c.messageId];
      if (!group) {
        groups.push(group = { messageId: c.messageId, list: [] });
        if (c.messageId) byMessage[c.messageId] = group;
      }
      group.list.unshift(c);
    });
    var inquiryCard = card('consultas', t('fam.consultas'), 'preguntar', groups.length ? groups.map(function (g) {
      var message = all.filter(function (m) { return m.id === g.messageId; })[0];
      var item = open.filter(function (x) { return x.messageId === g.messageId && x.texts.length; })[0];
      return h('div', { class: 'grupo-consulta' },
        message ? h('p', { class: 'etiquetas' }, item ? itemTags(item, true) : null, h('span', { class: 'secundario' }, t('tipoc.sobre', { asunto: subject(message) }))) : null,
        g.list.map(function (c) { return inquiryBlock(c, 'resp-', focusMain); }));
    }) : h('p', { class: 'vacio' }, t('fam.sinConsultas')));

    var mf = meetingForm[fid] || (meetingForm[fid] = { date: '', time: '' });
    var meetError = h('p', { class: 'error', role: 'alert' });
    var date = h('input', { type: 'date', min: Dates.today(), value: mf.date, 'data-key': 'cita-dia', oninput: function () { mf.date = date.value; meetError.textContent = ''; } });
    var time = h('input', { type: 'time', value: mf.time, 'data-key': 'cita-hora', oninput: function () { mf.time = time.value; meetError.textContent = ''; } });
    var meetingCard = card('citas', t('fam.citas'), 'calendario', [
      appointments.length ? h('ul', { class: 'lista' }, appointments.map(function (a) {
        return h('li', {}, h('span', {}, App.local(a.title).text), h('span', {}, when(a.date, a.time)));
      })) : h('p', { class: 'vacio' }, t('fam.sinCitas')),
      h('form', { novalidate: true, onsubmit: function (e) {
        e.preventDefault();
        if (!mf.date || !mf.time) { meetError.textContent = t('fam.errorCita'); return; }
        T.addDate({ titles: { es: 'Cita con la tutoría', eu: 'Hitzordua tutorearekin' }, date: mf.date, time: mf.time, familyId: fid, kind: 'cita' });
        delete meetingForm[fid]; App.render();
        ui.announce(t('fam.citaAnadida')); focusMain();
      } }, h('div', { class: 'campos-dos' }, field(t('fam.diaCita'), date, 'c-dia'), field(t('fam.hora'), time, 'c-hora')), meetError,
        h('button', { type: 'submit', class: 'boton', 'data-key': 'cita-proponer' }, t('fam.proponer')))
    ]);

    var history = card('historial', t('fam.historial'), 'mensajes', messages.length ? table([t('fam.mensaje'), t('tabla.fecha'), t('fam.respuesta'), t('fam.claro')], messages.map(function (m) {
      var r = api.response(m.id) || {};
      return [App.local(m.title).text, Dates.short(m.sentAt.slice(0, 10)), r.value ? valueTag(r.value) : ui.tag(t('msg.sinResponder'), 'info'),
        r.value ? clearTag(r) : ui.tag(t('msg.sinResponder'), 'info')];
    }), t('fam.historialDe', { familia: code })) : h('p', { class: 'vacio' }, t('fam.sinMensajes')));

    var latest = T.achievements(student.id)[0], latestText = latest && App.local(latest.text);
    var achievementCard = card('logro-familia', t('logros.personal'), 'entendido', [
      latest ? h('p', { class: 'texto-libre', lang: latestText.lang }, latestText.text) : null,
      noRecent(student.id) ? h('p', {}, noRecent(student.id)) : null,
      h('a', { class: 'boton', href: '#/tutor/familias/logros/' + student.id, 'data-key': 'registrar-logro' }, t('logros.registrar'))
    ]);

    return h('div', { class: 'pila' }, familyParts(''), h('div', { class: 'familias con-eleccion' }, list, h('div', { class: 'pila' },
      h('div', {}, h('a', { class: 'volver', href: '#/tutor/familias' }, t('fam.todas')),
        h('h2', {}, code), h('p', { class: 'secundario' }, t('fam.de', { alumno: App.studentCode(student.id) }) +
          (store.familiesOf(student.id).length > 1 ? ' · ' + t('fam.custodia') : ''))),
      requestCard, inquiryCard, history, meetingCard, achievementCard)));
  }

  /* ---------- DATOS ---------- */
  var achievementForm = null;
  function percent(a, b) { return b ? Math.round(100 * a / b) + ' %' : t('dat.sinDatos'); }
  function datos() {
    var totals = T.totals(), sent = T.sent(), m = T.metrics();
    function figure(label, value, note, how) {
      return h('div', { class: 'tarjeta indicador' }, h('h3', {}, label), h('p', { class: 'cifra' }, value),
        note ? h('p', {}, note) : null, how ? h('p', { class: 'secundario' }, how) : null);
    }
    var mean = m.contact.mean === null ? t('dat.sinDatos') : t('dat.dias', { n: String(Math.round(m.contact.mean * 10) / 10).replace('.', ',') });
    var doubts = card('dudas', t('dat.dudas'), 'preguntar', [
      m.doubts.length ? h('ol', { class: 'lista dudas' }, m.doubts.map(function (x) {
        var name = x.group ? t('dat.grupo.' + x.group) : App.local(x.message.title).text + ' (' + Dates.short(x.message.sentAt.slice(0, 10)) + ')';
        return h('li', {}, h('div', {}, h('p', { class: 'destacado' }, name), h('p', { class: 'secundario' }, t('dat.dudasCifras', { n: x.no }))),
          ui.tag(t('dat.dudasTotal', { n: x.total }), 'pendiente'));
      })) : h('p', { class: 'vacio' }, t('dat.dudasVacio')),
      h('p', { class: 'secundario' }, t('dat.dudasComo'))
    ]);

    // Cifras por mensaje; los individuales van agrupados para no señalar a nadie.
    var rows = [], groups = {};
    sent.forEach(function (msg) {
      var s = T.summary(msg);
      var group = msg.studentId ? (msg.type === 'falta' || msg.type === 'retraso' ? msg.type : 'otro') : null;
      if (!group) return rows.push({ name: App.local(msg.title).text + ' (' + Dates.short(msg.sentAt.slice(0, 10)) + ')', s: s });
      if (!groups[group]) rows.push(groups[group] = { name: t('dat.grupo.' + group), s: { answered: 0, total: 0, entendido: 0, duda: 0, hablar: 0, motivo: 0 } });
      Object.keys(groups[group].s).forEach(function (k) { groups[group].s[k] += s[k]; });
    });

    if (!achievementForm) achievementForm = T.achievement();
    var logro = card('logro', t('logro.titulo'), 'entendido', h('form', { novalidate: true, onsubmit: function (e) {
      e.preventDefault();
      T.setAchievement(achievementForm);
      achievementForm = null;
      App.render();
      ui.announce(t('logro.guardado'));
    } },
      h('p', { class: 'nota' }, t('logro.aviso')),
      ['es', 'eu'].map(function (l) {
        var el = h('textarea', { rows: '3', maxlength: '200', lang: l, value: achievementForm[l], 'data-key': 'logro-' + l, oninput: function () { achievementForm[l] = el.value; } });
        return field(t('logro.campo', { lengua: t('lengua.' + l) }), el, 'logro-' + l);
      }),
      h('p', { class: 'secundario' }, t('logro.ayuda')),
      h('button', { type: 'submit', class: 'boton principal', 'data-key': 'logro-guardar' }, t('logro.guardar'))));

    return h('div', { class: 'pila' },
      h('h2', {}, t('dat.indicadores')),
      h('div', { class: 'cifras evaluacion' },
        figure(t('dat.tasa'), percent(m.rate.answered, m.rate.total), t('dat.tasaCifras', { a: m.rate.answered, t: m.rate.total, w: m.rate.waiting }), t('dat.tasaComo')),
        figure(t('dat.comprension'), percent(m.clarity.yes, m.clarity.total), t('dat.comprensionCifras', { a: m.clarity.yes, t: m.clarity.total }), t('dat.comprensionComo')),
        figure(t('dat.contacto'), mean, t('dat.contactoCifras', { a: m.contact.contacted, s: m.contact.missing }), t('dat.contactoComo'))),
      doubts,
      logro,
      h('h2', {}, t('dat.totales')),
      h('div', { class: 'cifras' },
        figure(t('dat.participacion'), percent(totals.answered, totals.total), null, t('dat.participacionComo', { a: totals.answered, t: totals.total })),
        figure(t('dat.entendido'), totals.entendido, null, t('dat.entendidoComo')),
        figure(t('dat.peticiones'), totals.duda + totals.hablar, null, t('dat.peticionesComo', { d: totals.duda, h: totals.hablar })),
        figure(t('dat.sinResponder'), totals.pending, null, t('dat.sinResponderComo'))),
      card('por-mensaje', t('dat.porMensaje'), 'datos', rows.length ? table([t('fam.mensaje'), t('tabla.respuestas'), t('dat.entendido'), t('hoy.dudas'), t('dat.hablar')].concat(totals.motivo ? [t('answer.motivo')] : []), rows.map(function (r) {
        // Sin códigos de alumnado ni de familias: solo cifras.
        return [r.name, responsesCell(r.s), r.s.entendido, r.s.duda, r.s.hablar].concat(totals.motivo ? [r.s.motivo] : []);
      }), t('dat.cifras')) : h('p', { class: 'vacio' }, t('dat.vacio'))),
      card('borrado', t('dat.prototipo'), 'que', [
        h('p', {}, t('dat.prototipoTexto')),
        h('div', { class: 'acciones' }, App.eraseButtons())
      ]));
  }

  /* ---------- Marco: barra lateral, cabecera, buscador y avisos ---------- */
  function search() {
    var results = h('ul', { class: 'resultados', id: 'resultados', hidden: true });
    function paint() {
      var q = input.value.trim().toLowerCase();
      results.hidden = !q;
      if (!q) return;
      var found = [];
      D.families.forEach(function (f) {
        var text = App.familyCode(f.id) + ' · ' + App.studentCode(f.studentId);
        if (text.toLowerCase().indexOf(q) >= 0) found.push(h('li', {}, h('a', { href: '#/tutor/familias/' + f.id }, text)));
      });
      T.sent().forEach(function (m) {
        if (subject(m).toLowerCase().indexOf(q) >= 0) found.push(h('li', {}, h('button', { type: 'button', class: 'boton texto', 'data-key': 'buscado-' + m.id, onclick: function () { showMessage(m, 'buscado-' + m.id); } }, t('buscar.mensaje', { asunto: subject(m) }))));
      });
      results.replaceChildren.apply(results, found.length ? found.slice(0, 8) : [h('li', { class: 'vacio' }, t('buscar.nada'))]);
    }
    var input = h('input', { type: 'search', id: 'buscar', placeholder: t('buscar'), autocomplete: 'off', 'aria-controls': 'resultados', oninput: paint, onfocus: paint });
    var box = h('div', { class: 'buscador', role: 'search',
      onkeydown: function (e) { if (e.key === 'Escape') { input.value = ''; paint(); input.focus(); } },
      onfocusout: function (e) { if (!box.contains(e.relatedTarget) && !document.querySelector('dialog[open]')) results.hidden = true; } },
      h('label', { for: 'buscar', class: 'oculto' }, t('buscar.etiqueta')), input, results);
    return box;
  }
  function bell() {
    var items = todos().filter(function (x) { return !T.isDone(x.key); });
    return h('button', { type: 'button', class: 'boton redondo campana', 'data-key': 'campana', 'aria-label': t('avisos.boton', { n: items.length }), 'aria-haspopup': 'dialog',
      onclick: function () {
        ui.dialog(t('avisos.titulo'), items.length ? h('ul', { class: 'lista' }, items.map(function (x) {
          return h('li', {}, h('a', { href: x.href, onclick: function () { ui.closeDialog(true); } }, x.text),
            x.item ? h('span', { class: 'etiquetas' }, itemTags(x.item)) : null);
        })) : h('p', {}, t('avisos.vacio')), { focusKey: 'campana' });
      } }, ui.icon('campana'), items.length ? h('span', { class: 'globo', 'aria-hidden': 'true' }, items.length) : null);
  }

  function view(section, param, item) {
    var s = SECTIONS.indexOf(section) >= 0 ? section : 'hoy';
    var isEditor = s === 'mensajes' && param === 'editor';
    var wide = store.prefs().wide;
    var hour = new Date().getHours();
    var greeting = t(hour < 14 ? 'tutor.dias' : hour < 21 ? 'tutor.tardes' : 'tutor.noches');
    var title = s === 'hoy' ? greeting : isEditor ? t('tutor.mensaje') : t('nav.' + s);
    if (s !== 'datos') achievementForm = null;
    var body = s === 'calendario' ? calendario() : s === 'faltas' ? faltas() : s === 'mensajes' ? (isEditor ? editor() : mensajes())
      : s === 'familias' ? familias(param, item) : s === 'datos' ? datos() : hoy();

    return h('div', { class: 'tutor' + (wide ? ' ancha' : '') },
      h('nav', { class: 'lateral', 'aria-label': t('apartados') },
        h('button', { type: 'button', class: 'desplegar', 'aria-expanded': wide ? 'true' : 'false', 'aria-label': t('nav.desplegar'), 'data-key': 'desplegar',
          onclick: function () { store.setPref('wide', !wide); App.render(); } }, ui.icon('menu')),
        SECTIONS.map(function (x) {
          return h('a', { href: '#/tutor/' + x, 'aria-current': x === s ? 'page' : null, title: t('nav.' + x), 'data-key': 'nav-' + x },
            ui.icon(x), h('span', { class: 'nombre' }, t('nav.' + x)));
        }),
        h('span', { class: 'avatar', title: t('tutor.perfil') }, h('span', { 'aria-hidden': 'true' }, t('tutor.iniciales')), h('span', { class: 'oculto' }, t('tutor.perfil')))),
      h('div', { class: 'tutor-cuerpo' },
        h('div', { class: 'barra-ajustes superior' }, h('span', { class: 'prototipo' }, t('app.prototipoFicticio')), App.settings(true)),
        h('header', { class: 'tutor-cabecera' },
          h('div', {}, h('h1', {}, title), h('p', { class: 'secundario fecha-hoy' }, t('tutor.subtitulo', { fecha: Dates.long(Dates.today()) }))),
          h('div', { class: 'herramientas' },
            isEditor ? null : h('button', { type: 'button', class: 'boton principal', 'data-key': 'crear', onclick: compose }, ui.icon('mas'), h('span', {}, t('tutor.crear'))),
            search(), bell())),
        h('main', { id: 'contenido', tabindex: '-1' }, body)));
  }

  App.tutor = { view: view, leaveEditor: leaveEditor, reset: function () { forget(); replies = {}; meetingForm = {}; logroForms = {}; dateForm = emptyDate(); achievementForm = null; } };
})();
