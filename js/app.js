/* Arranque, entrada y navegación por la parte "#" de la dirección. */
(function () {
  'use strict';
  var App = window.App, D = App.data, store = App.store, ui = App.ui, h = ui.h, t = App.t;
  var root = document.getElementById('app');
  var lastHash = null;
  var SIZES = ['100%', '125%', '150%'];
  var noMemory = false;
  var drawingsOnEntry = false;  // elegido en la pantalla de entrada para el perfil que se abra (solo en memoria)

  // Aplica al documento las preferencias de pantalla.
  function applyPrefs() {
    var p = store.prefs(), html = document.documentElement;
    App.lang = p.lang;
    html.lang = p.lang;
    html.style.fontSize = SIZES[p.size];
    html.setAttribute('data-letra', p.size);
    html.classList.toggle('alto-contraste', !!p.contrast);
    document.getElementById('saltar').textContent = t('app.saltar');
    var box = document.getElementById('aviso-memoria');
    box.textContent = t('app.sinMemoria');
    box.hidden = !noMemory;
  }

  App.languageSelector = function () {
    return h('div', { class: 'selector', role: 'group', 'aria-label': t('idioma.grupo') },
      [['es', 'Castellano'], ['eu', 'Euskara']].map(function (l) {
        return h('button', {
          type: 'button', class: 'boton', lang: l[0], 'data-key': 'lengua-' + l[0],
          'aria-pressed': App.lang === l[0] ? 'true' : 'false',
          onclick: function () {
            store.setPref('lang', l[0]);
            applyPrefs();
            App.render();
            ui.announce(t('idioma.cambiado'));
          }
        }, l[1]);
      }));
  };
  // Un solo botón que recorre los tres tamaños.
  App.sizeButton = function () {
    var size = store.prefs().size, next = (size + 1) % 3;
    var label = next ? 'A+' : 'A−';
    return ui.button(label, {
      class: 'boton letra', 'data-key': 'letra',
      'aria-label': label + '. ' + t('letra.boton', { actual: t('letra.' + size), siguiente: t('letra.' + next) }),
      onclick: function () {
        store.setPref('size', next);
        applyPrefs();
        App.render();
        ui.announce(t('letra.cambiada', { actual: t('letra.' + next) }));
      }
    });
  };
  App.contrastButton = function () {
    var on = store.prefs().contrast;
    return ui.button(t('contraste'), { class: 'boton contraste', 'aria-pressed': on ? 'true' : 'false', 'data-key': 'contraste', onclick: function (e) {
      var value = !store.prefs().contrast;
      store.setPref('contrast', value);
      applyPrefs();
      e.currentTarget.setAttribute('aria-pressed', value ? 'true' : 'false');
      ui.announce(t(value ? 'contraste.on' : 'contraste.off'));
    } }, 'contraste');
  };
  App.switchLink = function () {
    return h('a', { class: 'boton', href: '#/entrada', 'data-key': 'cambiar' }, ui.icon('perfil'), h('span', {}, t('perfil.cambiar')));
  };
  // «Ver con dibujos»: el dibujo, el texto y, si está puesto, una marca (no solo el color).
  App.drawingsButton = function (on, toggle) {
    return h('button', { type: 'button', class: 'boton dibujos', 'aria-pressed': on ? 'true' : 'false', 'data-key': 'dibujos', onclick: toggle },
      App.picto('dibujos'), h('span', {}, t('dib.ver')), on ? ui.icon('entendido') : null);
  };
  // Controles de pantalla, siempre en el mismo orden: lengua y letra, y después contraste y perfil.
  App.settings = function (withSwitch, extra) {
    return [
      h('div', { class: 'ajustes-grupo' }, App.languageSelector(), App.sizeButton(), extra || null),
      h('div', { class: 'ajustes-grupo' }, App.contrastButton(), withSwitch ? App.switchLink() : null)
    ];
  };
  App.familyCode = function (id) { return t('familia.codigo', { id: id }); };
  App.studentCode = function (id) {
    var s = store.studentInfo(id);
    return t('alumno.codigo', { cod: s.id.slice(1), num: s.num });
  };

  // Olvida lo que estaba a medio escribir.
  function resetViews() { App.tutor.reset(); App.family.reset(); }
  function restore() {
    store.restore(); resetViews(); App.render();
    ui.announce(t('restaurar.hecho'));
    document.getElementById('contenido').focus();
  }
  function erase() {
    ui.confirm(t('borrar.boton'), t('borrar.texto'), t('borrar.si'), function () {
      store.erase(); resetViews(); drawingsOnEntry = false; App.render();
      ui.dialog(t('borrar.hechoTitulo'), [
        h('p', {}, t('borrar.hechoTexto')),
        h('div', { class: 'acciones' },
          ui.button(t('restaurar'), { class: 'boton principal', onclick: function () { ui.closeDialog(true); restore(); }, 'data-autofocus': true }),
          ui.button(t('borrar.vacia'), { onclick: function () { ui.closeDialog(); } }))
      ], { focusKey: 'borrar' });
    });
  }
  App.eraseButtons = function () {
    return [
      ui.button(t('borrar.boton'), { class: 'boton peligro', 'data-key': 'borrar', onclick: erase }),
      store.isEmpty() ? ui.button(t('restaurar'), { onclick: restore }) : null
    ];
  };

  function entry() {
    function note(id) {
      return id === '07A' || id === '07B' ? t('entrada.nota07', { alumno: App.studentCode('A07') }) : t('entrada.nota' + id);
    }
    return h('div', { class: 'entrada' },
      h('div', { class: 'barra-ajustes' }, App.settings(false)),
      h('main', { id: 'contenido', tabindex: '-1' },
        h('h1', {}, 'Etxetik'),
        h('p', { class: 'lema' }, t('app.lema')),
        h('div', { class: 'aviso-prototipo', role: 'note' },
          h('strong', {}, t('app.prototipo')),
          h('p', {}, t('entrada.avisoTexto'))),
        h('h2', {}, t('entrada.elige')),
        h('a', { class: 'perfil tutor-perfil', href: '#/tutor/hoy', 'data-key': 'perfil-tutor' },
          ui.icon('faltas'), h('span', {}, h('strong', {}, t('entrada.tutor')), h('span', {}, t('entrada.tutorNota')))),
        h('h3', {}, t('entrada.familias')),
        h('div', { class: 'entrada-dibujos' },
          App.drawingsButton(drawingsOnEntry, function () {
            drawingsOnEntry = !drawingsOnEntry;
            App.render();
            ui.announce(t(drawingsOnEntry ? 'dib.on' : 'dib.off'));
          }),
          h('p', { class: 'secundario' }, t('dib.entrada'))),
        h('ul', { class: 'perfiles' }, D.sampleFamilies.map(function (id) {
          return h('li', {}, h('a', { class: 'perfil', href: '#/familia/' + id + '/mensajes', 'data-key': 'perfil-' + id,
            onclick: function () { if (drawingsOnEntry) store.setDrawings(id, true); } },
            ui.icon('familias'), h('span', {}, h('strong', {}, App.familyCode(id)), h('span', {}, note(id)))));
        })),
        h('p', { class: 'secundario' }, t('entrada.real')),
        h('div', { class: 'acciones' }, App.eraseButtons())));
  }

  function route() {
    var p = (location.hash || '').replace(/^#\/?/, '').split('/');
    if (p[0] === 'tutor') return { view: 'tutor', section: p[1] || 'hoy', param: p[2], item: p[3] };
    if (p[0] === 'familia' && store.familyInfo(p[1])) return { view: 'familia', id: p[1], section: p[2] || 'mensajes' };
    return { view: 'entrada' };
  }

  // Vuelve a pintar la pantalla conservando el foco cuando es posible.
  App.render = function () {
    var r = route();
    var same = lastHash === location.hash;
    var active = document.activeElement;
    var key = same && active && root.contains(active) ? active.getAttribute('data-key') : null;
    var y = window.scrollY;
    ui.stopSpeech();
    if (r.view !== 'entrada') drawingsOnEntry = false;
    App.family.leaving(r.view === 'familia' ? r.id + '/' + r.section : null);
    root.replaceChildren(r.view === 'tutor' ? App.tutor.view(r.section, r.param, r.item)
      : r.view === 'familia' ? App.family.view(r.id, r.section) : entry());
    document.body.setAttribute('data-vista', r.view);
    var h1 = root.querySelector('h1');
    document.title = r.view === 'entrada' ? 'Etxetik · ' + t('app.titulo')
      : (r.view === 'familia' ? App.familyCode(r.id) : t('entrada.tutor')) + ' · ' + (h1 ? h1.textContent : '') + ' · ' + t('app.prototipo');
    if (key) { var el = root.querySelector('[data-key="' + key + '"]'); if (el) el.focus({ preventScroll: true }); }
    if (same) window.scrollTo(0, y);
    App.family.watch();
  };

  function onRoute() {
    ui.closeDialog(true);
    var first = lastHash === null, r = route();
    // Al salir de la redacción sin enviar, lo escrito se guarda como borrador.
    var saved = !(r.view === 'tutor' && r.section === 'mensajes' && r.param === 'editor') && App.tutor.leaveEditor();
    App.render();
    lastHash = location.hash;
    if (!first) {
      window.scrollTo(0, 0);
      var main = document.getElementById('contenido');
      if (main) main.focus({ preventScroll: true });
    }
    if (saved) ui.announce(t('borr.guardado'));
  }
  App.go = function (hash) {
    if (location.hash === hash) App.render();
    else {
      location.hash = hash;
      // Se pinta ya, sin esperar al evento, para que el foco y los avisos sean correctos.
      onRoute();
    }
  };

  store.init(function () {
    noMemory = true;
    document.getElementById('aviso-memoria').hidden = false;
  });
  applyPrefs();
  document.getElementById('saltar').addEventListener('click', function (e) {
    e.preventDefault();
    var main = document.getElementById('contenido');
    if (main) main.focus();
  });
  window.addEventListener('hashchange', function () { if (location.hash !== lastHash) onRoute(); });
  window.addEventListener('pagehide', function () { ui.stopSpeech(); });
  onRoute();
})();
