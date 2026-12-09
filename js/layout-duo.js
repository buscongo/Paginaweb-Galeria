/* Inicio con dos laterales: es el diseño de escritorio.
   - Desde 1200 px: hero a todo el ancho, laterales de obra nueva/proceso y
     estudios, galería al centro y pie a las tres columnas.
   - Por debajo de 1200 px no se monta nada: la portada es la de móvil, con las
     dos cajas (Nueva Obra y Estudios y bocetos) arriba, la barra de filtros y
     la galería debajo.
   Al cruzar los 1200 px en cualquier dirección se recarga la página, para que
   el diseño se rehaga bien y no se quede con el anterior. */
(function () {
  'use strict';

  var CORTE_DUO = 1200;
  /* Se mide igual que el CSS: clientWidth no cuenta la barra de desplazamiento.
     Con innerWidth no coincidían y el diseño se montaba cuando el CSS todavía
     decía móvil, con lo que la página llegaba a recargarse en bucle. */
  function esDuo() { return document.documentElement.clientWidth >= CORTE_DUO; }

  var duo = esDuo();

  /* El aviso de cambio de tamaño se registra siempre, antes de cualquier
     salida temprana: era la razón por la que al agrandar la ventana el inicio
     se quedaba en el diseño clásico. */
  var temporizador = null;
  window.addEventListener('resize', function () {
    clearTimeout(temporizador);
    temporizador = setTimeout(function () {
      if (esDuo() !== duo) { duo = esDuo(); location.reload(); }
    }, 250);
  });

  if (!duo) return;   /* portada de móvil: no se toca el HTML */

  var cuerpo = document.querySelector('.home-cuerpo');
  var franja = document.querySelector('.franja-todas');
  var perfil = document.querySelector('.home-perfil');
  var izq = document.getElementById('obra-lateral');
  var estudios = document.getElementById('bloque-estudios');
  if (!cuerpo || !franja || !perfil) return;

  document.body.classList.add('layout-duo');
  document.documentElement.style.overflowX = 'clip';   /* el hero sobresale: sin scroll lateral */

  var marco = document.createElement('div');
  marco.className = 'duo-marco';
  var centro = document.createElement('div');
  centro.className = 'duo-centro';
  marco.appendChild(centro);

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

  /* el nombre sale del bloque de texto y queda solo, a la izquierda del hero */
  var nombre = document.querySelector('.duo-marco > .home-perfil .perfil-nombre');
  if (nombre) perfil.appendChild(nombre);
})();
