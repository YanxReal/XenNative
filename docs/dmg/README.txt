XenNative — Installation / Instalación
======================================

English
-------

Requirements: an Apple silicon Mac (M1 or later) running macOS 15 Sequoia or
later.

1. Drag XenNative.app to the Applications folder (the shortcut in this window).
2. Open XenNative from Applications.
3. XenNative is ad-hoc signed and not notarized yet, so macOS Gatekeeper may
   block the first launch. Use either option:

   Option A (recommended):
   Open System Settings > Privacy & Security, scroll to Security, click
   "Open Anyway" next to the XenNative notice, then confirm "Open".

   Option B (Terminal):
   Run these commands to remove the quarantine flag and open the app:

       xattr -dr com.apple.quarantine /Applications/XenNative.app
       open /Applications/XenNative.app

   If macOS still says the app is damaged, clear all extended attributes:

       xattr -cr /Applications/XenNative.app
       open /Applications/XenNative.app

Logs: ~/XenNative/logs/xenia.log
Help: https://github.com/YanxReal/XenNative/blob/main/docs/troubleshooting.md
Testing and contributing:
https://github.com/YanxReal/XenNative/blob/main/docs/testing.md


Español
--------

Requisitos: un Mac con Apple silicon (M1 o posterior) y macOS 15 Sequoia o
posterior.

1. Arrastra XenNative.app a la carpeta Aplicaciones (el acceso directo de esta
   ventana).
2. Abre XenNative desde Aplicaciones.
3. XenNative está firmada ad-hoc y aún no está notarizada, así que Gatekeeper
   puede bloquear el primer arranque. Usa cualquiera de estas opciones:

   Opción A (recomendada):
   Abre Ajustes del Sistema > Privacidad y seguridad, baja hasta Seguridad,
   pulsa "Abrir igualmente" junto al aviso de XenNative y confirma "Abrir".

   Opción B (Terminal):
   Ejecuta estos comandos para quitar la cuarentena y abrir la app:

       xattr -dr com.apple.quarantine /Applications/XenNative.app
       open /Applications/XenNative.app

   Si macOS sigue diciendo que la app está dañada, borra todos los atributos
   extendidos:

       xattr -cr /Applications/XenNative.app
       open /Applications/XenNative.app

Registros: ~/XenNative/logs/xenia.log
Ayuda: https://github.com/YanxReal/XenNative/blob/main/docs/troubleshooting.md
Pruebas y contribución:
https://github.com/YanxReal/XenNative/blob/main/docs/testing.md
