const apiUrl = '/api/todos';   // Will be handled by Ingress later

async function loadTodos() {
  try {
    const res = await fetch(apiUrl);
    const todos = await res.json();
    
    const list = document.getElementById('todoList');
    list.innerHTML = '';
    
    todos.forEach(todo => {
      const li = document.createElement('li');
      li.textContent = todo.text;
      if (todo.done) li.classList.add('done');
      list.appendChild(li);
    });
  } catch (err) {
    console.error("Could not load todos yet");
  }
}

async function addTodo() {
  const input = document.getElementById('todoInput');
  const text = input.value.trim();
  
  if (!text || text.length > 140) return;

  try {
    await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text })
    });
    
    input.value = '';
    loadTodos();
  } catch (err) {
    alert("Backend not connected yet - this is normal at this stage");
  }
}

// Load todos when page opens
loadTodos();