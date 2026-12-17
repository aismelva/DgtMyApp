-- Esquema de D1 (SQLite) para el ranking de DgtMyApp. Se puede ejecutar varias veces.
-- Solo se guarda: apodo, hash del código secreto, cifras de progreso y registros de XP por día.
-- No hay correos, contraseñas ni datos personales.

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  nick TEXT NOT NULL,                  -- apodo tal como lo escribió la persona
  nick_key TEXT NOT NULL UNIQUE,       -- apodo normalizado (sin tildes, mayúsculas ni parecidos): evita suplantaciones
  code_hash TEXT NOT NULL UNIQUE,      -- SHA-256 del código secreto (el código en claro no se guarda)
  created INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  xp_base INTEGER NOT NULL DEFAULT 0,  -- XP que ya tenía en el dispositivo al unirse (solo para mostrar el nivel)
  xp_total INTEGER NOT NULL DEFAULT 0, -- XP aceptada por el servidor desde que se unió
  last_reported INTEGER,               -- último total de XP informado por la app
  streak INTEGER NOT NULL DEFAULT 0,
  best_streak INTEGER NOT NULL DEFAULT 0,
  last_active TEXT NOT NULL DEFAULT '',
  learned INTEGER NOT NULL DEFAULT 0,
  goal_days INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS xp_log (
  user_id TEXT NOT NULL,
  day TEXT NOT NULL,                   -- AAAA-MM-DD (UTC)
  xp INTEGER NOT NULL,
  PRIMARY KEY (user_id, day)
);

-- Contadores de límite de peticiones (se borran solos al caducar)
CREATE TABLE IF NOT EXISTS rl (
  k TEXT NOT NULL,
  win INTEGER NOT NULL,
  n INTEGER NOT NULL,
  exp INTEGER NOT NULL,
  PRIMARY KEY (k, win)
);

CREATE INDEX IF NOT EXISTS users_xp ON users (xp_total DESC);
CREATE INDEX IF NOT EXISTS xp_log_day ON xp_log (day);
