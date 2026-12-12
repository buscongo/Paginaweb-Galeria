/* tests/40-portada.js — Portada, series y consulta de precios. */
/* ---------- Portada ---------- */
ok.push(['el marco del lateral va 10% más oscuro y sin contorno',
  /\.duo-caja \{[\s\S]{0,80}background: #303030/.test(leerEstilos()) &&
  /\.obra-lateral-pegajoso \{[\s\S]{0,300}background: #2b2b2b/.test(leerEstilos()) &&
  /\.obra-lateral-pegajoso \{[\s\S]{0,400}border: none/.test(leerEstilos())]);
ok.push(['los títulos del lateral llevan a su sección (la de proceso ya no existe)',
  /obra-lateral-titulo" href="nuevo.html"/.test(leer('html/index.html')) &&
  /obra-lateral-titulo" href="estudios.html"/.test(leer('html/index.html')) &&
  !/proceso\.html/.test(leer('html/index.html')) &&
  /nombre === 'proceso\.html' && !autenticado\(req\)\) return res\.redirect/.test(leer('server.js'))]);
ok.push(['la galería se reacomoda al cruzar el corte de ancho',
  /matchMedia\('\(max-width: ' \+ CORTE/.test(leer('js/home.js')) &&
  /renderizarObras\(cacheObras\)/.test(leer('js/home.js'))]);

/* ---------- Estudios y bocetos con modal ---------- */
ok.push(['estudios y bocetos abren el modal de la galería',
  /crearTarjetaObra/.test(leer('js/estudios.js')) &&
  /id="modal-overlay"/.test(leer('html/estudios.html')) &&
  /id="modal-content"/.test(leer('html/estudios.html'))]);

/* ---------- Menú de series y tarjetas ---------- */
ok.push(['el menú de series queda fijo bajo el hero, con el alto y el fondo de los filtros',
  /\.series-tabs\.en-flujo \{[\s\S]{0,120}position: sticky/.test(leerEstilos()) &&
  /\.series-tabs\.en-flujo \{[\s\S]{0,400}height: 57px/.test(leerEstilos()) &&
  /\.series-tabs\.en-flujo \{[\s\S]{0,500}background: var\(--bg-card\)/.test(leerEstilos())]);
ok.push(['todos los títulos de los recuadros van en blanco',
  /\.duo-titulo \{[\s\S]{0,160}color: #ffffff/.test(leerEstilos()) &&
  /\.obra-lateral-titulo \{[\s\S]{0,260}color: #ffffff/.test(leerEstilos())]);
ok.push(['las tarjetas llevan una sombra leve en todas las secciones',
  /\.tarjeta-obra \{[\s\S]{0,400}box-shadow: 0 2px 7px/.test(leerEstilos()) &&
  /\.tarjeta-admin \{[\s\S]{0,120}box-shadow: 0 2px 7px/.test(leerEstilos()) &&
  /\.lateral-item \{[\s\S]{0,120}box-shadow: 0 2px 7px/.test(leerEstilos())]);

/* ---------- Filtros: clicables y sin el campo de serie en una serie ---------- */
ok.push(['el desplegable de los filtros no queda recortado',
  /\.filtros-selects \{[\s\S]{0,200}overflow: visible/.test(leerEstilos()) &&
  /\.filtros-barra \{[\s\S]{0,120}z-index: 40/.test(leerEstilos())]);
ok.push(['el filtro de serie se puede ocultar cuando sobra',
  /opt\.campos/.test(leer('js/filtros-multi.js')) &&
  !/serie\.html/.test(leer('js/home.js'))]);
ok.push(['subir obra y subir estudio cambian de formulario',
  /abrirPanel\('subir-obra'/.test(leer('js/admin.js')) &&
  /abrirPanel\('subir-estudio'/.test(leer('js/admin.js')) &&
  /'subir-obra': \{ seccion: 'panel-subir'/.test(leer('js/admin.js'))]);
ok.push(['editar no baja la pantalla',
  !/panel\.scrollIntoView/.test(leer('js/admin.js'))]);

/* ---------- Estudios y bocetos: ficha solo con lo cargado ---------- */
ok.push(['el modal de un estudio no inventa datos ni ofrece precio',
  /esEstudio\?'':ph/.test(leer('js/gallery.js')) &&
  /if\(!esEstudio\)filas\+=/.test(leer('js/gallery.js'))]);
ok.push(['la ficha de un estudio oculta el precio y los campos vacíos',
  /cajaPrecio\.hidden = true/.test(leer('js/pintura.js')) &&
  /function filaFicha/.test(leer('js/pintura.js')) &&
  /if \(!esEstudio\) \{/.test(leer('js/pintura.js'))]);

/* ---------- Admin: estudios y en proceso dentro del filtro ---------- */
ok.push(['el filtro del admin ofrece estudios y en proceso',
  /seriesExtra: \[/.test(leer('js/admin.js')) &&
  /__estudios/.test(leer('js/admin.js')) && /__proceso/.test(leer('js/admin.js')) &&
  /seriesExtra/.test(leer('js/filtros-multi.js'))]);
ok.push(['el filtro entiende las opciones de estudio y de obra en proceso',
  /__estudios\x27\) !== -1 && esEstu/.test(leer('js/filtros-multi.js')) &&
  /__proceso\x27\) !== -1 && enProc/.test(leer('js/filtros-multi.js'))]);
ok.push(['el menú de series no se esconde al hacer scroll',
  /body\.nav-oculta \.series-tabs\.en-flujo,\s*\n  body\.nav-oculta \.series-tabs \{ transform: none; \}/.test(leerEstilos()) &&
  /\.series-tabs\.en-flujo \{[\s\S]{0,600}backdrop-filter: none/.test(leerEstilos())]);

/* ---------- Formulario de precio ---------- */
ok.push(['el formulario de precio ya no pide galería o cliente',
  !/solicitud-galeria/.test(leer('html/pintura.html')) &&
  !/solicitud-galeria/.test(leer('js/pintura.js')) &&
  !/!galeria/.test(leer('server.js'))]);
ok.push(['el mensaje viene escrito con el nombre de la obra',
  /Me interesa la obra «/.test(leer('js/pintura.js'))]);
ok.push(['nombre y correo se pueden autorrellenar',
  /id="solicitud-nombre" autocomplete="name"/.test(leer('html/pintura.html')) &&
  /id="solicitud-correo" autocomplete="email"/.test(leer('html/pintura.html'))]);
ok.push(['el botón de enviar es naranja y pasa a verde al enviarse',
  /\.btn-solicitud \{[\s\S]{0,120}rgba\(196, 118, 45, 0\.55\)/.test(leerEstilos()) &&
  /\.btn-solicitud\.enviada[\s\S]{0,120}background: #2f7d32/.test(leerEstilos())]);

/* ---------- Tarjetas: abren la vista previa, no la ficha ---------- */
check('las tarjetas del lateral abren la vista previa en vez de navegar',
  /data-id="' \+ escaparHTML\(o\.id\)/.test(leer('js/obra-lateral.js')) &&
  /mostrarModalObra\(obra\)/.test(leer('js/obra-lateral.js')) &&
  /preventDefault\(\)/.test(leer('js/obra-lateral.js')));

check('las miniaturas de la portada abren la vista previa y el título va a su página',
  /createElement\('button'\)/.test(leer('js/home.js')) &&
  /a\.setAttribute\('data-id'/.test(leer('js/home.js')) &&
  /<a class="obra-lateral-titulo" href="nuevo\.html">/.test(leer('html/index.html')));

check('la vista previa ofrece el enlace a la ficha completa',
  /modal-ver-ficha/.test(leer('js/gallery.js')) && /verFichaCompleta/.test(leer('js/data.js')));

/* ---------- Teléfono: cajas apiladas, filtros pegados y fondo liso ---------- */
check('en el teléfono las dos cajas siguen lado a lado y el fondo pierde el degradé',
  /@media \(max-width: 900px\) \{\s*body \{ background-image: none; \}/.test(leerEstilos()) &&
  !/max-width: 900px\) \{\s*\.duo-movil \{ grid-template-columns: minmax\(0, 1fr\)/.test(leerEstilos()) &&
  /\.duo-movil \{\s*display: grid;\s*grid-template-columns: 1fr 1fr/.test(leerEstilos()));

check('las cajas van antes de la barra de filtros, que queda encima de la galería',
  /querySelector\('\.franja-todas'\)/.test(leer('js/home.js')) &&
  /insertBefore\(envoltorio, franja \|\| cont\)/.test(leer('js/home.js')));
