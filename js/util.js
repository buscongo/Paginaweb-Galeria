/* util.js — ayudas compartidas por todas las pantallas.
   Acá vive lo que antes estaba copiado en varios archivos (capitalizar,
   escaparHTML y el tamaño de la obra). Si cambia una regla, cambia en un solo
   lugar. Se carga antes que el resto de los scripts. */
(function () {
  'use strict';

  /* Primera letra en mayúscula, sin tocar el resto */
  function capitalizar(txt) {
    var t = String(txt == null ? '' : txt);
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  }

  /* Texto seguro para meter dentro de HTML */
  function escaparHTML(texto) {
    return String(texto == null ? '' : texto)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* «pequeño», «mediano» o «grande» según la suma de ancho y alto (cm) */
  function tamanoObra(o) {
    var a = Number(o && o.ancho) || 0;
    var b = Number(o && o.alto) || 0;
    if (!a || !b) return '';
    var p = a + b;
    if (p <= 75) return 'pequeño';
    if (p <= 178) return 'mediano';
    return 'grande';
  }

  /* Texto de la medida: «150 × 190 cm» */
  function textoTamanoObra(o) {
    var a = Number(o && o.ancho) || 0;
    var b = Number(o && o.alto) || 0;
    if (!a || !b) return '';
    return a + ' × ' + b + ' cm';
  }

  /* Saca acentos y pasa a minúsculas, para comparar textos */
  function normalizarTexto(txt) {
    return String(txt || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  }

  window.Util = {
    capitalizar: capitalizar,
    escaparHTML: escaparHTML,
    tamanoObra: tamanoObra,
    textoTamanoObra: textoTamanoObra,
    normalizarTexto: normalizarTexto
  };
})();
