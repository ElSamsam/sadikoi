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

// Order of the dashboard tiles, as category names. Kept on this device only.
const orderKey = "todo.order";

export function loadOrder() {
  try {
    return JSON.parse(localStorage.getItem(orderKey)) ?? [];
  } catch {
    return [];
  }
}

export function saveOrder(names) {
  localStorage.setItem(orderKey, JSON.stringify(names));
}

// Categories the user added: [{ name, bg, ink }]. Kept on this device only.
const categoriesKey = "todo.categories";

export function loadCategories() {
  try {
    return JSON.parse(localStorage.getItem(categoriesKey)) ?? [];
  } catch {
    return [];
  }
}

export function saveCategories(list) {
  localStorage.setItem(categoriesKey, JSON.stringify(list));
}

export function hasUnsyncedChanges() {
  return localStorage.getItem(unsyncedKey) === "1";
}

export function markSynced() {
  localStorage.removeItem(unsyncedKey);
}
