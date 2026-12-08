/* Variante de prueba del inicio: dos laterales.
   Se activa añadiendo ?layout=duo a la dirección y se desactiva con
   ?layout=clasico. Sin el parámetro el inicio queda exactamente como estaba:
   esta variante solo reordena el DOM en memoria, no toca los archivos.

   Con ?layout=duo:
   - Izquierda: obra nueva y obras en proceso.
   - Derecha: estudios y bocetos.
   - Los dos arrancan a la altura del retrato y terminan donde termina la
     galería, dejando el espacio del pie.
   - La barra de filtros y la de series quedan dentro de la columna central,
     la de series debajo de los filtros y con el mismo ancho. */
(function () {
  'use strict';

  var pedido = new URLSearchParams(location.search).get('layout');
  if (pedido === 'duo') sessionStorage.setItem('layout-duo', '1');
  else if (pedido === 'clasico') sessionStorage.removeItem('layout-duo');
  if (sessionStorage.getItem('layout-duo') !== '1') return;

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

  /* al cambiar de ancho de ventana se recarga para no dejar el marco a medias */
  if (ancho.addEventListener) {
    ancho.addEventListener('change', function () { location.reload(); });
  }
})();
