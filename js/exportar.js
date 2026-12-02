/* exportar.js — selección de obras y generación del documento para PDF.

   Flujo:
     1. Se listan las obras por serie con casillas (obra y serie completa).
     2. Filtros (serie, año, disponibilidad, tamaño, nombre) acotan lo visible.
     3. «Seleccionar todo» marca las obras que están en pantalla.
     4. «Exportar» pide el nombre de la portada y abre un HTML con:
          · portada 1920×1080 (Andrés Ramírez Ortiz / Obra <nombre>)
          · una hoja 1920×1080 por obra (imagen a 2/3 + ficha al tercio)
        con un botón fijo «Exportar a PDF» que abre el diálogo de impresión. */

var seleccion = {};        /* id → true */
var filtrosExp = { serie: [], ano: [], disponible: [], tamano: [], texto: '' };
/* orden elegido para las series dentro del documento exportado */
var ORDEN_SERIES = [];
var obrasExp = [];

document.addEventListener('DOMContentLoaded', function () {
  MODO = 'admin';
  protegerAdmin(iniciarExportar);
});

async function iniciarExportar() {
  try { await aplicarIdioma(); } catch (e) { /* silencioso */ }

  await obtenerSeries(true);
  obrasExp = (await obtenerObras(true)).filter(esObraDeGaleria);
  obrasExp = obrasExp.filter(function (o) { return !o.archivado; });

  poblarFiltrosExportar();
  renderExportar();

  document.getElementById('btn-salir').addEventListener('click', cerrarSesionAdmin);
  cablearFiltroMulti('multi-serie');
  cablearFiltroMulti('multi-ano');
  cablearFiltroMulti('multi-disponibilidad');
  cablearFiltroMulti('multi-tamano');
  document.getElementById('btn-todo').addEventListener('click', seleccionarVisibles);
  document.getElementById('btn-limpiar').addEventListener('click', limpiarSeleccion);
  document.getElementById('btn-exportar').addEventListener('click', abrirModalNombre);

  document.getElementById('modal-nombre-cerrar').addEventListener('click', cerrarModalNombre);
  document.getElementById('modal-nombre-cancelar').addEventListener('click', cerrarModalNombre);
  document.querySelectorAll('.opcion-formato').forEach(function (b) {
    b.addEventListener('click', function () { elegirFormato(b.getAttribute('data-formato')); });
  });
  elegirFormato(esTelefono() ? 'movil' : 'pc');

  var gen = document.getElementById('btn-generar');
  if (gen) gen.addEventListener('click', function () { generarDocumento(); });
  document.getElementById('campo-nombre').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') generarDocumento();
  });
  document.getElementById('campo-nombre').addEventListener('input', function () {
    revisarNombre(this.value);
  });

  actualizarBarra();
}

function poblarFiltrosExportar() {
  var panelSerie = document.querySelector('#multi-serie .filtro-multi-panel');
  panelSerie.innerHTML = seriesOrdenadas(cacheSeries, obrasExp).map(function (s) {
    return '<label class="multi-opcion"><input type="checkbox" value="' + escaparHTML(s.id) + '">' +
      '<span>' + escaparHTML(s.tema) + '</span></label>';
  }).join('');

  var anos = {};
  obrasExp.forEach(function (o) { if (o.anio) anos[o.anio] = true; });
  document.querySelector('#multi-ano .filtro-multi-panel').innerHTML =
    Object.keys(anos).sort(function (a, b) { return b - a; }).map(function (a) {
      return '<label class="multi-opcion"><input type="checkbox" value="' + escaparHTML(a) + '">' +
        '<span>' + escaparHTML(a) + '</span></label>';
    }).join('');

  document.querySelector('#multi-disponibilidad .filtro-multi-panel').innerHTML =
    '<label class="multi-opcion"><input type="checkbox" value="true"><span>Disponible</span></label>' +
    '<label class="multi-opcion"><input type="checkbox" value="false"><span>Vendido</span></label>';

  document.querySelector('#multi-tamano .filtro-multi-panel').innerHTML =
    '<label class="multi-opcion"><input type="checkbox" value="pequeño"><span>Pequeño</span></label>' +
    '<label class="multi-opcion"><input type="checkbox" value="mediano"><span>Mediano</span></label>' +
    '<label class="multi-opcion"><input type="checkbox" value="grande"><span>Grande</span></label>';
}

/* Abre y cierra el panel sin cerrarlo al marcar casillas */
function cablearFiltroMulti(id) {
  var caja = document.getElementById(id);
  if (!caja) return;
  var boton = caja.querySelector('.filtro-multi-btn');
  var panel = caja.querySelector('.filtro-multi-panel');

  boton.addEventListener('click', function (e) {
    e.stopPropagation();
    var abierto = !panel.hidden;
    cerrarFiltrosMulti();
    if (!abierto) { panel.hidden = false; boton.setAttribute('aria-expanded', 'true'); caja.classList.add('abierto'); }
  });

  panel.addEventListener('click', function (e) { e.stopPropagation(); });
  panel.addEventListener('change', leerFiltros);
}

function cerrarFiltrosMulti() {
  document.querySelectorAll('.filtro-multi').forEach(function (caja) {
    var panel = caja.querySelector('.filtro-multi-panel');
    var boton = caja.querySelector('.filtro-multi-btn');
    if (panel) panel.hidden = true;
    if (boton) boton.setAttribute('aria-expanded', 'false');
    caja.classList.remove('abierto');
  });
}

document.addEventListener('click', cerrarFiltrosMulti);
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') cerrarFiltrosMulti(); });

function valoresDe(id) {
  var panel = document.querySelector('#' + id + ' .filtro-multi-panel');
  if (!panel) return [];
  return Array.prototype.slice.call(panel.querySelectorAll('input:checked')).map(function (i) { return i.value; });
}

function leerFiltros() {
  filtrosExp.serie = valoresDe('multi-serie');
  filtrosExp.ano = valoresDe('multi-ano');
  filtrosExp.disponible = valoresDe('multi-disponibilidad');
  filtrosExp.tamano = valoresDe('multi-tamano');
  actualizarEtiquetasFiltros();
  renderExportar();
}

function actualizarEtiquetasFiltros() {
  function rotulo(id, lista, vacio, singular) {
    var b = document.querySelector('#' + id + ' .filtro-multi-btn');
    if (!b) return;
    if (!lista.length) { b.textContent = vacio; return; }
    b.textContent = lista.length === 1 ? lista[0] : (lista.length + ' ' + singular);
  }
  var nombresSerie = {};
  seriesOrdenadas(cacheSeries, obrasExp).forEach(function (s) { nombresSerie[s.id] = s.tema; });
  rotulo('multi-serie', filtrosExp.serie.map(function (v) { return nombresSerie[v] || v; }), 'Todas las series', 'series');
  rotulo('multi-ano', filtrosExp.ano, 'Todos los años', 'años');
  rotulo('multi-tamano', filtrosExp.tamano, 'Todos los tamaños', 'tamaños');
  var disp = document.querySelector('#multi-disponibilidad .filtro-multi-btn');
  if (disp) {
    if (!filtrosExp.disponible.length) disp.textContent = 'Ambos';
    else if (filtrosExp.disponible.length === 1) disp.textContent = filtrosExp.disponible[0] === 'true' ? 'Disponible' : 'Vendido';
    else disp.textContent = 'Ambos';
  }
}

function obrasVisibles() {
  return obrasExp.filter(function (o) {
    if (filtrosExp.serie.length && filtrosExp.serie.indexOf(o.serieId) === -1) return false;
    if (filtrosExp.ano.length && filtrosExp.ano.indexOf(String(o.anio)) === -1) return false;
    if (filtrosExp.disponible.length && filtrosExp.disponible.indexOf(String(!!o.disponible)) === -1) return false;
    if (filtrosExp.tamano.length && filtrosExp.tamano.indexOf(tamanoObra(o)) === -1) return false;
    if (filtrosExp.texto && normalizarTexto(o.titulo).indexOf(filtrosExp.texto) === -1) return false;
    return true;
  });
}

function renderExportar() {
  var cont = document.getElementById('obras-por-serie');
  var obras = obrasVisibles();

  if (!obras.length) {
    cont.innerHTML = '<p class="mensaje-vacio">No hay obras con esos filtros.</p>';
    actualizarBarra();
    return;
  }

  var grupos = {};
  obras.forEach(function (o) { (grupos[o.serieId] = grupos[o.serieId] || []).push(o); });

  var html = '';
  var ordenExp = seriesOrdenadas(cacheSeries, obrasExp).map(function (s) { return s.id; });
  Object.keys(grupos).forEach(function (id) { if (ordenExp.indexOf(id) === -1) ordenExp.push(id); });
  ordenExp.forEach(function (serieId) {
    if (!grupos[serieId]) return;
    var serie = buscarSerie(serieId);
    var tema = serie ? serie.tema : 'sin serie';
    var lista = grupos[serieId].slice().sort(function (a, b) {
      return String(b.fechaRegistro).localeCompare(String(a.fechaRegistro));
    });
    var marcadas = lista.filter(function (o) { return seleccion[o.id]; }).length;

    html += '<div class="serie-fila" data-serie="' + escaparHTML(serieId) + '">';
    html += '<label class="serie-sel">' +
      '<input type="checkbox" class="chk-serie" data-serie="' + escaparHTML(serieId) + '"' +
      (marcadas === lista.length ? ' checked' : '') +
      (marcadas > 0 && marcadas < lista.length ? ' data-parcial="1"' : '') + '>' +
      '<span>Serie: ' + escaparHTML(capitalizar(tema)) + ' <span class="serie-cuenta">(' + lista.length + ')</span></span>' +
      '</label>';
    html += '<div class="serie-grilla serie-grilla-sel">';

    lista.forEach(function (o) {
      var marcada = !!seleccion[o.id];
      var img = o.imagen
        ? '<img class="tarjeta-imagen" src="' + escaparHTML(thumbDeObra(o)) + '"' alt="' + escaparHTML(o.titulo) + '" loading="lazy">'
        : '<div class="tarjeta-imagen sin-imagen">Sin imagen</div>';
      html += '<article class="tarjeta-obra tarjeta-sel' + (marcada ? ' marcada' : '') + '"' +
        ' data-id="' + escaparHTML(o.id) + '" role="checkbox" aria-checked="' + (marcada ? 'true' : 'false') + '" tabindex="0">' +
        '<span class="sel-check" aria-hidden="true">✓</span>' + img +
        '<div class="tarjeta-info"><h3>' + escaparHTML(o.titulo) + '</h3>' +
        '<div class="tarjeta-meta"><span>' + escaparHTML(o.anio || '') + '</span>' +
        '<span class="serie-nombre">' + escaparHTML(textoTamanoObra(o)) + '</span></div></div>' +
        '</article>';
    });

    html += '</div></div>';
  });

  cont.innerHTML = html;

  cont.querySelectorAll('.chk-serie').forEach(function (chk) {
    if (chk.getAttribute('data-parcial') === '1') chk.indeterminate = true;
    chk.addEventListener('change', function () {
      marcarSerie(chk.getAttribute('data-serie'), chk.checked);
    });
  });

  cont.querySelectorAll('.tarjeta-sel').forEach(function (card) {
    function alternar() { alternarObra(card.getAttribute('data-id')); }
    card.addEventListener('click', alternar);
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); }
    });
  });

  actualizarBarra();
}

function alternarObra(id) {
  if (seleccion[id]) delete seleccion[id];
  else seleccion[id] = true;
  renderExportar();
}

function marcarSerie(serieId, marcar) {
  obrasVisibles().forEach(function (o) {
    if (o.serieId !== serieId) return;
    if (marcar) seleccion[o.id] = true;
    else delete seleccion[o.id];
  });
  renderExportar();
}

function seleccionarVisibles() {
  obrasVisibles().forEach(function (o) { seleccion[o.id] = true; });
  renderExportar();
}

function limpiarSeleccion() {
  seleccion = {};
  renderExportar();
}

function idsSeleccionados() {
  return Object.keys(seleccion);
}

function actualizarBarra() {
  var barra = document.getElementById('exportar-barra');
  var cuenta = document.getElementById('exportar-cuenta');
  var n = idsSeleccionados().length;
  barra.hidden = n === 0;
  document.body.classList.toggle('con-barra-exportar', n > 0);
  cuenta.textContent = n === 1 ? '1 obra seleccionada' : n + ' obras seleccionadas';
  document.getElementById('btn-todo').textContent = 'SELECCIONAR TODO (' + obrasVisibles().length + ')';
}

/* ---------- Modal del nombre ---------- */

/* Nombre sugerido a partir de los filtros: «Disponible, 2023 a 2026» */
function nombreSugerido(lang) {
  var en = (lang === 'en');
  var partes = [];

  /* primero lo que es serie y disponibilidad */

  if (filtrosExp.serie.length === 1) {
    var s = buscarSerie(filtrosExp.serie[0]);
    if (s) {
      var tema = (en && (TRADUC.series || {})[s.id]) ? TRADUC.series[s.id] : s.tema;
      partes.push(capitalizar(tema));
    }
  } else if (filtrosExp.serie.length > 1) {
    partes.push(filtrosExp.serie.length + (en ? ' series' : ' series'));
  }

  if (filtrosExp.disponible.length === 1) {
    var dispo = filtrosExp.disponible[0] === 'true';
    partes.push(en ? (dispo ? 'Available' : 'Sold') : (dispo ? 'Disponible' : 'Vendido'));
  } else if (filtrosExp.disponible.length === 2) {
    partes.push(en ? 'Available and sold' : 'Disponible y vendido');
  }

  /* después el año y por último el tamaño */
  if (filtrosExp.ano.length) {
    var anios = filtrosExp.ano.slice().sort(function (a, b) { return a - b; });
    var unir = en ? ' to ' : ' a ';
    partes.push(anios.length === 1 ? anios[0] : anios[0] + unir + anios[anios.length - 1]);
  }

  if (filtrosExp.tamano.length) {
    var TAM_EN = { 'pequeño': 'Small', 'mediano': 'Medium', 'grande': 'Large' };
    partes.push(filtrosExp.tamano.map(function (v) {
      if (en) return TAM_EN[v] || v;
      return v.charAt(0).toUpperCase() + v.slice(1);
    }).join(en ? ' and ' : ' y '));
  }

  if (!partes.length && en) return 'Available Artworks';
  return partes.join(', ');
}

function abrirModalNombre() {
  if (!idsSeleccionados().length) { alert('Seleccioná al menos una obra.'); return; }
  prepararOrdenSeries();
  var ov = document.getElementById('modal-nombre');
  ov.classList.add('activo');
  document.getElementById('modal-nombre-estado').hidden = true;

  /* nombre sugerido según los filtros, solo si el campo está vacío */
  var campo = document.getElementById('campo-nombre');
  if (campo) {
    campo.value = nombreSugerido('es');
    revisarNombre(campo.value);
  }
  setTimeout(function () { document.getElementById('campo-nombre').focus(); }, 50);
}

/* Arma la lista de series de la selección para elegir el orden del documento */
function prepararOrdenSeries() {
  var ids = idsSeleccionados();
  var obras = ids.map(function (id) {
    return obrasExp.find(function (o) { return o.id === id; });
  }).filter(Boolean);

  var presentes = {};
  ordenarObras(obras).forEach(function (o) { if (o.serieId) presentes[o.serieId] = true; });

  /* conserva el orden anterior de las series que siguen en la selección */
  var previas = ORDEN_SERIES.filter(function (id) { return presentes[id]; });
  var resto = Object.keys(presentes).filter(function (id) { return previas.indexOf(id) === -1; });
  ORDEN_SERIES = previas.concat(resto);

  pintarOrdenSeries();
}

function pintarOrdenSeries() {
  var caja = document.getElementById('orden-series');
  var lista = document.getElementById('orden-series-lista');
  if (!caja || !lista) return;

  if (ORDEN_SERIES.length < 2) { caja.hidden = true; lista.innerHTML = ''; return; }
  caja.hidden = false;

  var nombres = {};
  cacheSeries.forEach(function (s) { nombres[s.id] = s.tema; });

  lista.innerHTML = ORDEN_SERIES.map(function (id, i) {
    return '<div class="orden-fila">' +
      '<span class="orden-numero">' + (i + 1) + '</span>' +
      '<span class="orden-nombre">' + escaparHTML(capitalizar(nombres[id] || id)) + '</span>' +
      '<button type="button" class="orden-boton" data-mover="subir" data-id="' + escaparHTML(id) + '"' +
        (i === 0 ? ' disabled' : '') + ' aria-label="Subir">&uarr;</button>' +
      '<button type="button" class="orden-boton" data-mover="bajar" data-id="' + escaparHTML(id) + '"' +
        (i === ORDEN_SERIES.length - 1 ? ' disabled' : '') + ' aria-label="Bajar">&darr;</button>' +
      '</div>';
  }).join('');
}

function moverSerie(id, direccion) {
  var i = ORDEN_SERIES.indexOf(id);
  if (i === -1) return;
  var j = direccion === 'subir' ? i - 1 : i + 1;
  if (j < 0 || j >= ORDEN_SERIES.length) return;
  var tmp = ORDEN_SERIES[i];
  ORDEN_SERIES[i] = ORDEN_SERIES[j];
  ORDEN_SERIES[j] = tmp;
  pintarOrdenSeries();
}

document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('.orden-boton');
  if (!b) return;
  e.preventDefault();
  moverSerie(b.getAttribute('data-id'), b.getAttribute('data-mover'));
});

function cerrarModalNombre() {
  document.getElementById('modal-nombre').classList.remove('activo');
}

/* Formato elegido en el diálogo: todavía no genera nada */
var formatoElegido = 'pc';

function elegirFormato(f) {
  formatoElegido = f;
  document.querySelectorAll('.opcion-formato').forEach(function (b) {
    var activo = b.getAttribute('data-formato') === f;
    b.classList.toggle('activo', activo);
    b.setAttribute('aria-pressed', activo ? 'true' : 'false');
  });
}

function idiomasElegidos() {
  var lista = [];
  var en = document.getElementById('chk-ingles');
  var es = document.getElementById('chk-espanol');
  if (en && en.checked) lista.push('en');
  if (es && es.checked) lista.push('es');
  return lista;
}

async function generarDocumento() {
  var formato = formatoElegido;
  var campo = document.getElementById('campo-nombre');
  var nombreEs = (campo.value || '').trim() || nombreSugerido('es');
  var nombreEn = nombreSugerido('en');
  var estado = document.getElementById('modal-nombre-estado');
  var boton = document.getElementById('btn-generar');
  var idiomas = idiomasElegidos();

  if (!nombreEs) { alert('Escribí un nombre para la portada.'); return; }
  if (!idiomas.length) { alert('Marcá al menos un idioma: inglés o español.'); return; }

  var ids = idsSeleccionados();
  var obras = ids.map(function (id) {
    return obrasExp.find(function (o) { return o.id === id; });
  }).filter(Boolean);

  var mostrarPrecios = !!document.getElementById('chk-precios').checked;

  if (boton) boton.disabled = true;
  document.querySelectorAll('.opcion-formato').forEach(function (b) { b.disabled = true; });
  estado.hidden = false;
  estado.textContent = 'Preparando imágenes…';

  try {
    var imagenes = await prepararImagenes(obras);
    if (imagenes.faltan && imagenes.faltan.length) {
      var nombres = imagenes.faltan.map(function (o) { return '· ' + (o.titulo || o.id); }).join('\n');
      alert('Falta la imagen de alta resolución (1920) de ' +
        (imagenes.faltan.length === 1 ? 'esta obra' : 'estas obras') + ':\n\n' + nombres +
        '\n\nNo se generó el documento. Subí la HD y volvé a exportar.');
      estado.hidden = true;
      return;
    }

    if (imagenes.bajas && imagenes.bajas.length) {
      estado.textContent = 'Aviso: sin HD en ' + imagenes.bajas.join(', ') +
        '. Se usó la mejor imagen disponible.';
      estado.hidden = false;
    }

    var perfilBase = await leerPerfil();
    var docs = [];

    idiomas.forEach(function (idioma) {
      IDIOMA_PDF = idioma;
      var opciones = {
        precios: mostrarPrecios,
        perfil: perfilEnIngles(perfilBase),
        omitir: { anio: filtrosExp.ano.length > 0, disponible: filtrosExp.disponible.length > 0 }
      };
      var nombre = (idioma === 'en') ? (nombreEn || nombreEs) : nombreEs;
      var formatos = (formato === 'ambos') ? ['pc', 'movil'] : [formato];
      formatos.forEach(function (f) {
        docs.push(construirDocumento(nombre, obras, imagenes, Object.assign({}, opciones, { formato: f })));
      });
      estado.textContent = 'Generando (' + (idioma === 'en' ? 'inglés' : 'español') + ')…';
    });

    IDIOMA_PDF = 'es';
    estado.textContent = 'Abriendo ' + docs.length + (docs.length === 1 ? ' documento…' : ' documentos…');
    docs.forEach(abrirDocumento);
    cerrarModalNombre();
  } catch (e) {
    estado.textContent = 'No se pudo generar: ' + (e && e.message ? e.message : e);
  } finally {
    IDIOMA_PDF = 'es';
    if (boton) boton.disabled = false;
    document.querySelectorAll('.opcion-formato').forEach(function (b) { b.disabled = false; });
  }
}

/* Lee el retrato, el statement y el curriculum de la home para no duplicarlos */
async function leerPerfil() {
  var perfil = { nombre: 'Andrés Ramírez Ortiz', statement: '', curriculum: [] };
  try {
    var html = await (await fetch('index.html')).text();
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var nombre = doc.querySelector('.perfil-nombre');
    var sts = doc.querySelectorAll('.perfil-bloque p');
    var lis = doc.querySelectorAll('.perfil-lista li');
    if (nombre && nombre.textContent.trim()) perfil.nombre = nombre.textContent.trim();
    /* un párrafo por línea, tal como está escrito en la home */
    if (sts.length) {
      perfil.statement = Array.prototype.map.call(sts, function (x) {
        return x.textContent.replace(/\s+/g, ' ').trim();
      }).filter(Boolean).join('\n');
    }
    perfil.curriculum = Array.prototype.map.call(lis, function (li) {
      return li.textContent.replace(/\s+/g, ' ').trim();
    }).filter(Boolean);
  } catch (e) {
    console.warn('No se pudo leer el perfil de la home:', e.message);
  }
  return perfil;
}

/* Convierte cada imagen en data URL para que el archivo generado funcione solo.
   Se guardan dos versiones por obra: la grande (hoja) y el thumb (índice),
   más el retrato que va en la hoja de perfil. */
/* La HD es la misma foto a 1920 px: se arma la ruta a partir de la portada */
/* Nombres posibles de la foto grande de una obra. No todas las obras se
   subieron con el mismo esquema (hay miniaturas tipo «bk_2_thumb» y obras
   cuya portada es la miniatura de un detalle), así que se prueban varios. */
function raicesPosiblesObra(o) {
  var campos = [o.imagenHD, o.imagenMedium, o.imagen].filter(Boolean);
  var raices = [];
  campos.forEach(function (src) {
    var m = String(src).match(/^(.*?)(?:_hd|_medium|_thumb)?(\.(?:jpe?g|png|webp))$/i);
    if (!m) return;
    [m[1], m[1].replace(/_\d+$/, '')].forEach(function (r) {
      if (r && raices.indexOf(r + m[2]) === -1) raices.push(r + m[2]);
    });
  });
  return raices;
}

function nombresPosiblesHD(o) {
  var salida = [];
  function agregar(u) { if (u && salida.indexOf(u) === -1) salida.push(u); }
  if (o.imagenHD) agregar(o.imagenHD);
  raicesPosiblesObra(o).forEach(function (nombre) {
    var ext = (nombre.match(/\.(jpe?g|png|webp)$/i) || [''])[0];
    var raiz = nombre.slice(0, nombre.length - ext.length);
    agregar(raiz + '_hd' + ext);
    agregar(nombre);                    /* por si el archivo ya es la grande */
  });
  return salida;
}

/* Respaldo cuando no hay HD: se usa la mejor versión disponible */
function nombresPosiblesRespaldo(o) {
  var salida = [];
  function agregar(u) { if (u && salida.indexOf(u) === -1) salida.push(u); }
  if (o.imagenMedium) agregar(o.imagenMedium);
  raicesPosiblesObra(o).forEach(function (nombre) {
    var ext = (nombre.match(/\.(jpe?g|png|webp)$/i) || [''])[0];
    var raiz = nombre.slice(0, nombre.length - ext.length);
    agregar(raiz + '_medium' + ext);
    agregar(nombre);
  });
  if (o.imagen) agregar(o.imagen);
  return salida;
}

function rutaHD(o) {
  var lista = nombresPosiblesHD(o);
  return lista.length ? lista[0] : '';
}

async function prepararImagenes(obras) {
  var salida = { grande: {}, chico: {}, retrato: '', faltan: [], bajas: [] };
  for (var i = 0; i < obras.length; i++) {
    var o = obras[i];
    var hd = '';
    var candidatos = nombresPosiblesHD(o);
    for (var c = 0; c < candidatos.length && !hd; c++) hd = await embeber(candidatos[c]);
    if (!hd) {
      var respaldo = nombresPosiblesRespaldo(o);
      for (var b = 0; b < respaldo.length && !hd; b++) hd = await embeber(respaldo[b]);
      if (hd) salida.bajas.push(o.titulo || o.id);
    }
    if (!hd) { salida.faltan.push(o); continue; }
    salida.grande[o.id] = hd;
    salida.chico[o.id] = await embeber(o.imagen || o.imagenMedium, 500);
  }
  /* el retrato del hero, el mismo de la portada del sitio */
  salida.retrato = await embeber('img/retrato_hero_medium.jpg', 1600);
  if (!salida.retrato) salida.retrato = await embeber('img/retrato_hero_thumb.jpg', 1600);
  return salida;
}

async function embeber(src, anchoMaximo) {
  if (!src) return '';
  try {
    var r = await fetch(src);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    var blob = await r.blob();
    /* Se achica la foto: un documento con 30 obras en tamaño original
       pesa decenas de MB y el teléfono no lo puede dibujar entero. */
    return await achicarImagen(blob, anchoMaximo || 1400);
  } catch (e) {
    return '';      /* sin archivo: el llamador decide qué hacer */
  }
}

/* data URL -> Blob, para poder entregar la foto como blob: (pesa mucho menos) */
/* Reescala y recomprime la imagen antes de entregarla como blob: */
function achicarImagen(blob, anchoMaximo) {
  return new Promise(function (resolver) {
    var url = URL.createObjectURL(blob);
    var img = new Image();
    img.onload = function () {
      try {
        var escala = Math.min(1, anchoMaximo / (img.naturalWidth || anchoMaximo));
        if (escala >= 0.999 && blob.size < 380 * 1024) {
          URL.revokeObjectURL(url);
          blobADataURL(blob).then(resolver, function () { resolver(''); });
          return;
        }
        var c = document.createElement('canvas');
        c.width = Math.max(1, Math.round((img.naturalWidth || anchoMaximo) * escala));
        c.height = Math.max(1, Math.round((img.naturalHeight || anchoMaximo) * escala));
        var x = c.getContext('2d');
        x.fillStyle = '#ffffff';
        x.fillRect(0, 0, c.width, c.height);
        x.drawImage(img, 0, 0, c.width, c.height);
        var data = c.toDataURL('image/jpeg', 0.85);
        c.width = c.height = 0;
        resolver(data);
      } catch (e) {
        URL.revokeObjectURL(url);
        blobADataURL(blob).then(resolver, function () { resolver(''); });
      }
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      resolver('');
    };
    img.src = url;
  });
}

function blobADataURL(blob) {
  return new Promise(function (resolver, rechazar) {
    var fr = new FileReader();
    fr.onload = function () { resolver(fr.result); };
    fr.onerror = function () { rechazar(new Error('No se pudo leer una imagen')); };
    fr.readAsDataURL(blob);
  });
}

/* ---------- Documento ---------- */

/* Agrupa las obras por serie respetando el orden de las series del sitio */
function agruparPorSerie(obras) {
  var orden = [];
  var mapa = {};
  obras.forEach(function (o) {
    var id = o.serieId || 'sin-serie';
    if (!mapa[id]) { mapa[id] = { id: id, obras: [] }; orden.push(id); }
    mapa[id].obras.push(o);
  });
  return orden.map(function (id) { return mapa[id]; });
}

/* Arma el orden de hojas y numera cada obra como página del PDF */
function planificarSecciones(obras) {
  var grupos = agruparPorSerie(obras);
  var secciones = [{ tipo: 'portada' }, { tipo: 'perfil' }];

  var paginasIndice = Math.max(1, Math.ceil(obras.length / OBRAS_POR_INDICE));
  for (var i = 0; i < paginasIndice; i++) {
    secciones.push({ tipo: 'indice', desde: i * OBRAS_POR_INDICE });
  }

  grupos.forEach(function (g) {
    g.obras.forEach(function (o) { secciones.push({ tipo: 'obra', obra: o }); });
  });

  secciones.forEach(function (s, i) { s.numero = i + 1; });

  var paginaDeObra = {};
  secciones.forEach(function (s) { if (s.tipo === 'obra') paginaDeObra[s.obra.id] = s.numero; });

  /* Orden de aparición de las obras (para el índice) */
  var ordenObras = [];
  grupos.forEach(function (g) { g.obras.forEach(function (o) { ordenObras.push(o); }); });

  return { secciones: secciones, paginaDeObra: paginaDeObra, ordenObras: ordenObras, grupos: grupos };
}

/* ¿Es un teléfono de verdad? Se mira el navegador, no el ancho de la ventana */
function esTelefono() {
  try {
    var ua = navigator.userAgent || '';
    if (/iPad|Tablet/i.test(ua)) return false;
    return /Android|iPhone|iPod|Windows Phone|Mobile|Opera Mini/i.test(ua) &&
      !/Macintosh/i.test(ua);
  } catch (e) {
    return false;
  }
}

/* ==== Idioma del documento: español o inglés ==== */
var IDIOMA_PDF = 'es';
var TRADUC = (typeof window !== 'undefined' && window.TRADUCCIONES) ? window.TRADUCCIONES : {};

function enIngles() { return IDIOMA_PDF === 'en'; }

function L(clave, espanol) {
  if (!enIngles()) return espanol;
  var e = TRADUC.etiquetas || {};
  return e[clave] || espanol;
}

function tituloDe(o) {
  if (!o) return '';
  if (enIngles() && TRADUC.obras && TRADUC.obras[o.id]) return TRADUC.obras[o.id];
  return o.titulo || '';
}

function serieDe(serie) {
  if (!serie) return '';
  if (enIngles() && TRADUC.series && TRADUC.series[serie.id]) return TRADUC.series[serie.id];
  return serie.tema;
}

function perfilEnIngles(perfil) {
  if (!enIngles() || !TRADUC.perfil) return perfil;
  return {
    nombre: perfil.nombre,
    statement: (TRADUC.perfil.statement || []).join('\n'),
    curriculum: (TRADUC.perfil.curriculum || []).slice()
  };
}

var OBRAS_POR_INDICE = 8;

/* Ordena por serie (según el orden del sitio) y dentro de cada serie por fecha */
function ordenarObras(obras) {
  var posicion = {};
  if (ORDEN_SERIES.length) {
    ORDEN_SERIES.forEach(function (id, i) { posicion[id] = i; });
    seriesOrdenadas(cacheSeries, obrasExp).forEach(function (s, i) {
      if (posicion[s.id] === undefined) posicion[s.id] = ORDEN_SERIES.length + i;
    });
  } else {
    seriesOrdenadas(cacheSeries, obrasExp).forEach(function (s, i) { posicion[s.id] = i; });
  }
  return obras.slice().sort(function (a, b) {
    var pa = posicion[a.serieId];
    var pb = posicion[b.serieId];
    pa = pa === undefined ? 999 : pa;
    pb = pb === undefined ? 999 : pb;
    if (pa !== pb) return pa - pb;
    return String(b.fechaRegistro).localeCompare(String(a.fechaRegistro));
  });
}

function construirDocumento(nombre, obras, imagenes, opciones) {
  if (opciones && opciones.formato === 'movil') {
    return construirDocumentoMovil(nombre, obras, imagenes, opciones);
  }
  var precios = !!(opciones && opciones.precios);
  var omitir = (opciones && opciones.omitir) || {};
  var hoy = new Date();
  var fecha = hoy.getDate() + '/' + (hoy.getMonth() + 1) + '/' + hoy.getFullYear();
  obras = ordenarObras(obras);
  var total = obras.length;
  var plan = planificarSecciones(obras);
  var totalPaginas = plan.secciones.length;

  var hojas = plan.secciones.map(function (s) {
    if (s.tipo === 'portada') return portada(nombre, total, fecha, imagenes.retrato);
    if (s.tipo === 'perfil') return hojaPerfil(opciones.perfil);
    if (s.tipo === 'indice') {
      return hojaIndice(plan.ordenObras.slice(s.desde, s.desde + OBRAS_POR_INDICE),
        imagenes.chico, plan.paginaDeObra, s.numero, totalPaginas);
    }
    return hojaObra(s.obra, imagenes.grande[s.obra.id], s.numero, totalPaginas, precios, omitir);
  }).join('\n');

  return '<!DOCTYPE html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n' +
    '<title>' + escaparHTML(nombre) + ' — Andrés Ramírez Ortiz</title>\n' +
    '<link href="https://fonts.googleapis.com/css2?family=GFS+Didot&display=swap" rel="stylesheet">\n' +
    '<style>' + estilosDocumento() + '</style>\n</head>\n<body>\n' +
    '<div class="barra">' +
      '<span class="barra-titulo">' + escaparHTML(nombre) + ' · ' + total + (total === 1 ? ' ' + L('obra', 'obra') : ' ' + L('obras', 'obras')) +
        ' · ' + totalPaginas + ' páginas</span>' +
      '<span class="barra-nota">Página 1920 × 1080 px · ' + fecha + (precios ? ' · con precios' : '') + '</span>' +
      '<button type="button" class="barra-boton" onclick="descargarPDF()">Descargar PDF</button>' +
      '<button type="button" class="barra-boton barra-boton-sec" onclick="window.print()">Imprimir</button>' +
      '<span id="descarga-estado" class="barra-estado" hidden></span>' +
    '</div>\n' +
    hojas + '\n' + scriptDescargaPDF(1920, 1080) + '\n</body>\n</html>';
}


/* Descarga directa del PDF, con el tamaño exacto de la hoja.
   Sirve igual en la computadora y en el teléfono: no depende del diálogo
   de impresión (que en el teléfono solo ofrece tamaño carta o A4). */
function scriptDescargaPDF(anchoPx, altoPx) {
  return '<script>\n' +
    'var ANCHO_PX = ' + anchoPx + ', ALTO_PX = ' + altoPx + ';\n' +
    'function cargarScript(src){return new Promise(function(res,rej){var s=document.createElement("script");s.src=src;s.onload=function(){res();};s.onerror=function(){rej(new Error("No se pudo cargar "+src));};document.head.appendChild(s);});}\n' +
    'async function cargarLibrerias(){if(window.html2canvas&&window.jspdf)return;await cargarScript("https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js");await cargarScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");}\n' +
    'var escalaHoja=Math.min(2, 1920 / ANCHO_PX);\n' +
    'async function construirPDF(progreso){await cargarLibrerias();var hojas=[].slice.call(document.querySelectorAll(".hoja, .hoja-m"));' +
    'var anchoPt=ANCHO_PX*0.75, altoPt=ALTO_PX*0.75;var horizontal=anchoPt>altoPt;' +
    'var pdf=new window.jspdf.jsPDF({unit:"pt",format:[anchoPt,altoPt],orientation:horizontal?"landscape":"portrait",compress:true});' +
    'for(var i=0;i<hojas.length;i++){if(progreso)progreso(i+1,hojas.length);' +
    'var canvas=await html2canvas(hojas[i],{scale:escalaHoja,backgroundColor:"#ffffff",useCORS:true,logging:false,windowWidth:ANCHO_PX});' +
    'var img=canvas.toDataURL("image/jpeg",0.92);' +
    'if(i>0)pdf.addPage([anchoPt,altoPt],horizontal?"landscape":"portrait");' +
    'pdf.addImage(img,"JPEG",0,0,anchoPt,altoPt);' +
    'canvas.width=canvas.height=0;}' +
    'return pdf;}\n' +
    'async function descargarPDF(){var est=document.getElementById("descarga-estado");' +
    'try{if(est){est.hidden=false;est.textContent="Preparando…";}' +
    'var pdf=await construirPDF(function(n,t){if(est)est.textContent="Hoja "+n+" de "+t+"…";});' +
    'var nombre=(document.title||"obras").replace(/[^\\w\\s\\-áéíóúñÁÉÍÓÚÑ]/gi,"").replace(/\\s+/g,"-").toLowerCase();' +
    'pdf.save((nombre||"obras")+".pdf");if(est)est.textContent="Listo.";}' +
    'catch(e){if(est)est.textContent="No se pudo generar el PDF: "+e.message;}}\n' +
    '<' + '/script>';
}

/* Hoja de perfil: retrato en un tercio, statement y curriculum en los dos tercios */
function hojaPerfil(perfil) {
  var p = perfil || {};
  var nombre = p.nombre || 'Andrés Ramírez Ortiz';
  var statement = p.statement || '';
  var curriculum = p.curriculum || [];
  /* cada línea: la fecha en una columna y el texto en otra, sin que se meta debajo */
  var lis = curriculum.map(function (x) {
    var m = String(x).match(/^\s*(\d{4}(?:\s*[-–]\s*\d{4})?)\s*[-–:.]?\s*([\s\S]*)$/);
    var anio = m ? m[1].replace(/\s+/g, '') : '';
    var texto = m ? m[2] : x;
    return '<li>' +
      '<span class="tray-anio">' + escaparHTML(anio) + '</span>' +
      '<span class="tray-texto">' + escaparHTML(texto) + '</span>' +
      '</li>';
  }).join('');

  /* cada punto del texto va como párrafo aparte */
  var puntos = /\n/.test(String(statement))
    ? String(statement).split(/\n+/)
    : (String(statement).match(/[^.]+\.[^.]*|.+$/g) || []);
  var parrafos = puntos
    .map(function (x) { return x.trim(); })
    .filter(Boolean)
    .map(function (x) { return '<p>' + escaparHTML(x) + '</p>'; })
    .join('');

  /* sin foto ni nombre: solo los dos textos, uno al lado del otro y centrados */
  return '<section class="hoja perfil-hoja">' +
    '<div class="perfil-texto">' +
      '<div class="perfil-columnas">' +
        '<div class="perfil-col perfil-col-obra"><h2>' + L('sobreMiObra', 'Sobre mi obra.') + '</h2>' + parrafos + '</div>' +
        '<div class="perfil-col perfil-col-trayectoria"><h2>' + L('trayectoria', 'Trayectoria') + (enIngles() ? '' : ', 2021 al presente') + '.</h2><ul>' + lis + '</ul></div>' +
      '</div>' +
    '</div>' +
  '</section>';
}

function portada(nombre, total, fecha, retrato) {
  return '<section class="hoja portada">' +
    '<div class="portada-foto">' +
      (retrato ? '<img src="' + retrato + '" alt="Andrés Ramírez Ortiz">' : '') +
    '</div>' +
    '<div class="portada-texto">' +
      '<h1 class="portada-nombre">Andrés Ramírez Ortiz</h1>' +
      '<p class="portada-obra">' + (enIngles() ? '' : 'Obra ') + escaparHTML(nombre) + '</p>' +
      '<p class="portada-pie">' + total + (total === 1 ? ' ' + L('obra', 'obra') : ' ' + L('obras', 'obras')) + ' · ' + fecha + '</p>' +
    '</div>' +
    '</section>';
}

/* Hoja de índice: 8 obras por página en dos columnas, con la página de cada una */
function hojaIndice(obras, chico, paginaDeObra, numero, totalPaginas) {
  var filas = obras.map(function (o) {
    var img = chico[o.id]
      ? '<img src="' + chico[o.id] + '" alt="' + escaparHTML(tituloDe(o)) + '">'
      : '<span class="indice-sin">—</span>';
    return '<li class="indice-item">' +
      '<span class="indice-mini">' + img + '</span>' +
      '<span class="indice-texto"><span class="indice-nombre">' + escaparHTML(tituloDe(o)) + '</span>' +
      '<span class="indice-puntos"></span>' +
      '<span class="indice-pagina">' + (paginaDeObra[o.id] || '') + '</span></span>' +
      '</li>';
  }).join('');

  return '<section class="hoja indice">' +
    '<div class="indice-cabecera"><h2>' + L('indice', 'Índice') + '</h2>' +
      '<span class="indice-numero">' + numero + ' / ' + totalPaginas + '</span></div>' +
    '<ul class="indice-lista">' + filas + '</ul>' +
    '</section>';
}

/* Hoja que separa las obras de cada serie */
function hojaObra(o, imagen, numero, totalPaginas, mostrarPrecios, omitir) {
  var serie = buscarSerie(o.serieId);
  var omit = omitir || {};
  var filas = [];
  if (o.anio && !omit.anio) filas.push([L('anio', 'Año'), String(o.anio)]);
  if (o.tecnica) filas.push([L('tecnica', 'Técnica'), o.tecnica]);
  var matExtra = materialesDeObra(o);
  if (matExtra) filas.push([L('materiales', 'Materiales'), matExtra]);
  var tam = textoTamanoObra(o);
  if (tam) filas.push([L('medidas', 'Medidas'), tam]);
  if (!omit.disponible) filas.push([L('disponibilidad', 'Disponibilidad'), o.disponible ? L('disponible', 'Disponible') : L('noDisponible', 'No disponible')]);
  if (mostrarPrecios) {
    filas.push([L('precio', 'Precio'), o.disponible && o.precio ? formatoMoneda(o.precio) : L('consultar', 'Consultar')]);
  }

  var ficha = filas.map(function (f) {
    return '<div class="fila"><dt>' + escaparHTML(f[0]) + '</dt><dd>' + escaparHTML(f[1]) + '</dd></div>';
  }).join('');

  var foto = imagen
    ? '<img src="' + imagen + '" alt="' + escaparHTML(tituloDe(o)) + '">'
    : '<span class="sin-imagen">' + L('sinImagen', 'Sin imagen') + '</span>';

  return '<section class="hoja obra">' +
    '<div class="obra-imagen">' + foto + '</div>' +
    '<div class="obra-info">' +
      (serie ? '<p class="serie">' + L('serie', 'Serie') + ': ' + escaparHTML(capitalizar(serieDe(serie))) + '</p>' : '') +
      '<h1 class="titulo">' + escaparHTML(tituloDe(o)) + '</h1>' +
      '<dl class="ficha">' + ficha + '</dl>' +
      '<p class="numero">' + numero + ' / ' + totalPaginas + '</p>' +
    '</div>' +
    '</section>';
}

/* ==== Documento vertical 1080 × 1920 para leer en el teléfono ==== */
function hojaObraMovil(o, imagen, numero, totalPaginas, mostrarPrecios, omitir) {
  var serie = buscarSerie(o.serieId);
  var omit = omitir || {};
  var filas = [];
  if (o.anio && !omit.anio) filas.push([L('anio', 'Año'), String(o.anio)]);
  if (o.tecnica) filas.push([L('tecnica', 'Técnica'), o.tecnica]);
  var matExtra = materialesDeObra(o);
  if (matExtra) filas.push([L('materiales', 'Materiales'), matExtra]);
  var tam = textoTamanoObra(o);
  if (tam) filas.push([L('medidas', 'Medidas'), tam]);
  if (!omit.disponible) filas.push([L('disponibilidad', 'Disponibilidad'), o.disponible ? L('disponible', 'Disponible') : L('noDisponible', 'No disponible')]);
  if (mostrarPrecios) {
    filas.push([L('precio', 'Precio'), o.disponible && o.precio ? formatoMoneda(o.precio) : L('consultar', 'Consultar')]);
  }

  var ficha = filas.map(function (f) {
    return '<div class="fila-m"><dt>' + escaparHTML(f[0]) + '</dt><dd>' + escaparHTML(f[1]) + '</dd></div>';
  }).join('');

  var foto = imagen
    ? '<img src="' + imagen + '" alt="' + escaparHTML(tituloDe(o)) + '">'
    : '<span class="sin-imagen-m">' + L('sinImagen', 'Sin imagen') + '</span>';

  return '<section class="hoja-m obra-m">' +
    '<div class="imagen-m">' + foto + '</div>' +
    '<div class="info-m">' +
      (serie ? '<p class="serie-m">' + L('serie', 'Serie') + ': ' + escaparHTML(capitalizar(serieDe(serie))) + '</p>' : '') +
      '<h1 class="titulo-m">' + escaparHTML(tituloDe(o)) + '</h1>' +
      '<dl class="ficha-m">' + ficha + '</dl>' +
      '<p class="numero-m">' + numero + ' / ' + totalPaginas + '</p>' +
    '</div>' +
    '</section>';
}

function portadaMovil(nombre, total, fecha, retrato) {
  var foto = retrato ? '<img src="' + retrato + '" alt="Andrés Ramírez Ortiz">' : '';
  return '<section class="hoja-m portada-m">' +
    '<div class="portada-m-foto">' + foto + '</div>' +
    '<div class="portada-m-texto">' +
      '<h1 class="portada-m-nombre">Andrés Ramírez Ortiz</h1>' +
      '<p class="portada-m-obra">' + escaparHTML(nombre) + '</p>' +
      '<p class="portada-m-pie">' + total + (total === 1 ? ' ' + L('obra', 'obra') : ' ' + L('obras', 'obras')) + ' · ' + fecha + '</p>' +
    '</div>' +
    '</section>';
}

/* Índice del documento vertical: una sola columna, ocho obras por hoja */
var OBRAS_POR_INDICE_MOVIL = 16;

function hojaIndiceMovil(obras, chico, paginaDeObra, numero, totalPaginas) {
  var items = obras.map(function (o) {
    var img = chico && chico[o.id];
    return '<li class="indice-m-item">' +
      '<span class="indice-m-mini">' + (img ? '<img src="' + img + '" alt="' + escaparHTML(tituloDe(o)) + '">' : '') + '</span>' +
      '<span class="indice-m-texto">' +
        '<span class="indice-m-nombre">' + escaparHTML(tituloDe(o) || L('sinTitulo', 'Sin título')) + '</span>' +
        '<span class="indice-m-pagina">' + (paginaDeObra[o.id] || '') + '</span>' +
      '</span>' +
    '</li>';
  }).join('');

  return '<section class="hoja-m indice-m">' +
    '<div class="indice-m-cabecera">' +
      '<h2 class="indice-m-titulo">' + L('indice', 'Índice') + '</h2>' +
      '<span class="indice-m-cuenta">' + numero + ' / ' + totalPaginas + '</span>' +
    '</div>' +
    '<ul class="indice-m-lista">' + items + '</ul>' +
    '</section>';
}

/* Perfil vertical: «Sobre mi obra» y «Trayectoria», en el mismo gris oscuro del índice */
function hojaPerfilMovil(perfil, numero, totalPaginas) {
  var p = perfil || {};
  var statement = p.statement || '';
  var curriculum = p.curriculum || [];

  var puntos = /\n/.test(String(statement))
    ? String(statement).split(/\n+/)
    : (String(statement).match(/[^.]+\.[^.]*|.+$/g) || []);
  var parrafos = puntos.map(function (x) { return x.trim(); }).filter(Boolean)
    .map(function (x) { return '<p>' + escaparHTML(x) + '</p>'; }).join('');

  var lis = curriculum.map(function (x) {
    var m = String(x).match(/^\s*(\d{4}(?:\s*[-–]\s*\d{4})?)\s*[-–:.]?\s*([\s\S]*)$/);
    var anio = m ? m[1].replace(/\s+/g, '') : '';
    var texto = m ? m[2] : x;
    return '<li><span class="tray-anio-m">' + escaparHTML(anio) + '</span>' +
      '<span class="tray-texto-m">' + escaparHTML(texto) + '</span></li>';
  }).join('');

  /* «Sobre mi obra» y «Trayectoria» en una sola hoja vertical */
  return '<section class="hoja-m perfil-m">' +
      '<div class="perfil-m-cabecera"><h2 class="perfil-m-titulo">' + L('sobreMiObra', 'Sobre mi obra.') + '</h2>' +
        '<span class="perfil-m-cuenta">' + numero + ' / ' + totalPaginas + '</span></div>' +
      '<div class="perfil-m-obra">' + parrafos + '</div>' +
      '<h2 class="perfil-m-subtitulo">' + L('trayectoria', 'Trayectoria') + '</h2>' +
      '<ul class="perfil-m-trayectoria">' + lis + '</ul>' +
    '</section>';
}

function construirDocumentoMovil(nombre, obras, imagenes, opciones) {
  var precios = !!(opciones && opciones.precios);
  var omitir = (opciones && opciones.omitir) || {};
  var hoy = new Date();
  var fecha = hoy.getDate() + '/' + (hoy.getMonth() + 1) + '/' + hoy.getFullYear();
  obras = ordenarObras(obras);
  var total = obras.length;

  /* páginas: portada + índice(s) + una por obra; el índice numera a partir de ahí */
  var PAGINAS_PERFIL = 1;
  var paginasIndice = Math.max(1, Math.ceil(total / OBRAS_POR_INDICE_MOVIL));
  var totalPaginas = 1 + PAGINAS_PERFIL + paginasIndice + total;
  var inicioObras = 1 + PAGINAS_PERFIL + paginasIndice;

  var paginaDeObra = {};
  obras.forEach(function (o, i) { paginaDeObra[o.id] = inicioObras + i + 1; });

  var hojas = [portadaMovil(nombre, total, fecha, imagenes.retrato)];
  hojas.push(hojaPerfilMovil(opciones && opciones.perfil, 2, totalPaginas));
  for (var p = 0; p < paginasIndice; p++) {
    hojas.push(hojaIndiceMovil(
      obras.slice(p * OBRAS_POR_INDICE_MOVIL, (p + 1) * OBRAS_POR_INDICE_MOVIL),
      imagenes.chico, paginaDeObra, 2 + PAGINAS_PERFIL + p, totalPaginas));
  }
  obras.forEach(function (o, i) {
    hojas.push(hojaObraMovil(o, imagenes.grande[o.id], inicioObras + i + 1, totalPaginas, precios, omitir));
  });

  return '<!DOCTYPE html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n' +
    '<title>' + escaparHTML(nombre) + ' — Andrés Ramírez Ortiz</title>\n' +
    '<link href="https://fonts.googleapis.com/css2?family=GFS+Didot&display=swap" rel="stylesheet">\n' +
    '<style>' + estilosDocumentoMovil() + '</style>\n</head>\n<body>\n' +
    '<div class="barra">' +
      '<span class="barra-titulo">' + escaparHTML(nombre) + ' · ' + total + (total === 1 ? ' ' + L('obra', 'obra') : ' ' + L('obras', 'obras')) +
        ' · ' + totalPaginas + ' páginas</span>' +
      '<span class="barra-nota">Página 1080 × 1920 px · ' + fecha + (precios ? ' · con precios' : '') + '</span>' +
      '<button type="button" class="barra-boton" onclick="descargarPDF()">Descargar PDF</button>' +
      '<button type="button" class="barra-boton barra-boton-sec" onclick="window.print()">Imprimir</button>' +
      '<span id="descarga-estado" class="barra-estado" hidden></span>' +
    '</div>\n' +
    hojas.join('\n') + '\n' + scriptDescargaPDF(1080, 1920) + '\n</body>\n</html>';
}

function estilosDocumentoMovil() {
  return [
    '@page { size: 1080px 1920px; margin: 0; }',
    '* { box-sizing: border-box; }',
    'html, body { margin: 0; padding: 0; background: #bfbfbf; }',
    'body { font-family: "GFS Didot", Georgia, "Times New Roman", serif; color: #111; padding-top: 56px; }',
    '.barra { position: fixed; top: 0; left: 0; right: 0; height: 56px; z-index: 10; display: flex;',
    '  align-items: center; gap: 24px; padding: 0 24px; background: #111; color: #fff; font-size: 14px; }',
    '.barra-titulo { letter-spacing: .08em; text-transform: uppercase; }',
    '.barra-nota { opacity: .6; font-size: 12px; }',
    '.barra-boton { margin-left: 10px; padding: 10px 22px; background: #fff; color: #111; border: 0;',
    '.barra-boton:first-of-type { margin-left: auto; }',
    '.barra-boton-sec { background: transparent; color: #fff; border: 1px solid rgba(255,255,255,.5); }',
    '.barra-estado { margin-left: 12px; font-size: 12px; color: #fff; opacity: .85; }',
    '  font-family: inherit; font-size: 14px; letter-spacing: .1em; text-transform: uppercase; cursor: pointer; }',
    '@media print { .barra { display: none; } body { padding-top: 0; background: #fff;',
    '  -webkit-print-color-adjust: exact; print-color-adjust: exact; } }',
    '.hoja-m { -webkit-print-color-adjust: exact; print-color-adjust: exact; }',

    '.perfil-m { background: #404040; color: #ffffff; padding: 58px 52px; display: flex; flex-direction: column; justify-content: flex-start; }',
    '.perfil-m-cabecera { display: flex; align-items: baseline; justify-content: space-between;',
    '  border-bottom: 1px solid rgba(255, 255, 255, .6); padding-bottom: 12px; margin-bottom: 34px; }',
    '.perfil-m-titulo { margin: 0; font-size: 26px; font-weight: 400; letter-spacing: .12em; text-transform: uppercase; }',
    '.perfil-m-cuenta { font-size: 12px; opacity: .6; letter-spacing: .14em; }',
    '.perfil-m-obra p { margin: 0 0 26px; font-size: 32px; line-height: 1.62; }',
    '.perfil-m-subtitulo { margin: 54px 0 30px; font-size: 26px; font-weight: 400; letter-spacing: .12em; text-transform: uppercase; opacity: .85; border-top: 1px solid rgba(255, 255, 255, .25); padding-top: 34px; }',
    '.perfil-m-trayectoria { list-style: none; margin: 0; padding: 0; display: grid; gap: 22px; }',
    '.perfil-m-trayectoria li { display: grid; grid-template-columns: 96px 1fr; gap: 18px;',
    '  font-size: 23px; line-height: 1.5; }',
    '.tray-anio-m { font-size: 15px; letter-spacing: .12em; color: #ffffff; padding-top: 6px; }',
    '.tray-texto-m { color: #e8e8e8; }',

    /* índice vertical con miniaturas del tamaño del índice de PC */
    '.indice-m { background: #404040; color: #ffffff; padding: 60px 56px; }',
    '.indice-m-cabecera { display: flex; align-items: baseline; justify-content: space-between;',
    '  border-bottom: 1px solid rgba(255, 255, 255, .6); padding-bottom: 12px; }',
    '.indice-m-titulo { margin: 0; font-size: 26px; font-weight: 400; letter-spacing: .12em; text-transform: uppercase; }',
    '.indice-m-cuenta { font-size: 12px; opacity: .6; letter-spacing: .14em; }',
    '.indice-m-lista { list-style: none; margin: 26px 0 0; padding: 0; display: grid;',
    '  grid-template-columns: 1fr 1fr; grid-template-rows: repeat(8, 1fr); grid-auto-flow: column;',
    '  gap: 0 30px; }',
    '.indice-m-item { display: flex; align-items: center; gap: 16px; padding: 6px 0;',
    '  border-bottom: 1px solid rgba(255, 255, 255, .35); height: 200px; box-sizing: border-box; }',
    '.indice-m-mini { flex: 0 0 150px; width: 150px; height: 150px; background: #2b2b2b; overflow: hidden; }',
    '.indice-m-mini img { width: 150px; height: 150px; object-fit: cover; display: block; }',
    '.indice-m-texto { display: flex; align-items: baseline; justify-content: space-between; gap: 12px;',
    '  flex: 1; min-width: 0; }',
    '.indice-m-nombre { font-size: 14px; line-height: 1.35; flex: 1; min-width: 0; overflow: hidden;',
    '  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }',
    '.indice-m-pagina { font-size: 13px; flex: 0 0 auto; opacity: .75; }',

    '.hoja-m { width: 1080px; height: 1920px; margin: 0 auto; background: #404040; position: relative;',
    '  overflow: hidden; display: flex; flex-direction: column; page-break-after: always; }',
    '.hoja-m:last-child { page-break-after: auto; }',

    /* portada */
    '.portada-m { background: #232323; color: #fff; }',
    '.portada-m-foto { height: 1180px; overflow: hidden; background: #1a1a1a; }',
    '.portada-m-foto img { width: 100%; height: 100%; object-fit: cover; object-position: 35% 45%; display: block; }',
    '.portada-m-texto { flex: 1; display: flex; flex-direction: column; justify-content: center; padding: 0 76px; gap: 26px; }',
    '.portada-m-nombre { margin: 0; font-size: 66px; font-weight: 400; line-height: 1.1; letter-spacing: .05em; text-transform: uppercase; }',
    '.portada-m-obra { margin: 0; font-size: 44px; opacity: .92; }',
    '.portada-m-pie { margin: 0; font-size: 22px; opacity: .6; letter-spacing: .16em; text-transform: uppercase; }',

    /* hoja de obra: imagen arriba a todo el ancho, datos debajo,
       con la misma tipografía y los mismos grises que la hoja de PC */
    '.obra-m { position: relative; background: #404040; }',
    '.imagen-m { height: 1240px; background: #ececec; display: flex; align-items: center;',
    '  justify-content: center; padding: 50px; box-sizing: border-box; }',
    '.imagen-m img { max-width: 100%; max-height: 100%; width: auto; height: auto; display: block; }',
    '.sin-imagen-m { font-size: 13px; opacity: .5; }',
    '.info-m { flex: 1; background: #404040; color: #ffffff; padding: 96px 56px;',
    '  display: flex; flex-direction: column; box-sizing: border-box; }',
    '.serie-m { margin: 0; font-size: 10px; letter-spacing: .16em; text-transform: uppercase; opacity: .7; }',
    '.titulo-m { margin: 0; font-size: 31px; line-height: 1.12; font-weight: 400; }',
    '.ficha-m { margin: 10px 0 0; display: flex; flex-direction: column; }',
    '.fila-m { display: flex; justify-content: space-between; gap: 18px; padding: 16px 0;',
    '  border-top: 1px solid rgba(255, 255, 255, .35); font-size: 28px; line-height: 1.4; }',
    '.fila-m:first-child { border-top: 1px solid rgba(255, 255, 255, .6); }',
    '.fila-m dt { margin: 0; opacity: .7; letter-spacing: .1em; text-transform: uppercase; font-size: 20px; padding-top: 6px; }',
    '.fila-m dd { margin: 0; text-align: right; max-width: 62%; }',
    '.numero-m { position: absolute; right: 56px; bottom: 40px; margin: 0; font-size: 10px; opacity: .6; letter-spacing: .14em; }'
  ].join('\n');
}

function estilosDocumento() {
  return [
    '@page { size: 1920px 1080px; margin: 0; }',
    '* { box-sizing: border-box; }',
    'html, body { margin: 0; padding: 0; background: #bfbfbf; }',   /* gris claro detrás de las hojas */
    'body { font-family: "GFS Didot", Georgia, "Times New Roman", serif; color: #111; padding-top: 56px; }',
    '.barra { position: fixed; top: 0; left: 0; right: 0; height: 56px; z-index: 10; display: flex;',
    '  align-items: center; gap: 24px; padding: 0 24px; background: #111; color: #fff; font-size: 14px; }',
    '.barra-titulo { letter-spacing: .08em; text-transform: uppercase; }',
    '.barra-nota { opacity: .6; font-size: 12px; }',
    '.barra-boton { margin-left: 10px; padding: 10px 22px; background: #fff; color: #111; border: 0;',
    '.barra-boton:first-of-type { margin-left: auto; }',
    '.barra-boton-sec { background: transparent; color: #fff; border: 1px solid rgba(255,255,255,.5); }',
    '.barra-estado { margin-left: 12px; font-size: 12px; color: #fff; opacity: .85; }',
    '  font-family: inherit; font-size: 14px; letter-spacing: .1em; text-transform: uppercase; cursor: pointer; }',
    '.hoja { width: 1920px; height: 1080px; position: relative; overflow: hidden; background: #fff;',
    '  margin: 0 auto; display: flex; }',
    /* portada y presentación con el diseño de la página de inicio */
    '.portada { background: #343434; color: #fff; display: grid; grid-template-columns: 884px 1036px; }',
    '.portada-foto { grid-column: 1; background: #232323; overflow: hidden; }',
    '.portada-foto img { width: 100%; height: 100%; object-fit: cover; object-position: 35% 45%; display: block; }',
    '.portada-texto { grid-column: 2; background: #232323; padding: 0 96px; display: flex;',
    '  flex-direction: column; justify-content: center; gap: 22px; }',
    '.portada-nombre { margin: 0; font-size: 66px; font-weight: 400; line-height: 1.1;',
    '  letter-spacing: .05em; text-transform: uppercase; }',
    '.portada-obra { margin: 0; font-size: 40px; opacity: .92; }',
    '.portada-pie { margin: 26px 0 0; font-size: 19px; opacity: .6; letter-spacing: .16em; text-transform: uppercase; }',
    '.perfil-hoja { background: #343434; color: #fff; display: flex; align-items: center; justify-content: center; }',
    '.perfil-texto { width: 1920px; padding: 90px 0; display: flex; align-items: center; background: #232323; }',
    /* el corte entre columnas cae a un tercio del ancho de la hoja */
    '.perfil-columnas { display: grid; grid-template-columns: 640px 1280px; width: 100%; align-content: center; }',
    '.perfil-col { padding: 0; }',
    '.perfil-col-obra { padding: 0 40px 0 140px; text-align: left; }',   /* alineado con el índice */
    /* ligeramente más angosto que el tercio que ocupa la columna */
    '.perfil-col-obra p, .perfil-col-obra h2 { max-width: 460px; margin-left: 0; margin-right: auto; text-align: left; }',
    '.perfil-col-trayectoria { padding: 0 120px 0 64px; }',
    '.perfil-col h2 { margin: 0 0 14px; font-size: 15px; letter-spacing: .2em; text-transform: uppercase;',
    '  opacity: .45; font-weight: 400; }',
    '.perfil-col p { margin: 0 0 10px; font-size: 17px; line-height: 1.62; color: #e6e6e6; }',
    '.perfil-col p:last-child { margin-bottom: 0; }',
    '.perfil-col ul { margin: 0; padding: 0; list-style: none; }',
    '.perfil-col li { display: grid; grid-template-columns: 118px 1fr; gap: 14px; align-items: baseline;',
    '  font-size: 14.5px; line-height: 1.4; padding: 6px 0; border-top: 1px solid rgba(255, 255, 255, .16); color: #dcdcdc; }',
    '.tray-anio { color: #ffffff; white-space: nowrap; font-variant-numeric: tabular-nums; }',
    '.tray-texto { display: block; }',
    '.perfil-col li:first-child { border-top: none; padding-top: 0; }',
    /* 50 px de margen como mínimo a cada lado de la foto */
    '.obra-imagen { width: 1280px; height: 1080px; display: flex; align-items: center; justify-content: center;',
    '  background: #ececec; padding: 50px; box-sizing: border-box; }',
    '.obra-imagen img { max-width: 100%; max-height: 100%; width: auto; height: auto; display: block; }',
    '.obra-imagen .sin-imagen { font-size: 13px; opacity: .5; }',
    '.obra-info { width: 640px; height: 1080px; padding: 96px 56px; display: flex; flex-direction: column;',
    '  justify-content: center; gap: 30px; background: #404040; color: #ffffff; }',
    '.serie { margin: 0; font-size: 10px; letter-spacing: .16em; text-transform: uppercase; opacity: .7; }',
    '.titulo { margin: 0; font-size: 31px; line-height: 1.12; font-weight: 400; }',
    '.ficha { margin: 10px 0 0; display: flex; flex-direction: column; }',
    '.fila { display: flex; justify-content: space-between; gap: 18px; padding: 11px 0;',
    '  border-top: 1px solid rgba(255, 255, 255, .28); font-size: 14px; line-height: 1.5; }',
    '.fila:first-child { border-top: 1px solid rgba(255, 255, 255, .6); }',
    '.fila dt { margin: 0; opacity: .7; letter-spacing: .1em; text-transform: uppercase; font-size: 10px; padding-top: 3px; }',
    '.fila dd { margin: 0; text-align: right; max-width: 62%; }',
    '.numero { position: absolute; right: 42px; bottom: 26px; margin: 0; font-size: 10px; opacity: .6; letter-spacing: .14em; }',
    '.indice { flex-direction: column; padding: 84px 140px 70px; background: #404040; color: #ffffff; }',
    '.indice-cabecera { display: flex; align-items: baseline; justify-content: space-between;',
    '  border-bottom: 1px solid rgba(255, 255, 255, .6); padding-bottom: 12px; }',
    '.indice-cabecera h2 { margin: 0; font-size: 23px; font-weight: 400; letter-spacing: .05em; }',
    '.indice-numero { font-size: 10px; opacity: .6; letter-spacing: .1em; }',
    '.indice-lista { list-style: none; margin: 22px 0 0; padding: 0; display: grid;',
    '  grid-template-columns: 1fr 1fr; column-gap: 64px; align-content: start; }',
    '.indice-item { display: flex; align-items: center; gap: 18px; padding: 8px 0; height: 216px;',
    '  border-bottom: 1px solid rgba(255, 255, 255, .18); }',
    '.indice-mini { flex: 0 0 200px; width: 200px; height: 200px; background: #2b2b2b; overflow: hidden;',
    '  display: flex; align-items: center; justify-content: center; font-size: 20px; color: #999; }',
    '.indice-mini img { width: 200px; height: 200px; object-fit: cover; display: block; }',
    '.indice-texto { display: flex; align-items: baseline; gap: 8px; flex: 1; min-width: 0; }',
    '.indice-nombre { font-size: 13px; max-width: 72%; white-space: nowrap; overflow: hidden;',
    '  text-overflow: ellipsis; }',
    '.indice-puntos { flex: 1; border-bottom: 1px dotted rgba(255, 255, 255, .35); transform: translateY(-3px); }',
    '.indice-pagina { font-size: 12px; min-width: 22px; text-align: right; }',
    '.hoja + .hoja { margin-top: 24px; }',
    '@media print {',
    '  body { padding-top: 0; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }',
    '  .barra { display: none; }',
    '  .hoja, .hoja + .hoja { margin: 0; }',
    '  .hoja { break-after: page; page-break-after: always; }',
    '  .hoja:last-of-type { break-after: auto; page-break-after: auto; }',
    '}'
  ].join('\n');
}

function abrirDocumento(html) {
  var blob = new Blob([html], { type: 'text/html' });
  var url = URL.createObjectURL(blob);
  var ventana = window.open(url, '_blank');
  if (!ventana) {
    alert('El navegador bloqueó la pestaña. Permití las ventanas emergentes para ver el documento.');
  }
  setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
}

/* ---------- Aviso de posibles typos en el nombre del documento ----------

   Diccionario propio: palabras del sitio (títulos, series), vocabulario de
   pintura y palabras corrientes en español. Se compara sin tildes y se avisa
   cuando una palabra está a una sola letra de distancia de otra conocida. */

var VOCABULARIO_BASE = [
  /* lo que suele escribir en el nombre */
  'obra', 'obras', 'serie', 'series', 'coleccion', 'catalogo', 'seleccion',
  'exposicion', 'exposiciones', 'muestra', 'portafolio', 'documento', 'andres',
  'ramirez', 'ortiz', 'artista', 'galeria', 'museo', 'feria', 'bienal',
  /* pintura */
  'oleo', 'acrilico', 'tecnica', 'tecnica mixta', 'lienzo', 'canvas', 'tela',
  'madera', 'papel', 'carbon', 'grafito', 'acuarela', 'tinta', 'pigmento',
  'barniz', 'marco', 'bastidor', 'medidas', 'ancho', 'alto', 'centimetros',
  'pintura', 'dibujo', 'grabado', 'collage', 'instalacion', 'escultura',
  'disponible', 'vendido', 'vendida', 'reservado', 'precio', 'solicitud',
  /* meses y palabras de fecha */
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto',
  'setiembre', 'septiembre', 'octubre', 'noviembre', 'diciembre', 'ano', 'anos',
  /* corrientes en español */
  'sobre', 'entre', 'desde', 'hasta', 'para', 'por', 'con', 'sin', 'los', 'las',
  'del', 'una', 'uno', 'unos', 'unas', 'que', 'como', 'mas', 'muy', 'todo',
  'todos', 'todas', 'parte', 'nuevo', 'nueva', 'grande', 'pequeno', 'pequena',
  'azul', 'rojo', 'verde', 'amarillo', 'negro', 'blanco', 'gris', 'dorado',
  'plata', 'tierra', 'cielo', 'nube', 'nubes', 'atardecer', 'amanecer', 'noche',
  'dia', 'mar', 'playa', 'bosque', 'montana', 'ciudad', 'figura', 'retrato',
  'autorretrato', 'rostro', 'cuerpo', 'memoria', 'tiempo', 'luz', 'sombra',
  'color', 'textura', 'forma', 'espacio', 'silencio', 'paisaje', 'vestigio',
  'selfie', 'exploradores', 'reflexion', 'reflexiones', 'proceso', 'tema',
  'costa', 'rica', 'jose', 'san', 'temporal', 'salita', 'casa', 'estudio',
  'rambar', 'galeria nacional', 'talentum', 'abra', 'croma', 'vitrina', 'islita',
  'steinvorth', 'catalinas', 'museo de costa rica', 'ministerio', 'cultura'
];

var PALABRAS_NOMBRE = {
  'andres': 'Andrés',
  'andes': 'Andrés',
  'ramirez': 'Ramírez',
  'ortiz': 'Ortiz',
  'coleccion': 'Colección',
  'seleccion': 'Selección',
  'exposicion': 'Exposición',
  'exposiciones': 'Exposiciones',
  'catalogo': 'Catálogo',
  'galeria': 'Galería',
  'tecnica': 'Técnica',
  'oleo': 'Óleo',
  'acrilico': 'Acrílico',
  'carbon': 'Carbón',
  'ano': 'año',
  'anos': 'años',
  'mas': 'más',
  'dia': 'día',
  'dia': 'día',
  'reflexion': 'Reflexión',
  'reflexiones': 'Reflexiones',
  'pequeno': 'Pequeño',
  'pequena': 'Pequeña',
  'montana': 'Montaña',
  'jose': 'José',
  'temporal': 'Temporal',
  'nacional': 'Nacional'
};

/* Vocabulario vivo: lo que hay en el sitio + la base */
var VOCAB = {};

function normPalabra(txt) {
  return String(txt || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9ñ]/g, '');
}

function cargarVocabulario() {
  function sumar(frase, formaBuena) {
    String(frase || '').split(/\s+/).forEach(function (w) {
      var n = normPalabra(w);
      if (n.length > 1 && !VOCAB[n]) VOCAB[n] = formaBuena || w;
    });
  }

  VOCABULARIO_BASE.forEach(function (w) { sumar(w); });

  /* títulos y series del catálogo */
  (obrasExp || []).forEach(function (o) {
    sumar(o.titulo);
    var s = buscarSerie(o.serieId);
    if (s && s.tema) sumar(s.tema);
  });
  (cacheSeries || []).forEach(function (s) { if (s.tema) sumar(s.tema); });
}

/* Distancia de edición limitada a 1 (incluye letras intercambiadas) */
function aUnaLetra(a, b) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;

  var i = 0, j = 0, fallos = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++fallos > 1) return false;
    if (a.length > b.length) { i++; }
    else if (a.length < b.length) { j++; }
    else if (a[i + 1] === b[j]) { i++; }          /* letra de más en a */
    else if (a[i] === b[j + 1]) { j++; }          /* letra de más en b */
    else { i++; j++; }                            /* letra cambiada */
  }
  return true;
}

function parecidaConVocabulario(palabra) {
  var n = normPalabra(palabra);
  if (!n || n.length < 4) return null;
  if (VOCAB[n]) return null;
  if (/\d/.test(palabra)) return null;

  var mejor = null;
  var primera = n.charAt(0);
  for (var clave in VOCAB) {
    if (!VOCAB.hasOwnProperty(clave)) continue;
    if (Math.abs(clave.length - n.length) > 1) continue;
    if (clave.charAt(0) !== primera) continue;    /* casi siempre empieza igual */
    if (!aUnaLetra(n, clave)) continue;
    /* manda la palabra del mismo largo: «Nubse» → «Nubes», no «Nube» */
    if (!mejor || clave.length === n.length) {
      mejor = VOCAB[clave];
      if (clave.length === n.length) break;
    }
  }
  return mejor;
}

/* Devuelve el nombre corregido, o null si no hay nada que avisar */
function revisarNombrePDF(valor) {
  var original = String(valor || '');
  if (!original.trim()) return null;

  if (!Object.keys(VOCAB).length) cargarVocabulario();

  /* espacios de más y palabras repetidas seguidas */
  var limpio = original.replace(/\s+/g, ' ').trim();
  limpio = limpio.replace(/\b(\p{L}+)( \1\b)+/giu, '$1');

  limpio = limpio.split(' ').map(function (palabra) {
    var limpia = palabra.replace(/[.,;:!?¡¿"']/g, '');
    var clave = normPalabra(limpia);
    if (!clave) return palabra;

    /* tilde o forma conocida */
    var buena = PALABRAS_NOMBRE[clave];
    if (buena && clave === normPalabra(buena) && limpia !== buena) {
      if (limpia === limpia.toUpperCase() && limpia.length > 2) return buena.toUpperCase();
      return buena.charAt(0).toUpperCase() === limpia.charAt(0)
        ? buena.charAt(0).toUpperCase() + buena.slice(1)
        : buena;
    }

    /* una letra de diferencia con una palabra del sitio: casi seguro un typo */
    var parecida = parecidaConVocabulario(limpia);
    if (parecida) {
      /* recupera la tilde si la conocemos */
      parecida = PALABRAS_NOMBRE[normPalabra(parecida)] || parecida;
      if (limpia.charAt(0) === limpia.charAt(0).toUpperCase()) {
        return parecida.charAt(0).toUpperCase() + parecida.slice(1);
      }
      return parecida;
    }

    return palabra;
  }).join(' ');

  if (limpio === original) return null;
  return limpio.charAt(0).toUpperCase() + limpio.slice(1);
}

function revisarNombre(valor) {
  var aviso = document.getElementById('modal-nombre-aviso');
  if (!aviso) return;

  var sugerencia = revisarNombrePDF(valor);
  if (!sugerencia) {
    aviso.hidden = true;
    aviso.innerHTML = '';
    return;
  }

  aviso.hidden = false;
  aviso.innerHTML = '¿Quisiste decir «' + escaparHTML(sugerencia) + '»? ' +
    '<button type="button" class="aviso-usar" id="aviso-usar">Usar esa versión</button>';

  var btn = document.getElementById('aviso-usar');
  if (btn) {
    btn.addEventListener('click', function () {
      var campo = document.getElementById('campo-nombre');
      campo.value = sugerencia;
      revisarNombre(sugerencia);
      campo.focus();
    });
  }
}

/* Desde el teléfono el formulario solo ofrece la hoja vertical y el inglés.
   Va aquí, fuera del arranque con sesión, para que no dependa de nada más. */
document.addEventListener('DOMContentLoaded', function () {
  if (!esTelefono()) return;
  document.querySelectorAll('.opcion-formato').forEach(function (b) {
    if (b.getAttribute('data-formato') === 'pc') b.style.display = 'none';
  });
  elegirFormato('movil');
});
