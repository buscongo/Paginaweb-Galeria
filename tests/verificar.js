/* tests/verificar.js — corre las pruebas del sitio.
   Uso: node tests/verificar.js   (o npm test)

   Las comprobaciones viven en módulos por tema y se ejecutan todas en un mismo
   contexto, como si fueran un solo archivo: así comparten las ayudas y los
   datos sin repetirlos. El resumen se imprime una sola vez, al final. */

var fs = require('fs');
var path = require('path');
var vm = require('vm');

var MODULOS = [
  '00-base.js',
  '10-datos.js',
  '20-codigo.js',
  '30-imagenes.js',
  '40-portada.js',
  '50-ficha.js',
  '60-extra.js'
];

var callado = { log: function () {}, error: console.error, warn: function () {} };
var contexto = vm.createContext({
  require: require,
  console: callado,           /* los módulos no imprimen: el resumen va al final */
  process: process,
  __dirname: __dirname,
  __filename: __filename
});

var rotos = [];

MODULOS.forEach(function (modulo) {
  var codigo = fs.readFileSync(path.join(__dirname, modulo), 'utf8');
  try {
    vm.runInContext(codigo, contexto, { filename: modulo });
  } catch (e) {
    rotos.push(modulo + ': ' + e.message);
  }
});

var ok = contexto.ok || [];
var fallos = 0;

console.log('\n— pruebas del sitio —\n');
ok.forEach(function (par) {
  console.log((par[1] ? '✅ ' : '❌ ') + par[0]);
  if (!par[1]) fallos++;
});

rotos.forEach(function (r) { console.log('❌ módulo roto — ' + r); });

var total = ok.length;
var cabecera = typeof contexto.resumenDatos === 'function' ? contexto.resumenDatos() : '';
console.log('\n' + (total - fallos) + '/' + total + ' comprobaciones OK' + (cabecera ? ' — ' + cabecera : ''));
if (fallos || rotos.length) process.exitCode = 1;
