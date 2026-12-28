/* Datos ficticios, calendario y textos de los mensajes de ejemplo (castellano y euskera). */
(function () {
  'use strict';
  var App = window.App = window.App || {};

  /* ---------- Alumnado y familias (solo códigos) ---------- */
  function dos(n) { return (n < 10 ? '0' : '') + n; }
  var students = [], families = [];
  for (var i = 1; i <= 25; i++) {
    var s = { id: 'A' + dos(i), num: i, code: 'Alumno/a ' + dos(i) };
    students.push(s);
    // El alumno 07 tiene custodia compartida: dos perfiles independientes.
    (i === 7 ? ['07A', '07B'] : [dos(i)]).forEach(function (id) {
      families.push({ id: id, code: 'Familia ' + id, studentId: s.id });
    });
  }

  /* ---------- Fechas ---------- */
  // Festivos nacionales de fecha fija (mes-día).
  var HOLIDAYS = ['01-01', '01-06', '05-01', '08-15', '10-12', '11-01', '12-06', '12-08', '12-25'];

  var Dates = {
    iso: function (d) { return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate()); },
    parse: function (iso) { var p = iso.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); },
    today: function () { return Dates.iso(new Date()); },
    isWeekend: function (iso) { var w = Dates.parse(iso).getDay(); return w === 0 || w === 6; },
    // Día lectivo: de lunes a viernes, sin festivos fijos ni vacaciones de Navidad (23 dic. a 7 ene.).
    isSchool: function (iso) {
      var md = iso.slice(5);
      return !Dates.isWeekend(iso) && HOLIDAYS.indexOf(md) < 0 && !(md >= '12-23' || md <= '01-07');
    },
    addDays: function (iso, n) { var d = Dates.parse(iso); d.setDate(d.getDate() + n); return Dates.iso(d); },
    daysBetween: function (a, b) { return Math.round((Dates.parse(b) - Dates.parse(a)) / 864e5); },
    // Suma (o resta) días lectivos.
    addSchool: function (iso, n) {
      var d = iso, step = n < 0 ? -1 : 1, left = Math.abs(n);
      while (left > 0) { d = Dates.addDays(d, step); if (Dates.isSchool(d)) left--; }
      return d;
    },
    // Los últimos n días lectivos, incluido hoy si lo es.
    lastSchoolDays: function (n) {
      var list = [], d = Dates.today();
      while (list.length < n) { if (Dates.isSchool(d)) list.unshift(d); d = Dates.addDays(d, -1); }
      return list;
    },
    long: function (iso, lang) {
      var d = Dates.parse(iso), n = d.getDate(), l = lang || App.lang;
      var day = App.tIn(l, 'dia.' + d.getDay()), month = App.tIn(l, 'mes.' + d.getMonth());
      // En euskera, con 11 y 31 el artículo "a" ya va incluido en el número.
      return l === 'eu' ? day + ', ' + month + ' ' + n + (n === 11 || n === 31 ? '' : 'a') : day + ', ' + n + ' de ' + month;
    },
    short: function (iso) {
      var d = Dates.parse(iso), month = App.t('mes.' + d.getMonth()).slice(0, 3);
      return App.lang === 'eu' ? month + '. ' + d.getDate() : d.getDate() + ' ' + month;
    },
    weekday: function (iso) { return App.t('dia.' + Dates.parse(iso).getDay()); }
  };

  /* ---------- Plantillas ----------
     "borrador": redacción habitual de centro. "facil": ejemplo ya escrito en lectura fácil
     (la app lo presenta como sugerencia de IA simulada). */
  // Nombre de un botón o apartado, en la lengua del mensaje.
  function boton(lang, key) { return '«' + App.tIn(lang, key) + '»'; }
  var es = function (iso) { return Dates.long(iso, 'es'); }, eu = function (iso) { return Dates.long(iso, 'eu'); };

  var TEMPLATES = {
    falta: {
      icon: 'faltas', picto: 'falta',
      general: { es: 'Falta de asistencia', eu: 'Hutsegitea' },
      title: { es: 'Falta de asistencia', eu: 'Hutsegitea' },
      borrador: function (c) {
        return {
          es: {
            que: c.es + ' no ha asistido a clase el ' + es(c.date) + '. En el centro todavía no consta el motivo de la ausencia.',
            hacer: 'Te pedimos que comuniques el motivo de la ausencia por los canales habituales del centro. Para contárselo también a la tutoría, pulsa ' + boton('es', 'msg.contarMotivo') + ' en este mensaje.',
            cuando: 'Preferiblemente antes del ' + es(c.limit) + ', para poder registrarlo.',
            casa: '¿Cómo te han ido estos días en clase? ¿Necesitas ayuda con algo?'
          },
          eu: {
            que: c.eu + ' ez da klasera etorri. Eguna: ' + eu(c.date) + '. Ikastetxean oraindik ez dakigu zergatik falta izan den.',
            hacer: 'Mesedez, jakinarazi zergatik falta izan den, ikastetxeko ohiko bideetatik. Tutoreari ere azaltzeko, sakatu mezu honetako ' + boton('eu', 'msg.contarMotivo') + ' botoia.',
            cuando: 'Ahal bada, erregistratu ahal izateko, data hau baino lehen: ' + eu(c.limit) + '.',
            casa: 'Zer moduz joan zaizkizu egun hauek klasean? Laguntzaren bat behar duzu?'
          }
        };
      },
      facil: function (c) {
        return {
          es: {
            que: c.es + ' no ha venido a clase. Fue el ' + es(c.date) + '.',
            hacer: 'Cuéntanos por qué no ha venido. Pulsa ' + boton('es', 'msg.contarMotivo') + '.',
            cuando: 'Antes del ' + es(c.limit) + '.',
            casa: '¿Qué tal estás en clase? ¿Necesitas ayuda?'
          },
          eu: {
            que: c.eu + ' ez da klasera etorri. Eguna: ' + eu(c.date) + '.',
            hacer: 'Azaldu zergatik ez den etorri. Sakatu ' + boton('eu', 'msg.contarMotivo') + '.',
            cuando: 'Azken eguna: ' + eu(c.limit) + '.',
            casa: 'Zer moduz zaude klasean? Laguntza behar duzu?'
          }
        };
      }
    },
    retraso: {
      icon: 'cuando', picto: 'retraso',
      general: { es: 'Retraso', eu: 'Berandutzea' },
      title: { es: 'Retraso en la llegada', eu: 'Berandu etorri da' },
      borrador: function (c) {
        return {
          es: {
            que: c.es + ' ha llegado tarde a clase el ' + es(c.date) + '.',
            hacer: 'Te pedimos que comentéis en casa la importancia de la puntualidad. Si hay algún motivo, comunícalo por los canales habituales del centro y, para contárselo a la tutoría, pulsa ' + boton('es', 'msg.contarMotivo') + ' en este mensaje.',
            cuando: 'Preferiblemente antes del ' + es(c.limit) + '.',
            casa: '¿Qué podemos hacer para llegar a tiempo?'
          },
          eu: {
            que: c.eu + ' berandu iritsi da klasera. Eguna: ' + eu(c.date) + '.',
            hacer: 'Mesedez, hitz egin etxean puntualtasunaren garrantziaz. Arrazoiren bat badago, jakinarazi ikastetxeko ohiko bideetatik eta, tutoreari azaltzeko, sakatu mezu honetako ' + boton('eu', 'msg.contarMotivo') + ' botoia.',
            cuando: 'Ahal bada, data hau baino lehen: ' + eu(c.limit) + '.',
            casa: 'Zer egin dezakegu garaiz iristeko?'
          }
        };
      },
      facil: function (c) {
        return {
          es: {
            que: c.es + ' ha llegado tarde a clase. Fue el ' + es(c.date) + '.',
            hacer: 'Hablad en casa de cómo llegar a tiempo. Si hay un motivo, pulsa ' + boton('es', 'msg.contarMotivo') + '.',
            cuando: 'Antes del ' + es(c.limit) + '.',
            casa: '¿Qué te ayudaría a llegar a tiempo?'
          },
          eu: {
            que: c.eu + ' berandu iritsi da klasera. Eguna: ' + eu(c.date) + '.',
            hacer: 'Hitz egin etxean nola iritsi garaiz. Arrazoiren bat badago, sakatu ' + boton('eu', 'msg.contarMotivo') + '.',
            cuando: 'Azken eguna: ' + eu(c.limit) + '.',
            casa: 'Zerk lagunduko lizuke garaiz iristen?'
          }
        };
      }
    },
    reunion: {
      icon: 'familias', picto: 'reunion',
      general: { es: 'Reunión de familias', eu: 'Familien bilera' },
      title: { es: 'Reunión de familias', eu: 'Familien bilera' },
      borrador: function (c) {
        return {
          es: {
            que: 'Se convoca a las familias del grupo a una reunión informativa sobre la organización del trimestre, que tendrá lugar en el aula del grupo.',
            hacer: 'Te rogamos que confirmes la lectura de este aviso y que, en caso de no poder asistir, lo indiques con antelación para buscar una alternativa.',
            cuando: 'La reunión se celebrará el ' + es(c.event) + ', a las 17:00.',
            casa: '¿Qué te gustaría que preguntemos en la reunión?'
          },
          eu: {
            que: 'Taldeko familiei hiruhilekoaren antolaketari buruzko informazio-bilera batera deitzen dizuegu. Bilera taldearen gelan egingo da.',
            hacer: 'Mesedez, baieztatu mezua irakurri duzula. Etorri ezin baduzu, esan lehenbailehen, beste aukera bat bilatzeko.',
            cuando: 'Bileraren eguna: ' + eu(c.event) + '. Ordua: 17:00.',
            casa: 'Zer galdetzea nahi duzu bileran?'
          }
        };
      },
      facil: function (c) {
        return {
          es: {
            que: 'Hay una reunión de familias. Hablaremos del trimestre. Es en el aula del grupo.',
            hacer: 'Ven a la reunión. Si no puedes, pulsa ' + boton('es', 'answer.hablar') + '.',
            cuando: 'El ' + es(c.event) + ', a las 17:00.',
            casa: '¿Qué quieres que preguntemos en la reunión?'
          },
          eu: {
            que: 'Familien bilera bat dago. Hiruhilekoaz hitz egingo dugu. Taldearen gelan izango da.',
            hacer: 'Etorri bilerara. Ezin baduzu, sakatu ' + boton('eu', 'answer.hablar') + '.',
            cuando: 'Eguna: ' + eu(c.event) + '. Ordua: 17:00.',
            casa: 'Zer galdetzea nahi duzu bileran?'
          }
        };
      }
    },
    tarea: {
      icon: 'tarea', picto: 'tarea',
      general: { es: 'Tarea', eu: 'Etxeko lana' },
      title: { es: 'Tarea de Ciencias', eu: 'Zientzietako lana' },
      borrador: function (c) {
        return {
          es: {
            que: 'El alumnado debe realizar un trabajo sobre los ecosistemas, que se ha explicado en clase y forma parte de la materia de este trimestre.',
            hacer: 'Conviene que en casa comprobéis que el trabajo va avanzando y que se dispone de tiempo y de un lugar tranquilo para terminarlo.',
            cuando: 'La fecha límite de entrega es el ' + es(c.event) + '.',
            casa: '¿Qué es un ecosistema? Explícalo con un ejemplo.'
          },
          eu: {
            que: 'Ikasleek ekosistemei buruzko lan bat egin behar dute. Klasean azaldu da, eta hiruhileko honetako gaietako bat da.',
            hacer: 'Komeni da etxean egiaztatzea lana aurrera doala eta amaitzeko denbora eta leku lasai bat daudela.',
            cuando: 'Lana entregatzeko azken eguna: ' + eu(c.event) + '.',
            casa: 'Zer da ekosistema bat? Azaldu adibide batekin.'
          }
        };
      },
      facil: function (c) {
        return {
          es: {
            que: 'Hay una tarea de Ciencias. Es un trabajo sobre los ecosistemas.',
            hacer: 'Pregunta cómo va el trabajo. Busca un rato tranquilo para hacerlo.',
            cuando: 'Se entrega el ' + es(c.event) + '.',
            casa: '¿Qué es un ecosistema? Pon un ejemplo.'
          },
          eu: {
            que: 'Natur Zientzietako lan bat dago. Ekosistemei buruzko lana da.',
            hacer: 'Galdetu lana nola doan. Bilatu tarte lasai bat egiteko.',
            cuando: 'Entregatzeko eguna: ' + eu(c.event) + '.',
            casa: 'Zer da ekosistema bat? Jarri adibide bat.'
          }
        };
      }
    }
  };

  // Valores que rellenan una plantilla.
  function context(studentId, date, event) {
    var s = students.filter(function (x) { return x.id === studentId; })[0];
    return {
      es: s ? s.code : 'Tu hijo o hija',
      eu: s ? s.num + '. ikaslea' : 'Zure seme-alaba',
      date: date || Dates.today(),
      limit: Dates.addSchool(date || Dates.today(), 2),
      event: event || Dates.addSchool(Dates.today(), 6)
    };
  }

  /* ---------- Estado de ejemplo ---------- */
  function seed() {
    var today = Dates.today();
    var ago = function (n) { return Dates.addSchool(today, -n); };
    var at = function (iso, h) { return iso + 'T' + h; };
    var group = families.map(function (f) { return f.id; });

    // Los ejemplos están en las dos lenguas. La traducción es "asistida" y nadie la ha revisado en la app.
    function message(id, type, studentId, ctx, sentDay, ai) {
      var t = TEMPLATES[type], c = t.facil(ctx);
      return {
        id: id, type: type, studentId: studentId, status: 'enviado', ai: !!ai,
        familyIds: studentId ? families.filter(function (f) { return f.studentId === studentId; }).map(function (f) { return f.id; }) : group.slice(),
        title: t.title, content: { lang: 'es', es: c.es, eu: c.eu },
        translation: { from: 'es', to: 'eu', assisted: true, reviewed: false },
        absenceDate: type === 'falta' || type === 'retraso' ? ctx.date : null,
        createdAt: at(sentDay, '09:00'), sentAt: at(sentDay, '09:05')
      };
    }

    // m1 se envió hace más de 7 días naturales, para que haya familias sin responder desde entonces.
    var oldDay = ago(6);
    while (Dates.daysBetween(oldDay, today) < 8) oldDay = Dates.addSchool(oldDay, -1);

    var messages = [
      message('m1', 'reunion', null, context(null, null, Dates.addSchool(today, 7)), oldDay, true),
      message('m2', 'tarea', null, context(null, null, Dates.addSchool(today, 4)), ago(3), false),
      message('m3', 'falta', 'A07', context('A07', ago(2)), ago(2), false),
      message('m4', 'falta', 'A12', context('A12', ago(2)), ago(1), false)
    ];

    var responses = [];
    // «Entendido» no lleva pregunta de claridad: no puede haber respuestas que se contradigan.
    function answer(mid, fid, value, clear, day, attended) {
      var when = at(day, '18:00');
      if (value === 'entendido') clear = null;
      responses.push({ messageId: mid, familyId: fid, value: value, at: when, firstAt: when,
        clear: clear, clearAt: clear ? when : null, attended: !!attended });
    }
    var m1Day = Dates.addSchool(oldDay, 1), m2Day = Dates.addSchool(ago(3), 1);
    group.forEach(function (fid) {
      if (['09', '21'].indexOf(fid) < 0) {
        // 04 y 18 pidieron explicación (ya atendida); 15 quiere hablar y sigue pendiente.
        if (fid === '15') answer('m1', fid, 'hablar', 'si', m1Day, false);
        else if (['04', '18'].indexOf(fid) >= 0) answer('m1', fid, 'duda', 'no', m1Day, true);
        else answer('m1', fid, 'entendido', null, m1Day, true);
      }
    });
    group.forEach(function (fid, i) {
      if (['03', '07B', '09', '12', '16', '21', '24'].indexOf(fid) < 0 && i % 9 !== 4) {
        // Las dudas de las familias 11 y 18 sobre la tarea están sin atender.
        if (fid === '07A') answer('m2', fid, 'duda', 'si', m2Day, true);
        else if (['02', '11', '18'].indexOf(fid) >= 0) answer('m2', fid, 'duda', 'no', m2Day, fid === '02');
        else answer('m2', fid, 'entendido', null, m2Day, true);
      }
    });
    answer('m3', '07A', 'entendido', null, ago(2), true);
    // La duda de 07A ya está contestada; la familia 12 ha contado un motivo que aún no tiene respuesta.
    answer('m4', '12', 'motivo', null, ago(1), false);

    var inquiries = [
      { id: 'c1', familyId: '07A', messageId: null, kind: 'general', at: at(ago(1), '19:10'), reply: null,
        text: { es: '¿El trabajo de Ciencias se puede hacer en pareja?', eu: 'Zientzietako lana binaka egin daiteke?' } },
      { id: 'c2', familyId: '03', messageId: null, kind: 'general', at: at(ago(4), '17:30'),
        text: { es: '¿Dónde está el aula de la reunión?', eu: 'Non dago bilerako gela?' },
        reply: { at: at(ago(3), '10:00'), seen: true, text: { es: 'En la primera planta, junto a la biblioteca. Habrá carteles en la entrada.', eu: 'Lehen solairuan, liburutegiaren ondoan. Sarreran kartelak egongo dira.' } } },
      { id: 'c3', familyId: '07A', messageId: 'm2', kind: 'duda', at: at(m2Day, '18:00'),
        text: { es: '¿Cuántas páginas tiene que tener el trabajo?', eu: 'Zenbat orrialde izan behar ditu lanak?' },
        reply: { at: at(ago(1), '10:30'), seen: false, text: { es: 'Con dos o tres páginas es suficiente.', eu: 'Bizpahiru orrialde nahikoa dira.' } } },
      { id: 'c4', familyId: '12', messageId: 'm4', kind: 'motivo', at: at(ago(1), '18:00'), reply: null,
        text: { es: 'Hubo un problema con el autobús y no pudo llegar.', eu: 'Autobusarekin arazo bat izan zen eta ezin izan zen iritsi.' } }
    ];

    var attendance = {};
    [['A12', 9, 'falta'], ['A12', 5, 'falta'], ['A12', 2, 'falta'], ['A07', 2, 'falta'],
      ['A03', 3, 'retraso'], ['A18', 4, 'justificada'], ['A12', 7, 'justificada']].forEach(function (x) {
      var d = ago(x[1]);
      (attendance[d] = attendance[d] || {})[x[0]] = x[2];
    });

    var dates = [
      { id: 'f1', title: { es: 'Reunión de familias', eu: 'Familien bilera' }, lang: 'es', date: Dates.addSchool(today, 7), time: '17:00', familyId: null, kind: 'reunion' },
      { id: 'f2', title: { es: 'Entrega del trabajo de Ciencias', eu: 'Zientzietako lana entregatzeko eguna' }, lang: 'es', date: Dates.addSchool(today, 4), time: '', familyId: null, kind: 'otra' },
      { id: 'f3', title: { es: 'Cita con la tutoría', eu: 'Hitzordua tutorearekin' }, lang: 'es', date: Dates.addSchool(today, 2), time: '16:30', familyId: '07A', kind: 'cita' }
    ];

    return {
      version: 4, seededOn: today, touched: false,
      messages: messages, responses: responses, inquiries: inquiries,
      attendance: attendance, dates: dates, done: {}, hidden: {},
      achievement: {
        es: 'Esta semana el grupo se ha organizado para dejar el aula recogida cada día. ¡Buen trabajo en equipo!',
        eu: 'Aste honetan taldea ondo antolatu da gela egunero txukun uzteko. Talde-lan ederra!'
      }
    };
  }

  function empty() {
    return { version: 4, seededOn: Dates.today(), touched: true, messages: [], responses: [], inquiries: [], attendance: {}, dates: [], done: {}, hidden: {}, achievement: { es: '', eu: '' } };
  }

  App.data = {
    students: students, families: families, templates: TEMPLATES, context: context,
    sampleFamilies: ['03', '12', '07A', '07B'],
    seed: seed, empty: empty
  };
  App.dates = Dates;
})();
