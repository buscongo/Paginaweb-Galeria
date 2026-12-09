/* tests/00-base.js — Ayudas y datos compartidos por todas las pruebas. */
/* tests/verificar.js — Verificación sin navegador de los invariantes del sitio.
   Uso: node tests/verificar.js   (o npm test)

   Comprueba datos, archivos de imagen y coherencia del código estático.
   Las pruebas visuales/interactivas se hacen aparte en el navegador. */

var fs = require('fs');
var path = require('path');

var RAIZ = path.join(__dirname, '..');
var ok = [];
var fallos = 0;
function check(nombre, condicion) { ok.push([nombre, !!condicion]); }

/* Las hojas están partidas en seis archivos: para las comprobaciones se leen
   como si fueran una sola, en el mismo orden en que las carga el navegador. */
function leerEstilos() {
  var orden = ['base', 'galeria', 'admin', 'ficha', 'pagina', 'admin-avanzado'];
  return orden.map(function (n) { return leer('css/' + n + '.css'); }).join('\n');
}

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

/* Resumen que se imprime al final de la corrida */
function resumenDatos() {
  var detalles = 0;
  obras.forEach(function (o) { detalles += (o.detalles || []).length; });
  return activas.length + ' obras activas de ' + obras.length + ', ' + detalles + ' detalles.';
}
