import { encrypt, decrypt } from "./crypto.js";
import { readFile, writeFile } from "./github.js";

const settingsKey = "todo.github";

const fields = document.querySelector("#backup-fields");
const help = document.querySelector("#backup-help");
const passphraseInput = document.querySelector("#passphrase");
const repeatInput = document.querySelector("#passphrase-repeat");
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

function showSettings() {
  const settings = loadSettings();
  repoInput.value = settings.repo ?? "";
  pathInput.value = settings.path ?? "tasks.backup.json";
  tokenHelp.textContent = settings.token
    ? "A token is saved, encrypted with your passphrase. Leave this empty to keep it."
    : "No token saved yet.";
}

// Backups need a passphrase typed twice, so a typo cannot lock the file.
function passphraseFor(isBackup) {
  const passphrase = passphraseInput.value;
  if (passphrase === "") throw new Error("Enter your passphrase.");
  if (isBackup) {
    if (passphrase.length < 12) throw new Error("Use a passphrase of at least 12 characters.");
    if (passphrase !== repeatInput.value) throw new Error("The two passphrases differ.");
  }
  return passphrase;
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
  function snapshot() {
    const tasks = getTasks();
    if (tasks === null) throw new Error("The saved tasks could not be read, so there is nothing to back up.");
    return JSON.stringify({ version: 1, saved: new Date().toISOString(), tasks });
  }

  async function restoreFrom(blob) {
    const passphrase = passphraseFor(false);
    let text;
    try {
      text = await decrypt(blob, passphrase);
    } catch {
      throw new Error("Wrong passphrase, or this is not a backup file.");
    }
    const backup = JSON.parse(text);
    if (!Array.isArray(backup.tasks)) throw new Error("This backup holds no task list.");
    const current = getTasks() ?? [];
    if (!confirm(`Replace the ${current.length} tasks on this phone with the ${backup.tasks.length} tasks in the backup?`)) {
      say("Restore cancelled.");
      return;
    }
    replaceTasks(backup.tasks);
    say(`Restored ${backup.tasks.length} tasks.`);
  }

  async function githubAccess() {
    const settings = loadSettings();
    if (!settings.repo || !settings.token) throw new Error("Save the GitHub settings first.");
    const passphrase = passphraseFor(false);
    try {
      return { settings, token: await decrypt(settings.token, passphrase) };
    } catch {
      throw new Error("Wrong passphrase for the saved token. Save the GitHub settings again if you changed it.");
    }
  }

  document.querySelector("#export-file").addEventListener("click", () => run(async () => {
    const blob = await encrypt(snapshot(), passphraseFor(true));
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
    if (tokenInput.value.trim() !== "") settings.token = await encrypt(tokenInput.value.trim(), passphraseFor(true));
    if (!settings.token) throw new Error("Enter a GitHub token.");
    localStorage.setItem(settingsKey, JSON.stringify({ ...settings, repo, path }));
    tokenInput.value = "";
    showSettings();
    say("GitHub settings saved.");
  }));

  document.querySelector("#push-github").addEventListener("click", () => run(async () => {
    const passphrase = passphraseFor(true);
    const { settings, token } = await githubAccess();
    const blob = await encrypt(snapshot(), passphrase);
    const existing = await readFile(settings, token);
    await writeFile(settings, token, blob, existing?.sha);
    say("Backup sent to GitHub.");
  }));

  document.querySelector("#pull-github").addEventListener("click", () => run(async () => {
    const { settings, token } = await githubAccess();
    const file = await readFile(settings, token);
    if (file === null) throw new Error("No backup found in that repository at that path.");
    await restoreFrom(file.text);
  }));

  showSettings();
}
