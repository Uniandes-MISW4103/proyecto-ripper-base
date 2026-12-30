# Proyecto Base: Pruebas de Reconocimiento con un GUI Ripper (Playwright)

Un _GUI ripper_ explora automáticamente la interfaz gráfica de una aplicación web y construye un
modelo de ella: un grafo cuyos nodos son los **estados** de la interfaz (lo que el usuario ve) y cuyas
aristas son las **acciones** que llevan de un estado a otro (seguir un enlace, hacer clic en un botón,
llenar y enviar un formulario, elegir una opción). Es una técnica de reconocimiento: descubre la
estructura de la aplicación y errores evidentes sin escribir casos de prueba.

Este ripper explora de forma **sistemática** (en anchura) cada acción de cada estado, incluidos los
estados a los que se llega sin cambiar de URL (diálogos, paneles, mensajes). Es **reproducible** con
una semilla, **guarda su avance** después de cada acción para continuar una exploración detenida, y
asocia cada falla (errores de JavaScript, de consola o HTTP) a la acción que la produjo.

Usa [Playwright](https://playwright.dev) como librería y se inspira en
[TheSoftwareDesignLab/RIPuppetCoursera](https://github.com/TheSoftwareDesignLab/RIPuppetCoursera).

## Requisitos

- Node.js 24 (`lts/krypton`). El módulo incluye un `.nvmrc`, por lo que pueden usar `nvm use`.
- npm (incluido con Node.js).
- Navegador: `prepare` descarga Chromium para Playwright. Si configuran Firefox o WebKit, instálenlos
  con `npx playwright install firefox webkit`.

## Instalación

Desde la **raíz del repositorio** del proyecto:

```bash
npm run ripper:install
npm run ripper:prepare
```

> [!IMPORTANT]
> Instalen siempre desde la raíz. `ripper:install` deja las dependencias del módulo en su propia
> carpeta `node_modules`, aisladas de los demás módulos. Un `npm install` dentro de la carpeta del
> módulo instala en la raíz del repositorio y modifica el `package-lock.json` raíz sin ese aislamiento.

## Ejecución

| Acción | Desde la raíz | Desde `reconocimiento/misw-4103-ripper` |
|---|---|---|
| Iniciar una exploración (según `config.json`) | `npm run ripper:test` | `npm test` |
| Iniciar una exploración viendo el navegador | `npm run ripper:ui` | `npm run test:ui` |
| Continuar la última exploración sin terminar | `npm run ripper:resume` | `npm run resume` |
| Continuar una exploración específica | — | `npm run resume -- <ejecución>` |
| Explorar con otra semilla | — | `npm test -- --seed <n>` |

`ripper:ui` define `HEADLESS=false`, que tiene prioridad sobre el campo `headless` de `config.json`.
`<ejecución>` es el nombre de la carpeta de la ejecución en `results/`. `--seed <n>` reemplaza la
semilla de `config.json` en esa ejecución; una ejecución solo se continúa con su propia semilla.

## Estructura

```plaintext
misw-4103-ripper/
├── .nvmrc
├── package.json
├── abp.cjs            # lee la configuración de la aplicación bajo pruebas (.env y .env.sesion)
├── config.json        # parámetros de la exploración
├── semillas.json      # la semilla de cada integrante
├── hooks.js           # preparación de la aplicación (inicio de sesión) y exclusiones propias
├── src/               # el ripper
└── test/              # pruebas del ripper (npm run test:engine)
```

`config.json` y `hooks.js` son los archivos que se adaptan a la aplicación bajo pruebas. Los
archivos de `src/` son el ripper; si los modifican, documenten el cambio en
[Cambios al código base](#cambios-al-código-base).

## Configuración

`config.json` (todos los campos son opcionales; un campo desconocido o un valor inválido detiene la
ejecución con un mensaje que lo indica):

| Campo | Descripción | Valor por defecto |
|---|---|---|
| `url` | Página inicial de la exploración: una URL, o una ruta de la ABP que empieza con `/` (por ejemplo, `/ghost/#/dashboard`), que el ripper completa con `ABP_URL` del `.env`. | `https://angular-6-registration-login-example.stackblitz.io` (demo en StackBlitz) |
| `seed` | Semilla: fija el orden en que se exploran las acciones de cada estado y los valores que se escriben en los campos. | `4103` |
| `browser` | `chromium`, `firefox` o `webkit`. | `chromium` |
| `headless` | Ejecutar sin ventana del navegador. | `true` |
| `viewport` | Tamaño de la ventana: `{ "width": …, "height": … }`. | `1280` × `720` |
| `maxDepth` | Profundidad máxima: cantidad de acciones desde la página inicial. Los estados a esa profundidad se registran, pero sus acciones no se exploran. | `2` |
| `maxActions` | Acciones que ejecuta cada sesión (`test` o `resume`) antes de detenerse. | `200` |
| `maxStates` | La exploración se detiene al llegar a esta cantidad de estados. | `50` |
| `maxDurationSeconds` | Duración máxima de cada sesión, en segundos (`0` = sin límite). | `0` |
| `settleMs` | Tiempo sin cambios en la página que se espera después de cada acción. | `500` |
| `actionTimeoutMs`, `navigationTimeoutMs` | Tiempo máximo de cada acción y de cada navegación. | `5000`, `15000` |
| `scope` | Prefijos de URL que el ripper puede visitar, también como rutas de la ABP (por ejemplo, `/ghost/`). Los enlaces fuera del alcance no se siguen y las navegaciones hacia afuera se bloquean. | el origen de `url` |
| `exclude` | Textos que, si aparecen en el texto, el enlace o el selector de un elemento, impiden actuar sobre él (sin distinguir mayúsculas). | `["signout", "sign out", "logout", "log out"]` |
| `fingerprint.ignore` | Selectores CSS de regiones que no cuentan para identificar un estado (por ejemplo, un contador o una lista de notificaciones). | `[]` |
| `fingerprint.includeQuery` | Si la consulta de la URL (`?…`) distingue estados. | `false` |
| `values` | Valores fijos para los campos, por `id`, `name` o etiqueta del campo. Los demás campos se llenan con datos de [Faker](https://fakerjs.dev) según su tipo. | `{}` |

## Explorar la ABP

La URL de la aplicación bajo pruebas (ABP) está en el archivo `.env` de la raíz del repositorio, y
su administrador, en `.env.sesion`, los mismos que usa `npm run abp:up` para desplegar Ghost;
`abp.cjs` los lee. Las variables disponibles son `ABP_URL`, `ABP_RC_URL`, `ABP_ADMIN_NAME`,
`ABP_ADMIN_EMAIL` y `ABP_ADMIN_PASSWORD`. Una variable de entorno con el mismo nombre tiene
prioridad sobre esos archivos; fuera de un repositorio del proyecto (sin `.env` ni `.env.sesion`) se
usan los valores por defecto de `abp.cjs`. El ripper las entrega a `hooks.js` en `abp` (por ejemplo,
`abp.ABP_ADMIN_EMAIL`), sin copiarlas en el módulo.

Las llaves propias del equipo (por ejemplo, `DIN_KEY` y `ALE_SEED`, de la generación de datos) van
en `.env.secrets`, en la raíz del repositorio: no se versiona, y `abp.cjs` lo carga en las variables
de entorno si existe.

Para explorar Ghost:

1. Levanten la ABP desde la raíz (`npm run abp:up`) y escriban en `url` la **ruta** de la página de la
   ABP que quieren explorar, por ejemplo `"url": "/ghost/#/dashboard"`, y en `scope` las rutas que el
   ripper puede visitar, por ejemplo `"scope": ["/ghost/"]`. El ripper las completa con `ABP_URL` del
   `.env`: no escriban la URL de la ABP (`http://localhost:2368`) en `config.json` ni en otro archivo.
2. Para explorar el panel de administración, inicien sesión en la función `beforeExploring(page, {
   abp })` de `hooks.js`, con `abp.ABP_URL`, `abp.ABP_ADMIN_EMAIL` y `abp.ABP_ADMIN_PASSWORD`. El
   ripper la ejecuta en cada contexto nuevo del navegador antes de abrir `url`: al empezar y cada vez
   que necesita un contexto limpio para restaurar un estado.
3. Revisen `exclude`: además de cerrar sesión, excluyan las acciones que destruyen los datos que la
   exploración necesita (por ejemplo, borrar todo el contenido), las que la sacan del panel y las que
   cambian preferencias que la ABP guarda (por ejemplo, ocultar el menú lateral): después de ellas,
   los estados anteriores ya no se pueden restaurar. También pueden excluir acciones con la función
   `isExcluded(action)` de `hooks.js`.

`values` sirve para llenar con valores fijos los campos que el ripper encuentre al explorar (por
ejemplo, un formulario de búsqueda).

## Cómo explora

El ripper parte de `url` (el estado `s0`) y, en cada estado, registra sus **acciones**: enlaces dentro
del alcance, botones, casillas, hasta cinco opciones por lista desplegable, cada campo de texto fuera
de un formulario y cada formulario como una sola acción (llenar sus campos y enviarlo). Si hay un
diálogo abierto, solo considera los elementos del diálogo.

Ejecuta las acciones pendientes en anchura (primero las del estado inicial, luego las de
profundidad 1, y así sucesivamente), en un orden que depende de la semilla. Antes de cada acción
lleva el navegador a su estado; si no está en él, lo **restaura** abriendo `url` y repitiendo el
camino con el que lo descubrió. Después de la acción espera a que la página deje de cambiar,
identifica el estado resultante, registra el evento y guarda el avance. Los estados nuevos por
debajo de `maxDepth` agregan sus acciones a las pendientes.

Un **estado** se identifica por la ruta de la página (sin la consulta), los elementos interactivos
visibles (sin su texto ni los identificadores que el framework genera), los títulos principales, el
diálogo abierto y la presencia de alertas; una lista que crece no crea un estado nuevo. Resultados
de un evento: `new-state`, `known-state`, `same-state`, `external` (intentó salir del alcance) y
`error` (la acción no se pudo ejecutar). Un estado que no se puede restaurar se marca como no
restaurable y sus acciones pendientes se omiten.

### Fallas que detecta

| Tipo | Qué es |
|---|---|
| `pageerror` | Excepción de JavaScript no controlada en la página. |
| `console` | Mensaje de error en la consola del navegador. |
| `http` | Respuesta 4xx o 5xx de una URL dentro del alcance. |
| `requestfailed` | Petición dentro del alcance que no obtuvo respuesta. |
| `crash` | La página dejó de responder. |

Los diálogos del navegador (`alert`, `confirm`) se cierran con "Cancelar" y quedan registrados en el
evento.

## Semillas y reproducibilidad

La semilla determina el orden de exploración y los datos que se escriben. Dos ejecuciones con la
misma semilla y los mismos parámetros recorren la misma secuencia de eventos, siempre que la ABP
empiece con los mismos datos: antes de comparar ejecuciones, restauren la ABP con
`npm run abp:reset`, porque la exploración crea y modifica contenido. Con presupuestos, semillas
distintas exploran partes distintas de la aplicación.

La secuencia de eventos de una ejecución está en `results.events` de su `summary.json`.

### Semillas del equipo

`semillas.json` tiene una semilla por integrante, cada una con su nombre:

```json
[
  { "semilla": 4103, "integrante": "Laura Gómez" },
  { "semilla": 11, "integrante": "Andrés Pérez" }
]
```

Para explorar con una de ellas, desde la carpeta del módulo: `npm test -- --seed 11`. La ejecución
registra la semilla en `config.seed` de su `summary.json`.

## Cambios al código base

Cada archivo del módulo que agreguen, modifiquen o eliminen respecto al código base va en esta tabla,
con qué cambiaron y su propósito. `README.md` y `semillas.json` no se listan.

| Archivo | Cambio | Propósito |
|---|---|---|
| | | |

## Presupuestos y continuación

Cada sesión se detiene al ejecutar `maxActions` acciones, al cumplir `maxDurationSeconds` o al llegar
a `maxStates` estados, y también con Ctrl+C (el ripper termina la acción en curso y guarda el
avance). Para continuar:

```bash
npm run ripper:resume
```

Una ejecución continuada produce los mismos eventos que una ejecución sin interrupciones con los
mismos parámetros. Entre sesiones pueden cambiar los presupuestos, los tiempos y `headless`; si
cambian `url`, `seed`, `browser`, `viewport`, `maxDepth`, `scope`, `exclude`, `fingerprint` o
`values`, el ripper no continúa la ejecución e indica qué campo cambió.

## Ejemplo incluido

`config.json` explora el demo de StackBlitz con `maxDepth` 2: pasa la página "Run this project" y
descubre la página de inicio de sesión, la de registro y el inicio de sesión fallido (cuatro estados,
unos 30 segundos). Los resultados quedan en `results/<fecha>/`.

## Resultados y reporte

Cada ejecución crea `results/<fecha>/` (en el `.gitignore`) con:

- `report.html`: reporte con el grafo de estados (se puede desplazar y ampliar), el detalle de cada
  estado (captura, URL, profundidad y cómo llegar a él), cada evento (captura del elemento antes de
  la acción, fallas y pasos para reproducirlo), la tabla de fallas y la de eventos. Se abre
  directamente desde el explorador de archivos, sin servidor ni conexión a Internet.
- `summary.json`: la configuración, el ambiente, las sesiones, los estados, la secuencia ordenada de
  eventos y las fallas.
- `checkpoint.json`: el avance guardado, que usa `ripper:resume`.
- `screenshots/`: una captura por estado (`s<n>.png`) y una del elemento de cada evento antes de la
  acción (`e<n>.png`).

Códigos de salida: `0` si la exploración terminó o se detuvo por un presupuesto, `1` si la
configuración o la preparación (`beforeExploring`, la página inicial) fallaron, `2` si se interrumpió.

## Solución de problemas

- **`Executable doesn't exist at …`**: falta el navegador; ejecuten `npm run ripper:prepare`.
- **`Campo desconocido en config.json`**, **`config.json: "…" debe ser …`** o **`config.json cambió
  en …`**: corrijan o restauren el campo indicado (o inicien una ejecución nueva).
- **Muchos estados no restaurables**: la exploración cambió los datos que el camino necesita; usen
  `npm run abp:reset`, excluyan las acciones que borran datos o usen `fingerprint.ignore` para las
  regiones que cambian.
- **La exploración termina en la página de inicio de sesión**: revisen `beforeExploring` y que
  `exclude` incluya la acción de cerrar sesión de la ABP.
- **Advertencia `EBADENGINE`**: están usando una versión de Node.js anterior a la 24.

## Referencias

- [Playwright como librería](https://playwright.dev/docs/library)
- [RIPuppetCoursera](https://github.com/TheSoftwareDesignLab/RIPuppetCoursera)
