/* filtros-multi.js — una sola barra de filtros con casillas para todo el sitio.
   Cuatro filtros (serie, año, disponibilidad y tamaño) y se pueden combinar
   varios a la vez y varias opciones dentro de cada uno. En móvil se abre con
   el botón «Filtrar» y el panel se queda abierto mientras se eligen opciones. */

var FILTROS_TAMANOS = ['pequeño', 'mediano', 'grande'];
var FILTROS_TAMANOS_ES = { 'pequeño': 'Pequeño', 'mediano': 'Mediano', 'grande': 'Grande' };

function filtrosSeriesOrdenadas(series, obras) {
  var usadas = {};
  (obras || []).forEach(function (o) { if (o && o.serieId) usadas[o.serieId] = true; });
  var lista = (series || []).filter(function (s) { return s && usadas[s.id]; });
  if (!lista.length) lista = (series || []).slice();
  return lista;
}

function capitalizarFiltro(txt) {
  var t = String(txt == null ? '' : txt);
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

/* Crea la barra dentro del contenedor y devuelve un controlador */
function crearBarraFiltros(contenedor, opciones) {
  if (!contenedor) return null;
  var opt = opciones || {};
  var alCambiar = typeof opt.alCambiar === 'function' ? opt.alCambiar : function () {};
  var obras = opt.obras || [];
  var series = opt.series || [];
  var idBase = 'fm' + Math.random().toString(36).slice(2, 7);
  var campos = opt.campos || ['serie', 'ano', 'disponibilidad', 'tamano'];
  /* Opciones que no son series pero se filtran junto a ellas (admin) */
  var extras = opt.seriesExtra || [];
  var valor = { serie: [], ano: [], disponible: [], tamano: [] };

  contenedor.classList.add('filtros-barra');
  contenedor.innerHTML =
    '<button type="button" class="filtros-toggle" aria-expanded="false">Filtrar</button>' +
    '<div class="filtros-selects">' +
      (campos.indexOf('serie') >= 0 ? campo('serie', 'Serie', 'Todas las series') : '') +
      (campos.indexOf('ano') >= 0 ? campo('ano', 'Año', 'Todos los años') : '') +
      (campos.indexOf('disponibilidad') >= 0 ? campo('disponibilidad', 'Disponibilidad', 'Ambos') : '') +
      (campos.indexOf('tamano') >= 0 ? campo('tamano', 'Tamaño', 'Todos los tamaños') : '') +
    '</div>' +
    '<div class="filtros-acciones">' +
      '<button type="button" class="btn btn-cancelar" data-limpiar>Limpiar filtros</button>' +
    '</div>';

  function campo(clave, etiqueta, vacio) {
    return '<div class="filtro-campo">' +
      '<span class="filtro-etiqueta">' + etiqueta + '</span>' +
      '<div class="filtro-multi" data-filtro="' + clave + '">' +
        '<button type="button" class="filtro-multi-btn" aria-expanded="false">' + vacio + '</button>' +
        '<div class="filtro-multi-panel" hidden></div>' +
      '</div>' +
    '</div>';
  }

  var panelGeneral = contenedor.querySelector('.filtros-selects');
  var botonGeneral = contenedor.querySelector('.filtros-toggle');

  pintarOpciones();

  function cajaDe(clave) { return contenedor.querySelector('[data-filtro="' + clave + '"]'); }

  function pintarOpciones() {
    var cajaSerie = cajaDe('serie');
    if (cajaSerie) {
      cajaSerie.querySelector('.filtro-multi-panel').innerHTML =
        (filtrosSeriesOrdenadas(series, obras).map(function (s) {
          return '<label class="multi-opcion"><input type="checkbox" value="' + escaparHTML(s.id) + '">' +
            '<span>' + escaparHTML(capitalizarFiltro(s.tema)) + '</span></label>';
        }).join('') +
        extras.map(function (e) {
          return '<label class="multi-opcion"><input type="checkbox" value="' + escaparHTML(e.valor) + '">' +
            '<span>' + escaparHTML(e.texto) + '</span></label>';
        }).join('')) || '<span class="multi-vacio">Sin series</span>';
    }

    var cajaAno = cajaDe('ano');
    if (cajaAno) {
      var anos = {};
      obras.forEach(function (o) { if (o && Number(o.anio) > 0) anos[o.anio] = true; });
      cajaAno.querySelector('.filtro-multi-panel').innerHTML =
        Object.keys(anos).sort(function (a, b) { return Number(b) - Number(a); }).map(function (a) {
          return '<label class="multi-opcion"><input type="checkbox" value="' + escaparHTML(a) + '">' +
            '<span>' + escaparHTML(a) + '</span></label>';
        }).join('') || '<span class="multi-vacio">Sin años</span>';
    }

    var cajaDisp = cajaDe('disponibilidad');
    if (cajaDisp) {
      cajaDisp.querySelector('.filtro-multi-panel').innerHTML =
        '<label class="multi-opcion"><input type="checkbox" value="true"><span>Disponible</span></label>' +
        '<label class="multi-opcion"><input type="checkbox" value="false"><span>Vendido</span></label>';
    }

    var cajaTam = cajaDe('tamano');
    if (cajaTam) {
      cajaTam.querySelector('.filtro-multi-panel').innerHTML =
        FILTROS_TAMANOS.map(function (tam) {
          return '<label class="multi-opcion"><input type="checkbox" value="' + tam + '">' +
            '<span>' + FILTROS_TAMANOS_ES[tam] + '</span></label>';
        }).join('');
    }
  }

  function valoresDe(clave) {
    var caja = cajaDe(clave);
    if (!caja) return [];
    return Array.prototype.slice.call(caja.querySelectorAll('input:checked')).map(function (i) { return i.value; });
  }

  function textosDe(clave) {
    var caja = cajaDe(clave);
    if (!caja) return [];
    return Array.prototype.slice.call(caja.querySelectorAll('input:checked')).map(function (i) {
      var s = i.parentElement.querySelector('span');
      return s ? s.textContent : i.value;
    });
  }

  function rotulo(clave, vacio, singular) {
    var caja = cajaDe(clave);
    if (!caja) return;
    var b = caja.querySelector('.filtro-multi-btn');
    var lista = textosDe(clave);
    b.textContent = !lista.length ? vacio : (lista.length === 1 ? lista[0] : lista.length + ' ' + singular);
  }

  function leer() {
    valor.serie = valoresDe('serie');
    valor.ano = valoresDe('ano');
    valor.disponible = valoresDe('disponibilidad');
    valor.tamano = valoresDe('tamano');
    rotulo('serie', 'Todas las series', 'series');
    rotulo('ano', 'Todos los años', 'años');
    rotulo('disponibilidad', 'Ambos', 'estados');
    rotulo('tamano', 'Todos los tamaños', 'tamaños');
    alCambiar(valor);
  }

  function cerrarPaneles() {
    contenedor.querySelectorAll('.filtro-multi').forEach(function (caja) {
      var p = caja.querySelector('.filtro-multi-panel');
      var b = caja.querySelector('.filtro-multi-btn');
      if (p) p.hidden = true;
      if (b) b.setAttribute('aria-expanded', 'false');
      caja.classList.remove('abierto');
    });
  }

  contenedor.querySelectorAll('.filtro-multi').forEach(function (caja) {
    var boton = caja.querySelector('.filtro-multi-btn');
    var panel = caja.querySelector('.filtro-multi-panel');
    boton.addEventListener('click', function (e) {
      e.stopPropagation();
      var abierto = !panel.hidden;
      cerrarPaneles();
      if (!abierto) {
        panel.hidden = false;
        boton.setAttribute('aria-expanded', 'true');
        caja.classList.add('abierto');
      }
    });
    panel.addEventListener('click', function (e) { e.stopPropagation(); });
    panel.addEventListener('change', leer);
  });

  botonGeneral.addEventListener('click', function () {
    var abierto = panelGeneral.classList.toggle('abierto');
    botonGeneral.setAttribute('aria-expanded', abierto ? 'true' : 'false');
  });

  var limpiarBtn = contenedor.querySelector('[data-limpiar]');
  if (limpiarBtn) {
    limpiarBtn.addEventListener('click', function () {
      contenedor.querySelectorAll('.filtro-multi-panel input').forEach(function (i) { i.checked = false; });
      cerrarPaneles();
      leer();
    });
  }

  document.addEventListener('click', function (e) {
    if (!contenedor.contains(e.target)) cerrarPaneles();
  });

  /* Vuelve a dejar marcadas las casillas de una selección guardada */
  function aplicar(v) {
    if (!v) return;
    Object.keys(v).forEach(function (clave) {
      var caja = cajaDe(clave);
      if (!caja) return;
      var lista = v[clave] || [];
      caja.querySelectorAll('input').forEach(function (i) {
        i.checked = lista.indexOf(i.value) !== -1;
      });
    });
    leer();
  }

  var control = {
    valor: function () { return valor; },
    aplicar: aplicar,
    limpiar: function () {
      contenedor.querySelectorAll('.filtro-multi-panel input').forEach(function (i) { i.checked = false; });
      leer();
    },
    refrescar: function (nuevasObras, nuevasSeries) {
      obras = nuevasObras || obras;
      series = nuevasSeries || series;
      pintarOpciones();
      cerrarPaneles();
      leer();
    }
  };
  contenedor.__control = control;
  return control;
}

/* Aplica los filtros a una lista de obras */
function aplicarFiltrosObras(obras, f) {
  var filtro = f || { serie: [], ano: [], disponible: [], tamano: [] };
  return (obras || []).filter(function (o) {
    if (!o) return false;
    if (filtro.serie && filtro.serie.length) {
      var deSerie = filtro.serie.some(function (v) { return v.indexOf('__') !== 0 && v === o.serieId; });
      if (!deSerie) {
        var esEstu = (o.tipo === 'estudio' || o.tipo === 'boceto');
        var enProc = (typeof esObraEnProceso === 'function') ? esObraEnProceso(o) : false;
        if (!(filtro.serie.indexOf('__estudios') !== -1 && esEstu) &&
            !(filtro.serie.indexOf('__proceso') !== -1 && enProc)) return false;
      }
    }
    if (filtro.ano && filtro.ano.length && filtro.ano.indexOf(String(o.anio)) === -1) return false;
    if (filtro.disponible && filtro.disponible.length) {
      var d = o.disponible ? 'true' : 'false';
      if (filtro.disponible.indexOf(d) === -1) return false;
    }
    if (filtro.tamano && filtro.tamano.length) {
      var tam = (typeof tamanoObra === 'function') ? tamanoObra(o) : '';
      if (filtro.tamano.indexOf(tam) === -1) return false;
    }
    return true;
  });
}

function hayFiltrosActivos(f) {
  if (!f) return false;
  return (f.serie || []).length + (f.ano || []).length + (f.disponible || []).length + (f.tamano || []).length > 0;
}
