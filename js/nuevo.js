/* nuevo.js — galería de las obras nuevas (las mismas del bloque «Nueva Obra»).
   Estudios y bocetos no entran aquí: tienen su propia página. */
(function () {
  var cont;
  var DIAS_MES = 30;

  function fechaMs(f) {
    if (!f) return NaN;
    var s = String(f).trim();
    var d = new Date(s.length <= 10 ? s + 'T12:00:00' : s);
    return isNaN(d.getTime()) ? NaN : d.getTime();
  }

  function tarjeta(o) {
    var img = o.imagenMedium || o.imagen || '';
    return '<a class="tarjeta-obra" href="pintura.html?id=' + encodeURIComponent(o.id) + '">' +
      (img
        ? '<img class="tarjeta-imagen" src="' + escaparHTML(img) + '" alt="' + escaparHTML(o.titulo) + '" loading="lazy">'
        : '<div class="tarjeta-imagen sin-imagen">Sin imagen</div>') +
      '<div class="tarjeta-info"><h3>' + escaparHTML(o.titulo) + '</h3>' +
      '<div class="tarjeta-meta"><span>' + escaparHTML(String(o.anio || '')) + '</span>' +
      '<span class="serie-nombre">Ver →</span></div></div>' +
      '</a>';
  }

  async function iniciar() {
    cont = document.getElementById('galeria-nuevo');
    if (!cont) return;
    try {
      var todas = await obtenerObras();
      var obras = todas.filter(function (o) {
        return typeof esObraDeGaleria === 'function' ? esObraDeGaleria(o) : true;
      });

      var limite = Date.now() - DIAS_MES * 24 * 60 * 60 * 1000;
      var recientes = obras.filter(function (o) {
        var t = fechaMs(o.fechaRegistro);
        return !isNaN(t) && t >= limite;
      });

      /* Si no hay nada de los últimos 30 días, se muestran las más recientes */
      if (!recientes.length) {
        recientes = obras.slice().sort(function (a, b) {
          return String(b.fechaRegistro || '').localeCompare(String(a.fechaRegistro || ''));
        }).slice(0, 12);
      } else {
        recientes.sort(function (a, b) {
          return String(b.fechaRegistro || '').localeCompare(String(a.fechaRegistro || ''));
        });
      }

      if (!recientes.length) {
        cont.innerHTML = '<p class="mensaje-vacio">Todavía no hay obras nuevas.</p>';
        return;
      }
      cont.innerHTML = recientes.map(tarjeta).join('');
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
