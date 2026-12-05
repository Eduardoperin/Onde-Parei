import "dotenv/config";
import bcrypt from "bcryptjs";
import cors from "cors";
import express from "express";
import jwt from "jsonwebtoken";
import { all, get, initDb, run } from "./db.js";

const app = express();
const PORT = Number(process.env.PORT || 3001);
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "7d";

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error("Defina JWT_SECRET no ambiente (veja backend/.env.example).");
  process.exit(1);
}

app.use(cors());
app.use(express.json({ limit: "6mb" }));

/* ---------- autenticação ---------- */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function publicUser(u) {
  return { id: u.id, name: u.name, email: u.email };
}

function signToken(user) {
  return jwt.sign({ sub: String(user.id) }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
}

// Lê "Authorization: Bearer <token>", valida o JWT e carrega o usuário em req.user.
async function requireAuth(req, res, next) {
  const header = req.header("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice(7).trim() : null;
  if (!token) {
    return res.status(401).json({ error: "Não autorizado: faça login" });
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const user = await get("SELECT id, name, email FROM users WHERE id = ?", [Number(payload.sub)]);
    if (!user) {
      return res.status(401).json({ error: "Sessão inválida: faça login novamente" });
    }
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ error: "Sessão expirada ou inválida: faça login novamente" });
  }
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "onde-parei-api" });
});

// Cadastro
app.post("/api/auth/register", async (req, res) => {
  try {
    const name = String(req.body?.name ?? "").trim();
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const password = String(req.body?.password ?? "");

    if (name.length < 2) {
      return res.status(400).json({ error: "Informe seu nome" });
    }
    if (!EMAIL_RE.test(email)) {
      return res.status(400).json({ error: "E-mail inválido" });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "A senha deve ter pelo menos 6 caracteres" });
    }

    const existing = await get("SELECT id FROM users WHERE email = ?", [email]);
    if (existing) {
      return res.status(409).json({ error: "Este e-mail já está cadastrado" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await run(
      "INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)",
      [name, email, passwordHash],
    );
    const user = await get("SELECT id, name, email FROM users WHERE id = ?", [result.id]);
    res.status(201).json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erro ao criar conta" });
  }
});

// Login
app.post("/api/auth/login", async (req, res) => {
  try {
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    const password = String(req.body?.password ?? "");

    const user = await get("SELECT * FROM users WHERE email = ?", [email]);
    // Mesma mensagem para e-mail inexistente e senha errada (não revela quais e-mails existem).
    const ok = user ? await bcrypt.compare(password, user.password_hash) : false;
    if (!ok) {
      return res.status(401).json({ error: "E-mail ou senha incorretos" });
    }

    res.json({ token: signToken(user), user: publicUser(user) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erro ao entrar" });
  }
});

// Dados do usuário logado
app.get("/api/auth/me", requireAuth, (req, res) => {
  res.json({ user: publicUser(req.user) });
});

/* ---------- vagas (todas exigem login e só enxergam as do próprio usuário) ---------- */

app.use("/api/spots", requireAuth);

// Listar vagas (ativa + histórico)
app.get("/api/spots", async (req, res) => {
  try {
    const spots = await all(
      "SELECT * FROM parking_spots WHERE user_id = ? ORDER BY id DESC",
      [req.user.id],
    );
    const active = spots.find((s) => s.status === "active") ?? null;
    const history = spots.filter((s) => s.status === "completed");
    res.json({ active, history, all: spots });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Erro ao buscar vagas" });
  }
});

// Registrar nova vaga (conclui a ativa anterior do usuário)
app.post("/api/spots", async (req, res) => {
  try {
    const { lat, lng, accuracy, level = "", sector = "", notes = "", photo = null } = req.body ?? {};

    if (typeof lat !== "number" || typeof lng !== "number" || Number.isNaN(lat) || Number.isNaN(lng)) {
      return res.status(400).json({ error: "Coordenadas lat e lng numéricas são obrigatórias" });
    }

    await run("UPDATE parking_spots SET status = 'completed' WHERE status = 'active' AND user_id = ?", [
      req.user.id,
    ]);

    const result = await run(
      `INSERT INTO parking_spots (user_id, lat, lng, accuracy, level, sector, notes, photo, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
      [
        req.user.id,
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

    const updated = await run(
      "UPDATE parking_spots SET status = 'completed' WHERE id = ? AND user_id = ?",
      [id, req.user.id],
    );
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

    const deleted = await run("DELETE FROM parking_spots WHERE id = ? AND user_id = ?", [
      id,
      req.user.id,
    ]);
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
