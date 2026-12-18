import { loadCalendar, saveCalendar } from "./storage.js";

// School days and holidays come from this file in the private backup repo, never from this public one.
const path = "calendar.json";

const grid = document.querySelector("#month");
const monthName = document.querySelector("#month-name");
const summary = document.querySelector("#calendar-summary");
const help = document.querySelector("#calendar-help");
const dayDialog = document.querySelector("#day-dialog");
// Lists in calendar.json that set a day's kind; a weekday in none of them is a work day.
const lists = { holiday: "holidays", school: "school", work: "work", off: "off" };

const iso = (date) => date.toLocaleDateString("sv-SE");
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// "" for days off, weekends and days outside the contract; otherwise holiday, school or work.
function kindOf(date, calendar) {
  const day = iso(date);
  if (!calendar || day < calendar.start || day > calendar.end) return "";
  const set = Object.keys(lists).find((kind) => calendar[lists[kind]]?.includes(day));
  if (set) return set === "off" ? "" : set;
  return date.getDay() % 6 === 0 ? "" : "work";
}

export function setupCalendar(readPrivate, writePrivate) {
  // One upload at a time, so two quick edits never race for the same file version.
  let queue = Promise.resolve();

  // Sends the device's copy; pending marks it as not on GitHub yet, so opening the Calendar does not replace it.
  function upload() {
    queue = queue.then(async () => {
      const calendar = loadCalendar();
      help.textContent = "Saving to GitHub...";
      try {
        await writePrivate(path, JSON.stringify({ ...calendar, pending: undefined }, null, 1));
        if (JSON.stringify(loadCalendar()) === JSON.stringify(calendar)) saveCalendar({ ...calendar, pending: undefined });
        help.textContent = "Saved.";
      } catch (error) {
        help.textContent = `Saved on this device; it goes to GitHub next time. ${error.message}`;
      }
    });
    return queue;
  }
  const shown = new Date();
  shown.setDate(1);

  function render() {
    const calendar = loadCalendar();
    const today = iso(new Date());
    monthName.textContent = shown.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
    // Monday first: getDay() is 0 for Sunday.
    const cells = [...Array((shown.getDay() + 6) % 7)].map(() => document.createElement("span"));
    const count = { school: 0, work: 0 };
    for (const date = new Date(shown); date.getMonth() === shown.getMonth(); date.setDate(date.getDate() + 1)) {
      const kind = kindOf(date, calendar);
      if (kind in count) count[kind]++;
      const cell = document.createElement("button");
      cell.type = "button";
      cell.className = `day ${kind}`;
      cell.dataset.day = iso(date);
      cell.textContent = date.getDate();
      cell.setAttribute("aria-label", `${date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}: ${kind || "off"}`);
      cell.disabled = !calendar || iso(date) < calendar.start || iso(date) > calendar.end;
      if (iso(date) === today) cell.setAttribute("aria-current", "date");
      cells.push(cell);
    }
    grid.replaceChildren(...cells);
    const next = calendar?.school.find((day) => day > today);
    summary.hidden = !calendar;
    summary.textContent = `${plural(count.school, "school day")} and ${plural(count.work, "work day")} this month.`
      + (next ? ` Next school day: ${new Date(`${next}T00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}.` : "");
  }

  // Shows the saved copy at once, then sends it if it has unsent edits, else takes the newest one from GitHub.
  async function refresh() {
    render();
    if (loadCalendar()?.pending) return upload();
    try {
      const file = await readPrivate(path);
      if (file === null) throw new Error(`No ${path} in the backup repository.`);
      saveCalendar(JSON.parse(file.text));
      help.textContent = "";
      render();
    } catch (error) {
      help.textContent = loadCalendar() ? "" : error.message;
    }
  }

  for (const [id, step] of [["#prev-month", -1], ["#next-month", 1]]) {
    document.querySelector(id).addEventListener("click", () => {
      shown.setMonth(shown.getMonth() + step);
      render();
    });
  }
  grid.addEventListener("click", (event) => {
    const day = event.target.closest(".day")?.dataset.day;
    if (!day) return;
    dayDialog.dataset.day = day;
    dayDialog.querySelector("h2").textContent = new Date(`${day}T00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    dayDialog.returnValue = "";
    dayDialog.showModal();
  });

  // Moves the day into the chosen list, then writes calendar.json back to GitHub, over any other version.
  dayDialog.addEventListener("close", async () => {
    const kind = dayDialog.returnValue;
    const calendar = loadCalendar();
    if (!(kind in lists) || !calendar) return;
    const day = dayDialog.dataset.day;
    for (const name of Object.values(lists)) calendar[name] = (calendar[name] ?? []).filter((d) => d !== day);
    calendar[lists[kind]].push(day);
    calendar[lists[kind]].sort();
    saveCalendar({ ...calendar, pending: true });
    render();
    upload();
  });

  const onCalendar = () => location.hash === "#calendar" && refresh();
  addEventListener("hashchange", onCalendar);
  onCalendar();
}
