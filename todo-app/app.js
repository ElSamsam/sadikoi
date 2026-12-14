import { categories, fallback, suggest } from "./categories.js";
import { loadTasks, saveTasks } from "./storage.js";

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
  tasks.push({
    id: crypto.randomUUID(),
    title,
    category: data.get("category"),
    priority: data.get("priority"),
    due: data.get("due"),
    done: false,
    created: Date.now(),
  });
  saveTasks(tasks);
  form.reset();
  categorySelect.value = fallback;
  categoryChosenByUser = false;
  categoryHelp.textContent = "";
  render();
  titleInput.focus();
});

groups.addEventListener("change", (event) => {
  const task = taskOf(event.target);
  task.done = event.target.checked;
  saveTasks(tasks);
  render();
});

groups.addEventListener("click", (event) => {
  if (!event.target.matches(".delete")) return;
  const task = taskOf(event.target);
  if (!confirm(`Delete "${task.title}"?`)) return;
  tasks = tasks.filter((t) => t !== task);
  saveTasks(tasks);
  render();
});

document.querySelector("#reload").addEventListener("click", () => location.reload());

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
  row.querySelector(".priority").textContent = task.priority;
  row.querySelector(".due").textContent = task.due;
  return row;
}

render();

if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
