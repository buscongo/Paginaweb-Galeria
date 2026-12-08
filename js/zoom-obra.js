/* Zoom dentro del recuadro de la imagen principal (sin ventana aparte).
   - El HD se pide con un token de corta vida y se dibuja en un canvas.
   - Un solo nivel de zoom, 3x: se abre con la obra completa, un clic (o un
     toque) acerca a 3x y otro clic vuelve a la obra completa.
   - Escritorio: el cursor es la lupa al estar completa y la manita al estar
     acercada; se arrastra para moverse por la obra.
   - Teléfono: un toque acerca o aleja, mantener el dedo sobre la imagen y
     arrastrar la mueve; fuera de la imagen la página se desplaza normal. */
(function () {
  'use strict';

  var boton = document.getElementById('btn-zoom');
  var img = document.getElementById('imagen-grande');
  if (!boton || !img) return;

  var caja = img.parentNode;
  var idObra = new URLSearchParams(location.search).get('id') || '';
  if (!idObra) { boton.hidden = true; return; }

  var lienzo = null, ctx = null, imagen = null, activo = false;
  var nivel = 0, escala = 1, centroX = 0, centroY = 0;
  var arrastrando = false, ultimo = null, movido = 0, desdeLienzo = false;
  var NIVELES = [1, 3];          /* completo y el único zoom: 3x */
  var ICO_LUPA = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"></circle><line x1="16.5" y1="16.5" x2="21" y2="21"></line><line x1="11" y1="8" x2="11" y2="14"></line><line x1="8" y1="11" x2="14" y2="11"></line></svg>';
  var ICO_CERRAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18"></line><line x1="18" y1="6" x2="6" y2="18"></line></svg>';

  function anchoImagen() { return imagen.naturalWidth || imagen.width; }
  function altoImagen() { return imagen.naturalHeight || imagen.height; }

  /* ---------- servidor ---------- */
  function pedirToken() {
    return fetch('/api/zoom/token/' + encodeURIComponent(idObra), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  function porImagen(blob) {
    return new Promise(function (resolver, rechazar) {
      var url = URL.createObjectURL(blob);
      var im = new Image();
      im.onload = function () { URL.revokeObjectURL(url); resolver(im); };
      im.onerror = function () { URL.revokeObjectURL(url); rechazar(new Error('no carga')); };
      im.src = url;
    });
  }

  function decodificar(blob) {
    if (!window.createImageBitmap) return porImagen(blob);
    return new Promise(function (resolver, rechazar) {
      var hecho = false;
      var reloj = setTimeout(function () {
        if (hecho) return;
        hecho = true;
        porImagen(blob).then(resolver, rechazar);
      }, 3000);
      createImageBitmap(blob).then(function (bmp) {
        if (hecho) return;
        hecho = true;
        clearTimeout(reloj);
        resolver(bmp);
      }).catch(function () {
        if (hecho) return;
        hecho = true;
        clearTimeout(reloj);
        porImagen(blob).then(resolver, rechazar);
      });
    });
  }

  /* ---------- geometría ---------- */
  function medir() {
    var ancho = caja.clientWidth;
    var alto = caja.clientHeight || Math.round(ancho * 0.66);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    lienzo.width = Math.round(ancho * dpr);
    lienzo.height = Math.round(alto * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    lienzo.dataset.ancho = String(ancho);
    lienzo.dataset.alto = String(alto);
    return { ancho: ancho, alto: alto };
  }

  function medidas() {
    return {
      ancho: Number(lienzo.dataset.ancho) || caja.clientWidth,
      alto: Number(lienzo.dataset.alto) || caja.clientHeight
    };
  }

  function escalaBase() {
    var m = medidas();
    return Math.max(m.ancho / anchoImagen(), m.alto / altoImagen());
  }

  function limitar() {
    var m = medidas();
    var anchoVisible = m.ancho / escala;
    var altoVisible = m.alto / escala;
    if (anchoVisible >= anchoImagen()) centroX = anchoImagen() / 2;
    else centroX = Math.min(Math.max(centroX, anchoVisible / 2), anchoImagen() - anchoVisible / 2);
    if (altoVisible >= altoImagen()) centroY = altoImagen() / 2;
    else centroY = Math.min(Math.max(centroY, altoVisible / 2), altoImagen() - altoVisible / 2);
  }

  function dibujar() {
    if (!activo || !imagen) return;
    limitar();
    var m = medidas();
    ctx.clearRect(0, 0, m.ancho, m.alto);
    ctx.fillStyle = '#0d0d0d';
    ctx.fillRect(0, 0, m.ancho, m.alto);
    var x = centroX - (m.ancho / 2) / escala;
    var y = centroY - (m.alto / 2) / escala;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(imagen, -x * escala, -y * escala, anchoImagen() * escala, altoImagen() * escala);
  }

  /* el único nivel: si está completa se acerca, si está acercada se aleja */
  function sentidoSiguiente() {
    return nivel >= NIVELES.length - 1 ? -1 : 1;
  }

  function aplicarNivel(punto) {
    escala = escalaBase() * NIVELES[nivel];
    if (punto) { centroX = punto.x; centroY = punto.y; }
    /* la manita sólo cuando la obra está acercada: si está completa, la lupa */
    lienzo.classList.toggle('acercado', nivel > 0);
    dibujar();
  }

  function cambiarNivel(clienteX, clienteY) {
    var punto = null;
    if (clienteX != null) {
      var r = lienzo.getBoundingClientRect();
      punto = {
        x: (clienteX - r.left - r.width / 2) / escala + centroX,
        y: (clienteY - r.top - r.height / 2) / escala + centroY
      };
    }
    nivel = nivel > 0 ? 0 : 1;
    aplicarNivel(punto);
  }

  /* ---------- abrir / cerrar ---------- */
  function activar() {
    if (activo) { desactivar(); return; }
    boton.disabled = true;
    pedirToken().then(function (datos) {
      if (!datos || !datos.ok) { boton.hidden = true; boton.disabled = false; return; }
      var url = '/api/zoom/' + encodeURIComponent(idObra) + '?t=' + encodeURIComponent(datos.t) + '&e=' + datos.exp;
      return fetch(url, { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error('sin imagen'); return r.blob(); })
        .then(decodificar)
        .then(function (bmp) {
          imagen = bmp;
          if (!lienzo) {
            lienzo = document.createElement('canvas');
            lienzo.className = 'zoom-inline';
            lienzo.addEventListener('contextmenu', function (e) { e.preventDefault(); });
            lienzo.addEventListener('dragstart', function (e) { e.preventDefault(); });
            caja.appendChild(lienzo);
            conectarGestos();
          }
          ctx = lienzo.getContext('2d');
          lienzo.style.display = 'block';
          activo = true;
          caja.classList.add('zoom-activo');
          boton.innerHTML = ICO_CERRAR;
          boton.setAttribute('aria-label', 'Cerrar el detalle');
          medir();
          nivel = 0;                       /* se abre con la obra completa */
          escala = escalaBase();
          centroX = anchoImagen() / 2;
          centroY = altoImagen() / 2;
          aplicarNivel(null);
        })
        .catch(function () { /* si falla, queda la imagen normal */ });
    }).finally(function () { boton.disabled = false; });
  }

  function desactivar() {
    activo = false;
    arrastrando = false;
    caja.classList.remove('zoom-activo');
    boton.innerHTML = ICO_LUPA;
    boton.setAttribute('aria-label', 'Ver detalle en alta resolución');
    if (lienzo) { lienzo.classList.remove('acercado', 'arrastrando'); lienzo.style.display = 'none'; }
  }

  /* ---------- gestos ---------- */
  function conectarGestos() {
    lienzo.addEventListener('mousedown', function (e) {
      movido = 0;
      desdeLienzo = true;
      if (nivel === 0) return;           /* completa: el clic acerca, no arrastra */
      arrastrando = true;
      ultimo = { x: e.clientX, y: e.clientY };
      lienzo.classList.add('arrastrando');
      e.preventDefault();
    });
    window.addEventListener('mousemove', function (e) {
      if (!arrastrando) return;
      movido += Math.abs(e.clientX - ultimo.x) + Math.abs(e.clientY - ultimo.y);
      centroX -= (e.clientX - ultimo.x) / escala;
      centroY -= (e.clientY - ultimo.y) / escala;
      ultimo = { x: e.clientX, y: e.clientY };
      dibujar();
    });
    window.addEventListener('mouseup', function (e) {
      if (!desdeLienzo) return;          /* el clic tiene que empezar en la imagen */
      desdeLienzo = false;
      var fueClic = movido < 6;
      arrastrando = false;
      lienzo.classList.remove('arrastrando');
      if (fueClic && e && e.clientX != null) cambiarNivel(e.clientX, e.clientY);
    });
    lienzo.addEventListener('dblclick', function (e) {
      e.preventDefault();
      desactivar();
    });

    var inicioTiempo = 0;

    lienzo.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;   /* dos dedos: se ignora */
      var t = e.touches[0];
      inicioTiempo = Date.now();
      arrastrando = true;
      movido = 0;
      ultimo = { x: t.clientX, y: t.clientY };
    }, { passive: true });

    lienzo.addEventListener('touchmove', function (e) {
      if (!arrastrando) return;
      var t = e.touches[0];
      if (!t) return;
      var dx = t.clientX - ultimo.x, dy = t.clientY - ultimo.y;
      movido += Math.abs(dx) + Math.abs(dy);
      if (nivel === 0) return;              /* completa: la página hace scroll */
      centroX -= dx / escala;
      centroY -= dy / escala;
      ultimo = { x: t.clientX, y: t.clientY };
      dibujar();
      e.preventDefault();
    }, { passive: false });

    lienzo.addEventListener('touchend', function (e) {
      if (e.touches.length > 0) return;
      var fueToque = arrastrando && movido < 12 && (Date.now() - inicioTiempo) < 500;
      arrastrando = false;
      if (fueToque) cambiarNivel(null, null);   /* un toque acerca, otro aleja */
    });

    window.addEventListener('resize', function () { if (activo) { medir(); aplicarNivel(null); } });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && activo) desactivar();
    });
  }

  /* Permite que la ficha cierre el zoom al cambiar de foto */
  window.cerrarZoomObra = function () { if (activo) desactivar(); };

  /* ---------- móvil: sin visor, la obra entera a pantalla completa ----------
     En el teléfono el zoom con el visor es redundante: se toca la imagen y se
     ve en HD a pantalla completa, y con los dedos se amplía la pantalla. */
  function verCompleta(bmp) {
    var capa = document.createElement('div');
    capa.className = 'ver-completa';
    var cv = document.createElement('canvas');
    cv.className = 'ver-completa__lienzo';
    cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    capa.appendChild(cv);
    var cerrar = document.createElement('button');
    cerrar.type = 'button';
    cerrar.className = 'ver-completa__cerrar';
    cerrar.setAttribute('aria-label', 'Cerrar');
    cerrar.textContent = '×';
    capa.appendChild(cerrar);
    document.body.appendChild(capa);
    document.documentElement.classList.add('con-ver-completa');

    function pintar() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      var w = capa.clientWidth || window.innerWidth;
      var h = capa.clientHeight || window.innerHeight;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      cv.style.width = w + 'px';
      cv.style.height = h + 'px';
      var c = cv.getContext('2d');
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.clearRect(0, 0, w, h);
      var iw = bmp.width, ih = bmp.height;
      var escala = Math.min(w / iw, h / ih);
      var dw = iw * escala, dh = ih * escala;
      c.drawImage(bmp, (w - dw) / 2, (h - dh) / 2, dw, dh);
    }
    pintar();

    function quitar() {
      window.removeEventListener('resize', pintar);
      document.documentElement.classList.remove('con-ver-completa');
      capa.remove();
    }
    window.addEventListener('resize', pintar);
    capa.addEventListener('click', quitar);
    cerrar.addEventListener('click', function (e) { e.stopPropagation(); quitar(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') quitar(); }, { once: true });
  }

  function abrirCompleta() {
    pedirToken().then(function (datos) {
      if (!datos || !datos.ok) return;
      var url = '/api/zoom/' + encodeURIComponent(idObra) + '?t=' + encodeURIComponent(datos.t) + '&e=' + datos.exp;
      fetch(url, { cache: 'no-store' })
        .then(function (r) { if (!r.ok) throw new Error('sin imagen'); return r.blob(); })
        .then(decodificar)
        .then(verCompleta)
        .catch(function () { /* si falla, queda la imagen de la página */ });
    });
  }

  if (window.matchMedia && window.matchMedia('(max-width: 900px)').matches) {
    if (boton) boton.hidden = true;          /* en el teléfono no hay visor */
    var imgMovil = document.querySelector('.detail-image-container img');
    if (imgMovil) {
      imgMovil.style.cursor = 'zoom-in';
      imgMovil.addEventListener('click', function (e) { e.preventDefault(); abrirCompleta(); });
    }
    return;
  }

  /* ---------- arranque ---------- */
  pedirToken().then(function (datos) {
    if (!datos || !datos.ok) { boton.hidden = true; return; }
    window.zoomObraDisponible = true;
    if (typeof window.actualizarBotonZoom === 'function') window.actualizarBotonZoom();
    else boton.hidden = false;
    boton.addEventListener('click', function (e) { e.stopPropagation(); activar(); });
  });
})();
