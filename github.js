// Reads and writes one file in a GitHub repository through the contents API.
const problems = {
  401: "GitHub rejected the token.",
  403: "The token is not allowed to do this on that repository.",
  404: "Repository not found, or the token has no access to it.",
};

async function request(settings, token, options) {
  const url = `https://api.github.com/repos/${settings.repo}/contents/${settings.path}`;
  const headers = { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json" };
  try {
    return await fetch(url, { ...options, headers, cache: "no-store" });
  } catch {
    throw new Error("Could not reach GitHub. Check the connection.");
  }
}

function check(response) {
  if (!response.ok) throw new Error(problems[response.status] ?? `GitHub answered ${response.status}.`);
}

// Returns { sha, text }, or null when the file does not exist yet.
export async function readFile(settings, token) {
  const response = await request(settings, token);
  if (response.status === 404) return null;
  check(response);
  const file = await response.json();
  return { sha: file.sha, text: atob(file.content.replace(/\n/g, "")) };
}

// The text must be plain ASCII, which the encrypted file is. Returns the new file's sha.
export async function writeFile(settings, token, text, sha) {
  const body = JSON.stringify({ message: "Backup", content: btoa(text), sha });
  const response = await request(settings, token, { method: "PUT", body });
  check(response);
  return (await response.json()).content.sha;
}
