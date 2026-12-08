/* Visor de zoom de la imagen principal.
   - Pide un token de corta vida y trae el HD solo para dibujarlo en un canvas.
   - No hay <img>: no se puede «guardar imagen como» ni abrir en otra pestaña.
   - Se ve siempre una porción: nunca la obra completa a tamaño grande. */
(function () {
  'use strict';

  var boton = document.getElementById('btn-zoom');
  if (!boton) return;

  var idObra = new URLSearchParams(location.search).get('id') || '';
  if (!idObra) { boton.hidden = true; return; }

  var visor, lienzo, ctx, imagen, aviso;
  var escala = 1, centroX = 0, centroY = 0, arrastrando = false, ultimo = null;
  var listo = false;
  /* Tres pasos: 0 = la obra completa en el marco, 1 = al abrir, 2 = el máximo.
     Cada clic avanza un paso; al llegar al máximo, los clics retroceden. */
  var NIVELES = [1, 2.4, 3.4];
  var nivel = 1;
  var direccion = 1;      /* +1 acerca, -1 aleja */

  /* --- token --- */
  function pedirToken() {
    return fetch('/api/zoom/token/' + encodeURIComponent(idObra), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }

  /* --- decodificación: bitmap si se puede, <img> oculto como respaldo --- */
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
      var listo = false;
      var reloj = setTimeout(function () {
        if (listo) return;
        listo = true;
        porImagen(blob).then(resolver, rechazar);
      }, 3000);
      createImageBitmap(blob).then(function (bmp) {
        if (listo) return;
        listo = true;
        clearTimeout(reloj);
        resolver(bmp);
      }).catch(function () {
        if (listo) return;
        listo = true;
        clearTimeout(reloj);
        porImagen(blob).then(resolver, rechazar);
      });
    });
  }

  /* --- montaje del visor --- */
  function construir() {
    visor = document.createElement('div');
    visor.className = 'zoom-visor';
    visor.hidden = true;
    visor.innerHTML =
      '<div class="zoom-caja">' +
        '<button type="button" class="zoom-cerrar" aria-label="Cerrar">✕</button>' +
        '<canvas class="zoom-lienzo"></canvas>' +
        '<p class="zoom-ayuda">Clic para acercar · arrastrá para mover · doble clic para volver · Esc para cerrar</p>' +
      '</div>';
    document.body.appendChild(visor);

    lienzo = visor.querySelector('.zoom-lienzo');
    ctx = lienzo.getContext('2d');
    aviso = visor.querySelector('.zoom-ayuda');

    visor.querySelector('.zoom-cerrar').addEventListener('click', cerrar);
    visor.addEventListener('click', function (e) { if (e.target === visor) cerrar(); });

    lienzo.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    lienzo.addEventListener('dragstart', function (e) { e.preventDefault(); });
    lienzo.addEventListener('mousedown', empezarArrastre);
    window.addEventListener('mousemove', mover);
    window.addEventListener('mouseup', soltar);
    lienzo.addEventListener('touchstart', empezarToque, { passive: false });
    lienzo.addEventListener('touchmove', moverToque, { passive: false });
    lienzo.addEventListener('touchend', soltar);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !visor.hidden) cerrar();
    });
    window.addEventListener('resize', function () { if (!visor.hidden) acomodar(); });
  }

  function anchoImagen() { return imagen.naturalWidth || imagen.width; }
  function altoImagen() { return imagen.naturalHeight || imagen.height; }

  function dimensiones() {
    var ancho = Math.min(window.innerWidth - 32, 1100);
    var alto = Math.round(window.innerHeight * 0.82);
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    lienzo.style.width = ancho + 'px';
    lienzo.style.height = alto + 'px';
    lienzo.width = Math.round(ancho * dpr);
    lienzo.height = Math.round(alto * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ancho: ancho, alto: alto };
  }

  /* escala mínima para que la imagen llene el marco */
  function escalaBase() {
    var c = { ancho: lienzo.clientWidth, alto: lienzo.clientHeight };
    return Math.max(c.ancho / anchoImagen(), c.alto / altoImagen());
  }

  function limitar() {
    var escalaMin = escalaBase() * 1.02;
    var anchoVisible = lienzo.clientWidth / escala;
    var altoVisible = lienzo.clientHeight / escala;
    if (anchoVisible > anchoImagen()) centroX = anchoImagen() / 2;
    else centroX = Math.min(Math.max(centroX, anchoVisible / 2), anchoImagen() - anchoVisible / 2);
    if (altoVisible > altoImagen()) centroY = altoImagen() / 2;
    else centroY = Math.min(Math.max(centroY, altoVisible / 2), altoImagen() - altoVisible / 2);
    if (escala < escalaMin) escala = escalaMin;
  }

  function dibujar() {
    if (!listo) return;
    limitar();
    var ancho = lienzo.clientWidth, alto = lienzo.clientHeight;
    ctx.clearRect(0, 0, ancho, alto);
    ctx.fillStyle = '#0d0d0d';
    ctx.fillRect(0, 0, ancho, alto);
    var x = centroX - (ancho / 2) / escala;
    var y = centroY - (alto / 2) / escala;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(imagen, -x * escala, -y * escala, anchoImagen() * escala, altoImagen() * escala);
  }

  function acomodar() {
    dimensiones();
    dibujar();
  }

  /* --- gestos --- */
  function puntoEnImagen(clienteX, clienteY) {
    var r = lienzo.getBoundingClientRect();
    var x = (clienteX - r.left - r.width / 2) / escala + centroX;
    var y = (clienteY - r.top - r.height / 2) / escala + centroY;
    return { x: x, y: y };
  }

  /* Qué haría el próximo clic: en los extremos cambia el sentido */
  function sentidoSiguiente() {
    if (nivel >= NIVELES.length - 1) return -1;
    if (nivel <= 0) return 1;
    return direccion;
  }

  function aplicarNivel(punto) {
    escala = escalaBase() * NIVELES[nivel];
    if (punto) { centroX = punto.x; centroY = punto.y; }
    var sentido = sentidoSiguiente();
    lienzo.classList.toggle('alejando', sentido < 0);
    aviso.textContent = sentido < 0
      ? 'Clic para alejar · arrastrá para mover · Esc para cerrar'
      : 'Clic para acercar · arrastrá para mover · Esc para cerrar';
    dibujar();
  }

  function siguienteNivel(clienteX, clienteY) {
    var punto = (clienteX != null) ? puntoEnImagen(clienteX, clienteY) : null;
    direccion = sentidoSiguiente();
    nivel = Math.max(0, Math.min(NIVELES.length - 1, nivel + direccion));
    aplicarNivel(punto);
  }

  var movido = 0, temporizadorClic = null;

  function empezarArrastre(e) {
    arrastrando = true;
    movido = 0;
    ultimo = { x: e.clientX, y: e.clientY };
    lienzo.classList.add('arrastrando');
    e.preventDefault();
  }

  function mover(e) {
    if (!arrastrando || !listo) return;
    movido += Math.abs(e.clientX - ultimo.x) + Math.abs(e.clientY - ultimo.y);
    centroX -= (e.clientX - ultimo.x) / escala;
    centroY -= (e.clientY - ultimo.y) / escala;
    ultimo = { x: e.clientX, y: e.clientY };
    dibujar();
  }

  function soltar(e) {
    var fueClic = arrastrando && movido < 6;
    arrastrando = false;
    ultimo = null;
    if (lienzo) lienzo.classList.remove('arrastrando');
    if (fueClic && listo && e && e.clientX) {
      /* se espera un instante para no chocar con el doble clic */
      var x = e.clientX, y = e.clientY;
      clearTimeout(temporizadorClic);
      temporizadorClic = setTimeout(function () { siguienteNivel(x, y); }, 230);
    }
  }

  function empezarToque(e) {
    var t = e.touches[0];
    if (!t) return;
    arrastrando = true;
    ultimo = { x: t.clientX, y: t.clientY };
    e.preventDefault();
  }

  function moverToque(e) {
    if (!arrastrando || !listo) return;
    var t = e.touches[0];
    if (!t) return;
    centroX -= (t.clientX - ultimo.x) / escala;
    centroY -= (t.clientY - ultimo.y) / escala;
    ultimo = { x: t.clientX, y: t.clientY };
    dibujar();
    e.preventDefault();
  }

  /* --- abrir y cerrar --- */
  function abrir() {
    pedirToken().then(function (datos) {
      if (!datos || !datos.ok) { boton.hidden = true; return; }
      var url = '/api/zoom/' + encodeURIComponent(idObra) + '?t=' + encodeURIComponent(datos.t) + '&e=' + datos.exp;
      return fetch(url, { cache: 'no-store' })
        .then(function (r) {
          if (!r.ok) throw new Error('sin imagen');
          return r.blob();
        })
        .then(decodificar)
        .then(function (bmp) {
          imagen = bmp;
          listo = true;
          visor.hidden = false;
          document.body.classList.add('zoom-abierto');
          dimensiones();
          nivel = 1;
          direccion = 1;
          escala = escalaBase() * NIVELES[1];
          centroX = anchoImagen() / 2;
          centroY = altoImagen() / 2;
          lienzo.classList.remove('alejando');
          dibujar();
        })
        .catch(function () {
          alert('No se pudo abrir el detalle de la obra.');
        });
    });
  }

  function cerrar() {
    visor.hidden = true;
    visor.querySelector('.zoom-lienzo').getContext('2d').clearRect(0, 0, 4000, 4000);
    document.body.classList.remove('zoom-abierto');
    if (imagen && imagen.close) { imagen.close(); imagen = null; }
    listo = false;
  }

  /* --- arranque: el botón solo aparece si la obra tiene HD --- */
  pedirToken().then(function (datos) {
    if (!datos || !datos.ok) { boton.hidden = true; return; }
    boton.hidden = false;
    boton.addEventListener('click', function () {
      if (!visor) construir();
      abrir();
    });
  });

  document.addEventListener('dblclick', function (e) {
    if (!visor || visor.hidden) return;
    if (e.target !== lienzo) return;
    clearTimeout(temporizadorClic);
    nivel = 1;
    direccion = 1;
    aplicarNivel({ x: anchoImagen() / 2, y: altoImagen() / 2 });
  });
})();
