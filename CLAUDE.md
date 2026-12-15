# Todo app

- Local-first task app for a Samsung A54: PWA first, then Capacitor, then possibly Kotlin. The plan is in PLAN.md.
- Plain HTML, CSS and JavaScript modules, standard library only.
- Flat files, one role per file; short functions, clear names, comments only for a non-obvious why.
- Build only what is asked; add an abstraction when a current need calls for it.
- Tasks stay on the phone; the only network call is the encrypted backup to api.github.com.
- Fonts are system fonts; the content security policy in index.html allows the app's own address and api.github.com.
- Personal data (task lists, import files, tokens) lives outside the repo.
- Design: Night ink (dark ground, one pastel colour per list in style.css, importance as a green, orange or red dot); colours and fonts come from tokens.css variables; touch targets are 44px.
- Entries are written in English and French.
- Commit only when asked; stage only to run a requested commit.
- Commit on main and push; GitHub Pages deploys from main.
- Test by serving the folder with `python3 -m http.server` and opening it at phone width.
