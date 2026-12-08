/* Pinta el contenido editable del inicio: retrato, statement, trayectoria y
   contacto. Si el servidor no responde, la página se queda con lo que ya
   viene escrito en el HTML. */
(function () {
  'use strict';

  /* el retrato conserva el nombre de archivo al reemplazarse: se le añade la
     versión del contenido para que el navegador no muestre la foto vieja */
  function conVersion(ruta, v) {
    if (!ruta || !v) return ruta;
    return ruta + (ruta.indexOf('?') >= 0 ? '&' : '?') + 'v=' + v;
  }

  function texto(nodo, valor) {
    if (nodo && valor) nodo.textContent = valor;
  }

  function pintar(sitio) {
    if (!sitio) return;
    var hero = sitio.hero || {};
    var tar = sitio.trayectoria || {};
    var con = sitio.contacto || {};

    /* --- retrato y statement --- */
    var img = document.querySelector('.perfil-foto img');
    if (img && hero.imagen) {
      img.removeAttribute('srcset');
      img.src = conVersion(hero.imagen, sitio.version);
    }
    texto(document.querySelector('.perfil-nombre'), hero.nombre);

    /* tamaño del texto del hero: un solo número en px manda sobre todo el bloque */
    var info = document.querySelector('.perfil-info');
    if (info && hero.textoPx) info.style.setProperty('--hero-texto', hero.textoPx + 'px');
    if (hero.tituloPx) document.documentElement.style.setProperty('--hero-titulo', hero.tituloPx + 'px');
    if (hero.fuente) document.documentElement.style.setProperty('--hero-fuente', '"' + hero.fuente + '", Georgia, serif');

    var bloque = document.querySelector('.perfil-bloque');
    if (bloque && Array.isArray(hero.parrafos) && hero.parrafos.length) {
      bloque.innerHTML = '';
      if (hero.titulo) {
        var h2 = document.createElement('h2');
        h2.textContent = hero.titulo;
        bloque.appendChild(h2);
      }
      hero.parrafos.forEach(function (t) {
        var p = document.createElement('p');
        p.textContent = t;
        bloque.appendChild(p);
      });
    }

    /* --- pie: trayectoria --- */
    var pie = document.querySelector('.pie-pagina');
    if (!pie) return;

    var bloqueTar = pie.querySelector('.pie-trayectoria');
    if (bloqueTar) {
      texto(bloqueTar.querySelector('.pie-titulo'), tar.titulo);
      var lista = bloqueTar.querySelector('.perfil-lista');
      if (lista && Array.isArray(tar.items) && tar.items.length) {
        lista.innerHTML = '';
        tar.items.forEach(function (it) {
          var li = document.createElement('li');
          var a = document.createElement('span');
          a.className = 'perfil-anio';
          a.textContent = it.anio || '';
          var t = document.createElement('span');
          t.className = 'perfil-texto';
          t.textContent = it.texto || '';
          li.appendChild(a);
          li.appendChild(t);
          lista.appendChild(li);
        });
      }
    }

    /* --- pie: contacto --- */
    var titulos = pie.querySelectorAll('.pie-titulo');
    var tituloContacto = titulos.length > 1 ? titulos[1] : null;
    texto(tituloContacto, con.titulo);

    var datos = pie.querySelector('.pie-datos');
    if (!datos) return;
    var filas = datos.querySelectorAll('li');
    if (filas[0] && con.correo) {
      var correo = filas[0].querySelector('a');
      correo.textContent = con.correo;
      correo.href = 'mailto:' + con.correo;
    }
    if (filas[1] && con.instagram) {
      var insta = filas[1].querySelector('a');
      insta.textContent = con.instagram;
      insta.href = 'https://instagram.com/' + con.instagram;
    }
    if (filas[2] && con.telefono) {
      var etiqueta = filas[2].querySelector('.pie-etiqueta');
      if (etiqueta && con.etiquetaTelefono) etiqueta.textContent = con.etiquetaTelefono;
      var tel = filas[2].querySelector('a');
      tel.textContent = con.telefonoTexto || con.telefono;
      tel.href = 'tel:+' + con.telefono;
    }
  }

  function arrancar() {
    fetch('/api/sitio', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (sitio) {
        if (!sitio) return;
        /* lo editado en el admin manda: traduccion-sitio lo respeta y lo
           vuelve a pintar al cambiar de idioma */
        window.CONTENIDO_SITIO = sitio;
        window.pintarSitioPublico = pintar;
        pintar(sitio);
      })
      .catch(function () { /* se queda el contenido del HTML */ });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', arrancar);
  else arrancar();
})();
