/* ========================================
   serie.js — Página dedicada a una serie
   Hero con nombre de serie + grid de obras
   (reúsa crearTarjetaObra de gallery.js)
   ======================================== */
function capitalizar(txt) {
  return txt ? txt.charAt(0).toUpperCase() + txt.slice(1) : txt;
}

// Fecha de corte: obras subidas ANTES no marcan "nuevo"
var FECHA_DESPLEGUE_SERIE = '2026-10-04';
var cacheNuevasIds = [];
var obrasTodasSerie = [];   /* todas las obras, para ordenar las pestañas por cantidad */

function qs(key) {
  return new URLSearchParams(window.location.search).get(key);
}

// Cálculo de obras nuevas (réplica mínima de home.js)
function obtenerNuevasSerie(obras) {
  if (!obras || obras.length === 0) return [];
  var ordenadas = obras.slice().sort(function (a, b) {
    return b.fechaRegistro.localeCompare(a.fechaRegistro);
  });
  var masReciente = ordenadas[0];
  return obras.filter(function (x) {
    if (!x.fechaRegistro || !masReciente.fechaRegistro) return false;
    if (x.fechaRegistro < FECHA_DESPLEGUE_SERIE) return false;
    if (x.id === masReciente.id) return true;
    var despues = 0;
    for (var i = 0; i < ordenadas.length; i++) {
      if (ordenadas[i].fechaRegistro > x.fechaRegistro) despues++;
    }
    var ref = new Date(masReciente.fechaRegistro);
    ref.setMonth(ref.getMonth() - 3 - despues);
    return new Date(x.fechaRegistro) >= ref;
  });
}

// 2k random de las obras de esta serie
function obtener2kSerie(obras) {
  var pool = obras.filter(function (x) { return x.imagenMedium || x.imagen2k; });
  if (pool.length === 0) return null;
  var p = pool[Math.floor(Math.random() * pool.length)];
  return p.imagenMedium || p.imagen2k;
}

// Tabs dinámicas — marca activa según serie en ?serie=
function renderizarTabs(serieActiva) {
  var cont = document.getElementById('series-tabs');
  if (!cont) return;
  var inicio = '<a href="index.html" class="tab">' +
    ((typeof t === 'function') ? (t('inicio') || 'Inicio') : 'Inicio') + '</a>';
  var html = inicio;
  if (typeof cacheSeries !== 'undefined' && cacheSeries.length) {
    var toggle = cont.querySelector('.series-toggle');
    var orden = (typeof seriesOrdenadas === 'function')
      ? seriesOrdenadas(cacheSeries, obrasTodasSerie)
      : cacheSeries;
    orden.forEach(function (s) {
      var activo = (s.id === serieActiva);
      html += '<a href="serie.html?serie=' + s.id + '" class="tab' +
        (activo ? ' active' : '') + '">' +
        escaparHTML(capitalizar(s.tema)) + '</a>';
    });
    cont.innerHTML = (toggle ? toggle.outerHTML : '') + html;
    return;
  }
  cont.innerHTML = html;
}

async function initSerie() {
  MODO = 'publico';
  try { await cargarIdioma(); } catch (e) { /* idioma opcional */ }

  await obtenerSeries();
  var obrasTodas = (await obtenerObras()).filter(esObraDeGaleria);
  obrasTodasSerie = obrasTodas;

  // sello "Nuevo" (obras nuevas post-despliegue)
  cacheNuevasIds = obtenerNuevasSerie(obrasTodas).map(function (x) { return x.id; });

  var serieId = qs('serie') || '';
  renderizarTabs(serieId);
  inicializarNav();      /* después de pintar las pestañas: el botón ☰ se recrea */
  // init cierre modal (shared en gallery.js): X, overlay click y back/popstate
  if (typeof inicializarModal === 'function') inicializarModal();

  var deSerie = obrasTodas.filter(function (x) { return x.serieId === serieId; });
  var serie = buscarSerie(serieId);
  var nombreSerie = serie
    ? (t('prefijoSerie') + capitalizar(serie.tema))
    : (t('sinSerie') || 'Sin serie');

  // Header: fondo 2k + nombre centrado
  var fondo = document.getElementById('hero-fondo');
  var img = obtener2kSerie(deSerie);
  if (fondo && img) fondo.style.backgroundImage = 'url("' + img + '")';
  var titulo = document.getElementById('serie-nombre');
  if (titulo) titulo.textContent = nombreSerie;

  // Grid de cards
  var g = document.getElementById('galeria-series');
  if (!g) return;

  obrasSerieActual = deSerie;
  montarFiltrosSerie(deSerie);
  pintarGrillaSerie(deSerie, {serie: [], ano: [], disponible: [], tamano: []});
}

var obrasSerieActual = [];

var filtrosSerieActual = {serie: [], ano: [], disponible: [], tamano: []};

/* La misma barra de filtros con casillas que en el resto del sitio */
function montarFiltrosSerie(obras) {
  var caja = document.getElementById('filtros-serie');
  if (!caja || typeof crearBarraFiltros !== 'function') return;
  if (caja.getAttribute('data-listo')) return;
  crearBarraFiltros(caja, {
    obras: obras,
    series: (typeof cacheSeries !== 'undefined' ? cacheSeries : []),
    campos: ['ano', 'disponibilidad', 'tamano'],   /* la serie ya está elegida */
    alCambiar: function (v) {
      filtrosSerieActual = v;
      pintarGrillaSerie(obrasSerieActual, v);
    }
  });
  caja.setAttribute('data-listo', '1');
}

function pintarGrillaSerie(obras, filtros) {
  var g = document.getElementById('galeria-series');
  if (!g) return;
  g.innerHTML = '';

  var lista = (typeof aplicarFiltrosObras === 'function')
    ? aplicarFiltrosObras(obras, filtros || filtrosSerieActual)
    : obras;

  if (lista.length === 0) {
    g.innerHTML = '<p class="mensaje-vacio">' +
      ((typeof t === 'function') ? (t('sinResultadosFiltro') || 'No se encontraron obras.') : 'No se encontraron obras.') +
      '</p>';
    return;
  }

  lista.forEach(function (o) {
    o._nuevo = (cacheNuevasIds.indexOf(o.id) !== -1);
    g.appendChild(crearTarjetaObra(o));
  });
}

document.addEventListener('DOMContentLoaded', initSerie);

// ===== Navegación de series: menú hamburguesa (mobile-first) =====
// Mobile: hamburguesa + panel desplegable vertical. Desktop (>=700px): pestañas en fila.
function inicializarNav() {
  var nav = document.querySelector('.series-tabs');
  var tgl = document.querySelector('.series-toggle');
  if (!nav || !tgl) return;

  function estado(abierto) {
    nav.classList.toggle('open', abierto);
    tgl.setAttribute('aria-expanded', abierto ? 'true' : 'false');
    tgl.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
    tgl.textContent = abierto ? '×' : '☰';
  }

  tgl.addEventListener('click', function (e) {
    e.stopPropagation();
    estado(!nav.classList.contains('open'));
  });

  document.addEventListener('click', function (e) {
    if (nav.classList.contains('open') && !nav.contains(e.target)) estado(false);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') estado(false);
  });

  window.addEventListener('resize', function () {
    if (window.innerWidth >= 700) estado(false);
  });

  estado(false);
}
