/* Deslizar sobre la foto del modal: portada → detalles → vuelta */
function cablearSwipeModal(o) {
  var c = document.getElementById('modal-content');
  if (!c) return;
  var mi = c.querySelector('.modal-imagen');
  if (!mi) return;

  var fotos = [];
  if (o.imagen) fotos.push(o.imagenMedium || o.imagen);
  (o.detalles || []).forEach(function (d) {
    var u = (typeof d === 'string') ? d : (d.medium || d.view || d.thumb || d.imagen || '');
    if (u) fotos.push(u);
  });
  if (fotos.length < 2) return;

  var cont = mi.parentNode;
  if (cont && getComputedStyle(cont).position === 'static') cont.style.position = 'relative';

  var ind = document.createElement('span');
  ind.className = 'modal-foto-indice foto-indice';
  ind.textContent = '1 / ' + fotos.length;
  if (cont) cont.appendChild(ind);

  var i = 0;
  function ir(n) {
    i = (n + fotos.length) % fotos.length;
    mi.src = fotos[i];
    ind.textContent = (i + 1) + ' / ' + fotos.length;
  }

  var x0 = 0, y0 = 0, activo = false;
  mi.addEventListener('touchstart', function (e) {
    if (!e.touches || !e.touches.length) return;
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; activo = true;
  }, { passive: true });

  mi.addEventListener('touchend', function (e) {
    if (!activo || !e.changedTouches || !e.changedTouches.length) return;
    activo = false;
    var dx = e.changedTouches[0].clientX - x0;
    var dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) < 40 || Math.abs(dy) > Math.abs(dx)) return;
    ir(dx < 0 ? i + 1 : i - 1);
  }, { passive: true });
}

var filtros={busqueda:''};
var filtrosMulti={serie:[],ano:[],disponible:[],tamano:[]};
function tamanoObra(o){ return Util.tamanoObra(o); }
async function cargarObrasActuales(){var c=document.getElementById('obras-actual-container');if(!c)return;var o=await obtenerObras();var a=añoActual();var filtradas=o.filter(function(x){return x.anio===a;});filtradas.sort(function(x,y){return y.fechaRegistro.localeCompare(x.fechaRegistro);});if(filtradas.length===0){c.innerHTML='<p class="mensaje-vacio">'+t('sinObrasAño')+'</p>';return;}c.innerHTML='';filtradas.forEach(function(o){c.appendChild(crearTarjetaObra(o));});}
async function renderizarGaleria(){var c=document.getElementById('galeria-container');if(!c)return;await obtenerSeries();var o=await obtenerObras();var f=aplicarFiltrosObras(o,filtrosMulti).filter(function(x){if(filtros.busqueda&&!x.titulo.toLowerCase().includes(filtros.busqueda.toLowerCase()))return false;return true;});f.sort(function(x,y){return y.fechaRegistro.localeCompare(x.fechaRegistro);});if(f.length===0){c.innerHTML='<p class="mensaje-vacio">'+(o.length===0?t('sinObras'):t('sinResultadosFiltro'))+'</p>';c.classList.add('vacia');return;}{c.classList.remove('vacia');c.innerHTML='';f.forEach(function(o){c.appendChild(crearTarjetaObra(o));});}}
function crearTarjetaObra(o){var d=document.createElement('div');d.className='tarjeta-obra';d.setAttribute('data-id',o.id);var s=buscarSerie(o.serieId);var ns=s?t('prefijoSerie')+capitalizar(s.tema):t('sinSerie');
    // Indicador solo cuando NO disponible (disponible: false)
    var selloActualizado = '';   // sin marca de «actualizado» en la tarjeta
    var disponibleIndicator = o.disponible ? '' : '<span class="disponibilidad-indicator Rojo"></span>';
    var imgHtml;if(imagenTarjeta(o)){imgHtml='<img src="'+escaparHTML(imagenTarjeta(o))+'" alt="'+escaparHTML(o.titulo)+'" class="tarjeta-imagen">';}else{imgHtml='<div class="tarjeta-imagen sin-imagen">'+t('sinImagen')+'</div>';}
    d.innerHTML=imgHtml+'<div class="tarjeta-info"><h3>'+escaparHTML(o.titulo)+'</h3><div class="tarjeta-meta"><span class="serie-nombre">'+escaparHTML(ns)+'</span></div></div>' + selloActualizado + disponibleIndicator;d.addEventListener('click',function(){mostrarModalObra(o);});return d;}
function mostrarModalObra(o){var ov=document.getElementById('modal-overlay');var c=document.getElementById('modal-content');if(!ov||!c)return;var s=buscarSerie(o.serieId);var ns=s?s.tema:t('sinSerie');var dt=o.disponible?t('disponible'):t('noDisponible');var dc=o.disponible?'sí':'no';var imgHtml;if(o.imagen){var srcModal=(typeof imagenParaVista==='function')?imagenParaVista(o):(o.imagenMedium||o.imagen);imgHtml='<img src="'+srcModal+'" alt="'+escaparHTML(o.titulo)+'" class="modal-imagen modal-imagen-click" title="'+t('verDetalles')+'">';}else{imgHtml='<div class="modal-imagen placeholder-img">'+t('sinImagen')+'</div>';}var sz=o.ancho+' × '+o.alto+' cm';var ph='<div class="modal-precio"><button type="button" class="btn btn-precio" id="btn-consultar-precio">'+t('consultarPrecio')+'</button></div>';var bh='';if(MODO==='admin'){bh='<div class="modal-botones"><button type="button" class="btn btn-editar" id="btn-editar-obra">'+t('editar')+'</button><button type="button" class="btn btn-archivar" id="btn-archivar-obra">'+t('archivar')+'</button></div>';}var self=o;var esEstudio=(o.tipo==='estudio'||o.tipo==='boceto');
    var lblFicha=(typeof t==='function'?t('verFichaCompleta'):'');
    if(!lblFicha||lblFicha==='verFichaCompleta')lblFicha='Ver ficha completa';
    var hrefFicha=esEstudio?'estudios.html':'pintura.html?id='+encodeURIComponent(o.id);
    var fichaHtml='<a class="btn btn-ficha modal-ver-ficha" href="'+hrefFicha+'">'+escaparHTML(lblFicha)+'</a>';var filas='';filas+='<dt>'+t('tituloObra')+'</dt><dd>'+escaparHTML(o.titulo)+'</dd>';if(o.anio)filas+='<dt>'+t('anio')+'</dt><dd>'+o.anio+'</dd>';if(o.ancho&&o.alto)filas+='<dt>'+t('tamaño')+'</dt><dd>'+o.ancho+' × '+o.alto+' cm</dd>';var matModal=(typeof materialesDeObra==='function'?materialesDeObra(o):'')||o.tecnica||'';if(matModal)filas+='<dt>'+t('materialesTecnica')+'</dt><dd>'+escaparHTML(matModal)+'</dd>';if(!esEstudio)filas+='<dt>'+t('disponibilidad')+'</dt><dd><span class="badge-disponible '+dc+'">'+dt+'</span></dd>';c.innerHTML=imgHtml+'<dl class="modal-info-grid">'+filas+'</dl>'+fichaHtml+(esEstudio?'':ph)+bh;history.pushState({modal:true,id:o.id}, '', '#obra-'+o.id);ov.classList.add('activo');document.body.style.overflow='hidden';cablearSwipeModal(o);setTimeout(function(){var b=c.querySelector('#btn-consultar-precio');if(b){b.addEventListener('click',function(){cerrarModal();abrirModalPrecio(self);});}var eb=c.querySelector('#btn-editar-obra');if(eb){eb.addEventListener('click',function(){cerrarModal();if(typeof cargarEditarObra==='function')cargarEditarObra(self);});}var ab=c.querySelector('#btn-archivar-obra');if(ab){ab.addEventListener('click',function(){archivarObraActual(self);});}var mi=c.querySelector('.modal-imagen-click');if(mi){mi.addEventListener('click',function(){window.location.href='pintura.html?id='+encodeURIComponent(self.id);});}},0);}
function abrirModalPrecio(obra){var ov=document.getElementById('precio-modal-overlay');var c=document.getElementById('precio-modal-content');if(!ov||!c)return;var s=buscarSerie(obra.serieId);var ns=s?s.tema:t('sinSerie');var mismoSerie=cacheObras.filter(function(x){return x.serieId===obra.serieId;});var html='<div class="precio-consulta-header"><h3>'+t('precioConsulta')+'</h3><span class="serie-nombre">'+escaparHTML(ns)+'</span></div><div class="precio-obra-selector">';mismoSerie.forEach(function(x){html+='<label class="precio-obra-item"><input type="checkbox" class="chk-obra" value="'+x.id+'" '+(x.id===obra.id?'checked':'')+'>'+'<span>'+escaparHTML(x.titulo)+' ('+x.ancho+' × '+x.alto+' cm)</span></label>';});html+='</div><button type="button" class="btn btn-primario" id="btn-enviar-consulta">'+t('enviarConsulta')+'</button>';c.innerHTML=html;ov.classList.add('activo');document.body.style.overflow='hidden';var btn=document.getElementById('btn-enviar-consulta');if(btn){btn.onclick=enviarConsultaPrecio;}}
function enviarConsultaPrecio(){var checks=document.querySelectorAll('.chk-obra:checked');if(checks.length===0){alert(t('seleccioneAlMenosUna'));return;}var ids=[];for(var i=0;i<checks.length;i++){ids.push(checks[i].value);}var obras=cacheObras.filter(function(x){return ids.indexOf(x.id)!==-1;});var lines=[];lines.push(t('obrasSeleccionadas')+':');lines.push('');obras.forEach(function(o){lines.push('- '+o.titulo+' ('+o.ancho+' × '+o.alto+' cm): '+formatoMoneda(o.precio));});if(obras.length>1){var total=0;for(var j=0;j<obras.length;j++){total+=obras[j].precio;}lines.push('');lines.push(t('totalConsulta')+': '+formatoMoneda(total));}lines.push('');lines.push('Saludos,');var subj=encodeURIComponent(t('precioConsulta'));var body=encodeURIComponent(lines.join('\n'));window.location.href='mailto:?subject='+subj+'&body='+body;cerrarModalPrecio();}
function cerrarModalPrecio(){var ov=document.getElementById('precio-modal-overlay');if(ov)ov.classList.remove('activo');document.body.style.overflow='';}
async function archivarObraActual(o){await archivarObraAPI(o.id);invalidarCache();cerrarModal();await renderizarGaleria();if(typeof cargarObrasActuales==='function'){await cargarObrasActuales();}alert(t('alertObraArchivada'));}
function cerrarModal(){var ov=document.getElementById('modal-overlay');if(ov)ov.classList.remove('activo');document.body.style.overflow='';try{history.replaceState({modal:false}, '', location.pathname+location.search);}catch(e){}}
function inicializarModal(){var ov=document.getElementById('modal-overlay');if(!ov)return;ov.addEventListener('click',function(e){if(e.target===ov)cerrarModal();});var mc=document.getElementById('modal-content');if(mc){mc.addEventListener('click',function(e){if(e.target.closest('.modal-imagen'))return;if(e.target.closest('button'))return;cerrarModal();});}window.addEventListener('popstate',function(e){if(ov&&ov.classList.contains('activo'))cerrarModal();});}
function inicializarFiltros(){
  var caja=document.getElementById('filtros-galeria');
  if(!caja||typeof crearBarraFiltros!=='function')return;
  obtenerObras().then(function(obras){
    return obtenerSeries().then(function(){ return obras; });
  }).then(function(obras){
    crearBarraFiltros(caja,{
      obras:obras,
      series:cacheSeries,
      alCambiar:function(v){ filtrosMulti=v; renderizarGaleria(); }
    });
  }).catch(function(){});
}

function poblarSelectTamano(s){if(!s)return;s.innerHTML='<option value="">'+t('todosTamano')+'</option><option value="pequeño">'+t('tamanoPequeno')+'</option><option value="mediano">'+t('tamanoMediano')+'</option><option value="grande">'+t('tamanoGrande')+'</option>';}
async function actualizarFiltrosSerie(){var s=document.getElementById('filtro-serie');if(!s)return;await obtenerSeries();var series=cacheSeries;if(series.length===0){s.innerHTML='<option value="">'+t('todasSeries')+'</option>';return;}var html='<option value="">'+t('todasSeries')+'</option>';series.forEach(function(x){html+='<option value="'+x.id+'">'+escaparHTML(x.tema)+'</option>';});s.innerHTML=html;}
async function actualizarFiltroAno(){var s=document.getElementById('filtro-ano');if(!s)return;var o=await obtenerObras();var años=[];var vistos={};o.forEach(function(x){var a=parseInt(x.anio,10);if(!isNaN(a)&&a>0&&!vistos[a]){vistos[a]=true;años.push(a);}});años.sort(function(a,b){return b-a;});var h='<option value="">'+t('todosAños')+'</option>';años.forEach(function(a){h+='<option value="'+a+'">'+a+'</option>';});s.innerHTML=h;}
function escaparHTML(texto){ return Util.escaparHTML(texto); }
