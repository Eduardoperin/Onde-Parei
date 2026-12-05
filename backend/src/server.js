import "dotenv/config";
import cors from "cors";
import express from "express";
import { all, get, initDb, run } from "./db.js";

const app = express();
const PORT = Number(process.env.PORT || 3001);
const API_KEY = process.env.API_KEY || "onde-parei-chave-123";

app.use(cors());
app.use(express.json({ limit: "6mb" }));

// Middleware simples de autenticação
function requireAuth(req, res, next) {
  const headerKey = req.header("x-api-key");
  const authHeader = req.header("authorization");
  const bearerToken = authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
  const provided = headerKey || bearerToken;

  if (!provided || provided !== API_KEY) {
    return res.status(401).json({ error: "Não autorizado: chave de acesso inválida" });
  }
  return next();
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "onde-parei-api" });
});

app.use("/api/spots", requireAuth);

// Listar vagas (ativa + histórico)
app.get("/api/spots", async (_req, res) => {
  try {
    const spots = await all("SELECT * FROM parking_spots ORDER BY id DESC");
    const active = spots.find((s) => s.status === "active") ?? null;
    const history = spots.filter((s) => s.status === "completed");
    res.json({ active, history, all: spots });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erro ao buscar vagas" });
  }
});

// Registrar nova vaga (conclui a ativa anterior, mantendo a mesma regra do app)
app.post("/api/spots", async (req, res) => {
  try {
    const { lat, lng, accuracy, level = "", sector = "", notes = "", photo = null } = req.body ?? {};

    if (typeof lat !== "number" || typeof lng !== "number" || Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.status(400).json({ error: "Coordenadas lat e lng numéricas são obrigatórias" });
    }

    await run("UPDATE parking_spots SET status = 'completed' WHERE status = 'active'");

    const result = await run(
      `INSERT INTO parking_spots (lat, lng, accuracy, level, sector, notes, photo, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active')`,
      [
        lat,
        lng,
        typeof accuracy === "number" ? accuracy : null,
        String(level),
        String(sector),
        String(notes),
        photo ? String(photo) : null,
      ],
    );

    const created = await get("SELECT * FROM parking_spots WHERE id = ?", [result.id]);
    res.status(201).json(created);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erro ao salvar vaga" });
  }
});

// Marcar vaga como concluída
app.patch("/api/spots/:id/complete", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "ID inválido" });
    }

    const updated = await run("UPDATE parking_spots SET status = 'completed' WHERE id = ?", [id]);
    if (updated.changes === 0) {
      return res.status(404).json({ error: "Vaga não encontrada" });
    }

    const spot = await get("SELECT * FROM parking_spots WHERE id = ?", [id]);
    res.json(spot);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erro ao atualizar vaga" });
  }
});

// Remover vaga
app.delete("/api/spots/:id", async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: "ID inválido" });
    }

    const deleted = await run("DELETE FROM parking_spots WHERE id = ?", [id]);
    if (deleted.changes === 0) {
      return res.status(404).json({ error: "Vaga não encontrada" });
    }

    res.status(204).send();
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erro ao excluir vaga" });
  }
});

await initDb();
app.listen(PORT, () => {
  console.log(`API rodando em http://localhost:${PORT}`);
});