/* tests/50-ficha.js — Ficha: volver, proceso, detalles y colores. */
/* ---------- Ficha: volver sticky y siguiente obra ---------- */
ok.push(['el volver es pequeño, gris y queda pegado arriba a la izquierda',
  /class="btn-volver-mini"/.test(leer('html/pintura.html')) &&
  /\.volver-sticky \{[\s\S]{0,160}position: sticky/.test(leerEstilos()) &&
  /\.btn-volver-mini \{[\s\S]{0,260}background: rgba\(128, 128, 128, 0\.5\)/.test(leerEstilos()) &&
  !/btn-go-back/.test(leer('html/pintura.html'))]);
ok.push(['la siguiente obra va a la que sigue de su serie y si es la última pasa a la serie siguiente',
  /function cablearSiguiente/.test(leer('js/pintura.js')) &&
  /Siguiente serie →/.test(leer('js/pintura.js')) &&
  /id="btn-siguiente-obra"/.test(leer('html/pintura.html'))]);

/* ---------- Fotos del proceso y volver ---------- */
ok.push(['el volver queda pegado al borde de la columna central',
  /\.volver-sticky \{[\s\S]{0,260}max-width: 1100px[\s\S]{0,80}margin: 0 auto/.test(leerEstilos())]);
ok.push(['las miniaturas de detalles y proceso van en una sola fila con flechas a los lados',
  /\.fila-thumbs \.carousel \{[\s\S]{0,200}flex-wrap: nowrap/.test(leerEstilos()) &&
  /\.fila-thumbs \.carousel \{[\s\S]{0,260}overflow-x: auto/.test(leerEstilos()) &&
  /envolverConFlechas/.test(leer('js/pintura.js')) &&
  /scrollBy\(\{ left/.test(leer('js/pintura.js'))]);
ok.push(['al tocar una foto del proceso se abre en el visor principal',
  /activar\(fotosProceso, cont, i\)/.test(leer('js/pintura.js')) &&
  !/target="_blank"[^>]*>\s*' \+/.test(leer('js/pintura.js'))]);

/* ---------- Detalle: colores y regreso a la galería ---------- */
ok.push(['el volver lleva a la galería, no al cuadro anterior',
  /class="btn-volver-mini" href="index\.html"/.test(leer('html/pintura.html')) &&
  /btn-volver-mini"[^>]*>[\s\S]{0,40}<svg/.test(leer('html/pintura.html')) &&
  !/btn-volver-mini" onclick="history\.back/.test(leer('html/pintura.html'))]);
ok.push(['la galería recuerda filtros y altura al volver',
  /CLAVE_FILTROS_GALERIA/.test(leer('js/home.js')) &&
  /CLAVE_SCROLL_GALERIA/.test(leer('js/home.js')) &&
  /function volverAlPunto/.test(leer('js/home.js')) &&
  /pagehide/.test(leer('js/home.js'))]);
ok.push(['disponibilidad en verde o en rojo, sin recuadro',
  /\.ficha-value\.disponible-si \{[\s\S]{0,80}color: #7cc98a/.test(leerEstilos()) &&
  /\.ficha-value\.disponible-no \{[\s\S]{0,80}color: #d2544c/.test(leerEstilos()) &&
  /disponible-si/.test(leer('js/pintura.js'))]);
ok.push(['el botón de precio usa el mismo ocre que el de enviar',
  /\.btn-ver-precio \{[\s\S]{0,120}rgba\(196, 118, 45, 0\.55\)/.test(leerEstilos())]);

ok.push(['el volver es cuadrado, gris al 50 % y sin texto',
  /\.btn-volver-mini \{[\s\S]{0,260}?width: 40px;[\s\S]{0,80}?height: 40px;/.test(leerEstilos()) &&
  /background: rgba\(128, 128, 128, 0\.5\)/.test(leerEstilos()) &&
  /color: #ffffff/.test(leerEstilos()) &&
  !/>\s*← Volver/.test(leer('html/pintura.html'))]);
ok.push(['el volver se alinea con el recuadro de las imágenes',
  /@media \(min-width: 1281px\) \{\s*\.volver-sticky \.btn-volver-mini \{\s*\n\s*transform: translateX\(calc\(-100% - 20px\)\);[^\n]*\n\s*top: 24px;/.test(leerEstilos())]);

ok.push(['la solicitud no espera al correo externo',
  !/formsubmit/i.test(leer('js/pintura.js')) &&
  /avisarSolicitud\(registro\)/.test(leer('server.js')) &&
  /app\.post\('\/api\/solicitud'/.test(leer('server.js'))]);
ok.push(['el servidor avisa por Telegram y por Brevo',
  /TELEGRAM_TOKEN/.test(leer('server.js')) && /TELEGRAM_CHAT_ID/.test(leer('server.js')) &&
  /BREVO_API_KEY/.test(leer('server.js')) && /BREVO_REMITENTE/.test(leer('server.js')) &&
  /api\.telegram\.org/.test(leer('server.js')) &&
  /api\.brevo\.com\/v3\/smtp\/email/.test(leer('server.js')) &&
  /\/api\/notificaciones\/prueba/.test(leer('server.js'))]);
ok.push(['el botón está verde desde que dice Enviando',
  /boton.textContent = 'Enviando…';\s*\n\s*boton.classList.add\('enviada'\)/.test(leer('js/pintura.js'))]);
ok.push(['el volver arranca a la altura de la columna',
  /\.volver-sticky \{[\s\S]{0,400}?height: 0;/.test(leerEstilos())]);
ok.push(['la franja del título es un tercio más delgada',
  /max-height: 10vh/.test(leerEstilos())]);

ok.push(['las medidas se pueden escribir en pulgadas y se guardan en cm',
  /id="unidad-medidas"/.test(leer('js/obra-form.js')) &&
  /<option value="in">Pulgadas<\/option>/.test(leer('js/obra-form.js')) &&
  /CM_POR_PULGADA = 2\.54/.test(leer('js/obra-form.js')) &&
  /ancho: medidasEnCm\(\)\.ancho/.test(leer('js/obra-form.js')) &&
  /Equivale a /.test(leer('js/obra-form.js'))]);

ok.push(['el HD se sirve solo al visor, con token y sin caché',
  /app\.get\('\/api\/zoom\/token\/:id'/.test(leer('server.js')) &&
  /tokenZoomValido/.test(leer('server.js')) &&
  /timingSafeEqual/.test(leer('server.js')) &&
  /no-store, no-cache, must-revalidate/.test(leer('server.js')) &&
  /_hd\\.\(jpe\?g\|png\|webp\)\$/i.test(leer('server.js'))]);
ok.push(['la ficha tiene visor de zoom sobre la imagen principal',
  /id="btn-zoom"/.test(leer('html/pintura.html')) &&
  /js\/zoom-obra\.js/.test(leer('html/pintura.html')) &&
  /NIVELES = \[1, 3\]/.test(leer('js/zoom-obra.js')) &&
  /acercado/.test(leer('js/zoom-obra.js')) &&
  /contextmenu/.test(leer('js/zoom-obra.js')) &&
  !/createElement\('img'\)/.test(leer('js/zoom-obra.js'))]);
ok.push(['el zoom es uno solo, de 3x, con un toque para acercar y otro para alejar',
  /nivel > 0 \? 0 : 1/.test(leer('js/zoom-obra.js')) &&
  !/distancia\(e\.touches/.test(leer('js/zoom-obra.js')) &&
  /\.zoom-inline\.acercado \{[\s\S]{0,60}cursor: grab/.test(leerEstilos())]);
ok.push(['el hero de la ficha se difumina a los lados, 30 % por lado',
  /mask-image: linear-gradient\(to right, rgba\(0, 0, 0, 0\) 0%, #000 30%, #000 70%, rgba\(0, 0, 0, 0\) 100%\)/.test(leerEstilos())]);
