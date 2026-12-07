# DayFlow — Plan Your Day. Stay on Track.

A personal task manager that runs as a single file (`index.html`). No build step, no installs.

## Run it
- **Quickest:** double-click `index.html`. Everything works (tasks, calendar, kanban, projects, in-app reminders). Data is saved in your browser's localStorage.
- **Recommended (enables offline mode + push):** serve the folder over http, e.g. `python3 -m http.server 8000` and open http://localhost:8000.

Data lives in the browser it was created in. To move it between devices, use Settings → Export / Import JSON.

## Reminders — what works and what doesn't
- **In-app reminders, overdue alerts, daily summary, snooze, dismiss:** work while DayFlow is open in a tab (checked every 20 s).
- **Browser notifications:** Settings → Allow. Shown while the tab/app is open or in the background.
- **When the browser is closed:** requires Web Push, which needs a backend. `sw.js` and `server/` provide that structure. Not tested end-to-end (packages could not be installed in the build environment).

### Enable background push
1. `cd server && npm install`
2. `npx web-push generate-vapid-keys`
3. Run with the keys:
   `VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:you@example.com node server.js`
4. Open http://localhost:3000 → Settings → "Set up push". For other devices the site must be served over **HTTPS**.

The app syncs only reminder times (title, body, UTC time) to the server; the server stores them in `server/data.json` and sends a push when due.

## Notes
- Quick add understands: `tomorrow`, `friday`, `next week`, `in 3 days`, `at 5pm`, `#category`, `!high`.
- Attachments ≤ 300 KB are stored inside the task; larger files keep only their name (browser storage is limited).
- Sample data is marked and removable from the dashboard banner or Settings.
