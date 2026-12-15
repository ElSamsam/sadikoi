// Quick Add: shortcuts typed in a task title set its fields, as in Todoist.
// #List picks the list, ! marks it urgent, p1 p2 p3 set importance, today or tomorrow plans the day.
const priorities = { p1: "high", p2: "medium", p3: "low" };
const days = { today: "today", "aujourd'hui": "today", auj: "today", tomorrow: "tomorrow", demain: "tomorrow" };

// "#gamedev", "#Game-Dev" and "#game_dév" all name "Game Dev".
function plain(text) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[\s_-]/g, "");
}

// Returns { title } plus category, urgent, priority and day ("today" or "tomorrow") when typed.
export function parseQuickAdd(text, listNames) {
  const fields = {};
  const kept = [];
  for (const word of text.trim().split(/\s+/).filter(Boolean)) {
    const lower = word.toLowerCase().replace("’", "'");
    const list = word.startsWith("#") && listNames.find((name) => plain(name) === plain(word.slice(1)));
    if (list) fields.category = list;
    else if (word === "!") fields.urgent = true;
    else if (Object.hasOwn(priorities, lower)) fields.priority = priorities[lower];
    else if (Object.hasOwn(days, lower)) fields.day = days[lower];
    else kept.push(word);
  }
  fields.title = kept.join(" ");
  return fields;
}
