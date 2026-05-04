import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const tasksPath = path.join(process.cwd(), "tasks.json");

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
app.use(express.json({ limit: "512kb" }));

app.get("/api/tasks", (_req, res) => {
  try {
    res.json(readTasks());
  } catch (e) {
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
