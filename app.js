import { categories, customColours, fallback, suggest } from "./categories.js";
import { loadTasks, saveTasks, loadOrder, saveOrder, loadCategories, saveCategories, loadSizes, saveSizes } from "./storage.js";
import { setupBackup } from "./backup.js";
import { setupCalendar } from "./calendar.js";
import { setupReorder } from "./reorder.js";
import { parseQuickAdd } from "./quickadd.js";

// Smart lists are not stored categories: each gathers tasks from every list.
const urgent = "Urgent";
const todayList = "Today";
const matrix = "Matrix";
// The nav's importance lists gather every task of one importance.
const levels = { High: "high", Mid: "medium", Low: "low" };
const smartLists = [urgent, todayList, matrix, ...Object.keys(levels)];
const rank = { high: 0, medium: 1, low: 2 };
// Tasks a tile previews at each size; Urgent is always wide, Today starts wide.
const previewCount = { small: 0, wide: 3, large: 6 };
const defaultSize = { [urgent]: "wide", [todayList]: "wide" };
// Rows each Matrix quadrant shows before "more".
const quadrantRows = 5;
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
const addButton = document.querySelector("#add-button");
const addMenu = document.querySelector("#add-menu");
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
// Filter in the open list: "" for all, a Watch type (book, film, series) or a list name.
let filter = "";
// Id of the task loaded into the form, or null when adding.
let editingId = null;
// Once the user picks a category, typing no longer changes it.
let categoryChosenByUser = false;

document.querySelector("#today").textContent = new Date().toLocaleDateString("en-GB", {
  weekday: "long", day: "numeric", month: "long",
});

// Deploy time of the running version: GitHub Pages stamps every file with it.
const deployed = new Date(document.lastModified);
const deployedText = deployed
  .toLocaleString("en-GB", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" })
  .replace(",", "");
document.querySelector("#last-update").textContent = deployedText;

// Loading the page already fetches the newest files; an app resumed from the background reloads when a newer version is online.
async function reloadIfUpdated() {
  if (document.visibilityState !== "visible" || document.querySelector("dialog[open]")) return;
  try {
    const response = await fetch("index.html", { method: "HEAD", cache: "no-cache" });
    const modified = response.headers.get("last-modified");
    if (modified && new Date(modified) > deployed) location.reload();
  } catch {
    // Offline: keep the running version.
  }
}
document.addEventListener("visibilitychange", reloadIfUpdated);

// Local date as YYYY-MM-DD, days from today; the Swedish format is exactly that.
function isoDate(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return date.toLocaleDateString("sv-SE");
}

// Built-in lists, then the user's own, then any list a restored task names that this device does not know.
function categoryNames() {
  const names = [...Object.keys(categories), fallback, ...loadCategories().map((c) => c.name), ...(tasks ?? []).map((t) => t.category)];
  return [...new Set(names)].filter((name) => name && !smartLists.includes(name));
}

function fillCategorySelect() {
  categorySelect.replaceChildren(...categoryNames().map((name) => new Option(name, name)));
  categorySelect.value = fallback;
}
fillCategorySelect();

titleInput.addEventListener("input", () => {
  titleInput.removeAttribute("aria-invalid");
  titleHelp.textContent = "";
  titleHelp.classList.remove("is-error");
  const typed = parseQuickAdd(titleInput.value, categoryNames());
  if (typed.urgent) form.elements.urgent.checked = true;
  if (typed.priority) form.elements.priority.value = typed.priority;
  if (typed.day) form.elements.plan.value = typed.day;
  if (typed.category) {
    categorySelect.value = typed.category;
    categoryChosenByUser = true;
    categoryHelp.textContent = `List set by #${typed.category}.`;
    showKindField();
  }
  if (categoryChosenByUser) return;
  const { category, matches } = suggest(typed.title);
  categorySelect.value = category;
  if (typed.title === "") categoryHelp.textContent = "";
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
  const { title } = parseQuickAdd(titleInput.value, categoryNames());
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
    day: { today: isoDate(0), tomorrow: isoDate(1) }[data.get("plan")],
  };
  // The edited task may be gone if a restore replaced the list; it is then added as new.
  const task = editingId && tasks.find((t) => t.id === editingId);
  if (task) Object.assign(task, fields);
  else tasks.push({ id: crypto.randomUUID(), ...fields, done: false, created: Date.now() });
  saveTasks(tasks);
  dialog.close();
  render();
});

document.querySelector("#new-task").addEventListener("click", () => {
  addMenu.hidePopover();
  fillCategorySelect();
  dialog.showModal();
  titleInput.focus();
});
document.querySelector("#cancel-edit").addEventListener("click", () => dialog.close());
// Covers Cancel, Add, and the phone's back gesture.
dialog.addEventListener("close", resetForm);

function startEdit(task) {
  fillCategorySelect();
  editingId = task.id;
  titleInput.value = task.title;
  categorySelect.value = task.category;
  form.elements.priority.value = task.priority;
  form.elements.due.value = task.due || "";
  form.elements.notes.value = task.notes || "";
  if (task.kind) form.elements.kind.value = task.kind;
  form.elements.urgent.checked = Boolean(task.urgent);
  form.elements.plan.value = task.day === isoDate(0) ? "today" : task.day === isoDate(1) ? "tomorrow" : "";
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

// Task rows live in several screens, so their buttons are handled once for all of them.
const main = document.querySelector("main");

main.addEventListener("change", (event) => {
  if (!event.target.closest(".task")) return;
  const task = taskOf(event.target);
  task.done = event.target.checked;
  saveTasks(tasks);
  render();
});

main.addEventListener("click", (event) => {
  if (!event.target.closest(".task")) return;
  if (event.target.matches(".edit")) return startEdit(taskOf(event.target));
  if (event.target.matches(".keep")) {
    taskOf(event.target).day = isoDate(0);
    saveTasks(tasks);
    return render();
  }
  if (!event.target.matches(".delete")) return;
  const task = taskOf(event.target);
  if (!confirm(`Delete "${task.title}"?`)) return;
  tasks = tasks.filter((t) => t !== task);
  saveTasks(tasks);
  render();
});

filters.addEventListener("click", (event) => {
  if (!event.target.matches(".filter")) return;
  filter = event.target.dataset.filter;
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

const categoryDialog = document.querySelector("#category-dialog");
const categoryForm = document.querySelector("#category-form");
const categoryName = document.querySelector("#category-name");
const categoryNameHelp = document.querySelector("#category-name-help");

document.querySelector("#swatches").append(...customColours.map((colour, index) => {
  const label = document.createElement("label");
  label.className = "swatch";
  label.style.setProperty("--cat-bg", colour.bg);
  label.innerHTML = `<input type="radio" name="colour" value="${index}" aria-label="${colour.name}">`;
  return label;
}));

document.querySelector("#new-category").addEventListener("click", () => {
  addMenu.hidePopover();
  categoryForm.reset();
  categoryForm.elements.colour[0].checked = true;
  categoryNameHelp.textContent = "";
  categoryDialog.showModal();
  categoryName.focus();
});
document.querySelector("#cancel-category").addEventListener("click", () => categoryDialog.close());

categoryForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const name = categoryName.value.trim();
  const taken = [...smartLists, ...categoryNames()].some((n) => n.toLowerCase() === name.toLowerCase());
  const problem = name === "" ? "Enter a name for the category." : taken ? "A category with this name already exists." : "";
  categoryNameHelp.textContent = problem;
  categoryNameHelp.classList.toggle("is-error", Boolean(problem));
  if (problem) return categoryName.focus();
  const { bg, ink } = customColours[categoryForm.elements.colour.value];
  saveCategories([...loadCategories(), { name, bg, ink }]);
  categoryDialog.close();
  render();
});

// The address holds the screen (#, #list=Work, #sync), so the phone's back gesture works.
function route() {
  const hash = decodeURIComponent(location.hash.slice(1));
  const list = hash.startsWith("list=") ? hash.slice(5) : null;
  if (list !== current) filter = "";
  current = list;
  const screens = { [todayList]: "day", [matrix]: "matrix" };
  const screen = current ? screens[current] ?? "list" : ["sync", "calendar"].includes(hash) ? hash : "home";
  for (const view of document.querySelectorAll(".view")) view.hidden = view.id !== screen;
  // The phone's back button leaves the page, so a window left open would float over the wrong screen.
  for (const open of document.querySelectorAll("dialog[open]")) open.close();
  render();
  scrollTo(0, 0);
}
addEventListener("hashchange", route);

function taskOf(element) {
  const id = element.closest(".task").dataset.id;
  return tasks.find((t) => t.id === id);
}

const important = (t) => t.priority === "high";

// Today: planned for today, or open and due today or earlier. Matrix: its first quadrant.
function tasksIn(name) {
  const today = isoDate(0);
  const level = levels[name];
  const belongs = level ? (t) => t.priority === level : {
    [urgent]: (t) => t.urgent,
    [todayList]: (t) => t.day === today || (!t.done && t.due && t.due <= today),
    [matrix]: (t) => t.urgent && important(t),
  }[name] ?? ((t) => t.category === name);
  return tasks.filter(belongs).sort(byOrder);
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
  addButton.disabled = failed;
  if (failed) return;
  emptyState.hidden = tasks.length > 0;

  // Lists show once they have a task; ones the user added show from the start.
  const added = loadCategories().map((c) => c.name);
  const used = categoryNames().filter((name) => added.includes(name) || tasks.some((t) => t.category === name));
  const shown = [urgent, ...byTileOrder([todayList, matrix, ...used])];
  tiles.replaceChildren(...shown.map(tile));
  chips.replaceChildren(...Object.keys(levels).map(chip));
  if (current === todayList) renderDay();
  else if (current === matrix) renderMatrix();
  else if (current) renderList();
}

// The user's own order first; categories never moved keep their place after those.
function byTileOrder(names) {
  const order = loadOrder();
  const all = [todayList, matrix, ...categoryNames()];
  const position = (name) => (order.includes(name) ? order.indexOf(name) : order.length + all.indexOf(name));
  return names.sort((a, b) => position(a) - position(b));
}

const sizeDialog = document.querySelector("#size-dialog");

// Lists with no tasks have no tile, so they keep their old position after the moved ones.
setupReorder(tiles, `.tile:not([data-cat="${urgent}"])`, (moved) => {
  const names = moved.map((link) => link.dataset.cat);
  saveOrder([...names, ...loadOrder().filter((name) => !names.includes(name))]);
  render();
}, (held) => {
  sizeDialog.dataset.cat = held.dataset.cat;
  sizeDialog.querySelector("h2").textContent = `${held.dataset.cat}: tile size`;
  sizeDialog.returnValue = "";
  // The finger that opened it is still down; lifting it must not count as a tap outside.
  sizeDialog.setAttribute("closedby", "none");
  addEventListener("pointerup", () => setTimeout(() => sizeDialog.setAttribute("closedby", "any")), { once: true });
  sizeDialog.showModal();
});

sizeDialog.addEventListener("close", () => {
  if (!(sizeDialog.returnValue in previewCount)) return;
  saveSizes({ ...loadSizes(), [sizeDialog.dataset.cat]: sizeDialog.returnValue });
  render();
});

function tile(name) {
  const link = document.querySelector("#tile-template").content.firstElementChild.cloneNode(true);
  link.href = `#list=${encodeURIComponent(name)}`;
  paint(link, name);
  link.draggable = false;
  const inList = tasksIn(name);
  link.querySelector(".count").textContent = openCount(inList);
  link.querySelector(".name").textContent = name;
  const size = name === urgent ? "wide" : loadSizes()[name] ?? defaultSize[name] ?? "small";
  link.classList.add(size);
  const preview = link.querySelector(".preview");
  const shown = inList.filter((t) => !t.done).slice(0, previewCount[size]);
  preview.hidden = shown.length === 0;
  preview.replaceChildren(...shown.map(previewRow));
  return link;
}

function previewRow(task) {
  const row = document.createElement("li");
  const dot = document.createElement("span");
  dot.className = `dot ${task.priority}`;
  dot.setAttribute("role", "img");
  dot.setAttribute("aria-label", `${task.priority} importance`);
  const title = document.createElement("span");
  title.textContent = task.title;
  row.append(dot, title);
  return row;
}

// Built-in lists take their colours from style.css; added ones carry their own.
function paint(element, name) {
  const custom = loadCategories().find((c) => c.name === name);
  element.dataset.cat = name;
  element.style.setProperty("--cat-bg", custom?.bg ?? "");
  element.style.setProperty("--cat-ink", custom?.ink ?? "");
}

function chip(name) {
  const link = document.createElement("a");
  link.className = "chip";
  link.href = `#list=${encodeURIComponent(name)}`;
  paint(link, name);
  link.textContent = name;
  if (name === current) link.setAttribute("aria-current", "page");
  return link;
}

function renderList() {
  const all = tasksIn(current);
  // Watch filters by type; importance lists by the lists and Watch types their tasks have.
  const options = current === watch ? Object.keys(kindNames)
    : current in levels ? [...new Set([...all.map((t) => t.category), ...all.map((t) => t.kind).filter(Boolean)])]
    : [];
  if (!options.includes(filter)) filter = "";
  const inList = all.filter((t) => !filter || t.category === filter || t.kind === filter);
  paint(listSection, current);
  listName.textContent = current;
  listCount.textContent = `${openCount(inList)} open`;
  filters.hidden = options.length < 2;
  filters.replaceChildren(...["", ...options].map(filterButton));
  listEmpty.hidden = inList.length > 0;
  taskList.replaceChildren(...inList.map((t) => taskRow(t)));
}

function filterButton(value) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "filter";
  button.dataset.filter = value;
  button.textContent = value === "" ? "All" : kindNames[value] ?? value;
  button.setAttribute("aria-pressed", value === filter);
  return button;
}

// Today: what is planned, then yesterday's unfinished plans to keep, then tomorrow.
function renderDay() {
  const today = isoDate(0);
  const tomorrow = isoDate(1);
  const planned = tasksIn(todayList);
  const open = tasks.filter((t) => !t.done && !planned.includes(t));
  const leftover = open.filter((t) => t.day && t.day < today).sort(byOrder);
  const next = open.filter((t) => t.day === tomorrow || t.due === tomorrow).sort(byOrder);
  document.querySelector("#day-count").textContent = `${openCount(planned)} open`;
  document.querySelector("#day-empty").hidden = planned.length > 0;
  document.querySelector("#day-tasks").replaceChildren(...planned.map((t) => taskRow(t)));
  document.querySelector("#day-leftover-block").hidden = leftover.length === 0;
  document.querySelector("#day-leftover").replaceChildren(...leftover.map((t) => taskRow(t, { keep: true })));
  document.querySelector("#day-next-block").hidden = next.length === 0;
  document.querySelector("#day-next").replaceChildren(...next.map((t) => taskRow(t)));
}

// Eisenhower matrix: urgent is the Urgent button, important is high importance.
function renderMatrix() {
  const open = tasks.filter((t) => !t.done).sort(byOrder);
  const quadrants = [
    (t) => t.urgent && important(t),
    (t) => !t.urgent && important(t),
    (t) => t.urgent && !important(t),
    (t) => !t.urgent && !important(t),
  ];
  document.querySelectorAll(".quadrant").forEach((block, index) => {
    const inQuadrant = open.filter(quadrants[index]);
    block.querySelector(".count").textContent = inQuadrant.length;
    block.querySelector(".tasks").replaceChildren(...inQuadrant.slice(0, quadrantRows).map((t) => taskRow(t)));
    const more = inQuadrant.length - quadrantRows;
    block.querySelector(".more").textContent = more > 0 ? `and ${more} more` : "";
  });
}

function taskRow(task, { keep = false } = {}) {
  const row = document.querySelector("#task-template").content.firstElementChild.cloneNode(true);
  row.dataset.id = task.id;
  row.classList.toggle("done", task.done);
  row.classList.toggle("high", task.priority === "high");
  row.querySelector("input").checked = task.done;
  row.querySelector(".title").textContent = task.title;
  const dot = row.querySelector(".dot");
  dot.classList.add(task.priority);
  dot.setAttribute("aria-label", `${task.priority} importance`);
  // Smart lists mix lists, so each row says where it comes from; Watch rows say their type.
  const from = smartLists.includes(current) ? task.category : kindNames[task.kind] || "";
  row.querySelector(".from").textContent = from;
  const tag = row.querySelector(".tag-urgent");
  tag.hidden = !task.urgent || current === urgent;
  row.querySelector(".due").textContent = task.due;
  row.querySelector(".meta").hidden = tag.hidden && !from && !task.due;
  row.querySelector(".notes").textContent = task.notes || "";
  row.querySelector(".notes").hidden = !task.notes;
  row.querySelector(".keep").hidden = !keep;
  return row;
}

route();

const backup = setupBackup(() => tasks, (restored, restoredCategories) => {
  tasks = restored;
  saveTasks(tasks);
  if (restoredCategories) saveCategories(restoredCategories);
  render();
});

setupCalendar(backup.readPrivate, backup.writePrivate);

// Tells the user once when a new version has loaded.
const seenVersion = localStorage.getItem("todo.version");
localStorage.setItem("todo.version", document.lastModified);
if (seenVersion && seenVersion !== document.lastModified) {
  document.querySelector("#updated-when").textContent = deployedText;
  document.querySelector("#updated-dialog").showModal();
}

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
