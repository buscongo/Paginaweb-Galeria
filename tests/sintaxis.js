/* Revisa que TODOS los JavaScript del sitio se puedan leer.
   Un error de sintaxis deja la página en blanco (pasó con el admin), y el
   resto de las pruebas no lo detecta porque leen texto, no ejecutan. */

var fs = require('fs');
var path = require('path');
var vm = require('vm');

var raiz = path.join(__dirname, '..');
var archivos = [];

fs.readdirSync(path.join(raiz, 'js')).forEach(function (f) {
  if (/\.js$/.test(f)) archivos.push(path.join(raiz, 'js', f));
});
['server.js'].forEach(function (f) { archivos.push(path.join(raiz, f)); });
['tests/verificar.js'].forEach(function (f) { archivos.push(path.join(raiz, f)); });

var malos = [];
archivos.forEach(function (ruta) {
  var codigo = fs.readFileSync(ruta, 'utf8');
  try {
    new vm.Script(codigo, { filename: ruta });
  } catch (e) {
    malos.push(path.relative(raiz, ruta) + ': ' + e.message);
  }
});

if (malos.length) {
  console.log('ERRORES DE SINTAXIS:');
  malos.forEach(function (m) { console.log('  · ' + m); });
  process.exit(1);
}
console.log('Sintaxis OK — ' + archivos.length + ' archivos revisados.');
