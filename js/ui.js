/* Piezas comunes: crear elementos (siempre como texto, nunca como HTML), iconos,
   diálogos, avisos y lectura en voz alta. */
(function () {
  'use strict';
  var App = window.App;

  function append(el, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) child.forEach(function (c) { append(el, c); });
    else el.appendChild(child.nodeType ? child : document.createTextNode(String(child)));
  }
  function h(tag, attrs) {
    var el = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else if (k === 'value') el.value = v;
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    if (tag === 'select' && attrs && attrs.value !== undefined) el.value = attrs.value;
    return el;
  }

  /* ---------- Iconos (trazo oscuro y fondo lila) ---------- */
  var ICONS = {
    hoy: ['M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z', 'M4 4h7v7H4z'],
    calendario: ['M4 6h16v14H4zM4 10h16M8 3v5M16 3v5', 'M4 6h16v4H4z'],
    faltas: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-6 8-6s8 2 8 6', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z'],
    mensajes: ['M4 5h16v12H9l-5 4z', 'M4 5h16v12H9l-5 4z'],
    familias: ['M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3.5 2.5-5 6-5s6 1.5 6 5M16 11a3 3 0 0 0 0-6M17 15c2.5.3 4 2 4 5', 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
    datos: ['M4 20h16M6 17v-6h3v6zM11 17V5h3v12zM16 17v-9h3v9z', 'M11 5h3v12h-3z'],
    preguntar: ['M4 5h16v12H9l-5 4zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .7-1 1.4M12 14.6v.1', 'M4 5h16v12H9l-5 4z'],
    que: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 11v6M12 7.5v.1', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z'],
    hacer: ['M4 4h16v16H4zM8 12l3 3 5-6', 'M4 4h16v16H4z'],
    cuando: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2', 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z'],
    casa: ['M4 11l8-7 8 7v9H4zM10 20v-5h4v5', 'M4 11l8-7 8 7v9H4z'],
    escuchar: ['M4 9h4l5-4v14l-5-4H4zM16 9c1.5 1.5 1.5 4.5 0 6M18.5 6.5c3 3 3 8 0 11', 'M4 9h4l5-4v14l-5-4H4z'],
    parar: ['M6 6h12v12H6z', 'M6 6h12v12H6z'],
    imprimir: ['M7 9V3h10v6M7 18H4v-8h16v8h-3M7 14h10v7H7z', 'M7 14h10v7H7z'],
    entendido: ['M20 6L9 18l-5-5', ''],
    duda: ['M8.5 8a3.5 3.5 0 1 1 5 3.2c-1 .5-1.5 1.2-1.5 2.3M12 18v.1', ''],
    hablar: ['M3 4h13v9H8l-5 4zM18 9h3v11l-4-3h-6v-2', 'M3 4h13v9H8l-5 4z'],
    tarea: ['M5 4h11l3 3v13H5zM9 10h6M9 14h6', 'M5 4h11l3 3v13H5z'],
    contraste: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 3v18', 'M12 3a9 9 0 0 1 0 18z'],
    perfil: ['M17 3l4 4-4 4M21 7H8M7 13l-4 4 4 4M3 17h13', ''],
    campana: ['M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4', 'M6 17V11a6 6 0 0 1 12 0v6z'],
    flecha: ['M5 12h14M13 6l6 6-6 6', ''],
    mas: ['M12 5v14M5 12h14', ''],
    menu: ['M4 7h16M4 12h16M4 17h16', ''],
    cerrar: ['M6 6l12 12M18 6L6 18', ''],
    ia: ['M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z', 'M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z']
  };
  function icon(name) {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'icono');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    var def = ICONS[name] || ICONS.que;
    [[def[1], 'tono'], [def[0], 'trazo']].forEach(function (p) {
      if (!p[0]) return;
      var path = document.createElementNS(NS, 'path');
      path.setAttribute('d', p[0]); path.setAttribute('class', p[1]);
      svg.appendChild(path);
    });
    return svg;
  }

  function tag(text, level) { return h('span', { class: 'etiqueta ' + (level || 'info') }, text); }
  function bar(value, max) {
    var fill = h('span', {});
    fill.style.width = (max ? Math.round(100 * value / max) : 0) + '%';
    return h('span', { class: 'barra', 'aria-hidden': 'true' }, fill);
  }
  function button(label, attrs, iconName) {
    var a = { type: 'button', class: 'boton' };
    Object.keys(attrs || {}).forEach(function (k) { a[k] = attrs[k]; });
    return h('button', a, iconName ? icon(iconName) : null, h('span', {}, label));
  }

  /* ---------- Aviso anunciado ---------- */
  var writeTimer = null, clearTimer = null;
  // "quiet": solo para lectores de pantalla, cuando el aviso a la vista taparía lo que se va a usar.
  function announce(text, quiet) {
    var box = document.getElementById('estado');
    box.classList.toggle('oculto', !!quiet);
    box.textContent = '';
    clearTimeout(writeTimer); clearTimeout(clearTimer);
    writeTimer = setTimeout(function () { box.textContent = text; }, 40);
    clearTimer = setTimeout(function () { box.textContent = ''; }, 6000);
  }

  /* ---------- Diálogos y recuadros emergentes ---------- */
  var open = null;
  function focusables(el) {
    return Array.prototype.filter.call(
      el.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'),
      function (n) { return !n.disabled && n.getClientRects().length; });
  }
  // options: anchor (elemento junto al que se coloca), focusKey (dónde devolver el foco).
  function dialog(title, content, options) {
    options = options || {};
    closeDialog(true);
    var returnTo = options.anchor || document.activeElement;
    var key = options.focusKey || (returnTo && returnTo.getAttribute && returnTo.getAttribute('data-key'));
    var el = h('dialog', { class: 'dialogo' + (options.anchor ? ' emergente' : ''), 'aria-labelledby': 'dialogo-titulo' },
      h('div', { class: 'dialogo-cabecera' },
        h('h2', { id: 'dialogo-titulo' }, title),
        h('button', { type: 'button', class: 'boton redondo', 'aria-label': App.t('cerrar'), onclick: function () { closeDialog(); } }, icon('cerrar'))),
      h('div', { class: 'dialogo-cuerpo' }, content));
    document.body.appendChild(el);
    open = { el: el, returnTo: returnTo, key: key };
    el.addEventListener('cancel', function (e) { e.preventDefault(); closeDialog(); });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); closeDialog(); return; }
      if (e.key !== 'Tab') return;
      var f = focusables(el);
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    el.addEventListener('click', function (e) { if (e.target === el) closeDialog(); });
    el.showModal();
    if (options.anchor && window.innerWidth >= 700) {
      var r = options.anchor.getBoundingClientRect(), w = el.offsetWidth, hh = el.offsetHeight;
      var left = r.right + 8 + w <= window.innerWidth ? r.right + 8 : r.left - w - 8;
      el.style.margin = '0';
      el.style.left = Math.max(8, Math.min(left, window.innerWidth - w - 8)) + 'px';
      el.style.top = Math.max(8, Math.min(r.top, window.innerHeight - hh - 8)) + 'px';
    }
    var auto = el.querySelector('[data-autofocus]') || focusables(el.querySelector('.dialogo-cuerpo'))[0] || focusables(el)[0];
    if (auto) auto.focus();
    return el;
  }
  function closeDialog(silent) {
    if (!open) return;
    var d = open;
    open = null;
    if (d.el.open) d.el.close();
    d.el.remove();
    if (silent) return;
    var target = d.key ? document.querySelector('[data-key="' + d.key + '"]') : d.returnTo;
    if (target && target.isConnected && target.getClientRects().length) target.focus();
    else { var main = document.getElementById('contenido'); if (main) main.focus(); }
  }
  function confirmDialog(title, text, okLabel, onOk) {
    dialog(title, [
      h('p', {}, text),
      h('div', { class: 'acciones' },
        button(okLabel, { class: 'boton principal', onclick: function () { closeDialog(); onOk(); } }),
        button(App.t('cancelar'), { onclick: function () { closeDialog(); }, 'data-autofocus': true }))
    ]);
  }

  /* ---------- Lectura en voz alta ---------- */
  var speaking = null; // { onEnd }
  function synth() { return window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null; }

  function withVoices(done) {
    var s = synth(), v = s.getVoices();
    if (v.length) return done(v);
    var finished = false;
    function finish() {
      if (finished) return;
      finished = true;
      if (s.removeEventListener) s.removeEventListener('voiceschanged', finish);
      done(s.getVoices());
    }
    if (s.addEventListener) s.addEventListener('voiceschanged', finish);
    setTimeout(finish, 1500); // las voces pueden tardar en cargar
  }
  function stopSpeech() {
    if (!speaking) return;
    var job = speaking;
    speaking = null;
    synth().cancel();
    job.onEnd();
  }
  // Lee "text" en la lengua indicada. onEnd(problema) se llama al terminar.
  function speak(text, lang, onEnd) {
    stopSpeech();
    if (!synth()) return onEnd(App.t('voz.sinSoporte'));
    var job = speaking = { onEnd: onEnd };
    withVoices(function (voices) {
      if (speaking !== job) return;
      var voice = voices.filter(function (v) { return v.lang.toLowerCase().split(/[-_]/)[0] === lang; })[0];
      function end(problem) { if (speaking === job) { speaking = null; onEnd(problem); } }
      // Nunca se lee euskera con voz de otra lengua.
      if (!voice && (lang === 'eu' || voices.length)) {
        return end(App.t('voz.sinVoz', { lengua: App.t('lengua.' + lang) }));
      }
      var u = new window.SpeechSynthesisUtterance(text);
      u.lang = voice ? voice.lang : 'es-ES';
      if (voice) u.voice = voice;
      u.rate = 0.95;
      u.onend = function () { end(); };
      u.onerror = function () { end(App.t('voz.error')); };
      job.utterance = u; // referencia para que el navegador no lo descarte
      synth().cancel();
      synth().speak(u);
    });
  }

  App.ui = {
    h: h, icon: icon, tag: tag, bar: bar, button: button, announce: announce,
    dialog: dialog, closeDialog: closeDialog, confirm: confirmDialog,
    speak: speak, stopSpeech: stopSpeech
  };
})();
