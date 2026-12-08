/* tests/verificar.js — Verificación sin navegador de los invariantes del sitio.
   Uso: node tests/verificar.js   (o npm test)

   Comprueba datos, archivos de imagen y coherencia del código estático.
   Las pruebas visuales/interactivas se hacen aparte en el navegador. */

var fs = require('fs');
var path = require('path');

var RAIZ = path.join(__dirname, '..');
var ok = [];
function check(nombre, condicion) { ok.push([nombre, !!condicion]); }

function leer(rel) { return fs.readFileSync(path.join(RAIZ, rel), 'utf8'); }
function existe(rel) { return rel && fs.existsSync(path.join(RAIZ, rel)); }

/* Lee ancho/alto de un JPEG sin dependencias */
function medidasJpeg(rel) {
  var b = fs.readFileSync(path.join(RAIZ, rel));
  var i = 2;
  while (i < b.length - 9) {
    if (b[i] !== 0xFF) { i++; continue; }
    var m = b[i + 1];
    if (m === 0xD8 || m === 0x01 || (m >= 0xD0 && m <= 0xD7)) { i += 2; continue; }
    if (m === 0xFF) { i++; continue; }
    var len = b.readUInt16BE(i + 2);
    if (m >= 0xC0 && m <= 0xCF && m !== 0xC4 && m !== 0xC8 && m !== 0xCC) {
      return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
    }
    i += 2 + len;
  }
  return null;
}

var db = JSON.parse(leer('db.json'));
var obras = db.obras;
var activas = obras.filter(function (o) { return !o.archivada; });

/* ---------- Datos ---------- */
check('db.json tiene obras y series', obras.length > 0 && Array.isArray(db.series) && db.series.length > 0);

var sinPortada = obras.filter(function (o) { return !o.imagen; });
check('todas las obras tienen thumb de portada', sinPortada.length === 0);

var sinHD = obras.filter(function (o) { return !o.imagenHD; });
check('todas las obras tienen imagenHD', sinHD.length === 0);

var portadasRotas = obras.filter(function (o) { return o.imagen && !existe(o.imagen); });
check('todos los thumbs de portada existen en disco', portadasRotas.length === 0);

var hdRotas = obras.filter(function (o) { return o.imagenHD && !existe(o.imagenHD); });
check('todas las imagenHD existen en disco', hdRotas.length === 0);

var mediumRotas = obras.filter(function (o) { return o.imagenMedium && !existe(o.imagenMedium); });
check('todos los imagenMedium declarados existen en disco', mediumRotas.length === 0);

var recortes = obras.filter(function (o) { return o.imagenHD && /_det[_-]/.test(o.imagenHD); });
check('ningún imagenHD apunta a un recorte de detalle', recortes.length === 0);

var detalles = obras.reduce(function (a, o) { return a.concat(o.detalles || []); }, []);
check('todos los detalles tienen thumb y hd', detalles.every(function (d) { return d.thumb && d.hd; }));
check('ningún detalle conserva "full" ni "medium"', detalles.every(function (d) { return !d.full && !d.medium; }));
check('los thumbs y hd de los detalles existen en disco', detalles.every(function (d) { return existe(d.thumb) && existe(d.hd); }));

var duplicados = obras.filter(function (o) {
  return (o.detalles || []).some(function (d) { return d.thumb === o.imagen; });
});
check('ningún detalle duplica la portada', duplicados.length === 0);

var preciosMalos = obras.filter(function (o) {
  var s = db.series.filter(function (x) { return x.id === o.serieId; })[0];
  if (!s || typeof o.precio !== 'number') return false;
  return o.precio !== (o.ancho + o.alto) * s.factorPrecio;
});
check('precio == (ancho + alto) * factorPrecio en todas las obras', preciosMalos.length === 0);

/* Tamaños reales de los thumbs en disco */
var portadas = Object.keys(obras.reduce(function (m, o) { if (o.imagen) m[o.imagen] = 1; return m; }, {}));
var thumbsDetalle = Object.keys(detalles.reduce(function (m, d) { if (d.thumb) m[d.thumb] = 1; return m; }, {}));
function ladoMayor(rel) { var d = medidasJpeg(rel); return d ? Math.max(d.w, d.h) : 0; }
var portadasGrandes = portadas.filter(function (f) { return ladoMayor(f) > 400; });
check('los ' + portadas.length + ' thumbs de portada miden 400 px como máximo', portadasGrandes.length === 0);
var detallesGrandes = thumbsDetalle.filter(function (f) { return ladoMayor(f) > 400; });
check('los ' + thumbsDetalle.length + ' thumbs de detalle miden 400 px como máximo', detallesGrandes.length === 0);

/* HD: 1920 de lado mayor y, si es vertical, 1080 de ancho */
var hd = Object.keys(obras.reduce(function (m, o) {
  if (o.imagenHD) m[o.imagenHD] = 1;
  (o.detalles || []).forEach(function (d) { if (d.hd) m[d.hd] = 1; });
  return m;
}, {}));
var hdFuera = hd.filter(function (f) {
  var d = medidasJpeg(f);
  if (!d) return true;
  if (Math.max(d.w, d.h) > 1920) return true;
  return d.h > d.w && d.w > 1080;
});
check('los ' + hd.length + ' archivos HD respetan 1920 horizontal / 1080 vertical', hdFuera.length === 0);

/* Todas las obras deben tener medium (el modal lo usa siempre) */
var sinMedium = obras.filter(function (o) { return !o.imagenMedium; });
check('todas las obras tienen imagenMedium (modal)', sinMedium.length === 0);
var mediumDef = Object.keys(obras.reduce(function (m, o) { if (o.imagenMedium) m[o.imagenMedium] = 1; return m; }, {}));
var mediumGrandes = mediumDef.filter(function (f) { return ladoMayor(f) > 1200; });
check('los ' + mediumDef.length + ' medium miden 1200 px como máximo', mediumGrandes.length === 0);
check('el modal usa imagenMedium (nunca el HD)', /o\.imagenMedium\|\|o\.imagen/.test(leer('js/gallery.js')) && !/imagenHD/.test(leer('js/gallery.js')));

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
  /perfil-bloque p \{[\s\S]{0,120}max-width: 22rem/.test(leer('css/styles.css')));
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
  /\.filtros-acciones \.btn-ver-todo \{ display: none; \}/.test(leer('css/styles.css')) &&
  /\.filtros-acciones \{\s*justify-content: flex-start/.test(leer('css/styles.css')));
check('las filas de serie van con el mismo aire que el título',
  /\.serie-fila \{[\s\S]{0,80}margin-bottom: 0\.75rem/.test(leer('css/styles.css')));
check('la tarjeta se acerca en z al pasar el mouse (escala, no desplazamiento)',
  /transform: scale\(1\.1\)/.test(leer('css/styles.css')) &&
  /box-shadow: 0 14px 34px/.test(leer('css/styles.css')) &&
  !/transform: translateY\(-8px\)/.test(leer('css/styles.css')));
check('en móvil los filtros se abren con un botón «Filtrar»',
  /filtros-toggle/.test(leer('js/filtros-multi.js')) &&
  /\.filtros-selects\.abierto/.test(leer('css/styles.css')) &&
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

check('el sidebar muestra la obra nueva y hasta tres obras en proceso',
  /id="bloque-proceso"/.test(leer('html/index.html')) &&
  /function pintarProceso/.test(leer('js/obra-lateral.js')) &&
  /slice\(0, 3\)/.test(leer('js/obra-lateral.js')) &&
  /ubicarBloqueProceso/.test(leer('js/obra-lateral.js')));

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
  /filtro-campo \+ \.filtro-campo/.test(leer('css/styles.css')));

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
  /\.btn-exito[,\s]/.test(leer('css/styles.css')) &&
  /\.form-acciones \.btn-archivar,/.test(leer('css/styles.css')));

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
  /z-index: 1200;/.test(leer('css/styles.css')) &&
  /max-height: calc\(100vh - 3rem\);/.test(leer('css/styles.css')));

check('el admin usa una sola barra horizontal de acciones',
  /\.admin-acciones \.btn-admin \{/.test(leer('css/styles.css')) &&
  /flex-direction: row;/.test(leer('css/styles.css')));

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
  /\.sep-doble::before/.test(leer('css/styles.css')) &&
  /\.sep-doble::after/.test(leer('css/styles.css')));

check('en exportar la marca solo aparece en las obras seleccionadas',
  /color: transparent !important/.test(leer('css/styles.css')) &&
  /font-size: 0 !important/.test(leer('css/styles.css')));

check('archivar y regresar van aparte, a la derecha del formulario',
  /form-acciones-archivo/.test(leer('js/obra-form.js')) &&
  /margin-left: auto/.test(leer('css/styles.css')));

check('el selector de thumbnail aparece en subir y en editar',
  /sel-portada/.test(leer('js/obra-form.js')) &&
  /caja\.hidden = total === 0/.test(leer('js/obra-form.js')));

check('una obra archivada se puede regresar a su serie',
  /Regresar a serie/.test(leer('js/obra-form.js')) &&
  /desarchivarObraAPI/.test(leer('js/data.js')) &&
  /archivado: false/.test(leer('js/data.js')) &&
  /\.btn-regresar/.test(leer('css/styles.css')));

check('en el PDF móvil «Sobre mi obra» y «Trayectoria» van en una sola hoja',
  /perfil-m-subtitulo/.test(leer('js/exportar.js')) &&
  /var PAGINAS_PERFIL = 1;/.test(leer('js/exportar.js')));

check('la portada móvil tiene página de obra nueva y los estudios cargan en el dúo',
  /id="galeria-nuevo"/.test(leer('html/nuevo.html')) &&
  /function iniciar/.test(leer('js/nuevo.js')) &&
  /'nuevo.html'/.test(leer('js/home.js')) &&
  /todasLasObras/.test(leer('js/home.js')));

check('los aires de la portada móvil son iguales y delgados',
  /--aire-movil/.test(leer('css/styles.css')) &&
  /row-gap: 0 !important/.test(leer('css/styles.css')));

check('el cursor de la ficha es la flecha, no la lupa',
  !/\.detail-image \{[^}]*zoom-in/.test(leer('css/styles.css')) &&
  !/cursor = 'zoom-in'/.test(leer('js/pintura.js')));

check('la ficha no abre el visor HD: se pasan las fotos con flechas o deslizando',
  !/zoom-overlay/.test(leer('html/pintura.html')) &&
  !/zoomOverlay/.test(leer('js/pintura.js')) &&
  /foto-flecha/.test(leer('js/pintura.js')) &&
  /\.foto-flecha/.test(leer('css/styles.css')));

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
  /\.serie-grilla \{/.test(leer('css/styles.css')) &&
  /class="serie-grilla"/.test(leer('js/admin.js')) &&
  !/fila-carousel/.test(leer('js/admin.js')));
check('los paneles de filtros de exportación no quedan recortados',
  /\.filtros-exportar \.filtros-selects \{[\s\S]{0,120}?overflow: visible/.test(leer('css/styles.css')));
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
  /autenticado\(req\) \? obras : obras\.map\(obraPublica\)/.test(leer('server.js')));
check('la ficha abre la ventana de solicitud con los tres campos obligatorios',
  /id="solicitud-overlay"/.test(leer('html/pintura.html')) &&
  /Solicito el precio|Solicitud de precio: /.test(leer('js/pintura.js')) &&
  /solicitud-nombre/.test(leer('html/pintura.html')) &&
  /solicitud-correo/.test(leer('html/pintura.html')) &&
  /solicitud-mensaje/.test(leer('html/pintura.html')) &&
  /app\.post\('\/api\/solicitud'/.test(leer('server.js')));
check('las tarjetas usan el degradado y todo el fondo es gris sin hue',
  /\.tarjeta-obra \{[\s\S]{0,400}?linear-gradient\(180deg, #707070 0%, #707070 25%, #333333 100%\)/.test(leer('css/styles.css')) &&
  /\.tarjeta-obra:hover \.tarjeta-info/.test(leer('css/styles.css')) &&
  /--bg-primary: #343434/.test(leer('css/styles.css')) && /--bg-card: #1c1c1c/.test(leer('css/styles.css')) &&
  /--accent: #1d1d1d/.test(leer('css/styles.css')) &&
  /\.disponibilidad-indicator\.Rojo \{\s*background: #4f4f4f/.test(leer('css/styles.css')));
check('el pie de página lleva los datos de contacto en las tres páginas públicas',
  /buscongo@gmail\.com/.test(leer('html/index.html')) && /buscongo_fineart/.test(leer('html/index.html')) &&
  /\(506\) 8348 7471/.test(leer('html/index.html')) && /\.pie-pagina \{/.test(leer('css/styles.css')) &&
  /pie-pagina/.test(leer('html/estudios.html')) && /pie-pagina/.test(leer('html/pintura.html')));
check('en móvil la barra lateral es la sección Nueva Obra con una sola obra',
  /max-width: 899px\)[\s\S]{0,200}\.obra-lateral \{\s*position: static/.test(leer('css/styles.css')) &&
  /matchMedia\('\(max-width: 899px\)'\)/.test(leer('js/obra-lateral.js')) &&
  /var tope = esMovil \? 1 : 3/.test(leer('js/obra-lateral.js')));

check('los filtros llevan título y la disponibilidad ofrece Disponible, Vendido y Ambos',
  /Disponibilidad/.test(leer('js/filtros-multi.js')) &&
  /Ambos/.test(leer('js/filtros-multi.js')) && /Vendido/.test(leer('js/filtros-multi.js')) &&
  /ambos:'Ambos'/.test(leer('js/data.js')) && /vendido:'Vendido'/.test(leer('js/data.js')));
check('en móvil el modal usa la miniatura y las tarjetas se revelan al pasar el mouse',
  /function imagenParaVista/.test(leer('js/data.js')) && /imagenParaVista\(o\)/.test(leer('js/gallery.js')) &&
  /esPantallaMovil\(\)/.test(leer('js/data.js')) &&
  /\.tarjeta-obra:hover \.tarjeta-info/.test(leer('css/styles.css')));

check('el filtro de disponibilidad vuelve a «Todos»', /data-limpiar/.test(leer('js/filtros-multi.js')) &&
  /limpiar: function \(\)/.test(leer('js/filtros-multi.js')));
check('la ficha de obra protege las imágenes', /js\/proteger-imagenes\.js/.test(leer('html/pintura.html')) &&
  /contextmenu/.test(leer('js/proteger-imagenes.js')) &&
  /@media print[\s\S]{0,120}#imagen-grande/.test(leer('css/styles.css')));
check('las tarjetas ya no llevan el sello Nuevo',
  !/sello-nuevo/.test(leer('js/gallery.js')) && !/\.sello-nuevo \{/.test(leer('css/styles.css')));
check('todas las páginas comparten el fondo de página (gris con bordes negros)',
  /background-color: var\(--bg-primary\)/.test(leer('css/styles.css')) &&
  /background-image: linear-gradient\(to right,/.test(leer('css/styles.css')) &&
  /--bg-primary: #343434/.test(leer('css/styles.css')));
check('la página de exportación tiene la casilla de precios',
  /id="chk-precios"/.test(leer('html/exportar.html')));
check('el documento genera el índice y va directo de una obra a otra (sin hoja de serie)',
  /function hojaIndice/.test(leer('js/exportar.js')) &&
  /OBRAS_POR_INDICE = 8/.test(leer('js/exportar.js')) &&
  !/hojaSerie/.test(leer('js/exportar.js')));
check('la barra lateral va dentro de la columna central, bajo los filtros',
  /class="home-cuerpo"/.test(leer('html/index.html')) &&
  /\.home-cuerpo \{/.test(leer('css/styles.css')) &&
  /position: sticky/.test(leer('css/styles.css')) &&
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
  /\.home-perfil \{[\s\S]{0,400}max-width: calc\(72rem/.test(leer('css/styles.css').replace(/\r/g, '')));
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

var css = leer('css/styles.css');
check('CSS balanceado', (css.match(/{/g) || []).length === (css.match(/}/g) || []).length);

['data.js', 'gallery.js', 'home.js', 'pintura.js', 'admin.js', 'admin-gate.js',
 'obra-form.js', 'imagenes.js', 'subir.js', 'editar.js', 'obra-lateral.js', 'exportar.js',
 'galeria-util.js'].forEach(function (f) {
  check('existe js/' + f, existe('js/' + f));
});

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
  /btnPrecio\.onclick/.test(leer('js/pintura.js')) && /\.btn-ver-precio \{/.test(leer('css/styles.css')));
check('el admin regenera los medium que faltan', /js\/mantener-mediums\.js/.test(leer('html/admin.html')) &&
  /obtenerObras/.test(leer('js/mantener-mediums.js')) && /archivo: p\.media/.test(leer('js/mantener-mediums.js')));
check('los materiales solo se muestran si difieren de la técnica',
  /function materialesDeObra/.test(leer('js/data.js')) &&
  /materialesDeObra\(o\)/.test(leer('js/pintura.js')) &&
  /materialesDeObra\(o\)/.test(leer('js/exportar.js')));

check('la ficha no repite los datos bajo el título',
  !/pintura-meta-texto|pintura-descripcion/.test(leer('html/pintura.html')) &&
  /\.ficha-item \{ display: contents/.test(leer('css/styles.css')) &&
  /\.ficha-tecnica \{[\s\S]{0,120}grid-template-columns: 1fr 2fr/.test(leer('css/styles.css')));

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
  /\.acciones-fila \.btn-admin \{[\s\S]{0,200}flex: 1 1 0/.test(leer('css/styles.css'))]);
ok.push(['admin: Editar obra y Editar site se llaman así',
  />Editar obra</.test(leer('html/admin.html')) && />Editar site</.test(leer('html/admin.html'))]);
ok.push(['admin: botón activo en verde musgo',
  /\.btn-admin\.activo \{\s*background: #4e5c3a/.test(leer('css/styles.css'))]);
ok.push(['admin: pulsar el botón activo no retrae la sección',
  /panelActivo === nombre\) return/.test(leer('js/admin.js')) &&
  /panelActivo === 'editar'\) return/.test(leer('js/admin.js'))]);
ok.push(['admin: casilla única de 24 px igual a la de exportar',
  /\.chk-seleccion \{[\s\S]{0,200}width: 24px/.test(leer('css/styles.css')) &&
  /\.tarjeta-admin\.marcada \.chk-seleccion::after/.test(leer('css/styles.css'))]);

/* ---------- Portada ---------- */
ok.push(['el marco del lateral va 10% más oscuro y sin contorno',
  /\.duo-caja \{[\s\S]{0,80}background: #303030/.test(leer('css/styles.css')) &&
  /\.obra-lateral-pegajoso \{[\s\S]{0,300}background: #2b2b2b/.test(leer('css/styles.css')) &&
  /\.obra-lateral-pegajoso \{[\s\S]{0,400}border: none/.test(leer('css/styles.css'))]);
ok.push(['los títulos del lateral llevan a su sección',
  /obra-lateral-titulo" href="nuevo.html"/.test(leer('html/index.html')) &&
  /obra-lateral-titulo" href="estudios.html"/.test(leer('html/index.html')) &&
  /obra-lateral-titulo" href="proceso.html"/.test(leer('html/index.html'))]);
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
  /\.series-tabs\.en-flujo \{[\s\S]{0,120}position: sticky/.test(leer('css/styles.css')) &&
  /\.series-tabs\.en-flujo \{[\s\S]{0,400}height: 57px/.test(leer('css/styles.css')) &&
  /\.series-tabs\.en-flujo \{[\s\S]{0,500}background: var\(--bg-card\)/.test(leer('css/styles.css'))]);
ok.push(['todos los títulos de los recuadros van en blanco',
  /\.duo-titulo \{[\s\S]{0,160}color: #ffffff/.test(leer('css/styles.css')) &&
  /\.obra-lateral-titulo \{[\s\S]{0,260}color: #ffffff/.test(leer('css/styles.css'))]);
ok.push(['las tarjetas llevan una sombra leve en todas las secciones',
  /\.tarjeta-obra \{[\s\S]{0,400}box-shadow: 0 2px 7px/.test(leer('css/styles.css')) &&
  /\.tarjeta-admin \{[\s\S]{0,120}box-shadow: 0 2px 7px/.test(leer('css/styles.css')) &&
  /\.lateral-item \{[\s\S]{0,120}box-shadow: 0 2px 7px/.test(leer('css/styles.css'))]);

/* ---------- Filtros: clicables y sin el campo de serie en una serie ---------- */
ok.push(['el desplegable de los filtros no queda recortado',
  /\.filtros-selects \{[\s\S]{0,200}overflow: visible/.test(leer('css/styles.css')) &&
  /\.filtros-barra \{[\s\S]{0,120}z-index: 40/.test(leer('css/styles.css'))]);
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
  /body\.nav-oculta \.series-tabs\.en-flujo,\s*\n  body\.nav-oculta \.series-tabs \{ transform: none; \}/.test(leer('css/styles.css')) &&
  /\.series-tabs\.en-flujo \{[\s\S]{0,600}backdrop-filter: none/.test(leer('css/styles.css'))]);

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
  /\.btn-solicitud \{[\s\S]{0,120}rgba\(196, 118, 45, 0\.55\)/.test(leer('css/styles.css')) &&
  /\.btn-solicitud\.enviada[\s\S]{0,120}background: #2f7d32/.test(leer('css/styles.css'))]);

/* ---------- Ficha: volver sticky y siguiente obra ---------- */
ok.push(['el volver es pequeño, gris y queda pegado arriba a la izquierda',
  /class="btn-volver-mini"/.test(leer('html/pintura.html')) &&
  /\.volver-sticky \{[\s\S]{0,160}position: sticky/.test(leer('css/styles.css')) &&
  /\.btn-volver-mini \{[\s\S]{0,260}background: rgba\(128, 128, 128, 0\.5\)/.test(leer('css/styles.css')) &&
  !/btn-go-back/.test(leer('html/pintura.html'))]);
ok.push(['la siguiente obra va a la que sigue de su serie y si es la última pasa a la serie siguiente',
  /function cablearSiguiente/.test(leer('js/pintura.js')) &&
  /Siguiente serie →/.test(leer('js/pintura.js')) &&
  /id="btn-siguiente-obra"/.test(leer('html/pintura.html'))]);

/* ---------- Fotos del proceso y volver ---------- */
ok.push(['el volver queda pegado al borde de la columna central',
  /\.volver-sticky \{[\s\S]{0,260}max-width: 1100px[\s\S]{0,80}margin: 0 auto/.test(leer('css/styles.css'))]);
ok.push(['las miniaturas de detalles y proceso van en una sola fila con flechas a los lados',
  /\.fila-thumbs \.carousel \{[\s\S]{0,200}flex-wrap: nowrap/.test(leer('css/styles.css')) &&
  /\.fila-thumbs \.carousel \{[\s\S]{0,260}overflow-x: auto/.test(leer('css/styles.css')) &&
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
  /\.ficha-value\.disponible-si \{[\s\S]{0,80}color: #7cc98a/.test(leer('css/styles.css')) &&
  /\.ficha-value\.disponible-no \{[\s\S]{0,80}color: #d2544c/.test(leer('css/styles.css')) &&
  /disponible-si/.test(leer('js/pintura.js'))]);
ok.push(['el botón de precio usa el mismo ocre que el de enviar',
  /\.btn-ver-precio \{[\s\S]{0,120}rgba\(196, 118, 45, 0\.55\)/.test(leer('css/styles.css'))]);

ok.push(['el volver es cuadrado, gris al 50 % y sin texto',
  /\.btn-volver-mini \{[\s\S]{0,260}?width: 40px;[\s\S]{0,80}?height: 40px;/.test(leer('css/styles.css')) &&
  /background: rgba\(128, 128, 128, 0\.5\)/.test(leer('css/styles.css')) &&
  /color: #ffffff/.test(leer('css/styles.css')) &&
  !/>\s*← Volver/.test(leer('html/pintura.html'))]);
ok.push(['el volver se alinea con el recuadro de las imágenes',
  /@media \(min-width: 1280px\) \{\s*\.volver-sticky \.btn-volver-mini \{\s*\n\s*transform: translateX\(calc\(-100% - 20px\)\);[^\n]*\n\s*top: 24px;/.test(leer('css/styles.css'))]);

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
  /\.volver-sticky \{[\s\S]{0,400}?height: 0;/.test(leer('css/styles.css'))]);
ok.push(['la franja del título es un tercio más delgada',
  /max-height: 10vh/.test(leer('css/styles.css'))]);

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
  /\.zoom-inline\.acercado \{[\s\S]{0,60}cursor: grab/.test(leer('css/styles.css'))]);
ok.push(['el hero de la ficha se difumina a los lados, 30 % por lado',
  /mask-image: linear-gradient\(to right, rgba\(0, 0, 0, 0\) 0%, #000 30%, #000 70%, rgba\(0, 0, 0, 0\) 100%\)/.test(leer('css/styles.css'))]);

/* ---------- Salida ---------- */
var fallos = 0;
ok.forEach(function (par) {
  console.log((par[1] ? '✅ ' : '❌ ') + par[0]);
  if (!par[1]) fallos++;
});

/* --- Zoom dentro del recuadro y variante de dos laterales --- */
check('el zoom vive dentro del recuadro de la imagen',
  /\.zoom-inline/.test(leer('css/styles.css')) && /zoom-inline/.test(leer('js/zoom-obra.js')) && !/zoom-visor/.test(leer('js/zoom-obra.js')),
  'el visor debe ser un canvas dentro de .detail-image-container');
check('el visor no muestra contador de fotos',
  !/zoom-indice/.test(leer('html/pintura.html')) && !/pintarContador/.test(leer('js/pintura.js')),
  'debe haberse quitado el contador "1 / N"');
check('las flechas de la ficha viven fuera de la imagen',
  /\.foto-flecha-izq \{ left: -3rem/.test(leer('css/styles.css')) && /nav-izq/.test(leer('js/pintura.js')),
  'las flechas deben aparecer al acercarse a los lados');
check('el pellizco de dos dedos cambia de nivel',
  /touches\.length === 2/.test(leer('js/zoom-obra.js')) && /ratio < 0\.77/.test(leer('js/zoom-obra.js')),
  'en movil el zoom debe ser con dos dedos');
check('el inicio de dos laterales es el diseño definitivo',
  !/layout=duo/.test(leer('js/layout-duo.js')) && !/layout=clasico/.test(leer('js/layout-duo.js')) &&
  /\.duo-marco/.test(leer('css/styles.css')) &&
  /min-width: 1400px/.test(leer('js/layout-duo.js')),
  'el inicio debe montarse solo, sin parámetros en la dirección');
check('los laterales se recorren por dentro solo con el cursor encima',
  /\.duo-marco \.obra-lateral-pegajoso:hover \{ overflow-y: auto/.test(leer('css/styles.css')),
  'el scroll interno de los laterales debe requerir el cursor encima');

check('cambiar de foto cierra el zoom',
  /cerrarZoomObra/.test(leer('js/pintura.js')) && /window\.cerrarZoomObra = /.test(leer('js/zoom-obra.js')),
  'al elegir un detalle debe cerrarse el visor');
check('el inicio encaja los laterales con el retrato y deja filtros y series del ancho de la galeria',
  /\.duo-marco > \.duo-centro \{ grid-column: 2; grid-row: 1/.test(leer('css/styles.css')) && /filtros\.nextSibling/.test(leer('js/layout-duo.js')),
  'la variante debe alinear los tres bloques y poner las series debajo de los filtros');

check('el zoom es solo para la imagen principal',
  /actualizarBotonZoom/.test(leer('js/pintura.js')) && /zoomObraDisponible/.test(leer('js/zoom-obra.js')),
  'el boton debe desaparecer en detalles y proceso');
check('el pie de la variante ocupa las tres columnas',
  /\.duo-marco > \.pie-duo \{[^}]*grid-column: 1 \/ -1/.test(leer('css/styles.css')) && /pie-duo/.test(leer('js/layout-duo.js')),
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
  /background: #2b2b2b/.test(leer('css/styles.css')) &&
  /\.lateral-proceso \{[\s\S]{0,120}border-top: none/.test(leer('css/styles.css')) &&
  /padding-top: var\(--filtros-espacio/.test(leer('css/styles.css')));

check('los dos recuadros laterales arrancan a la misma altura que los filtros',
  /\.duo-marco \.obra-lateral-pegajoso \{[\s\S]{0,200}margin-top: var\(--filtros-espacio/.test(leer('css/styles.css')) &&
  /\.obra-lateral-pegajoso > \.lateral-proceso:first-child \{ margin-top: 0/.test(leer('css/styles.css')));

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
  /conVersion\(hero\.imagen, sitio\.version\)/.test(leer('js/sitio.js')) &&
  /editado:/.test(leer('server.js')));

check('hero: a todo el ancho, nombre a la izquierda y statement desde el centro',
  /width: 100vw/.test(leer('css/styles.css')) &&
  /right: calc\(50% \+ 1rem - 20px\)/.test(leer('css/styles.css')) &&
  /margin: 0 0 0 50%;/.test(leer('css/styles.css')) &&
  /width: 17\.857%;/.test(leer('css/styles.css')) &&
  /mask-image: linear-gradient\(to right, rgba\(0, 0, 0, 0\) 0%, #000 35%, #000 65%, rgba\(0, 0, 0, 0\) 100%\)/.test(leer('css/styles.css')) &&
  /object-fit: cover; object-position: 50% 50%/.test(leer('css/styles.css')) &&
  /appendChild\(nombre\)/.test(leer('js/layout-duo.js')));
check('el tamaño del texto del hero se edita en px desde el admin',
  /id="sitio-texto-px"/.test(leer('html/sitio.html')) &&
  /--hero-texto/.test(leer('css/styles.css')) &&
  /setProperty\('--hero-texto'/.test(leer('js/sitio.js')) &&
  /textoPx/.test(leer('server.js')));

check('«Editar site» va en naranja y no se queda pegado en verde',
  /btn-admin btn-ocre/.test(leer('html/admin.html')) &&
  /\.btn-ocre:not\(\.activo\)[\s\S]{0,80}background: #a97a54/.test(leer('css/styles.css')) &&
  /\.btn-ocre\.activo \{ background: #4e5c3a/.test(leer('css/styles.css')) &&
  /\.acciones-fila \.btn-admin'\)\s*;?\s*\n?\s*for/.test(leer('js/admin.js')));

check('la franja de detalles no aparece cuando la obra no tiene fotos de detalle',
  /o\.detalles && o\.detalles\.length\) && sec/.test(leer('js/pintura.js')) &&
  /sec\.hidden = true/.test(leer('js/pintura.js')));

check('«obras en proceso» empieza justo debajo de la obra nueva, sin hueco',
  /\.duo-marco \.obra-lateral-pegajoso > \.obra-lateral-lista \{ flex: 0 0 auto; \}/.test(leer('css/styles.css')));

check('hero: el nombre queda 60 px más a la izquierda y 20 px más arriba',
  /right: calc\(50% \+ 1rem - 20px \+ 60px\)/.test(leer('css/styles.css')) &&
  /top: -20px;/.test(leer('css/styles.css')));
check('hero: 20 % más alto y el bloque de texto 30 px más abajo',
  /min-height: 36vh/.test(leer('css/styles.css')) &&
  /margin: 30px 0 0 50%/.test(leer('css/styles.css')));
check('hero: degradé del 40 % por lado con el 10 % exterior transparente',
  /rgba\(0, 0, 0, 0\) 10%,\s*\n\s*#000 40%/.test(leer('css/styles.css')) &&
  /rgba\(0, 0, 0, 0\) 90%/.test(leer('css/styles.css')));
check('fondo de página: negro en los bordes y gris al centro, 15 % por lado',
  /#000 0%,\s*\n\s*var\(--bg-primary\) 15%/.test(leer('css/styles.css')) &&
  /var\(--bg-primary\) 85%,\s*\n\s*#000 100%/.test(leer('css/styles.css')));
check('hero: sombra del 10 % sólo a la derecha, con el borde izquierdo disuelto',
  /\.duo-marco > \.home-perfil::after/.test(leer('css/styles.css')) &&
  /rgba\(10, 10, 10, \.10\) 62%/.test(leer('css/styles.css')));
check('hero: el título tiene tamaño y tipografía editables',
  /tituloPx/.test(leer('server.js')) && /sitio-titulo-px/.test(leer('html/sitio.html')) &&
  /sitio-titulo-fuente/.test(leer('html/sitio.html')) &&
  /--hero-titulo/.test(leer('js/sitio.js')) && /--hero-fuente/.test(leer('js/sitio.js')));
check('inicio: el diseño nuevo vale desde 1000 px',
  /@media \(min-width: 1000px\)/.test(leer('css/styles.css')) &&
  /CORTE_DUO = 1000/.test(leer('js/layout-duo.js')));
check('inicio: en móvil (menos de 900 px) queda el diseño de siempre',
  /CORTE_COMPACTO = 900/.test(leer('js/layout-duo.js')) &&
  /if \(modo === 'clasico'\) return/.test(leer('js/layout-duo.js')) &&
  /@media \(min-width: 900px\) and \(max-width: 999px\)/.test(leer('css/styles.css')));
check('inicio: por debajo de 1000 px hay una sola columna a la izquierda',
  /body\.layout-duo \.duo-marco > \.duo-unico \{ grid-column: 1; grid-row: 3/.test(leer('css/styles.css')) &&
  /duo-unico/.test(leer('js/layout-duo.js')) &&
  /duo-filtros/.test(leer('js/layout-duo.js')));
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
  /\.campo-fila \.campo-unidad \{ flex: 1 1 100%; max-width: none; \}/.test(leer('css/styles.css')));
check('bocetos: el título es opcional',
  /Título \(opcional\)/.test(leer('js/estudio-form.js')) &&
  !/Poné un título/.test(leer('js/estudio-form.js')));
check('ficha en el teléfono: sin visor de zoom y la obra a pantalla completa',
  /max-width: 899px'\)\.matches/.test(leer('js/zoom-obra.js')) &&
  /ver-completa/.test(leer('css/styles.css')));

console.log('\n' + (ok.length - fallos) + '/' + ok.length + ' comprobaciones OK — ' +
  activas.length + ' obras activas de ' + obras.length + ', ' + detalles.length + ' detalles.');
process.exit(fallos ? 1 : 0);

