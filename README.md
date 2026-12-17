# DgtMyApp

PWA sin dependencias para practicar el teórico del permiso B (español): test por temas con práctica adaptativa, repaso de fallos, simulacro de 30 preguntas y aprendizaje visual con animaciones de maniobras.

> Material independiente. Las referencias se contrastaron con el BOE (ver `docs/revision-referencias.json`); 16 preguntas siguen pendientes y 125 son consejos sin norma directa. No equivale a los criterios oficiales de la DGT.

## Uso

```
npm run serve   # http://localhost:8000/v2/
npm test        # tests con node:test (Node 20+)
npm run version-cache   # recalcula la versión de cache del service worker
```

## Estructura

- `v2/` — app actual: `index.html`, `engine.js` (sesiones y pantalla), `learning.js` (cajas de repaso, XP, niveles, racha, liga, lección diaria), `mascot.js` (Turbo y Cono), `signs.js` + `signs/` (catálogo de 53 señales con los dibujos oficiales en SVG; códigos y nombres del catálogo oficial), `questions.js` (banco), `explanations.js` (por qué falla cada opción incorrecta), `visual.js` (escenas), `sw.js`, `manifest.json`.
- `motion.js` — trayectorias de vehículos y validador de colisiones/continuidad.
- `index.html` (raíz) — prototipo v1, conservado como referencia.
- `tests/` — integridad del banco, trayectorias y lógica del motor.
- `scripts/` — servidor local y versionado de cache.

Tras cambiar cualquier archivo servido, ejecuta `npm run version-cache` para que los usuarios reciban la nueva versión.

## Aprendizaje

- **Repetición espaciada:** cada pregunta tiene una caja (0-4); acertar la sube y fallar la devuelve a la 0. Repasos a 0/1/3/7/21 días. Una pregunta está *aprendida* con 3 aciertos seguidos en al menos 2 días distintos.
- **Lección de hoy:** 10 preguntas (vencidas, nuevas y del tema más débil). Un fallo reaparece unos puestos después (máx. 2 veces por sesión).
- **XP, niveles y rachas:** 10 XP por acierto (una vez al día por pregunta), +5 al recuperar una fallada, bonus por lección y simulacro. Cada nivel da un escudo de racha (máx. 2). La liga semanal compara con tu propio objetivo (sin servidor).
- **Registro:** últimos 500 intentos, opción elegida, confusiones frecuentes y estimación orientativa de aprobado (solo con ≥100 respuestas).
- **Ventajas:** simulacro difícil (nivel 2) y colores (niveles 3, 5, 7).
- Los datos viven en `localStorage` (clave `dgt-v2`, versión 3, migra la anterior).

## Ranking en la nube (opcional)

Registro sin correo (apodo + código secreto) y rankings semanal, global y de racha. Lo sirve un Worker de Cloudflare con D1: ver [docs/despliegue-cloudflare.md](docs/despliegue-cloudflare.md). Sin cuenta, la app funciona igual y sin conexión.

## Créditos de las imágenes de señales

Los dibujos de `v2/signs/` son los dibujos oficiales de las señales de circulación españolas, en SVG (48 de dominio público), descargados de Wikimedia Commons y **sin modificar**. El archivo de origen y la licencia de cada señal están en `docs/senales-origen.json`. Excepción: R-400a, R-400b, R-400c y R-500 (autor Gigillo83, licencia [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0)) y R-402 (autor Majafego, licencia [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0)). Se usan sin modificar y con atribución visible en la ficha de cada señal; esa licencia se aplica solo a esas cinco imágenes.
