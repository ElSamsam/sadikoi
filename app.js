import { categories, fallback, suggest } from "./categories.js";
import { loadTasks, saveTasks } from "./storage.js";
import { setupBackup } from "./backup.js";

const categoryNames = [...Object.keys(categories), fallback];

const form = document.querySelector("#add-form");
const fields = document.querySelector("#add-fields");
const titleInput = document.querySelector("#title");
const titleHelp = document.querySelector("#title-help");
const categorySelect = document.querySelector("#category");
const categoryHelp = document.querySelector("#category-help");
const emptyState = document.querySelector("#empty");
const errorState = document.querySelector("#error");
const groups = document.querySelector("#groups");
const formTitle = document.querySelector("#add-title");
const submitButton = document.querySelector("#submit");
const cancelEdit = document.querySelector("#cancel-edit");

// Id of the task loaded into the form, or null when adding.
let editingId = null;

let tasks;
try {
  tasks = loadTasks();
} catch {
  tasks = null;
}

// Once the user picks a category, typing no longer changes it.
let categoryChosenByUser = false;

document.querySelector("#today").textContent = new Date().toLocaleDateString("en-GB", {
  weekday: "short", day: "numeric", month: "short", year: "numeric",
});

for (const name of categoryNames) categorySelect.add(new Option(name, name));
categorySelect.value = fallback;

titleInput.addEventListener("input", () => {
  titleInput.removeAttribute("aria-invalid");
  titleHelp.textContent = "";
  titleHelp.classList.remove("is-error");
  if (categoryChosenByUser) return;
  const { category, matches } = suggest(titleInput.value);
  categorySelect.value = category;
  if (titleInput.value.trim() === "") categoryHelp.textContent = "";
  else if (matches.length) categoryHelp.textContent = `Suggested from: ${matches.join(", ")}.`;
  else categoryHelp.textContent = `No keyword matched. Sorted to ${fallback}.`;
});

categorySelect.addEventListener("change", () => {
  categoryChosenByUser = true;
  categoryHelp.textContent = "Category chosen by you.";
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = titleInput.value.trim();
  if (title === "") {
    titleInput.setAttribute("aria-invalid", "true");
    titleHelp.textContent = "Enter a title for the task.";
    titleHelp.classList.add("is-error");
    titleInput.focus();
    return;
  }
  const data = new FormData(form);
  const fields = {
    title,
    category: data.get("category"),
    priority: data.get("priority"),
    due: data.get("due"),
    notes: data.get("notes").trim(),
  };
  // The edited task may be gone if a restore replaced the list; it is then added as new.
  const task = editingId && tasks.find((t) => t.id === editingId);
  if (task) Object.assign(task, fields);
  else tasks.push({ id: crypto.randomUUID(), ...fields, done: false, created: Date.now() });
  saveTasks(tasks);
  resetForm();
  render();
  titleInput.focus();
});

cancelEdit.addEventListener("click", resetForm);

function startEdit(task) {
  resetForm();
  editingId = task.id;
  titleInput.value = task.title;
  categorySelect.value = task.category;
  form.elements.priority.value = task.priority;
  form.elements.due.value = task.due || "";
  form.elements.notes.value = task.notes || "";
  categoryChosenByUser = true;
  formTitle.textContent = "Edit task";
  submitButton.textContent = "Save changes";
  cancelEdit.hidden = false;
  form.scrollIntoView({ behavior: "smooth" });
  titleInput.focus({ preventScroll: true });
}

function resetForm() {
  form.reset();
  editingId = null;
  categorySelect.value = fallback;
  categoryChosenByUser = false;
  categoryHelp.textContent = "";
  formTitle.textContent = "Add a task";
  submitButton.textContent = "Add task";
  cancelEdit.hidden = true;
}

groups.addEventListener("change", (event) => {
  const task = taskOf(event.target);
  task.done = event.target.checked;
  saveTasks(tasks);
  render();
});

groups.addEventListener("click", (event) => {
  if (event.target.matches(".edit")) return startEdit(taskOf(event.target));
  if (!event.target.matches(".delete")) return;
  const task = taskOf(event.target);
  if (!confirm(`Delete "${task.title}"?`)) return;
  if (task.id === editingId) resetForm();
  tasks = tasks.filter((t) => t !== task);
  saveTasks(tasks);
  render();
});

document.querySelector("#reload").addEventListener("click", () => location.reload());

// Adds tasks from a JSON file; tasks whose id is already saved are skipped.
document.querySelector("#import-file").addEventListener("change", async (event) => {
  const help = document.querySelector("#import-help");
  try {
    const incoming = JSON.parse(await event.target.files[0].text());
    const known = new Set(tasks.map((t) => t.id));
    const added = incoming.filter((t) => t.id && t.title && !known.has(t.id));
    tasks.push(...added);
    saveTasks(tasks);
    render();
    help.classList.remove("is-error");
    help.textContent = `Imported ${added.length} tasks. Skipped ${incoming.length - added.length}.`;
  } catch {
    help.classList.add("is-error");
    help.textContent = "This file could not be read as a task list.";
  }
  event.target.value = "";
});

function taskOf(element) {
  const id = element.closest(".task").dataset.id;
  return tasks.find((t) => t.id === id);
}

// Open tasks first, then by due date (no date last), then oldest first.
function byOrder(a, b) {
  return a.done - b.done
    || (a.due || "9999").localeCompare(b.due || "9999")
    || a.created - b.created;
}

function render() {
  const failed = tasks === null;
  fields.disabled = failed;
  errorState.hidden = !failed;
  emptyState.hidden = failed || tasks.length > 0;
  groups.replaceChildren();
  if (failed) return;

  for (const name of categoryNames) {
    const inGroup = tasks.filter((t) => t.category === name).sort(byOrder);
    if (inGroup.length === 0) continue;
    const group = document.querySelector("#group-template").content.cloneNode(true);
    group.querySelector(".name").textContent = name;
    group.querySelector(".count").textContent = inGroup.length;
    const list = group.querySelector(".tasks");
    for (const task of inGroup) list.append(taskRow(task));
    groups.append(group);
  }
}

function taskRow(task) {
  const row = document.querySelector("#task-template").content.cloneNode(true);
  row.querySelector(".task").dataset.id = task.id;
  row.querySelector(".task").classList.toggle("done", task.done);
  row.querySelector("input").checked = task.done;
  row.querySelector(".title").textContent = task.title;
  // Medium is the default, so it is not repeated on every row.
  const priority = task.priority === "medium" ? "" : task.priority;
  row.querySelector(".priority").textContent = priority;
  row.querySelector(".due").textContent = task.due;
  row.querySelector(".meta").hidden = !priority && !task.due;
  row.querySelector(".notes").textContent = task.notes || "";
  row.querySelector(".notes").hidden = !task.notes;
  return row;
}

render();

setupBackup(() => tasks, (restored) => {
  tasks = restored;
  saveTasks(tasks);
  render();
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
