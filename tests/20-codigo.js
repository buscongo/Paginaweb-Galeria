/* tests/20-codigo.js — Código del sitio: filtros, fichas, admin, textos. */
/* ---------- Código ---------- */
var imagenes = leer('js/imagenes.js');
check('thumb de portada = 400 px', /thumb:\s*400/.test(imagenes));
check('medium = 1200 px', /medium:\s*1200/.test(imagenes));
check('HD horizontal = 1920 px', /ANCHO_HD_HORIZONTAL\s*=\s*1920/.test(imagenes));
check('HD vertical = 1080 px', /ANCHO_HD_VERTICAL\s*=\s*1080/.test(imagenes));
check('existe generarDosTamanos para los detalles', /function generarDosTamanos/.test(imagenes));

var pintura = leer('js/pintura.js');
check('la ficha usa fotos[0].view (medium)', /imgGrande\.src = fotos\[0\]\.view/.test(pintura));
check('la ficha pública nunca pide la HD', !/_hd\./.test(pintura) && /versionMedium\(d\.hd\)/.test(pintura));
check('los detalles entran al carrusel con su medium', /versionMedium\(d\.hd\)/.test(pintura));

var galeria = leer('js/gallery.js');
check('el modal usa imagenMedium con respaldo', /o\.imagenMedium\|\|o\.imagen/.test(galeria));

var servidor = leer('server.js');
check('la subida acepta thumb, medium y hd', /\['thumb', 'medium', 'hd'\]/.test(servidor));
check('las escrituras exigen sesión de admin', /app\.post\('\/api\/obras', requiereAdmin/.test(servidor));
check('las escrituras de series exigen sesión', /app\.post\('\/api\/series', requiereAdmin/.test(servidor));

check('admin.html tiene los botones de editar y subir', /id="btn-editar"/.test(leer('html/admin.html')) && /id="btn-subir-obra"/.test(leer('html/admin.html')));
check('existe el retrato de la home (3 tamaños)',
  existe('img/retrato_andres_thumb.jpg') && existe('img/retrato_andres_medium.jpg') && existe('img/retrato_andres_hd.jpg'));
check('el hero deja solo el nombre y el statement; la trayectoria pasa al pie',
  /class="home-perfil"/.test(leer('html/index.html')) &&
  /<h2>Sobre mi obra\.<\/h2>/.test(leer('html/index.html')) &&
  /pie-trayectoria[\s\S]{0,400}Trayectoria, 2021 al presente\./.test(leer('html/index.html')) &&
  /perfil-bloque p \{[\s\S]{0,120}max-width: 22rem/.test(leerEstilos()));
check('la home incluye la barra lateral de obra',
  /id="obra-lateral"/.test(leer('html/index.html')) && /js\/obra-lateral\.js/.test(leer('html/index.html')));
check('la barra lateral muestra solo las obras nuevas',
  /tarjeta-imagen/.test(leer('js/obra-lateral.js')) &&
  /var subida = fechaMilisegundos\(o\.fechaRegistro\)/.test(leer('js/obra-lateral.js')) &&
  !/fechaModificacion/.test(leer('js/obra-lateral.js')) &&
  !/etiquetaLateral/.test(leer('js/obra-lateral.js')));
check('no queda marca de «Actualizado» en las tarjetas',
  /var selloActualizado = ''/.test(leer('js/gallery.js')) &&
  !/sello-actualizado">Actualizado/.test(leer('js/gallery.js')));
check('el admin permite editar varias obras y vuelve con los filtros',
  /chk-obra-sel/.test(leer('js/admin.js')) && /btn-editar-masivo/.test(leer('html/admin.html')) &&
  /function guardarFiltros/.test(leer('js/admin.js')) && /function restaurarFiltros/.test(leer('js/admin.js')) &&
  /idsParam/.test(leer('js/editar.js')) && /function guardarMasivo/.test(leer('js/editar.js')));
check('el filtro de años del admin no incluye el cero',
  /Number\(o\.anio\) > 0/.test(leer('js/filtros-multi.js')));
check('la home muestra siempre la rejilla de todas las series (sin carruseles)',
  !/btn-ver-todo/.test(leer('html/index.html')) &&
  /renderizarSeriesColapsablesConFiltros\(filtradas\)/.test(leer('js/home.js')) &&
  !/renderizarGaleriaSeriesConFiltros\(filtradas\)/.test(leer('js/home.js')) &&
  !/btn-show-more/.test(leer('js/home.js')));
check('el menú de filtros sigue abierto al elegir y el margen es fijo en móvil',
  !/fijarEstado\(false\);\s*\}\);/.test(leer('js/gallery.js')) &&
  /movil \? 16 :/.test(leer('js/home.js')));
check('en móvil no hay VER TODO y «Limpiar filtros» va a la izquierda',
  /\.filtros-acciones \.btn-ver-todo \{ display: none; \}/.test(leerEstilos()) &&
  /\.filtros-acciones \{\s*justify-content: flex-start/.test(leerEstilos()));
check('las filas de serie van con el mismo aire que el título',
  /\.serie-fila \{[\s\S]{0,80}margin-bottom: 0\.75rem/.test(leerEstilos()));
check('la tarjeta se acerca en z al pasar el mouse (escala, no desplazamiento)',
  /transform: scale\(1\.1\)/.test(leerEstilos()) &&
  /box-shadow: 0 14px 34px/.test(leerEstilos()) &&
  !/transform: translateY\(-8px\)/.test(leerEstilos()));
check('en móvil los filtros se abren con un botón «Filtrar»',
  /filtros-toggle/.test(leer('js/filtros-multi.js')) &&
  /\.filtros-selects\.abierto/.test(leerEstilos()) &&
  /filtros-multi\.js/.test(leer('html/index.html')) && /filtros-multi\.js/.test(leer('html/estudios.html')));
check('los filtros de exportación permiten elegir varias series, años y tamaños',
  /filtro-multi-panel/.test(leer('html/exportar.html')) &&
  /id="multi-serie"/.test(leer('html/exportar.html')) &&
  /id="multi-ano"/.test(leer('html/exportar.html')) &&
  /id="multi-tamano"/.test(leer('html/exportar.html')) &&
  /filtrosExp\.serie\.length && filtrosExp\.serie\.indexOf/.test(leer('js/exportar.js')) &&
  /filtrosExp\.ano\.length && filtrosExp\.ano\.indexOf/.test(leer('js/exportar.js')));
check('las obras en proceso no salen en las series y tienen su propia página',
  /estado === 'proceso'/.test(leer('js/data.js')) &&
  /esObraDeGaleria/.test(leer('js/home.js')) &&
  /esObraDeGaleria/.test(leer('js/exportar.js')) &&
  /id="galeria-proceso"/.test(leer('html/proceso.html')) &&
  /esObraEnProceso/.test(leer('js/proceso.js')));

check('el formulario permite marcar la obra como terminada o en proceso y subir fotos de proceso',
  /name="estadoObra" value="proceso"/.test(leer('js/obra-form.js')) &&
  /id="input-proceso"/.test(leer('js/obra-form.js')) &&
  /fotosProceso/.test(leer('js/obra-form.js')) &&
  /fotosProceso/.test(leer('server.js')));

check('las obras en proceso ya no se publican: no salen en la lista ni en el mapa del sitio',
  /function esObraEnProceso/.test(leer('server.js')) &&
  /if \(!admin && esObraEnProceso\(o\)\) return false/.test(leer('server.js')) &&
  /!o\.archivado && !esObraEnProceso\(o\)/.test(leer('server.js')) &&
  !/id="bloque-proceso"/.test(leer('html/index.html')));

check('el PDF móvil lleva índice de dos columnas de ocho, con nombre y página, y conserva los colores al imprimir',
  /function hojaIndiceMovil/.test(leer('js/exportar.js')) &&
  /OBRAS_POR_INDICE_MOVIL = 16/.test(leer('js/exportar.js')) &&
  /grid-template-rows: repeat\(8, 1fr\)/.test(leer('js/exportar.js')) &&
  /indice-m-pagina/.test(leer('js/exportar.js')) &&
  /print-color-adjust: exact/.test(leer('js/exportar.js')) &&
  /background: #404040; color: #ffffff; padding: 60px 56px/.test(leer('js/exportar.js')));

check('estudios y bocetos tienen sección propia y formulario corto de una imagen',
  /id="galeria-estudios"/.test(leer('html/estudios.html')) &&
  /esEstudioOBoceto/.test(leer('js/data.js')) &&
  /FormEstudio/.test(leer('js/estudio-form.js')) &&
  /id="input-estudio"/.test(leer('js/estudio-form.js')) &&
  /tipo === 'obra'/.test(leer('js/subir.js')) &&
  /btn-subir-estudio/.test(leer('html/admin.html')));

check('el sidebar suma el bloque de estudios y bocetos',
  /id="bloque-estudios"/.test(leer('html/index.html')) &&
  /function pintarEstudios/.test(leer('js/obra-lateral.js')));

check('la exportación muestra las obras desplegadas en rejilla',
  /serie-grilla-sel/.test(leer('js/exportar.js')) &&
  !/fila-carousel/.test(leer('js/exportar.js')));

check('la exportación en inglés usa las traducciones guardadas y la portada tiene la barra ES/EN',
  /window.TRADUCCIONES/.test(leer('js/traducciones.js')) &&
  /obra_exploradores_ruptura_natal/.test(leer('js/traducciones.js')) &&
  /id="chk-ingles"/.test(leer('html/exportar.html')) &&
  /function idiomasElegidos/.test(leer('js/exportar.js')) &&
  /id="btn-generar"/.test(leer('html/exportar.html')) &&
  /class="opcion-formato" data-formato="movil"/.test(leer('html/exportar.html')) &&
  /function tituloDe/.test(leer('js/exportar.js')) &&
  /barra-idioma/.test(leer('html/index.html')) &&
  /cablearBarraIdioma/.test(leer('js/home.js')));

check('el cambio ES/EN traduce toda la portada, no solo el año',
  /window.aplicarSitio/.test(leer('js/traduccion-sitio.js')) &&
  /\.perfil-bloque p/.test(leer('js/traduccion-sitio.js')) &&
  /perfil-lista li/.test(leer('js/traduccion-sitio.js')) &&
  /pie-etiqueta/.test(leer('js/traduccion-sitio.js')) &&
  /aplicarSitio/.test(leer('js/home.js')) &&
  /js\/traduccion-sitio\.js/.test(leer('html/index.html')) &&
  /js\/traducciones\.js/.test(leer('html/index.html')));

check('la ficha de PC usa 10 px de etiqueta y 14 px de valor, y el número de página va abajo a la derecha',
  /font-size: 10px; padding-top: 3px/.test(leer('js/exportar.js')) &&
  /border-top: 1px solid rgba\(255, 255, 255, \.28\); font-size: 14px/.test(leer('js/exportar.js')) &&
  /position: absolute; right: 42px; bottom: 26px; margin: 0; font-size: 10px/.test(leer('js/exportar.js')));

check('la portada sugiere nombre en inglés y el sitio arranca siempre en español',
  /function nombreSugerido\(lang\)/.test(leer('js/exportar.js')) &&
  /campo.value = nombreSugerido\('es'\)/.test(leer('js/exportar.js')) &&
  /'Available Artworks'/.test(leer('js/exportar.js')) &&
  /sessionStorage\.getItem\('idiomaSitio'\)/.test(leer('js/data.js')) &&
  /filtro-campo \+ \.filtro-campo/.test(leerEstilos()));

check('los estudios y bocetos no entran en Nueva Obra y el admin tiene un solo botón para subirlos',
  /o\.tipo === 'estudio' \|\| o\.tipo === 'boceto'\) return/.test(leer('js/obra-lateral.js')) &&
  /Subir estudio \/ boceto/.test(leer('html/admin.html')) &&
  !/Subir boceto<\/a>/.test(leer('html/admin.html')) &&
  /name="tipo"/.test(leer('js/estudio-form.js')));

check('el PDF móvil usa el mismo gris, el doble de tipografía y el número abajo a la derecha',
  /'\.hoja-m \{ width: 1080px; height: 1920px; margin: 0 auto; background: #404040/.test(leer('js/exportar.js')) &&
  /font-size: 28px; line-height: 1\.4/.test(leer('js/exportar.js')) &&
  /'\.fila-m dt \{[^']*font-size: 20px/.test(leer('js/exportar.js')) &&
  /'\.numero-m \{ position: absolute; right: 56px; bottom: 40px/.test(leer('js/exportar.js')));

check('el servidor devuelve la portada original cuando una obra quedo con un detalle',
  /function repararPortadasDetalle/.test(leer('server.js')) &&
  /repararPortadasDetalle\(baseDatos\)/.test(leer('server.js')));

check('en editar, archivar y cancelar van a la izquierda y guardar en verde a la derecha',
  /btn-classList|btn\.classList\.add\('btn-guardar-der', 'btn-exito'\)/.test(leer('js/obra-form.js')) &&
  /\.btn-exito[,\s]/.test(leerEstilos()) &&
  /\.form-acciones \.btn-archivar,/.test(leerEstilos()));

check('los nombres de serie se muestran con mayúscula inicial',
  /escaparHTML\(capitalizar\(s\.tema\)\)/.test(leer('js/obra-form.js')) &&
  /capitalizarSerie\(s\.tema\)/.test(leer('js/pintura.js')));

check('el thumbnail de la tarjeta no cambia la imagen principal',
  /obra\.thumbTarjeta = elegida > 0/.test(leer('js/obra-form.js')) &&
  !/fotos\.unshift\(primera\)/.test(leer('js/obra-form.js')) &&
  /function imagenTarjeta/.test(leer('js/data.js')) &&
  /function thumbDeObra/.test(leer('js/data.js')));

check('la ficha y el PDF usan la imagen principal, no el thumbnail',
  /vistaPrincipal = o\.imagenMedium \|\| o\.imagen/.test(leer('js/pintura.js')) &&
  /if \(o\.imagenHD\) agregar\(o\.imagenHD\)/.test(leer('js/exportar.js')));

check('el servidor completa medium y HD mirando los archivos que existen',
  /function normalizarImagenesObras/.test(leer('server.js')) &&
  /raicesPosibles/.test(leer('server.js')) &&
  /normalizarImagenesObras\(baseDatos\)/.test(leer('server.js')));

check('hay un reporte de imágenes que faltan por obra (solo con sesión)',
  /app\.get\('\/api\/imagenes\/revisar'/.test(leer('server.js')));

check('la exportación ya no busca obras por nombre',
  !/filtro-buscar/.test(leer('html/exportar.html')) &&
  !/filtro-buscar/.test(leer('js/exportar.js')));

check('el diálogo del PDF queda por encima de la barra fija de exportar',
  /z-index: 1200;/.test(leerEstilos()) &&
  /max-height: calc\(100vh - 3rem\);/.test(leerEstilos()));

check('el admin usa una sola barra horizontal de acciones',
  /\.admin-acciones \.btn-admin \{/.test(leerEstilos()) &&
  /flex-direction: row;/.test(leerEstilos()));

check('las fotos del PDF se achican antes de incrustarse (documento liviano)',
  /function achicarImagen/.test(leer('js/exportar.js')) &&
  /embeber\(o\.imagen \|\| o\.imagenMedium, 500\)/.test(leer('js/exportar.js')));

check('el panel del admin nunca crece más que la pantalla (barra y diálogo siempre a la vista)',
  /window\.innerHeight - 150/.test(leer('js/admin.js')) &&
  /Math\.min\(alto \+ 24, tope\)/.test(leer('js/admin.js')));

check('el documento generado cierra bien la etiqueta del script de descarga',
  !/<\\\\\/script>/ .test(leer('js/exportar.js')) &&
  /'<' \+ '\/script>'/.test(leer('js/exportar.js')));

check('el PDF se descarga con el tamaño exacto de la hoja, también en el teléfono',
  /function scriptDescargaPDF/.test(leer('js/exportar.js')) &&
  /scriptDescargaPDF\(1080, 1920\)/.test(leer('js/exportar.js')) &&
  /scriptDescargaPDF\(1920, 1080\)/.test(leer('js/exportar.js')) &&
  /document.querySelectorAll\("\.hoja, \.hoja-m"\)/.test(leer('js/exportar.js')) &&
  /descargarPDF\(\)/.test(leer('js/exportar.js')));

check('obra nueva muestra solo las tres subidas más recientes',
  /slice\(0, 3\)/.test(leer('js/nuevo.js')) &&
  /fechaRegistro = estado\.obra\.fechaRegistro \|\| ''/.test(leer('js/obra-form.js')));

check('subir, exportar y solicitudes se abren dentro del admin',
  /panel-admin-iframe/.test(leer('html/admin.html')) &&
  /function abrirPanel/.test(leer('js/admin.js')) &&
  /marco-exportar/.test(leer('html/admin.html')));

check('el admin abre sin cargar la galería y la carga al pulsar Editar',
  /async function cargarGaleriaAdmin/.test(leer('js/admin.js')) &&
  /if \(abrir && !datosAdminListos\)/.test(leer('js/admin.js')));

check('el admin tiene todas las acciones en una fila con separadores dobles',
  /acciones-fila/.test(leer('html/admin.html')) &&
  (leer('html/admin.html').match(/sep-doble/g) || []).length >= 5 &&
  /\.sep-doble::before/.test(leerEstilos()) &&
  /\.sep-doble::after/.test(leerEstilos()));

check('en exportar la marca solo aparece en las obras seleccionadas',
  /color: transparent/.test(leerEstilos()) &&
  /font-size: 0;/.test(leerEstilos()));

check('archivar y regresar van aparte, a la derecha del formulario',
  /form-acciones-archivo/.test(leer('js/obra-form.js')) &&
  /margin-left: auto/.test(leerEstilos()));

check('el selector de thumbnail aparece en subir y en editar',
  /sel-portada/.test(leer('js/obra-form.js')) &&
  /caja\.hidden = total === 0/.test(leer('js/obra-form.js')));

check('una obra archivada se puede regresar a su serie',
  /Regresar a serie/.test(leer('js/obra-form.js')) &&
  /desarchivarObraAPI/.test(leer('js/data.js')) &&
  /archivado: false/.test(leer('js/data.js')) &&
  /\.btn-regresar/.test(leerEstilos()));

check('en el PDF móvil «Sobre mi obra» y «Trayectoria» van en una sola hoja',
  /perfil-m-subtitulo/.test(leer('js/exportar.js')) &&
  /var PAGINAS_PERFIL = 1;/.test(leer('js/exportar.js')));

check('la portada móvil tiene página de obra nueva y los estudios cargan en el dúo',
  /id="galeria-nuevo"/.test(leer('html/nuevo.html')) &&
  /function iniciar/.test(leer('js/nuevo.js')) &&
  /'nuevo.html'/.test(leer('js/home.js')) &&
  /todasLasObras/.test(leer('js/home.js')));

check('los aires de la portada móvil son iguales y delgados',
  /--aire-movil/.test(leerEstilos()) &&
  /body\.home \.home-cuerpo \{ row-gap: 0/.test(leerEstilos()));

check('el cursor de la ficha es la flecha, no la lupa',
  !/\.detail-image \{[^}]*zoom-in/.test(leerEstilos()) &&
  !/cursor = 'zoom-in'/.test(leer('js/pintura.js')));

check('la ficha no abre el visor HD: se pasan las fotos con flechas o deslizando',
  !/zoom-overlay/.test(leer('html/pintura.html')) &&
  !/zoomOverlay/.test(leer('js/pintura.js')) &&
  /foto-flecha/.test(leer('js/pintura.js')) &&
  /\.foto-flecha/.test(leerEstilos()));

check('se puede elegir el thumbnail entre las fotos subidas',
  /id="sel-portada"/.test(leer('js/obra-form.js')) &&
  /pintarSelectorPortada/.test(leer('js/obra-form.js')) &&
  /obra\.thumbTarjeta = elegida > 0/.test(leer('js/obra-form.js')));

check('las solicitudes se marcan leídas al abrirlas y se pueden borrar',
  /api\/solicitudes\/:id\/leida/.test(leer('server.js')) &&
  /app\.delete\('\/api\/solicitudes\/:id'/.test(leer('server.js')) &&
  /solicitudes\/pendientes/.test(leer('js/admin.js')) &&
  /solicitud-borrar/.test(leer('html/solicitudes.html')));

check('las imágenes se cachean un mes para ahorrar ancho de banda',
  /maxAge: '30d', immutable: true/.test(leer('server.js')));

check('el admin muestra las obras en rejilla y no en carruseles',
  /\.serie-grilla \{/.test(leerEstilos()) &&
  /class="serie-grilla"/.test(leer('js/admin.js')) &&
  !/fila-carousel/.test(leer('js/admin.js')));
check('los paneles de filtros de exportación no quedan recortados',
  /\.filtros-exportar \.filtros-selects \{[\s\S]{0,120}?overflow: visible/.test(leerEstilos()));
check('antes de exportar se puede elegir el orden de las series',
  /id="orden-series-lista"/.test(leer('html/exportar.html')) &&
  /function prepararOrdenSeries/.test(leer('js/exportar.js')) &&
  /function moverSerie/.test(leer('js/exportar.js')) &&
  /if \(ORDEN_SERIES\.length\)/.test(leer('js/exportar.js')));
check('la exportación ofrece dos formatos: PC 1920×1080 y móvil 1080×1920',
  /data-formato="pc"/.test(leer('html/exportar.html')) &&
  /data-formato="movil"/.test(leer('html/exportar.html')) &&
  /data-formato="ambos"/.test(leer('html/exportar.html')) &&
  /function construirDocumentoMovil/.test(leer('js/exportar.js')) &&
  /size: 1080px 1920px/.test(leer('js/exportar.js')) &&
  /size: 1920px 1080px/.test(leer('js/exportar.js')));
check('el precio no sale en la respuesta pública',
  /delete copia\.precio/.test(leer('server.js')) &&
  /admin \? obras : obras\.map\(obraPublica\)/.test(leer('server.js')));
check('la ficha abre la ventana de solicitud con los tres campos obligatorios',
  /id="solicitud-overlay"/.test(leer('html/pintura.html')) &&
  /Solicito el precio|Solicitud de precio: /.test(leer('js/pintura.js')) &&
  /solicitud-nombre/.test(leer('html/pintura.html')) &&
  /solicitud-correo/.test(leer('html/pintura.html')) &&
  /solicitud-mensaje/.test(leer('html/pintura.html')) &&
  /app\.post\('\/api\/solicitud'/.test(leer('server.js')));
check('las tarjetas usan el degradado y todo el fondo es gris sin hue',
  /\.tarjeta-obra \{[\s\S]{0,400}?linear-gradient\(180deg, #707070 0%, #707070 25%, #333333 100%\)/.test(leerEstilos()) &&
  /\.tarjeta-obra:hover \.tarjeta-info/.test(leerEstilos()) &&
  /--bg-primary: #343434/.test(leerEstilos()) && /--bg-card: #1c1c1c/.test(leerEstilos()) &&
  /--accent: #1d1d1d/.test(leerEstilos()) &&
  /\.disponibilidad-indicator\.Rojo \{\s*background: #4f4f4f/.test(leerEstilos()));
check('el pie de página lleva los datos de contacto en las tres páginas públicas',
  /buscongo@gmail\.com/.test(leer('html/index.html')) && /buscongo_fineart/.test(leer('html/index.html')) &&
  /\(506\) 8348 7471/.test(leer('html/index.html')) && /\.pie-pagina \{/.test(leerEstilos()) &&
  /pie-pagina/.test(leer('html/estudios.html')) && /pie-pagina/.test(leer('html/pintura.html')));
check('en móvil la barra lateral es la sección Nueva Obra con una sola obra',
  /max-width: 900px\)[\s\S]{0,200}\.obra-lateral \{\s*position: static/.test(leerEstilos()) &&
  /matchMedia\('\(max-width: 900px\)'\)/.test(leer('js/obra-lateral.js')) &&
  /var tope = esMovil \? 1 : 3/.test(leer('js/obra-lateral.js')));

check('los filtros llevan título y la disponibilidad ofrece Disponible, Vendido y Ambos',
  /Disponibilidad/.test(leer('js/filtros-multi.js')) &&
  /Ambos/.test(leer('js/filtros-multi.js')) && /Vendido/.test(leer('js/filtros-multi.js')) &&
  /ambos:'Ambos'/.test(leer('js/data.js')) && /vendido:'Vendido'/.test(leer('js/data.js')));
check('en móvil el modal usa la miniatura y las tarjetas se revelan al pasar el mouse',
  /function imagenParaVista/.test(leer('js/data.js')) && /imagenParaVista\(o\)/.test(leer('js/gallery.js')) &&
  /esPantallaMovil\(\)/.test(leer('js/data.js')) &&
  /\.tarjeta-obra:hover \.tarjeta-info/.test(leerEstilos()));

check('el filtro de disponibilidad vuelve a «Todos»', /data-limpiar/.test(leer('js/filtros-multi.js')) &&
  /limpiar: function \(\)/.test(leer('js/filtros-multi.js')));
check('la ficha de obra protege las imágenes', /js\/proteger-imagenes\.js/.test(leer('html/pintura.html')) &&
  /contextmenu/.test(leer('js/proteger-imagenes.js')) &&
  /@media print[\s\S]{0,120}#imagen-grande/.test(leerEstilos()));
check('las tarjetas ya no llevan el sello Nuevo',
  !/sello-nuevo/.test(leer('js/gallery.js')) && !/\.sello-nuevo \{/.test(leerEstilos()));
check('todas las páginas comparten el fondo de página (gris con bordes negros)',
  /background-color: var\(--bg-primary\)/.test(leerEstilos()) &&
  /background-image: linear-gradient\(to right,/.test(leerEstilos()) &&
  /--bg-primary: #343434/.test(leerEstilos()));
check('la página de exportación tiene la casilla de precios',
  /id="chk-precios"/.test(leer('html/exportar.html')));
check('el documento genera el índice y va directo de una obra a otra (sin hoja de serie)',
  /function hojaIndice/.test(leer('js/exportar.js')) &&
  /OBRAS_POR_INDICE = 8/.test(leer('js/exportar.js')) &&
  !/hojaSerie/.test(leer('js/exportar.js')));
check('la barra lateral va dentro de la columna central, bajo los filtros',
  /class="home-cuerpo"/.test(leer('html/index.html')) &&
  /\.home-cuerpo \{/.test(leerEstilos()) &&
  /position: sticky/.test(leerEstilos()) &&
  /home-cuerpo[\s\S]{0,200}obra-lateral/.test(leer('html/index.html').replace(/\r/g, '')));
check('la barra lateral muestra como máximo las tres obras más nuevas',
  /function obrasRecientes/.test(leer('js/obra-lateral.js')) &&
  /obra-lateral-lista/.test(leer('html/index.html')) &&
  /lateral-tarjeta/.test(leer('js/obra-lateral.js')) &&
  /lista = lista\.slice\(0, tope\)/.test(leer('js/obra-lateral.js')));
check('el PDF trae una hoja de perfil antes del índice',
  /function hojaPerfil/.test(leer('js/exportar.js')) &&
  /\{ tipo: 'portada' \}, \{ tipo: 'perfil' \}/.test(leer('js/exportar.js')) &&
  /perfil-columnas/.test(leer('js/exportar.js')) &&
  !/perfil-foto-pdf/.test(leer('js/exportar.js')));   // sin foto ni nombre, solo los dos textos
check('las series se ordenan con Nubes primero y luego por cantidad',
  /function seriesOrdenadas/.test(leer('js/data.js')) &&
  /seriesOrdenadas\(cacheSeries/.test(leer('js/home.js')) &&
  /seriesOrdenadas\(cacheSeries/.test(leer('js/admin.js')) &&
  /seriesOrdenadas\(cacheSeries/.test(leer('js/exportar.js')));
check('la columna central incluye el bloque de perfil',
  /\.home-perfil \{[\s\S]{0,400}max-width: calc\(72rem/.test(leerEstilos().replace(/\r/g, '')));
check('el servidor sella fechaModificacion al guardar',
  /obra\.fechaModificacion = ahora\.toISOString\(\)/.test(servidor) && /fechaModificacion: new Date\(\)\.toISOString\(\)/.test(servidor));
check('el admin tiene el botón de exportar y lo abre en la misma página',
  /id="btn-exportar"/.test(leer('html/admin.html')) && /Exportar PDF/.test(leer('html/admin.html')) &&
  /panel-exportar/.test(leer('html/admin.html')));
check('la página de exportación existe y carga sus scripts',
  /id="obras-por-serie"/.test(leer('html/exportar.html')) && /js\/exportar\.js/.test(leer('html/exportar.html')));
check('exportar genera hojas de 1920×1080 con botón de PDF',
  /size: 1920px 1080px/.test(leer('js/exportar.js')) && /window\.print\(\)/.test(leer('js/exportar.js')));
check('/exportar tiene alias propio', /'\/exportar': '\/exportar\.html'/.test(servidor));
check('subir.html carga el formulario', /js\/obra-form\.js/.test(leer('html/subir.html')));
check('editar.html carga el formulario', /js\/obra-form\.js/.test(leer('html/editar.html')));

var css = leerEstilos();
check('CSS balanceado', (css.match(/{/g) || []).length === (css.match(/}/g) || []).length);

['data.js', 'gallery.js', 'home.js', 'pintura.js', 'admin.js', 'admin-gate.js',
 'obra-form.js', 'imagenes.js', 'subir.js', 'editar.js', 'obra-lateral.js', 'exportar.js',
 'galeria-util.js'].forEach(function (f) {
  check('existe js/' + f, existe('js/' + f));
});
