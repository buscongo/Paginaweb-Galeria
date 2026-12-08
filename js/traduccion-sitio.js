/* traduccion-sitio.js — traduce la página pública completa: textos fijos, perfil,
   trayectoria, filtros, barra lateral y pie. El español original se guarda la
   primera vez para poder volver sin recargar. */
(function () {
  var ORIGINALES = new Map();   /* nodo → texto en español */

  var FRASES = {
    es: {
      inicio: 'Inicio', proceso: 'Proceso', estudios: 'Estudios',
      sobreMiObra: 'Sobre mi obra.',
      trayectoria: 'Trayectoria, 2021 al presente.',
      contacto: 'Contacto', correo: 'Correo', consultas: 'Consultas y encargos',
      anio: 'Año', disponibilidad: 'Disponibilidad', tamano: 'Tamaño', buscar: 'Buscar',
      nuevaObra: 'Nueva Obra', obrasEnProceso: 'Obras en proceso', estudiosBocetos: 'Estudios y bocetos',
      verGaleria: 'Ver galería completa', verEstudios: 'Ver estudios y bocetos',
      filtrar: 'Filtrar', limpiar: 'Limpiar filtros',
      sinEstudios: 'Todavía no hay estudios ni bocetos.',
      vuelveArriba: 'Volver arriba'
    },
    en: {
      inicio: 'Home', proceso: 'In progress', estudios: 'Studies',
      sobreMiObra: 'About my work.',
      trayectoria: 'Trajectory, 2021 to present.',
      contacto: 'Contact', correo: 'Email', consultas: 'Inquiries and commissions',
      anio: 'Year', disponibilidad: 'Availability', tamano: 'Size', buscar: 'Search',
      nuevaObra: 'New artwork', obrasEnProceso: 'Works in progress', estudiosBocetos: 'Studies and sketches',
      verGaleria: 'View full gallery', verEstudios: 'View studies and sketches',
      filtrar: 'Filter', limpiar: 'Clear filters',
      sinEstudios: 'No studies or sketches yet.',
      vuelveArriba: 'Back to top'
    }
  };

  function idioma() {
    return (typeof IDIOMA !== 'undefined' && IDIOMA === 'en') ? 'en' : 'es';
  }

  function guardar(el) {
    if (!ORIGINALES.has(el)) ORIGINALES.set(el, el.textContent);
  }

  function poner(el, texto) {
    if (!el) return;
    guardar(el);
    el.textContent = texto;
  }

  function restaurar(el) {
    if (el && ORIGINALES.has(el)) el.textContent = ORIGINALES.get(el);
  }

  /* vacía el texto dejando los hijos (por si el nodo tiene spans) */
  function ponerSimple(el, texto) {
    if (!el || el.children.length) return;
    poner(el, texto);
  }

  function aplicarSitio() {
    var lang = idioma();
    var F = FRASES[lang];
    var T = (window.TRADUCCIONES || {}).perfil || {};

    /* --- menú de series --- */
    document.querySelectorAll('.series-tabs .tab').forEach(function (a) {
      var href = a.getAttribute('href') || '';
      if (href.indexOf('index.html') === 0) ponerSimple(a, F.inicio);
      else if (href.indexOf('proceso.html') === 0) ponerSimple(a, F.proceso);
      else if (href.indexOf('estudios.html') === 0) ponerSimple(a, F.estudios);
    });

    /* --- hero y perfil ---
       Si el inicio trae el contenido del admin, no se pisa: el texto editado
       manda en los dos idiomas. */
    var ed = (window.CONTENIDO_SITIO || {}).editado || {};
    var h2 = document.querySelector('.perfil-bloque h2');
    if (!ed.heroTitulo) ponerSimple(h2, F.sobreMiObra);

    var parrafos = document.querySelectorAll('.perfil-bloque p');
    if (!ed.heroParrafos) parrafos.forEach(function (p, i) {
      guardar(p);
      if (lang === 'en' && T.statement && T.statement[i]) {
        p.textContent = T.statement[i];
      } else {
        restaurar(p);
      }
    });

    /* --- trayectoria --- */
    var tituloTray = document.querySelector('.pie-trayectoria .pie-titulo');
    if (!ed.trayectoria) ponerSimple(tituloTray, F.trayectoria);

    var items = document.querySelectorAll('.pie-trayectoria .perfil-lista li');
    if (!ed.trayectoria) items.forEach(function (li, i) {
      var anio = li.querySelector('.perfil-anio');
      var texto = li.querySelector('.perfil-texto');
      if (texto) {
        guardar(texto);
        if (lang === 'en' && T.curriculum && T.curriculum[i]) {
          var linea = T.curriculum[i];
          /* el inglés ya trae el año al principio: se separa para respetar el diseño */
          var m = linea.match(/^(\d{4}(?:\s*[-–]\s*\d{4})?)\s*—\s*([\s\S]*)$/);
          texto.textContent = m ? m[2] : linea;
          if (m && anio) { guardar(anio); anio.textContent = m[1]; }
        } else {
          restaurar(texto);
          if (anio) restaurar(anio);
        }
      }
    });

    /* --- filtros --- */
    var etiquetas = document.querySelectorAll('.filtro-etiqueta');
    var porEtiqueta = { 'año': 'anio', 'disponibilidad': 'disponibilidad', 'tamaño': 'tamano', 'buscar': 'buscar' };
    etiquetas.forEach(function (e) {
      var clave = porEtiqueta[e.textContent.trim().toLowerCase()];
      if (!clave) {
        /* ya puede estar traducida: se busca por el texto inglés */
        if (e.textContent.trim() === 'Year') clave = 'anio';
        else if (e.textContent.trim() === 'Availability') clave = 'disponibilidad';
        else if (e.textContent.trim() === 'Size') clave = 'tamano';
        else if (e.textContent.trim() === 'Search') clave = 'buscar';
      }
      if (clave) ponerSimple(e, F[clave]);
    });

    /* --- barra lateral --- */
    var titulos = document.querySelectorAll('.obra-lateral-titulo');
    titulos.forEach(function (t) {
      var txt = t.textContent.trim();
      if (txt === 'Nueva Obra' || txt === 'New work') ponerSimple(t, F.nuevaObra);
      else if (txt === 'Obras en proceso' || txt === 'Works in progress') ponerSimple(t, F.obrasEnProceso);
      else if (txt === 'Estudios y bocetos' || txt === 'Studies and sketches') ponerSimple(t, F.estudiosBocetos);
    });

    /* --- pie --- */
    var pieTitulo = document.querySelector('.pie-pagina > .pie-titulo');
    ponerSimple(pieTitulo, F.contacto);

    document.querySelectorAll('.pie-etiqueta').forEach(function (e) {
      var txt = e.textContent.trim();
      if (txt === 'Correo' || txt === 'Email') ponerSimple(e, F.correo);
      else if (txt === 'Consultas y encargos' || txt === 'Inquiries and commissions') ponerSimple(e, F.consultas);
    });

    /* --- nombres de serie (los títulos de obra se dejan como los firmó el autor) --- */
    var SERIES = (window.TRADUCCIONES || {}).series || {};
    document.querySelectorAll('.series-tabs .tab').forEach(function (a) {
      var m = (a.getAttribute('href') || '').match(/serie=([a-z_0-9]+)/i);
      if (!m) return;
      var en = SERIES[m[1]];
      if (!en) return;
      guardar(a);
      if (lang === 'en') a.textContent = en.charAt(0).toUpperCase() + en.slice(1);
      else restaurar(a);
    });

    /* español → id, usando el tema real de cada serie */
    var themeAId = {};
    (window.cacheSeries || []).forEach(function (sr) {
      if (sr && sr.id && sr.tema) themeAId[sr.tema.trim().toLowerCase()] = sr.id;
    });

    document.querySelectorAll('.series-title, .serie-nombre').forEach(function (n) {
      guardar(n);
      var txt = n.textContent.trim();
      if (lang === 'es') { restaurar(n); return; }
      var id = themeAId[txt.toLowerCase()];
      if (!id) {
        /* si ya está en inglés, se busca por el nombre inglés */
        Object.keys(SERIES).forEach(function (k) {
          if (SERIES[k].toLowerCase() === txt.toLowerCase()) id = k;
        });
      }
      var en = id ? SERIES[id] : '';
      n.textContent = en ? (en.charAt(0).toUpperCase() + en.slice(1)) : txt;
    });

    /* --- textos de los desplegables y «Limpiar filtros» --- */
    var limpiar = document.getElementById('limpiar-filtros');
    if (limpiar) ponerSimple(limpiar, F.limpiar);

    try {
      if (typeof poblarAnios === 'function') poblarAnios(document.getElementById('filtro-ano'));
      if (typeof poblarDisponibilidad === 'function') poblarDisponibilidad(document.getElementById('filtro-disponibilidad'));
      if (typeof poblarSelectTamano === 'function') poblarSelectTamano(document.getElementById('filtro-tamano'));
    } catch (e) {}

    /* --- barra de búsqueda --- */
    var buscador = document.getElementById('filtro-buscar');
    if (buscador) {
      if (!buscador.dataset.placeholderEs) buscador.dataset.placeholderEs = buscador.placeholder;
      buscador.placeholder = (lang === 'en') ? 'Title…' : buscador.dataset.placeholderEs;
    }

    /* --- títulos de las obras (tarjetas, modal y ficha) --- */
    var OBRAS = (window.TRADUCCIONES || {}).obras || {};
    var ES_A_EN = {};
    var EN_A_ES = {};
    var lista = (window.cacheObras && window.cacheObras.length) ? window.cacheObras : [];
    lista.forEach(function (o) {
      if (o && o.titulo && OBRAS[o.id]) {
        ES_A_EN[o.titulo.trim()] = OBRAS[o.id];
        EN_A_ES[OBRAS[o.id].trim()] = o.titulo;
      }
    });

    document.querySelectorAll('.tarjeta-info h3, .modal-info-grid dd, #pintura-titulo-detalle, #pintura-titulo').forEach(function (n) {
      guardar(n);
      var actual = n.textContent.trim();
      if (lang === 'en') {
        if (ES_A_EN[actual]) n.textContent = ES_A_EN[actual];
      } else {
        if (EN_A_ES[actual]) n.textContent = EN_A_ES[actual];
        else restaurar(n);
      }
    });

    /* --- botones generados por JS --- */
    document.querySelectorAll('.ver-galeria-completa span:first-child').forEach(function (s) {
      ponerSimple(s, F.verGaleria);
    });
  }

  /* al cambiar de idioma se vuelve a pintar lo editado en el admin */
  window.repintarSitio = function () {
    if (window.CONTENIDO_SITIO && window.pintarSitioPublico) {
      window.pintarSitioPublico(window.CONTENIDO_SITIO);
    }
  };

  window.aplicarSitio = aplicarSitio;
})();
