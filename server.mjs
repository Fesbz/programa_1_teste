import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tasksPath = path.join(process.cwd(), "tasks.json");
const notesPath = path.join(process.cwd(), "notes.json");

function ensureNotesFile() {
  if (!fs.existsSync(notesPath)) {
    fs.writeFileSync(notesPath, "[]", "utf-8");
  }
}

function readNotes() {
  ensureNotesFile();
  const raw = fs.readFileSync(notesPath, "utf-8");
  return JSON.parse(raw);
}

function writeNotes(arr) {
  fs.writeFileSync(notesPath, JSON.stringify(arr, null, 2), "utf-8");
}

function ensureTasksFile() {
  if (!fs.existsSync(tasksPath)) {
    fs.writeFileSync(tasksPath, "[]", "utf-8");
  }
}

function readTasks() {
  ensureTasksFile();
  const raw = fs.readFileSync(tasksPath, "utf-8");
  return JSON.parse(raw);
}

function writeTasks(arr) {
  fs.writeFileSync(tasksPath, JSON.stringify(arr, null, 2), "utf-8");
}

const app = express();
app.use(express.json({ limit: "2mb" }));

app.get("/api/tasks", (_req, res) => {
  try {
    res.json(readTasks());
  } catch {
    res.status(500).json({ error: "Erro ao ler tarefas" });
  }
});

app.put("/api/tasks", (req, res) => {
  const body = req.body;
  if (!Array.isArray(body)) {
    return res.status(400).json({ error: "Esperado um array de tarefas" });
  }
  for (const t of body) {
    if (!t || typeof t.name !== "string" || typeof t.status !== "string") {
      return res.status(400).json({ error: "Cada tarefa precisa de name e status (string)" });
    }
  }
  const names = body.map((t) => t.name);
  if (new Set(names).size !== names.length) {
    return res.status(400).json({ error: "Nomes duplicados no payload" });
  }
  try {
    writeTasks(body);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Erro ao salvar tarefas" });
  }
});

app.get("/api/notes", (_req, res) => {
  try {
    res.json(readNotes());
  } catch {
    res.status(500).json({ error: "Erro ao ler anotações" });
  }
});

app.put("/api/notes", (req, res) => {
  const body = req.body;
  if (!Array.isArray(body)) {
    return res.status(400).json({ error: "Esperado um array de anotações" });
  }
  if (body.length > 200) {
    return res.status(400).json({ error: "Limite de 200 anotações" });
  }
  const seen = new Set();
  for (const n of body) {
    if (!n || typeof n.id !== "string" || typeof n.text !== "string") {
      return res.status(400).json({ error: "Cada anotação precisa de id e text (string)" });
    }
    if (!n.id.trim()) {
      return res.status(400).json({ error: "id da anotação inválido" });
    }
    if (n.text.length > 8000) {
      return res.status(400).json({ error: "Texto da anotação é longo demais" });
    }
    if (seen.has(n.id)) {
      return res.status(400).json({ error: "Ids duplicados no payload" });
    }
    seen.add(n.id);
  }
  try {
    writeNotes(body);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ error: "Erro ao salvar anotações" });
  }
});

const publicDir = path.join(__dirname, "public");
app.use(express.static(publicDir));

app.use((req, res, next) => {
  if (req.method !== "GET" || req.path.startsWith("/api")) return next();
  res.sendFile(path.join(publicDir, "index.html"));
});

const port = Number(process.env.PORT) || 3000;
app.listen(port, () => {
  console.log(`Aplicação web em http://localhost:${port}`);
});
