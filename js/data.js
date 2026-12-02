/* data.js — API REST + i18n + utilidades (async) */
var API_URL='/api';
var MODO='publico';
var IDIOMA='es';
var cacheObras=[];
var cacheSeries=[];var MOSTRAR_ARCHIVADAS=false;
function t(k){var tx=TEXTOS[IDIOMA];return tx?tx[k]||k:k;}
/* Siempre se entra en español: el inglés es opcional y solo dura la pestaña */
async function cargarIdioma(){try{var g=sessionStorage.getItem('idiomaSitio');IDIOMA=(g==='en')?'en':'es';}catch(e){IDIOMA='es';}}
async function guardarIdiomaAPI(i){try{sessionStorage.setItem('idiomaSitio', i==='en'?'en':'es');}catch(e){}}
function invalidarCache(){cacheObras=[];cacheSeries=[];}function setMostrarArchivadas(v){MOSTRAR_ARCHIVADAS=v;}
async function obtenerObras(f){if(cacheObras.length&&!f)return cacheObras;try{var u=API_URL+'/obras';if(MOSTRAR_ARCHIVADAS)u+='?archivadas=true';var r=await fetch(u);if(!r.ok)throw new Error('HTTP '+r.status);cacheObras=await r.json();return cacheObras;}catch(e){console.warn('API obras:',e.message);return cacheObras;}}
async function obtenerObra(id){try{var r=await fetch(API_URL+'/obras/'+id);if(!r.ok)throw new Error('HTTP '+r.status);return await r.json();}catch(e){console.warn('API obra:',e.message);return null;}}
async function guardarObraAPI(o){try{var r=await fetch(API_URL+'/obras',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(o)});if(r.status===401){alert('Sesión expirada: volvé a entrar al admin.');return false;}if(!r.ok){alert('No se pudo guardar (HTTP '+r.status+').');return false;}}catch(e){console.error(e.message);alert('No se pudo guardar. ¿Servidor activo?');return false;}return true;}
async function actualizarObraAPI(o){try{var r=await fetch(API_URL+'/obras/'+o.id,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(o)});if(r.status===401){alert('Sesión expirada: volvé a entrar al admin.');return false;}if(!r.ok){alert('No se pudo actualizar (HTTP '+r.status+').');return false;}}catch(e){console.error(e.message);alert('No se pudo actualizar.');return false;}return true;}
async function archivarObraAPI(id){try{var r=await fetch(API_URL+'/obras/'+id,{method:'DELETE'});if(!r.ok){alert('No se pudo archivar (HTTP '+r.status+').');return false;}}catch(e){console.error(e.message);alert('No se pudo archivar.');return false;}return true;}

/* Quita el archivo y publica de nuevo la obra en su serie */
async function desarchivarObraAPI(id){
  try {
    var r = await fetch(API_URL + '/obras/' + id, {
      method: 'PUT',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ archivado: false })
    });
    return r.ok;
  } catch(e){ console.error('desarchivarObraAPI', e.message); return false; }
}

/* ---- Sesión de admin ---- */
async function loginAPI(pass){try{var r=await fetch(API_URL+'/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:pass})});var d=await r.json().catch(function(){return{};});if(r.ok)return {ok:true};return {ok:false,error:d.error||'Contraseña incorrecta.',status:r.status};}catch(e){return {ok:false,error:'Sin conexión con el servidor.'};}}
async function logoutAPI(){try{await fetch(API_URL+'/logout',{method:'POST'});}catch(e){}}
async function sesionAPI(){try{var r=await fetch(API_URL+'/sesion');if(!r.ok)return false;var d=await r.json();return !!d.ok;}catch(e){return false;}}

/* ---- Subida de una foto en sus 3 tamaños ---- */
async function subirFotoAPI(base,variante,urls){try{var r=await fetch(API_URL+'/imagenes',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({base:base,variante:variante,urls:urls})});var d=await r.json().catch(function(){return{};});if(!r.ok)return {error:d.error||('HTTP '+r.status)};return d;}catch(e){return {error:e.message};}}
async function obtenerSeries(f){if(cacheSeries.length&&!f)return cacheSeries;try{var r=await fetch(API_URL+'/series');if(!r.ok)throw new Error('HTTP '+r.status);cacheSeries=await r.json();return cacheSeries;}catch(e){console.warn('API series:',e.message);return cacheSeries;}}
async function guardarSerieAPI(s){try{await fetch(API_URL+'/series',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(s)});}catch(e){console.error(e.message);alert('No se pudo guardar.');return false;}return true;}
async function archivarSerieAPI(id){try{await fetch(API_URL+'/series/'+id,{method:'DELETE'});}catch(e){console.error(e.message);return false;}return true;}
function buscarSerie(id){return cacheSeries.find(function(s){return s.id===id;});}
function calcularPrecio(a,b,f){return (a+b)*f;}
/* En pantallas chicas se sirve la miniatura para que cargue rápido */
function esPantallaMovil() {
  return typeof window !== 'undefined' && window.matchMedia('(max-width: 899px)').matches;
}

/* Foto de la TARJETA: la que se eligió como thumbnail o, si no hay, la principal.
   No confundir con la imagen principal de la obra (ficha, detalle y PDF). */
function thumbDeObra(obra) {
  if (!obra) return '';
  return obra.thumbTarjeta || obra.imagen || '';
}

/* Foto para las tarjetas de la galería: la elegida como thumbnail, si no el
   medium de la principal y, en último caso, la miniatura. */
function imagenTarjeta(obra) {
  if (!obra) return '';
  return obra.thumbTarjeta || obra.imagenMedium || obra.imagen || '';
}

function imagenParaVista(obra) {
  if (!obra) return '';
  if (esPantallaMovil()) return obra.imagen || obra.imagenMedium || '';
  return obra.imagenMedium || obra.imagen || '';
}

function formatoMoneda(c){return '$'+c.toString().replace(/\B(?=(\d{3})+(?!\d))/g,',');}
function generarId(){return 'obra_'+(Date.now().toString(36))+'_'+Math.random().toString(36).substr(2,5);}
/* Marca de obra actualizada: se editó en los últimos 30 días */
function esObraActualizada(obra, dias) {
  if (!obra || !obra.fechaModificacion) return false;
  var t = Date.parse(obra.fechaModificacion);
  if (isNaN(t)) return false;
  return t >= Date.now() - (dias || 30) * 24 * 60 * 60 * 1000;
}
function generarIdSerie(){return 'serie_'+(Date.now().toString(36))+'_'+Math.random().toString(36).substr(2,4);}
function añoActual(){var d=new Date();return d.getFullYear();}
function fechaHoyStr(){var d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function formatearFecha(f){var p=f.split('-');return p[2]+'/'+p[1]+'/'+p[0];}
function escaparHTML(t){return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');}
var TEXTOS={es:{titulo:'Andrés Ramírez Ortíz',sinSerie:'Sin serie',tituloAdmin:'Admin — Andrés Ramírez Ortíz',adminObras:'Administrar obras',volverGaleria:'← Volver a la galería',obraNueva:'Obra nueva',obrasAñoActual:'Obras del año actual',galeriaCompleta:'Galería completa',filtrar:'Filtrar',buscar:'Buscar por título...',todasSeries:'Todas las series',todosAños:'Todos los años',todos:'Todos',obraReciente:'Obra más reciente',nuevasObras:'Nuevas obras',todasObras:'Todas las obras',limpiarFiltros:'Limpiar filtros',disponible:'Disponible',disponibilidad:'Disponibilidad',tamano:'Tamaño',tamanoPequeno:'Pequeño',tamanoMediano:'Mediano',tamanoGrande:'Grande',todosTamano:'Todos los tamaños',noDisponible:'No disponible',vendido:'Vendido',ambos:'Ambos',detalles:'Detalles',verDetalles:'Ver detalles',tituloObra:'Título',anio:'Año de realización',tamaño:'Tamaño',ancho:'Ancho (cm)',alto:'Alto (cm)',materialesTecnica:'Materiales y técnica',serie:'Serie',prefijoSerie:'Serie: ',factorPrecio:'Factor de precio',ayudaFactor:'Se usa para calcular: (ancho + alto) × factor',disponibleCheck:'Disponible',imagen:'Imagen',guardarObra:'Guardar obra',guardarSerie:'Guardar serie',tabObra:'Obra',tabSerie:'Serie',crearSerieLink:'¿No tienes la serie? Créala aquí',selectorCrearSerie:'Selecciona una serie',consultarPrecio:'Consultar precio',precio:'Precio',sinImagen:'Sin imagen',sinObras:'Aún no hay obras registradas.',sinResultadosFiltro:'No se encontraron obras con los filtros aplicados.',sinObrasAño:'No hay obras del año actual.',alertTitulo:'Ingresa el título.',alertAncho:'Ingresa un ancho válido.',alertAlto:'Ingresa un alto válido.',alertMateriales:'Ingresa materiales y técnica.',alertAño:'Ingresa un año válido.',alertSerie:'Selecciona o crea una serie.',alertTema:'Ingresa el tema.',alertProceso:'Ingresa el proceso.',alertReflecciones:'Ingresa reflecciones.',alertFactor:'Ingresa un factor de precio válido.',alertObraGuardada:'Obra registrada con éxito.',alertObraArchivada:'Obra archivada.',alertSerieGuardada:'Serie registrada con éxito.',alertImagenInvalida:'Solo se permiten imágenes.',precioConsulta:'Consulta de precios',obrasSeleccionadas:'Obras seleccionadas',seleccionarTodas:'Seleccionar todas',enviarConsulta:'Enviar consulta por email',seleccioneAlMenosUna:'Selecciona al menos una obra.',archivar:'Archivar',editar:'Editar',confirmarArchivar:'¿Estás seguro? La obra se archivará.',obraEditada:'Obra actualizada con éxito.',totalConsulta:'Total',verArchivo:'Ver archivadas',editarObra:'Editar obra',cancelarEdicion:'Cancelar'},en:{titulo:'Andrés Ramírez Ortíz',sinSerie:'No series',tituloAdmin:'Admin — Andrés Ramírez Ortíz',adminObras:'Manage artworks',volverGaleria:'← Back to gallery',obraNueva:'New artwork',obrasAñoActual:'Current year artworks',galeriaCompleta:'Full gallery',filtrar:'Filter',buscar:'Search by title...',todasSeries:'All series',todosAños:'All years',todos:'All',obraReciente:'Most recent work',nuevasObras:'New works',todasObras:'All works',limpiarFiltros:'Clear filters',disponible:'Available',disponibilidad:'Availability',tamano:'Size',tamanoPequeno:'Small',tamanoMediano:'Medium',tamanoGrande:'Large',todosTamano:'All sizes',noDisponible:'Not available',vendido:'Sold',ambos:'Both',detalles:'Details',verDetalles:'View details',tituloObra:'Title',anio:'Year',tamaño:'Size',ancho:'Width (cm)',alto:'Height (cm)',materialesTecnica:'Materials & technique',serie:'Series',prefijoSerie:'Serie: ',factorPrecio:'Price factor',ayudaFactor:'Used to calculate: (width + height) × factor',disponibleCheck:'Available',imagen:'Image',guardarObra:'Save artwork',guardarSerie:'Save series',tabObra:'Artwork',tabSerie:'Series',crearSerieLink:'Don\'t have the series? Create it here',selectorCrearSerie:'Select a series',consultarPrecio:'Price inquiry',precio:'Price',sinImagen:'No image',sinObras:'No artworks registered yet.',sinResultadosFiltro:'No artworks match your filters.',sinObrasAño:'No artworks for current year.',alertTitulo:'Enter the title.',alertAncho:'Enter a valid width.',alertAlto:'Enter a valid height.',alertMateriales:'Enter materials and technique.',alertAño:'Enter a valid year.',alertSerie:'Select or create a series.',alertTema:'Enter the theme.',alertProceso:'Enter the process.',alertReflecciones:'Enter reflections.',alertFactor:'Enter a valid price factor.',alertObraGuardada:'Artwork saved successfully.',alertObraArchivada:'Artwork archived.',alertSerieGuardada:'Series saved successfully.',alertImagenInvalida:'Only images are allowed.',precioConsulta:'Price inquiry',obrasSeleccionadas:'Selected artworks',seleccionarTodas:'Select all',enviarConsulta:'Send inquiry by email',seleccioneAlMenosUna:'Select at least one artwork.',archivar:'Archive',editar:'Edit',confirmarArchivar:'Are you sure? The artwork will be archived.',obraEditada:'Artwork updated successfully.',totalConsulta:'Total',verArchivo:'View archived',editarObra:'Edit artwork',cancelarEdicion:'Cancel',seleccionaObraEditar:'Select an artwork to edit.'}};
async function aplicarIdioma(){
  await cargarIdioma();
  var nodes = document.querySelectorAll('[data-i18n]');
  nodes.forEach(function(el){
    var key = el.getAttribute('data-i18n');
    if(key && t(key) !== key){el.textContent = t(key);}
  });
  var ph = document.querySelectorAll('[data-i18n-placeholder]');
  ph.forEach(function(el){var key = el.getAttribute('data-i18n-placeholder');if(key && t(key) !== key){el.placeholder = t(key);}});
  if(typeof actualizarFiltrosSerie === 'function'){await actualizarFiltrosSerie();}
  if(typeof actualizarFiltroAno === 'function'){await actualizarFiltroAno();}
  if(typeof renderizarGaleria === 'function'){await renderizarGaleria();}
  if(typeof actualizarDropdownSeries === 'function'){await actualizarDropdownSeries();}
}
async function cambiarIdioma(){IDIOMA = IDIOMA === 'es' ? 'en' : 'es';await guardarIdiomaAPI(IDIOMA);await aplicarIdioma();}
/* Orden de series en todo el sitio: Nubes siempre primero, después por cantidad
   de obras (de más a menos) y, si empatan, por nombre. */
function esSerieNubes(s){return /nubes/i.test(String(s&&s.tema||''))||s&&s.id==='serie_nubes';}
function seriesOrdenadas(series,obras){
  var cuenta={};
  (obras||[]).forEach(function(o){cuenta[o.serieId]=(cuenta[o.serieId]||0)+1;});
  return (series||[]).slice().sort(function(a,b){
    var na=esSerieNubes(a)?1:0,nb=esSerieNubes(b)?1:0;
    if(na!==nb)return nb-na;
    var ca=cuenta[a.id]||0,cb=cuenta[b.id]||0;
    if(ca!==cb)return cb-ca;
    return String(a.tema).localeCompare(String(b.tema));
  });
}

/* Materiales solo se muestran cuando dicen algo distinto de la técnica:
   si son el mismo dato repetido, se omite. */
function materialesDeObra(o) {
  function normalizar(v) {
    return String(v || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }
  var mat = String(o.materiales || '').trim();
  var tec = String(o.tecnica || '').trim();
  if (!mat) return '';
  if (!tec) return mat;
  return normalizar(mat) === normalizar(tec) ? '' : mat;
}

/* Una obra en proceso no se muestra en las series ni en la portada:
   solo en la sección Proceso y en el bloque del sidebar. */
function esObraEnProceso(o) {
  return !!o && o.estado === 'proceso';
}

/* Los estudios y bocetos no son obras de serie: viven en su propia sección. */
function esEstudioOBoceto(o) {
  return !!o && (o.tipo === 'estudio' || o.tipo === 'boceto');
}

/* Lo que va a las series, a la portada y al PDF */
function esObraDeGaleria(o) {
  return !!o && !esEstudioOBoceto(o) && !esObraEnProceso(o);
}
