/* estudios.js — galería de estudios y bocetos (una imagen y datos opcionales). */
(function () {
  function ficha(o) {
    var img = o.imagenMedium || o.imagen || '';
    var pie = [];
    if (o.tecnica) pie.push(escaparHTML(o.tecnica));
    if (o.areaEstudio) pie.push(escaparHTML(o.areaEstudio));
    return '<figure class="estudio-ficha">' +
      (img ? '<img src="' + escaparHTML(img) + '" alt="' + escaparHTML(o.titulo) + '" loading="lazy" decoding="async">'
           : '<div class="sin-imagen">Sin imagen</div>') +
      '<figcaption>' +
        '<h2>' + escaparHTML(o.titulo) + '</h2>' +
        (pie.length ? '<p class="estudio-datos">' + pie.join(' · ') + '</p>' : '') +
        (o.descripcion ? '<p class="estudio-descripcion">' + escaparHTML(o.descripcion) + '</p>' : '') +
        '<p class="estudio-tipo">' + (o.tipo === 'boceto' ? 'Boceto' : 'Estudio') + '</p>' +
      '</figcaption>' +
    '</figure>';
  }

  async function iniciar() {
    var cont = document.getElementById('galeria-estudios');
    if (!cont) return;
    try {
      var lista = (await obtenerObras()).filter(esEstudioOBoceto);
      if (!lista.length) {
        cont.innerHTML = '<p class="mensaje-vacio">Todavía no hay estudios ni bocetos.</p>';
        return;
      }
      cont.innerHTML = lista.map(ficha).join('');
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
