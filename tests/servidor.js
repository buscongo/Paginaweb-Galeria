/* tests/servidor.js — pruebas de las rutas del servidor.
   Uso: node tests/servidor.js   (lo llama npm test)

   Levanta una copia del servidor con una base temporal, pide las rutas
   principales y comprueba lo que devuelven. No toca db.json ni img/. */

var fs = require('fs');
var os = require('os');
var path = require('path');
var { spawn } = require('child_process');

var RAIZ = path.join(__dirname, '..');
var PUERTO = 4655 + Math.floor(Math.random() * 40);
var BASE = 'http://127.0.0.1:' + PUERTO;

var ok = [];
function check(nombre, condicion) { ok.push([nombre, !!condicion]); }

var datos = fs.mkdtempSync(path.join(os.tmpdir(), 'galeria-pruebas-'));
fs.copyFileSync(path.join(RAIZ, 'db.json'), path.join(datos, 'db.json'));

var hijo = spawn(process.execPath, [path.join(RAIZ, 'server.js')], {
  cwd: RAIZ,
  env: Object.assign({}, process.env, { PORT: String(PUERTO), DATA_DIR: datos, NODE_ENV: 'test' }),
  stdio: 'ignore'
});

function dormir(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

async function esperarArranque() {
  for (var i = 0; i < 40; i++) {
    try {
      var r = await fetch(BASE + '/api/obras');
      if (r.ok) return true;
    } catch (e) {}
    await dormir(250);
  }
  return false;
}

async function pedir(ruta, opciones) {
  var r = await fetch(BASE + ruta, opciones || {});
  var tipo = r.headers.get('content-type') || '';
  var cuerpo = tipo.indexOf('json') >= 0 ? await r.json() : await r.text();
  return { estado: r.status, tipo: tipo, cuerpo: cuerpo };
}

(async function () {
  var arriba = await esperarArranque();

  try {
    check('el servidor arranca y responde /api/obras', arriba);
    if (!arriba) throw new Error('no arrancó');

    var inicio = await pedir('/');
    check('el inicio responde 200', inicio.estado === 200);

    var cabeceraCache = (await fetch(BASE + '/')).headers.get('cache-control') || '';
    check('el HTML no se guarda en caché (al volver no se repinta una copia vieja)',
      /no-store/.test(cabeceraCache));
    check('el retrato del hero sale ya con la versión del contenido',
      /<img src="[^"]*retrato[^"]*\?v=\d+/.test(inicio.cuerpo));
    check('la cabecera común se inyecta en el HTML',
      /<meta property="og:title"/.test(inicio.cuerpo) && /css\/base\.css\?v=/.test(inicio.cuerpo));

    var estado = await pedir('/api/estado');
    check('el estado informa las imágenes del disco y del repositorio',
      estado.estado === 200 && typeof estado.cuerpo.imagenesEnDisco === 'number' &&
      typeof estado.cuerpo.imagenesEnRepo === 'number');

    check('el estado informa el aviso del respaldo',
      typeof estado.cuerpo.obrasDesdeRespaldo === 'number' &&
      estado.cuerpo.obrasParaRespaldo === 10);

    check('las imágenes del repositorio se copian al disco al arrancar',
      estado.cuerpo.imagenesEnDisco >= estado.cuerpo.imagenesEnRepo &&
      estado.cuerpo.imagenesEnRepo > 0);

    var suelta = await pedir('/img/' + (await pedir('/api/obras')).cuerpo
      .map(function (o) { return (o.imagen || '').split('/').pop(); })
      .filter(Boolean)[0]);
    check('una imagen se sirve desde el disco', suelta.estado === 200);

    var fuente = require('fs').readFileSync(require('path').join(__dirname, '..', 'server.js'), 'utf8');
    check('cada obra nueva suma al contador del respaldo',
      /cuenta\.obras = \(cuenta\.obras \|\| 0\) \+ 1/.test(fuente) &&
      /OBRAS_PARA_RESPALDO/.test(fuente));
    check('descargar el respaldo pone el contador a cero',
      /base\.config\.respaldo = \{ obras: 0, avisado: false/.test(fuente));

    var obras = await pedir('/api/obras');
    check('/api/obras devuelve una lista', obras.estado === 200 && Array.isArray(obras.cuerpo));
    check('/api/obras no expone la ruta del HD',
      JSON.stringify(obras.cuerpo).indexOf('"imagenHD"') < 0);

    var sitio = await pedir('/api/sitio');
    check('/api/sitio devuelve el contenido con versión',
      sitio.estado === 200 && !!sitio.cuerpo.hero && !!sitio.cuerpo.version);

    var mapa = await pedir('/sitemap.xml');
    check('/sitemap.xml responde y lista fichas',
      mapa.estado === 200 && /<urlset/.test(mapa.cuerpo) && /pintura\.html\?id=/.test(mapa.cuerpo));

    var robots = await pedir('/robots.txt');
    check('/robots.txt responde y apunta al mapa', robots.estado === 200 && /Sitemap:/.test(robots.cuerpo));

    var codigo = await pedir('/server.js');
    check('el código del servidor no se sirve', codigo.estado === 404);
    var base = await pedir('/db.json');
    check('la base de datos no se sirve', base.estado === 404);
    var suelto = await pedir('/no-existe.js');
    check('un archivo que no existe da 404, no la portada', suelto.estado === 404);

    var proceso = await fetch(BASE + '/proceso.html', { redirect: 'manual' });
    check('la sección de proceso ya no es pública: manda al inicio',
      proceso.status === 302 && (proceso.headers.get('location') || '') === '/');

    var listaPublica = await pedir('/api/obras');
    check('la lista pública no trae ninguna obra en proceso',
      Array.isArray(listaPublica.cuerpo) &&
      listaPublica.cuerpo.every(function (o) { return o.estado !== 'proceso'; }));

    var admin = await pedir('/admin.html');
    check('el panel se sirve marcado como noindex', admin.estado === 200 && /noindex/.test(admin.cuerpo));

    var respaldo = await pedir('/api/respaldo');
    check('el respaldo completo exige sesión', respaldo.estado === 401);

    var guardar = await pedir('/api/sitio', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ hero: { nombre: 'Sin sesión' } })
    });
    check('guardar el sitio exige sesión', guardar.estado === 401);

    var config = await pedir('/api/config/idioma', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ valor: 'en' })
    });
    check('escribir la configuración exige sesión', config.estado === 401);

    var login = await pedir('/api/login', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ usuario: 'nadie', clave: 'mal' })
    });
    check('el login rechaza credenciales inventadas', login.estado === 401);

    var zoom = await pedir('/api/zoom/obra_exploradores_ruptura_natal');
    check('el HD no se entrega sin token', zoom.estado === 401 || zoom.estado === 403);
  } catch (e) {
    console.error('error en las pruebas del servidor:', e.message);
  } finally {
    hijo.kill();
  }

  ok.forEach(function (par) {
    console.log((par[1] ? '✅ ' : '❌ ') + par[0]);
  });
  var fallos = ok.filter(function (p) { return !p[1]; }).length;
  console.log('\n' + (ok.length - fallos) + '/' + ok.length + ' pruebas del servidor OK');
  process.exitCode = fallos ? 1 : 0;
})();
