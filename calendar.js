import { loadCalendar, saveCalendar } from "./storage.js";

// School days and holidays come from this file in the private backup repo, never from this public one.
const path = "calendar.json";

const grid = document.querySelector("#month");
const monthName = document.querySelector("#month-name");
const summary = document.querySelector("#calendar-summary");
const help = document.querySelector("#calendar-help");

const iso = (date) => date.toLocaleDateString("sv-SE");
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// "" for weekends and days outside the contract; otherwise holiday, school or work.
function kindOf(date, calendar) {
  const day = iso(date);
  if (!calendar || day < calendar.start || day > calendar.end || date.getDay() % 6 === 0) return "";
  if (calendar.holidays.includes(day)) return "holiday";
  return calendar.school.includes(day) ? "school" : "work";
}

export function setupCalendar(readPrivate) {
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
      const cell = document.createElement("span");
      cell.className = `day ${kind}`;
      cell.textContent = date.getDate();
      if (kind) cell.title = kind;
      if (iso(date) === today) cell.setAttribute("aria-current", "date");
      cells.push(cell);
    }
    grid.replaceChildren(...cells);
    const next = calendar?.school.find((day) => day > today);
    summary.hidden = !calendar;
    summary.textContent = `${plural(count.school, "school day")} and ${plural(count.work, "work day")} this month.`
      + (next ? ` Next school day: ${new Date(`${next}T00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}.` : "");
  }

  // Shows the saved copy at once, then the newest one from GitHub.
  async function refresh() {
    render();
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
  const onCalendar = () => location.hash === "#calendar" && refresh();
  addEventListener("hashchange", onCalendar);
  onCalendar();
}
