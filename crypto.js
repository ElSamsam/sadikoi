// Passphrase encryption: PBKDF2-SHA256 derives an AES-256-GCM key. The result is a JSON string.
const rounds = 600000;

function toBase64(bytes) {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

function fromBase64(text) {
  return Uint8Array.from(atob(text), (character) => character.charCodeAt(0));
}

// Non-extractable, so it can be stored without exposing the passphrase.
export function passphraseKey(passphrase) {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(passphrase), "PBKDF2", false, ["deriveKey"]);
}

// passphrase is the typed text or a key from passphraseKey.
async function deriveKey(passphrase, salt, iterations) {
  const material = typeof passphrase === "string" ? await passphraseKey(passphrase) : passphrase;
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encrypt(text, passphrase) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(passphrase, salt, rounds);
  const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(text));
  return JSON.stringify({ v: 1, iter: rounds, salt: toBase64(salt), iv: toBase64(iv), data: toBase64(new Uint8Array(data)) });
}

// Throws if the passphrase is wrong, the file was changed, or it is not an encrypted file.
export async function decrypt(blob, passphrase) {
  const file = JSON.parse(blob);
  if (file.v !== 1) throw new Error("Unknown file version.");
  const key = await deriveKey(passphrase, fromBase64(file.salt), file.iter);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromBase64(file.iv) }, key, fromBase64(file.data));
  return new TextDecoder().decode(plain);
}
