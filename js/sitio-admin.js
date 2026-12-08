/* Edición del contenido del inicio: retrato, statement, trayectoria y
   contacto. Guarda en /api/sitio (requiere sesión de admin). */
(function () {
  'use strict';

  var form = document.getElementById('form-sitio');
  if (!form) return;

  var estado = document.getElementById('sitio-estado');
  var previa = document.getElementById('sitio-hero-previa');
  var archivo = document.getElementById('sitio-hero-archivo');
  var filas = document.getElementById('sitio-tar-filas');
  var sitio = null;

  function aviso(texto, mal) {
    if (!estado) return;
    estado.textContent = texto;
    estado.classList.toggle('error', !!mal);
  }

  /* Sesión vencida (el servidor se reinicia en cada despliegue): se avisa y
     se vuelve a pedir la contraseña en vez de fallar en silencio. */
  function sesionVencida() {
    aviso('La sesión se cerró. Ingresá la contraseña otra vez.', true);
    if (typeof mostrarPuerta === 'function' && typeof cargar === 'function') {
      mostrarPuerta(cargar, 'La sesión se cerró. Ingresá la contraseña otra vez.');
    }
  }

  /* ---------- trayectoria ---------- */
  function agregarFila(item) {
    var fila = document.createElement('div');
    fila.className = 'sitio-fila';

    var anio = document.createElement('input');
    anio.type = 'text';
    anio.className = 'sitio-anio';
    anio.maxLength = 40;
    anio.placeholder = 'Año';
    anio.value = (item && item.anio) || '';

    var texto = document.createElement('input');
    texto.type = 'text';
    texto.className = 'sitio-texto';
    texto.maxLength = 400;
    texto.placeholder = 'Exposición, residencia, premio…';
    texto.value = (item && item.texto) || '';

    var quitar = document.createElement('button');
    quitar.type = 'button';
    quitar.className = 'sitio-quitar';
    quitar.setAttribute('aria-label', 'Quitar esta línea');
    quitar.textContent = '×';
    quitar.addEventListener('click', function () { fila.remove(); });

    fila.appendChild(anio);
    fila.appendChild(texto);
    fila.appendChild(quitar);
    filas.appendChild(fila);
  }

  function leerFilas() {
    return [].map.call(filas.querySelectorAll('.sitio-fila'), function (f) {
      return {
        anio: f.querySelector('.sitio-anio').value,
        texto: f.querySelector('.sitio-texto').value
      };
    });
  }

  /* ---------- cargar ---------- */
  function cargar() {
  fetch('/api/sitio', { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (datos) {
      if (!datos) { aviso('No se pudo cargar el contenido.', true); return; }
      sitio = datos;
      document.getElementById('sitio-nombre').value = datos.hero.nombre || '';
      document.getElementById('sitio-texto-px').value = datos.hero.textoPx || 16;
      document.getElementById('sitio-titulo-px').value = datos.hero.tituloPx || 12;
      document.getElementById('sitio-titulo-fuente').value = datos.hero.fuente || 'GFS Didot';
      document.getElementById('sitio-titulo').value = datos.hero.titulo || '';
      document.getElementById('sitio-parrafos').value = (datos.hero.parrafos || []).join('\n');
      if (datos.hero.imagen) previa.src = '../' + datos.hero.imagen.replace(/^\.?\//, '') + '?v=' + (datos.version || Date.now());

      document.getElementById('sitio-tar-titulo').value = datos.trayectoria.titulo || '';
      filas.innerHTML = '';
      (datos.trayectoria.items || []).forEach(agregarFila);

      var con = datos.contacto || {};
      document.getElementById('sitio-con-titulo').value = con.titulo || '';
      document.getElementById('sitio-correo').value = con.correo || '';
      document.getElementById('sitio-instagram').value = con.instagram || '';
      document.getElementById('sitio-tel-etiqueta').value = con.etiquetaTelefono || '';
      document.getElementById('sitio-tel').value = con.telefono || '';
      document.getElementById('sitio-tel-texto').value = con.telefonoTexto || '';
    })
    .catch(function () { aviso('No se pudo cargar el contenido.', true); });
  }

  document.getElementById('sitio-tar-agregar').addEventListener('click', function () {
    agregarFila(null);
  });

  /* ---------- cambiar el retrato ---------- */
  archivo.addEventListener('change', function () {
    var f = archivo.files && archivo.files[0];
    if (!f) return;
    if (typeof generarDosTamanos !== 'function') {
      aviso('No se cargó el módulo de imágenes. Recargá la página.', true);
      return;
    }
    aviso('Preparando la imagen…');
    generarDosTamanos(f).then(function (tamanos) {
      return fetch('/api/imagenes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ base: 'retrato_hero', urls: tamanos })
      });
    }).then(function (r) {
      if (r.status === 401) { sesionVencida(); throw new Error('sesion'); }
      if (!r.ok) throw new Error('no se pudo subir');
      return r.json();
    }).then(function (res) {
      var ruta = res.medium || 'img/retrato_hero_medium.jpg';
      previa.src = '../' + ruta + '?v=' + Date.now();   /* sin esto se ve la foto anterior */
      sitio.hero.imagen = ruta;
      aviso('Retrato actualizado. Guardá para publicarlo.');
    }).catch(function (e) {
      if (e && e.message === 'sesion') return;
      aviso('No se pudo cambiar el retrato.', true);
    });
  });

  /* ---------- guardar ---------- */
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var cuerpo = {
      hero: {
        imagen: sitio ? sitio.hero.imagen : '',
        nombre: document.getElementById('sitio-nombre').value,
        titulo: document.getElementById('sitio-titulo').value,
        textoPx: parseInt(document.getElementById('sitio-texto-px').value, 10) || 16,
        tituloPx: parseInt(document.getElementById('sitio-titulo-px').value, 10) || 12,
        fuente: document.getElementById('sitio-titulo-fuente').value,
        parrafos: document.getElementById('sitio-parrafos').value
          .split('\n').map(function (t) { return t.trim(); }).filter(function (t) { return t; })
      },
      trayectoria: {
        titulo: document.getElementById('sitio-tar-titulo').value,
        items: leerFilas()
      },
      contacto: {
        titulo: document.getElementById('sitio-con-titulo').value,
        correo: document.getElementById('sitio-correo').value,
        instagram: document.getElementById('sitio-instagram').value,
        etiquetaTelefono: document.getElementById('sitio-tel-etiqueta').value,
        telefono: document.getElementById('sitio-tel').value,
        telefonoTexto: document.getElementById('sitio-tel-texto').value
      }
    };

    var boton = document.getElementById('sitio-guardar');
    boton.disabled = true;
    aviso('Guardando…');
    fetch('/api/sitio', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo)
    }).then(function (r) {
      if (r.status === 401) { sesionVencida(); throw new Error('sesion'); }
      if (!r.ok) throw new Error('error ' + r.status);
      return r.json();
    }).then(function (res) {
      sitio = res.sitio;
      aviso('Guardado. Ya se ve en el inicio.');
    }).catch(function (e) {
      if (e && e.message === 'sesion') return;
      aviso('No se pudo guardar.', true);
    }).finally(function () {
      boton.disabled = false;
    });
  });

  cargar();                      /* el contenido se puede leer sin sesión */
  if (typeof protegerAdmin === 'function') protegerAdmin(function () {});

  var salir = document.getElementById('btn-salir-sitio');
  if (salir) salir.addEventListener('click', function () {
    fetch('/api/logout', { method: 'POST' }).finally(function () { location.href = 'index.html'; });
  });
})();
