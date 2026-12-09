/* tests/60-extra.js — Zoom en el recuadro, laterales y demás. */
/* --- Zoom dentro del recuadro y variante de dos laterales --- */
check('el zoom vive dentro del recuadro de la imagen',
  /\.zoom-inline/.test(leerEstilos()) && /zoom-inline/.test(leer('js/zoom-obra.js')) && !/zoom-visor/.test(leer('js/zoom-obra.js')),
  'el visor debe ser un canvas dentro de .detail-image-container');
check('el visor no muestra contador de fotos',
  !/zoom-indice/.test(leer('html/pintura.html')) && !/pintarContador/.test(leer('js/pintura.js')),
  'debe haberse quitado el contador "1 / N"');
check('las flechas de la ficha viven fuera de la imagen',
  /\.foto-flecha-izq \{ left: -3rem/.test(leerEstilos()) && /nav-izq/.test(leer('js/pintura.js')),
  'las flechas deben aparecer al acercarse a los lados');
check('el zoom no usa pellizco: dos dedos se ignoran y manda el toque',
  /touches\.length !== 1/.test(leer('js/zoom-obra.js')) && !/ratio </.test(leer('js/zoom-obra.js')),
  'el visor quedo en un solo nivel, sin gesto de pellizco');
check('el inicio de dos laterales es el diseño definitivo, sin parámetros en la dirección',
  !/layout=duo/.test(leer('js/layout-duo.js')) && !/layout=clasico/.test(leer('js/layout-duo.js')) &&
  /\.duo-marco/.test(leerEstilos()) &&
  /CORTE_DUO = 1200/.test(leer('js/layout-duo.js')) &&
  /@media \(min-width: 1200px\)/.test(leerEstilos()));
check('los laterales se recorren por dentro solo con el cursor encima',
  /\.duo-marco \.obra-lateral-pegajoso:hover \{ overflow-y: auto/.test(leerEstilos()),
  'el scroll interno de los laterales debe requerir el cursor encima');

check('cambiar de foto cierra el zoom',
  /cerrarZoomObra/.test(leer('js/pintura.js')) && /window\.cerrarZoomObra = /.test(leer('js/zoom-obra.js')),
  'al elegir un detalle debe cerrarse el visor');
check('el inicio encaja los laterales con el retrato y deja filtros y series del ancho de la galeria',
  /\.duo-marco > \.duo-centro \{ grid-column: 2; grid-row: 2/.test(leerEstilos()) && /centro\.appendChild\(franja\)/.test(leer('js/layout-duo.js')),
  'la variante debe alinear los tres bloques y poner las series debajo de los filtros');

check('el zoom es solo para la imagen principal',
  /actualizarBotonZoom/.test(leer('js/pintura.js')) && /zoomObraDisponible/.test(leer('js/zoom-obra.js')),
  'el boton debe desaparecer en detalles y proceso');
check('el pie de la variante ocupa las tres columnas',
  /\.duo-marco > \.pie-duo \{[^}]*grid-column: 1 \/ -1/.test(leerEstilos()) && /pie-duo/.test(leer('js/layout-duo.js')),
  'trayectoria y contacto deben ir a lo ancho del marco');

check('el contenido del inicio se edita desde el admin',
  /app.get\('\/api\/sitio'/.test(servidor) &&
  /app.post\('\/api\/sitio', requiereAdmin/.test(servidor) &&
  existe('html/sitio.html') && existe('js/sitio-admin.js') &&
  /sitio\.js/.test(leer('html/index.html')) &&
  /Portada y textos/.test(leer('html/admin.html')),
  'retrato, statement, trayectoria y contacto deben guardarse desde /api/sitio');
check('la configuracion ya no se puede escribir sin sesion',
  /app\.post\('\/api\/config\/:clave', requiereAdmin/.test(servidor));
check('los dos laterales comparten el mismo encuadre',
  /background: #2b2b2b/.test(leerEstilos()) &&
  /\.lateral-proceso \{[\s\S]{0,120}border-top: none/.test(leerEstilos()) &&
  /\.lateral-proceso \{[\s\S]{0,160}padding-top: 0/.test(leerEstilos()));

check('los dos recuadros laterales arrancan a la misma altura que los filtros',
  /\.duo-marco \.obra-lateral-pegajoso \{[\s\S]{0,200}margin-top: var\(--filtros-espacio/.test(leerEstilos()) &&
  /\.obra-lateral-pegajoso > \.lateral-proceso:first-child \{ margin-top: 0/.test(leerEstilos()));

check('portada y textos se abre dentro del admin, junto a exportar y solicitudes',
  /id="btn-sitio"/.test(leer('html/admin.html')) && /Editar site/.test(leer('html/admin.html')) &&
  /id="panel-sitio"/.test(leer('html/admin.html')) &&
  /marco-sitio/.test(leer('html/admin.html')) &&
  /sitio: \{ seccion: 'panel-sitio', marco: 'marco-sitio' \}/.test(leer('js/admin.js')) &&
  !/href="sitio\.html" class="btn-admin"/.test(leer('html/admin.html')));
check('el formulario del inicio no falla en silencio si la sesion se cerro',
  /sesionVencida/.test(leer('js/sitio-admin.js')) &&
  /r\.status === 401/.test(leer('js/sitio-admin.js')));

check('lo editado en el admin no lo pisa la traduccion',
  /ed\.heroTitulo/.test(leer('js/traduccion-sitio.js')) &&
  /ed\.heroParrafos/.test(leer('js/traduccion-sitio.js')) &&
  /ed\.trayectoria/.test(leer('js/traduccion-sitio.js')) &&
  /CONTENIDO_SITIO/.test(leer('js/sitio.js')));
check('el retrato se pide con la version del contenido, sin cache vieja',
  /sitio\.version = Date\.now\(\)/.test(leer('server.js')) &&
  /htmlInicio\(\)/.test(leer('server.js')) &&
  /\+ '\?v=' \+ \(sitio\.version/.test(leer('server.js')) &&
  /conVersion\(hero\.imagen, sitio\.version\)/.test(leer('js/sitio.js')));

check('hero: a todo el ancho, nombre a la izquierda y statement desde el centro',
  /width: 100vw/.test(leerEstilos()) &&
  /right: calc\(50% \+ 1rem - 20px \+ 60px\)/.test(leerEstilos()) &&
  /margin: 30px 0 0 50%;/.test(leerEstilos()) &&
  /width: 17\.857%;/.test(leerEstilos()) &&
  /rgba\(0, 0, 0, 0\) 10%/.test(leerEstilos()) &&
  /#000 40%/.test(leerEstilos()) && /#000 60%/.test(leerEstilos()) &&
  /object-fit: cover; object-position: 50% 50%/.test(leerEstilos()) &&
  /appendChild\(nombre\)/.test(leer('js/layout-duo.js')));
check('el tamaño del texto del hero se edita en px desde el admin',
  /id="sitio-texto-px"/.test(leer('html/sitio.html')) &&
  /--hero-texto/.test(leerEstilos()) &&
  /setProperty\('--hero-texto'/.test(leer('js/sitio.js')) &&
  /textoPx/.test(leer('server.js')));

check('«Editar site» va en naranja y no se queda pegado en verde',
  /btn-admin btn-ocre/.test(leer('html/admin.html')) &&
  /\.btn-ocre:not\(\.activo\)[\s\S]{0,80}background: #a97a54/.test(leerEstilos()) &&
  /\.btn-ocre\.activo \{ background: #4e5c3a/.test(leerEstilos()) &&
  /\.acciones-fila \.btn-admin'\)\s*;?\s*\n?\s*for/.test(leer('js/admin.js')));

check('la franja de detalles no aparece cuando la obra no tiene fotos de detalle',
  /o\.detalles && o\.detalles\.length\) && sec/.test(leer('js/pintura.js')) &&
  /sec\.hidden = true/.test(leer('js/pintura.js')));

check('«obras en proceso» empieza justo debajo de la obra nueva, sin hueco',
  /\.duo-marco \.obra-lateral-pegajoso > \.obra-lateral-lista \{ flex: 0 0 auto; \}/.test(leerEstilos()));

check('hero: el nombre queda 60 px más a la izquierda y 20 px más arriba',
  /right: calc\(50% \+ 1rem - 20px \+ 60px\)/.test(leerEstilos()) &&
  /top: -20px;/.test(leerEstilos()));
check('hero: 20 % más alto y el bloque de texto 30 px más abajo',
  /min-height: 36vh/.test(leerEstilos()) &&
  /margin: 30px 0 0 50%/.test(leerEstilos()));
check('hero: degradé del 40 % por lado con el 10 % exterior transparente',
  /rgba\(0, 0, 0, 0\) 10%,\s*\n\s*#000 40%/.test(leerEstilos()) &&
  /rgba\(0, 0, 0, 0\) 90%/.test(leerEstilos()));
check('fondo de página: negro en los bordes y gris al centro, 15 % por lado',
  /#000 0%,\s*\n\s*var\(--bg-primary\) 15%/.test(leerEstilos()) &&
  /var\(--bg-primary\) 85%,\s*\n\s*#000 100%/.test(leerEstilos()));
check('hero: sombra del 10 % sólo a la derecha, con el borde izquierdo disuelto',
  /\.duo-marco > \.home-perfil::after/.test(leerEstilos()) &&
  /rgba\(10, 10, 10, \.10\) 62%/.test(leerEstilos()));
check('hero: el título tiene tamaño y tipografía editables',
  /tituloPx/.test(leer('server.js')) && /sitio-titulo-px/.test(leer('html/sitio.html')) &&
  /sitio-titulo-fuente/.test(leer('html/sitio.html')) &&
  /--hero-titulo/.test(leer('js/sitio.js')) && /--hero-fuente/.test(leer('js/sitio.js')));
check('inicio: el diseño de tres columnas vale desde 1200 px',
  /@media \(min-width: 1200px\)/.test(leerEstilos()) &&
  /CORTE_DUO = 1200/.test(leer('js/layout-duo.js')));
check('inicio: hasta 1199 px se mantiene la portada con las dos cajas',
  /@media \(max-width: 1199px\)/.test(leerEstilos()) &&
  /CORTE = 1199/.test(leer('js/home.js')) &&
  /if \(!duo\) return/.test(leer('js/layout-duo.js')));
check('inicio: por debajo de 1200 px la portada es la de móvil, sin restos de la variante compacta',
  !/duo-unico/.test(leer('js/layout-duo.js')) && !/duo-unico/.test(leerEstilos()) &&
  /duo-movil/.test(leer('js/home.js')));
check('inicio: al volver a agrandar la ventana se rehace el diseño nuevo',
  /window\.addEventListener\('resize'/.test(leer('js/layout-duo.js')) &&
  leer('js/layout-duo.js').indexOf("addEventListener('resize'") < leer('js/layout-duo.js').indexOf('if (!cuerpo'));

check('admin: materiales y técnica son desplegable con lo ya usado',
  /app\.get\('\/api\/opciones'/.test(leer('server.js')) &&
  /list="lista-materiales"/.test(leer('js/obra-form.js')) &&
  /lista-materiales-estudio/.test(leer('js/estudio-form.js')));
check('admin: las medidas usadas antes se pueden elegir',
  /medidas-guardadas/.test(leer('js/obra-form.js')) &&
  /medidas: medidas/.test(leer('server.js')));
check('admin: centímetros y pulgadas visibles también en el teléfono',
  /\.campo-fila \.campo-unidad \{ flex: 1 1 100%; max-width: none; \}/.test(leerEstilos()));
check('bocetos: el título es opcional',
  /Título \(opcional\)/.test(leer('js/estudio-form.js')) &&
  !/Poné un título/.test(leer('js/estudio-form.js')));
check('ficha en el teléfono: sin visor de zoom y la obra a pantalla completa',
  /max-width: 900px\)'\)\.matches/.test(leer('js/zoom-obra.js')) &&
  /verCompleta/.test(leer('js/zoom-obra.js')) &&
  /\.ver-completa \{/.test(leerEstilos()));

console.log('\n' + (ok.length - fallos) + '/' + ok.length + ' comprobaciones OK — ' +
  activas.length + ' obras activas de ' + obras.length + ', ' + detalles.length + ' detalles.');
/* el código de salida lo pone tests/verificar.js */
