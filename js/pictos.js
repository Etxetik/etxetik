/* Pictogramas propios (dibujos sencillos, hechos para este prototipo).
   Mismo estilo en todos: trazo morado y relleno lila. Cada idea tiene siempre el mismo,
   y van siempre junto a un texto. */
(function () {
  'use strict';
  var App = window.App;
  // Cada dibujo: [rellenos, trazos]
  var P = {
    // Falta: silla vacía y un aspa.
    falta: ['M8 25h18v6H8z M36 4a9 9 0 1 0 0 18a9 9 0 1 0 0-18z', 'M10 8v35 M10 25h16v6H10 M26 31v12 M32 9l8 8 M40 9l-8 8'],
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
    hablar: ['M5 6h27v19H16l-8 7v-7H5z', 'M5 6h27v19H16l-8 7v-7H5z M12 13h13 M12 18h9 M37 18h6v18h-4v7l-8-7H20v-5']
  };
  App.picto = function (name) {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 48 48');
    svg.setAttribute('class', 'picto');
    svg.setAttribute('data-picto', name);
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    (P[name] || P.que).forEach(function (d, i) {
      var path = document.createElementNS(NS, 'path');
      path.setAttribute('d', d);
      path.setAttribute('class', i ? 'trazo' : 'tono');
      svg.appendChild(path);
    });
    return svg;
  };
})();
