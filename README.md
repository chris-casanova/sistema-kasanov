# Sistema KASANOV

**A personal command center run by a squad of AI agents.** One page, no server, no framework, no build step.
Six agents, each one a mythological figure with its own room on a pixel-art map, help one person keep their habits, move their career forward, review what they learn, look after their money and make decisions based on their own data.

### ▶ [Open the live demo](https://chris-casanova.github.io/sistema-kasanov/) · English or Spanish · no account, no cost

![Command center](docs/screenshots/command-center.png)

**Try it in one minute:** the live demo opens on a start screen with three paths: **try the demo** (invented data and a simulated Claude, plus a 1-minute guided tour), **use it with your data** (start empty or load a backup), or **enter with your own Anthropic API key** so the agents answer with the real Claude. Everything stays in your browser. You can also clone the repo and open `index.html`. Details in [Run it](#run-it).

The interface speaks **English and Spanish** (switch it in the top bar or in Settings). It was built in Spanish for its author's daily use; since v73 a translation layer renders it in English without touching the Spanish original.

---

## What problem it solves

Productivity apps store what you did, but they do not tell you what to do next or why. KASANOV keeps one person's daily data (habits, study, training, journal, projects, money, agenda) in one place and puts a **council of agents** on top of it:

| Agent | Domain | What it does |
|---|---|---|
| **Odín** | Orchestrator | Receives your request, convenes the council, resolves conflicts between agents and proposes 1 to 3 actions with a time and a "done when" criterion. |
| **Atenea** | Learning | Reads your study log and review cards; turns what you learn into spaced-repetition cards. |
| **Jano** | Career (*Rumbo*) | Guards your main mission and its steps, and checks new ideas against your goal before you take them. |
| **Heracles** | Habits, energy, training | Tracks adherence, streaks and training sessions; adjusts weekly demand. |
| **Moneta** | Finance | Speaks in numbers: emergency fund, idle money, commitments, yes/no on spending. |
| **Hefesto** | System | Audits how the system itself is used and where it creaks. |

Two rules shape everything: **local first** (most answers and checks run in the browser without calling Claude) and **nothing changes without you** (agents propose; you approve with one tap, and every change can be undone).

## Screenshots

| Start screen: three ways in | Guided tour: the council on a mission |
|---|---|
| ![Start screen](docs/screenshots/start-screen.png) | ![Tour](docs/screenshots/tour-council.png) |
| **Council mission: 5 dispatches + synthesis** | **Heading (*Rumbo*): main mission, steps, hours, chapter** |
|---|---|
| ![Council](docs/screenshots/council.png) | ![Rumbo](docs/screenshots/rumbo.png) |
| **Chronicle: narrated from the event log** | **Diagnostics: piece map read from the manifests** |
| ![Chronicle](docs/screenshots/chronicle.png) | ![Piece map](docs/screenshots/piece-map.png) |

Mobile (400 px): [start screen](docs/screenshots/mobile-start-screen.png) · [Rumbo](docs/screenshots/mobile-rumbo.png) · [Chronicle](docs/screenshots/mobile-chronicle.png).
All screenshots come from the demo data in this repo and are regenerated with `npm run screenshots`.

## Architecture

```mermaid
flowchart TB
  subgraph Platform
    A1["claude.ai artifact<br/>(db · sample · mcp · downloads)"]
    A2["js/runtime.js<br/>local platform: localStorage db,<br/>your API key or simulated Claude"]
  end
  G["js/publico.js · public layer<br/>start screen · key settings · tour"]
  G -.-> A2
  P["js/adaptadores.js<br/>the plugs: the ONLY file that calls the platform"]
  C["js/nucleo.js · the core<br/>single data writer · event bus · event log (CDC) · error log · piece loader"]
  subgraph Pieces["Pieces with a manifest"]
    L["Lists<br/>js/piezas/listas.js"]
    R["Rumbo<br/>js/piezas/rumbo.js"]
    K["Chronicle<br/>js/piezas/cronica.js"]
  end
  I["index.html<br/>views + agent orchestration<br/>(monolith being split, see Technical debt)"]
  A1 --> P
  A2 --> P
  P --> C
  C --> L & R & K & I
```

- **Plugs (`js/adaptadores.js`).** The app was born as a claude.ai artifact. Since v63 only this file touches the platform; data, AI, connectors, permissions, identity and downloads are thin wrappers with the same shape. Running elsewhere means rewriting this one file, and that is exactly what this repo does with `js/runtime.js`.
- **Public layer (`js/publico.js`, v76).** The start screen, the API key settings, the data options and the guided tour sit *on top of* the app without changing it: they only talk to `js/runtime.js` and to the same hooks the smoke test uses. Inside claude.ai the file does nothing.
- **Two languages (`js/idioma/en.js`, v73).** A gettext-style catalog (2,172 entries: the Spanish text is the key) and a translator in the core that subtitles the screen and adds one line to each Claude call. The Spanish original stays byte-identical, and nothing from the dictionary reaches the database.
- **Core (`js/nucleo.js`).** It is the one place that writes data, so every save goes through the same path: it is logged, it is counted, and it can derive facts. Pieces receive what they need through hooks; the core never imports a piece.
- **Pieces with a manifest.** Each piece declares in its own file what it owns, which collections it writes and through which function, what it emits, listens to and exports, its size budget, and (since v72) the facts it derives. The test suite reads the code to confirm the manifest is true, and *Diagnostics → Piece map* renders it. A piece that fails to load is replaced by a stub that says "not available"; the rest of the app keeps working.

### How a council mission works

1. **Planner** (1 call): Odín reads your request and assigns a task to each agent.
2. **Dispatches** (5 calls): each agent receives *only its own sources* plus the previous dispatches and answers in JSON: finding, evidence, recommendation (duration and "done when"), confidence, the current state of its domain and proposed changes.
3. **Self-review**: a dispatch without concrete data, without a "done when" criterion, or that repeats something you marked "doesn't apply" is sent back once to be fixed.
4. **Synthesis** (1 call): Odín integrates the dispatches, explains how it resolved conflicts, writes one line per domain and the council's shared direction, and updates the state board.
5. You rate each dispatch (*Useful / Already knew / Doesn't apply*). Each agent keeps "what works with you" and "what doesn't" in its dossier and reads it before recommending again.

### MCP integration

Inside claude.ai the app uses the artifact's `mcp` capability with two connectors:

- **Google Calendar:** the Agenda mirrors your events (`list_events`, `create_event`, `update_event`, `delete_event`).
- **Claude Code Remote:** reads your GitHub repositories (`list_repos`) so the agents see real activity as signals, and starts the weekly review as a scheduled task (`fire_trigger`).

Outside claude.ai there are no connectors: the app detects it and hides what needs them. In the public build the scheduled-task id is empty (`TRIGGER_ID` in `index.html`).

## How it is measured

- **Diagnostics** (gear icon → *Diagnóstico*): error log with known warnings grouped, load timings, quick-note routing counters, **weight per file against its budget**, the **piece map**, and the **event log** card (rows per day, the 400-row cap, failed saves).
- **Claude usage** (gear icon → *Uso de Claude*): calls per day and per type (planner, agents, APIs, reviews, synthesis, chat, …), retries, calls saved by local answers and estimated tokens sent.

## The data story

```
every save ──► single writer (core) ──► compares before/after (change data capture)
                                       └─► flat fact rows in events/<day>: {t, k, g, by, id, v, a, s}
                                           ids, codes and numbers only; never free text
                                       └─► counters per collection and hour: yours (c) vs automatic (ca)
events/ ──► Chronicle (narrates rows with live data) ──► backup JSON ──► next: a DuckDB warehouse
```

Facts are **derived** by a pure rule declared in each piece's manifest, *after* a save that succeeded, so a fact cannot be forgotten and an *Undo* leaves its own fact. Because rows never carry text, the log is safe to analyze, and the sentence is built only when reading. The next step on the roadmap is a small warehouse (star schema in DuckDB) loaded from the backup file.

## Tests

| Suite | Where | What it covers | Numbers |
|---|---|---|---|
| **Smoke test** | `tests/smoke.mjs` (this repo) | **Public layer:** start screen and its language switch, the three paths, the guided tour (6 stops), language in the top bar, the API key against a *simulated* Anthropic API (test, save, a council mission through the API, delete; the key never reaches the database), a backup downloaded from the app and loaded in a fresh browser, starting empty. **The app, in Spanish and English at 1280 px and 400 px:** 10 main views, 19 data APIs, a full council mission, the event log row (and that it has no text), the Chronicle, the backup contract, no overflow, no console errors | `npm test` prints the count (121 checks at v77) |
| **Regression suite** | Private test bench (Playwright, synthetic data) | 19 test files from v58 to v77: contracts, parity of each refactor against the previous build, agents with a simulated Claude, the English layer, layouts at 1280 and 400 px | 19 of 19 OK, 1,506 counted checks, 552 s, see [`docs/test-report-v77.json`](docs/test-report-v77.json) |

The regression suite stays private because it compares against earlier builds; its last report is included as is. Two habits that came from it: **a real bug becomes a test exactly as it happened**, and **every extraction from the monolith is proven with parity** (the refactored build must leave the database identical to the previous one).

## Technical debt, with a plan

`index.html` weighs ~1.1 MB: it started as a single file and grew with the features. Breaking it up is a planned phase and not a rewrite:

- **Measure first:** before a block moves, a script lists what it uses and who uses it.
- **Move, don't rewrite:** the block goes to its own file as it is; what it needs from outside is lent through hooks.
- **Prove it:** the whole suite runs unchanged against the split build, plus a parity test against the previous version.
- **Budgets:** each file has a size budget visible in Diagnostics; `index.html` must not grow and targets ~60 KB at the end of the phase.

Progress so far: the plugs (v63), Lists (v63), the core (v69) and Rumbo (v70) are out, and the Chronicle (v72) was born as a piece. The English catalog (v73) lives in its own file, so the second language added almost nothing to `index.html`.

## Numbers

Every figure here is computed from this repo by [`tools/stats.sh`](tools/stats.sh) (`npm run stats`):

| | v77 |
|---|---|
| App files | 10 (1,512,248 bytes; `index.html` 1,127,720) |
| Lines (HTML + JS + CSS) | 13,676 |
| English catalog | 2,243 entries |
| Public layer (platform, bilingual demo, start screen, tour) | 1,024 lines |
| Pieces with a manifest | 3 (Lists, Rumbo, Chronicle) |
| Files that call the platform | 1 (`js/adaptadores.js`) |
| Collections in the backup | 28 |
| Smoke test | 121 checks (`npm test`) |
| Regression suite (report) | 19 files, 19 OK, 1,506 counted checks |

## Run it

**Live:** open the [demo on GitHub Pages](https://chris-casanova.github.io/sistema-kasanov/) and pick a path on the start screen:

| Path | Data | Claude |
|---|---|---|
| **Try the demo** | Invented, around today's date, in your language (`js/demo.js`) | Simulated: no network, no cost |
| **Use it with your data** | Start empty (the council is installed, nothing else), or load a backup `.json` downloaded from the app (*Settings → Backup of your data*) | Simulated, unless you add a key |
| **Enter with an API key** | Demo or yours | The real Claude, with your Anthropic key |

The top bar keeps those choices at hand: **Claude** (paste, test or delete your key), **Data** (load a backup, start empty, reload the demo in either language), **Tour** and **ES | EN**.

**About your API key.** It is stored only in your browser (`localStorage`), never in the code, the repo or the backup, and it travels only from your browser to the Anthropic API. Every call is paid by the key's owner, so use a key with a spending limit: a full council mission makes about 8 calls. *Test connection* makes one tiny call with the fast model.

**Locally:** clone the repo and open `index.html` in Chrome, Edge or Firefox. It works the same as the live demo. From the browser console, `KASANOV_RUNTIME.reset()` reloads the demo and `KASANOV_RUNTIME.entrance()` brings back the start screen.

**Run the tests:**

```sh
npm install
npx playwright install chromium
npm test                 # smoke test, prints "N checks passed"
npm run screenshots      # regenerates docs/screenshots
npm run stats            # the numbers in this README
```

## Privacy

This repository contains no personal data. The demo data is invented; the owner's profile, location, finance and training data were replaced with neutral examples (see the changelog). The public version has no server: your data, your language and your API key live only in your browser. Backups downloaded from the app contain your data: `*respaldo*.json` and `kasanov-*.json` files are git-ignored.

## Roadmap

- Full backup (reminder after 7 days, device preferences, restore drill).
- Icon-based navigation over a live sky background.
- First guardian on a general contract: local signals, capped warnings and on-demand analysis for the career agent, reading the event log.
- Data warehouse: the backup loaded into DuckDB with a star schema for SQL analysis.
- Accounts and cloud sync for the public version (free Postgres tier, magic-link sign-in, row-level security per user), tested with demo data.
- Reading free text in English in the quick note, the journal and lists (today the local parsers understand Spanish).

See [CHANGELOG.md](CHANGELOG.md) for what changed from v42 to v77.

## License

[MIT](LICENSE)
