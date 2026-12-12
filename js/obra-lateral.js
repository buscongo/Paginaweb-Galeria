/* obra-lateral.js — barra lateral de la home con las obras nuevas.

   Regla:
     · Solo entran las obras SUBIDAS en los últimos 30 días (fechaRegistro),
       de la más nueva a la más vieja.
     · Las obras editadas NO aparecen acá: se marcan con la esquina
       «Actualizado» en su tarjeta (ver `esObraActualizada()` en data.js).
     · Al cumplirse el mes, la obra sale sola de la barra.

   Debajo de la imagen: nombre, tamaño y disponibilidad. */

var DIAS_MES = 30;

function fechaMilisegundos(valor) {
  if (!valor) return NaN;
  var t = Date.parse(valor);
  if (!isNaN(t)) return t;
  return NaN;
}

/* Devuelve [{ obra, fecha }] con las obras SUBIDAS, la más reciente primero.
   Solo cuenta la fecha de subida: editar una obra no la vuelve «nueva».
   Sin ventana de tiempo: quien la use toma las primeras de la lista. */
function obrasRecientes(obras) {
  var lista = [];

  (obras || []).forEach(function (o) {
    if (!o || o.archivado) return;
    /* los estudios y bocetos tienen su propia sección, no son obra nueva */
    if (o.tipo === 'estudio' || o.tipo === 'boceto') return;
    var subida = fechaMilisegundos(o.fechaRegistro);
    if (isNaN(subida)) return;
    lista.push({ obra: o, fecha: subida });
  });

  lista.sort(function (a, b) { return b.fecha - a.fecha; });
  return lista;
}

/* Compatibilidad: la primera de la lista */
function elegirObraLateral(obras, ahora) {
  var lista = obrasRecientes(obras, ahora);
  return lista.length ? lista[0] : null;
}

function textoDisponibilidad(obra) {
  return obra.disponible ? 'Disponible' : 'No disponible';
}

function textoTamano(obra) {
  var ancho = Number(obra.ancho) || 0;
  var alto = Number(obra.alto) || 0;
  if (!ancho || !alto) return '';
  return ancho + ' × ' + alto + ' cm';
}

/* Una sola tarjeta para las tres listas del lateral. Lleva data-id para que
   el click abra el modal con los datos de la obra; el enlace queda para poder
   abrir la ficha en otra pestaña. */
function tarjetaLateral(o, etiqueta, href) {
  var img = (o.imagenMedium || o.imagen)
    ? '<img class="tarjeta-imagen" src="' + escaparHTML(o.imagenMedium || o.imagen) + '" alt="' +
      escaparHTML(o.titulo || 'Obra') + '" loading="lazy" decoding="async">'
    : '<div class="tarjeta-imagen sin-imagen">' + t('sinImagen') + '</div>';
  var punto = o.disponible ? '' : '<span class="disponibilidad-indicator Rojo"></span>';
  return '<a class="tarjeta-obra lateral-tarjeta" data-id="' + escaparHTML(o.id) + '" href="' + href + '">' +
    img +
    '<div class="tarjeta-info"><h3>' + escaparHTML(o.titulo || 'Sin título') + '</h3>' +
    '<div class="tarjeta-meta"><span class="serie-nombre">' + escaparHTML(etiqueta) + '</span></div></div>' +
    punto +
  '</a>';
}

function pintarLateral(lista) {
  /* En móvil la barra se convierte en la primera sección y muestra solo lo último subido */
  var esMovil = window.matchMedia('(max-width: 900px)').matches;
  /* Solo las más nuevas: tres en escritorio, una en móvil */
  var tope = esMovil ? 1 : 3;
  if (lista && lista.length > tope) lista = lista.slice(0, tope);

  var caja = document.getElementById('obra-lateral');
  var cont = document.getElementById('obra-lateral-lista');
  if (!caja || !cont) return;

  /* Sin obras nuevas la barra desaparece y la columna central puede ocupar todo el ancho */
  var cuerpo = caja.closest('.home-cuerpo');
  function marcarSinLateral(sin) {
    if (cuerpo) cuerpo.classList.toggle('sin-lateral', sin);
  }

  if (!lista || !lista.length) {
    cont.innerHTML = '';
    actualizarVisibilidadLateral();
    return;
  }

  cont.innerHTML = lista.map(function (item) {
    var o = item.obra;
    var serie = buscarSerie(o.serieId);
    var nombreSerie = serie ? t('prefijoSerie') + capitalizar(serie.tema) : t('sinSerie');
    return tarjetaLateral(o, nombreSerie, 'pintura.html?id=' + encodeURIComponent(o.id));
  }).join('');

  actualizarVisibilidadLateral();
}

/* La columna se ve si hay obra nueva o, en escritorio, obras en proceso */
function actualizarVisibilidadLateral() {
  var caja = document.getElementById('obra-lateral');
  if (!caja) return;
  var cuerpo = caja.closest('.home-cuerpo');
  var movil = window.matchMedia('(max-width: 900px)').matches;
  var nuevas = caja.querySelectorAll('#obra-lateral-lista .tarjeta-obra').length;
  var proceso = document.querySelectorAll('#obra-proceso-lista .tarjeta-obra').length;
  var estudios = document.querySelectorAll('#obra-estudios-lista .tarjeta-obra').length;
  var visible = nuevas > 0 || (!movil && (proceso > 0 || estudios > 0));
  caja.hidden = !visible;
  if (cuerpo) cuerpo.classList.toggle('sin-lateral', !visible);
}

/* Compatibilidad con llamadas antiguas */
function pintarObraLateral(seleccion) {
  pintarLateral(seleccion ? [seleccion] : []);
}

/* La barra de navegación se oculta al bajar y reaparece al subir */
function vigilarScrollNav() {
  var ultimo = window.scrollY || window.pageYOffset;

  function revisar() {
    var y = window.scrollY || window.pageYOffset;
    var delta = y - ultimo;
    if (y < 60) {
      document.body.classList.remove('nav-oculta');
    } else if (delta > 4) {
      document.body.classList.add('nav-oculta');
    } else if (delta < -4) {
      document.body.classList.remove('nav-oculta');
    }
    ultimo = y;
  }

  window.addEventListener('scroll', revisar, { passive: true });
  window.addEventListener('wheel', function () { setTimeout(revisar, 0); }, { passive: true });
  window.addEventListener('touchmove', function () { setTimeout(revisar, 0); }, { passive: true });
}

/* ---- Obras en proceso: hasta tres, en el sidebar (móvil: al final de la página) ---- */

function pintarProceso(obras) {
  var bloque = document.getElementById('bloque-proceso');
  var lista = document.getElementById('obra-proceso-lista');
  if (!bloque || !lista) return;

  var enProceso = (obras || []).filter(esObraEnProceso).sort(function (a, b) {
    return String(b.fechaRegistro || '').localeCompare(String(a.fechaRegistro || ''));
  }).slice(0, 3);

  if (!enProceso.length) { bloque.hidden = true; lista.innerHTML = ''; return; }

  lista.innerHTML = enProceso.map(function (o) {
    return tarjetaLateral(o, 'En proceso', 'pintura.html?id=' + encodeURIComponent(o.id));
  }).join('');

  bloque.hidden = false;
  actualizarVisibilidadLateral();
}

/* Estudios y bocetos: hasta tres, debajo de las obras en proceso */
function pintarEstudios(obras) {
  var bloque = document.getElementById('bloque-estudios');
  var lista = document.getElementById('obra-estudios-lista');
  if (!bloque || !lista) return;

  var estudios = (obras || []).filter(esEstudioOBoceto).sort(function (a, b) {
    return String(b.fechaRegistro || '').localeCompare(String(a.fechaRegistro || ''));
  }).slice(0, 3);

  if (!estudios.length) { bloque.hidden = true; lista.innerHTML = ''; return; }

  lista.innerHTML = estudios.map(function (o) {
    return tarjetaLateral(o, (o.tipo === 'boceto' ? 'Boceto' : 'Estudio'), 'estudios.html');
  }).join('');

  bloque.hidden = false;
}

/* En móvil el bloque viaja al final del contenido, antes del pie */
function ubicarBloqueProceso() {
  var bloque = document.getElementById('bloque-proceso');   /* ya no existe en la portada */
  var movil = window.matchMedia('(max-width: 900px)').matches;
  if (!bloque) {
    var soloEstudios = document.getElementById('bloque-estudios');
    var pie = document.querySelector('.pie-pagina');
    if (movil && soloEstudios && pie && pie.parentNode) pie.parentNode.insertBefore(soloEstudios, pie);
    actualizarVisibilidadLateral();
    return;
  }
  var pie = document.querySelector('.pie-pagina');
  var lista = document.getElementById('obra-lateral-lista');

  var estudios = document.getElementById('bloque-estudios');

  if (movil) {
    if (pie && pie.parentNode && bloque.compareDocumentPosition(pie) & Node.DOCUMENT_POSITION_FOLLOWING) return;
    if (pie && pie.parentNode) pie.parentNode.insertBefore(bloque, pie);
    /* estudios queda penúltima: justo antes de las obras en proceso */
    if (estudios && bloque.parentNode) bloque.parentNode.insertBefore(estudios, bloque);
  } else if (lista && lista.parentNode && bloque.parentNode !== lista.parentNode) {
    lista.parentNode.appendChild(bloque);
    if (estudios) lista.parentNode.appendChild(estudios);
  }
  actualizarVisibilidadLateral();
}

async function iniciarObraLateral() {
  var obras = await obtenerObras();
  pintarLateral(obrasRecientes(obras.filter(function (o) { return !esObraEnProceso(o); })));
  pintarProceso(obras);
  pintarEstudios(obras);
  ubicarBloqueProceso();
  window.addEventListener('resize', ubicarBloqueProceso);
  vigilarScrollNav();
}

/* Un click en la tarjeta abre la vista previa; el título de la sección sigue
   llevando a su página. */
document.addEventListener('click', function (e) {
  var t = e.target.closest && e.target.closest('.lateral-tarjeta');
  if (!t) return;
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;   /* abrir en otra pestaña */
  if (typeof mostrarModalObra !== 'function') return;
  var id = t.getAttribute('data-id');
  var obra = (typeof todasLasObras !== 'undefined' ? todasLasObras : []).filter(function (o) { return o.id === id; })[0]
          || (typeof cacheObras !== 'undefined' ? cacheObras : []).filter(function (o) { return o.id === id; })[0];
  if (!obra && typeof obtenerObras === 'function') {
    e.preventDefault();
    obtenerObras().then(function (lista) {
      var x = lista.filter(function (o) { return o.id === id; })[0];
      if (x) mostrarModalObra(x);
    });
    return;
  }
  if (!obra) return;
  e.preventDefault();
  mostrarModalObra(obra);
});

document.addEventListener('DOMContentLoaded', iniciarObraLateral);
