# Todo App: Plan v8

## Target
- Device: Samsung A54 (Android)
- Privacy: all data stays on the phone. No Google or third-party services. No analytics.
- Languages for entries: English and French.
- Dev machines: Ubuntu 22.04 (school), Windows (home). Android Studio runs on both.

## Build path
1. PWA (HTML, CSS, JavaScript, no framework). Hosted as static files on GitHub Pages (public repo, app code only; personal data files never go in the repo). Data in the phone's localStorage for now; IndexedDB when the data outgrows it.
2. Capacitor wrapper early, for native local notifications and alarms.
3. Kotlin rewrite later, once the main features are settled.

## Design
- Tool: Hallmark (Nutlope), app-screen scope.
- Theme: Almanac. Slate paper, ink text, one magenta accent, square corners, rules instead of shadows.
- Fonts: system fonts only. No font is loaded from the network.
- Controls: 44px touch targets.
- States per list: empty, error, full.

## Files (flat, one role each)
- index.html: page and templates
- app.js: screen behaviour
- categories.js: categories, keywords, suggestion
- storage.js: load and save tasks
- crypto.js: passphrase encryption (PBKDF2-SHA256, AES-256-GCM)
- github.js: read and write one file in a repo through the GitHub contents API
- backup.js: Backup section behaviour
- style.css, tokens.css, base.css: look
- sw.js, manifest.webmanifest, icon files: install and offline

## Task fields
Title, category, due date, priority, notes, done.
Priority: low, medium, high.

## Categories and starter keywords
- Work: meeting, réunion, report, rapport, client, boss, patron, project, projet, presentation, présentation, email, courriel
- School (the 42 studies): homework, devoir, exam, examen, study, étudier, class, cours, assignment, essay, dissertation, quiz, lecture
- Learning (own learning outside school): learn, apprendre, tutorial, tutoriel, language, langue, lesson, leçon
- Admin: form, formulaire, tax, impôts, invoice, facture, insurance, assurance, passport, passeport, contract, contrat, bank, banque, appointment, rendez-vous, paperwork, papiers
- Home: clean, nettoyer, ménage, laundry, lessive, buy, acheter, groceries, courses, furniture, meuble, repair, réparer, dishes, vaisselle
- Game Dev: game, jeu, level, niveau, sprite, shader, Unity, Godot, Unreal, gameplay, playtest, asset
- Dev: code, bug, commit, refactor, deploy, déployer, API, script, repo, fix, debug
- Music Production: mix, mixage, plugin, synth, synthé, sample, beat, master, mastering, DAW, melody, mélodie, track, preset
- Music Practice: practice, drums, batterie, guitar, guitare, chanson, song, piano
- Health: doctor, médecin, dentist, dentiste, podologue, vaccin, pharmacie, stretching, étirements, kiné, ordonnance
- Food: recipe, recette, salade, salad, cook, cuisiner, dinner, dîner, repas, meal, chicken, poulet
- Outings: restaurant, resto, cinéma, cinema, patinoire, concert, bar, sortie, soirée, party
- Ideas: idea, idée, someday, brainstorm
- Watch: film, movie, série, serie, watch, regarder, épisode, episode, saison, season
- Inbox: entries that match no keyword.

Categories and keywords are editable inside the app (not built yet).

## Sorting
- Keyword rules per category, English and French. Accents are ignored; a trailing "s" is accepted.
- The category with the most keyword matches is proposed; the user confirms or changes it. On a tie, the category listed first wins.
- A correction can add the entry's word to the chosen category (not built yet).

## Reminders
- One-time (date and time).
- Recurring (daily, weekly, custom).
- Morning notification with the day's plan.
- Delivered by Capacitor local notifications.

## Daily plan
- Today's tasks grouped by category.
- Auto-suggested tasks for the day (from due dates and priority).
- Unfinished tasks roll over to tomorrow.
- User's own model (from their notes): Yesterday / Today / Tomorrow. Today's unfinished tasks move to Yesterday; the next day the user picks which Yesterday tasks to keep in Today. States: To be done, Doing, Will do.

## Weekly plan
- 7-day overview grid.
- Drag tasks between days.
- Weekly review: done vs not done.
- Recurring weekly routines.

## Data and backup (built)
- Tasks live in the phone's localStorage.
- Import from a plain JSON file. Tasks whose id is already saved are skipped.
- Encrypted backup, all on the phone:
  - Cipher: AES-256-GCM. Key: PBKDF2-SHA256, 600,000 rounds, random salt and nonce per backup.
  - File: JSON with version, rounds, salt, nonce and the encrypted block.
  - Passphrase: at least 12 characters, typed twice for a backup, never stored.
- Export and restore through an encrypted file.
- GitHub backup: "Back up to GitHub" encrypts and writes one file to a private repo through the contents API. "Restore from GitHub" downloads, decrypts and replaces the local tasks after a confirmation.
  - Token: fine-grained, one repository, Contents read and write, 90-day expiry. Stored on the phone encrypted with the passphrase.
  - Push runs only when the user taps the button.
- A content security policy limits connections to the app's own address and api.github.com.
- The service worker caches only the app's own files; GitHub calls pass through.
- A backup is a snapshot: restore replaces local tasks.
- Backup reminder banner (not built).

## Screens (draft)
Bottom navigation with 4 tabs and an add button.
1. Today: today's tasks grouped by category, suggested tasks, rolled-over tasks.
2. Week: 7-day grid, drag between days, weekly review, routines.
3. All tasks: list filtered by category, priority or done.
4. Settings: categories and keywords, reminders, backup (export, import, GitHub push).
- Add task: title field first; the suggested category appears below it; due date, priority, reminder and notes follow.

## Build log
- Slice 1 (built): one screen with the add-task form, category suggestion, and the task list grouped by category with done and delete. Installable as a PWA, works offline.
- Slice 1.5 (built): notes field, new categories (Music Practice, Health, Food, Outings, Ideas, Watch, Learning), JSON file import. ColorNote lists were sorted by hand into a separate import file kept off the repo.
- Slice 1.6 (built): encrypted file export and restore, GitHub backup and restore, content security policy.

## Open items
- Slice 2: edit task (needed to move a task to another category), Today screen with Yesterday / Today / Tomorrow, tab navigation.
- Collapsible category groups (the Watch group has 46 rows).
- Backup reminder banner.
- Merging two devices' changes (needs an edit date on each task).
- Capacitor setup steps.
