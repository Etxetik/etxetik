/* Estado de la app: se guarda en localStorage y, si no se puede, en memoria.
   Las consultas de las familias solo devuelven sus propios datos. */
(function () {
  'use strict';
  var App = window.App, D = App.data, Dates = App.dates;
  var KEY = 'puente.datos.v6';          // datos de la app
  var V5_KEY = 'puente.datos.v5';
  var V4_KEY = 'puente.datos.v4';       // datos de versiones anteriores
  var V3_KEY = 'puente.datos.v3';
  var V2_KEY = 'puente.datos.v2';
  var V1_KEY = 'puente.datos.v1';
  var PREFS_KEY = 'puente.pantalla.v1'; // preferencias de pantalla, aparte y sin registro de uso
  var DRAWINGS_KEY = 'puente.dibujos.v1'; // «Ver con dibujos» de cada perfil de familia en este dispositivo
  var drawings = null;

  var persistent = true, memory = null, onFallback = function () {};

  function fallback() {
    if (persistent) { persistent = false; onFallback(); }
  }
  function rawGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { fallback(); return null; }
  }
  function rawSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { fallback(); }
  }
  function rawRemove(key) {
    try { window.localStorage.removeItem(key); } catch (e) { fallback(); }
  }
  function copy(x) { return JSON.parse(JSON.stringify(x)); }

  function seedAndSave() {
    memory = D.seed();
    if (persistent) rawSet(KEY, JSON.stringify(memory));
    return memory;
  }
  function complete(s, version) {
    return !!s && s.version === version && ['messages', 'responses', 'inquiries', 'dates'].every(function (k) { return Array.isArray(s[k]); }) &&
      !!s.attendance && !!s.done && !!s.hidden && !!s.achievement;
  }
  function valid(s) { return complete(s, 6) && Array.isArray(s.achievements); }
  // Convierte los datos de la versión 1 que alguien haya modificado, sin perder nada.
  function migrateV1(old) {
    if (!old || old.version !== 1 || !old.touched) return null;
    old.version = 2;
    old.achievement = { es: '', eu: '' };
    old.responses.forEach(function (r) { r.clear = null; r.clearAt = null; r.firstAt = r.at; r.clearAttended = false; });
    old.messages.forEach(function (m) {
      var bilingual = m.content.lang === 'es' && m.content.eu;
      m.absenceDate = null;
      if (m.type === 'falta' && m.studentId) {
        var day = (m.sentAt || m.createdAt).slice(0, 10);
        m.absenceDate = Object.keys(old.attendance).filter(function (d) { return d <= day && old.attendance[d][m.studentId] === 'falta'; }).sort().pop() || null;
      }
      m.translation = null;
      if (!bilingual) return;
      if (m.status === 'enviado') m.translation = { from: 'es', to: 'eu', assisted: true, reviewed: false };
      else {
        // En un borrador, la traducción queda pendiente de que la tutoría la revise.
        m.tr = { to: 'eu', fields: m.content.eu, assisted: true, reviewed: false, source: JSON.stringify(m.content.es) };
        delete m.content.eu;
        delete m.title.eu;
      }
    });
    return old;
  }
  // Frases de versiones anteriores que mandaban a «Preguntar» desde un aviso de falta o retraso.
  var OLD_PHRASES = [
    ['Puedes escribirlo en «Preguntar».', 'Pulsa «Contar el motivo».'],
    ['«Galdetu» atalean idatz dezakezu.', 'Sakatu «Azaldu arrazoia».'],
    ['«Preguntar» atalean idatz dezakezu.', 'Sakatu «Azaldu arrazoia».'],
    ['escríbelo en «Preguntar».', 'pulsa «Contar el motivo».'],
    ['idatzi «Galdetu» atalean.', 'sakatu «Azaldu arrazoia».'],
    ['idatzi «Preguntar» atalean.', 'sakatu «Azaldu arrazoia».']
  ];
  function renewPhrases(fields) {
    if (!fields || typeof fields.hacer !== 'string') return;
    OLD_PHRASES.forEach(function (p) { fields.hacer = fields.hacer.split(p[0]).join(p[1]); });
  }
  // De la versión 2 a la 3: las preguntas que ya había son generales.
  function migrateV2(old) {
    if (!complete(old, 2) || !old.touched) return null;
    old.version = 3;
    old.inquiries.forEach(function (c) {
      c.messageId = null; c.kind = 'general';
      if (c.reply) c.reply.seen = true;
    });
    old.messages.forEach(function (m) {
      if (m.type !== 'falta' && m.type !== 'retraso') return;
      var source = m.tr && m.content[m.content.lang], upToDate = !!source && m.tr.source === JSON.stringify(source);
      renewPhrases(m.content.es); renewPhrases(m.content.eu);
      if (m.tr) renewPhrases(m.tr.fields);
      if (upToDate) m.tr.source = JSON.stringify(source);
    });
    return complete(old, 3) ? old : null;
  }
  // De la versión 3 a la 4: ya no puede haber respuestas que se contradigan.
  function migrateV3(old) {
    if (!complete(old, 3) || !old.touched) return null;
    old.version = 4;
    old.responses.forEach(function (r) {
      // Quien marcó «No» sin elegir respuesta sigue pidiendo una explicación: cuenta como duda.
      if (!r.value && r.clear === 'no') { r.value = 'duda'; r.at = r.clearAt; r.attended = !!r.clearAttended; }
      var open = ((r.value === 'duda' || r.value === 'hablar') && !r.attended) || (r.clear === 'no' && !r.clearAttended);
      // «Entendido» gana: el «No» antiguo se descarta. Un «Sí» sin respuesta elegida tampoco se conserva.
      if (!r.value || r.value === 'entendido') { r.clear = null; r.clearAt = null; open = false; }
      r.attended = !open;
      delete r.clearAttended;
    });
    return old;
  }
  // De la versión 4 a la 5: aparecen los logros personales. No se inventa ninguno sobre datos ya usados.
  function migrateV4(old) {
    if (!complete(old, 4) || !old.touched) return null;
    old.version = 5;
    old.achievements = [];
    return old;
  }
  // De la versión 5 a la 6: los mensajes pueden llevar dibujos. Solo se añaden donde el texto es el preparado.
  function migrateV5(old) {
    if (!complete(old, 5) || !Array.isArray(old.achievements) || !old.touched) return null;
    old.version = 6;
    old.messages.forEach(function (m) {
      var found = null;
      try { found = D.recognise(m); } catch (e) { /* mensaje dañado: se queda sin dibujos */ }
      m.pictos = found ? found.pictos : [];
      m.pictoDates = found ? found.pictoDates : {};
    });
    return old;
  }
  function read(key) {
    var text = rawGet(key);
    if (!text) return null;
    try { return JSON.parse(text); } catch (e) { return null; }
  }
  function removeOld() { rawRemove(V5_KEY); rawRemove(V4_KEY); rawRemove(V3_KEY); rawRemove(V2_KEY); rawRemove(V1_KEY); }
  function load() {
    if (!persistent) return memory || seedAndSave();
    var s = read(KEY);
    if (!persistent) return memory || seedAndSave();
    // Ejemplos sin tocar de otro día: se regeneran para que las fechas sigan al día.
    if (valid(s) && (s.touched || s.seededOn === Dates.today())) { memory = s; return s; }
    if (!s) {
      var migrated = null;
      try {
        var v5 = read(V5_KEY);
        migrated = migrateV5(v5 || migrateV4(read(V4_KEY) || migrateV3(read(V3_KEY) || migrateV2(read(V2_KEY) || migrateV1(read(V1_KEY))))));
      } catch (e) { /* datos dañados: se vuelve a los ejemplos */ }
      removeOld();
      if (migrated) {
        memory = migrated;
        rawSet(KEY, JSON.stringify(migrated));
        return migrated;
      }
    }
    return seedAndSave();
  }
  // "quiet": cambios que no deben impedir que los ejemplos se renueven otro día (p. ej. respuesta ya vista).
  function change(fn, quiet) {
    var s = load();
    var result = fn(s);
    if (!quiet) s.touched = true;
    memory = s;
    if (persistent) rawSet(KEY, JSON.stringify(s));
    return result;
  }
  function newId(prefix) { return prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function now() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return Dates.iso(d) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
  }
  function family(id) { return D.families.filter(function (f) { return f.id === id; })[0] || null; }
  function student(id) { return D.students.filter(function (s) { return s.id === id; })[0] || null; }
  function familiesOf(studentId) { return D.families.filter(function (f) { return f.studentId === studentId; }); }
  function newestFirst(key) { return function (a, b) { return a[key] < b[key] ? 1 : a[key] > b[key] ? -1 : 0; }; }
  function byDate(a, b) { return (a.date + a.time).localeCompare(b.date + b.time); }

  function findResponse(s, messageId, fid) {
    return s.responses.filter(function (x) { return x.familyId === fid && x.messageId === messageId; })[0];
  }
  var STATUSES = ['retraso', 'falta', 'justificada'];  // "presente" no se guarda
  function isAbsence(m) { return m.type === 'falta' || m.type === 'retraso'; }
  function newResponse(messageId, fid) {
    return { messageId: messageId, familyId: fid, value: null, at: null, firstAt: null, clear: null, clearAt: null, attended: false };
  }
  // ¿La respuesta de un toque pide algo a la tutoría que aún no se ha atendido?
  function needsTutor(r) {
    return !!r.value && r.value !== 'entendido' && !r.attended && (r.value !== 'motivo' || !!r.clear);
  }
  var CATEGORIES = ['', 'esfuerzo', 'avance', 'convivencia'];
  var RECENT_DAYS = 30;
  // Logros compartidos de un alumno o alumna, del más reciente al más antiguo.
  function achievementsOf(s, studentId) {
    return s.achievements.filter(function (a) { return a.studentId === studentId && a.consent === true; }).reverse().sort(newestFirst('at'));
  }
  function draftState(s, id, rev) {
    var m = s.messages.filter(function (x) { return x.id === id && x.status === 'pendiente'; })[0];
    return !m ? 'ausente' : (m.rev || null) !== (rev || null) ? 'cambiado' : 'ok';
  }
  function newInquiry(fid, messageId, kind, text) {
    return { id: newId('c'), familyId: fid, messageId: messageId, kind: kind, text: String(text).slice(0, 500), at: now(), reply: null };
  }

  /* ---------- Acceso de una familia ---------- */
  function familyApi(fid) {
    function receives(m) { return m.status === 'enviado' && m.familyIds.indexOf(fid) >= 0; }
    function own(x) { return x.familyId === fid; }
    // Guarda un cambio en la respuesta propia a un mensaje recibido.
    function update(messageId, fn) {
      return change(function (s) {
        var m = s.messages.filter(function (x) { return x.id === messageId; })[0];
        if (!m || !receives(m)) return false;
        var r = findResponse(s, messageId, fid);
        if (!r) { r = newResponse(messageId, fid); s.responses.push(r); }
        fn(r, s);
        return true;
      });
    }
    return {
      messages: function () {
        // Sin la lista de destinatarios: una familia no necesita saber quién más lo recibe.
        return load().messages.filter(receives).sort(newestFirst('sentAt')).map(function (m) {
          return copy({ id: m.id, type: m.type, title: m.title, content: m.content, ai: m.ai, translation: m.translation || null, sentAt: m.sentAt,
            pictos: m.pictos || [], pictoDates: m.pictoDates || {} });
        });
      },
      response: function (messageId) {
        var r = findResponse(load(), messageId, fid);
        return r ? { value: r.value, at: r.at, clear: r.clear } : null;
      },
      respond: function (messageId, value) {
        if (['entendido', 'duda', 'hablar'].indexOf(value) < 0) return false;
        return update(messageId, function (r) {
          if (r.value === value) return;
          r.value = value; r.at = now(); r.firstAt = r.firstAt || r.at; r.attended = false;
          if (value === 'entendido') { r.clear = null; r.clearAt = null; }
        });
      },
      // «¿Has entendido el mensaje?» solo existe tras una duda, una petición de hablar o un motivo.
      clarify: function (messageId, value) {
        if (value !== 'si' && value !== 'no') return false;
        var done = false;
        update(messageId, function (r, s) {
          if (!r.value || r.value === 'entendido') return;
          done = true;
          if (r.clear === value) return;
          var texts = s.inquiries.filter(function (c) { return own(c) && c.messageId === messageId && c.kind === 'duda'; });
          r.clear = value; r.clearAt = now();
          // Si su pregunta ya está contestada, un «Sí» no vuelve a abrir el asunto.
          r.attended = value === 'si' && r.value !== 'hablar' && texts.length > 0 && texts.every(function (c) { return c.reply; });
        });
        return done;
      },
      inquiries: function () { return copy(load().inquiries.filter(own).reverse().sort(newestFirst('at'))); },
      ask: function (text) {
        return change(function (s) {
          var c = newInquiry(fid, null, 'general', text);
          s.inquiries.push(c);
          return c.id;
        });
      },
      // Corrige un texto propio. Devuelve 'guardado', 'igual', 'respondido' o false. No se conserva la versión anterior.
      edit: function (id, text) {
        text = String(text).trim().slice(0, 500);
        var c = load().inquiries.filter(function (x) { return x.id === id && own(x); })[0];
        if (!c || !text) return false;
        if (c.reply) return 'respondido';
        var same = typeof c.text === 'string' ? text === c.text.trim() : text === c.text.es || text === c.text.eu;
        if (same) return 'igual';
        return change(function (s) {
          var x = s.inquiries.filter(function (y) { return y.id === id && own(y); })[0];
          if (!x) return false;
          if (x.reply) return 'respondido';
          x.text = text; x.edited = true;
          return 'guardado';
        });
      },
      // Texto sobre un mensaje recibido: una duda o el motivo de una falta o retraso.
      write: function (messageId, kind, text) {
        text = String(text).trim();
        if (!text || (kind !== 'duda' && kind !== 'motivo')) return false;
        return change(function (s) {
          var m = s.messages.filter(function (x) { return x.id === messageId; })[0];
          if (!m || !receives(m) || (kind === 'motivo' && !isAbsence(m))) return false;
          // Contar el motivo sirve como respuesta si la familia aún no había elegido ninguna.
          if (kind === 'motivo') {
            var r = findResponse(s, messageId, fid);
            if (!r) { r = newResponse(messageId, fid); s.responses.push(r); }
            if (!r.value) { r.value = 'motivo'; r.at = now(); r.firstAt = r.firstAt || r.at; }
          }
          var c = newInquiry(fid, messageId, kind, text);
          s.inquiries.push(c);
          return c.id;
        });
      },
      // Marca como vistas respuestas propias de la tutoría.
      seen: function (ids) {
        change(function (s) {
          s.inquiries.forEach(function (c) { if (own(c) && c.reply && ids.indexOf(c.id) >= 0) c.reply.seen = true; });
        }, true);
      },
      // Fechas del grupo y citas propias.
      dates: function () {
        return copy(load().dates.filter(function (d) { return d.familyId === null || d.familyId === fid; }).sort(byDate));
      },
      achievement: function () { return copy(load().achievement); },
      // El último logro personal del alumno o la alumna de este perfil. No admite pedir el de otra persona.
      personalAchievement: function () {
        var own = family(fid), a = own && achievementsOf(load(), own.studentId)[0];
        return a ? copy({ studentId: a.studentId, category: a.category, text: a.text }) : null;
      }
    };
  }

  /* ---------- Acceso de la tutoría ---------- */
  var tutor = {
    messages: function () { return copy(load().messages); },
    sent: function () { return tutor.messages().filter(function (m) { return m.status === 'enviado'; }).sort(newestFirst('sentAt')); },
    drafts: function () { return tutor.messages().filter(function (m) { return m.status === 'pendiente'; }).sort(newestFirst('createdAt')); },
    // Guarda como borrador. Los destinatarios salen del alumno: en custodia compartida, las dos personas.
    // Si otra pestaña ha cambiado, enviado o borrado ese borrador, no se pisa: se guarda una copia.
    saveDraft: function (d) {
      return change(function (s) {
        var state = d.id ? draftState(s, d.id, d.rev) : 'ok';
        var m = d.id && state === 'ok' && s.messages.filter(function (x) { return x.id === d.id; })[0];
        if (!m) { m = { id: newId('m'), status: 'pendiente', createdAt: now(), sentAt: null }; s.messages.push(m); }
        m.rev = newId('r'); m.updatedAt = now(); m.base = d.base || null;
        m.type = d.type; m.studentId = d.studentId || null; m.ai = !!d.ai;
        m.title = d.title; m.content = d.content; m.event = d.event || null;
        m.translation = d.translation || null; m.tr = d.tr || null; m.absenceDate = d.absenceDate || null;
        m.pictos = copy(d.pictos || []); m.pictoDates = copy(d.pictoDates || {});
        m.familyIds = (m.studentId ? familiesOf(m.studentId) : D.families).map(function (f) { return f.id; });
        return { id: m.id, rev: m.rev, copied: state === 'ok' ? null : state };
      });
    },
    draftState: function (id, rev) { return draftState(load(), id, rev); },
    send: function (id) {
      return change(function (s) {
        var m = s.messages.filter(function (x) { return x.id === id; })[0];
        if (m && m.status === 'pendiente') { m.status = 'enviado'; m.sentAt = now(); delete m.tr; delete m.rev; delete m.base; delete m.updatedAt; }
      });
    },
    removeDraft: function (id) {
      return change(function (s) {
        s.messages = s.messages.filter(function (m) { return !(m.id === id && m.status === 'pendiente'); });
      });
    },
    responses: function () { return copy(load().responses); },
    summary: function (m) {
      var out = { total: m.familyIds.length, entendido: 0, duda: 0, hablar: 0, motivo: 0, answered: 0, clearSi: 0, clearNo: 0, complete: 0 };
      load().responses.forEach(function (r) {
        if (r.messageId !== m.id) return;
        if (r.value) { out[r.value]++; out.answered++; }
        if (r.clear === 'si') out.clearSi++;
        if (r.clear === 'no') out.clearNo++;
        if (r.value === 'entendido' || (r.value && r.clear)) out.complete++;
      });
      out.pending = out.total - out.answered;
      out.incomplete = out.total - out.complete;
      return out;
    },
    totals: function () {
      var t = { total: 0, answered: 0, entendido: 0, duda: 0, hablar: 0, motivo: 0, pending: 0, clearSi: 0, clearNo: 0 };
      tutor.sent().forEach(function (m) {
        var x = tutor.summary(m);
        Object.keys(t).forEach(function (k) { t[k] += x[k]; });
      });
      t.percent = t.total ? Math.round(100 * t.answered / t.total) : 0;
      return t;
    },
    // Lo que queda por atender sobre mensajes: un solo asunto por familia y mensaje,
    // con la respuesta de un toque y los textos sin contestar.
    pending: function () {
      var s = load(), items = {}, order = [];
      function item(messageId, fid) {
        var key = messageId + '|' + fid;
        if (items[key]) return items[key];
        var message = s.messages.filter(function (m) { return m.id === messageId; })[0];
        if (!message) return null;
        var r = findResponse(s, messageId, fid) || newResponse(messageId, fid);
        order.push(key);
        return (items[key] = { messageId: messageId, familyId: fid, message: message, value: r.value, clear: r.clear, texts: [],
          at: needsTutor(r) ? r.clearAt || r.at || message.sentAt : '' });
      }
      s.responses.forEach(function (r) { if (needsTutor(r)) item(r.messageId, r.familyId); });
      s.inquiries.forEach(function (c) {
        var x = c.messageId && !c.reply && item(c.messageId, c.familyId);
        if (!x) return;
        x.texts.push(c);
        if (c.at > x.at) x.at = c.at;
      });
      return copy(order.map(function (k) { return items[k]; }).sort(newestFirst('at')));
    },
    attend: function (messageId, fid) {
      return change(function (s) {
        var r = findResponse(s, messageId, fid);
        if (r) r.attended = true;
      });
    },
    inquiries: function () { return copy(load().inquiries.slice().reverse().sort(newestFirst('at'))); },
    reply: function (id, text) {
      return change(function (s) {
        s.inquiries.forEach(function (c) {
          if (c.id !== id) return;
          c.reply = { text: String(text).slice(0, 500), at: now(), seen: false };
          // Contestar una duda escrita atiende también la respuesta de ese mensaje.
          // «Quiero hablar» sigue pendiente hasta que la tutoría proponga la cita y lo marque.
          var r = c.kind === 'duda' && findResponse(s, c.messageId, c.familyId);
          if (r && r.value !== 'hablar') r.attended = true;
        });
      });
    },
    attendance: function (date) { return copy(load().attendance[date] || {}); },
    setAttendance: function (date, studentId, status) {
      return change(function (s) {
        var day = s.attendance[date] || (s.attendance[date] = {});
        if (STATUSES.indexOf(status) >= 0) day[studentId] = status; else delete day[studentId];
      });
    },
    days: function (studentId) {
      var a = load().attendance;
      return Dates.lastSchoolDays(12).map(function (d) { return { date: d, status: (a[d] && a[d][studentId]) || 'presente' }; });
    },
    // Solo cuentan las faltas sin justificar.
    repeated: function () {
      return D.students.map(function (st) {
        var days = tutor.days(st.id);
        return { student: st, days: days, count: days.filter(function (d) { return d.status === 'falta'; }).length };
      }).filter(function (x) { return x.count >= 3; });
    },
    // Último día de falta (o retraso) sobre el que todavía no se ha avisado; si no hay, hoy.
    pendingDay: function (studentId, status) {
      var s = load(), today = Dates.today();
      return Object.keys(s.attendance).filter(function (d) {
        return d <= today && s.attendance[d][studentId] === status && !s.messages.some(function (m) {
          return m.status === 'enviado' && m.type === status && m.studentId === studentId && m.absenceDate === d;
        });
      }).sort().pop() || today;
    },
    dates: function () { return copy(load().dates.slice().sort(byDate)); },
    addDate: function (d) {
      return change(function (s) {
        var title = d.titles;
        if (!title) { title = {}; title[d.lang] = d.title; }
        s.dates.push({ id: newId('f'), title: title, lang: d.titles ? 'es' : d.lang, date: d.date, time: d.time || '', familyId: d.familyId || null, kind: d.kind || 'otra' });
      });
    },
    achievement: function () { return copy(load().achievement); },
    setAchievement: function (a) {
      return change(function (s) {
        s.achievement = { es: String(a.es || '').trim().slice(0, 200), eu: String(a.eu || '').trim().slice(0, 200) };
      });
    },
    /* Logros personales. Sin el acuerdo del alumno o la alumna no se comparte nada. */
    achievements: function (studentId) { return copy(achievementsOf(load(), studentId)); },
    shareAchievement: function (a) {
      var text = { es: String(a.es || '').trim().slice(0, 200), eu: String(a.eu || '').trim().slice(0, 200) };
      if (a.consent !== true || !student(a.studentId) || (!text.es && !text.eu)) return false;
      return change(function (s) {
        var x = a.id && s.achievements.filter(function (y) { return y.id === a.id && y.studentId === a.studentId; })[0];
        if (a.id && !x) return false;
        if (!x) { x = { id: newId('l'), studentId: a.studentId, at: now() }; s.achievements.push(x); }
        x.text = text; x.consent = true;
        x.category = CATEGORIES.indexOf(a.category) >= 0 ? a.category : '';
        return x.id;
      });
    },
    withdrawAchievement: function (id) {
      return change(function (s) { s.achievements = s.achievements.filter(function (a) { return a.id !== id; }); });
    },
    // ¿Hay algún logro compartido en los últimos 30 días naturales (hoy incluido)?
    recentAchievement: function (studentId) {
      var a = achievementsOf(load(), studentId)[0];
      return !!a && Dates.daysBetween(a.at.slice(0, 10), Dates.today()) < RECENT_DAYS;
    },
    // "Conviene contactar": reglas fijas que muestran el motivo, sin valorar a nadie.
    contacts: function () {
      var list = {}, order = [];
      function add(fid, key, tag, level, n) {
        if (!list[fid]) { list[fid] = { family: family(fid), reasons: [], tag: tag, level: level }; order.push(fid); }
        if (!list[fid].reasons.some(function (r) { return r.key === key; })) list[fid].reasons.push({ key: key, n: n });
      }
      tutor.pending().forEach(function (x) {
        App.itemTags(x).forEach(function (tag) { add(x.familyId, tag.key === 'tipoc.motivo' ? 'motivo.motivo' : tag.key, 'marca.responder', 'urgente'); });
      });
      tutor.inquiries().forEach(function (c) {
        if (!c.reply && !c.messageId) add(c.familyId, 'motivo.consulta', 'marca.responder', 'urgente');
      });
      tutor.repeated().forEach(function (x) {
        familiesOf(x.student.id).forEach(function (f) { add(f.id, 'motivo.faltas', 'marca.faltas', 'pendiente', x.count); });
      });
      var limit = Dates.addDays(Dates.today(), -7);
      var responses = load().responses;
      tutor.sent().forEach(function (m) {
        if (m.sentAt.slice(0, 10) >= limit) return;
        m.familyIds.forEach(function (fid) {
          var answered = responses.some(function (r) { return r.value && r.messageId === m.id && r.familyId === fid; });
          if (!answered) add(fid, 'motivo.sin7', 'marca.sin', 'pendiente');
        });
      });
      return order.map(function (k) { return list[k]; });
    },
    // Indicadores de evaluación: siempre agregados, sin familias ni alumnado.
    metrics: function () {
      var s = load(), today = Dates.today(), sent = tutor.sent();
      var rate = { answered: 0, total: 0, waiting: 0 }, clarity = { yes: 0, total: 0 }, groups = {}, doubts = [];
      sent.forEach(function (m) {
        var deadline = Dates.addDays(m.sentAt.slice(0, 10), 7);
        var group = m.studentId ? (m.type === 'falta' || m.type === 'retraso' ? m.type : 'otro') : null;
        var item = group && groups[group];
        if (!item) {
          item = { group: group, message: group ? null : m, total: 0, no: 0 };
          if (group) groups[group] = item;
          doubts.push(item);
        }
        m.familyIds.forEach(function (fid) {
          var r = findResponse(s, m.id, fid);
          if (r && r.firstAt && r.firstAt.slice(0, 10) <= deadline) { rate.answered++; rate.total++; }
          else if (today > deadline) rate.total++;
          else rate.waiting++;
          if (!r) return;
          // «Entendido» y «Sí, pero…» son claro; «No…» no lo es; sin contestar no se cuenta.
          var clear = r.value === 'entendido' ? 'si' : r.clear;
          if (clear) { clarity.total++; if (clear === 'si') clarity.yes++; }
          // Cada familia cuenta una sola vez por mensaje.
          if (r.value === 'duda' || r.clear === 'no') item.total++;
          if (r.clear === 'no') item.no++;
        });
      });
      var days = [], missing = 0;
      Object.keys(s.attendance).forEach(function (date) {
        if (date > today) return;
        Object.keys(s.attendance[date]).forEach(function (studentId) {
          if (s.attendance[date][studentId] !== 'falta') return;
          var first = sent.filter(function (m) { return m.type === 'falta' && m.studentId === studentId && m.absenceDate === date; })
            .map(function (m) { return m.sentAt.slice(0, 10); }).sort()[0];
          if (first) days.push(Math.max(0, Dates.daysBetween(date, first))); else missing++;
        });
      });
      return {
        rate: rate, clarity: clarity,
        doubts: doubts.filter(function (x) { return x.total > 0; })
          .sort(function (a, b) { return b.total - a.total; }).slice(0, 5),
        contact: { contacted: days.length, missing: missing, mean: days.length ? days.reduce(function (a, b) { return a + b; }, 0) / days.length : null }
      };
    },
    isDone: function (key) { return !!load().done[key]; },
    setDone: function (key, value) { return change(function (s) { if (value) s.done[key] = true; else delete s.done[key]; }); },
    isHidden: function (key) { return !!load().hidden[key]; },
    hide: function (key) { return change(function (s) { s.hidden[key] = true; }); }
  };

  /* ---------- Preferencias de pantalla (lengua, tamaño de letra, contraste y menú) ---------- */
  var prefs = null;
  function getPrefs() {
    if (!prefs) {
      prefs = { contrast: false, lang: 'es', wide: false, size: 0 };
      try {
        var p = JSON.parse(rawGet(PREFS_KEY) || '{}');
        Object.keys(prefs).forEach(function (k) { if (k in p) prefs[k] = p[k]; });
      } catch (e) { /* sin preferencias */ }
      if (prefs.lang !== 'eu') prefs.lang = 'es';
      if (prefs.size !== 1 && prefs.size !== 2) prefs.size = 0;
    }
    return prefs;
  }

  /* ---------- «Ver con dibujos» ----------
     Se guarda aparte, por perfil de familia. No está en los datos ni en las consultas de la tutoría. */
  function getDrawings() {
    if (!drawings) {
      try { drawings = JSON.parse((persistent && rawGet(DRAWINGS_KEY)) || '{}') || {}; } catch (e) { drawings = {}; }
    }
    return drawings;
  }

  // Etiquetas que describen un asunto pendiente sobre un mensaje.
  App.itemTags = function (x) {
    var out = [];
    function has(kind) { return x.texts.some(function (c) { return c.kind === kind; }); }
    function add(key, level) { out.push({ key: key, level: level }); }
    if (x.clear && x.value !== 'entendido') add('estadoc.' + x.clear, x.clear === 'no' ? 'pendiente' : 'info');
    else if (has('duda') && (!x.value || x.value === 'entendido' || x.value === 'motivo')) add('estadoc.texto', 'pendiente');
    else if (x.value === 'duda' || x.value === 'hablar') add('estadoc.sin', 'info');
    if (x.value === 'hablar') add('motivo.hablar', 'urgente');
    if (x.value === 'motivo' || has('motivo')) add('tipoc.motivo', 'info');
    return out;
  };

  App.store = {
    family: familyApi,
    tutor: tutor,
    familyInfo: family,
    studentInfo: student,
    familiesOf: familiesOf,
    prefs: getPrefs,
    setPref: function (k, v) { getPrefs()[k] = v; rawSet(PREFS_KEY, JSON.stringify(prefs)); },
    drawings: function (fid) { return getDrawings()[fid] === true; },
    setDrawings: function (fid, on) {
      if (persistent) drawings = null;  // relee: otra pestaña puede haber cambiado otro perfil
      var all = getDrawings();
      if (on) all[fid] = true; else delete all[fid];
      if (persistent) rawSet(DRAWINGS_KEY, JSON.stringify(all));
    },
    isEmpty: function () {
      var s = load();
      return !s.messages.length && !s.dates.length && !s.inquiries.length && !s.achievements.length && !s.achievement.es && !s.achievement.eu;
    },
    init: function (notify) {
      onFallback = notify;
      try {
        window.localStorage.setItem(KEY + '.prueba', '1');
        window.localStorage.removeItem(KEY + '.prueba');
      } catch (e) { fallback(); }
      load();
    },
    // Borra de verdad lo guardado y deja la app vacía (no vuelve a cargar los ejemplos sola).
    erase: function () {
      rawRemove(KEY); removeOld(); rawRemove(PREFS_KEY); rawRemove(DRAWINGS_KEY);
      drawings = {};
      memory = D.empty();
      if (persistent) rawSet(KEY, JSON.stringify(memory));
    },
    restore: function () { seedAndSave(); }
  };
})();
