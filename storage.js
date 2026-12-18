const key = "todo.tasks";
// Set on every save, cleared once the tasks match the GitHub backup.
const unsyncedKey = "todo.unsynced";

// Throws if the saved data is not valid JSON.
export function loadTasks() {
  const saved = localStorage.getItem(key);
  return saved === null ? [] : JSON.parse(saved);
}

// Tasks and categories go into the backup, so saving either marks the device unsynced and starts an automatic sync.
function changed() {
  localStorage.setItem(unsyncedKey, "1");
  dispatchEvent(new Event("todo-changed"));
}

export function saveTasks(tasks) {
  localStorage.setItem(key, JSON.stringify(tasks));
  changed();
}

// Settings below are kept on this device only, except categories; a damaged value falls back to the default.
function loadSetting(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function saveSetting(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// Order of the dashboard tiles, as category names.
export const loadOrder = () => loadSetting("todo.order", []);
export const saveOrder = (names) => saveSetting("todo.order", names);

// Categories the user added: [{ name, bg, ink }].
export const loadCategories = () => loadSetting("todo.categories", []);
export function saveCategories(list) {
  saveSetting("todo.categories", list);
  changed();
}

// Copy of calendar.json from the backup repo, refreshed when the Calendar opens.
export const loadCalendar = () => loadSetting("todo.calendar", null);
export const saveCalendar = (calendar) => saveSetting("todo.calendar", calendar);

// Tile size per category: { Work: "wide" }. Missing means small.
export const loadSizes = () => loadSetting("todo.sizes", {});
export const saveSizes = (sizes) => saveSetting("todo.sizes", sizes);

export function hasUnsyncedChanges() {
  return localStorage.getItem(unsyncedKey) === "1";
}

export function markSynced() {
  localStorage.removeItem(unsyncedKey);
}
