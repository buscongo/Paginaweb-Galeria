/* Variante de prueba del inicio: dos laterales.
   Se activa añadiendo ?layout=duo a la dirección (y ?layout=clasico para
   volver). La elección se recuerda en esta pestaña. Sin el parámetro, el
   inicio queda exactamente como estaba. */
(function () {
  'use strict';
  var pedido = new URLSearchParams(location.search).get('layout');
  if (pedido === 'duo') sessionStorage.setItem('layout-duo', '1');
  else if (pedido === 'clasico') sessionStorage.removeItem('layout-duo');
  if (sessionStorage.getItem('layout-duo') !== '1') return;

  var cuerpo = document.querySelector('.home-cuerpo');
  var franja = document.querySelector('.franja-todas');
  var estudios = document.getElementById('bloque-estudios');
  if (!cuerpo || !franja || !estudios) return;

  var ancho = window.matchMedia('(min-width: 1400px)');
  var aside = null, pegajoso = null, origen = estudios.parentNode;

  function montar() {
    if (aside) return;
    aside = document.createElement('aside');
    aside.id = 'lateral-der';
    aside.className = 'obra-lateral lateral-der';
    aside.setAttribute('aria-label', 'Estudios y bocetos');
    pegajoso = document.createElement('div');
    pegajoso.className = 'obra-lateral-pegajoso';
    aside.appendChild(pegajoso);
    cuerpo.insertBefore(aside, cuerpo.querySelector('.pie-pagina'));
    pegajoso.appendChild(estudios);
  }

  function desmontar() {
    if (!aside) return;
    origen.appendChild(estudios);
    aside.remove();
    aside = null; pegajoso = null;
  }

  function aplicar() {
    var cabe = ancho.matches;
    document.body.classList.toggle('layout-duo', cabe);
    cuerpo.classList.toggle('duo', cabe);
    franja.classList.toggle('duo-ancha', cabe);
    if (cabe) montar(); else desmontar();
  }

  aplicar();
  if (ancho.addEventListener) ancho.addEventListener('change', aplicar);
})();
