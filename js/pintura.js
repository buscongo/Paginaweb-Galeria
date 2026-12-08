/* ========================================
   pintura.js — Página de detalle de una obra
   Layout 3: Grid 1fr/1fr tipo catálogo editorial
   ======================================== */

document.addEventListener('DOMContentLoaded', async function () {
  inicializarNav();
  await aplicarIdioma();
  await obtenerSeries();

  var id = new URLSearchParams(window.location.search).get('id');
  if (!id) { mostrarError(); return; }

  var o = await obtenerObra(id);
  if (!o) { mostrarError(); return; }

  renderizarDetalle(o);
});

/* El HD no se publica: su versión pública es el medium del mismo nombre */
function capitalizarSerie(txt) {
  var v = String(txt == null ? '' : txt);
  return v ? v.charAt(0).toUpperCase() + v.slice(1) : v;
}

function versionMedium(ruta) {
  return String(ruta || '').replace(/_hd\.(jpe?g|png|webp)$/i, '_medium.$1');
}

function mostrarError() {
  var titulo = document.getElementById('pintura-titulo');
  var meta = document.getElementById('pintura-meta-texto');
  if (titulo) titulo.textContent = 'Obra no encontrada';
  if (meta) meta.textContent = 'Revisa el enlace o vuelve a la galería.';
}

function renderizarDetalle(o) {
  // Títulos
  var titulo = document.getElementById('pintura-titulo');
  var tituloD = document.getElementById('pintura-titulo-detalle');
  if (titulo) titulo.textContent = o.titulo;
  if (tituloD) tituloD.textContent = o.titulo;
  document.title = o.titulo + ' — Andrés Ramírez Ortíz';

  // Hero detalle: fondo 2k de la obra (efecto frost vía .hero-overlay)
  var heroFondo = document.getElementById('hero-fondo');
  if (heroFondo && o.imagenMedium) heroFondo.style.backgroundImage = 'url("' + o.imagenMedium + '")';

  // Serie
  var s = buscarSerie(o.serieId);
  var ns = s ? capitalizarSerie(s.tema) : t('sinSerie');

  // Precio: el botón abre una ventana para solicitar el precio por correo.
  var btnPrecio = document.getElementById('btn-ver-precio');

  /* Los estudios y bocetos no se venden: sin botón de precio */
  var esEstudio = (o.tipo === 'estudio' || o.tipo === 'boceto');
  if (esEstudio) {
    var cajaPrecio = document.getElementById('precio-caja');
    if (cajaPrecio) cajaPrecio.hidden = true;
    if (btnPrecio) btnPrecio.hidden = true;
  }
  var ovSolicitud = document.getElementById('solicitud-overlay');
  var txtObra = document.getElementById('solicitud-obra');
  var formSolicitud = document.getElementById('form-solicitud');

  function cerrarSolicitud() {
    if (!ovSolicitud) return;
    ovSolicitud.classList.remove('activo');
    document.body.style.overflow = '';
  }

  if (btnPrecio && ovSolicitud) {
    if (txtObra) txtObra.textContent = o.titulo + ' · ' + (o.ancho || '') + ' × ' + (o.alto || '') + ' cm';

    /* El mensaje ya viene escrito con el nombre de la obra: se puede editar */
    var txtMensaje = document.getElementById('solicitud-mensaje');
    function mensajeInicial() {
      if (txtMensaje) txtMensaje.value = 'Me interesa la obra «' + o.titulo + '».';
    }
    mensajeInicial();

    btnPrecio.onclick = function () {
      var botonEnvio = document.getElementById('solicitud-enviar');
      if (botonEnvio) {
        botonEnvio.disabled = false;
        botonEnvio.textContent = 'Enviar solicitud';
        botonEnvio.classList.remove('enviada');
      }
      if (!txtMensaje || !txtMensaje.value.trim()) mensajeInicial();
      var avisoPrev = document.getElementById('solicitud-aviso');
      if (avisoPrev) { avisoPrev.textContent = ''; avisoPrev.classList.remove('error'); }
      ovSolicitud.classList.add('activo');
      document.body.style.overflow = 'hidden';
    };

    var cerrarBtn = document.getElementById('solicitud-cerrar');
    if (cerrarBtn) cerrarBtn.onclick = cerrarSolicitud;
    ovSolicitud.addEventListener('click', function (e) {
      if (e.target === ovSolicitud) cerrarSolicitud();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') cerrarSolicitud();
    });

    if (formSolicitud) {
      formSolicitud.addEventListener('submit', async function (e) {
        e.preventDefault();
        var nombre = (document.getElementById('solicitud-nombre') || {}).value || '';
        var correo = (document.getElementById('solicitud-correo') || {}).value || '';
        var mensaje = (document.getElementById('solicitud-mensaje') || {}).value || '';
        var aviso = document.getElementById('solicitud-aviso');
        var boton = document.getElementById('solicitud-enviar');

        nombre = nombre.trim();
        correo = correo.trim();
        mensaje = mensaje.trim();

        function decir(texto, error) {
          if (!aviso) return;
          aviso.textContent = texto;
          aviso.classList.toggle('error', !!error);
        }

        if (!nombre || !correo || !mensaje) {
          decir('Completá todos los campos para enviar la solicitud.', true);
          return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) {
          decir('Revisá el correo: parece que falta algo.', true);
          return;
        }

        var datos = {
          'Nombre': nombre,
          'Correo': correo,
          'Mensaje': mensaje,
          'Obra': o.titulo,
          'Enviado desde la página': 'andresramirezortiz.com',
          _subject: 'Solicitud de precio: ' + o.titulo,
          _replyto: correo,
          _template: 'table'
        };

        var arranque = Date.now();
        if (boton) {
          boton.disabled = true;
          boton.textContent = 'Enviando…';
          boton.classList.add('enviada');   /* verde desde que empieza a enviar */
        }
        decir('Enviando la solicitud…');

        function terminarBien() {
          decir('Solicitud enviada. Te responderé a ' + correo + '.');
          formSolicitud.reset();
          if (boton) {
            boton.classList.add('enviada');
            boton.textContent = 'Solicitud enviada';
            boton.disabled = true;
          }
          setTimeout(function () {
            cerrarSolicitud();
            if (boton) {
              boton.classList.remove('enviada');
              boton.textContent = 'Enviar solicitud';
              boton.disabled = false;
            }
            mensajeInicial();
          }, 1400);
        }

        var guardada = false;

        /* 1) el servidor guarda la solicitud: es la vía principal y tarda nada */
        try {
          var rs = await fetch('/api/solicitud', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              nombre: nombre, correo: correo,
              mensaje: mensaje, obra: o.titulo
            })
          });
          var ds = await rs.json();
          guardada = !!(ds && ds.ok);
        } catch (err) { guardada = false; }

        if (guardada) {
          /* los avisos (Telegram / correo) los manda el servidor */
          /* el «Enviando…» verde se ve al menos medio segundo */
          var falta = 500 - (Date.now() - arranque);
          if (falta > 0) await new Promise(function (r) { setTimeout(r, falta); });
          terminarBien();
          return;
        }

        decir('No se pudo enviar. Probá de nuevo o escribí a buscongo@gmail.com.', true);
        if (boton) {
          boton.disabled = false;
          boton.textContent = 'Enviar solicitud';
          boton.classList.remove('enviada');
        }
      });
    }
  }

  // Ficha técnica
  var fichaEl = document.getElementById('ficha-tecnica');
  if (fichaEl) {
    /* Solo se muestra lo que de verdad está cargado en la obra */
    var partes = [];
    function filaFicha(etiqueta, valor, clase) {
      if (valor === null || valor === undefined || valor === '') return;
      partes.push('<div class="ficha-item"><span class="ficha-label">' + etiqueta + '</span>' +
        '<span class="ficha-value' + (clase ? ' ' + clase : '') + '">' + valor + '</span></div>');
    }

    if (o.ancho && o.alto) filaFicha(t('tamaño'), o.ancho + ' × ' + o.alto + ' cm');
    var materialesP = materialesDeObra(o) || o.tecnica || '';
    if (materialesP) filaFicha(t('materialesTecnica'), escaparHTML(materialesP));
    if (o.anio) filaFicha(t('anio'), o.anio);
    if (ns && ns !== t('sinSerie')) filaFicha(t('serie'), escaparHTML(ns), 'serie-nombre');
    if (!esEstudio) {
      filaFicha(t('disponibilidad'), o.disponible ? t('disponible') : t('noDisponible'),
        o.disponible ? 'disponible-si' : 'disponible-no');
    }

    fichaEl.innerHTML = partes.join('');
  }

  /* Botón «Siguiente obra»: la que sigue en la misma serie; si es la última,
     pasa a «Siguiente serie» y lleva a la primera obra de la serie siguiente. */
  cablearSiguiente(o);

  // Fotos = [portada] + detalles (portada también entra al carousel)
  var fotos = [];
  /* La principal va primero: se usa su medium, nunca el thumbnail de tarjeta */
  var vistaPrincipal = o.imagenMedium || o.imagen || '';
  if (vistaPrincipal) fotos.push({ thumb: o.imagen || vistaPrincipal, view: vistaPrincipal });
  (o.detalles || []).forEach(function (d) {
    if (!d || !d.thumb) return;
    var vista = d.medium || (d.hd ? versionMedium(d.hd) : d.thumb);
    fotos.push({ thumb: d.thumb, view: vista });
  });

  var imgGrande = document.getElementById('imagen-grande');
  var car = document.getElementById('detalles-carousel');
  var sec = document.getElementById('seccion-detalles');
  if (!imgGrande || !car) return;

  /* Si la obra no tiene fotos de detalle, la franja entera (título y tira de
     miniaturas) no se muestra: con el visor de la imagen principal no hace falta. */
  if (!(o.detalles && o.detalles.length) && sec) {
    sec.hidden = true;
    sec.style.display = 'none';
  }

  if (fotos.length === 0) {
    if (sec) sec.style.display = 'none';
    if (o.imagen) imgGrande.src = o.imagen;
    imgGrande.alt = o.titulo;
    return;
  }

  // Imagen grande y zoom usan siempre el tamaño mediano (1200 px): el HD no se publica
  var indiceActual = 0;
  imgGrande.src = fotos[0].view || fotos[0].thumb;
  imgGrande.alt = o.titulo;
  imgGrande.style.cursor = 'default';

  // Fotos del proceso: una fila de miniaturas que se abren en el visor principal
  var fotosProceso = (o.fotosProceso || []).filter(Boolean).map(function (f) {
    return { thumb: f.thumb || f.medium || '', view: f.medium || f.thumb || '' };
  });

  function documentoProceso() {
    return document.getElementById('proceso-galeria');
  }

  (function pintarProceso() {
    var secProceso = document.getElementById('seccion-proceso');
    var cont = documentoProceso();
    if (!secProceso || !cont) return;

    if (!fotosProceso.length) { secProceso.hidden = true; return; }

    cont.className = 'carousel';
    cont.innerHTML = '';
    fotosProceso.forEach(function (f, i) {
      var th = document.createElement('img');
      th.src = f.thumb;
      th.alt = 'Proceso ' + (i + 1);
      th.className = 'carousel-thumb';
      th.loading = 'lazy';
      th.addEventListener('click', function () { activar(fotosProceso, cont, i); });
      cont.appendChild(th);
    });

    secProceso.hidden = false;
  })();

  /* Las dos filas de miniaturas (detalles y proceso) se recorren con ‹ › */
  function envolverConFlechas(cont) {
    if (!cont || !cont.parentNode || cont.parentNode.classList.contains('fila-thumbs')) return;
    var fila = document.createElement('div');
    fila.className = 'fila-thumbs';
    cont.parentNode.insertBefore(fila, cont);

    var izq = document.createElement('button');
    izq.type = 'button';
    izq.className = 'fila-thumb-nav izq';
    izq.setAttribute('aria-label', 'Ver fotos anteriores');
    izq.textContent = '‹';

    var der = document.createElement('button');
    der.type = 'button';
    der.className = 'fila-thumb-nav der';
    der.setAttribute('aria-label', 'Ver más fotos');
    der.textContent = '›';

    fila.appendChild(izq);
    fila.appendChild(cont);
    fila.appendChild(der);

    function correr(signo) {
      cont.scrollBy({ left: signo * Math.round(cont.clientWidth * 0.8), behavior: 'smooth' });
    }
    izq.addEventListener('click', function () { correr(-1); });
    der.addEventListener('click', function () { correr(1); });

    function estado() {
      izq.hidden = cont.scrollLeft <= 2;
      der.hidden = cont.scrollLeft + cont.clientWidth >= cont.scrollWidth - 2;
    }
    cont.addEventListener('scroll', estado);
    window.addEventListener('resize', estado);
    setTimeout(estado, 150);
    estado();
  }

  envolverConFlechas(car);
  envolverConFlechas(documentoProceso());

  /* Pasar de una foto a otra de corrido: portada, detalles y proceso */
  function pasoFoto(d) {
    var i = indiceActual + d;
    if (i >= 0 && i < secuencia.length) { irAFoto(i); return; }
    if (d > 0) {
      if (secuencia === fotos && fotosProceso.length) activar(fotosProceso, documentoProceso(), 0);
    } else if (secuencia === fotosProceso && fotos.length) {
      activar(fotos, car, fotos.length - 1);
    }
  }

  /* Flechas sobre la imagen grande: aparecen al acercarse a los lados */
  (function flechasGrandes() {
    var caja = imgGrande.parentNode;
    if (!caja || caja.querySelector('.foto-flecha')) return;
    if (fotos.length + fotosProceso.length < 2) return;

    var izq = document.createElement('button');
    izq.type = 'button';
    izq.className = 'foto-flecha foto-flecha-izq';
    izq.setAttribute('aria-label', 'Foto anterior');
    izq.textContent = '‹';
    izq.addEventListener('click', function (e) { e.stopPropagation(); pasoFoto(-1); });

    var der = document.createElement('button');
    der.type = 'button';
    der.className = 'foto-flecha foto-flecha-der';
    der.setAttribute('aria-label', 'Foto siguiente');
    der.textContent = '›';
    der.addEventListener('click', function (e) { e.stopPropagation(); pasoFoto(1); });

    caja.appendChild(izq);
    caja.appendChild(der);
  })();

  /* Qué fotos se están recorriendo: los detalles o las del proceso */
  var secuencia = fotos;
  var contSecuencia = car;

  function activar(lista, contenedor, i) {
    secuencia = lista;
    contSecuencia = contenedor;
    irAFoto(i);
  }

  // Carousel "Detalles": thumbnails; click → 2k en la imagen grande
  car.innerHTML = '';
  fotos.forEach(function (f, i) {
    var th = document.createElement('img');
    th.src = f.thumb;
    th.alt = o.titulo + ' — ' + (i + 1);
    th.className = 'carousel-thumb' + (i === 0 ? ' activa' : '');
    th.addEventListener('click', function () { activar(fotos, car, i); });
    car.appendChild(th);
  });

  function irAFoto(i) {
    if (typeof window.cerrarZoomObra === 'function') window.cerrarZoomObra();
    if (i < 0) i = secuencia.length - 1;
    if (i >= secuencia.length) i = 0;
    imgGrande.src = secuencia[i].view || secuencia[i].thumb;
    indiceActual = i;
    /* se apaga la marca de la otra fila */
    [car, documentoProceso()].forEach(function (caja) {
      if (!caja || caja === contSecuencia) return;
      var otros = caja.querySelectorAll('.carousel-thumb.activa');
      for (var q = 0; q < otros.length; q++) otros[q].classList.remove('activa');
    });
    var all = contSecuencia.querySelectorAll('.carousel-thumb');
    for (var k = 0; k < all.length; k++) all[k].classList.remove('activa');
    if (typeof window.actualizarBotonZoom === 'function') window.actualizarBotonZoom();
    if (all[i]) {
      all[i].classList.add('activa');
      if (all[i].scrollIntoView) {
        try { all[i].scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); } catch (e) {}
      }
    }
  }

  /* Deslizar sobre la imagen grande pasa a los detalles (y vuelve a la portada) */
  var inicioX = 0, inicioY = 0, deslizando = false;
  imgGrande.addEventListener('touchstart', function (e) {
    if (!e.touches || !e.touches.length) return;
    inicioX = e.touches[0].clientX;
    inicioY = e.touches[0].clientY;
    deslizando = true;
  }, { passive: true });

  imgGrande.addEventListener('touchend', function (e) {
    if (!deslizando || !e.changedTouches || !e.changedTouches.length) return;
    deslizando = false;
    var dx = e.changedTouches[0].clientX - inicioX;
    var dy = e.changedTouches[0].clientY - inicioY;
    if (Math.abs(dx) < 40) return;
    if (Math.abs(dy) > Math.abs(dx)) return;
    if (dx < 0) pasoFoto(1);
    else irAFoto(indiceActual - 1);
  }, { passive: true });

  /* El visor de alta resolucion es solo para la imagen principal:
     al pasarse a un detalle o a una foto del proceso, el boton desaparece */
  window.actualizarBotonZoom = function () {
    var b = document.getElementById('btn-zoom');
    if (!b) return;
    var esPortada = window.zoomObraDisponible === true && secuencia === fotos && indiceActual === 0;
    b.hidden = !esPortada;
  };

  /* Las flechas aparecen cuando el cursor entra en el 25% de cada lado */
  (function zonasFlechas() {
    if (!window.matchMedia('(min-width: 900px)').matches) return;
    var caja = imgGrande.parentNode;
    if (!caja) return;
    document.addEventListener('mousemove', function (e) {
      var r = caja.getBoundingClientRect();
      if (!r.width) return;
      var zona = r.width * 0.25;          /* 25% del ancho a cada lado */
      var fuera = 160;                    /* margen por fuera, para llegar al boton */
      var dentroVertical = e.clientY >= r.top && e.clientY <= r.bottom;
      caja.classList.toggle('nav-izq', dentroVertical && e.clientX >= r.left - fuera && e.clientX <= r.left + zona);
      caja.classList.toggle('nav-der', dentroVertical && e.clientX <= r.right + fuera && e.clientX >= r.right - zona);
    });
  })();
}

// ===== Navegación de series: menú hamburguesa (mobile-first) =====
// Mobile: hamburguesa + panel desplegable vertical. Desktop (>=700px): pestañas en fila.
function inicializarNav() {
  var nav = document.querySelector('.series-tabs');
  var tgl = document.querySelector('.series-toggle');
  if (!nav || !tgl) return;

  function estado(abierto) {
    nav.classList.toggle('open', abierto);
    tgl.setAttribute('aria-expanded', abierto ? 'true' : 'false');
    tgl.setAttribute('aria-label', abierto ? 'Cerrar menú' : 'Abrir menú');
    tgl.textContent = abierto ? '×' : '☰';
  }

  tgl.addEventListener('click', function (e) {
    e.stopPropagation();
    estado(!nav.classList.contains('open'));
  });

  document.addEventListener('click', function (e) {
    if (nav.classList.contains('open') && !nav.contains(e.target)) estado(false);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') estado(false);
  });

  window.addEventListener('resize', function () {
    if (window.innerWidth >= 700) estado(false);
  });

  estado(false);
}

async function cablearSiguiente(o) {
  var btn = document.getElementById('btn-siguiente-obra');
  if (!btn) return;

  try {
    var todas = await obtenerObras();
    var series = await obtenerSeries();

    /* Los estudios y bocetos no viven en una serie */
    if (o.tipo === 'estudio' || o.tipo === 'boceto') { btn.hidden = true; return; }

    var deGaleria = todas.filter(function (x) { return esObraDeGaleria(x); });
    var deSerie = deGaleria.filter(function (x) { return x.serieId === o.serieId; });

    var i = -1;
    for (var k = 0; k < deSerie.length; k++) {
      if (deSerie[k].id === o.id) { i = k; break; }
    }

    if (i >= 0 && i < deSerie.length - 1) {
      btn.href = 'pintura.html?id=' + encodeURIComponent(deSerie[i + 1].id);
      btn.textContent = 'Siguiente obra →';
      btn.hidden = false;
      return;
    }

    var orden = seriesOrdenadas(series, deGaleria).map(function (s) { return s.id; });
    var j = orden.indexOf(o.serieId);

    for (var m = j + 1; m < orden.length; m++) {
      var siguienteSerie = deGaleria.filter(function (x) { return x.serieId === orden[m]; });
      if (siguienteSerie.length) {
        btn.href = 'pintura.html?id=' + encodeURIComponent(siguienteSerie[0].id);
        btn.textContent = 'Siguiente serie →';
        btn.hidden = false;
        return;
      }
    }

    btn.hidden = true;   /* no hay nada más adelante */
  } catch (err) {
    btn.hidden = true;
  }
}
