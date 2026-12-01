/* subir.js — Alta de una obra, un estudio o un boceto. */

document.addEventListener('DOMContentLoaded', function () {
  MODO = 'admin';
  var params = new URLSearchParams(window.location.search);
  var tipo = params.get('tipo') === 'boceto' ? 'boceto' : (params.get('tipo') === 'estudio' ? 'estudio' : 'obra');

  protegerAdmin(async function () {
    try { await aplicarIdioma(); } catch (e) {}
    var cont = document.getElementById('form-obra');
    if (tipo === 'obra') {
      await FormObra.montar(cont, { modo: 'nuevo' });
    } else {
      FormEstudio.montar(cont, { tipo: tipo });
    }
  });
});
