import { encrypt, decrypt, passphraseKey } from "./crypto.js";
import { loadKey, saveKey } from "./keystore.js";
import { readFile, writeFile } from "./github.js";
import { hasUnsyncedChanges, markSynced, loadCategories } from "./storage.js";

const settingsKey = "todo.github";

const fields = document.querySelector("#backup-fields");
const help = document.querySelector("#backup-help");
const passphraseInput = document.querySelector("#passphrase");
const repoInput = document.querySelector("#github-repo");
const pathInput = document.querySelector("#github-path");
const tokenInput = document.querySelector("#github-token");
const tokenHelp = document.querySelector("#token-help");
const restoreInput = document.querySelector("#restore-file");

function say(message, isError = false) {
  help.textContent = message;
  help.classList.toggle("is-error", isError);
}

function loadSettings() {
  return JSON.parse(localStorage.getItem(settingsKey) ?? "{}");
}

// Remembers which GitHub version this device matches, so Sync can tell when another device wrote a newer one.
// upToDate is false when the tasks changed while the backup was being sent.
function saveSyncedSha(sha, upToDate = true) {
  localStorage.setItem(settingsKey, JSON.stringify({ ...loadSettings(), sha }));
  if (upToDate) markSynced();
}


function showSettings() {
  const settings = loadSettings();
  repoInput.value = settings.repo ?? "";
  pathInput.value = settings.path ?? "tasks.backup.json";
  tokenHelp.textContent = settings.token
    ? "A token is saved, encrypted with your passphrase. Leave this empty to keep it."
    : "No token saved yet.";
  loadKey().then((key) => { passphraseInput.placeholder = key ? "Saved on this device" : ""; });
}

// The typed passphrase, or else the one saved on this device.
async function passphraseFor(isBackup) {
  const typed = passphraseInput.value;
  if (typed === "") return (await loadKey()) ?? Promise.reject(new Error("Enter your passphrase."));
  if (isBackup && typed.length < 12) throw new Error("Use a passphrase of at least 12 characters.");
  return typed;
}

async function remember(passphrase) {
  if (typeof passphrase !== "string") return;
  await saveKey(await passphraseKey(passphrase));
  passphraseInput.value = "";
  showSettings();
}

async function run(action) {
  fields.disabled = true;
  say("Working...");
  try {
    await action();
  } catch (error) {
    say(error.message, true);
  } finally {
    fields.disabled = false;
  }
}

export function setupBackup(getTasks, replaceTasks) {
  // What a backup holds; compared before and after an upload to spot edits made meanwhile.
  const content = () => JSON.stringify([getTasks(), loadCategories()]);

  function snapshot() {
    const tasks = getTasks();
    if (tasks === null) throw new Error("The saved tasks could not be read, so there is nothing to back up.");
    return JSON.stringify({ version: 1, saved: new Date().toISOString(), tasks, categories: loadCategories() });
  }

  // Returns true if the tasks were replaced. ask=false skips the confirmation.
  async function restoreFrom(blob, ask = true) {
    const passphrase = await passphraseFor(false);
    let text;
    try {
      text = await decrypt(blob, passphrase);
    } catch {
      throw new Error("Wrong passphrase, or this is not a backup file.");
    }
    const backup = JSON.parse(text);
    if (!Array.isArray(backup.tasks)) throw new Error("This backup holds no task list.");
    const current = getTasks() ?? [];
    if (ask && !confirm(`Replace the ${current.length} tasks on this device with the ${backup.tasks.length} tasks in the backup? Changes here that were not backed up will be lost.`)) {
      say("Restore cancelled.");
      return false;
    }
    // Backups made before categories were synced hold none; this device then keeps its own.
    replaceTasks(backup.tasks, backup.categories);
    say(`Restored ${backup.tasks.length} tasks.`);
    return true;
  }

  async function githubAccess() {
    const settings = loadSettings();
    if (!settings.repo || !settings.token) throw new Error("Save the GitHub settings first.");
    const passphrase = await passphraseFor(false);
    let token;
    try {
      token = await decrypt(settings.token, passphrase);
    } catch {
      throw new Error("Wrong passphrase for the saved token. Save the GitHub settings again if you changed it.");
    }
    await remember(passphrase);
    return { settings, token, passphrase };
  }

  document.querySelector("#export-file").addEventListener("click", () => run(async () => {
    const blob = await encrypt(snapshot(), await passphraseFor(true));
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([blob], { type: "application/json" }));
    link.download = `tasks-${new Date().toISOString().slice(0, 10)}.backup.json`;
    link.click();
    URL.revokeObjectURL(link.href);
    say("Encrypted file saved.");
  }));

  restoreInput.addEventListener("change", () => run(async () => {
    try {
      await restoreFrom(await restoreInput.files[0].text());
    } finally {
      restoreInput.value = "";
    }
  }));

  document.querySelector("#save-github").addEventListener("click", () => run(async () => {
    const repo = repoInput.value.trim();
    const path = pathInput.value.trim();
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error("Write the repository as owner/name.");
    if (!/^[\w./-]+$/.test(path) || path.includes("..")) throw new Error("The file path has characters that are not allowed.");
    const settings = loadSettings();
    let passphrase;
    if (tokenInput.value.trim() !== "") {
      passphrase = await passphraseFor(true);
      settings.token = await encrypt(tokenInput.value.trim(), passphrase);
    }
    if (!settings.token) throw new Error("Enter a GitHub token.");
    localStorage.setItem(settingsKey, JSON.stringify({ ...settings, repo, path }));
    await remember(passphrase);
    tokenInput.value = "";
    showSettings();
    say("GitHub settings saved.");
  }));

  document.querySelector("#push-github").addEventListener("click", () => run(async () => {
    await passphraseFor(true);
    const { settings, token, passphrase } = await githubAccess();
    const blob = await encrypt(snapshot(), passphrase);
    const existing = await readFile(settings, token);
    if (existing && existing.sha !== settings.sha
      && !confirm("The GitHub backup was written by another device since this one last synced. Overwrite it with the tasks on this device?")) {
      say("Backup cancelled. Press Sync first to get the newer tasks.");
      return;
    }
    saveSyncedSha(await writeFile(settings, token, blob, existing?.sha));
    say("Backup sent to GitHub.");
  }));

  // Replaces local tasks only when GitHub holds a version this device has not seen.
  document.querySelector("#sync-github").addEventListener("click", () => run(async () => {
    const { settings, token } = await githubAccess();
    const file = await readFile(settings, token);
    if (file === null) throw new Error("No backup on GitHub yet. Press Back up to GitHub on the device that has your tasks.");
    if (file.sha === settings.sha) {
      say(hasUnsyncedChanges() ? "GitHub has nothing newer. This device has changes to back up." : "Already up to date.");
      return;
    }
    // Never synced, or local changes not backed up: ask before replacing.
    const ask = !settings.sha || hasUnsyncedChanges();
    if (await restoreFrom(file.text, ask)) saveSyncedSha(file.sha);
  }));

  document.querySelector("#pull-github").addEventListener("click", () => run(async () => {
    const { settings, token } = await githubAccess();
    const file = await readFile(settings, token);
    if (file === null) throw new Error("No backup found in that repository at that path.");
    if (await restoreFrom(file.text)) saveSyncedSha(file.sha);
  }));

  // Sends this device's changes, or takes GitHub's when only GitHub changed. Never overwrites changes on both sides.
  async function autoSync() {
    const saved = loadSettings();
    if (!saved.repo || !saved.token || !(await loadKey()) || getTasks() === null) return;
    await run(async () => {
      const { settings, token, passphrase } = await githubAccess();
      const file = await readFile(settings, token);
      if (file && file.sha !== settings.sha) {
        if (hasUnsyncedChanges()) throw new Error("This device and GitHub both changed. Press Sync to take GitHub's tasks, or Back up to keep this device's.");
        await restoreFrom(file.text, false);
        saveSyncedSha(file.sha);
        return;
      }
      if (!hasUnsyncedChanges()) return say("Up to date.");
      const sent = content();
      saveSyncedSha(await writeFile(settings, token, await encrypt(snapshot(), passphrase), file?.sha), content() === sent);
      say("Backed up to GitHub.");
    });
  }

  // One sync at a time, so two uploads never race for the same file version.
  let queue = Promise.resolve();
  const syncSoon = () => (queue = queue.then(autoSync));
  let timer;
  addEventListener("todo-changed", () => {
    clearTimeout(timer);
    timer = setTimeout(syncSoon, 1500);
  });
  // Coming back to the app picks up changes made on another device.
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && syncSoon());

  showSettings();
  syncSoon();

  // Reads another file from the backup repository, such as calendar.json.
  return {
    async readPrivate(path) {
      const { settings, token } = await githubAccess();
      return readFile({ ...settings, path }, token);
    },
    // Returns the new sha; GitHub refuses the write if sha is no longer the file's latest version.
    async writePrivate(path, text, sha) {
      const { settings, token } = await githubAccess();
      return writeFile({ ...settings, path }, token, text, sha);
    },
  };
}
