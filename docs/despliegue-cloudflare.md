# Despliegue en Cloudflare (app + ranking)

Un solo **Worker** publica la app (`dist/`) y la API del ranking (`/api/*`). Los datos van en **D1** (SQLite de Cloudflare).
No hace falta instalar dependencias del proyecto: Wrangler se ejecuta con `npx`.

## Qué se guarda
Solo: apodo, hash SHA-256 del código secreto, nivel/XP/racha, y la XP ganada por día. **Sin correo, contraseña ni datos personales.**
El código secreto en claro no se guarda nunca; si alguien lo pierde, no se puede recuperar (solo crear otra cuenta).
La IP se usa unos minutos para limitar peticiones, y se guarda solo un hash que cambia cada día.

## Pasos (una sola vez)
Necesitas una cuenta de Cloudflare (el plan gratuito basta) y Node 24 o superior.

```powershell
npx wrangler login
npx wrangler d1 create dgtmyapp
```
El segundo comando imprime un `database_id`. Pégalo en `wrangler.toml`, en `database_id`.

```powershell
npx wrangler d1 execute dgtmyapp --remote --file=worker/schema.sql
npm run deploy
```
`npm run deploy` regenera la versión de caché, prepara `dist/` y publica. Wrangler muestra la URL final (`https://dgtmyapp.<tu-subdominio>.workers.dev/`).
Cada vez que cambies algo de la app, vuelve a ejecutar solo `npm run deploy`.

## Probarlo en local antes de subirlo
```powershell
npm run dev:cloud
```
Abre `http://localhost:8138/v2/`. Usa el mismo Worker con una base SQLite local en `.wrangler/dev-cloud.sqlite` (se puede borrar cuando quieras).

## Dominio propio
En el panel de Cloudflare: Workers & Pages → `dgtmyapp` → Settings → Domains & Routes → Add → Custom domain.
La PWA exige HTTPS, y Cloudflare lo da automáticamente.

## Cómo se evitan las trampas (y hasta dónde llega)
- La app informa de su XP total; el servidor **solo acepta las subidas** y con un máximo de **1200 XP por persona y día**.
- La XP que ya tenías antes de crear la cuenta **no puntúa** en el ranking (solo se usa para mostrar el nivel).
- La racha del ranking la calcula el servidor (días con XP aceptada), no la app.
- Límites de peticiones por IP (5 altas/hora, 30 entradas/hora) y por cuenta (240 sincronizaciones/hora).
- Apodos: 3–16 letras/números/`_`/`-`; se bloquean reservados (`admin`, `dgt`…), una lista corta de insultos y apodos parecidos a otro ya usado (`Pedro`, `P3dro`, `pédro`).

Esto frena el abuso fácil, **no es a prueba de tramposos decididos**: alguien con conocimientos puede enviar al servidor los datos que quiera dentro del tope diario. Si el ranking se vuelve importante, el siguiente paso sería que el servidor valide cada respuesta.

## Moderación
Desde la terminal, contra la base real (`--remote`):
```powershell
# Ver los usuarios más recientes
npx wrangler d1 execute dgtmyapp --remote --command "SELECT id, nick, xp_total, created FROM users ORDER BY created DESC LIMIT 20"
# Renombrar un apodo ofensivo (cambia también nick_key)
npx wrangler d1 execute dgtmyapp --remote --command "UPDATE users SET nick='Jugador123', nick_key='jugador123' WHERE nick='ApodoMalo'"
# Borrar una cuenta
npx wrangler d1 execute dgtmyapp --remote --command "DELETE FROM xp_log WHERE user_id=(SELECT id FROM users WHERE nick='ApodoMalo'); DELETE FROM users WHERE nick='ApodoMalo'"
```
La lista de palabras bloqueadas está en `worker/index.mjs` (`BLOCKED`).

## Copias de seguridad
```powershell
npx wrangler d1 export dgtmyapp --remote --output=copia.sql
```

## Qué está y qué no está probado
- La lógica del Worker y del cliente se prueba en `npm test` contra un adaptador de D1 sobre `node:sqlite`, no contra Cloudflare real.
- Todavía **no se ha desplegado** en Cloudflare real: el primer despliegue es la primera prueba contra D1 de verdad.
