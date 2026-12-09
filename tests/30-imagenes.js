/* tests/30-imagenes.js — Imágenes: HD privado, medium público y barras. */
/* ---------- HD privado, medium público ---------- */
var detallesSinMedium = [];
obras.forEach(function (o) {
  (o.detalles || []).forEach(function (d) {
    if (!d || !d.hd) return;
    var media = d.hd.replace(/_hd\.(jpe?g|png|webp)$/i, '_medium.$1');
    if (!existe(media)) detallesSinMedium.push(media);
  });
});
check('cada detalle tiene su versión medium en disco', detallesSinMedium.length === 0);
check('la ficha nunca pide el HD', !/imagenHD/.test(leer('js/pintura.js')) && /versionMedium/.test(leer('js/pintura.js')));
check('el servidor no publica el HD', /function obraPublica/.test(leer('server.js')) &&
  /_hd/.test(leer('server.js')) && /req\.path/.test(leer('server.js')) && /autenticado\(req\)/.test(leer('server.js')) &&
  /obras\.map\(obraPublica\)/.test(leer('server.js')));
check('la exportación a PDF busca la HD y la ficha pública se queda con el medium',
  /nombresPosiblesHD/.test(leer('js/exportar.js')) &&
  !/imagenHD/.test(leer('js/pintura.js')) &&
  /'_medium\.\$1'/.test(leer('js/pintura.js')));
check('el precio se revela con un botón', /id="btn-ver-precio"/.test(leer('html/pintura.html')) &&
  /btnPrecio\.onclick/.test(leer('js/pintura.js')) && /\.btn-ver-precio \{/.test(leerEstilos()));
check('el admin regenera los medium que faltan', /js\/mantener-mediums\.js/.test(leer('html/admin.html')) &&
  /obtenerObras/.test(leer('js/mantener-mediums.js')) && /archivo: p\.media/.test(leer('js/mantener-mediums.js')));
check('los materiales solo se muestran si difieren de la técnica',
  /function materialesDeObra/.test(leer('js/data.js')) &&
  /materialesDeObra\(o\)/.test(leer('js/pintura.js')) &&
  /materialesDeObra\(o\)/.test(leer('js/exportar.js')));

check('la ficha no repite los datos bajo el título',
  !/pintura-meta-texto|pintura-descripcion/.test(leer('html/pintura.html')) &&
  /\.ficha-item \{ display: contents/.test(leerEstilos()) &&
  /\.ficha-tecnica \{[\s\S]{0,120}grid-template-columns: 1fr 2fr/.test(leerEstilos()));

/* ---------- Barra de filtros única ---------- */
ok.push(['existe js/filtros-multi.js', existe('js/filtros-multi.js')]);
ok.push(['filtros-multi: cuatro filtros con casillas',
  /serie:|ano:|disponible:|tamano:/.test(leer('js/filtros-multi.js')) &&
  /input type="?checkbox/.test(leer('js/filtros-multi.js'))]);
ok.push(['galería usa la barra nueva',
  /crearBarraFiltros\(caja/.test(leer('js/gallery.js')) &&
  /id="filtros-galeria"/.test(leer('html/index.html'))]);
ok.push(['ya no hay páginas por serie: las series son un filtro',
  !existe('html/serie.html') && !existe('js/serie.js') &&
  /id="filtros-galeria"/.test(leer('html/index.html'))]);
ok.push(['estudios usa la barra nueva',
  /crearBarraFiltros\(caja/.test(leer('js/estudios.js')) &&
  /id="filtros-estudios"/.test(leer('html/estudios.html'))]);
ok.push(['en proceso usa la barra nueva',
  /crearBarraFiltros\(caja/.test(leer('js/proceso.js')) &&
  /id="filtros-proceso"/.test(leer('html/proceso.html'))]);
ok.push(['admin usa la barra nueva',
  /crearBarraFiltros\(caja/.test(leer('js/admin.js')) &&
  /id="filtros-admin"/.test(leer('html/admin.html'))]);

/* ---------- Admin: barra, casillas y sección activa ---------- */
ok.push(['admin: los botones van en el orden de uso, todos iguales',
  /btn-subir-obra[\s\S]{0,400}btn-subir-estudio[\s\S]{0,400}btn-editar[\s\S]{0,400}btn-sitio[\s\S]{0,400}btn-exportar[\s\S]{0,400}btn-solicitudes/.test(leer('html/admin.html')) &&
  /\.acciones-fila \.btn-admin \{[\s\S]{0,200}flex: 1 1 0/.test(leerEstilos())]);
ok.push(['admin: Editar obra y Editar site se llaman así',
  />Editar obra</.test(leer('html/admin.html')) && />Editar site</.test(leer('html/admin.html'))]);
ok.push(['admin: botón activo en verde musgo',
  /\.btn-admin\.activo \{\s*background: #4e5c3a/.test(leerEstilos())]);
ok.push(['admin: pulsar el botón activo no retrae la sección',
  /panelActivo === nombre\) return/.test(leer('js/admin.js')) &&
  /panelActivo === 'editar'\) return/.test(leer('js/admin.js'))]);
ok.push(['admin: casilla única de 24 px igual a la de exportar',
  /\.chk-seleccion \{[\s\S]{0,200}width: 24px/.test(leerEstilos()) &&
  /\.tarjeta-admin\.marcada \.chk-seleccion::after/.test(leerEstilos())]);
