/* estudios.js — galería de estudios y bocetos (una imagen y datos opcionales). */
(function () {
  var filtros = { serie: [], ano: [], disponible: [], tamano: [] };
  var obrasEstudios = [];

  /* La tarjeta es la misma de la galería: abre el modal de la obra */
  function tarjeta(o) {
    if (typeof crearTarjetaObra === 'function') return crearTarjetaObra(o);
    var img = imagenTarjeta ? imagenTarjeta(o) : (o.imagenMedium || o.imagen || '');
    return '<a class="tarjeta-obra tarjeta-proceso" href="pintura.html?id=' + encodeURIComponent(o.id) + '">' +
      (img ? '<img class="tarjeta-imagen" src="' + escaparHTML(img) + '" alt="' + escaparHTML(o.titulo) + '" loading="lazy">'
           : '<div class="tarjeta-imagen sin-imagen">Sin imagen</div>') +
      '<div class="tarjeta-info"><h3>' + escaparHTML(o.titulo) + '</h3>' +
      '<div class="tarjeta-meta"><span class="serie-nombre">' + (o.tipo === 'boceto' ? 'Boceto' : 'Estudio') + '</span></div></div></a>';
  }

  function pintar() {
    var cont = document.getElementById('galeria-estudios');
    if (!cont) return;
    var lista = (typeof aplicarFiltrosObras === 'function')
      ? aplicarFiltrosObras(obrasEstudios, filtros)
      : obrasEstudios;
    if (!lista.length) {
      cont.innerHTML = '<p class="mensaje-vacio">' +
        (obrasEstudios.length ? 'No hay estudios con esos filtros.' : 'Todavía no hay estudios ni bocetos.') +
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
    var cont = document.getElementById('galeria-estudios');
    if (!cont) return;
    try {
      var todas = await obtenerObras();
      cacheObras = todas;
      if (typeof inicializarModal === 'function') inicializarModal();
      obrasEstudios = todas.filter(esEstudioOBoceto);
      if (typeof crearBarraFiltros === 'function') {
        var caja = document.getElementById('filtros-estudios');
        if (caja) {
          try { await obtenerSeries(); } catch (e) {}
          crearBarraFiltros(caja, {
            obras: obrasEstudios,
            series: (typeof cacheSeries !== 'undefined' ? cacheSeries : []),
            alCambiar: function (v) { filtros = v; pintar(); }
          });
        }
      }
      pintar();
    } catch (e) {
      cont.innerHTML = '<p class="mensaje-vacio">No se pudieron cargar.</p>';
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }
})();
