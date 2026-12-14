const key = "todo.tasks";
// Set on every save, cleared once the tasks match the GitHub backup.
const unsyncedKey = "todo.unsynced";

// Throws if the saved data is not valid JSON.
export function loadTasks() {
  const saved = localStorage.getItem(key);
  return saved === null ? [] : JSON.parse(saved);
}

export function saveTasks(tasks) {
  localStorage.setItem(key, JSON.stringify(tasks));
  localStorage.setItem(unsyncedKey, "1");
}

export function hasUnsyncedChanges() {
  return localStorage.getItem(unsyncedKey) === "1";
}

export function markSynced() {
  localStorage.removeItem(unsyncedKey);
}
