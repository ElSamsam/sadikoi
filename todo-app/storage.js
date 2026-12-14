const key = "todo.tasks";

// Throws if the saved data is not valid JSON.
export function loadTasks() {
  const saved = localStorage.getItem(key);
  return saved === null ? [] : JSON.parse(saved);
}

export function saveTasks(tasks) {
  localStorage.setItem(key, JSON.stringify(tasks));
}
