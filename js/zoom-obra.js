/* Zoom dentro del recuadro de la imagen principal (sin ventana aparte).
   - El HD se pide con un token de corta vida y se dibuja en un canvas.
   - Tres pasos: 0 = obra completa, 1 = al abrir, 2 = máximo. Al llegar al
     máximo, los clics y los gestos retroceden.
   - Escritorio: clic para avanzar, arrastrar para mover, doble clic cierra.
   - Teléfono: un dedo arrastra la imagen, dos dedos (pellizco) acercan o
     alejan un paso, doble toque cierra. Fuera de la imagen la página sigue
     desplazándose normal. */
(function () {
  'use strict';

  var boton = document.getElementById('btn-zoom');
  var img = document.getElementById('imagen-grande');
  if (!boton || !img) return;

  var caja = img.parentNode;
  var idObra = new URLSearchParams(location.search).get('id') || '';
  if (!idObra) { boton.hidden = true; return; }

  var lienzo = null, ctx = null, imagen = null, activo = false;
  var nivel = 1, direccion = 1, escala = 1, centroX = 0, centroY = 0;
  var arrastrando = false, ultimo = null, movido = 0, temporizadorClic = null;
  var NIVELES = [1, 2.4, 3.4];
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

  function sentidoSiguiente() {
    if (nivel >= NIVELES.length - 1) return -1;
    if (nivel <= 0) return 1;
    return direccion;
  }

  function aplicarNivel(punto) {
    escala = escalaBase() * NIVELES[nivel];
    if (punto) { centroX = punto.x; centroY = punto.y; }
    lienzo.classList.toggle('alejando', sentidoSiguiente() < 0);
    dibujar();
  }

  function cambiarNivel(delta, clienteX, clienteY) {
    var punto = null;
    if (clienteX != null) {
      var r = lienzo.getBoundingClientRect();
      punto = {
        x: (clienteX - r.left - r.width / 2) / escala + centroX,
        y: (clienteY - r.top - r.height / 2) / escala + centroY
      };
    }
    direccion = sentidoSiguiente();
    nivel = Math.max(0, Math.min(NIVELES.length - 1, nivel + delta));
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
          nivel = 1; direccion = 1;
          escala = escalaBase() * NIVELES[1];
          centroX = anchoImagen() / 2;
          centroY = altoImagen() / 2;
          dibujar();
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
    if (lienzo) { lienzo.classList.remove('alejando'); lienzo.style.display = 'none'; }
  }

  /* ---------- gestos ---------- */
  function conectarGestos() {
    lienzo.addEventListener('mousedown', function (e) {
      arrastrando = true; movido = 0;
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
      var fueClic = arrastrando && movido < 6;
      arrastrando = false;
      lienzo.classList.remove('arrastrando');
      if (fueClic && e && e.clientX != null) {
        var x = e.clientX, y = e.clientY;
        clearTimeout(temporizadorClic);
        temporizadorClic = setTimeout(function () { cambiarNivel(sentidoSiguiente(), x, y); }, 230);
      }
    });
    lienzo.addEventListener('dblclick', function (e) {
      clearTimeout(temporizadorClic);
      e.preventDefault();
      desactivar();
    });

    var pinchInicio = 0, pinchHecho = false, ultimoToque = 0;

    function distancia(a, b) {
      var dx = a.clientX - b.clientX, dy = a.clientY - b.clientY;
      return Math.sqrt(dx * dx + dy * dy);
    }

    lienzo.addEventListener('touchstart', function (e) {
      if (e.touches.length === 2) {
        pinchInicio = distancia(e.touches[0], e.touches[1]);
        pinchHecho = false;
        e.preventDefault();
        return;
      }
      var t = e.touches[0];
      if (!t) return;
      var ahora = Date.now();
      if (ahora - ultimoToque < 280) { desactivar(); ultimoToque = 0; e.preventDefault(); return; }
      ultimoToque = ahora;
      arrastrando = true; movido = 0;
      ultimo = { x: t.clientX, y: t.clientY };
      e.preventDefault();
    }, { passive: false });

    lienzo.addEventListener('touchmove', function (e) {
      if (e.touches.length === 2) {
        if (pinchHecho || !pinchInicio) { e.preventDefault(); return; }
        var d = distancia(e.touches[0], e.touches[1]);
        var ratio = d / pinchInicio;
        if (ratio > 1.3) { cambiarNivel(1); pinchHecho = true; }
        else if (ratio < 0.77) { cambiarNivel(-1); pinchHecho = true; }
        e.preventDefault();
        return;
      }
      if (!arrastrando) return;
      var t = e.touches[0];
      if (!t) return;
      centroX -= (t.clientX - ultimo.x) / escala;
      centroY -= (t.clientY - ultimo.y) / escala;
      ultimo = { x: t.clientX, y: t.clientY };
      dibujar();
      e.preventDefault();
    }, { passive: false });

    lienzo.addEventListener('touchend', function (e) {
      if (e.touches.length === 0) { arrastrando = false; pinchInicio = 0; pinchHecho = false; }
    });

    window.addEventListener('resize', function () { if (activo) { medir(); aplicarNivel(null); } });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && activo) desactivar();
    });
  }

  /* Permite que la ficha cierre el zoom al cambiar de foto */
  window.cerrarZoomObra = function () { if (activo) desactivar(); };

  /* ---------- arranque ---------- */
  pedirToken().then(function (datos) {
    if (!datos || !datos.ok) { boton.hidden = true; return; }
    window.zoomObraDisponible = true;
    if (typeof window.actualizarBotonZoom === 'function') window.actualizarBotonZoom();
    else boton.hidden = false;
    boton.addEventListener('click', function (e) { e.stopPropagation(); activar(); });
  });
})();
