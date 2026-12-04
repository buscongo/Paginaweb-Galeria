/* proceso.js — galería de obras que están en proceso.
   Solo muestra obras con estado "proceso"; al terminarlas pasan a su serie. */
(function () {
  var cont;

  var filtros = { serie: [], ano: [], disponible: [], tamano: [] };
  var obrasProceso = [];

  function tarjeta(o) {
    if (typeof crearTarjetaObra === 'function') return crearTarjetaObra(o);
    var img = (typeof imagenTarjeta === 'function') ? imagenTarjeta(o) : (o.imagenMedium || o.imagen || '');
    return '<a class="tarjeta-obra tarjeta-proceso" href="pintura.html?id=' + encodeURIComponent(o.id) + '">' +
      (img ? '<img class="tarjeta-imagen" src="' + escaparHTML(img) + '" alt="' + escaparHTML(o.titulo) + '" loading="lazy">'
           : '<div class="tarjeta-imagen sin-imagen">Sin imagen</div>') +
      '<div class="tarjeta-info"><h3>' + escaparHTML(o.titulo) + '</h3>' +
      '<div class="tarjeta-meta"><span>En proceso</span></div></div></a>';
  }

  function pintar() {
    if (!cont) return;
    var lista = (typeof aplicarFiltrosObras === 'function')
      ? aplicarFiltrosObras(obrasProceso, filtros)
      : obrasProceso;
    if (!lista.length) {
      cont.innerHTML = '<p class="mensaje-vacio">' +
        (obrasProceso.length ? 'No hay obras con esos filtros.' : 'Todavía no hay obras en proceso.') +
        '</p>';
      return;
    }
    cont.innerHTML = '';
    lista.forEach(function (o) {
      var t = tarjeta(o);
      if (t && t.nodeType === 1) { cont.appendChild(t); return; }
      var nodo = document.createElement('div');
      nodo.innerHTML = String(t);
      cont.appendChild(nodo.firstElementChild || nodo);
    });
  }

  async function iniciar() {
    cont = document.getElementById('galeria-proceso');
    if (!cont) return;
    try {
      var todas = await obtenerObras();
      cacheObras = todas;
      if (typeof inicializarModal === 'function') inicializarModal();
      obrasProceso = todas.filter(esObraEnProceso);
      if (typeof crearBarraFiltros === 'function') {
        var caja = document.getElementById('filtros-proceso');
        if (caja) {
          try { await obtenerSeries(); } catch (e) {}
          crearBarraFiltros(caja, {
            obras: obrasProceso,
            series: (typeof cacheSeries !== 'undefined' ? cacheSeries : []),
            alCambiar: function (v) { filtros = v; pintar(); }
          });
        }
      }
      pintar();
    } catch (e) {
      cont.innerHTML = '<p class="mensaje-vacio">No se pudieron cargar las obras.</p>';
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
