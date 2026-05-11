const express = require("express");
const { Pool } = require("pg");

const app  = express();
const PORT = process.env.PORT || 3000;
app.use(express.json());

const log = (event, data = {}) =>
  console.log(JSON.stringify({
    timestamp: new Date().toISOString(),
    severity: data.error ? "ERROR" : "INFO",
    event, ...data
  }));

app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () =>
    log("http_request", { method: req.method, path: req.path, status: res.statusCode, ms: Date.now() - start })
  );
  next();
});

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const initDB = async () => {
  let retries = 10;
  while (retries > 0) {
    try {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS todos (
          id         SERIAL PRIMARY KEY,
          content    VARCHAR(140) NOT NULL,
          created_at TIMESTAMPTZ DEFAULT NOW()
        )
      `);
      log("db_ready");
      return;
    } catch (err) {
      retries--;
      log("db_not_ready", { retriesLeft: retries, error: err.message });
      await new Promise(r => setTimeout(r, 2000));
    }
  }
  process.exit(1);
};

app.get("/healthz", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", db: "connected" });
  } catch {
    res.status(503).json({ status: "error", db: "unreachable" });
  }
});

app.get("/todos", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM todos ORDER BY id ASC");
    res.json(result.rows);
  } catch (err) {
    log("db_error", { op: "list", error: err.message });
    res.status(500).json({ error: "Failed to fetch todos" });
  }
});

app.post("/todos", async (req, res) => {
  const { content } = req.body;

  if (!content || !content.trim()) {
    log("todo_rejected", { reason: "empty_content" });
    return res.status(400).json({ error: "Content is required" });
  }
  if (content.length > 140) {
    log("todo_rejected", { reason: "too_long", length: content.length });
    return res.status(400).json({ error: `Too long: ${content.length} chars (max 140)` });
  }

  try {
    const result = await pool.query(
      "INSERT INTO todos (content) VALUES ($1) RETURNING *",
      [content.trim()]
    );
    const todo = result.rows[0];
    log("todo_created", { id: todo.id, content: todo.content });
    res.status(201).json(todo);
  } catch (err) {
    log("db_error", { op: "insert", error: err.message });
    res.status(500).json({ error: "Failed to create todo" });
  }
});

initDB().then(() => app.listen(PORT, () => log("server_start", { port: PORT })));
