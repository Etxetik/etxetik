/* Pictogramas propios (dibujos sencillos, hechos para este prototipo).
   Mismo estilo en todos: trazo morado y relleno lila, en una cuadrícula de 48. Cada idea tiene
   siempre el mismo, y van siempre junto a un texto.
   Al final están la hoja de calendario, el reloj y la secuencia «El mensaje en dibujos». */
(function () {
  'use strict';
  var App = window.App;
  // Cada dibujo: [rellenos, trazos]
  var P = {
    // Falta: silla vacía y un aspa.
    falta: ['M5 25h18l7 6H12z M8 8l5 4v8l-5-4z M36 4a9 9 0 1 0 0 18a9 9 0 1 0 0-18z', 'M5 25h18l7 6H12z M5 6v32 M13 12v19 M5 8l8 5 M5 16l8 5 M12 31v14 M30 31v14 M23 33v7 M32 9l8 8 M40 9l-8 8'],
    // Retraso: persona que llega y reloj.
    retraso: ['M34 5a11 11 0 1 0 0 22a11 11 0 1 0 0-22z M13 13a4.5 4.5 0 1 0 0-9a4.5 4.5 0 1 0 0 9z', 'M34 5a11 11 0 1 0 0 22a11 11 0 1 0 0-22z M34 10v6l5 3 M13 13a4.5 4.5 0 1 0 0-9a4.5 4.5 0 1 0 0 9z M14 18l-3 13 M14 20l8 6 M13 21l-7 6 M11 31l8 6l1 8 M11 31l-6 12'],
    // Reunión: tres personas alrededor de una mesa.
    reunion: ['M6 30h36v7H6z M24 5a5 5 0 1 0 0 10a5 5 0 1 0 0-10z M9 11a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M39 11a4 4 0 1 0 0 8a4 4 0 1 0 0-8z', 'M24 5a5 5 0 1 0 0 10a5 5 0 1 0 0-10z M9 11a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M39 11a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M16 28c0-11 16-11 16 0 M4 28c0-7 6-8 10-6 M44 28c0-7-6-8-10-6 M6 30h36v7H6z M11 37v7 M37 37v7'],
    // Tarea: cuaderno y lápiz.
    tarea: ['M7 6h24v36H7z M36 10h7v24l-3.5 7l-3.5-7z', 'M7 6h24v36H7z M13 6v36 M18 15h9 M18 22h9 M18 29h6 M36 10h7v24l-3.5 7l-3.5-7z M36 16h7'],
    // Qué pasa: megáfono.
    que: ['M8 18h9l18-10v30L17 28H8z', 'M8 18h9l18-10v30L17 28H8z M13 28l3 13h7l-3-12 M40 17c3 3 3 9 0 12'],
    // Qué tengo que hacer: lista con marcas.
    hacer: ['M9 8h30v36H9z', 'M17 8H9v36h30V8h-8 M17 5h14v7H17z M15 21l3 3l5-6 M27 22h7 M15 33l3 3l5-6 M27 34h7'],
    // Para cuándo: calendario y reloj.
    cuando: ['M5 9h32v10H5z M34 24a11 11 0 1 0 0 22a11 11 0 1 0 0-22z', 'M22 40H5V9h32v12 M5 19h32 M13 5v8 M29 5v8 M11 26h5 M11 33h5 M34 24a11 11 0 1 0 0 22a11 11 0 1 0 0-22z M34 29v6l4 3'],
    // Hablar en casa: casa con dos personas.
    casa: ['M8 21L24 8l16 13v22H8z', 'M3 24L24 6l21 18 M8 21v22h32V21 M18 24a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7z M31 27a3 3 0 1 0 0 6a3 3 0 1 0 0-6z M12 43c0-10 12-10 12 0 M26 43c0-8 10-8 10 0'],
    // Escuchar: oreja y sonido.
    escuchar: ['M21 34c-7-7-11-12-11-19c0-13 22-13 22 0c0 8-7 9-7 16c0 9-8 12-12 7z', 'M10 16C9 2 32 2 32 15c0 8-7 9-7 16c0 10-11 12-14 5 M16 17c0-8 10-8 10-1c0 4-5 4-5 9 M37 11c3 4 3 10 0 14 M42 7c5 6 5 16 0 22'],
    // Imprimir: impresora.
    imprimir: ['M6 17h36v18H6z', 'M13 17V5h22v12 M13 35H6V17h36v18h-7 M13 28h22v15H13z M18 34h12 M18 38h8 M36 22h1'],
    // Entendido: pulgar arriba.
    entendido: ['M14 22l8-4l4-13c5-1 7 4 5 14h10c5 0 4 7 1 7c3 1 2 7-1 7c2 2 1 6-2 6c1 3-1 5-4 5H24l-10-4z', 'M5 21h9v22H5z M14 22l8-4l4-13c5-1 7 4 5 14h10c5 0 4 7 1 7c3 1 2 7-1 7c2 2 1 6-2 6c1 3-1 5-4 5H24l-10-4'],
    // Duda: persona con un interrogante.
    duda: ['M16 12a8 8 0 1 0 0 16a8 8 0 1 0 0-16z M3 45c0-18 26-18 26 0z', 'M16 12a8 8 0 1 0 0 16a8 8 0 1 0 0-16z M3 45c0-18 26-18 26 0 M31 10c0-8 13-8 13 0c0 5-6 5-6 11 M38 27v1'],
    // Hablar: dos bocadillos.
    hablar: ['M5 6h27v19H16l-8 7v-7H5z', 'M5 6h27v19H16l-8 7v-7H5z M12 13h13 M12 18h9 M37 18h6v18h-4v7l-8-7H20v-5'],
    /* Dibujos para «Ver con dibujos» */
    // El botón: una lámina con un dibujo.
    dibujos: ['M5 9h38v30H5z', 'M5 9h38v30H5z M5 34l11-11l9 9l6-6l12 12 M31 14a4 4 0 1 0 0 8a4 4 0 1 0 0-8z'],
    // El alumno o la alumna: niña o niño que va de pie con la mochila a la espalda.
    alumno: ['M9 19c-6 1-6 16 0 17h10V19z M27 3a8 8 0 1 0 0 16a8 8 0 1 0 0-16z', 'M27 3a8 8 0 1 0 0 16a8 8 0 1 0 0-16z M19 19H9c-6 1-6 16 0 17h10 M7 29h8 M19 36V24c0-7 16-7 16 0v12H19z M23 36v10 M31 36v10 M23 46h4 M31 46h4 M35 25l5 8 M30 10h.5'],
    // Escribir: hoja y lápiz.
    escribir: ['M6 5h26v38H6z', 'M32 22V5H6v38h26v-6 M11 13h15 M11 20h15 M11 27h8 M40 15l5 5l-18 18l-7 2l2-7z M36 19l5 5'],
    // Escribir solo si hay algo que contar: hoja, lápiz e interrogante.
    escribirSi: ['M4 10h24v34H4z', 'M4 10h24v34H4z M9 19h13 M9 26h9 M38 20l5 4l-13 17l-7 3l1-8z M33 9c0-8 12-8 12 0c0 5-6 4-6 9 M39 23v.5'],
    // Venir: una persona que camina hacia la puerta del instituto, con bandera.
    ven: ['M23 21l12-9l12 9v23H23z M35 3h9l-3 3l3 3h-9z', 'M21 23l14-11l13 11 M23 22v22h24V22 M31 44V32h8v12 M35 12V3h9l-3 3l3 3h-9 M9 13a4 4 0 1 0 0 8a4 4 0 1 0 0-8z M10 21l-1 12 M9 33l-6 11 M9 33l7 4v7 M10 24l-7 6 M10 24l7 5 M16 16h5 M18 13l3 3l-3 3'],
    // Preguntar cómo va: una persona adulta pregunta a una niña o niño.
    preguntarComo: ['M11 14a6 6 0 1 0 0 12a6 6 0 1 0 0-12z M37 24a5 5 0 1 0 0 10a5 5 0 1 0 0-10z M20 3h22v15H31l-6 6v-6h-5z', 'M11 14a6 6 0 1 0 0 12a6 6 0 1 0 0-12z M3 45c0-20 16-20 16 0 M37 24a5 5 0 1 0 0 10a5 5 0 1 0 0-10z M31 45c0-12 12-12 12 0 M20 3h22v15H31l-6 6v-6h-5z M28 8c0-4 7-4 7 0c0 2-3 2-3 4 M32 15v.5'],
    // Un rato tranquilo para trabajar: una persona sentada a la mesa, con un cuaderno, dentro de casa.
    rato: ['M5 19L24 5l19 14v25H5z', 'M2 21L24 4l22 17 M5 19v25h38V19 M15 17a4.500 4.500 0 1 0 0 9a4.500 4.500 0 1 0 0-9z M11 44V31c0-5 8-5 8 0v3h6 M19 36h22 M37 36v8 M25 36l2-6h10l-2 6 M29 33h4'],
    // Entregar: una persona da una hoja a otra.
    entregar: ['M18 14h12v16H18z', 'M18 14h12v16H18z M21 19h6 M21 24h6 M8 6a5 5 0 1 0 0 10a5 5 0 1 0 0-10z M40 6a5 5 0 1 0 0 10a5 5 0 1 0 0-10z M2 45V26c0-7 11-7 11 0v19 M46 45V26c0-7-11-7-11 0v19 M13 25l5 2 M35 25l-5 2 M17 39h14 M26 34l5 5l-5 5'],
    // Traer: una bolsa en la mano de alguien que camina.
    traer: ['M27 24h18v18H27z', 'M27 24h18v18H27z M31 24c0-9 10-9 10 0 M12 4a4.500 4.500 0 1 0 0 9a4.500 4.500 0 1 0 0-9z M13 13l-1 17 M12 30l-7 14 M12 30l8 6v8 M13 18l-8 8 M13 18l10 5l12-4'],
    // Firmar: hoja con una firma.
    firmar: ['M6 5h30v38H6z', 'M36 14V5H6v38h30v-9 M12 14h16 M12 21h16 M11 36h22 M13 33c3-8 6-6 5-1c3-5 6-4 5 0c2-2 4-2 6 0 M41 14l5 5l-11 12l-6 2l2-7z'],
    // Llamar por teléfono.
    llamar: ['M12 5l8 2l3 10l-5 4c3 6 6 9 12 12l4-5l9 4l1 8c-4 7-12 5-18 2C16 36 9 27 6 17c-2-5 0-10 6-12z', 'M12 5l8 2l3 10l-5 4c3 6 6 9 12 12l4-5l9 4l1 8c-4 7-12 5-18 2C16 36 9 27 6 17c-2-5 0-10 6-12z M29 11c5 1 8 4 9 9 M30 3c9 1 15 7 16 16'],
    // Salida: un autobús.
    salida: ['M5 9h38v27H5z', 'M5 9h38v27H5z M5 24h38 M17 9v15 M30 9v15 M13 32a4.500 4.500 0 1 0 0 9a4.500 4.500 0 1 0 0-9z M35 32a4.500 4.500 0 1 0 0 9a4.500 4.500 0 1 0 0-9z M9 30h.5 M39 30h.5'],
    // Leer: libro abierto.
    leer: ['M24 12c-6-5-14-5-20-3v31c6-2 14-2 20 3c6-5 14-5 20-3V9c-6-2-14-2-20 3z', 'M24 12c-6-5-14-5-20-3v31c6-2 14-2 20 3c6-5 14-5 20-3V9c-6-2-14-2-20 3z M24 12v31 M9 17c4-1 7 0 10 1 M9 25c4-1 7 0 10 1 M29 18c3-1 6-2 10-1 M29 26c3-1 6-2 10-1'],
    /* Dibujos de los botones y de los logros */
    // Corregir: un texto tachado y un lápiz.
    corregir: ['M38 12l6 6l-20 21l-9 3l3-9z', 'M38 12l6 6l-20 21l-9 3l3-9z M33 17l6 6 M4 10h26 M4 20h18 M4 30h10 M5 25l13-10'],
    // Cambiar: dos flechas que dan la vuelta.
    cambiar: ['M24 8a16 16 0 1 0 0 32a16 16 0 1 0 0-32z', 'M9 21C11 4 34 3 40 17 M41 7v11H30 M39 27C37 44 14 45 8 31 M7 41V30h11'],
    // Sí, entendido, y quiero decir más: marca de hecho y bocadillo con un signo más.
    claroSi: ['M20 19h25v19h-9l-7 7v-7h-9z', 'M3 13l7 7L23 6 M20 19h25v19h-9l-7 7v-7h-9z M32.500 23v11 M27 28.500h11'],
    // No entiendo el texto: una hoja con letras ilegibles y un interrogante grande.
    claroNo: ['M3 6h23v36H3z', 'M3 6h23v36H3z M7 14c2-3 4 3 6 0s4 3 6 0 M7 23c2-3 4 3 6 0s4 3 6 0 M7 32c2-3 4 3 6 0 M31 15c0-11 15-11 15 0c0 7-8 6-8 14 M38 37v1'],
    // Escribir un mensaje: bocadillo con un lápiz.
    escribirMas: ['M4 7h36v26H20l-10 9v-9H4z', 'M4 7h36v26H20l-10 9v-9H4z M28 12l5 5l-12 12l-7 2l2-7z M24 16l5 5'],
    // Enviar: avión de papel.
    enviar: ['M4 21L44 5L32 43l-10-13z', 'M4 21L44 5L32 43l-10-13z M22 30L44 5 M22 30v12l6-7'],
    // Logro personal: una persona con una estrella.
    logroPersonal: ['M15 9a8 8 0 1 0 0 16a8 8 0 1 0 0-16z M3 44c0-20 24-20 24 0z M36 5l3 7l7 1l-5 5l2 7l-7-4l-7 4l2-7l-5-5l7-1z', 'M15 9a8 8 0 1 0 0 16a8 8 0 1 0 0-16z M3 44c0-20 24-20 24 0z M36 5l3 7l7 1l-5 5l2 7l-7-4l-7 4l2-7l-5-5l7-1z'],
    // Logro del grupo: tres personas con una estrella.
    logroGrupo: ['M24 2l3 6l7 1l-5 5l1 7l-6-4l-6 4l1-7l-5-5l7-1z', 'M24 2l3 6l7 1l-5 5l1 7l-6-4l-6 4l1-7l-5-5l7-1z M10 22a5 5 0 1 0 0 10a5 5 0 1 0 0-10z M24 26a5 5 0 1 0 0 10a5 5 0 1 0 0-10z M38 22a5 5 0 1 0 0 10a5 5 0 1 0 0-10z M2 45c0-12 14-12 16-4 M16 46c0-11 16-11 16 0 M30 41c2-8 16-8 16 4']
  };
  var NS = 'http://www.w3.org/2000/svg';
  function el(name, attrs) {
    var node = document.createElementNS(NS, name);
    Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    return node;
  }
  // Con "label", el dibujo se lee con esa descripción; sin ella es decorativo (ya hay un texto al lado).
  function canvas(name, label) {
    var svg = el('svg', { viewBox: '0 0 48 48', 'class': 'picto', 'data-picto': name, focusable: 'false' });
    if (label) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', label); }
    else svg.setAttribute('aria-hidden', 'true');
    return svg;
  }
  function paths(svg, tones, lines) {
    if (tones) svg.appendChild(el('path', { d: tones, 'class': 'tono' }));
    if (lines) svg.appendChild(el('path', { d: lines, 'class': 'trazo' }));
    return svg;
  }
  App.picto = function (name, label) {
    var def = P[name] || P.que;
    return paths(canvas(name, label), def[0], def[1]);
  };

  // Hoja de calendario con el número del día en grande. La de plazo lleva además un reloj de arena.
  App.leaf = function (iso, deadline, label) {
    var svg = canvas(deadline ? 'plazo' : 'dia', label), w = deadline ? 31 : 40, x = deadline ? 2 : 4;
    paths(svg, 'M' + x + ' 8h' + w + 'v10h-' + w + 'z', 'M' + x + ' 8h' + w + 'v36h-' + w + 'z M' + x + ' 18h' + w + ' M' + (x + 8) + ' 3v9 M' + (x + w - 8) + ' 3v9');
    var day = el('text', { x: x + w / 2, y: 38.5, 'text-anchor': 'middle', 'class': 'cifra-dia' });
    day.textContent = String(App.dates.parse(iso).getDate());
    svg.appendChild(day);
    if (deadline) paths(svg, 'M35 22h10v2l-5 8l5 8v3H35v-3l5-8l-5-8z', 'M34 22h12 M34 43h12 M35 22v2l10 16v3 M45 22v2l-10 16v3');
    return svg;
  };
  // Reloj con las agujas en la hora real ("17:00").
  App.clock = function (time, label) {
    var svg = canvas('hora', label), p = String(time).split(':'), m = +p[1] || 0;
    function hand(turns, length, cls) {
      var a = turns * 2 * Math.PI;
      svg.appendChild(el('path', { d: 'M24 24L' + (24 + length * Math.sin(a)).toFixed(2) + ' ' + (24 - length * Math.cos(a)).toFixed(2), 'class': 'trazo ' + cls }));
    }
    paths(svg, 'M24 3a21 21 0 1 0 0 42a21 21 0 1 0 0-42z', 'M24 3a21 21 0 1 0 0 42a21 21 0 1 0 0-42z M24 6v3 M24 39v3 M6 24h3 M39 24h3');
    hand(((+p[0] % 12) + m / 60) / 12, 10, 'aguja-hora');
    hand(m / 60, 16, 'aguja-minuto');
    return svg;
  };

  /* ---------- El mensaje en dibujos ----------
     Cada paso es { p: dibujo, l: rótulo, f: qué fecha u hora usa }. "dates" tiene esas fechas. */
  function usable(items, dates) {
    return (items || []).filter(function (x) { return !x.f || !!(dates && dates[x.f]); });
  }
  function drawing(item, dates, lang) {
    var tin = App.tIn, iso = item.f && dates[item.f];
    if (item.p === 'hora') return [App.clock(iso, tin(lang, 'alt.hora', { hora: iso })), h('span', { class: 'dato', 'aria-hidden': 'true' }, iso)];
    if (item.p === 'dia' || item.p === 'plazo') {
      var d = App.dates.parse(iso);
      return [App.leaf(iso, item.p === 'plazo', tin(lang, 'alt.' + item.p, { fecha: App.dates.long(iso, lang) })),
        h('span', { class: 'dato', 'aria-hidden': 'true' }, h('span', {}, tin(lang, 'dia.' + d.getDay())), ' ', h('span', {}, tin(lang, 'mesn.' + d.getMonth())))];
    }
    return App.picto(item.p, tin(lang, 'alt.' + item.p));
  }
  function h() { return App.ui.h.apply(null, arguments); }
  // Devuelve null si no hay entre 3 y 5 dibujos: entonces el mensaje se ve como siempre.
  App.sequence = function (items, dates, lang, heading) {
    var list = usable(items, dates);
    if (list.length < 3 || list.length > 5) return null;
    return h('section', { class: 'dibujos-mensaje', lang: lang },
      h(heading || 'h3', { class: 'dibujos-titulo' }, App.tIn(lang, 'dib.mensaje')),
      h('ol', {}, list.map(function (x, i) {
        return h('li', { class: 'paso' }, h('span', { class: 'paso-num', 'aria-hidden': 'true' }, i + 1),
          drawing(x, dates, lang), h('span', { class: 'rotulo' }, App.tIn(lang, 'rot.' + x.l)));
      })));
  };
})();
