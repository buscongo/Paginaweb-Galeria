# Respaldo unificado de imágenes — plan pendiente

Estado: **pasos 1 y 2 hechos** (inventario y botón «Descargar respaldo»).
Git y el disco de Render **no se tocan** hasta nueva autorización.

Meta de Andrés: tener **todo completo en Render** y **dos respaldos**: uno en GitHub
privado y otro en su PC.

## Lo que ya está verificado (2026-12-09)

- El **disco persistente de Render existe**: `img/cazado_1uvfl_thumb.jpg` (subida del
  2026-12-08 19:14) sobrevivió a seis despliegues y responde 200 con su `Last-Modified`.
- Inventario parcial, solo con lo que publica `/api/obras`:
  - 65 obras en producción
  - 280 rutas de imagen distintas
  - 146 están en el repositorio
  - **134 viven solo en el disco de Render**
- Falta contar los **HD privados** (no salen en la API pública) y las fotos de proceso.

## Dónde vive cada cosa

| Qué | Dónde | Si se pierde el disco |
|---|---|---|
| `DATA_DIR/db.json` (base viva, 65 obras) | disco de Render | arranca con la semilla del repo (52 obras) |
| `DATA_DIR/img/` (subidas) | disco de Render | 134+ rutas con imagen rota |
| `img/` del repositorio (146 archivos) | git | sigue funcionando (respaldo de origen) |

## Resultado del inventario (2026-12-09)

Medido contra producción, con el token público del visor para comprobar los HD:

| Categoría | Rutas | En el repositorio | Solo en el disco | Rotas |
|---|---|---|---|---|
| Portada, medium y detalles | 280 | 146 | 134 | 0 |
| HD privados (1 por obra) | 65 | — | — | 0 |

- **Nada falta ni está roto:** las 345 rutas responden 200.
- 62 obras públicas (3 quedaron ocultas por estar en proceso) y 65 con HD servible.

## Pasos

### 1. Inventario completo (autorizado)

- Sacar de la base **todas** las rutas: `imagen`, `imagenMedium`, `imagenHD`, `detalles`, proceso.
- Comparar contra el disco (`DATA_DIR/img`) y contra el repositorio (`git ls-files img`).
- Entregable: lista de faltantes por categoría y totales. Nada se modifica.

### 2. Botón «Descargar respaldo» (autorizado)

- Ruta de administrador `GET /api/respaldo` que arma un ZIP con `db.json` + todas las
  imágenes del disco (incluidos los HD).
- Botón en el panel, junto a «Exportar PDF».
- Entregable: un ZIP descargable con el catálogo y las imágenes completas; sirve para la
  copia en la PC y para subirla al repo privado de GitHub.

### 3. Consolidar en Render — HECHO (2026-12-12)

- Al arrancar, el servidor copia a `DATA_DIR/img` las imágenes del repositorio
  que falten (idempotente: compara tamaño y no reescribe).
- Producción: **793 archivos en disco** (303 del repositorio + 490 subidos) y
  `/api/estado` lo publica en cantidades.
- Cada imagen responde 200.

### 3b. Consolidar en Render (paso original)

- Copiar al disco los 146 archivos que hoy solo están en el repositorio, para que el
  disco sea la fuente única.
- Verificación: cada ruta responde 200 viniendo del disco (probar con `img/` del repo
  fuera de escena).

### 4. Sacar `img/` de git (requiere autorización)

- `git rm -r --cached img` + `.gitignore`, en un commit pequeño y aparte.
- Reversible: revertir ese commit devuelve las imágenes al instante.

### 5. `db.json` se queda en git

- 36 KB; es la semilla. Evita que un arranque con disco vacío deje el sitio sin nada.

### 6. Opcional: adelgazar `.git` (139 MB)

- `git filter-repo --path img --invert-paths` sobre un clon, con el respaldo ya hecho.
- Reescribe todos los hashes: exige `force-push` y volver a clonar.

## Checklist para retomar

- [x] Paso 1: inventario completo (incluye HD) con totales — 280 rutas + 65 HD, 0 rotas
- [x] Paso 2: `GET /api/respaldo` + botón «Descargar respaldo» en el panel (probado: 304 archivos, 53,8 MB)
- [ ] Respaldar el ZIP en la PC y subirlo al repo privado de GitHub
- [x] Paso 3: consolidado — 793 imágenes en el disco de Render
- [ ] Autorización para el paso 4 (sacar `img/` de git)
- [ ] Decidir si se hace el paso 6 (adelgazar historial)
