/* tests/10-datos.js — Datos: obras, series, medidas y archivos. */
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
