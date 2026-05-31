-- Tabla para guardar 1 personaje por persona.
-- La función la crea sola la primera vez, pero podés correr esto a mano
-- en el SQL Editor de Netlify/Neon si querés tenerla lista de antemano.

CREATE TABLE IF NOT EXISTS characters (
  person     TEXT PRIMARY KEY,                 -- nombre de la persona (la "llave")
  data       JSONB NOT NULL,                   -- el personaje completo (JSON)
  pin        TEXT,                             -- PIN opcional para proteger el slot
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
