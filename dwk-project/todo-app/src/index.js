const express = require("express");
const fetch = require("node-fetch");

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const PORT        = process.env.PORT        || 3000;
const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:2345";

const log = (event, data = {}) =>
  console.log(JSON.stringify({ timestamp: new Date().toISOString(), event, ...data }));

app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () =>
    log("http_request", { method: req.method, path: req.path, status: res.statusCode, ms: Date.now() - start })
  );
  next();
});

app.get("/healthz", (req, res) => res.json({ status: "ok" }));

app.get("/", async (req, res) => {
  let todos = [];
  try {
    const r = await fetch(`${BACKEND_URL}/todos`);
    todos = await r.json();
  } catch (err) {
    log("backend_error", { error: err.message });
  }

  const esc = str => String(str).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
  const items = todos.map(t => `<li class="todo-item">${esc(t.content)}</li>`).join("\n");

  res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <title>Todo App</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
           background: #f0f2f5; min-height: 100vh; display: flex;
           align-items: flex-start; justify-content: center; padding: 40px 16px; }
    .card { background: #fff; border-radius: 12px; box-shadow: 0 2px 12px rgba(0,0,0,.08);
            width: 100%; max-width: 560px; padding: 32px; }
    h1 { font-size: 1.6rem; color: #1a1a2e; margin-bottom: 24px; }
    form { display: flex; gap: 8px; margin-bottom: 8px; }
    input[type=text] { flex: 1; padding: 10px 14px; border: 1.5px solid #d1d5db;
                       border-radius: 8px; font-size: 1rem; outline: none; transition: border-color .2s; }
    input[type=text]:focus { border-color: #6366f1; }
    button { padding: 10px 20px; background: #6366f1; color: #fff; border: none;
             border-radius: 8px; font-size: 1rem; cursor: pointer; transition: background .2s; }
    button:hover { background: #4f46e5; }
    .char-count { font-size: .8rem; color: #9ca3af; text-align: right; margin-bottom: 20px; }
    ul { list-style: none; }
    .todo-item { padding: 12px 14px; background: #f9fafb; border-radius: 8px;
                 margin-bottom: 8px; color: #374151; font-size: .95rem; border-left: 3px solid #6366f1; }
    .empty { color: #9ca3af; font-style: italic; text-align: center; padding: 20px 0; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Todos</h1>
    <form action="/todos" method="POST">
      <input type="text" name="content" id="content" placeholder="What needs to be done?" maxlength="140" required/>
      <button type="submit">Add</button>
    </form>
    <p class="char-count"><span id="count">0</span>/140</p>
    <ul>${items || '<li class="empty">No todos yet!</li>'}</ul>
  </div>
  <script>
    const inp = document.getElementById("content");
    const cnt = document.getElementById("count");
    inp.addEventListener("input", () => {
      cnt.textContent = inp.value.length;
      cnt.style.color = inp.value.length > 120 ? "#ef4444" : "#9ca3af";
    });
  </script>
</body>
</html>`);
});

app.post("/todos", async (req, res) => {
  const { content } = req.body;
  try {
    await fetch(`${BACKEND_URL}/todos`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });
  } catch (err) {
    log("backend_error", { error: err.message });
  }
  res.redirect("/");
});

app.listen(PORT, () => log("server_start", { port: PORT, backend: BACKEND_URL }));
