/* Vista de las familias: Mensajes, Fechas y Preguntar. Primero para móvil. */
(function () {
  'use strict';
  var App = window.App, D = App.data, Dates = App.dates, store = App.store, ui = App.ui, h = ui.h, t = App.t;

  var ANSWERS = ['entendido', 'duda', 'hablar'];
  var BLOCKS = ['que', 'hacer', 'cuando'];
  var pendingText = {};   // texto sin enviar de cada familia (solo en memoria)
  var showOriginal = {};  // mensajes con el original a la vista (solo en memoria)
  var openBox = {};       // cuadro de texto abierto en cada mensaje: { at, kind, back, id } (solo en memoria)
  var choosing = {};      // mensajes en los que se está cambiando la respuesta (solo en memoria)
  var dismissed = {};     // mensajes en los que la familia ha cerrado el cuadro sin escribir
  var shownNow = {};      // respuestas vistas en esta pantalla: se siguen marcando como nuevas hasta salir de ella
  var screenKey = null;   // familia y apartado que se están mostrando
  var observer = null, timers = {};

  function isNew(c) { return !!c.reply && (!c.reply.seen || !!shownNow[c.id]); }
  function absence(m) { return m.type === 'falta' || m.type === 'retraso'; }
  function written(value) {
    var x = App.local(value);
    return h('p', { class: 'texto-libre', lang: x.lang }, x.text);
  }
  function privacy(id) {
    return h('div', { id: id, class: 'nota' }, h('p', { class: 'destacado' }, t('caja.privacidad')), h('p', {}, t('caja.salud')));
  }

  // Lleva el foco a un elemento identificado por data-key o por id.
  function focusOn(name) {
    var el = document.querySelector('[data-key="' + name + '"]') || document.getElementById(name);
    if (el) el.focus();
    return el;
  }
  function focusArea(id) {
    var area = document.getElementById(id);
    area.focus({ preventScroll: true });
    area.setSelectionRange(area.value.length, area.value.length);
    area.form.scrollIntoView({ block: 'nearest' });
  }
  function openAt(key, id, at, kind, back) {
    openBox[key] = { at: at, kind: kind, back: back };
    delete choosing[key];
    App.render();
    focusArea('caja-' + id);
  }
  function closeBox(key) {
    var state = openBox[key];
    delete openBox[key];
    // Cancelar una corrección descarta lo escrito; en los demás cuadros se conserva.
    if (state.at === 'editar') delete pendingText[key + '|editar|' + state.id];
    else if (state.at === 'duda' || state.at === 'claro') dismissed[key] = true;
    App.render();
    var id = key.split('|')[1];
    if (state.at === 'duda' && focusOn('claridad-' + id)) return;
    if (!focusOn(state.back)) focusOn(state.at === 'editar' ? 'hilo-' + state.id : 'cambiar-resp-' + key.split('|')[1]);
  }

  // Botón con su dibujo delante. El dibujo es decorativo: el texto ya dice lo mismo.
  function pictoButton(picto, label, attrs) {
    var el = ui.button(label, attrs);
    el.insertBefore(App.picto(picto), el.firstChild);
    return el;
  }
  function sendButton(attrs, label) {
    return h('button', attrs, App.picto('enviar'), h('span', {}, label));
  }

  /* ---------- Corregir un texto enviado ---------- */
  function editing(key, c) {
    var state = openBox[key];
    return !!state && state.at === 'editar' && state.id === c.id;
  }
  function editButton(api, key, c, label) {
    return pictoButton('corregir', t('editar.boton'), { class: 'boton no-imprimir', 'aria-label': t('editar.botonDe', { texto: label }), 'data-key': 'corregir-' + c.id, onclick: function () {
      var now = api.inquiries().filter(function (x) { return x.id === c.id; })[0];
      if (!now || now.reply) {
        App.render();
        focusOn('hilo-' + c.id);
        return ui.announce(t('editar.yaRespondida'));
      }
      openBox[key] = { at: 'editar', id: c.id, kind: c.kind, back: 'corregir-' + c.id };
      App.render();
      focusArea('editar-' + c.id);
    } });
  }
  function editBox(api, key, c) {
    var draft = key + '|editar|' + c.id, id = 'editar-' + c.id;
    var late = !!c.reply;  // la respuesta ha llegado con el cuadro abierto
    var error = h('p', { id: id + '-error', class: 'error', role: 'alert' });
    var area = h('textarea', { id: id, rows: '3', maxlength: '500', 'data-key': id, 'aria-describedby': id + '-aviso',
      value: pendingText[draft] !== undefined ? pendingText[draft] : App.local(c.text).text,
      oninput: function () { pendingText[draft] = area.value; error.textContent = ''; area.removeAttribute('aria-invalid'); area.setAttribute('aria-describedby', id + '-aviso'); } });
    function done() { delete pendingText[draft]; delete openBox[key]; App.render(); }
    return h('form', { class: 'caja no-imprimir', novalidate: true,
      onkeydown: function (e) { if (e.key === 'Escape') { e.preventDefault(); closeBox(key); } },
      onsubmit: function (e) {
        e.preventDefault();
        if (!area.value.trim()) {
          error.textContent = t('editar.error');
          area.setAttribute('aria-invalid', 'true');
          area.setAttribute('aria-describedby', id + '-error ' + id + '-aviso');
          area.focus();
          return;
        }
        if (late) {
          var sent = c.messageId ? api.write(c.messageId, c.kind, area.value) : api.ask(area.value.trim());
          if (!sent) return;
          done();
          if (!c.messageId) return showSent(sent);
          focusOn('hilo-' + sent);
          return ui.announce(t('caja.enviada'));
        }
        var result = api.edit(c.id, area.value);
        if (result === 'respondido') {
          pendingText[draft] = area.value;
          App.render();
          focusArea(id);
          return ui.announce(t('editar.tarde'), true);  // ya se ve en el cuadro: que no lo tape
        }
        if (!result) return;
        done();
        focusOn('corregir-' + c.id);
        if (result === 'guardado') ui.announce(t('editar.guardado'));
      } },
      late ? h('p', { class: 'aviso-tarde' }, t('editar.tarde')) : null,
      h('label', { for: id }, t(late ? 'caja.otro' : 'editar.etiqueta')),
      privacy(id + '-aviso'),
      c.kind === 'motivo' ? h('p', { class: 'nota' }, t('caja.oficial')) : null,
      area, error,
      h('div', { class: 'acciones' },
        late ? sendButton({ type: 'submit', class: 'boton principal', 'data-key': 'guardar-' + c.id }, t('editar.nuevo'))
          : h('button', { type: 'submit', class: 'boton principal', 'data-key': 'guardar-' + c.id }, t('editar.guardar')),
        ui.button(t('cancelar'), { 'data-key': 'cancelar-' + c.id, onclick: function () { closeBox(key); } })));
  }
  function editedTag(c) { return c.edited ? h('p', {}, ui.tag(t('editar.corregido'), 'info corregido')) : null; }

  // Cuadro de texto dentro de la tarjeta. Solo hay uno abierto por mensaje; lo escrito se conserva.
  function textBox(m, opts, key, again) {
    var state = openBox[key], draft = key + '|' + state.kind;
    var id = 'caja-' + m.id;
    var error = h('p', { id: id + '-error', class: 'error', role: 'alert' });
    var area = h('textarea', { id: id, rows: '3', maxlength: '500', 'data-key': id, 'aria-describedby': id + '-aviso',
      value: pendingText[draft] || '',
      oninput: function () { pendingText[draft] = area.value; error.textContent = ''; area.removeAttribute('aria-invalid'); area.setAttribute('aria-describedby', id + '-aviso'); } });
    return h('form', { class: 'caja no-imprimir', novalidate: true,
      onkeydown: function (e) { if (e.key === 'Escape') { e.preventDefault(); closeBox(key); } },
      onsubmit: function (e) {
        e.preventDefault();
        if (!area.value.trim()) {
          error.textContent = t('caja.error');
          area.setAttribute('aria-invalid', 'true');
          area.setAttribute('aria-describedby', id + '-error ' + id + '-aviso');
          area.focus();
          return;
        }
        var sent = opts.api.write(m.id, state.kind, area.value);
        if (!sent) return;
        delete pendingText[draft];
        delete openBox[key];
        App.render();
        // Si falta la pregunta de claridad, es el paso siguiente.
        var next = focusOn('claridad-' + m.id);
        if (!next) focusOn('hilo-' + sent);
        ui.announce(t('caja.enviada') + (next ? ' ' + t('msg.despues') : ''));
      } },
      h('label', { for: id }, t(again ? 'caja.otro' : state.at === 'claro' ? 'caja.mas' : 'caja.' + state.kind)),
      privacy(id + '-aviso'),
      state.kind === 'motivo' ? h('p', { class: 'nota' }, t('caja.oficial')) : null,
      area, error,
      h('div', { class: 'acciones' },
        sendButton({ type: 'submit', class: 'boton principal', 'data-key': 'enviar-' + m.id }, t('caja.enviar')),
        ui.button(t('cancelar'), { 'data-key': 'cancelar-' + m.id, onclick: function () { closeBox(key); } })));
  }
  // Lo que la familia ha escrito sobre este mensaje, con la respuesta de la tutoría debajo de cada texto.
  function thread(m, items, api, key) {
    return h('section', { class: 'hilo no-imprimir', 'aria-labelledby': 'hilo-titulo-' + m.id },
      h('h3', { id: 'hilo-titulo-' + m.id }, t('hilo.titulo')),
      h('ul', {}, items.map(function (c) {
        var fresh = isNew(c);
        var label = t('hilo.' + c.kind, { fecha: Dates.long(c.at.slice(0, 10)) });
        var open = editing(key, c);
        return h('li', { id: 'hilo-' + c.id, tabindex: '-1' },
          h('p', { class: 'secundario' }, label),
          open ? editBox(api, key, c) : [written(c.text), editedTag(c)],
          c.reply
            ? replyBlock(c, 'h4', fresh)
            : [ui.tag(t('preg.pendiente'), 'pendiente'), open ? null : h('div', {}, editButton(api, key, c, label))]);
      })));
  }

  // La respuesta de la tutoría. Las nuevas se marcan para saber cuándo han llegado a verse en pantalla.
  function replyBlock(c, heading, fresh) {
    return h('div', { class: 'respuesta-tutor', id: 'resp-' + c.id, tabindex: '-1', 'data-nueva': c.reply.seen ? null : c.id },
      h(heading, {}, t('preg.respuesta')), fresh ? ui.tag(t('hilo.nueva'), 'info nueva') : null, written(c.reply.text));
  }

  /* ---------- Respuestas nuevas: aviso, marca del menú y cuándo dejan de serlo ---------- */
  function unseen(api) {
    return api.inquiries().filter(function (c) { return c.reply && !c.reply.seen; })
      .sort(function (a, b) { return a.reply.at < b.reply.at ? 1 : a.reply.at > b.reply.at ? -1 : 0; });
  }
  function tabOf(c) { return c.messageId ? 'mensajes' : 'preguntar'; }
  function notice(fid) {
    var list = unseen(store.family(fid));
    if (!list.length) return null;
    var one = list.length === 1;
    return h('section', { class: 'aviso-respuesta no-imprimir', 'aria-labelledby': 'aviso-respuesta-titulo' },
      h('p', { id: 'aviso-respuesta-titulo' }, ui.icon('mensajes'), h('span', {}, one ? t('nueva.una') : t('nueva.varias', { n: list.length }))),
      ui.button(t(one ? 'nueva.ver' : 'nueva.verUltima'), { class: 'boton principal', 'data-key': 'ver-respuesta', onclick: function () { goToReply(fid, list[0]); } }));
  }
  function goToReply(fid, c) {
    var hash = '#/familia/' + fid + '/' + tabOf(c);
    if (location.hash !== hash) App.go(hash);
    markSeen(fid, c.id);
    App.render();
    var el = document.getElementById('resp-' + c.id);
    if (!el) return;
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'center' });
  }
  function markSeen(fid, id) {
    shownNow[id] = fid;
    store.family(fid).seen([id]);
  }
  function badge(fid, tab) {
    var n = unseen(store.family(fid)).filter(function (c) { return tabOf(c) === tab; }).length;
    return n ? h('span', { class: 'marca-nueva' }, n === 1 ? t('nueva.marca') : t('nueva.marcas', { n: n })) : null;
  }
  // Actualiza el aviso y el menú sin repintar la pantalla. Si el aviso está a la vista no se quita de golpe:
  // desaparece al cambiar de pantalla. Si está fuera de la vista, se quita sin mover lo que se está leyendo.
  function refreshNotice(fid) {
    var old = document.querySelector('.aviso-respuesta');
    if (!old) return;
    var box = old.getBoundingClientRect();
    if (box.bottom > 0 && box.top < window.innerHeight) return;
    var mark = document.querySelector('.familia main > h1');
    var before = mark.getBoundingClientRect().top;
    var next = notice(fid);
    if (next) old.replaceWith(next); else old.remove();
    window.scrollBy(0, mark.getBoundingClientRect().top - before);
    TABS.forEach(function (x) {
      var link = document.querySelector('[data-key="nav-' + x.id + '"]'), mine = link.querySelector('.marca-nueva'), now = badge(fid, x.id);
      if (mine) mine.remove();
      if (now) link.appendChild(now);
    });
  }
  function stopWatching() {
    if (observer) observer.disconnect();
    observer = null;
    Object.keys(timers).forEach(function (id) { clearTimeout(timers[id]); });
    timers = {};
  }
  // Una respuesta deja de ser «nueva» cuando se ha visto de verdad: en pantalla y durante un momento.
  function watch() {
    stopWatching();
    if (!screenKey || !window.IntersectionObserver) return;
    var fid = screenKey.split('/')[0];
    var nav = document.querySelector('.nav-inferior');
    var covered = nav && getComputedStyle(nav).position === 'fixed' ? nav.offsetHeight : 0;
    observer = new window.IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var id = e.target.getAttribute('data-nueva');
        var visible = e.isIntersecting && (e.intersectionRatio >= 0.6 || e.intersectionRect.height >= window.innerHeight / 2);
        if (!visible) { clearTimeout(timers[id]); delete timers[id]; return; }
        if (timers[id]) return;
        timers[id] = setTimeout(function () {
          delete timers[id];
          if (document.visibilityState !== 'visible' || !e.target.isConnected) return;
          if (observer) observer.unobserve(e.target);
          markSeen(fid, id);
          refreshNotice(fid);
        }, 600);
      });
    }, { rootMargin: '0px 0px -' + covered + 'px 0px', threshold: [0, 0.2, 0.4, 0.6, 0.8, 1] });
    Array.prototype.forEach.call(document.querySelectorAll('[data-nueva]'), function (el) {
      if (!shownNow[el.getAttribute('data-nueva')]) observer.observe(el);
    });
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') watch(); else stopWatching(); });

  // Qué versión del contenido se muestra: la elegida si existe; si no, la escrita.
  function pick(content, wanted) {
    var lang = content[wanted] ? wanted : content.lang;
    return { lang: lang, text: content[lang], missing: lang !== wanted };
  }

  // Tarjeta de un mensaje en la lengua "wanted". Sirve también para la vista previa de la tutoría (preview).
  function messageCard(m, wanted, opts) {
    opts = opts || {};
    var w = function (key, params) { return App.tIn(wanted, key, params); };
    var v = pick(m.content, wanted);
    var titleLang = m.title[v.lang] ? v.lang : m.content.lang;
    var title = m.title[titleLang] || '';
    var id = 'm-' + (opts.preview ? 'previa-' : '') + (m.id || 'nuevo');
    var card = h('article', { class: 'tarjeta mensaje', 'aria-labelledby': id, lang: wanted });
    var template = D.templates[m.type];

    var response = opts.api ? opts.api.response(m.id) || { value: null, clear: null } : null;
    var complete = !!(response && response.value && (response.value === 'entendido' || response.clear));
    var items = opts.api ? opts.api.inquiries().filter(function (c) { return c.messageId === m.id; }).reverse() : [];
    var fresh = items.filter(isNew);
    card.appendChild(h('div', { class: 'mensaje-cabecera' },
      h('div', { class: 'mensaje-asunto' }, template ? App.picto(template.picto) : null,
        h(opts.preview ? 'h3' : 'h2', { id: id, lang: titleLang }, title)),
      opts.preview ? null : h('span', { class: 'etiquetas' },
        fresh.length ? ui.tag(t('hilo.nueva'), 'info nueva') : null,
        ui.tag(t(complete ? 'msg.respondido' : response.value ? 'msg.incompleto' : 'msg.sinResponder'), complete ? 'correcto' : 'pendiente'))));
    // «Ver con dibujos»: lo primero del mensaje. La familia lo decide; en las vistas previas lo pide la tutoría.
    var pictured = opts.pictos ? App.sequence(m.pictos, m.pictoDates, wanted, opts.preview ? 'h4' : 'h3') : null;
    if (pictured) card.appendChild(pictured);
    if (m.sentAt) card.appendChild(h('p', { class: 'secundario' }, w('msg.enviadoEl', { fecha: Dates.long(m.sentAt.slice(0, 10), wanted) })));
    if (v.missing) card.appendChild(h('p', { class: 'nota' }, w('msg.soloEn', { lengua: w('lengua.' + v.lang) })));
    if (m.ai) card.appendChild(h('p', { class: 'nota ia' }, ui.icon('ia'), h('span', {}, w('msg.ia'))));

    // Traducción asistida: se avisa y se puede ver el original al lado.
    var tr = m.translation, assisted = !!(tr && tr.assisted && v.lang === tr.to && m.content[tr.from]);
    var originals = [], originalKey = (opts.preview ? 'previa-' : '') + m.id;
    if (assisted) {
      var label = function () { return showOriginal[originalKey] ? w('msg.ocultarOriginal') : w('msg.verOriginal', { lengua: w('lengua.' + tr.from) }); };
      var toggle = ui.button(label(), { class: 'boton no-imprimir', 'aria-expanded': showOriginal[originalKey] ? 'true' : 'false', 'data-key': 'original-' + originalKey, onclick: function () {
        var on = showOriginal[originalKey] = !showOriginal[originalKey];
        toggle.setAttribute('aria-expanded', on ? 'true' : 'false');
        toggle.lastChild.textContent = label();
        originals.forEach(function (el) { el.hidden = !on; });
      } });
      card.appendChild(h('div', { class: 'nota ia traducida' }, ui.icon('ia'),
        h('div', {}, h('p', {}, w('msg.traducido') + (tr.reviewed ? ' ' + w('msg.traducidoRevisado') : '')), toggle)));
    }
    function original(part) {
      if (!assisted) return null;
      var el = h('div', { class: 'original' },
        h('p', { class: 'secundario' }, w('msg.original', { lengua: w('lengua.' + tr.from) })),
        h('p', { lang: tr.from }, m.content[tr.from][part]));
      el.hidden = !showOriginal[originalKey];
      originals.push(el);
      return el;
    }

    var sub = opts.preview ? 'h4' : 'h3';
    BLOCKS.forEach(function (b) {
      card.appendChild(h('section', { class: 'bloque' }, App.picto(b),
        h('div', {}, h(sub, {}, w('msg.' + b)), h('p', { lang: v.lang }, v.text[b]), original(b))));
    });
    card.appendChild(h('section', { class: 'bloque en-casa' }, App.picto('casa'),
      h('div', {}, h(sub, {}, w('msg.casa')), h('p', { lang: v.lang }, v.text.casa), original('casa'))));
    if (opts.preview) return card;

    // Escuchar (solo si la persona pulsa) e imprimir.
    var problem = h('p', { class: 'nota aviso-audio', role: 'status' });
    var listen = ui.button(t('msg.escuchar'), { 'data-key': 'escuchar-' + m.id });
    function setListening(on) {
      listen.replaceChildren(on ? ui.icon('parar') : App.picto('escuchar'), h('span', {}, t(on ? 'msg.detener' : 'msg.escuchar')));
      listen.setAttribute('data-sonando', on ? 'si' : 'no');
    }
    setListening(false);
    listen.addEventListener('click', function () {
      if (listen.getAttribute('data-sonando') === 'si') return ui.stopSpeech();
      problem.textContent = '';
      var words = BLOCKS.concat('casa').map(function (b) { return App.tIn(v.lang, 'msg.' + b) + '. ' + v.text[b]; });
      ui.stopSpeech();
      setListening(true);
      ui.speak(title + '. ' + words.join(' '), v.lang, function (issue) {
        setListening(false);
        if (issue) problem.textContent = issue;
      });
    });
    var print = ui.button(t('msg.imprimir'), {
      'data-key': 'imprimir-' + m.id,
      onclick: function () {
        clearPrint();
        card.classList.add('para-imprimir');
        document.body.classList.add('imprime-uno');
        window.print();
      }
    });
    print.insertBefore(App.picto('imprimir'), print.firstChild);
    card.appendChild(h('div', { class: 'acciones no-imprimir' }, listen, print));
    card.appendChild(problem);

    // Respuesta de un toque y, si hace falta, pregunta de claridad.
    var key = opts.fid + '|' + m.id, state = openBox[key];
    var value = response.value, open = !value || !!choosing[key];
    var needsClarity = !!value && value !== 'entendido';
    function box(at) { return state && state.at === at ? textBox(m, opts, key, at === 'hilo') : null; }
    function hasText() { return opts.api.inquiries().some(function (c) { return c.messageId === m.id; }); }
    function after(name) {
      delete choosing[key];
      App.render();
      focusOn(name);
    }
    function answer(a) {
      opts.api.respond(m.id, a);
      var now = opts.api.response(m.id);
      var said = t('msg.guardada') + ' ' + t('answer.' + a + 'Hecho');
      if (a === 'duda' && !hasText()) {
        ui.announce(said, true);
        delete dismissed[key];
        return openAt(key, m.id, 'duda', 'duda', 'cambiar-resp-' + m.id);
      }
      // Con «Entendido» se cierra el cuadro que estuviera abierto para preguntar.
      if (state && (state.at === 'claro' || state.at === 'duda')) delete openBox[key];
      var next = a !== 'entendido' && !now.clear;
      after(next ? 'claridad-' + m.id : 'cambiar-resp-' + m.id);
      ui.announce(said + (next ? ' ' + t('msg.despues') : ''));
    }
    function clarify(v) {
      opts.api.clarify(m.id, v);
      var said = t('msg.guardada') + ' ' + t('claro.' + v + 'Hecho');
      // Si aún no ha escrito nada ni ha cerrado el cuadro, se le ofrece escribir.
      if (!state && !hasText() && !dismissed[key]) {
        ui.announce(said, true);
        return openAt(key, m.id, 'claro', 'duda', 'cambiar-resp-' + m.id);
      }
      after('cambiar-resp-' + m.id);
      ui.announce(said);
    }
    function choice(dataKey, on, picto, label, onclick) {
      return h('button', { type: 'button', class: 'boton respuesta' + (on ? ' elegida' : ''), 'aria-pressed': on ? 'true' : 'false', 'data-key': dataKey, onclick: onclick },
        picto ? App.picto(picto) : null, h('span', {}, label), on ? h('span', { class: 'marca-elegida' }, t('msg.elegida')) : null);
    }
    function stopChoosing() { after('cambiar-resp-' + m.id); }
    var area = h('div', { class: 'contestar no-imprimir', onkeydown: function (e) {
      if (e.key === 'Escape' && choosing[key] && !e.defaultPrevented) { e.preventDefault(); stopChoosing(); }
    } });

    var motivoSent = items.some(function (c) { return c.kind === 'motivo'; });
    var reasonOpen = !!state && state.at === 'motivo';
    var reason = absence(m) && (reasonOpen || open || (complete && !motivoSent && !state)) ? h('div', { class: 'motivo' },
      pictoButton('escribir', t('msg.contarMotivo'), { class: 'boton respuesta', 'aria-expanded': reasonOpen ? 'true' : 'false', 'data-key': 'motivo-' + m.id, onclick: function () {
        if (reasonOpen) return closeBox(key);
        openAt(key, m.id, 'motivo', 'motivo', 'motivo-' + m.id);
      } }),
      box('motivo')) : null;

    if (open) {
      var group = h('div', { class: 'respuestas', role: 'group', 'aria-label': t('msg.tuRespuesta', { titulo: title }) });
      ANSWERS.forEach(function (a) {
        group.appendChild(choice('resp-' + m.id + '-' + a, value === a, a, t('answer.' + a), function () { answer(a); }));
      });
      if (reason) area.appendChild(reason);
      area.appendChild(group);
    } else {
      var clearNow = needsClarity && response.clear;
      area.appendChild(h('div', { class: 'confirmacion' }, App.picto(value === 'motivo' ? 'hacer' : value),
        h('div', {}, h('p', {}, t('answer.' + value + 'Hecho')), clearNow ? h('p', {}, t('claro.' + response.clear + 'Hecho')) : null)));
      area.appendChild(pictoButton('cambiar', t('msg.cambiar'), { class: 'boton cambiar', 'data-key': 'cambiar-resp-' + m.id, onclick: function () {
        choosing[key] = true;
        if (state && state.at !== 'hilo' && state.at !== 'editar') delete openBox[key];
        App.render();
        focusOn('resp-' + m.id + '-' + (ANSWERS.indexOf(value) >= 0 ? value : ANSWERS[0]));
      } }));
      var doubtBox = box('duda');
      if (doubtBox) area.appendChild(doubtBox);
    }

    // La pregunta de claridad: después de escribir (o de cerrar el cuadro), y al cambiar la respuesta.
    var writing = !!state && (state.at === 'duda' || state.at === 'motivo');
    if (needsClarity && (choosing[key] || !response.clear)) {
      if (writing && !response.clear) {
        area.appendChild(h('p', { class: 'nota despues' }, t('msg.despues')));
      } else {
        var questionId = 'claro-' + m.id;
        area.appendChild(h('div', { class: 'claridad', role: 'group', 'aria-labelledby': questionId, tabindex: '-1', 'data-key': 'claridad-' + m.id },
          h('p', { id: questionId, class: 'pregunta-claridad' }, t('msg.claro')),
          h('div', { class: 'si-no' }, ['si', 'no'].map(function (v) {
            return choice('claro-' + m.id + '-' + v, response.clear === v, v === 'si' ? 'claroSi' : 'claroNo', t('claro.' + v), function () { clarify(v); });
          }))));
      }
    }
    if (choosing[key]) area.appendChild(ui.button(t('cancelar'), { 'data-key': 'no-cambiar-' + m.id, onclick: stopChoosing }));
    if (!open && !choosing[key] && needsClarity && response.clear) {
      var clarityBox = box('claro');
      if (clarityBox) area.appendChild(clarityBox);
      else if (!items.length && !state) area.appendChild(pictoButton('escribirMas', t('msg.escribirPregunta'), { 'data-key': 'preguntar-' + m.id, onclick: function () {
        openAt(key, m.id, 'claro', 'duda', 'preguntar-' + m.id);
      } }));
    }
    if (!open && reason) area.appendChild(reason);
    card.appendChild(area);

    if (items.length) {
      card.appendChild(thread(m, items, opts.api, key));
      if (motivoSent) card.appendChild(h('p', { class: 'nota no-imprimir' }, t('caja.oficial')));
      var last = items[items.length - 1].kind;
      var replied = items.some(function (c) { return c.reply; });
      // Con la pregunta de claridad pendiente, ese es el único paso siguiente (salvo que ya haya respuesta).
      if (replied || !needsClarity || response.clear) card.appendChild(h('div', { class: 'no-imprimir' },
        pictoButton('escribirMas', t('hilo.otro'), { 'aria-expanded': state && state.at === 'hilo' ? 'true' : 'false', 'data-key': 'otra-' + m.id, onclick: function () {
          if (state && state.at === 'hilo') return closeBox(key);
          openAt(key, m.id, 'hilo', last, 'otra-' + m.id);
        } }),
        box('hilo')));
    }
    var missing = !value ? (absence(m) ? 'msg.faltaRespuestaMotivo' : 'msg.faltaRespuesta') : !complete ? 'msg.faltaClaro' : 'msg.completo';
    card.appendChild(h('p', { class: 'falta-completar no-imprimir' + (complete ? ' hecho' : '') }, t(missing)));
    return card;
  }

  // Logro del grupo y, si lo hay, logro personal. Juntos en un solo bloque compacto para no
  // empujar los mensajes. Sin logro personal no aparece nada de él.
  function achievement(api) {
    var a = api.achievement(), has = !!(a.es || a.eu), own = api.personalAchievement();
    function part(value) {
      var x = App.local(value);
      return [h('p', { class: 'texto-libre', lang: x.lang }, x.text), x.missing ? h('p', { class: 'nota' }, t('logro.soloEn', { lengua: t('lengua.' + x.lang) })) : null];
    }
    var group = [h('h2', { id: 'logro-titulo', class: 'logro-nombre' }, App.picto('logroGrupo'), h('span', {}, t('logro.titulo'))), has ? part(a) : h('p', { class: 'vacio' }, t('logro.vacio'))];
    if (!own) return h('section', { class: 'tarjeta logro', 'aria-labelledby': 'logro-titulo' }, group);
    return h('section', { class: 'tarjeta logro doble' },
      h('div', { class: 'logro-personal no-imprimir' },
        h('h2', { class: 'logro-nombre' }, App.picto('logroPersonal'), h('span', {}, t('logros.personal') + ' · ' + App.studentCode(own.studentId))), part(own.text)),
      has ? h('div', { class: 'logro-grupo' }, group) : null);
  }

  function messages(api, fid) {
    var list = api.messages();
    return [achievement(api)].concat(list.length
      ? list.map(function (m) { return messageCard(m, App.lang, { api: api, fid: fid, pictos: store.drawings(fid) }); })
      : [h('p', { class: 'vacio' }, t('mensajes.vacio'))]);
  }

  var KIND_PICTO = { reunion: 'reunion', cita: 'hablar', otra: 'cuando' };
  // Hoja del calendario y, si hay hora, reloj. Son decorativos: la fecha está escrita al lado.
  function dateDrawings(d) {
    var day = Dates.parse(d.date);
    return h('div', { class: 'fecha-dibujos', 'aria-hidden': 'true' },
      h('span', {}, App.leaf(d.date), h('span', { class: 'dato' }, t('dia.' + day.getDay()) + ' ' + t('mesn.' + day.getMonth()))),
      d.time ? h('span', {}, App.clock(d.time), h('span', { class: 'dato' }, d.time)) : null);
  }
  function dates(api, fid) {
    var today = Dates.today();
    var list = api.dates().filter(function (d) { return d.date >= today; });
    if (!list.length) return [h('p', { class: 'vacio' }, t('fechas.vacio'))];
    return list.map(function (d) {
      var title = App.local(d.title);
      var day = Dates.long(d.date);
      return h('article', { class: 'tarjeta fecha' }, App.picto(KIND_PICTO[d.kind] || 'cuando'),
        h('div', {},
          h('h2', { lang: title.lang }, title.text),
          store.drawings(fid) ? dateDrawings(d) : null,
          h('p', { class: 'cuando' }, d.time ? t('fechas.aLas', { fecha: day, hora: d.time }) : day),
          title.missing ? h('p', { class: 'nota' }, t('fechas.soloEn', { lengua: t('lengua.' + title.lang) })) : null,
          ui.tag(t(d.familyId ? 'fechas.soloTi' : 'fechas.grupo'), 'info')));
    });
  }

  // Tras enviar, la pregunta queda a la vista con su confirmación al lado. Sin aviso flotante.
  function showSent(id) {
    var el = document.getElementById('hilo-' + id);
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'start' });
    ui.announce(t('preg.correcto') + '. ' + t('preg.correctoNota'), true);
  }
  function sentNote() {
    return h('div', { class: 'confirmacion enviado' }, ui.icon('entendido'),
      h('div', {}, h('p', { class: 'destacado' }, t('preg.correcto')), h('p', { class: 'nota-envio' }, t('preg.correctoNota'))));
  }

  function ask(api, fid) {
    var error = h('p', { class: 'error', role: 'alert' });
    var area = h('textarea', {
      id: 'consulta', rows: '4', maxlength: '500', 'data-key': 'consulta', 'aria-describedby': 'consulta-aviso',
      value: pendingText[fid] || '',
      oninput: function () { pendingText[fid] = area.value; error.textContent = ''; area.removeAttribute('aria-invalid'); }
    });
    var form = h('form', {
      class: 'tarjeta', novalidate: true,
      onsubmit: function (e) {
        e.preventDefault();
        var text = area.value.trim();
        if (!text) {
          error.textContent = t('preg.error');
          area.setAttribute('aria-invalid', 'true'); area.focus();
          return;
        }
        var id = api.ask(text);
        delete pendingText[fid];
        App.render();
        showSent(id);
      }
    },
      h('label', { for: 'consulta' }, t('preg.etiqueta')),
      h('p', { class: 'secundario' }, t('preg.solo')),
      privacy('consulta-aviso'),
      area, error,
      sendButton({ type: 'submit', class: 'boton principal grande', 'data-key': 'enviar-consulta' }, t('preg.enviar')));
    var list = api.inquiries().filter(function (c) { return !c.messageId; });
    return [form, h('h2', { class: 'subtitulo' }, t('preg.anteriores')),
      list.length ? list.map(function (c) {
        var key = fid + '|consulta|' + c.id, open = editing(key, c);
        var label = t('preg.preguntaste', { fecha: Dates.long(c.at.slice(0, 10)) });
        return h('article', { class: 'tarjeta consulta', id: 'hilo-' + c.id, tabindex: '-1' },
          h('p', { class: 'secundario' }, label),
          c.reply ? null : sentNote(),
          open ? editBox(api, key, c) : [written(c.text), editedTag(c)],
          c.reply
            ? [replyBlock(c, 'h3', isNew(c)),
              h('div', {}, pictoButton('escribirMas', t('hilo.otro'), { 'data-key': 'otra-' + c.id, onclick: function () { focusOn('consulta'); } }))]
            : [ui.tag(t('preg.pendiente'), 'pendiente'), open ? null : h('div', {}, editButton(api, key, c, label))]);
      }) : h('p', { class: 'vacio' }, t('preg.vacio'))];
  }

  var TABS = [
    { id: 'mensajes', icon: 'mensajes' },
    { id: 'fechas', icon: 'calendario' },
    { id: 'preguntar', icon: 'preguntar' }
  ];

  // Al cambiar de pantalla, lo ya visto deja de marcarse como nuevo.
  function leaving(next) {
    if (next === screenKey) return;
    screenKey = next;
    shownNow = {};
    stopWatching();
  }

  function view(fid, section) {
    var info = store.familyInfo(fid), api = store.family(fid);
    var tab = TABS.filter(function (x) { return x.id === section; })[0] || TABS[0];
    var body = tab.id === 'fechas' ? dates(api, fid) : tab.id === 'preguntar' ? ask(api, fid) : messages(api, fid);
    return h('div', { class: 'familia' },
      h('header', { class: 'familia-cabecera' },
        h('div', {}, h('p', { class: 'saludo' }, t('familia.hola', { familia: App.familyCode(fid) })),
          h('p', { class: 'secundario' }, t('familia.de', { alumno: App.studentCode(info.studentId) }))),
        h('div', { class: 'barra-ajustes' }, App.settings(true, App.drawingsButton(store.drawings(fid), function () {
          var on = !store.drawings(fid);
          store.setDrawings(fid, on);
          App.render();
          ui.announce(t(on ? 'dib.on' : 'dib.off'));
        })))),
      h('main', { id: 'contenido', tabindex: '-1' },
        notice(fid), h('h1', {}, t('tab.' + tab.id)), body),
      h('nav', { class: 'nav-inferior', 'aria-label': t('apartados') },
        TABS.map(function (x) {
          return h('a', { href: '#/familia/' + fid + '/' + x.id, 'aria-current': x === tab ? 'page' : null, 'data-key': 'nav-' + x.id },
            ui.icon(x.icon), h('span', {}, t('tab.' + x.id)), badge(fid, x.id));
        })));
  }

  function clearPrint() {
    document.body.classList.remove('imprime-uno');
    var el = document.querySelector('.para-imprimir');
    if (el) el.classList.remove('para-imprimir');
  }
  window.addEventListener('afterprint', clearPrint);

  App.family = { view: view, messageCard: messageCard, leaving: leaving, watch: watch, reset: function () { pendingText = {}; showOriginal = {}; openBox = {}; choosing = {}; dismissed = {}; shownNow = {}; } };
})();
