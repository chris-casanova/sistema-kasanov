# Changelog

All notable changes from **v42** (the previous public version) to **v72**, grouped by area rather than listed version by version.
Dates are 2026. Each item names the version where it landed.

## [v72] · 2026-12-02 · public release

### Architecture: from a monolith to pieces
- **Platform plugs (v63).** `js/adaptadores.js` is now the *only* file that talks to the platform (`window.claude.use`). Everything else goes through its plugs: data, AI, connectors, permissions, identity, downloads. Moving the app off Claude means rewriting that one file. `tools/stats.sh` checks it.
- **Core in its own file (v69).** `js/nucleo.js` holds what three or more parts of the app share: the single data writer, the event bus, error logging, dates and the piece loader, exposed through 5 hooks. The core does not know the pieces; the pieces know the core.
- **Pieces with a manifest (v63–v72).** Lists (`js/piezas/listas.js`), Rumbo (`js/piezas/rumbo.js`) and the Chronicle (`js/piezas/cronica.js`) live in their own files. Each one declares what it owns, writes, emits, listens to and exports, and the tests read the code to confirm the manifest tells the truth. A missing piece does not crash the app: it is replaced by a stub that says "not available".
- **Weight budgets (v69).** Every file has a size budget shown in *Diagnostics → Weight per file*. `index.html` (~1.1 MB) is known technical debt: it shrinks as pieces move out, each move proven with parity tests.

### Agents
- **Full council (v71).** Every mission convenes the 5 guardian agents (learning, career, habits, finance, system). Each dispatch must state the current state of its domain; Odín's synthesis gives one line per domain plus a shared "council direction". If one agent fails, its row says so and the mission continues.
- **Rumbo, the career campaign (v59–v61).** Missions with steps, a main mission and parallel ones, weekly hour budgets, chapters with relics, and the *Threshold*: a local (no AI) verdict that says whether taking a mission is aligned, scattered or a detour from your goal.
- **Better dispatch quality (v47).** Agents cite concrete data, give a duration and a "done when" criterion, and self-review before delivering.
- **Read-only data APIs (v48).** Agents can query 19 small, typed APIs (finance, training, agenda, work, common) instead of receiving everything in the prompt.
- **Fewer calls (v42–v45).** Smaller councils when possible, an economy mode, local answers for simple questions and a saved daily plan.

### Data
- **Event log (v72).** The single writer compares before and after each save (change data capture) and derives flat fact rows, with ids, codes and numbers only and never free text, into `events/<day>`, plus per-collection, per-hour counters split into *yours* and *automatic*. The Chronicle (profile) narrates them with live data.
- **Backup (v62).** Export every collection (28 as of v72) to a JSON file. Backups are personal and are git-ignored.
- **Quick note as the single capture point (v53–v56, v64–v65).** Free text is routed locally to the journal, agenda, lists or money, with confirmation and undo. Smart shopping lists: quantities, units, 8 store zones, learning, "the usual".
- **Firm data contracts (v51, v66).** Each collection has one owner; every suggestion can be undone, and "Undo" is kept separate from "Remove from log".

### Day-to-day
- **Agenda as the center of the day (v49)** with layers: habits, training, study, projects, money.
- **Frictionless day closing (v67)** and a **step-by-step journal** ("Tell me about your day", one question at a time) (v68).
- **Finance (v46, v57, v66):** accounts, subscriptions, a treasury that suggests where idle money could earn more, commitments, and a movement log with undo.
- **New season (v71):** after 7 days without activity, the habit ramp restarts at week 1 (derived, not stored).

### MCP integration (inside claude.ai)
- **Google Calendar:** the Agenda mirrors its events (list, create, update and delete).
- **Claude Code Remote:** reads public GitHub activity (`list_repos`) as signals for the agents and launches the weekly review as a scheduled task (`fire_trigger`).
- Outside claude.ai these capabilities do not exist; the app detects it and hides what needs them.

### Monitoring
- **Diagnostics (v44 onward):** error log with known-warning grouping, load timings, quick-note routing counters, weight per file, piece map with "Copy codex", and an event log card.
- **Claude usage (v42–v43):** calls per day and per call type (planner, agents, APIs, reviews, synthesis, chat…), retries, calls saved by local answers, and estimated tokens sent.

### Tests
- **Regression suite (v61–v72):** 16 Playwright test files run against synthetic data at 1280 px and 400 px, including parity tests that compare a refactored build with the previous one. Last run: 16 of 16 OK, 1,363 counted checks (`docs/test-report-v72.json`).
- **Public smoke test (v72):** `npm test` boots this repo's demo and checks views, a full council mission, the event log and the Chronicle.

### Public build (this repository)
- **Local platform:** `js/runtime.js` provides the same capabilities as claude.ai (local database, Claude through your own API key or a simulated Claude, downloads) and `js/demo.js` seeds invented demo data around today's date.
- **Privacy:** the owner's personal profile, location, finance examples, training data, other people's names and a scheduled-task id were replaced with neutral examples. The app code is otherwise the same as the private v72 build.

## [v42] · 2026-10-16
Previous public version: single page with `js/app.js`, `css/styles.css` and `js/runtime.js`.
