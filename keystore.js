// The passphrase is kept only as a non-extractable key: the app can use it, but no script can read it back.
function openStore() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("sadikoi", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("keys");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run(mode, action) {
  const db = await openStore();
  return new Promise((resolve, reject) => {
    const request = action(db.transaction("keys", mode).objectStore("keys"));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export const loadKey = () => run("readonly", (store) => store.get("passphrase"));
export const saveKey = (key) => run("readwrite", (store) => store.put(key, "passphrase"));
