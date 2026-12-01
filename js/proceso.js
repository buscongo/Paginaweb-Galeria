/* proceso.js — galería de obras que están en proceso.
   Solo muestra obras con estado "proceso"; al terminarlas pasan a su serie. */
(function () {
  var cont;

  function tarjeta(o) {
    var img = o.imagenMedium || o.imagen || '';
    return '<a class="tarjeta-obra tarjeta-proceso" href="pintura.html?id=' + encodeURIComponent(o.id) + '">' +
      (img
        ? '<img class="tarjeta-imagen" src="' + escaparHTML(img) + '" alt="' + escaparHTML(o.titulo) + '" loading="lazy">'
        : '<div class="tarjeta-imagen sin-imagen">Sin imagen</div>') +
      '<div class="tarjeta-info"><h3>' + escaparHTML(o.titulo) + '</h3>' +
      '<div class="tarjeta-meta"><span>En proceso</span><span class="serie-nombre">Ver →</span></div></div>' +
      '</a>';
  }

  async function iniciar() {
    cont = document.getElementById('galeria-proceso');
    if (!cont) return;
    try {
      var obras = (await obtenerObras()).filter(esObraEnProceso);
      if (!obras.length) {
        cont.innerHTML = '<p class="mensaje-vacio">Todavía no hay obras en proceso.</p>';
        return;
      }
      cont.innerHTML = obras.map(tarjeta).join('');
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
