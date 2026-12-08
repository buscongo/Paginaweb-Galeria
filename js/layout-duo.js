/* Inicio con dos laterales: es el diseño definitivo.
   - Desde 1000 px: hero a todo el ancho, laterales de obra nueva/proceso y
     estudios, galería al centro y pie a las tres columnas.
   - Por debajo de 1000 px: hero al 50 % de la altura con el texto a la
     derecha y sin degradé, la barra de filtros debajo y una sola columna a la
     izquierda (nueva obra, proceso y estudios) con su propio scroll.
   Al cruzar los 1000 px en cualquier dirección se recarga la página, para que
   el diseño se rehaga bien y no se quede en el layout anterior. */
(function () {
  'use strict';

  var CORTE = 1000;

  function modoActual() {
    return window.innerWidth < CORTE ? 'compacto' : 'duo';
  }

  var modo = modoActual();

  /* El aviso de cambio de tamaño se registra siempre, antes de cualquier
     salida temprana: era la razón por la que al agrandar la ventana el inicio
     se quedaba en el diseño clásico. */
  window.addEventListener('resize', function () {
    var nuevo = modoActual();
    if (nuevo !== modo) {
      modo = nuevo;
      location.reload();
    }
  });

  var cuerpo = document.querySelector('.home-cuerpo');
  var franja = document.querySelector('.franja-todas');
  var perfil = document.querySelector('.home-perfil');
  var filtros = document.getElementById('filtros-galeria');
  var izq = document.getElementById('obra-lateral');
  var estudios = document.getElementById('bloque-estudios');
  if (!cuerpo || !franja || !perfil) return;

  var compacto = modo === 'compacto';

  document.body.classList.add('layout-duo');
  if (compacto) document.body.classList.add('duo-compacto');
  document.documentElement.style.overflowX = 'clip';   /* el hero sobresale: sin scroll lateral */

  var marco = document.createElement('div');
  marco.className = 'duo-marco' + (compacto ? ' duo-compacto' : '');
  var centro = document.createElement('div');
  centro.className = 'duo-centro';
  marco.appendChild(centro);

  if (compacto) {
    /* una sola columna a la izquierda con los tres bloques */
    var unico = document.createElement('aside');
    unico.className = 'obra-lateral duo-unico';
    unico.setAttribute('aria-label', 'Obra nueva, obras en proceso y estudios');
    var pegUnico = document.createElement('div');
    pegUnico.className = 'obra-lateral-pegajoso';
    unico.appendChild(pegUnico);

    var origen = izq ? izq.querySelector('.obra-lateral-pegajoso') : null;
    if (origen) {
      while (origen.firstChild) pegUnico.appendChild(origen.firstChild);
    }
    if (estudios) {
      var cajaEstudios = document.createElement('div');
      cajaEstudios.className = 'lateral-proceso';
      cajaEstudios.appendChild(estudios);
      pegUnico.appendChild(cajaEstudios);
    }
    marco.appendChild(unico);

    /* la barra de filtros pasa a una franja propia, debajo del hero */
    if (filtros) {
      var filaFiltros = document.createElement('div');
      filaFiltros.className = 'duo-filtros';
      filaFiltros.appendChild(filtros);
      marco.appendChild(filaFiltros);
    }
  } else {
    /* lateral izquierdo: se saca del cuerpo de la galería */
    if (izq) marco.appendChild(izq);

    /* lateral derecho: estudios y bocetos */
    var der = document.createElement('aside');
    der.id = 'lateral-der';
    der.className = 'obra-lateral lateral-der';
    der.setAttribute('aria-label', 'Estudios y bocetos');
    var pegajosoDer = document.createElement('div');
    pegajosoDer.className = 'obra-lateral-pegajoso';
    der.appendChild(pegajosoDer);
    if (estudios) pegajosoDer.appendChild(estudios);
    marco.appendChild(der);
  }

  /* el marco ocupa el lugar que tenía el retrato */
  perfil.parentNode.insertBefore(marco, perfil);

  /* el retrato va arriba, a lo ancho de las columnas */
  marco.insertBefore(perfil, centro);

  /* columna central: filtros y galería */
  centro.appendChild(franja);

  /* Trayectoria y contacto: pie a lo ancho de las tres columnas */
  var pie = cuerpo.querySelector('.pie-pagina');
  if (pie) {
    pie.classList.add('pie-duo');
    marco.appendChild(pie);
  }

  if (compacto) return;   /* en compacto el nombre sigue dentro del bloque de texto */

  /* el nombre sale del bloque de texto y queda solo, a la izquierda del hero */
  var nombre = document.querySelector('.duo-marco > .home-perfil .perfil-nombre');
  if (nombre) perfil.appendChild(nombre);

  /* el degradé del hero se mide con la columna de las tres columnas: la foto
     queda opaca justo de borde a borde y se disuelve en los márgenes */
  function medirBordes() {
    var rHero = perfil.getBoundingClientRect();
    var rMarco = marco.getBoundingClientRect();
    perfil.style.setProperty('--borde-izq', Math.max(0, Math.round(rMarco.left - rHero.left)) + 'px');
    perfil.style.setProperty('--borde-der', Math.max(0, Math.round(rHero.right - rMarco.right)) + 'px');
  }
  medirBordes();
  window.addEventListener('resize', medirBordes);
})();
