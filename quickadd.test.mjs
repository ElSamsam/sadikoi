// Run with: node quickadd.test.mjs
import assert from "node:assert/strict";
import { parseQuickAdd } from "./quickadd.js";

const lists = ["Work", "Game Dev", "Home"];

assert.deepEqual(parseQuickAdd("Send report #work p1 ! demain", lists),
  { category: "Work", priority: "high", urgent: true, day: "tomorrow", title: "Send report" });
assert.deepEqual(parseQuickAdd("Fix shader #gamedev aujourd’hui", lists),
  { category: "Game Dev", day: "today", title: "Fix shader" });
assert.deepEqual(parseQuickAdd("#unknown tag stays", lists), { title: "#unknown tag stays" });
assert.deepEqual(parseQuickAdd("constructor p4 Hello!", lists), { title: "constructor p4 Hello!" });
assert.deepEqual(parseQuickAdd("  ! p3 ", lists), { urgent: true, priority: "low", title: "" });

console.log("quickadd: all checks pass");
