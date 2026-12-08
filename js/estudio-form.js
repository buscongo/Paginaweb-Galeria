/* estudio-form.js — Formulario corto para subir un estudio o un boceto.
   Una sola imagen y todo lo demás opcional: está pensado para subir desde el teléfono. */
(function () {
  var estado = { imagen: null, guardando: false, tipo: 'estudio' };

  var ETIQUETAS = {
    estudio: { titulo: 'Subir estudio', singular: 'estudio', plural: 'estudios' },
    boceto: { titulo: 'Subir boceto', singular: 'boceto', plural: 'bocetos' }
  };

  function es() { return ETIQUETAS[estado.tipo] || ETIQUETAS.estudio; }

  function html() {
    return '<form id="form-estudio" class="form-obra form-estudio" novalidate>' +
      '<div class="form-col">' +
        '<label class="campo">Tipo' +
          '<select name="tipo">' +
            '<option value="estudio">Estudio</option>' +
            '<option value="boceto">Boceto</option>' +
          '</select>' +
        '</label>' +
        '<label class="campo">Título (opcional)' +
          '<input type="text" name="titulo" placeholder="Si lo dejás vacío, se ve solo la imagen">' +
        '</label>' +
        '<label class="campo">Técnica y materiales' +
          '<input type="text" name="tecnica" list="lista-materiales-estudio" autocomplete="off" placeholder="Elegí una de la lista o escribí una nueva">' +
          '<datalist id="lista-materiales-estudio"></datalist>' +
        '</label>' +
        '<label class="campo">Descripción' +
          '<textarea name="descripcion" rows="3" placeholder="Opcional"></textarea>' +
        '</label>' +
        '<label class="campo">Área de estudio' +
          '<input type="text" name="areaEstudio" placeholder="Opcional">' +
        '</label>' +
      '</div>' +
      '<div class="form-col">' +
        '<h3 class="form-subtitulo">Imagen</h3>' +
        '<p class="form-ayuda">Una sola foto. Se guarda en tres tamaños.</p>' +
        '<input type="file" accept="image/*" id="input-estudio">' +
        '<div id="preview-estudio" class="preview"></div>' +
      '</div>' +
      '<div class="form-acciones">' +
        '<button type="submit" class="btn btn-primario" id="btn-guardar-estudio">Guardar</button>' +
        '<a href="admin.html" class="btn btn-cancelar">Cancelar</a>' +
        '<span class="form-estado" id="form-estado-estudio"></span>' +
      '</div>' +
    '</form>';
  }

  function meter(txt) {
    var el = document.getElementById('form-estado-estudio');
    if (el) el.textContent = txt || '';
  }

  function pintar() {
    var cont = document.getElementById('preview-estudio');
    if (!cont) return;
    if (!estado.imagen) {
      cont.innerHTML = '<p class="form-ayuda">Sin imagen.</p>';
      return;
    }
    cont.innerHTML = '<div class="preview-item"><img id="preview-estudio-img" alt="Estudio"></div>';
    document.getElementById('preview-estudio-img').src = URL.createObjectURL(estado.imagen);
  }

  function montar(contenedor, opciones) {
    estado.tipo = (opciones && opciones.tipo === 'boceto') ? 'boceto' : 'estudio';
    estado.imagen = null;
    contenedor.innerHTML = html();

    /* materiales ya usados, para el desplegable */
    if (window.fetch) {
      fetch('/api/opciones', { credentials: 'same-origin' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) {
          var lista = document.getElementById('lista-materiales-estudio');
          if (!lista || !d || !d.materiales) return;
          lista.innerHTML = d.materiales.map(function (m) {
            return '<option value="' + String(m).replace(/"/g, '&quot;') + '"></option>';
          }).join('');
        })
        .catch(function () {});
    }

    var h1 = document.querySelector('.admin-header h1');
    if (h1) h1.textContent = es().titulo;
    document.title = es().titulo + ' — Andrés Ramírez Ortiz';

    document.getElementById('input-estudio').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      estado.imagen = f;
      pintar();
    });

    pintar();

    document.getElementById('form-estudio').addEventListener('submit', function (e) {
      e.preventDefault();
      guardar();
    });
  }

  async function guardar() {
    if (estado.guardando) return;
    var titulo = (document.querySelector('#form-estudio [name="titulo"]') || {}).value || '';
    titulo = titulo.trim();   /* el título es opcional: sin título se ve sólo la imagen */
    if (!estado.imagen) { alert('Falta la imagen.'); return; }

    estado.guardando = true;
    var btn = document.getElementById('btn-guardar-estudio');
    if (btn) btn.disabled = true;

    try {
      var id = generarId();
      var base = 'estudio-' + id.slice(-5);

      meter('Subiendo imagen…');
      var subida = await subirFotoAPI(base, '', await generarTresTamanos(estado.imagen));
      if (subida.error) throw new Error(subida.error);

      var tipoElegido = ((document.querySelector('#form-estudio [name="tipo"]') || {}).value || estado.tipo);
      var item = {
        id: id,
        titulo: titulo,
        tipo: (tipoElegido === 'boceto') ? 'boceto' : 'estudio',
        tecnica: ((document.querySelector('#form-estudio [name="tecnica"]') || {}).value || '').trim(),
        materiales: '',
        descripcion: ((document.querySelector('#form-estudio [name="descripcion"]') || {}).value || '').trim(),
        areaEstudio: ((document.querySelector('#form-estudio [name="areaEstudio"]') || {}).value || '').trim(),
        imagen: subida.thumb,
        imagenMedium: subida.medium,
        imagenHD: subida.hd,
        serieId: '',
        estado: 'terminada',
        disponible: false,
        fechaRegistro: fechaHoyStr(),
        detalles: [],
        fotosProceso: []
      };
      item.materiales = item.tecnica;

      meter('Guardando…');
      var ok = await guardarObraAPI(item);
      if (!ok) throw new Error('No se pudo guardar.');

      invalidarCache();
      meter('Listo.');
      window.location.href = 'admin.html?ok=1';
    } catch (e) {
      console.error(e);
      meter('');
      alert(e.message || 'No se pudo guardar.');
      estado.guardando = false;
      if (btn) btn.disabled = false;
    }
  }

  window.FormEstudio = { montar: montar };
})();
