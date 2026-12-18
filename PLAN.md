# Todo App: Plan v14

## Target
- Device: Samsung A54 (Android)
- Privacy: all data stays on the phone. No Google or third-party services. No analytics.
- Languages for entries: English and French.
- Dev machines: Ubuntu 22.04 (school), Windows (home). Android Studio runs on both.

## Build path
1. PWA (HTML, CSS, JavaScript, no framework). Hosted as static files on GitHub Pages (public repo, app code only; personal data files never go in the repo). Data in the phone's localStorage for now; IndexedDB when the data outgrows it.
2. Capacitor wrapper early, for native local notifications and alarms. Set up: Capacitor 9, Android project in android/, `npm run android` copies the app into it, Needs Node 24 (in ~/.local/node on the school machine).
   - The app loads the live site (server.url in capacitor.config.json), so every push reaches the phone on its own: opening the app loads the newest files, and coming back to it reloads when a newer version is online. A popup says when the app was updated. Capacitor's docs call server.url "not intended for production"; fine for a personal app installed by hand.
   - Its storage belongs to the site's address inside the app, separate from the phone browser's; the automatic sync brings the tasks across.
   - Native changes (a new plugin) still need one install from Android Studio (Run with the phone on USB debugging).
   - Plugins: @capacitor/app, whose native handler makes the back button go to the previous screen instead of closing the app.
3. Kotlin rewrite later, once the main features are settled.

## Design
- Theme: Night ink. Near-black ground, one pastel colour per list (set in style.css), rounded tiles.
- Chosen from three directions on a design canvas (Pastel tiles, Night ink, Almanac ledger); kept Pastel tiles' top nav.
- Importance: a 10px dot, green (low), orange (medium), red (high); high titles in bold.
- Fonts: system fonts only. No font is loaded from the network.
- Controls: 44px touch targets.
- States per list: empty, error, full.

## Files (flat, one role each)
- index.html: page and templates
- app.js: screen behaviour
- reorder.js: tap, hold and drag to reorder dashboard tiles; hold and release to resize
- quickadd.js: shortcuts typed in a task title (tested by quickadd.test.mjs, run with node)
- categories.js: categories, keywords, suggestion
- storage.js: load and save tasks; each save of tasks or categories starts an automatic sync
- crypto.js: passphrase encryption (PBKDF2-SHA256, AES-256-GCM)
- keystore.js: keeps the passphrase in IndexedDB as a non-extractable key
- calendar.js: month view of work, school and holiday days
- github.js: read and write one file in a repo through the GitHub contents API
- backup.js: Backup section behaviour
- style.css, tokens.css, base.css: look
- sw.js, manifest.webmanifest, icon files: install and offline

## Task fields
Title, category, due date, priority, notes, done, urgent, kind, day.
Priority (shown as importance): low, medium, high.
Urgent: true or false, set with the Urgent button; independent of priority.
Kind (Watch only): book, film or series.
Day: the date (YYYY-MM-DD) the task is planned for, set with Plan for (Later, Today, Tomorrow) or a Quick Add word.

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
- Watch: film, movie, série, serie, watch, regarder, épisode, episode, saison, season, book, livre, roman, novel
- Urgent: not a stored category. It lists every task marked urgent, which also stays in its own list. Always the first tile.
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

## Daily plan (built)
- Today: tasks planned for today, plus open tasks due today or earlier; done ones stay at the bottom.
- From yesterday: unfinished tasks planned for an earlier day, each with Keep to move it to today (the user's Yesterday / Today / Tomorrow model, like Microsoft To Do's suggestions).
- Tomorrow: tasks planned or due tomorrow.
- Not built: states To be done, Doing, Will do.

## Quick Add (built)
Typed in the task title, removed from the saved title: #list (accents, spaces and dashes ignored), ! urgent, p1 p2 p3 importance, today / aujourd'hui / tomorrow / demain plan the day.

## Matrix (built)
Eisenhower quadrants from two existing fields: urgent (the Urgent button) and important (high importance). Urgent and important, Important not urgent, Urgent not important, Neither; 5 rows each, then a count.

## Weekly plan
- 7-day overview grid.
- Drag tasks between days.
- Weekly review: done vs not done.
- Recurring weekly routines.

## Data and backup (built)
- Tasks and categories live in the phone's localStorage.
- Import from a plain JSON file. Tasks whose id is already saved are skipped.
- Encrypted backup, all on the phone:
  - Cipher: AES-256-GCM. Key: PBKDF2-SHA256, 600,000 rounds, random salt and nonce per backup.
  - File: JSON with version, rounds, salt, nonce and the encrypted block.
  - Passphrase: at least 12 characters, typed once per device in a prompt shown at startup until it is saved. Kept as a non-extractable WebCrypto key in IndexedDB: the app can use it, no script can read it back.
- Export and restore through an encrypted file.
- GitHub backup: one encrypted file in a private repo, written and read through the contents API. No manual buttons.
  - Token: fine-grained, one repository, Contents read and write, 90-day expiry. Stored on the phone encrypted with the passphrase.
  - Auto sync: 1.5 seconds after any change to tasks or categories, at startup, and when the app comes back to the front.
  - The last change wins: a device with unsent changes overwrites GitHub; an unchanged device takes a newer GitHub version. A device's first sync keeps tasks from both sides, then uploads them.
  - calendar.json follows the same rule: an edit overwrites GitHub, and an edit made offline is sent the next time the Calendar opens.
  - The backup holds tasks and added categories; older backups without categories leave the device's own.
- A content security policy limits connections to the app's own address and api.github.com.
- The service worker caches only the app's own files; GitHub calls pass through.
- A backup is a snapshot: restore replaces local tasks (and categories, when the backup has them).
- Backup reminder banner (not built).

## Screens (built)
Top nav: home button, High / Mid / Low chips (each lists every task of that importance across lists), calendar button, sync button. Each screen has its own address (#, #list=Work, #list=High, #calendar, #sync), so the back gesture works. Footer: Last update, the deploy time of the running version.
1. Dashboard: Urgent tile first and full width, then Today and Matrix, then one tile per list with tasks (and lists the user added). Tap and hold a tile to drag it; hold still for 2 seconds (or right-click) to choose Small (count), Wide (top 3 tasks) or Large (top 6). Order and sizes are kept on this device only. [+] at bottom right opens a menu: New task or New category (name and one of 8 pastel colours).
2. List: tasks sorted open first, then by importance, due date, age. Rows show Edit and Delete; the Urgent list names each task's own list. Watch has All / Book / Film / Series filters; High, Mid and Low filter by list or Watch type.
3. Calendar: one month at a time, Monday first; work days green, school days blue, holidays lilac, today outlined; counts for the month and the next school day. Dates come from calendar.json in the private backup repo (start, end, school dates, holidays), read with the GitHub token and kept on the device.
4. Sync: passphrase; GitHub settings, encrypted file and import folded underneath. Calendar days are edited by tapping them: Work, School, Holiday or Day off.
- Windows (New task, New category, tile size) close on a tap outside, like Cancel; leaving a screen closes them.
5. Today and Matrix: see above.
- New task / Edit: task (with Quick Add), category (suggested), Type (Watch only), Urgent, Plan for, importance; due date and notes folded.
- Later: Week, editing and deleting categories and keywords, reminders.

## Build log
- Slice 1 (built): one screen with the add-task form, category suggestion, and the task list grouped by category with done and delete. Installable as a PWA, works offline.
- Slice 1.5 (built): notes field, new categories (Music Practice, Health, Food, Outings, Ideas, Watch, Learning), JSON file import. ColorNote lists were sorted by hand into a separate import file kept off the repo.
- Slice 1.6 (built): encrypted file export and restore, GitHub backup and restore, content security policy.
- Slice 1.7 (built): edit task; Sync from GitHub, which replaces local tasks only when GitHub holds a newer version and asks first if this device has unsaved changes; Back up warns before overwriting another device's backup.
- Slice 1.8 (built): Night ink redesign with dashboard tiles, top nav, Urgent list, importance dots and New task dialog.
- Slice 1.9 (built): Watch type and filters; Urgent button separate from importance; tap, hold and drag to reorder tiles.
- Slice 1.10 (built): Last update footer; New category; resizable tiles with task previews; Capacitor 9 Android project.
- Slice 2 (built): Today with From yesterday and Tomorrow; Quick Add shortcuts; Matrix. Ideas taken from Things 3, Apple Reminders, Microsoft To Do, Todoist and TickTick.
- Slice 2.1 (built): Android app loads the live site with an Update app button; service worker checks for new files on every load and takes over at once; back button navigates; 2-second hold for tile size; tap outside closes windows.
- Slice 2.2 (built): automatic sync on every change and on opening; categories in the backup; passphrase typed once and kept as a non-extractable key; nav with home button and importance chips.
- Slice 2.3 (built): High, Mid and Low lists filter by the lists and Watch types their tasks have; Watch keeps its type filters.
- Slice 2.4 (built): Calendar of the work-study contract (18 Dec 2026 to 7 Sep 2028) from calendar.json in the private repo; nav chips renamed High / Mid / Low.
- Slice 2.5 (built): calendar days editable; last-change-wins sync with no manual buttons; App updated popup; passphrase prompt at startup; automatic update on resume.

## Open items
- Reminders through Capacitor local notifications (the main reason for the Android app).
- Set a type on the 46 imported Watch items.
- Tile order and tile sizes are not part of the backup, so each device keeps its own; a list a restored task names still shows, in grey.
- Backup reminder banner.
- Merging two devices' changes task by task (needs an edit date on each task); today the last device to sync replaces the other's whole list.
- Capacitor setup steps.
