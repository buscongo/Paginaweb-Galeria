/* Inicio con dos laterales: es el diseño definitivo.
   - Hero como franja aparte, arriba, a todo el ancho.
   - Laterales con obra nueva/proceso y estudios; galería en el centro.
   - Trayectoria y contacto como pie de las tres columnas.
   En pantallas angostas se queda la versión apilada.

   Con este diseño:
   - Izquierda: obra nueva y obras en proceso.
   - Derecha: estudios y bocetos.
   - Los dos arrancan a la altura del retrato y terminan donde termina la
     galería, dejando el espacio del pie.
   - La barra de filtros y la de series quedan dentro de la columna central,
     la de series debajo de los filtros y con el mismo ancho. */
(function () {
  'use strict';

  var ancho = window.matchMedia('(min-width: 1400px)');
  if (!ancho.matches) return;   /* en pantallas angostas se queda el diseño actual */

  var cuerpo = document.querySelector('.home-cuerpo');
  var franja = document.querySelector('.franja-todas');
  var perfil = document.querySelector('.home-perfil');
  var tabs = document.getElementById('series-tabs');
  var filtros = document.getElementById('filtros-galeria');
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

  /* el retrato va arriba, a lo ancho de las tres columnas */
  marco.insertBefore(perfil, centro);

  /* columna central: filtros, galería y pie */
  centro.appendChild(franja);
  if (tabs && filtros) franja.insertBefore(tabs, filtros.nextSibling);

  /* Trayectoria y contacto: pie a lo ancho de las tres columnas */
  var pie = cuerpo.querySelector('.pie-pagina');
  if (pie) {
    pie.classList.add('pie-duo');
    marco.appendChild(pie);
  }

  /* el nombre sale del bloque de texto y queda solo, a la izquierda del hero */
  var nombre = document.querySelector('.duo-marco > .home-perfil .perfil-nombre');
  if (nombre) perfil.appendChild(nombre);

  /* el nombre del hero se mide con el ancho de la columna central */
  function medirColumna() {
    var ancho = franja.getBoundingClientRect().width;
    perfil.style.setProperty('--col-central', Math.round(ancho) + 'px');
  }
  medirColumna();
  window.addEventListener('resize', medirColumna);

  /* al cambiar de ancho de ventana se recarga para no dejar el marco a medias */
  if (ancho.addEventListener) {
    ancho.addEventListener('change', function () { location.reload(); });
  }
})();
