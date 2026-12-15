// Starter categories and keywords (English and French). Editable in the app later.
export const categories = {
  Work: ["meeting", "réunion", "report", "rapport", "client", "boss", "patron", "project", "projet", "presentation", "présentation", "email", "courriel"],
  School: ["homework", "devoir", "exam", "examen", "study", "étudier", "class", "cours", "assignment", "essay", "dissertation", "quiz", "lecture"],
  Learning: ["learn", "apprendre", "tutorial", "tutoriel", "language", "langue", "lesson", "leçon"],
  Admin: ["form", "formulaire", "tax", "impôts", "invoice", "facture", "insurance", "assurance", "passport", "passeport", "contract", "contrat", "bank", "banque", "appointment", "rendez-vous", "paperwork", "papiers"],
  Home: ["clean", "nettoyer", "ménage", "laundry", "lessive", "buy", "acheter", "groceries", "courses", "furniture", "meuble", "repair", "réparer", "dishes", "vaisselle"],
  "Game Dev": ["game", "jeu", "level", "niveau", "sprite", "shader", "unity", "godot", "unreal", "gameplay", "playtest", "asset"],
  Dev: ["code", "bug", "commit", "refactor", "deploy", "déployer", "api", "script", "repo", "fix", "debug"],
  "Music Production": ["mix", "mixage", "plugin", "synth", "synthé", "sample", "beat", "master", "mastering", "daw", "melody", "mélodie", "track", "preset"],
  "Music Practice": ["practice", "drums", "batterie", "guitar", "guitare", "chanson", "song", "piano"],
  Health: ["doctor", "médecin", "dentist", "dentiste", "podologue", "vaccin", "pharmacie", "stretching", "étirements", "kiné", "ordonnance"],
  Food: ["recipe", "recette", "salade", "salad", "cook", "cuisiner", "dinner", "dîner", "repas", "meal", "chicken", "poulet"],
  Outings: ["restaurant", "resto", "cinéma", "cinema", "patinoire", "concert", "bar", "sortie", "soirée", "party"],
  Ideas: ["idea", "idée", "someday", "brainstorm"],
  Watch: ["film", "movie", "série", "serie", "watch", "regarder", "épisode", "episode", "saison", "season", "book", "livre", "roman", "novel"],
};

// Colours offered for categories the user adds: tile background and text.
export const customColours = [
  { name: "Rose", bg: "#FFD6E8", ink: "#5C1236" },
  { name: "Aqua", bg: "#C9F2F0", ink: "#0B4744" },
  { name: "Lime", bg: "#E5F5B8", ink: "#3A4A08" },
  { name: "Apricot", bg: "#FFE0C2", ink: "#5E3108" },
  { name: "Periwinkle", bg: "#D8E2FF", ink: "#1B2A66" },
  { name: "Lilac", bg: "#F0D9FF", ink: "#4A1766" },
  { name: "Butter", bg: "#FFF1B8", ink: "#544105" },
  { name: "Mint", bg: "#D6F5D6", ink: "#1A4A1A" },
];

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
