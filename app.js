import { categories, fallback, suggest } from "./categories.js";
import { loadTasks, saveTasks, loadOrder, saveOrder } from "./storage.js";
import { setupBackup } from "./backup.js";
import { setupReorder } from "./reorder.js";

// Urgent is not a stored category: it gathers every task marked urgent, whatever its own list.
const urgent = "Urgent";
const categoryNames = [...Object.keys(categories), fallback];
const rank = { high: 0, medium: 1, low: 2 };
// Only Watch tasks carry a type.
const watch = "Watch";
const kindNames = { book: "Book", film: "Film", series: "Series" };

const dialog = document.querySelector("#task-dialog");
const form = document.querySelector("#add-form");
const titleInput = document.querySelector("#title");
const titleHelp = document.querySelector("#title-help");
const categorySelect = document.querySelector("#category");
const categoryHelp = document.querySelector("#category-help");
const formTitle = document.querySelector("#add-title");
const submitButton = document.querySelector("#submit");
const newTaskButton = document.querySelector("#new-task");
const emptyState = document.querySelector("#empty");
const errorState = document.querySelector("#error");
const tiles = document.querySelector("#tiles");
const chips = document.querySelector("#chips");
const listSection = document.querySelector("#list");
const listName = document.querySelector("#list-name");
const listCount = document.querySelector("#list-count");
const listEmpty = document.querySelector("#list-empty");
const taskList = document.querySelector("#tasks");
const kindField = document.querySelector("#kind-field");
const filters = document.querySelector("#filters");

let tasks;
try {
  tasks = loadTasks();
} catch {
  tasks = null;
}

// Name of the open list, or null on the dashboard and Sync screens.
let current = null;
// Type shown in the Watch list: "" for all, or book, film, series.
let kindFilter = "";
// Id of the task loaded into the form, or null when adding.
let editingId = null;
// Once the user picks a category, typing no longer changes it.
let categoryChosenByUser = false;

document.querySelector("#today").textContent = new Date().toLocaleDateString("en-GB", {
  weekday: "long", day: "numeric", month: "long",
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
  showKindField();
});

categorySelect.addEventListener("change", () => {
  categoryChosenByUser = true;
  categoryHelp.textContent = "Category chosen by you.";
  showKindField();
});

function showKindField() {
  kindField.hidden = categorySelect.value !== watch;
}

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
    kind: data.get("category") === watch ? data.get("kind") ?? undefined : undefined,
    urgent: data.get("urgent") === "on",
  };
  // The edited task may be gone if a restore replaced the list; it is then added as new.
  const task = editingId && tasks.find((t) => t.id === editingId);
  if (task) Object.assign(task, fields);
  else tasks.push({ id: crypto.randomUUID(), ...fields, done: false, created: Date.now() });
  saveTasks(tasks);
  dialog.close();
  render();
});

newTaskButton.addEventListener("click", () => {
  dialog.showModal();
  titleInput.focus();
});
document.querySelector("#cancel-edit").addEventListener("click", () => dialog.close());
// Covers Cancel, Add, and the phone's back gesture.
dialog.addEventListener("close", resetForm);

function startEdit(task) {
  editingId = task.id;
  titleInput.value = task.title;
  categorySelect.value = task.category;
  form.elements.priority.value = task.priority;
  form.elements.due.value = task.due || "";
  form.elements.notes.value = task.notes || "";
  if (task.kind) form.elements.kind.value = task.kind;
  form.elements.urgent.checked = Boolean(task.urgent);
  showKindField();
  categoryChosenByUser = true;
  formTitle.textContent = "Edit task";
  submitButton.textContent = "Save changes";
  dialog.showModal();
  titleInput.focus();
}

function resetForm() {
  form.reset();
  editingId = null;
  categorySelect.value = fallback;
  categoryChosenByUser = false;
  categoryHelp.textContent = "";
  showKindField();
  titleHelp.textContent = "";
  titleInput.removeAttribute("aria-invalid");
  formTitle.textContent = "New task";
  submitButton.textContent = "Add task";
}

taskList.addEventListener("change", (event) => {
  const task = taskOf(event.target);
  task.done = event.target.checked;
  saveTasks(tasks);
  render();
});

taskList.addEventListener("click", (event) => {
  if (event.target.matches(".edit")) return startEdit(taskOf(event.target));
  if (!event.target.matches(".delete")) return;
  const task = taskOf(event.target);
  if (!confirm(`Delete "${task.title}"?`)) return;
  tasks = tasks.filter((t) => t !== task);
  saveTasks(tasks);
  render();
});

filters.addEventListener("click", (event) => {
  if (!event.target.matches(".filter")) return;
  kindFilter = event.target.dataset.kind;
  renderList();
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

// The address holds the screen (#, #list=Work, #sync), so the phone's back gesture works.
function route() {
  const hash = decodeURIComponent(location.hash.slice(1));
  const list = hash.startsWith("list=") ? hash.slice(5) : null;
  if (list !== current) kindFilter = "";
  current = list;
  const screen = current ? "list" : hash === "sync" ? "sync" : "home";
  for (const view of document.querySelectorAll(".view")) view.hidden = view.id !== screen;
  render();
  scrollTo(0, 0);
}
addEventListener("hashchange", route);

function taskOf(element) {
  const id = element.closest(".task").dataset.id;
  return tasks.find((t) => t.id === id);
}

function tasksIn(name) {
  return tasks.filter((t) => (name === urgent ? t.urgent : t.category === name)).sort(byOrder);
}

// Open tasks first, then high to low importance, then by due date (no date last), then oldest first.
function byOrder(a, b) {
  return a.done - b.done
    || rank[a.priority] - rank[b.priority]
    || (a.due || "9999").localeCompare(b.due || "9999")
    || a.created - b.created;
}

function openCount(list) {
  return list.filter((t) => !t.done).length;
}

function render() {
  const failed = tasks === null;
  errorState.hidden = !failed;
  newTaskButton.disabled = failed;
  if (failed) return;
  emptyState.hidden = tasks.length > 0;

  const shown = [urgent, ...byTileOrder(categoryNames.filter((name) => tasks.some((t) => t.category === name)))];
  tiles.replaceChildren(...shown.map(tile));
  chips.replaceChildren(...shown.map(chip));
  if (current) renderList();
}

// The user's own order first; categories never moved keep their place after those.
function byTileOrder(names) {
  const order = loadOrder();
  const position = (name) => (order.includes(name) ? order.indexOf(name) : order.length + categoryNames.indexOf(name));
  return names.sort((a, b) => position(a) - position(b));
}

// Lists with no tasks have no tile, so they keep their old position after the moved ones.
setupReorder(tiles, `.tile:not([data-cat="${urgent}"])`, (moved) => {
  const names = moved.map((link) => link.dataset.cat);
  saveOrder([...names, ...loadOrder().filter((name) => !names.includes(name))]);
  render();
});

function tile(name) {
  const link = document.querySelector("#tile-template").content.firstElementChild.cloneNode(true);
  link.href = `#list=${encodeURIComponent(name)}`;
  link.dataset.cat = name;
  link.draggable = false;
  link.querySelector(".count").textContent = openCount(tasksIn(name));
  link.querySelector(".name").textContent = name;
  return link;
}

function chip(name) {
  const link = document.createElement("a");
  link.className = "chip";
  link.href = `#list=${encodeURIComponent(name)}`;
  link.dataset.cat = name;
  link.textContent = name;
  if (name === current) link.setAttribute("aria-current", "page");
  return link;
}

function renderList() {
  const isWatch = current === watch;
  const inList = tasksIn(current).filter((t) => !isWatch || !kindFilter || t.kind === kindFilter);
  listSection.dataset.cat = current;
  listName.textContent = current;
  listCount.textContent = `${openCount(inList)} open`;
  filters.hidden = !isWatch;
  for (const button of filters.children) button.setAttribute("aria-pressed", button.dataset.kind === kindFilter);
  listEmpty.hidden = inList.length > 0;
  taskList.replaceChildren(...inList.map(taskRow));
  chips.querySelector("[aria-current]")?.scrollIntoView({ inline: "center", block: "nearest" });
}

function taskRow(task) {
  const row = document.querySelector("#task-template").content.firstElementChild.cloneNode(true);
  row.dataset.id = task.id;
  row.classList.toggle("done", task.done);
  row.classList.toggle("high", task.priority === "high");
  row.querySelector("input").checked = task.done;
  row.querySelector(".title").textContent = task.title;
  const dot = row.querySelector(".dot");
  dot.classList.add(task.priority);
  dot.setAttribute("aria-label", `${task.priority} importance`);
  // Urgent mixes lists, so each row says where it comes from; Watch rows say their type.
  const from = current === urgent ? task.category : kindNames[task.kind] || "";
  row.querySelector(".from").textContent = from;
  const tag = row.querySelector(".tag-urgent");
  tag.hidden = !task.urgent || current === urgent;
  row.querySelector(".due").textContent = task.due;
  row.querySelector(".meta").hidden = tag.hidden && !from && !task.due;
  row.querySelector(".notes").textContent = task.notes || "";
  row.querySelector(".notes").hidden = !task.notes;
  return row;
}

route();

setupBackup(() => tasks, (restored) => {
  tasks = restored;
  saveTasks(tasks);
  render();
});

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
