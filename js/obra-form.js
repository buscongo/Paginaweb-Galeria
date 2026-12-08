/* obra-form.js — Formulario compartido por subir.html (nueva obra) y editar.html.
   Genera el markup, gestiona la portada y las fotos de detalle, y guarda la obra.
   La portada se guarda en 3 tamaños (thumb 200 / medium 1200 / HD).
   Cada foto de detalle en 2 (miniatura 400 / HD). */

var FormObra = (function () {
  var estado = {
    modo: 'nuevo',
    obra: null,
    portada: null,     // {tipo:'existente', thumb, medium, hd} | {tipo:'archivo', file}
    detalles: [],      // [{tipo:'existente', thumb, medium, full} | {tipo:'archivo', file}]
    fotosProceso: [],  // fotos del proceso de pintado
    guardando: false
  };

  var HTML = [
    '<form id="form-obra" class="form-obra" novalidate>',
    '  <div class="form-col">',
    '    <label class="campo">Título',
    '      <input type="text" name="titulo" required>',
    '    </label>',
    '    <label class="campo">Año de realización',
    '      <input type="number" name="anio" min="1900" max="2100" required>',
    '    </label>',
    '    <div class="campo-fila">',
    '      <label class="campo"><span id="etq-ancho">Ancho (cm)</span> <input type="number" name="ancho" min="0.1" step="0.1" required></label>',
    '      <label class="campo"><span id="etq-alto">Alto (cm)</span> <input type="number" name="alto" min="0.1" step="0.1" required></label>',
    '      <label class="campo campo-unidad">Unidad',
    '        <select id="unidad-medidas">',
    '          <option value="cm">Centímetros</option>',
    '          <option value="in">Pulgadas</option>',
    '        </select>',
    '      </label>',
    '    </div>',
    '    <label class="campo campo-medida-guardada">Medidas usadas antes',
    '      <select id="medidas-guardadas"><option value="">Elegir una medida…</option></select>',
    '    </label>',
    '    <p class="form-ayuda" id="medidas-cm" hidden></p>',
    '    <div class="campo">',
    '      <label for="campo-serie">Serie</label>',
    '      <select name="serieId" id="campo-serie" required></select>',
    '      <button type="button" class="link-boton" id="btn-nueva-serie">¿No tenés la serie? Creala acá</button>',
    '      <div class="mini-serie" id="mini-serie" hidden>',
    '        <input type="text" name="serieTema" placeholder="Tema de la serie">',
    '        <input type="number" name="serieFactor" placeholder="Factor de precio" min="0" step="1">',
    '        <textarea name="serieProceso" rows="2" placeholder="Proceso"></textarea>',
    '        <textarea name="serieReflexiones" rows="2" placeholder="Reflexiones"></textarea>',
    '        <button type="button" class="btn btn-primario" id="btn-guardar-serie">Crear serie</button>',
    '      </div>',
    '    </div>',
    '    <label class="campo">Materiales y técnica',
    '      <input type="text" name="materiales" list="lista-materiales" autocomplete="off" placeholder="Elegí uno de la lista o escribí uno nuevo" required>',
    '      <datalist id="lista-materiales"></datalist>',
    '      <span class="form-ayuda">Elegí una de las que ya usaste o escribí una nueva: se guarda para la próxima.</span>',
    '    </label>',
    '    <div class="campo">',
    '      <span class="campo-etiqueta">Estado de la obra</span>',
    '      <label class="campo-radio"><input type="radio" name="estadoObra" value="terminada" checked> Terminada</label>',
    '      <label class="campo-radio"><input type="radio" name="estadoObra" value="proceso"> En proceso</label>',
    '      <p class="form-ayuda">Las obras en proceso no aparecen en las series: se ven en la sección Proceso.</p>',
    '    </div>',
    '    <label class="campo-check"><input type="checkbox" name="disponible"> Disponible</label>',
    '    <p class="precio-calc" id="precio-calc"></p>',
    '  </div>',
    '  <div class="form-col">',
    '    <h3 class="form-subtitulo">Foto principal</h3>',
    '    <p class="form-ayuda">Foto principal: 3 tamaños (200 px para la tarjeta, 1200 px para la ficha y HD para el zoom).</p>',
    '    <input type="file" accept="image/*" id="input-portada">',
    '    <div id="preview-portada" class="preview"></div>',
    '    <h3 class="form-subtitulo">Fotos de detalle</h3>',
    '    <input type="file" accept="image/*" id="input-detalles" multiple>',
    '    <div id="lista-detalles" class="detalles-lista"></div>',
    '    <div class="campo-portada-elegida" id="elegir-portada" hidden>',
    '      <label class="campo-etiqueta" for="sel-portada">Foto para el thumbnail de la galería</label>',
    '      <select id="sel-portada"></select>',
    '      <p class="form-ayuda" id="sel-portada-aviso" hidden>Con una sola foto, esa es la del thumbnail.</p>',
    '      <p class="form-ayuda">Esa foto es la que se ve en la galería; se encuadra desde el centro para llenar el recuadro.</p>',
    '    </div>',
    '    <h3 class="form-subtitulo">Fotos de proceso</h3>',
    '    <p class="form-ayuda">Opcional. Se ven en la ficha de la obra y en la sección Proceso; no entran al PDF.</p>',
    '    <input type="file" accept="image/*" id="input-proceso" multiple>',
    '    <div id="lista-proceso" class="detalles-lista"></div>',
    '  </div>',
    '  <div class="form-acciones">',
    '    <button type="submit" class="btn btn-primario" id="btn-guardar">Guardar obra</button>',
    '    <a href="admin.html" class="btn btn-cancelar">Cancelar</a>',
    '    <span class="form-estado" id="form-estado"></span>',
    '  </div>',
    '</form>'
  ].join('\n');

  function $(sel) { return document.querySelector(sel); }

  /* Selector: cuál de las fotos hace de thumbnail en la galería */
  function pintarSelectorPortada() {
    var caja = document.getElementById('elegir-portada');
    var sel = document.getElementById('sel-portada');
    if (!caja || !sel) return;
    var aviso = document.getElementById('sel-portada-aviso');
    var total = (estado.portada ? 1 : 0) + estado.detalles.length;
    caja.hidden = total === 0;
    if (aviso) aviso.hidden = total !== 1;
    sel.hidden = total === 0;
    if (total === 0) { sel.innerHTML = ''; return; }

    var previo = sel.value;
    var opciones = [];
    opciones.push('<option value="0">Foto principal</option>');
    estado.detalles.forEach(function (d, i) {
      opciones.push('<option value="' + (i + 1) + '">Detalle ' + (i + 1) + '</option>');
    });
    sel.innerHTML = opciones.join('');
    var valor = parseInt(previo, 10);
    if (isNaN(valor) && estado.thumbGuardado) {
      /* el thumbnail guardado puede ser un detalle: se busca por su ruta */
      var idx = estado.detalles.findIndex(function (d) { return d.thumb === estado.thumbGuardado; });
      valor = idx >= 0 ? idx + 1 : 0;
    }
    if (!isNaN(valor) && valor >= 0 && valor < total) sel.value = String(valor);
    caja.hidden = false;
  }
  function capitalizar(txt) {
    var t = String(txt == null ? '' : txt);
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  }

  function campo(nombre) { return document.querySelector('#form-obra [name="' + nombre + '"]'); }

  function setEstado(txt) {
    var el = document.getElementById('form-estado');
    if (el) el.textContent = txt || '';
  }

  /* ---------- Render ---------- */
  async function montar(contenedor, opciones) {
    estado.modo = opciones.modo;
    estado.obra = opciones.obra || null;
    estado.portada = null;
    estado.detalles = [];
    contenedor.innerHTML = HTML;

    await obtenerSeries(true);
    var select = campo('serieId');
    select.innerHTML = cacheSeries.map(function (s) {
      return '<option value="' + s.id + '">' + escaparHTML(capitalizar(s.tema)) + '</option>';
    }).join('');

    if (estado.obra) {
      var o = estado.obra;
      campo('titulo').value = o.titulo || '';
      campo('anio').value = o.anio || '';
      campo('ancho').value = o.ancho || '';
      campo('alto').value = o.alto || '';
      campo('materiales').value = o.materiales || '';
      campo('disponible').checked = !!o.disponible;
      select.value = o.serieId;

      if (o.imagen) {
        estado.portada = {
          tipo: 'existente',
          thumb: o.imagen,
          medium: o.imagenMedium || o.imagenHD || o.imagen,
          hd: o.imagenHD || o.imagenMedium || o.imagen
        };
      }
      estado.detalles = (o.detalles || []).map(function (d) {
        return { tipo: 'existente', thumb: d.thumb, hd: d.hd || d.full || d.thumb };
      });
      estado.thumbGuardado = o.thumbTarjeta || '';
      estado.fotosProceso = (o.fotosProceso || []).map(function (d) {
        return { tipo: 'existente', thumb: d.thumb, medium: d.medium, hd: d.hd };
      });
      var radio = document.querySelector('#form-obra [name="estadoObra"][value="' + (o.estado === 'proceso' ? 'proceso' : 'terminada') + '"]');
      if (radio) radio.checked = true;
    } else {
      campo('anio').value = añoActual();
      campo('disponible').checked = true;
    }

    pintarPortada();
    pintarDetalles();
    pintarSelectorPortada();
    pintarProceso();
    actualizarPrecio();

    document.getElementById('input-portada').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      estado.portada = { tipo: 'archivo', file: file };
      pintarPortada();
      pintarSelectorPortada();
    });

    document.getElementById('input-detalles').addEventListener('change', function (e) {
      var files = Array.prototype.slice.call(e.target.files || []);
      files.forEach(function (f) { estado.detalles.push({ tipo: 'archivo', file: f }); });
      e.target.value = '';
      pintarDetalles();
      pintarSelectorPortada();
    });

    var inputProc = document.getElementById('input-proceso');
    if (inputProc) {
      inputProc.addEventListener('change', function (e) {
        var files = Array.prototype.slice.call(e.target.files || []);
        files.forEach(function (f) { estado.fotosProceso.push({ tipo: 'archivo', file: f }); });
        e.target.value = '';
        pintarProceso();
      });
    }

    ['ancho', 'alto'].forEach(function (n) {
      campo(n).addEventListener('input', function () {
        pintarConversion();
        actualizarPrecio();
      });
    });
    var selUnidad = document.getElementById('unidad-medidas');
    if (selUnidad) selUnidad.addEventListener('change', cambiarUnidad);
    var selMedidas = document.getElementById('medidas-guardadas');
    if (selMedidas) selMedidas.addEventListener('change', usarMedidaGuardada);
    cargarOpciones();
    select.addEventListener('change', actualizarPrecio);

    // Crear una serie sin salir del formulario
    var btnNueva = document.getElementById('btn-nueva-serie');
    var mini = document.getElementById('mini-serie');
    btnNueva.addEventListener('click', function () { mini.hidden = !mini.hidden; });
    document.getElementById('btn-guardar-serie').addEventListener('click', function () {
      crearSerie(select);
    });

    var form = document.getElementById('form-obra');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      guardar();
    });

    if (estado.modo === 'editar') {
      var btn = document.getElementById('btn-guardar');
      btn.textContent = 'Guardar cambios';
      var archivar = document.createElement('button');
      archivar.type = 'button';
      archivar.className = 'btn btn-archivar';
      archivar.textContent = 'Archivar obra';
      archivar.addEventListener('click', archivarObra);

      /* Archivar y Cancelar a la izquierda, pequeños; Guardar a la derecha */
      var grupo = document.createElement('span');
      grupo.className = 'form-acciones-archivo';
      grupo.appendChild(archivar);

      /* Solo para obras archivadas: las devuelve a su serie */
      if (estado.obra && estado.obra.archivado) {
        var regresar = document.createElement('button');
        regresar.type = 'button';
        regresar.className = 'btn btn-regresar';
        regresar.textContent = 'Regresar a serie';
        regresar.addEventListener('click', regresarASerie);
        grupo.appendChild(regresar);
      }

      var acciones = document.querySelector('.form-acciones');
      var cancelar = acciones.querySelector('a.btn-cancelar');
      if (cancelar) {
        cancelar.classList.add('btn-accion-chica');
        grupo.appendChild(cancelar);
      }
      acciones.insertBefore(grupo, acciones.firstChild);

      /* Guardar cambios queda solo, al extremo derecho y en verde */
      btn.classList.add('btn-guardar-der', 'btn-exito');
      var estadoTxt = document.getElementById('form-estado');
      if (estadoTxt) acciones.appendChild(estadoTxt);
    }
  }

  /* Las medidas se guardan siempre en centímetros; se pueden escribir en pulgadas */
  var CM_POR_PULGADA = 2.54;

  function unidadActual() {
    var u = document.getElementById('unidad-medidas');
    return (u && u.value) === 'in' ? 'in' : 'cm';
  }

  function redondear1(n) { return Math.round(n * 10) / 10; }
  function redondear2(n) { return Math.round(n * 100) / 100; }

  /* Devuelve lo escrito convertido a centímetros */
  function medidasEnCm() {
    var ancho = parseFloat(campo('ancho').value);
    var alto = parseFloat(campo('alto').value);
    if (unidadActual() === 'in') {
      ancho = ancho * CM_POR_PULGADA;
      alto = alto * CM_POR_PULGADA;
    }
    return { ancho: redondear1(ancho), alto: redondear1(alto) };
  }

  function numeroConComa(n) {
    return String(n).replace('.', ',');
  }

  /* Muestra a cuánto equivale en cm lo escrito en pulgadas */
  function pintarConversion() {
    var el = document.getElementById('medidas-cm');
    if (!el) return;
    var ancho = parseFloat(campo('ancho').value);
    var alto = parseFloat(campo('alto').value);
    if (unidadActual() !== 'in' || isNaN(ancho) || isNaN(alto) || ancho <= 0 || alto <= 0) {
      el.hidden = true;
      el.textContent = '';
      return;
    }
    var cm = medidasEnCm();
    el.hidden = false;
    el.textContent = 'Equivale a ' + numeroConComa(cm.ancho) + ' × ' + numeroConComa(cm.alto) +
      ' cm. Se guarda en centímetros.';
  }

  /* Materiales y medidas que ya se usaron en otras obras: se ofrecen en los
     desplegables y lo que se escribe queda guardado solo, porque se toma de
     las obras guardadas. */
  function cargarOpciones() {
    if (!window.fetch) return;
    fetch('/api/opciones', { credentials: 'same-origin' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (datos) {
        if (!datos) return;
        var lista = document.getElementById('lista-materiales');
        if (lista && datos.materiales) {
          lista.innerHTML = datos.materiales.map(function (m) {
            return '<option value="' + String(m).replace(/"/g, '&quot;') + '"></option>';
          }).join('');
        }
        var sel = document.getElementById('medidas-guardadas');
        if (!sel || !datos.medidas) return;
        var actual = sel.value;
        sel.innerHTML = '<option value="">Elegir una medida…</option>' + datos.medidas.map(function (m) {
          return '<option value="' + m.ancho + 'x' + m.alto + '">' + m.texto + '</option>';
        }).join('');
        if (actual) sel.value = actual;
      })
      .catch(function () { /* sin conexión: se puede escribir igual */ });
  }

  function usarMedidaGuardada() {
    var sel = document.getElementById('medidas-guardadas');
    if (!sel || !sel.value) return;
    var partes = sel.value.split('x');
    var ancho = parseFloat(partes[0]);
    var alto = parseFloat(partes[1]);
    if (!(ancho > 0) || !(alto > 0)) return;
    var enPulgadas = unidadActual() === 'in';
    campo('ancho').value = enPulgadas ? redondear2(ancho / CM_POR_PULGADA) : redondear1(ancho);
    campo('alto').value = enPulgadas ? redondear2(alto / CM_POR_PULGADA) : redondear1(alto);
    pintarConversion();
    actualizarPrecio();
  }

  /* Al cambiar de unidad, el número se convierte para que la obra mida lo mismo */
  function cambiarUnidad() {
    var esPulgada = unidadActual() === 'in';
    var ancho = parseFloat(campo('ancho').value);
    var alto = parseFloat(campo('alto').value);
    /* en pulgadas se usan dos decimales para que la vuelta a cm no pierda precisión */
    if (!isNaN(ancho)) campo('ancho').value = esPulgada ? redondear2(ancho / CM_POR_PULGADA) : redondear1(ancho * CM_POR_PULGADA);
    if (!isNaN(alto)) campo('alto').value = esPulgada ? redondear2(alto / CM_POR_PULGADA) : redondear1(alto * CM_POR_PULGADA);
    ['ancho', 'alto'].forEach(function (n) { campo(n).step = esPulgada ? '0.01' : '0.1'; });
    var etqA = document.getElementById('etq-ancho');
    var etqB = document.getElementById('etq-alto');
    if (etqA) etqA.textContent = esPulgada ? 'Ancho (pulg)' : 'Ancho (cm)';
    if (etqB) etqB.textContent = esPulgada ? 'Alto (pulg)' : 'Alto (cm)';
    pintarConversion();
    actualizarPrecio();
  }

  function actualizarPrecio() {
    var medidas = medidasEnCm();
    var ancho = medidas.ancho;
    var alto = medidas.alto;
    var serie = buscarSerie(campo('serieId').value);
    var el = document.getElementById('precio-calc');
    if (!el) return;
    if (!serie || isNaN(ancho) || isNaN(alto) || ancho <= 0 || alto <= 0) { el.textContent = ''; return; }
    el.textContent = 'Precio calculado: ' + formatoMoneda(calcularPrecio(ancho, alto, serie.factorPrecio));
  }

  function pintarPortada() {
    var cont = document.getElementById('preview-portada');
    if (!estado.portada) {
      cont.innerHTML = '<p class="form-ayuda">Sin foto principal.</p>';
      return;
    }
    var p = estado.portada;
    var src = p.tipo === 'existente' ? (p.medium || p.hd) : '';
    var nodo = '<div class="preview-item">';
    nodo += '<img id="preview-portada-img" alt="Portada" src="' + escaparHTML(src) + '">';
    nodo += '<button type="button" class="btn-mini" data-quitar-portada>Quitar</button>';
    nodo += '</div>';
    cont.innerHTML = nodo;
    cont.querySelector('[data-quitar-portada]').addEventListener('click', function () {
      estado.portada = null;
      pintarPortada();
    });
    if (p.tipo === 'archivo') {
      var img = document.getElementById('preview-portada-img');
      img.src = URL.createObjectURL(p.file);
    }
  }

  function pintarDetalles() {
    var cont = document.getElementById('lista-detalles');
    if (!estado.detalles.length) {
      cont.innerHTML = '<p class="form-ayuda">Sin fotos de detalle.</p>';
      return;
    }
    cont.innerHTML = estado.detalles.map(function (d, i) {
      var src = d.tipo === 'existente' ? d.thumb : '';
      return '<div class="detalle-item"><img alt="Detalle ' + (i + 1) + '" src="' + escaparHTML(src) + '">' +
        '<button type="button" class="btn-mini" data-quitar="' + i + '">Quitar</button></div>';
    }).join('');
    cont.querySelectorAll('[data-quitar]').forEach(function (b) {
      b.addEventListener('click', function () {
        estado.detalles.splice(parseInt(b.getAttribute('data-quitar'), 10), 1);
        pintarDetalles();
      });
    });
    estado.detalles.forEach(function (d, i) {
      if (d.tipo !== 'archivo') return;
      var img = cont.querySelectorAll('.detalle-item img')[i];
      if (img) img.src = URL.createObjectURL(d.file);
    });
  }

  function pintarProceso() {
    var cont = document.getElementById('lista-proceso');
    if (!cont) return;
    if (!estado.fotosProceso.length) {
      cont.innerHTML = '<p class="form-ayuda">Sin fotos de proceso.</p>';
      return;
    }
    cont.innerHTML = estado.fotosProceso.map(function (d, i) {
      var src = d.tipo === 'existente' ? (d.thumb || d.medium) : '';
      return '<div class="detalle-item"><img alt="Proceso ' + (i + 1) + '" src="' + escaparHTML(src) + '">' +
        '<button type="button" class="btn-mini" data-quitar-proc="' + i + '">Quitar</button></div>';
    }).join('');
    cont.querySelectorAll('[data-quitar-proc]').forEach(function (b) {
      b.addEventListener('click', function () {
        estado.fotosProceso.splice(parseInt(b.getAttribute('data-quitar-proc'), 10), 1);
        pintarProceso();
      });
    });
    estado.fotosProceso.forEach(function (d, i) {
      if (d.tipo !== 'archivo') return;
      var img = cont.querySelectorAll('.detalle-item img')[i];
      if (img) img.src = URL.createObjectURL(d.file);
    });
  }

  function esProceso() {
    var r = document.querySelector('#form-obra [name="estadoObra"]:checked');
    return !!(r && r.value === 'proceso');
  }

  function validar(datos) {
    if (!datos.titulo) return 'Ingresá el título.';
    /* una obra en proceso solo necesita el título: el resto llega al terminarla */
    if (datos.estado === 'proceso') return null;
    if (isNaN(datos.ancho) || datos.ancho <= 0) return 'Ingresá un ancho válido.';
    if (isNaN(datos.alto) || datos.alto <= 0) return 'Ingresá un alto válido.';
    if (!datos.materiales) return 'Ingresá materiales y técnica.';
    if (isNaN(datos.anio) || datos.anio < 1900) return 'Ingresá un año válido.';
    if (!datos.serieId) return 'Seleccioná una serie.';
    if (!estado.portada) return 'Falta la foto principal.';
    return null;
  }

  async function guardar() {
    if (estado.guardando) return;

    var datos = {
      titulo: campo('titulo').value.trim(),
      anio: parseInt(campo('anio').value, 10),
      ancho: medidasEnCm().ancho,
      alto: medidasEnCm().alto,
      materiales: campo('materiales').value.trim(),
      serieId: campo('serieId').value,
      disponible: campo('disponible').checked,
      estado: (document.querySelector('#form-obra [name="estadoObra"]:checked') || {}).value || 'terminada'
    };

    var problema = validar(datos);
    if (problema) { alert(problema); return; }

    var serie = buscarSerie(datos.serieId);
    if (!serie && datos.estado !== 'proceso') { alert('Serie no encontrada.'); return; }

    estado.guardando = true;
    var btn = document.getElementById('btn-guardar');
    btn.disabled = true;

    try {
      var id = estado.obra ? estado.obra.id : generarId();
      var base = slugArchivo(datos.titulo) + '-' + id.slice(-5);
      var obra = {
        id: id,
        titulo: datos.titulo,
        ancho: datos.ancho,
        alto: datos.alto,
        precio: serie && datos.ancho && datos.alto ? calcularPrecio(datos.ancho, datos.alto, serie.factorPrecio) : 0,
        materiales: datos.materiales,
        tecnica: datos.materiales,
        anio: datos.anio,
        serieId: datos.serieId || '',
        disponible: datos.disponible,
        estado: datos.estado
      };

      /* Todas las fotos en un solo arreglo, para poder elegir cuál es el thumbnail.
         El índice 0 es la foto principal; después vienen los detalles. */
      var fotos = [];

      // --- Portada: 3 tamaños (thumb 200 / medium 1200 / HD) ---
      if (estado.portada && estado.portada.tipo === 'archivo') {
        setEstado('Subiendo foto principal (3 tamaños)…');
        var subida = await subirFotoAPI(base, '', await generarTresTamanos(estado.portada.file));
        if (subida.error) throw new Error('Foto principal: ' + subida.error);
        fotos.push({ thumb: subida.thumb, medium: subida.medium, hd: subida.hd });
      } else if (estado.portada) {
        fotos.push({ thumb: estado.portada.thumb, medium: estado.portada.medium, hd: estado.portada.hd });
      }

      // --- Detalles: 3 tamaños (thumb 400 / medium 1200 / HD privado) ---
      var nuevas = 0;
      for (var i = 0; i < estado.detalles.length; i++) {
        var d = estado.detalles[i];
        if (d.tipo === 'existente') {
          fotos.push({ thumb: d.thumb, medium: d.medium || '', hd: d.hd });
          continue;
        }
        nuevas++;
        setEstado('Subiendo detalle ' + nuevas + ' (miniatura, medium y HD)…');
        var marca = 'det' + (i + 1) + '-' + Math.random().toString(36).slice(2, 5);
        var r = await subirFotoAPI(base, marca, await generarDosTamanos(d.file));
        if (r.error) throw new Error('Detalle ' + (i + 1) + ': ' + r.error);
        fotos.push({ thumb: r.thumb, medium: r.medium, hd: r.hd });
      }

      /* La foto elegida es SOLO el thumbnail de la tarjeta: la imagen principal
         no se mueve de su lugar, y los detalles conservan su orden. */
      var elegida = parseInt((document.getElementById('sel-portada') || {}).value, 10);
      if (isNaN(elegida) || elegida < 0 || elegida >= fotos.length) elegida = 0;

      if (fotos.length) {
        obra.imagen = fotos[0].thumb || '';
        obra.imagenMedium = fotos[0].medium || '';
        obra.imagenHD = fotos[0].hd || '';
        obra.thumbTarjeta = elegida > 0 ? (fotos[elegida].thumb || '') : '';
        obra.detalles = fotos.slice(1).map(function (f) {
          return { thumb: f.thumb, medium: f.medium || '', hd: f.hd || '' };
        });
      } else {
        obra.imagen = obra.imagen || '';
        obra.imagenMedium = obra.imagenMedium || '';
        obra.imagenHD = obra.imagenHD || '';
        obra.detalles = [];
      }

      // --- Fotos de proceso: miniatura y medium ---
      var proceso = [];
      var nuevasProc = 0;
      for (var k = 0; k < estado.fotosProceso.length; k++) {
        var fp = estado.fotosProceso[k];
        if (fp.tipo === 'existente') {
          proceso.push({ thumb: fp.thumb, medium: fp.medium, hd: fp.hd });
          continue;
        }
        nuevasProc++;
        setEstado('Subiendo foto de proceso ' + nuevasProc + '…');
        var marcaP = 'proc' + nuevasProc + '-' + Math.random().toString(36).slice(2, 5);
        var rp = await subirFotoAPI(base, marcaP, await generarDosTamanos(fp.file));
        if (rp.error) throw new Error('Foto de proceso ' + nuevasProc + ': ' + rp.error);
        proceso.push({ thumb: rp.thumb, medium: rp.medium, hd: rp.hd });
      }
      obra.fotosProceso = proceso;

      if (estado.obra) {
        /* editar no convierte la obra en «nueva»: se conserva la fecha de subida */
        obra.fechaRegistro = estado.obra.fechaRegistro || '';
        setEstado('Guardando cambios…');
        var ok = await actualizarObraAPI(obra);
        if (!ok) throw new Error('No se pudo guardar en el servidor.');
      } else {
        obra.fechaRegistro = fechaHoyStr();
        setEstado('Guardando obra…');
        var ok2 = await guardarObraAPI(obra);
        if (!ok2) throw new Error('No se pudo guardar en el servidor.');
      }

      invalidarCache();
      setEstado('Listo.');
      window.location.href = 'admin.html?ok=1';
    } catch (e) {
      console.error(e);
      setEstado('');
      alert(e.message || 'Ocurrió un error al guardar.');
      estado.guardando = false;
      btn.disabled = false;
    }
  }

  async function crearSerie(select) {
    var tema = document.querySelector('#mini-serie [name="serieTema"]').value.trim();
    var factor = parseInt(document.querySelector('#mini-serie [name="serieFactor"]').value, 10);
    var proceso = document.querySelector('#mini-serie [name="serieProceso"]').value.trim();
    var refl = document.querySelector('#mini-serie [name="serieReflexiones"]').value.trim();

    if (!tema) { alert('Ingresá el tema de la serie.'); return; }
    if (isNaN(factor) || factor < 0) { alert('Ingresá un factor de precio válido.'); return; }

    var serie = {
      id: generarIdSerie(),
      tema: tema,
      proceso: proceso,
      reflecciones: refl,
      factorPrecio: factor
    };

    var ok = await guardarSerieAPI(serie);
    if (!ok) return;

    invalidarCache();
    await obtenerSeries(true);
    select.innerHTML = cacheSeries.map(function (s) {
      return '<option value="' + s.id + '">' + escaparHTML(capitalizar(s.tema)) + '</option>';
    }).join('');
    select.value = serie.id;
    document.getElementById('mini-serie').hidden = true;
    actualizarPrecio();
    alert('Serie creada.');
  }

  /* Quita la obra del archivo y la vuelve a publicar en su serie */
  async function regresarASerie() {
    if (!estado.obra) return;
    setEstado('Regresando a la serie…');
    var ok = await desarchivarObraAPI(estado.obra.id);
    if (!ok) { setEstado(''); alert('No se pudo regresar a la serie.'); return; }
    invalidarCache();
    setEstado('Listo: la obra vuelve a estar publicada.');
    window.location.href = 'admin.html?ok=1';
  }

  async function archivarObra() {
    if (!estado.obra) return;
    var ok = await archivarObraAPI(estado.obra.id);
    if (!ok) return;
    invalidarCache();
    window.location.href = 'admin.html';
  }

  return { montar: montar };
})();
