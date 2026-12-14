// Starter categories and keywords (English and French). Editable in the app later.
export const categories = {
  Work: ["meeting", "réunion", "report", "rapport", "client", "boss", "patron", "project", "projet", "presentation", "présentation", "email", "courriel"],
  School: ["homework", "devoir", "exam", "examen", "study", "étudier", "class", "cours", "assignment", "essay", "dissertation", "quiz", "lecture"],
  Admin: ["form", "formulaire", "tax", "impôts", "invoice", "facture", "insurance", "assurance", "passport", "passeport", "contract", "contrat", "bank", "banque", "appointment", "rendez-vous", "paperwork", "papiers"],
  Home: ["clean", "nettoyer", "ménage", "laundry", "lessive", "buy", "acheter", "groceries", "courses", "furniture", "meuble", "repair", "réparer", "dishes", "vaisselle"],
  "Game Dev": ["game", "jeu", "level", "niveau", "sprite", "shader", "unity", "godot", "unreal", "gameplay", "playtest", "asset"],
  Dev: ["code", "bug", "commit", "refactor", "deploy", "déployer", "api", "script", "repo", "fix", "debug"],
  "Music Production": ["mix", "mixage", "plugin", "synth", "synthé", "sample", "beat", "master", "mastering", "daw", "melody", "mélodie", "track", "preset"],
};

// Category for entries that match no keyword.
export const fallback = "Inbox";

// "Réunion" and "reunion" compare equal.
function plain(text) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
}

// Returns the category with the most keyword matches, and the keywords that matched.
export function suggest(title) {
  const words = plain(title).split(/[^\p{L}\p{N}-]+/u);
  let best = { category: fallback, matches: [] };
  for (const [category, keywords] of Object.entries(categories)) {
    const matches = keywords.filter((keyword) => {
      const word = plain(keyword);
      return words.includes(word) || words.includes(word + "s");
    });
    if (matches.length > best.matches.length) best = { category, matches };
  }
  return best;
}
