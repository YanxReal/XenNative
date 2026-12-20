<p align="center">
  <img height="180" src="assets/mac-icon/xennative_icon_1024.png" alt="Icono de XenNative" />
</p>

<h1 align="center">XenNative</h1>

<p align="center"><strong>Un emulador de Xbox 360 hecho para Mac.</strong><br />
Metal nativo. Apple silicon. Una sola carpeta de datos.</p>

<p align="center">
  <a href="https://github.com/YanxReal/XenNative/releases/latest"><img alt="Última versión" src="https://img.shields.io/github/v/release/YanxReal/XenNative?display_name=tag&sort=semver" /></a>
  <a href="https://github.com/YanxReal/XenNative/actions/workflows/checks.yml"><img alt="Comprobaciones" src="https://github.com/YanxReal/XenNative/actions/workflows/checks.yml/badge.svg" /></a>
  <img alt="macOS 15+" src="https://img.shields.io/badge/macOS-15%2B-black?logo=apple&logoColor=white" />
  <img alt="Apple silicon" src="https://img.shields.io/badge/Apple%20silicon-arm64-blue" />
  <img alt="Metal" src="https://img.shields.io/badge/renderer-Metal-8A2BE2" />
  <a href="LICENSE"><img alt="Licencia: BSD-3-Clause" src="https://img.shields.io/badge/license-BSD--3--Clause-green" /></a>
  <a href="https://github.com/sponsors/YanxReal"><img alt="Patrocina a YanxReal" src="https://img.shields.io/badge/Patrocina-YanxReal-ea4aaa?logo=githubsponsors&logoColor=white" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <strong>Español</strong>
</p>

<p align="center">
  <a href="#visión-general">Visión general</a> •
  <a href="#características">Características</a> •
  <a href="#capturas">Capturas</a> •
  <a href="#requisitos">Requisitos</a> •
  <a href="#instalación">Instalación</a> •
  <a href="#primer-arranque">Primer arranque</a> •
  <a href="#compatibilidad-de-juegos">Compatibilidad</a> •
  <a href="#compilar-desde-el-código-fuente">Compilar</a> •
  <a href="#estructura-del-proyecto">Estructura</a> •
  <a href="#solución-de-problemas">Problemas</a> •
  <a href="#contribuir">Contribuir</a> •
  <a href="#apoyar-el-proyecto">Apoyar</a> •
  <a href="#créditos">Créditos</a>
</p>

---

## Visión general

XenNative lleva la emulación de Xbox 360 al Mac como fork no oficial de [Xenia Canary](https://github.com/xenia-canary/xenia-canary), con mejoras seleccionadas de [Xenia Edge](https://github.com/has207/xenia-edge) y una interfaz nativa para macOS. El núcleo del emulador es Xenia Canary; el trabajo de este proyecto consiste en que se sienta cómodo en macOS: un renderizador Metal, una aplicación de escritorio, un panel de estilo Xbox, configuración de mandos y un único hogar para tus archivos.

El reconocimiento por la investigación e ingeniería inversa del emulador corresponde a los colaboradores de Xenia, Xenia Canary y Xenia Edge. XenNative se centra en la parte específica de Mac de la experiencia.

> **Sin afiliación** con los proyectos Xenia, Microsoft ni Apple. Trae tus propios juegos.

Las notas de todas las versiones están recopiladas en [Historial de versiones](docs/release-history.md).

## Características

| | |
|---|---|
| **Renderizador Metal nativo** | Los juegos dibujan directamente con Metal en las GPU de Apple silicon. |
| **Escalado y nitidez** | AMD FSR, AMD CAS y Apple MetalFX escalan la imagen a tu ventana o pantalla. |
| **Resolución interna** | Renderiza por encima de la resolución nativa de Xbox 360, de 1x a 3x y más. |
| **Panel estilo Xbox** | Los ajustes viven en un panel inspirado en las pantallas de inicio y ajustes de Xbox One. Ábrelo sobre un juego con Guide, F6 o <kbd>⌘</kbd><kbd>,</kbd>; el juego se pausa mientras está abierto. |
| **Biblioteca de juegos** | La carpeta `games` dentro de tu carpeta de datos (por defecto `~/XenNative/games`) es el primer lugar donde busca XenNative. Añade tantas carpetas adicionales como quieras; cada título aparece con su icono, junto a los juegos que has jugado recientemente. |
| **Perfiles e imágenes de jugador** | Perfiles de jugador, tarjetas de jugador y la biblioteca original de imágenes de Xbox 360, que se ofrece como descarga en el primer arranque. |
| **Configuración de mandos en pantalla** | Asigna jugadores, reasigna botones sobre una imagen del mando y ajusta la vibración y las zonas muertas de los sticks. La mayoría de los mandos que macOS reconoce funcionan sin configuración adicional. |
| **System Link** | Juega partidas multijugador en red local entre Macs por Ethernet o Wi-Fi. Consulta la [lista de compatibilidad de System Link](docs/system_link_compatibility.md). |
| **Entrada de micrófono** | Usa un micrófono USB o el micrófono del Mac en juegos como *Rock Band*. |
| **Núcleos de rendimiento** | En Apple silicon, los hilos del juego se mantienen en los núcleos de rendimiento en lugar de quedar aparcados en los de eficiencia. |
| **Una sola carpeta de datos** | Partidas guardadas, instalaciones, cachés, capturas, ajustes, perfiles, mapeos de mandos y registros viven dentro de la carpeta de datos (`~/XenNative` por defecto). Las partidas, las instalaciones y las cachés están ligadas a esa carpeta y no se pueden redirigir a otro sitio. Cambia la carpeta en **Ajustes → Sistema → Carpeta de datos de XenNative**; XenNative copia todo a la nueva ubicación, la recuerda y después elimina la carpeta antigua. |

## Capturas

| Panel | Biblioteca |
|---|---|
| <img src="docs/images/dashboard.webp" width="640" alt="Panel de XenNative" /> | <img src="docs/images/library.webp" width="640" alt="Biblioteca de juegos de XenNative" /> |

| Ajustes | Configuración del mando |
|---|---|
| <img src="docs/images/settings.webp" width="640" alt="Ajustes de XenNative" /> | <img src="docs/images/controller.webp" width="640" alt="Configuración del mando de XenNative" /> |

Estas capturas proceden de los datos simulados del panel, así que no muestran la biblioteca ni el perfil de ninguna persona en concreto. Tienes más en [`docs/images/`](docs/images/).

## Requisitos

- **macOS 15 Sequoia o posterior.**
- Un Mac con **Apple silicon** (arm64).
- Unos **2–3 GB de memoria libre** mientras se ejecuta un juego.
- Un **mando** (la mayoría de los mandos que macOS reconoce funcionan).
- **Juegos de Xbox 360** de tu propiedad.

## Instalación

Descarga el último `.dmg` desde [Releases](https://github.com/YanxReal/XenNative/releases), ábrelo y arrastra **XenNative** a **Aplicaciones**.

Las compilaciones de release llevan firma ad-hoc y no están notarizadas, así que macOS puede bloquear el primer arranque. Abre **Ajustes del Sistema → Privacidad y seguridad**, pulsa **Abrir de todos modos** junto al aviso de XenNative y confirma. También puedes quitar la cuarentena desde Terminal y abrir la app:

```sh
xattr -dr com.apple.quarantine /Applications/XenNative.app
open /Applications/XenNative.app
```

## Primer arranque

No hace falta configurar nada. XenNative crea una única carpeta y guarda todo ahí:

```text
~/XenNative/
├── XenNative.config.toml    ajustes
├── gamecontrollerdb.txt     mapeos de botones de mandos
├── .data-folder             recuerda la ubicación seleccionada
├── saves/                   partidas guardadas por perfil y título
├── screenshots/             capturas con F12
├── logs/                    xenia.log y registros de fallos
├── content/                 contenido instalado y perfiles
├── games/                   carpeta predeterminada de la biblioteca
├── config/                  ajustes por juego
├── patches/                 parches de juegos
├── cache/ cache0/ cache1/ cache_host/
├── scratch/
├── title_icons/
└── dashboard_sounds/
```

Añade juegos desde **Mis juegos → Carpetas de juegos**, o cópialos en `~/XenNative/games`. La carpeta `games` se crea automáticamente y hace las veces de carpeta predeterminada de la biblioteca. Las demás carpetas son independientes: no necesitan ninguna configuración propia.

## Compatibilidad de juegos

Muchos juegos funcionan bien; otros todavía no arrancan. La [lista de compatibilidad](docs/compatibility.md) recoge los juegos que se prueban con regularidad, hasta dónde llega cada prueba automática y la tasa de fotogramas medida en un Mac mini M4, un M4 Pro, un M1 Max y un M5 Max. La [lista de compatibilidad de System Link](docs/system_link_compatibility.md) cubre los juegos probados entre Macs en una red local. La [lista comunitaria de Xenia](https://xenia-manager.github.io/compatibility) sigue la evolución de Xenia en conjunto; los resultados en Mac pueden variar.

## Compilar desde el código fuente

XenNative se compila en macOS para Apple silicon (arm64). Todos los requisitos y opciones están en [Compilar XenNative](docs/building.md), y [Publicar XenNative](docs/releasing.md) explica la firma y la notarización.

Lo que necesitas:

- Un Mac con **Apple silicon** y **macOS 15 o posterior**.
- **Xcode**, no solo las Command Line Tools. Si falta el toolchain de Metal, instálalo con `xcodebuild -downloadComponent MetalToolchain`.
- Paquetes de Homebrew: `brew install cmake ninja python pnpm`.
- **Node.js 22.18 o posterior** y **pnpm 12 o posterior**, necesarios solo para trabajar en el panel; el panel ya compilado está incluido en el repositorio.

```sh
git clone --recursive https://github.com/YanxReal/XenNative.git
cd XenNative

make setup        # descarga submódulos e instala las dependencias pnpm del panel
make configure    # configura el preset arm64 de CMake con Metal activado
make build        # compila build/bin/macOS/Release/XenNative
make package      # genera build/dist/XenNative.app y build/dist/XenNative.dmg
```

Para compilar directamente con CMake, usa el mismo preset:

```sh
cmake --preset default
cmake --build build --config Release --target xenia-app
```

El preset predeterminado fija `CMAKE_OSX_ARCHITECTURES=arm64`, la compilación genera `build/version.h` y el empaquetado comprueba que todos los binarios incluidos sean arm64 y escribe `build/dist/XenNative.app` y `build/dist/XenNative.dmg`.

Objetivos útiles:

```sh
make help                 # lista todos los objetivos y variables
make run                  # ejecuta la app compilada
make run GAME=/ruta/al/juego.iso
make frontend             # regenera el panel en blades_ui/dist
make check                # tipos, i18n, tokens de diseño y archivos generados
make test                 # pruebas unitarias y de interfaz del panel
make tokens               # regenera los tokens CSS desde design/tokens.json
make docs-check           # comprueba los enlaces de la documentación
make release VERSION=1.0.0  # paquete con versión (ad-hoc por defecto)
make release VERSION=1.0.0 NOTARIZE=1   # Developer ID + notarización, requiere .env
make relocate             # actualiza las rutas de build/ tras mover el repositorio
make reconfigure          # borra build/ y lo configura de nuevo desde cero
make clean                # elimina build/
```

La primera compilación nativa también compila `dxilconv`, el conversor de shaders, así que tardará un poco; las siguientes solo recompilan lo que haya cambiado. Si mueves o cambias de nombre la carpeta del repositorio, ejecuta `make relocate` para conservar los objetos de compilación en lugar de empezar de cero.

## Estructura del proyecto

```text
.
├── src/xenia/                 núcleo del emulador (CPU, GPU, kernel, VFS, HID)
│   ├── app/                   app de macOS, host del panel, biblioteca
│   │   ├── blades_ui/         host del panel React/TypeScript (dist se versiona)
│   │   └── testing/           pruebas de la app
│   ├── gpu/metal/             renderizador Metal
│   └── ui/                    ventanas, entrada y ventana de macOS
├── bridge/                    puente nativo tipado (native.ts)
├── UI-1x/x1/                  pantallas e interfaz del panel
├── controller/                pantalla de mandos (mando 3D y botones)
├── design/                    tokens.json y recursos originales
├── docs/                      documentación de usuario, compilación, compatibilidad y versiones
│   ├── acknowledgements/      textos de licencias de terceros y manifiesto
│   ├── game_configs/          ajustes por juego incluidos
│   ├── game_patches/          parches de juegos incluidos
│   ├── images/                capturas del README
│   └── releases/              notas de versión
├── tools/
│   ├── build/                 CMake, empaquetado, iconos, versión
│   ├── design/                generador de tokens de diseño
│   ├── diagnostics/           recopilador para informes de problemas
│   └── docs/                  comprobador de enlaces de documentación
├── third_party/               submódulos
├── assets/mac-icon/           fuentes del icono
├── Makefile                   tareas habituales
└── CMakeLists.txt             compilación nativa
```

El panel es una app React en `src/xenia/app/blades_ui`; sus pantallas viven en `UI-1x/x1/`, la pantalla de mandos en `controller/` y su puente en `bridge/native.ts`. Su salida compilada (`dist/`) se versiona porque la app nativa la incrusta; reconstrúyela con `make frontend` y haz commit del resultado junto con el cambio de fuente. Los tokens de diseño se editan en `design/tokens.json`; regenera `src/xenia/app/blades_ui/src/styles/design-tokens.css` con `make tokens`.

## Solución de problemas

Consulta [Solución de problemas](docs/troubleshooting.md) para juegos que no arrancan, problemas gráficos, juegos lentos y qué incluir en un informe. Para informar de un fallo, abre una incidencia con la versión, la versión de macOS, el modelo de Mac, el renderizador y el registro de `~/XenNative/logs/xenia.log`.

El recopilador de diagnóstico empaqueta el registro, una traza y la información del sistema:

```sh
tools/diagnostics/collect_xennative_diagnostics.sh <escenario> "/ruta/al/juego"
```

## Contribuir

Las contribuciones son bienvenidas. Lee antes [CONTRIBUTING.md](CONTRIBUTING.md). En resumen:

- Mantén la app de Mac compilable y las comprobaciones del panel en verde.
- Ejecuta `make check` y `make test` antes de abrir un pull request.
- No añadas identificadores de juegos fijos a la interfaz ni al emulador.
- Conserva el modelo de datos `~/XenNative`.
- Informa de los problemas de seguridad en privado como se describe en [SECURITY.md](SECURITY.md).
- Ayuda a probar versiones con la [guía de pruebas](docs/testing.md) y pide aparecer en [CONTRIBUTORS.md](CONTRIBUTORS.md) (se muestra en **Acerca de XenNative**). Los colaboradores, testers y patrocinadores tienen prioridad al revisar ideas, correcciones, nuevas funciones y reportes de errores.

## Apoyar el proyecto

XenNative es un proyecto independiente, sin anuncios, cuentas obligatorias ni versión de pago. El patrocinio es opcional y ayuda a cubrir el desarrollo, las pruebas y la infraestructura de publicación. Los patrocinadores pueden desbloquear un icono de aplicación opcional para patrocinadores y una tarjeta de agradecimiento dentro de la app iniciando sesión con GitHub Sponsors o Patreon.

- [GitHub Sponsors](https://github.com/sponsors/YanxReal) — mensual o único
- [Patreon](https://www.patreon.com/YanxReal)

Los beneficios dependen del nivel de suscripción que elijas en GitHub Sponsors o Patreon; algunos niveles pueden incluir beneficios adicionales que no se describen aquí.

Los patrocinadores pueden pedir aparecer en [`sponsors.md`](sponsors.md), que se muestra en **Acerca de XenNative** y en las notas de versión. Para solicitar aparecer, abre una incidencia o escribe a [@YanxReal](https://github.com/YanxReal) con el nombre o usuario de GitHub con el que quieres aparecer.

Todo se distribuye en una sola build pública con actualizaciones automáticas normales para todos. Abre **Ajustes → Patrocinadores**, inicia sesión con GitHub o Patreon en tu navegador predeterminado y XenNative comprobará si tienes una membresía activa; la sesión se guarda cifrada. Mientras la membresía esté verificada como activa, la app usa el icono alternativo de patrocinador y muestra la tarjeta de agradecimiento en lugar de la tarjeta de apoyo habitual. Tanto GitHub Sponsors como Patreon funcionan así.

¿Prefieres ayudar de otra forma? Dale una estrella al repositorio, informa de un fallo o prueba un juego. La tarjeta de apoyo también aparece en **Ajustes**, en **Ajustes → Acerca de XenNative** y en el panel **Acerca de XenNative** de la app. Las compilaciones de desarrollo agradecen a los testers, y los patrocinadores verificados ven en su lugar la tarjeta de agradecimiento para patrocinadores, en todos los idiomas de la interfaz.

## Créditos

- [Xenia](https://github.com/xenia-project/xenia) y
  [Xenia Canary](https://github.com/xenia-canary/xenia-canary) — el emulador
  sobre el que se construye este proyecto.
- [Xenia Edge](https://github.com/has207/xenia-edge) — correcciones e ideas.
- [macXenos](https://github.com/bourbonicfisky/macXenos) — el port de Mac del
  que partió este proyecto.
- [YanxReal](https://github.com/YanxReal) — desarrollo de XenNative, diseño de
  la interfaz del panel e icono de la aplicación.
- Las librerías de terceros y sus licencias están en la app, en
  **Sistema → Acerca de → Agradecimientos**; los textos están en
  [docs/acknowledgements](docs/acknowledgements/).

## Licencia

XenNative se publica bajo la licencia BSD 3-Clause heredada de Xenia. El aviso de copyright original de Ben Vanik se conserva tal como exige la licencia; los cambios propios de XenNative son copyright de YanxReal y los colaboradores de XenNative. Consulta [LICENSE](LICENSE).

## Aviso

XenNative no está afiliado con los proyectos Xenia, Microsoft ni Apple.

Este proyecto existe para investigar, experimentar y aprender sobre emulación.
**No sirve para facilitar actividades ilegales.** Usa tus propios juegos. Toda
la información procede de ingeniería inversa de hardware y juegos comprados
legalmente, y de material disponible públicamente.
