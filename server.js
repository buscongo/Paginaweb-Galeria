/* ========================================
   server.js — Backend API + servidor estático
   Express + archivo JSON (db.json) como DB
   ======================================== */

var express = require('express');
var fs = require('fs');
var path = require('path');
var crypto = require('crypto');
var app = express();
var PORT = process.env.PORT || 3000;

/* ---- Sesión de administración (cookie) ---- */
var ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'andres2026';
var SESIONES = new Map();                       // token -> última actividad (ms)
var SESION_TTL = (Number(process.env.SESION_TTL_MIN) || 60) * 60 * 1000;   // una hora sin actividad

/* Límite de intentos de contraseña: 8 fallos por IP cada 15 minutos */
var INTENTOS = new Map();                       // ip -> { fallos, hasta }
var MAX_INTENTOS = 8;
var VENTANA_INTENTOS = 15 * 60 * 1000;

function leerCookies(req) {
  var out = {};
  String(req.headers.cookie || '').split(';').forEach(function (p) {
    var i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}

function autenticado(req) {
  var c = leerCookies(req);
  var token = c.admin;
  if (!token || !SESIONES.has(token)) return false;
  if (Date.now() - SESIONES.get(token) > SESION_TTL) {
    SESIONES.delete(token);
    return false;
  }
  SESIONES.set(token, Date.now());   // cada petición renueva la hora
  return true;
}

function requiereAdmin(req, res, next) {
  if (autenticado(req)) return next();
  res.status(401).json({ error: 'No autorizado' });
}

/* ---- Base de datos: archivo JSON ----
   DATA_DIR permite guardar fuera del código desplegado (en Render el sistema de
   archivos se reinicia en cada deploy). Por defecto sigue en la carpeta del proyecto. */
var DATA_DIR = process.env.DATA_DIR || __dirname;
var IMG_DIR = path.join(DATA_DIR, 'img');
var DB_PATH = path.join(DATA_DIR, 'db.json');

/* Primer arranque con DATA_DIR: copia la base y las imágenes que vienen en el repo */
function sembrarDatos() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(IMG_DIR)) fs.mkdirSync(IMG_DIR, { recursive: true });

    if (!fs.existsSync(DB_PATH)) {
      var origen = path.join(__dirname, 'db.json');
      if (fs.existsSync(origen)) {
        fs.copyFileSync(origen, DB_PATH);
        console.log('db.json copiada a ' + DB_PATH);
      } else {
        guardarDB({ series: [], obras: [], config: {} });
      }
    }

    var origenImg = path.join(__dirname, 'img');
    if (DATA_DIR !== __dirname && fs.existsSync(origenImg)) {
      var copiadas = 0;
      fs.readdirSync(origenImg).forEach(function (f) {
        var destino = path.join(IMG_DIR, f);
        if (!fs.existsSync(destino)) {
          fs.copyFileSync(path.join(origenImg, f), destino);
          copiadas++;
        }
      });
      if (copiadas) console.log('Imágenes copiadas a DATA_DIR: ' + copiadas);
    }
  } catch (e) {
    console.error('No se pudo preparar DATA_DIR:', e.message);
  }
}

/* Corrección de erratas ya guardadas (nombre del artista y materiales).
   Se aplica al leer la base: es idempotente y deja rastro en el log. */
var ERRATAS = { 'Ortíz': 'Ortiz', 'Tínta': 'Tinta', 'Lapiz': 'Lápiz' };

function corregirErratas(texto) {
  var salida = String(texto);
  Object.keys(ERRATAS).forEach(function (mal) {
    if (salida.indexOf(mal) >= 0) salida = salida.split(mal).join(ERRATAS[mal]);
  });
  return salida;
}

function limpiarErratas(db) {
  var cambios = 0;
  function arreglar(obj, campos) {
    campos.forEach(function (c) {
      if (typeof obj[c] === 'string') {
        var nuevo = corregirErratas(obj[c]);
        if (nuevo !== obj[c]) { obj[c] = nuevo; cambios++; }
      }
    });
  }
  (db.obras || []).forEach(function (o) {
    arreglar(o, ['titulo', 'materiales', 'tecnica', 'descripcion', 'areaEstudio']);
  });
  /* el contenido del sitio vive en db.config.sitio (y antes en db.sitio) */
  [db.sitio, db.config && db.config.sitio].forEach(function (sitio) {
    if (!sitio) return;
    arreglar(sitio.hero || {}, ['nombre', 'titular']);
    if (Array.isArray((sitio.hero || {}).parrafos)) {
      var antes = sitio.hero.parrafos.join('|');
      sitio.hero.parrafos = sitio.hero.parrafos.map(corregirErratas);
      if (sitio.hero.parrafos.join('|') !== antes) cambios++;
    }
    arreglar(sitio.trayectoria || {}, ['texto', 'titulo']);
    arreglar(sitio.contacto || {}, ['texto', 'titulo']);
  });
  if (db.series) db.series.forEach(function (s) { arreglar(s, ['nombre', 'tema', 'proceso', 'reflexiones']); });
  if (cambios) console.log('Erratas corregidas en ' + cambios + ' campos.');
  return cambios;
}

function cargarDB() {
  if (!fs.existsSync(DB_PATH)) {
    return { series: [], obras: [], config: {} };
  }
  try {
    var db = JSON.parse(fs.readFileSync(DB_PATH, 'utf8'));
    if (limpiarErratas(db)) {
      try {
        var carpeta = path.join(DATA_DIR, 'backups');
        if (!fs.existsSync(carpeta)) fs.mkdirSync(carpeta, { recursive: true });
        fs.copyFileSync(DB_PATH, path.join(carpeta, 'db-antes-de-erratas.json'));
      } catch (e) { /* si no se puede respaldar, se guarda igual */ }
      fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2));
    }
    return db;
  } catch (e) {
    console.error('Error leyendo db.json:', e.message);
    return { series: [], obras: [], config: {} };
  }
}

/* Copia de seguridad de la base antes de cada cambio (se guardan las 20 últimas) */
var BACKUP_DIR = path.join(DATA_DIR, 'backups');

function respaldarDB() {
  try {
    if (!fs.existsSync(DB_PATH)) return;
    if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
    var sello = new Date().toISOString().replace(/[:.]/g, '-');
    fs.copyFileSync(DB_PATH, path.join(BACKUP_DIR, 'db-' + sello + '.json'));
    var archivos = fs.readdirSync(BACKUP_DIR).filter(function (f) {
      return f.indexOf('db-') === 0;
    }).sort();
    while (archivos.length > 20) fs.unlinkSync(path.join(BACKUP_DIR, archivos.shift()));
  } catch (e) {
    console.error('No se pudo respaldar la base:', e.message);
  }
}

function guardarDB(db) {
  respaldarDB();
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

/* Una imagen puede estar en DATA_DIR (subida desde el admin) o en el repo */
function existeImagen(rel) {
  return fs.existsSync(path.join(DATA_DIR, rel)) || fs.existsSync(path.join(__dirname, rel));
}


/* ---- Variantes de imagen de una obra ----
   Algunas obras viejas quedaron guardadas solo con la miniatura (o con la
   miniatura de un detalle) y sin los campos de medium/HD, aunque los archivos
   sí están en el disco. Aquí se completan mirando lo que realmente existe. */
/* Todas las raíces de nombre posibles de una obra: los tres campos guardados
   y la variante sin el número final (hay miniaturas tipo «bk_2_thumb»). */
function raicesPosibles(o) {
  var campos = [o.imagenHD, o.imagenMedium, o.imagen].filter(Boolean);
  var raices = [];
  campos.forEach(function (src) {
    var m = String(src).match(/^(.*?)(?:_hd|_medium|_thumb)?(\.(?:jpe?g|png|webp))$/i);
    if (!m) return;
    [m[1], m[1].replace(/_\d+$/, '')].forEach(function (raiz) {
      if (raiz && raices.indexOf(raiz + m[2]) === -1) raices.push(raiz + m[2]);
    });
  });
  return raices;
}

function variantesObra(o) {
  var raices = raicesPosibles(o);
  if (!raices.length) return null;
  var salida = { thumb: '', medium: '', hd: '' };
  raices.forEach(function (nombre) {
    var ext = (nombre.match(/\.(jpe?g|png|webp)$/i) || [''])[0];
    var raiz = nombre.slice(0, nombre.length - ext.length);
    ['thumb', 'medium', 'hd'].forEach(function (clave) {
      if (salida[clave]) return;
      var f = raiz + '_' + clave + ext;
      if (existeImagen(f)) salida[clave] = f;
    });
  });
  if (!salida.thumb) salida.thumb = o.imagen || '';
  return salida;
}

/* Algunas obras quedaron con una foto de detalle como imagen principal: pasó
   cuando elegir el thumbnail reordenaba las fotos. Aquí se devuelve a su lugar
   la que era la principal (la que no lleva «_detN_»), sin borrar nada. */
function repararPortadasDetalle(db) {
  var arregladas = [];
  (db.obras || []).forEach(function (o) {
    var det = Array.isArray(o.detalles) ? o.detalles : [];
    if (!/_det\d+_/i.test(o.imagen || '')) return;
    var idx = -1;
    for (var i = 0; i < det.length; i++) {
      if (det[i] && det[i].thumb && !/_det\d+_/i.test(det[i].thumb)) { idx = i; break; }
    }
    if (idx < 0) return;
    var eraPrincipal = variantesObra({ imagen: det[idx].thumb, imagenMedium: det[idx].medium, imagenHD: det[idx].hd });
    var eraDetalle = { thumb: o.imagen || '', medium: o.imagenMedium || '', hd: o.imagenHD || '' };
    o.imagen = (eraPrincipal && eraPrincipal.thumb) || det[idx].thumb;
    o.imagenMedium = (eraPrincipal && eraPrincipal.medium) || det[idx].medium || '';
    o.imagenHD = (eraPrincipal && eraPrincipal.hd) || det[idx].hd || '';
    det[idx] = eraDetalle;
    arregladas.push(o.titulo || o.id);
  });
  if (arregladas.length) {
    guardarDB(db);
    console.log('Portada restaurada en: ' + arregladas.join(', '));
  }
  return arregladas;
}

function normalizarImagenesObras(db) {
  var cambios = 0;
  (db.obras || []).forEach(function (o) {
    var v = variantesObra(o);
    if (!v) return;
    if (!o.imagen && existeImagen(v.thumb)) { o.imagen = v.thumb; cambios++; }
    if (!o.imagenMedium && existeImagen(v.medium)) { o.imagenMedium = v.medium; cambios++; }
    if (!o.imagenHD && existeImagen(v.hd)) { o.imagenHD = v.hd; cambios++; }
  });
  if (cambios) {
    guardarDB(db);
    console.log('Imágenes completadas en ' + cambios + ' campos de obra.');
  }
  return cambios;
}

/* ---- Middleware ---- */
/* detrás de Render el TLS lo termina el proxy: sin esto req.secure siempre da false */
app.set('trust proxy', 1);
app.use(express.json({ limit: '200mb' }));

// Archivos estáticos: html/, css/, js/
/* ==== Inicio con el retrato ya versionado ====
   El HTML traía la foto escrita a mano y sitio.js la cambiaba después de
   pedir /api/sitio: el navegador descargaba y pintaba la original y un
   instante después la elegida. Aquí la etiqueta sale del servidor con la
   versión del contenido ya puesta, así se pide una sola vez. */
var CACHE_MEDIDAS = {};

function medidasJPEG(archivo) {
  if (CACHE_MEDIDAS[archivo]) return CACHE_MEDIDAS[archivo];
  try {
    var b = fs.readFileSync(archivo);
    if (b[0] !== 0xFF || b[1] !== 0xD8) return null;
    var i = 2;
    while (i < b.length - 9) {
      if (b[i] !== 0xFF) { i++; continue; }
      var marca = b[i + 1];
      var largo = b.readUInt16BE(i + 2);
      if (marca >= 0xC0 && marca <= 0xCF && marca !== 0xC4 && marca !== 0xC8 && marca !== 0xCC) {
        var alto = b.readUInt16BE(i + 5);
        var ancho = b.readUInt16BE(i + 7);
        if (ancho > 0 && alto > 0) {
          CACHE_MEDIDAS[archivo] = { ancho: ancho, alto: alto };
          return CACHE_MEDIDAS[archivo];
        }
        return null;
      }
      i += 2 + largo;
    }
  } catch (e) {}
  return null;
}

function htmlInicio() {
  var ruta = path.join(__dirname, 'html', 'index.html');
  var html = fs.readFileSync(ruta, 'utf8');
  var sitio = cargarSitio();
  var hero = sitio.hero || {};
  var src = (hero.imagen || 'img/retrato_hero_medium.jpg') + '?v=' + (sitio.version || 1);

  var med = null;
  try {
    med = medidasJPEG(path.join(IMG_DIR, path.basename(hero.imagen || '')))
       || medidasJPEG(path.join(__dirname, hero.imagen || ''));
  } catch (e) {}

  html = html.replace(/\s*<!-- head-comun -->/, '\n' + cabezaComun('index.html'));

  html = html.replace(/<img\b[^>]*retrato_hero[^>]*>/, function (etiqueta) {
    var alt = (etiqueta.match(/alt="([^"]*)"/) || [null, 'Andrés Ramírez Ortiz'])[1];
    return '<img src="' + src + '"' +
      (med ? ' width="' + med.ancho + '" height="' + med.alto + '"' : '') +
      ' alt="' + alt + '" fetchpriority="high" decoding="async">';
  });
  return html;
}

/* ==== Cabecera común ====
   Las once páginas comparten el mismo bloque de metadatos y hojas de estilo;
   estaba copiado en cada archivo. Ahora cada HTML lleva
   <!-- head-comun --> y aquí se arma según la tabla de abajo. */
var VERSION_SITIO = '20261212b';

var PAGINAS_SEO = {
  'index.html': {
    titulo: 'Andrés Ramírez Ortiz — pintura',
    desc: 'Pintura de Andrés Ramírez Ortiz: obras sobre el paisaje, las nubes y la figura humana. Galería completa, obra nueva, proceso y estudios.'
  },
  'pintura.html': {
    titulo: 'Obra — Andrés Ramírez Ortiz',
    desc: 'Ficha de la obra: medidas, técnica, disponibilidad, detalles en alta resolución y fotos del proceso.'
  },
  'nuevo.html': {
    titulo: 'Obra nueva — Andrés Ramírez Ortiz',
    desc: 'Las últimas obras subidas al taller de Andrés Ramírez Ortiz.'
  },
  'proceso.html': {
    titulo: 'En proceso — Andrés Ramírez Ortiz',
    desc: 'Obras en proceso: lo que está sobre el caballete ahora mismo.'
  },
  'estudios.html': {
    titulo: 'Estudios y bocetos — Andrés Ramírez Ortiz',
    desc: 'Estudios, bocetos y apuntes de trabajo de Andrés Ramírez Ortiz.'
  },
  'admin.html': { titulo: 'Admin — Andrés Ramírez Ortiz', desc: 'Panel de administración.', privada: true },
  'editar.html': { titulo: 'Editar obra — Andrés Ramírez Ortiz', desc: 'Edición de obra.', privada: true },
  'subir.html': { titulo: 'Subir obra — Andrés Ramírez Ortiz', desc: 'Alta de obra.', privada: true },
  'sitio.html': { titulo: 'Editar site — Andrés Ramírez Ortiz', desc: 'Edición del contenido del sitio.', privada: true },
  'solicitudes.html': { titulo: 'Solicitudes — Andrés Ramírez Ortiz', desc: 'Solicitudes recibidas.', privada: true },
  'exportar.html': { titulo: 'Exportar PDF — Andrés Ramírez Ortiz', desc: 'Exportación de catálogo.', privada: true }
};

var HOJAS = ['base', 'galeria', 'admin', 'ficha', 'pagina', 'admin-avanzado'];

function cabezaComun(archivo) {
  var datos = PAGINAS_SEO[archivo] || {
    titulo: 'Andrés Ramírez Ortiz', desc: 'Pintura de Andrés Ramírez Ortiz.'
  };
  var i18n = archivo === 'index.html' ? ' data-i18n="titulo"' : '';
  var lineas = [
    '  <title' + i18n + '>' + datos.titulo + '</title>',
    '  <meta name="description" content="' + datos.desc + '">',
    '  <meta property="og:type" content="website">',
    '  <meta property="og:site_name" content="Andrés Ramírez Ortiz">',
    '  <meta property="og:title" content="' + datos.titulo + '">',
    '  <meta property="og:description" content="' + datos.desc + '">',
    '  <meta property="og:image" content="https://www.andresramirezortiz.com/img/retrato_hero_medium.jpg">',
    '  <meta property="og:url" content="https://www.andresramirezortiz.com/' + (archivo === 'index.html' ? '' : archivo) + '">',
    '  <meta name="twitter:card" content="summary_large_image">',
    datos.privada ? '  <meta name="robots" content="noindex, nofollow">'
                  : '  <meta name="robots" content="index, follow">',
    '  <link rel="icon" href="../img/favicon.svg" type="image/svg+xml">',
    '  <link rel="preconnect" href="https://fonts.googleapis.com">',
    '  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
    '  <link href="https://fonts.googleapis.com/css2?family=GFS+Didot&display=swap" rel="stylesheet">'
  ];
  HOJAS.forEach(function (hoja) {
    lineas.push('  <link rel="stylesheet" href="../css/' + hoja + '.css?v=' + VERSION_SITIO + '">');
  });
  return lineas.join('\n');
}

/* Las páginas pasan por aquí: se les cambia el marcador por la cabecera. */
app.use(function (req, res, siguiente) {
  var nombre = path.basename(req.path || '');
  if (req.method !== 'GET' || !/\.html?$/.test(nombre) || !PAGINAS_SEO[nombre]) return siguiente();

  /* «Obras en proceso» ya no es una sección pública: el enlace viejo vuelve
     al inicio (el administrador sí la puede abrir). */
  if (nombre === 'proceso.html' && !autenticado(req)) return res.redirect(302, '/');
  var ruta = path.join(__dirname, 'html', nombre);
  fs.readFile(ruta, 'utf8', function (err, html) {
    if (err) return siguiente();
    if (html.indexOf('<!-- head-comun -->') < 0) return siguiente();
    res.set('Cache-Control', 'no-store');   /* al volver de una ficha no se repinta una copia vieja */
    res.type('html').send(html.replace(/\s*<!-- head-comun -->/, '\n' + cabezaComun(nombre)));
  });
});

/* ==== Las imágenes del repositorio pasan al disco ====
   El disco es la fuente única: aquí se copian una sola vez las imágenes que
   vinieron con el proyecto y que todavía no estén en DATA_DIR/img. Es
   idempotente: si ya está, no hace nada; si el archivo está a medias, lo
   reemplaza. */
function sincronizarImagenes() {
  var origen = path.join(__dirname, 'img');
  var destino = path.join(DATA_DIR, 'img');
  var copiadas = 0, iguales = 0, errores = 0;
  try {
    if (!fs.existsSync(origen)) return { copiadas: 0, iguales: 0, errores: 0 };
    if (!fs.existsSync(destino)) fs.mkdirSync(destino, { recursive: true });

    fs.readdirSync(origen).forEach(function (nombre) {
      var desde = path.join(origen, nombre);
      var hasta = path.join(destino, nombre);
      var info;
      try { info = fs.statSync(desde); } catch (e) { return; }
      if (!info.isFile()) return;

      var yaEsta = false;
      try { yaEsta = fs.statSync(hasta).size === info.size; } catch (e) {}
      if (yaEsta) { iguales++; return; }

      try {
        fs.copyFileSync(desde, hasta);
        copiadas++;
      } catch (e) {
        errores++;
      }
    });
  } catch (e) {
    console.error('Sincronización de imágenes falló:', e.message);
  }
  if (copiadas || errores) {
    console.log('Imágenes al disco: ' + copiadas + ' copiadas, ' + iguales + ' ya estaban, ' + errores + ' errores');
  }
  return { copiadas: copiadas, iguales: iguales, errores: errores };
}

/* Estado mínimo y público: solo cantidades, sin nombres ni rutas. */
app.get('/api/estado', function (req, res) {
  var db = cargarDB();
  var enDisco = 0, enRepo = 0;
  try { enDisco = fs.readdirSync(path.join(DATA_DIR, 'img')).length; } catch (e) {}
  try { enRepo = fs.readdirSync(path.join(__dirname, 'img')).length; } catch (e) {}
  res.set('Cache-Control', 'no-store');
  res.json({
    obras: (db.obras || []).length,
    enProceso: (db.obras || []).filter(esObraEnProceso).length,
    imagenesEnDisco: enDisco,
    imagenesEnRepo: enRepo,
    obrasDesdeRespaldo: ((db.config || {}).respaldo || {}).obras || 0,
    obrasParaRespaldo: OBRAS_PARA_RESPALDO
  });
});

/* ==== Respaldo completo (solo administrador) ====
   Un ZIP con la base y todas las imágenes: las del disco primero y, si falta
   alguna, la del repositorio. Sin compresión, que las fotos ya vienen
   comprimidas y así no hay que cargar nada en memoria. */

var TABLA_CRC = (function () {
  var tabla = new Int32Array(256);
  for (var n = 0; n < 256; n++) {
    var c = n;
    for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    tabla[n] = c;
  }
  return tabla;
})();

function crc32(buf) {
  var c = -1;
  for (var i = 0; i < buf.length; i++) c = TABLA_CRC[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function archivosDeRespaldo() {
  var db = cargarDB();
  var vistos = {};
  var lista = [{ nombre: 'db.json', ruta: DB_PATH }];

  function agregar(rel) {
    if (!rel || vistos[rel]) return;
    var nombre = path.basename(rel);
    var ruta = path.join(DATA_DIR, rel);
    if (!fs.existsSync(ruta)) ruta = path.join(__dirname, rel);
    if (!fs.existsSync(ruta)) return;
    vistos[rel] = true;
    lista.push({ nombre: nombre, ruta: ruta });
  }

  (db.obras || []).forEach(function (o) {
    ['imagen', 'imagenMedium', 'imagenHD'].forEach(function (k) { agregar(o[k]); });
    (o.detalles || []).forEach(function (d) {
      if (!d) return;
      if (typeof d === 'string') return agregar(d);
      ['thumb', 'medium', 'hd', 'view', 'full'].forEach(function (k) { agregar(d[k]); });
    });
    (o.fotosProceso || []).forEach(function (f) {
      if (typeof f === 'string') agregar(f);
      else if (f) ['thumb', 'medium', 'hd'].forEach(function (k) { agregar(f[k]); });
    });
  });

  /* lo que esté en el disco y no figure en la base también se respalda */
  [path.join(DATA_DIR, 'img'), path.join(__dirname, 'img')].forEach(function (carpeta) {
    if (!fs.existsSync(carpeta)) return;
    fs.readdirSync(carpeta).forEach(function (f) {
      if (/\.(jpe?g|png|webp)$/i.test(f)) agregar('img/' + f);
    });
  });

  return lista;
}

app.get('/api/respaldo', requiereAdmin, function (req, res) {
  var archivos = archivosDeRespaldo();
  var fecha = new Date().toISOString().slice(0, 10);

  /* Descargar el respaldo pone el contador a cero: ya está al día. */
  var base = cargarDB();
  base.config = base.config || {};
  base.config.respaldo = { obras: 0, avisado: false, ultimo: fecha };
  guardarDB(base);
  res.set('Content-Type', 'application/zip');
  res.set('Content-Disposition', 'attachment; filename="galeria-respaldo-' + fecha + '.zip"');
  res.set('Cache-Control', 'no-store');

  var central = [];
  var desplazamiento = 0;

  function cabeceraLocal(nombre, crc, tam, fecha) {
    var b = Buffer.alloc(30 + nombre.length);
    b.writeUInt32LE(0x04034b50, 0);
    b.writeUInt16LE(20, 4);
    b.writeUInt16LE(0x0800, 6);      /* nombres en UTF-8 */
    b.writeUInt16LE(0, 8);           /* sin compresión */
    b.writeUInt16LE(0, 10);
    b.writeUInt16LE(0, 12);
    b.writeUInt32LE(crc, 14);
    b.writeUInt32LE(tam, 18);
    b.writeUInt32LE(tam, 22);
    b.writeUInt16LE(nombre.length, 26);
    b.writeUInt16LE(0, 28);
    nombre.copy(b, 30);
    return b;
  }

  var i = 0;
  function siguiente() {
    if (i >= archivos.length) return cerrar();
    var a = archivos[i++];
    var datos;
    try { datos = fs.readFileSync(a.ruta); } catch (e) { return siguiente(); }
    var nombre = Buffer.from(a.nombre, 'utf8');
    var crc = crc32(datos);
    var local = cabeceraLocal(nombre, crc, datos.length);
    central.push({ nombre: nombre, crc: crc, tam: datos.length, offset: desplazamiento });
    desplazamiento += local.length + datos.length;
    res.write(local);
    res.write(datos);
    setImmediate(siguiente);
  }

  function cerrar() {
    var inicio = desplazamiento;
    var tamCentral = 0;
    central.forEach(function (c) {
      var b = Buffer.alloc(46 + c.nombre.length);
      b.writeUInt32LE(0x02014b50, 0);
      b.writeUInt16LE(20, 4);
      b.writeUInt16LE(20, 6);
      b.writeUInt16LE(0x0800, 8);
      b.writeUInt16LE(0, 10);
      b.writeUInt16LE(0, 12);
      b.writeUInt16LE(0, 14);
      b.writeUInt32LE(c.crc, 16);
      b.writeUInt32LE(c.tam, 20);
      b.writeUInt32LE(c.tam, 24);
      b.writeUInt16LE(c.nombre.length, 28);
      b.writeUInt32LE(c.offset, 42);
      c.nombre.copy(b, 46);
      tamCentral += b.length;
      res.write(b);
    });
    var fin = Buffer.alloc(22);
    fin.writeUInt32LE(0x06054b50, 0);
    fin.writeUInt16LE(central.length, 8);
    fin.writeUInt16LE(central.length, 10);
    fin.writeUInt32LE(tamCentral, 12);
    fin.writeUInt32LE(inicio, 16);
    res.write(fin);
    res.end();
  }

  siguiente();
});

/* ==== Mapa del sitio ====
   Se arma con las obras activas para que Google tenga una URL por ficha. */
var URL_SITIO = process.env.SITIO_URL || 'https://www.andresramirezortiz.com';

app.get('/sitemap.xml', function (req, res) {
  var db = cargarDB();
  var obras = (db.obras || []).filter(function (o) {
    return !o.archivado && !esObraEnProceso(o);
  });
  var paginas = [
    ['/', 1.0, 'daily'],
    ['/nuevo.html', 0.7, 'weekly'],
    ['/proceso.html', 0.7, 'weekly'],
    ['/estudios.html', 0.7, 'weekly']
  ];
  var hoy = new Date().toISOString().slice(0, 10);
  var xml = '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';

  paginas.forEach(function (p) {
    xml += '  <url><loc>' + URL_SITIO + p[0] + '</loc>' +
      '<lastmod>' + hoy + '</lastmod>' +
      '<changefreq>' + p[2] + '</changefreq>' +
      '<priority>' + p[1].toFixed(1) + '</priority></url>\n';
  });

  obras.forEach(function (o) {
    var fecha = String(o.fechaRegistro || '').slice(0, 10) || hoy;
    xml += '  <url><loc>' + URL_SITIO + '/pintura.html?id=' +
      encodeURIComponent(o.id) + '</loc>' +
      '<lastmod>' + fecha + '</lastmod>' +
      '<changefreq>monthly</changefreq><priority>0.8</priority></url>\n';
  });

  xml += '</urlset>\n';
  res.set('Content-Type', 'application/xml; charset=utf-8');
  res.set('Cache-Control', 'public, max-age=3600');
  res.send(xml);
});

app.get('/favicon.ico', function (req, res) {
  res.set('Cache-Control', 'public, max-age=604800');
  res.type('image/svg+xml').sendFile(path.join(__dirname, 'img', 'favicon.svg'));
});

app.get(['/', '/index.html'], function (req, res) {
  res.set('Cache-Control', 'no-store');   /* al volver de una ficha no se repinta una copia vieja */
  res.type('html').send(htmlInicio());
});

app.use(express.static('html'));
app.use('/css', express.static('css', { maxAge: '7d', immutable: false }));
app.use('/js', express.static('js', { maxAge: 0, etag: true }));
/* ---- Versión pública de una obra ----
   El archivo HD (1920 px) es el que se usa para vender: no se publica.
   El visitante recibe el medium (1200 px) también en las fotos de detalle. */
/* Una obra «en proceso» no se publica: solo la ve el administrador. */
function esObraEnProceso(obra) {
  return !!obra && obra.estado === 'proceso';
}

function obraPublica(obra) {
  var copia = JSON.parse(JSON.stringify(obra));
  delete copia.imagenHD;
  delete copia.precio;      // el precio solo se pide por correo o se ve en el admin
  delete copia.factorPrecioSerie;
  if (Array.isArray(copia.detalles)) {
    copia.detalles.forEach(function (d) {
      if (!d) return;
      if (d.hd) {
        var media = String(d.hd).replace(/_hd\.(jpe?g|png|webp)$/i, '_medium.$1');
        if (existeImagen(media)) {
          d.medium = media;
        } else {
          d.medium = d.thumb; /* todavía no tiene medium: se muestra la miniatura */
        }
        delete d.hd;
      }
      delete d.full;
    });
  }
  /* fotos de proceso: se sirven en miniatura y medium */
  if (Array.isArray(copia.fotosProceso)) {
    copia.fotosProceso.forEach(function (f) {
      if (!f) return;
      var m = f.medium || (f.hd ? String(f.hd).replace(/_hd\.(jpe?g|png|webp)$/i, '_medium.$1') : '');
      f.medium = m && existeImagen(m) ? m : f.thumb;
      delete f.hd;
      delete f.full;
    });
  }
  return copia;
}

/* El HD no se sirve al público: solo con sesión de admin (para vender el archivo) */
app.use('/img', function (req, res, next) {
  if (/_hd\.(jpe?g|png|webp)$/i.test(req.path) && !autenticado(req)) {
    return res.status(404).type('text/plain').send('No encontrado');
  }
  next();
});

/* Las imágenes no cambian de nombre: se pueden cachear un mes entero.
   Así el navegador no las vuelve a pedir y baja mucho el ancho de banda. */
var cacheImagenes = { maxAge: '30d', immutable: true, etag: true };

app.use('/img', express.static(IMG_DIR, cacheImagenes));
app.use('/img', express.static(path.join(__dirname, 'img'), cacheImagenes));

/* ==== API: SESIÓN DE ADMIN ==== */

app.post('/api/login', function (req, res) {
  var ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  var ahora = Date.now();
  var reg = INTENTOS.get(ip);

  if (reg && reg.hasta > ahora && reg.fallos >= MAX_INTENTOS) {
    var faltan = Math.ceil((reg.hasta - ahora) / 60000);
    return res.status(429).json({ error: 'Demasiados intentos. Probá en ' + faltan + ' minuto(s).' });
  }
  if (reg && reg.hasta <= ahora) INTENTOS.delete(ip);

  var pass = String((req.body && req.body.password) || '');
  if (pass !== ADMIN_PASSWORD) {
    var r = INTENTOS.get(ip) || { fallos: 0, hasta: ahora + VENTANA_INTENTOS };
    r.fallos++;
    r.hasta = ahora + VENTANA_INTENTOS;
    INTENTOS.set(ip, r);
    return res.status(401).json({ error: 'Contraseña incorrecta' });
  }

  INTENTOS.delete(ip);
  var token = crypto.randomBytes(24).toString('hex');
  SESIONES.set(token, ahora);
  var seguro = req.secure || req.get('x-forwarded-proto') === 'https';
  res.setHeader('Set-Cookie', 'admin=' + token + '; Path=/; HttpOnly; SameSite=Lax' + (seguro ? '; Secure' : ''));
  res.json({ ok: true, minutos: SESION_TTL / 60000 });
});

app.post('/api/logout', function (req, res) {
  var c = leerCookies(req);
  if (c.admin) SESIONES.delete(c.admin);
  res.setHeader('Set-Cookie', 'admin=; Path=/; Max-Age=0');
  res.json({ ok: true });
});

app.get('/api/sesion', function (req, res) {
  var ok = autenticado(req);
  res.json({ ok: ok, minutos: SESION_TTL / 60000 });
});

/* ==== API: SOLICITUDES DE PRECIO (copia de respaldo en el servidor) ==== */

var ARCHIVO_SOLICITUDES = path.join(DATA_DIR, 'solicitudes.json');
var SOLICITUDES = [];   // se usa para limitar el ritmo

function cargarSolicitudes() {
  try {
    if (fs.existsSync(ARCHIVO_SOLICITUDES)) {
      SOLICITUDES = JSON.parse(fs.readFileSync(ARCHIVO_SOLICITUDES, 'utf8')) || [];
    }
  } catch (e) { SOLICITUDES = []; }
  /* compatibilidad con las solicitudes viejas, sin id ni estado */
  SOLICITUDES.forEach(function (x, i) {
    if (!x.id) x.id = 'sol_vieja_' + i;
    if (typeof x.leida !== 'boolean') x.leida = false;
  });
  return SOLICITUDES;
}

function guardarSolicitudes() {
  try { fs.writeFileSync(ARCHIVO_SOLICITUDES, JSON.stringify(SOLICITUDES, null, 2)); }
  catch (e) { console.error('No se pudieron guardar las solicitudes:', e.message); }
}

app.get('/api/solicitudes', requiereAdmin, function (req, res) {
  var lista = SOLICITUDES.slice().reverse();
  var pendientes = SOLICITUDES.filter(function (x) { return !x.leida; }).length;
  res.json({ ok: true, total: lista.length, pendientes: pendientes, solicitudes: lista });
});

/* Cuántas quedan sin revisar (para el número del botón) */

/* Revisión de imágenes: qué le falta a cada obra en el disco */
app.get('/api/imagenes/revisar', function (req, res) {
  if (!autenticado(req)) return res.status(401).json({ error: 'Sesión no válida' });
  var db = cargarDB();
  var faltan = [];
  (db.obras || []).forEach(function (o) {
    var v = variantesObra(o);
    if (!v) { faltan.push({ id: o.id, titulo: o.titulo, sin_nada: true }); return; }
    var f = [];
    if (!existeImagen(v.thumb)) f.push('thumb');
    if (!existeImagen(v.medium)) f.push('medium');
    if (!existeImagen(v.hd)) f.push('hd');
    if (f.length) faltan.push({ id: o.id, titulo: o.titulo, faltan: f, base: v.thumb });
  });
  res.json({ total: (db.obras || []).length, con_faltantes: faltan.length, obras: faltan });
});

app.get('/api/solicitudes/pendientes', requiereAdmin, function (req, res) {
  res.json({ ok: true, pendientes: SOLICITUDES.filter(function (x) { return !x.leida; }).length });
});

/* Al abrir una solicitud queda revisada */
app.post('/api/solicitudes/:id/leida', requiereAdmin, function (req, res) {
  var x = SOLICITUDES.find(function (y) { return String(y.id) === String(req.params.id); });
  if (!x) return res.status(404).json({ ok: false, error: 'No existe' });
  x.leida = true;
  x.leidaEn = new Date().toISOString();
  guardarSolicitudes();
  res.json({ ok: true, pendientes: SOLICITUDES.filter(function (y) { return !y.leida; }).length });
});

/* Borrar una solicitud */
app.delete('/api/solicitudes/:id', requiereAdmin, function (req, res) {
  var antes = SOLICITUDES.length;
  SOLICITUDES = SOLICITUDES.filter(function (y) { return String(y.id) !== String(req.params.id); });
  if (SOLICITUDES.length === antes) return res.status(404).json({ ok: false, error: 'No existe' });
  guardarSolicitudes();
  res.json({ ok: true, total: SOLICITUDES.length, pendientes: SOLICITUDES.filter(function (y) { return !y.leida; }).length });
});

/* ==== AVISOS DE SOLICITUD (Telegram y Brevo, opcionales) ====
   Se activan solos si están las variables de entorno:
     TELEGRAM_TOKEN + TELEGRAM_CHAT_ID
     BREVO_API_KEY + BREVO_REMITENTE (y opcional BREVO_NOMBRE, CORREO_DESTINO)
   Si no están, no pasa nada: la solicitud igual queda guardada. */

var CORREO_DESTINO = process.env.CORREO_DESTINO || 'buscongo@gmail.com';

/* Cuántas obras nuevas hacen falta para recordar el respaldo. */
var OBRAS_PARA_RESPALDO = 10;

function conTiempo(promesa, ms) {
  return Promise.race([
    promesa,
    new Promise(function (_, rechazar) {
      setTimeout(function () { rechazar(new Error('timeout')); }, ms);
    })
  ]);
}

function avisarTelegram(texto) {
  var token = process.env.TELEGRAM_TOKEN;
  var chat = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chat) return Promise.resolve({ canal: 'telegram', ok: false, motivo: 'sin_configurar' });
  return conTiempo(fetch('https://api.telegram.org/bot' + token + '/sendMessage', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text: texto, parse_mode: 'HTML', disable_web_page_preview: true })
  }).then(function (r) { return r.json(); }).then(function (d) {
    return { canal: 'telegram', ok: !!d.ok, motivo: d.ok ? 'enviado' : (d.description || 'error') };
  }), 10000).catch(function (e) {
    return { canal: 'telegram', ok: false, motivo: e.message };
  });
}

function avisarBrevo(asunto, html, responderA) {
  var clave = process.env.BREVO_API_KEY;
  var de = process.env.BREVO_REMITENTE;
  if (!clave || !de) return Promise.resolve({ canal: 'brevo', ok: false, motivo: 'sin_configurar' });
  var cuerpo = {
    sender: { email: de, name: process.env.BREVO_NOMBRE || 'Andrés Ramírez Ortiz' },
    to: [{ email: CORREO_DESTINO }],
    subject: asunto,
    htmlContent: html
  };
  if (responderA) cuerpo.replyTo = { email: responderA };
  return conTiempo(fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'api-key': clave, 'Accept': 'application/json' },
    body: JSON.stringify(cuerpo)
  }).then(function (r) {
    return r.text().then(function (t) {
      return { canal: 'brevo', ok: r.ok, motivo: r.ok ? 'enviado' : (t || ('HTTP ' + r.status)) };
    });
  }), 10000).catch(function (e) {
    return { canal: 'brevo', ok: false, motivo: e.message };
  });
}

function escaparHTML(t) {
  return String(t || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/* Avisa por los canales configurados; nunca frena la respuesta al visitante */
function avisarSolicitud(registro) {
  var titulo = registro.obra || 'una obra';
  var texto =
    '<b>Nueva solicitud de precio</b>\n' +
    'Obra: ' + escaparHTML(titulo) + '\n' +
    'Nombre: ' + escaparHTML(registro.nombre) + '\n' +
    'Correo: ' + escaparHTML(registro.correo) + '\n\n' +
    escaparHTML(registro.mensaje);

  var html =
    '<h2 style="font-family:Georgia,serif;margin:0 0 12px">Solicitud de precio</h2>' +
    '<p style="margin:0 0 6px"><b>Obra:</b> ' + escaparHTML(titulo) + '</p>' +
    '<p style="margin:0 0 6px"><b>Nombre:</b> ' + escaparHTML(registro.nombre) + '</p>' +
    '<p style="margin:0 0 6px"><b>Correo:</b> ' + escaparHTML(registro.correo) + '</p>' +
    '<p style="margin:12px 0 6px"><b>Mensaje:</b></p>' +
    '<p style="white-space:pre-wrap;margin:0">' + escaparHTML(registro.mensaje) + '</p>' +
    '<p style="color:#777;font-size:12px;margin-top:18px">' + new Date(registro.fecha).toLocaleString('es-CR') + '</p>';

  var plano =
    'Nueva solicitud de precio\n' +
    'Obra: ' + titulo + '\n' +
    'Nombre: ' + registro.nombre + '\n' +
    'Correo: ' + registro.correo + '\n\n' +
    registro.mensaje;

  Promise.all([
    avisarTelegram(texto),
    avisarBrevo('Solicitud de precio: ' + titulo, html, registro.correo)
  ]).then(function (res) {
    res.forEach(function (r) {
      if (!r.ok && r.motivo !== 'sin_configurar') {
        console.error('Aviso ' + r.canal + ' falló: ' + r.motivo);
      }
    });
  }).catch(function () {});
}

/* Probar los avisos desde el admin */
app.post('/api/notificaciones/prueba', requiereAdmin, function (req, res) {
  var prueba = {
    fecha: new Date().toISOString(),
    nombre: 'Prueba desde el panel',
    correo: CORREO_DESTINO,
    obra: 'Prueba de avisos',
    mensaje: 'Si ves este mensaje, los avisos de solicitudes están funcionando.'
  };
  Promise.all([
    avisarTelegram('<b>Prueba de avisos</b>\n' + escaparHTML(prueba.mensaje)),
    avisarBrevo('Prueba de avisos', '<p>' + escaparHTML(prueba.mensaje) + '</p>', null)
  ]).then(function (res2) {
    res.json({
      ok: res2.every(function (r) { return r.ok || r.motivo === 'sin_configurar'; }),
      canales: res2,
      configurado: {
        telegram: !!(process.env.TELEGRAM_TOKEN && process.env.TELEGRAM_CHAT_ID),
        brevo: !!(process.env.BREVO_API_KEY && process.env.BREVO_REMITENTE)
      },
      destino: CORREO_DESTINO
    });
  });
});

app.post('/api/solicitud', function (req, res) {
  var b = req.body || {};
  var nombre = String(b.nombre || '').trim().slice(0, 120);
  var correo = String(b.correo || '').trim().slice(0, 160);
  var galeria = String(b.galeria || '').trim().slice(0, 160);
  var mensaje = String(b.mensaje || '').trim().slice(0, 2000);
  var obra = String(b.obra || '').trim().slice(0, 160);

  if (!nombre || !correo || !mensaje) {
    return res.status(400).json({ ok: false, error: 'faltan_campos' });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) {
    return res.status(400).json({ ok: false, error: 'correo_invalido' });
  }

  var ahora = Date.now();
  var recientes = SOLICITUDES.filter(function (s) {
    return ahora - new Date(s.fecha).getTime() < 3600000;
  });
  if (recientes.length >= 20) {
    return res.status(429).json({ ok: false, error: 'demasiadas' });
  }

  var registro = {
    id: 'sol_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    leida: false,
    fecha: new Date().toISOString(),
    nombre: nombre, correo: correo, galeria: galeria,
    mensaje: mensaje, obra: obra,
    ip: (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.ip
  };

  SOLICITUDES.push(registro);
  try { fs.writeFileSync(ARCHIVO_SOLICITUDES, JSON.stringify(SOLICITUDES, null, 2)); }
  catch (e) { console.error('No se pudo guardar la solicitud:', e.message); }

  res.json({ ok: true });
  avisarSolicitud(registro);   /* en segundo plano: no hace esperar al visitante */
});

/* ==== API: IMÁGENES (el navegador manda los 3 tamaños ya redimensionados) ==== */

app.post('/api/imagenes', requiereAdmin, function (req, res) {
  var body = req.body || {};
  var base = String(body.base || 'obra').toLowerCase()
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'obra';
  var variante = String(body.variante || '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 20);
  var urls = body.urls || {};
  var escritos = {};
  var error = null;

  /* Reescritura de un archivo ya existente (para regenerar tamaños antiguos).
     Solo permite sobreescribir img/*_thumb.jpg o img/*_hd.jpg que ya existan,
     y solo con el tamaño que corresponde a ese sufijo. */
  var archivoExacto = null;
  var claveExacta = null;
  if (body.archivo) {
    var rel = String(body.archivo).replace(/\\/g, '/').replace(/^\/+/, '');
    if (/^img\/[A-Za-z0-9._\- ]+_thumb\.jpg$/.test(rel)) claveExacta = 'thumb';
    else if (/^img\/[A-Za-z0-9._\- ]+_medium\.jpg$/.test(rel)) claveExacta = 'medium';
    else if (/^img\/[A-Za-z0-9._\- ]+_hd\.jpg$/.test(rel)) claveExacta = 'hd';
    else return res.status(400).json({ error: 'Ruta no permitida: ' + rel });
    if (!existeImagen(rel) && claveExacta !== 'medium') {
      return res.status(400).json({ error: 'El archivo no existe: ' + rel });
    }
    archivoExacto = path.basename(rel);
  }

  ['thumb', 'medium', 'hd'].forEach(function (k) {
    if (error || !urls[k]) return;
    var m = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=\s]+)$/.exec(String(urls[k]));
    if (!m) { error = 'Formato de imagen inválido en ' + k; return; }
    var tipo = m[1].toLowerCase();
    var ext = tipo === 'png' ? '.png' : (tipo === 'webp' ? '.webp' : '.jpg');
    var buf = Buffer.from(m[2], 'base64');
    if (buf.length > 12 * 1024 * 1024) { error = 'La imagen ' + k + ' supera 12 MB'; return; }
    var nombre = (archivoExacto && k === claveExacta) ? archivoExacto
      : base + (variante ? '_' + variante : '') + '_' + k + ext;
    try {
      fs.writeFileSync(path.join(IMG_DIR, nombre), buf);
    } catch (e) {
      error = 'No se pudo escribir ' + nombre + ': ' + e.message;
      return;
    }
    escritos[k] = 'img/' + nombre;
  });

  if (error) return res.status(400).json({ error: error });
  if (!Object.keys(escritos).length) return res.status(400).json({ error: 'No se recibió ninguna imagen' });
  res.json(escritos);
});

/* ==== API: OBRAS ==== */

app.get('/api/obras', function (req, res) {
  var db = cargarDB();
  var admin = autenticado(req);
  var archivadas = req.query.archivadas === 'true';
  var obras = db.obras.filter(function (o) {
    if (!!o.archivado !== archivadas) return false;
    if (!admin && esObraEnProceso(o)) return false;   /* en proceso: privado */
    return true;
  });
  obras.sort(function (a, b) { return b.fechaRegistro.localeCompare(a.fechaRegistro); });
  res.json(admin ? obras : obras.map(obraPublica));
});

/* ==== ZOOM PÚBLICO DE LA IMAGEN PRINCIPAL ====
   El HD sigue siendo privado: no se puede pedir por /img. Para el visor se
   entrega por esta ruta, con un token firmado que caduca a los pocos minutos.
   Así no hay una dirección fija que se pueda abrir aparte ni compartir. */

var VIDA_TOKEN_ZOOM = 5 * 60 * 1000;

function secretoZoom() {
  return process.env.ZOOM_SECRET || process.env.ADMIN_PASSWORD || 'zoom-local';
}

function firmaZoom(id, exp) {
  return crypto.createHmac('sha256', secretoZoom()).update(id + '.' + exp).digest('base64url').slice(0, 32);
}

function tokenZoomValido(id, t, exp) {
  if (!t || !exp) return false;
  if (!/^\d+$/.test(String(exp))) return false;
  if (Number(exp) < Date.now()) return false;
  var esperado = firmaZoom(id, exp);
  var a = Buffer.from(String(t));
  var b = Buffer.from(esperado);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function obraConHD(id) {
  var db = cargarDB();
  var o = (db.obras || []).filter(function (x) { return String(x.id) === String(id); })[0];
  if (!o || esObraEnProceso(o)) return null;   /* en proceso: fuera del sitio público */
  var v = variantesObra(o);
  if (!v || !v.hd) return null;
  return v.hd;
}

/* El navegador pide su token al abrir la ficha */
app.get('/api/zoom/token/:id', function (req, res) {
  var hd = obraConHD(req.params.id);
  if (!hd) return res.status(404).json({ ok: false });
  var exp = Date.now() + VIDA_TOKEN_ZOOM;
  res.set('Cache-Control', 'no-store');
  res.json({ ok: true, t: firmaZoom(req.params.id, exp), exp: exp });
});

/* Entrega el HD al visor: solo con token válido y sin caché */
app.get('/api/zoom/:id', function (req, res) {
  var id = String(req.params.id);
  if (!tokenZoomValido(id, req.query.t, req.query.e)) {
    return res.status(403).type('text/plain').send('No autorizado');
  }
  var hd = obraConHD(id);
  if (!hd) return res.status(404).type('text/plain').send('No encontrado');
  /* la ruta guardada es del tipo «img/archivo_hd.jpg» */
  var ruta = path.join(DATA_DIR, hd);
  if (!fs.existsSync(ruta)) ruta = path.join(__dirname, hd);
  if (!fs.existsSync(ruta)) return res.status(404).type('text/plain').send('No encontrado');
  res.set({
    'Content-Type': hd.match(/\.[a-z]+$/i)[0].toLowerCase() === '.png' ? 'image/png' : 'image/jpeg',
    'Cache-Control': 'no-store, no-cache, must-revalidate, private',
    'Content-Disposition': 'inline',
    'X-Content-Type-Options': 'nosniff',
    'Cross-Origin-Resource-Policy': 'same-origin'
  });
  res.sendFile(ruta);
});

app.get('/api/obras/:id', function (req, res) {
  var db = cargarDB();
  var admin = autenticado(req);
  var obra = db.obras.find(function (o) { return o.id === req.params.id; });
  if (!obra || (!admin && esObraEnProceso(obra))) {
    return res.status(404).json({ error: 'Obra no encontrada' });
  }
  res.json(admin ? obra : obraPublica(obra));
});

app.post('/api/obras', requiereAdmin, function (req, res) {
  var db = cargarDB();
  var obra = req.body;
  var ahora = new Date();
  if (!obra.fechaRegistro) obra.fechaRegistro = ahora.toISOString().slice(0, 10);
  obra.fechaModificacion = ahora.toISOString();   /* la barra lateral se apoya en esto */
  db.obras.push(obra);

  /* Cada obra nueva suma al contador del respaldo. Al llegar a diez avisa por
     Telegram una sola vez; el contador vuelve a cero cuando se descarga el
     respaldo desde el panel. */
  db.config = db.config || {};
  var cuenta = db.config.respaldo = db.config.respaldo || { obras: 0, avisado: false };
  cuenta.obras = (cuenta.obras || 0) + 1;
  guardarDB(db);
  res.json({ id: obra.id });

  if (cuenta.obras >= OBRAS_PARA_RESPALDO && !cuenta.avisado) {
    cuenta.avisado = true;
    guardarDB(db);
    avisarTelegram('<b>Respaldo pendiente</b>\nYa son ' + cuenta.obras +
      ' las obras nuevas desde la última descarga.\nPanel → Descargar respaldo.');
  }
});

app.put('/api/obras/:id', requiereAdmin, function (req, res) {
  var db = cargarDB();
  var idx = db.obras.findIndex(function (o) { return o.id === req.params.id; });
  if (idx === -1) return res.status(404).json({ error: 'Obra no encontrada' });
  db.obras[idx] = Object.assign({}, db.obras[idx], req.body, {
    id: req.params.id,
    fechaModificacion: new Date().toISOString()
  });
  guardarDB(db);
  res.json({ id: req.params.id });
});

app.delete('/api/obras/:id', requiereAdmin, function (req, res) {
  var db = cargarDB();
  var idx = db.obras.findIndex(function (o) { return o.id === req.params.id; });
  if (idx === -1) return res.status(404).json({ error: 'Obra no encontrada' });
  db.obras[idx].archivado = true;
  guardarDB(db);
  res.json({ id: req.params.id });
});

/* ==== API: SERIES ==== */

/* Valores ya usados en las obras (materiales y medidas): alimentan los
   desplegables de los formularios del admin, que también aceptan escribir uno
   nuevo. Se calculan de las obras guardadas, así que lo que se escribe en un
   formulario aparece en los demás sin mantener listas aparte. */
app.get('/api/opciones', function (req, res) {
  var db = cargarDB();
  var materiales = [];
  var medidas = [];
  var vistos = {};
  var vistas = {};
  (db.obras || []).forEach(function (o) {
    var mat = String(o.materiales || o.tecnica || '').trim();
    if (mat && !vistos[mat.toLowerCase()]) {
      vistos[mat.toLowerCase()] = true;
      materiales.push(mat);
    }
    var ancho = Number(o.ancho);
    var alto = Number(o.alto);
    if (ancho > 0 && alto > 0) {
      var clave = ancho + 'x' + alto;
      if (!vistas[clave]) {
        vistas[clave] = true;
        medidas.push({ ancho: ancho, alto: alto, texto: fmt(ancho) + ' × ' + fmt(alto) + ' cm' });
      }
    }
  });
  materiales.sort(function (a, b) { return a.localeCompare(b, 'es'); });
  medidas.sort(function (a, b) { return b.ancho * b.alto - a.ancho * a.alto; });
  res.json({ materiales: materiales.slice(0, 80), medidas: medidas.slice(0, 40) });

  function fmt(n) { return String(Math.round(n * 10) / 10).replace('.', ','); }
});

app.get('/api/series', function (req, res) {
  var db = cargarDB();
  var series = db.series.filter(function (s) { return !s.archivado; });
  series.sort(function (a, b) { return a.tema.localeCompare(b.tema); });
  res.json(series);
});

app.get('/api/series/:id', function (req, res) {
  var db = cargarDB();
  var serie = db.series.find(function (s) { return s.id === req.params.id; });
  if (!serie) return res.status(404).json({ error: 'Serie no encontrada' });
  res.json(serie);
});

app.post('/api/series', requiereAdmin, function (req, res) {
  var db = cargarDB();
  var serie = req.body;
  db.series.push(serie);
  guardarDB(db);
  res.json({ id: serie.id });
});

app.put('/api/series/:id', requiereAdmin, function (req, res) {
  var db = cargarDB();
  var idx = db.series.findIndex(function (s) { return s.id === req.params.id; });
  if (idx === -1) return res.status(404).json({ error: 'Serie no encontrada' });
  db.series[idx] = Object.assign({}, db.series[idx], req.body, { id: req.params.id });
  guardarDB(db);
  res.json({ id: req.params.id });
});

app.delete('/api/series/:id', requiereAdmin, function (req, res) {
  var db = cargarDB();
  var idx = db.series.findIndex(function (s) { return s.id === req.params.id; });
  if (idx === -1) return res.status(404).json({ error: 'Serie no encontrada' });
  db.series[idx].archivado = true;
  guardarDB(db);
  res.json({ id: req.params.id });
});


/* ==== API: CONTENIDO DEL INICIO (hero, trayectoria y contacto) ==== */

var SITIO_DEFECTO = {
  "hero": {
    "imagen": "img/retrato_hero_medium.jpg",
    "nombre": "Andrés Ramírez Ortiz",
    "titulo": "Sobre mi obra.",
    "textoPx": 16,
    "tituloPx": 12,
    "fuente": "GFS Didot",
    "parrafos": [
      "Mi interés por la pintura surge de una búsqueda interior dicotómica.",
      "Por un lado, busco mostrar y expresar, por medio de la ficción, lo que percibo del contexto socioeconómico y ecológico que me está tocando vivir.",
      "Por el otro lado, busco compartir mi devoción por la belleza de nuestra ecología, desde los paisajes nubosos hasta la figura humana.",
      "En ambos casos, la práctica misma y la dedicación al proceso, me sirven como fuentes de salud, meditación y esperanza."
    ]
  },
  "trayectoria": {
    "titulo": "Trayectoria, 2021 al presente.",
    "items": [
      {
        "anio": "2021",
        "texto": "Residencia Salita Temporal."
      },
      {
        "anio": "2021",
        "texto": "Exposición colectiva en Casa Temporal. Espacio de investigación y producción artística."
      },
      {
        "anio": "2023-2025",
        "texto": "Beneficiario de 3 fondos anuales del Ministerio de Cultura por medio del Museo de Costa Rica. Fondos Concursables para apoyo por la pandemia."
      },
      {
        "anio": "2023",
        "texto": "Exposición individual en Galería Nacional. Serie: Vestigio."
      },
      {
        "anio": "2023",
        "texto": "Exposición colectiva en Playa Islita."
      },
      {
        "anio": "2024",
        "texto": "Exposición individual en Edificio Steinvorth, San José."
      },
      {
        "anio": "2024",
        "texto": "Exposición colectiva en Estudio Rambar, ART GALLERY, San José."
      },
      {
        "anio": "2024",
        "texto": "Exposición colectiva y Certamen Bienal Croma."
      },
      {
        "anio": "2025",
        "texto": "Exposición individual en Galería Talentum."
      },
      {
        "anio": "2025",
        "texto": "Exposición colectiva en Abra Espacio."
      },
      {
        "anio": "2026",
        "texto": "Exposición colectiva en Estudio Rambar, ART GALLERY, las Catalinas."
      },
      {
        "anio": "2026",
        "texto": "Feria Viví Vitrina."
      }
    ]
  },
  "contacto": {
    "titulo": "Contacto",
    "etiquetaTelefono": "Consultas y encargos",
    "correo": "buscongo@gmail.com",
    "instagram": "buscongo_fineart",
    "telefono": "50683487471",
    "telefonoTexto": "(506) 8348 7471"
  }
};

function cargarSitio() {
  var db = cargarDB();
  var guardado = db.config && db.config.sitio ? db.config.sitio : {};
  var sitio = JSON.parse(JSON.stringify(SITIO_DEFECTO));
  sitio.version = (guardado && guardado.version) || 1;
  /* qué partes editó el dueño: esas ya no se traducen, su texto manda */
  var d = SITIO_DEFECTO;
  var igual = function (a, b) { return JSON.stringify(a || null) === JSON.stringify(b || null); };
  sitio.editado = {
    heroTitulo: !!(guardado.hero && !!guardado.hero.titulo && guardado.hero.titulo !== d.hero.titulo),
    heroParrafos: !!(guardado.hero && !!guardado.hero.parrafos && !igual(guardado.hero.parrafos, d.hero.parrafos)),
    trayectoria: !!(guardado.trayectoria && !!guardado.trayectoria.items && !igual(guardado.trayectoria.items, d.trayectoria.items))
  };
  ['hero', 'trayectoria', 'contacto'].forEach(function (k) {
    if (guardado && guardado[k] && typeof guardado[k] === 'object') {
      Object.keys(guardado[k]).forEach(function (c) { sitio[k][c] = guardado[k][c]; });
    }
  });
  return sitio;
}

app.get('/api/sitio', function (req, res) {
  res.json(cargarSitio());
});

app.post('/api/sitio', requiereAdmin, function (req, res) {
  var body = req.body || {};
  var sitio = cargarSitio();
  var limpio = function (v, max) {
    return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max || 200);
  };

  if (body.hero) {
    sitio.hero.imagen = limpio(body.hero.imagen, 200) || sitio.hero.imagen;
    sitio.hero.nombre = limpio(body.hero.nombre, 120) || sitio.hero.nombre;
    sitio.hero.titulo = limpio(body.hero.titulo, 120) || sitio.hero.titulo;
    var px = parseInt(body.hero.textoPx, 10);
    if (px >= 12 && px <= 26) sitio.hero.textoPx = px;
    var tpx = parseInt(body.hero.tituloPx, 10);
    if (tpx >= 8 && tpx <= 30) sitio.hero.tituloPx = tpx;
    var FUENTES = ['GFS Didot', 'Georgia', 'Times New Roman', 'Helvetica', 'system-ui'];
    if (FUENTES.indexOf(body.hero.fuente) >= 0) sitio.hero.fuente = body.hero.fuente;
    if (Array.isArray(body.hero.parrafos) && body.hero.parrafos.length) {
      sitio.hero.parrafos = body.hero.parrafos.map(function (t) { return limpio(t, 900); })
        .filter(function (t) { return t.length; });
    }
  }
  if (body.trayectoria) {
    sitio.trayectoria.titulo = limpio(body.trayectoria.titulo, 160) || sitio.trayectoria.titulo;
    if (Array.isArray(body.trayectoria.items)) {
      sitio.trayectoria.items = body.trayectoria.items
        .map(function (it) { return { anio: limpio(it && it.anio, 40), texto: limpio(it && it.texto, 400) }; })
        .filter(function (it) { return it.anio || it.texto; });
    }
  }
  if (body.contacto) {
    sitio.contacto.titulo = limpio(body.contacto.titulo, 80) || sitio.contacto.titulo;
    sitio.contacto.etiquetaTelefono = limpio(body.contacto.etiquetaTelefono, 80) || sitio.contacto.etiquetaTelefono;
    sitio.contacto.correo = limpio(body.contacto.correo, 120) || sitio.contacto.correo;
    sitio.contacto.instagram = limpio(body.contacto.instagram, 120).replace(/^@/, '') || sitio.contacto.instagram;
    sitio.contacto.telefono = limpio(body.contacto.telefono, 40).replace(/[^0-9]/g, '') || sitio.contacto.telefono;
    sitio.contacto.telefonoTexto = limpio(body.contacto.telefonoTexto, 60) || sitio.contacto.telefonoTexto;
  }

  var db = cargarDB();
  db.config = db.config || {};
  sitio.version = Date.now();
  db.config.sitio = sitio;
  guardarDB(db);
  res.json({ ok: true, sitio: sitio });
});

/* ==== API: CONFIG ==== */

/* Solo se puede leer lo que la página necesita para pintarse; el resto queda
   detrás de la sesión de administración. */
var CONFIG_PUBLICA = ['idioma', 'sitio', 'portada'];

app.get('/api/config/:clave', function (req, res) {
  if (CONFIG_PUBLICA.indexOf(req.params.clave) < 0) {
    return res.status(404).json({ error: 'Sin configurar' });
  }
  var db = cargarDB();
  res.json({ valor: db.config[req.params.clave] || null });
});

app.post('/api/config/:clave', requiereAdmin, function (req, res) {
  var db = cargarDB();
  db.config[req.params.clave] = req.body.valor;
  guardarDB(db);
  res.json({ clave: req.params.clave, valor: req.body.valor });
});

/* ==== Alias sin extensión (/admin → /admin.html) ==== */
var ALIAS = { '/admin': '/admin.html', '/subir': '/subir.html', '/editar': '/editar.html', '/exportar': '/exportar.html' };
app.get(['/admin', '/subir', '/editar', '/exportar'], function (req, res) {
  var destino = ALIAS[req.path] || '/';
  var qs = req.originalUrl.split('?')[1];
  res.redirect(301, destino + (qs ? '?' + qs : ''));
});

/* ==== Servir SPA en rutas desconocidas ==== */
app.use(function (req, res) {
  /* Si piden un archivo que no existe (.js, .json, .map…), 404 de verdad:
     antes devolvía el inicio y confundía a la hora de depurar. */
  if (/\.[a-z0-9]{2,5}$/i.test(req.path.split('/').pop() || '')) {
    return res.status(404).type('text/plain').send('No encontrado');
  }
  res.sendFile(path.join(__dirname, 'html', 'index.html'));
});

/* ---- Iniciar ---- */
sincronizarImagenes();

app.listen(PORT, function () {
  sembrarDatos();
  var baseDatos = cargarDB();
  repararPortadasDetalle(baseDatos);
  normalizarImagenesObras(baseDatos);
  cargarSolicitudes();
  console.log('Servidor corriendo en http://localhost:' + PORT);
  console.log('Datos en: ' + DATA_DIR);
  if (process.env.RENDER && !process.env.DATA_DIR) {
    console.warn('AVISO: sin DATA_DIR los cambios se pierden en cada despliegue.');
  }
  console.log('API: http://localhost:' + PORT + '/api/obras');
  if (!fs.existsSync(DB_PATH)) {
    guardarDB({ series: [], obras: [], config: {} });
    console.log('Base de datos creada: db.json');
  }
});
