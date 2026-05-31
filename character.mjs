// API de personajes — Night City 2099 / LEGADO
// Guarda 1 personaje por persona en Netlify Database (Postgres sobre Neon).
//
// Endpoints (misma URL, según el método):
//   GET  /.netlify/functions/character            -> lista todos (resumen + data)
//   GET  /.netlify/functions/character?person=V   -> trae el personaje de "V"
//   POST /.netlify/functions/character            -> guarda/actualiza { person, data, pin? }
//
// El PIN es opcional. Si un slot fue guardado con PIN, hace falta ese mismo
// PIN para sobrescribirlo. Si se guardó sin PIN, cualquiera puede actualizarlo.

import { neon } from "@netlify/neon";

// neon() lee automáticamente la variable de entorno NETLIFY_DATABASE_URL
const sql = neon();

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

export default async (req) => {
  try {
    // Asegura que la tabla exista (barato; corre una vez y luego es no-op).
    await sql`
      CREATE TABLE IF NOT EXISTS characters (
        person     TEXT PRIMARY KEY,
        data       JSONB NOT NULL,
        pin        TEXT,
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      )`;

    const url = new URL(req.url);

    if (req.method === "GET") {
      const person = url.searchParams.get("person");
      if (person) {
        const rows = await sql`
          SELECT person, data, updated_at
          FROM characters WHERE person = ${person}`;
        return json(rows[0] || null);
      }
      const rows = await sql`
        SELECT person, data, updated_at
        FROM characters ORDER BY updated_at DESC`;
      return json(rows);
    }

    if (req.method === "POST") {
      const body = await req.json().catch(() => null);
      if (!body) return json({ error: "JSON inválido" }, 400);

      const person = (body.person || "").toString().trim();
      if (!person) return json({ error: "Falta el nombre de la persona" }, 400);
      if (body.data == null) return json({ error: "Falta data del personaje" }, 400);

      const pin = body.pin == null ? "" : body.pin.toString().trim();

      // Si ya existe y tiene PIN, exigir el PIN correcto.
      const existing = await sql`SELECT pin FROM characters WHERE person = ${person}`;
      if (existing.length && existing[0].pin) {
        if (pin !== existing[0].pin) {
          return json({ error: "PIN incorrecto para este nombre" }, 403);
        }
      }

      // Upsert. Si no mandan PIN nuevo, se conserva el que hubiera.
      await sql`
        INSERT INTO characters (person, data, pin, updated_at)
        VALUES (${person}, ${JSON.stringify(body.data)}::jsonb, ${pin || null}, now())
        ON CONFLICT (person) DO UPDATE
          SET data       = EXCLUDED.data,
              pin        = COALESCE(${pin || null}, characters.pin),
              updated_at = now()`;

      return json({ ok: true, person });
    }

    return json({ error: "Método no permitido" }, 405);
  } catch (e) {
    return json({ error: String((e && e.message) || e) }, 500);
  }
};
