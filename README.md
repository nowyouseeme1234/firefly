# Firefly — Gamified Hacking Simulation

A Duolingo-style learning platform for hacking fundamentals, using a
farm-growth metaphor: every mission you complete grows a plot from seed to
tree to forest. Skip practice and weeds creep in.

## What's inside

```
src/
  app/
    layout.tsx          Root layout (fonts, html shell)
    page.tsx             Main dashboard — XP bar, farm, mission panel, command deck
    globals.css           Tailwind entry
    editor/
      page.tsx             Mission Editor — build, validate, preview, and
                            generate code for new missions, no manual file
                            editing required to design and playtest one
  components/
    farm/
      FarmScene.ts         Phaser scene — draws the farm/skill-tree visuals
      FarmCanvas.tsx        React wrapper that mounts Phaser & syncs store
                            state (audio disabled — see Troubleshooting)
    skilltree/
      MissionDetailPanel.tsx  Side panel shown when a plot is tapped — shows
                                each objective's command name, tap to reveal
                                full syntax; tags live-preview drafts
    commanddeck/
      CommandDeck.tsx       Beginner-friendly button/form command builder —
                              "next objective" banner, command hidden until
                              tapped
    editor/
      ObjectiveEditor.tsx    Add/edit/remove objectives within the Mission
                              Editor form
    ui/
      XpBar.tsx             Level/XP/streak HUD
      ToastStack.tsx        Encouragement/warning toast notifications
      LevelUpOverlay.tsx     Full-screen celebration on level-up
      ResetConfirmDialog.tsx  Confirmation modal for wiping all progress
    TerminalWindow.tsx     Raw xterm terminal — "Advanced Mode" toggle, same
                            next-objective banner as the Command Deck
  store/
    useGameStore.ts        Zustand store — file system, missions, XP,
                            permissions, drafts, persistence
  data/
    commands.ts             Command specs (one entry per command — add new
                              commands here)
    missions/
      index.ts               Combines all chapters, validates the registry,
                               exposes getMissionById/getNextMissions and
                               collectValidationIssues (used by the editor)
      chapter1-recon.ts       Missions 1-6: pwd, ls, cd, cat, grep, help
      chapter2-deeper-access.ts  Missions 7-10: find, head/tail, wc, chmod
      chapter3-traces.ts       Missions 11-12: whoami, history
    filesystem.ts            Virtual file system content
  lib/
    fsUtils.ts                Path resolution + permission helpers
    progression.ts            XP curve, growth-stage mapping, encouragement text
    sound.ts                   Synthesized sound effects (Web Audio API)
    useGameEvents.ts           Hook that turns store events into sound/animation
    missionCodeGenerator.ts    Turns a MissionNode into pasteable TypeScript,
                                used by the Mission Editor's code output
  types/
    game.ts                    All shared TypeScript interfaces, including
                                DraftMission for the editor's preview system
```

## Setup steps (Windows / Mac / Linux)

1. **Install Node.js** (skip if you already have it — check with `node -v`
   in a terminal; you need v18 or newer).
   Download from https://nodejs.org — choose the "LTS" version, run the
   installer, accept all defaults.


   ```
   npm install phaser
   ```

   If you're starting completely fresh (no project yet), instead run:

   ```
   npx create-next-app@latest firefly --typescript --tailwind --app --src-dir --import-alias "@/*"
   cd firefly
   npm install zustand phaser @xterm/xterm @xterm/addon-fit
   ```

   then copy all the provided files in, overwriting the defaults.

2. **Run it:**

   ```
   npm run dev
   ```

   Open http://localhost:3000 — you should see the dashboard with an empty
   farm, an XP bar at 0, and the Command Deck on the right.

4. **Try it**: click "Scan Area" in the Command Deck (no args needed) to run
   `ls`, then explore. Completing the first mission's objectives will grow
   your first seed into a sprout, then sapling.

## How the growth metaphor maps to the game

| Game state | Visual |
|---|---|
| Mission locked | Grey circle with a lock icon |
| Mission unlocked, 0% objectives done | Seed, gently bobbing |
| Some objectives done | Sprout (small stem + leaves) |
| About to finish | Sapling (young tree, single canopy cluster) |
| Mission complete | Full tree with 3-layer low-poly canopy |
| Later mission tier complete (grove) | Tree + 2 smaller offshoot trees |
| Final tier complete (forest) | Tree + 4 offshoots + soft glow ring |
| No practice for 3+ days | Weeds appear around the base of the plot |

## Adding a mission yourself

There are two ways to add a mission: the in-app Mission Editor (no code
editing required to design and playtest it), or writing the data by hand.
The editor is the easier starting point — it generates the same code you'd
otherwise write manually, so you can use either approach, or design in the
editor and hand-tweak the generated code afterward.

### Using the Mission Editor

Click "+ Mission Editor" next to the reset button on the main dashboard, or
go to `/editor` directly. It has two tabs: **Missions** and **Commands**.

**Missions tab:**

1. **Fill out the form** — id, title, codename, briefing, tier, XP reward,
   and as many objectives as the mission needs. Each objective needs a
   description, the command it expects, an optional required argument (or
   two, for commands like `chmod`), and the example command shown to the
   player.
2. **Pick prerequisites and taught commands from checkboxes**, not typed
   ids — the prerequisites list shows every real mission's title plus its
   id in parentheses (and any other draft you're working on, tagged
   "draft"), so you never need to remember an id by heart.
3. **Position it on the tree.** Type `treeX`/`treeY` directly, or click
   "Auto-position" to have it calculated for you — it spaces tiers evenly
   from bottom to top and nudges the X position away from other missions
   at the same tier so new nodes don't visually overlap.
4. **Save as draft.** This runs the exact same validation rules the real
   mission registry uses (now also aware of any live draft commands you've
   created — see below), and lists every problem found at once, not just
   the first one.
5. **Preview in farm**, once validation passes. This temporarily merges
   your draft into the live game (visible only in your own browser, not
   saved anywhere permanent) so you can go back to the dashboard, find your
   new plot on the farm canvas, set it active, and actually run its
   objectives through the Command Deck or terminal to confirm it plays the
   way you intended — before committing to anything.
6. **Generate code**, once you're happy. The editor shows exactly which
   file to paste each block into, right above the code itself.
7. Turn off "Preview in farm" or delete the draft once it's been copied
   into real code, so you don't end up with the same mission both as a
   draft and for real at the same time.

The sidebar also lists every real mission with a "Hide" button. Since the
running app can't delete code from a file on your disk, hiding is the
practical equivalent — it removes a mission from the farm and skill tree
immediately, for you, without touching any file. "Unhide" brings it back.
To permanently remove a mission, delete its object from whichever chapter
file it lives in (and remove its id from any other mission's
`prerequisites` array, or the validator will catch the dangling reference
on next restart).

**Commands tab:**

A command needs two things to fully work: its *data* (id, label, icon,
syntax, arguments — all defined in the form) and its *behavior* (what
actually happens when it runs — this is logic, not data, and can't be
generated from a form). The editor handles the first half completely and
gives you a starting skeleton for the second half:

1. Fill out the command's id, display label, description, icon, syntax,
   and flavor text.
2. Save as draft, then optionally "Preview in Command Deck" — this makes
   it appear as a button anywhere a mission's `commandsTaught` references
   it, and lets it pass validation in mission objectives. Running it shows
   a "not implemented yet" message rather than crashing or pretending to
   work, since there's no real behavior yet.
3. Show the generated code: one block to paste into `COMMAND_SPECS` in
   `src/data/commands.ts`, and one skeleton `case` block to paste into the
   `executeCommand` switch in `src/store/useGameStore.ts` — with a `TODO`
   marking exactly where to write the real behavior. Look at the `find` or
   `wc` cases already in that file for examples of reading arguments,
   resolving file paths, and returning output lines.

Drafts (both missions and commands) persist in your browser's
`localStorage` across reloads, so you can leave one half-finished and come
back to it. None of this — drafts, hidden missions, draft commands — is
touched by the "reset progress" button (⟲); that only resets play
progress, never your in-progress designs.

### Adding a mission by hand

This is the part designed for you to extend without touching any logic —
just data.

1. **Pick a chapter file** under `src/data/missions/` — either an existing
   one (`chapter1-recon.ts`, `chapter2-deeper-access.ts`) or create a new
   one (e.g. `chapter3-network.ts`) if you're starting a new theme. A new
   chapter file just needs to export an array of `MissionNode`, copying the
   shape of an existing one.

2. **Write the mission object.** Every field:

   ```ts
   {
     id: "unique-id-here",              // must not collide with any other mission
     title: "Short display title",
     codename: "Operation: Whatever",    // shown above the title in the UI
     tier: 8,                            // just for your own organization
     prerequisites: ["some-earlier-id"], // missions that must be done first
     briefing: "A paragraph of flavor text explaining what this mission is and why it matters.",
     commandsTaught: ["someCommand"],    // which commands show up in the Command Deck for this mission
     objectives: [
       {
         id: "unique-id-here-step1",
         description: "Plain-English description of the task.",
         command: "someCommand",         // must exist in COMMAND_SPECS (src/data/commands.ts)
         requiredArg: "something",        // optional — substring the argument must contain
         requiredArg2: "somethingElse",   // optional — for two-arg commands like chmod
         exampleCommand: "someCommand something somethingElse", // shown verbatim in the UI
         isComplete: false,               // always start as false
       },
     ],
     xpReward: 150,
     treeX: 50,  // 0-100, horizontal position on the farm canvas
     treeY: 10,  // 0-100, vertical position — lower number = higher up on screen
   }
   ```

3. **Add it to the chapter's export array**, then make sure that chapter's
   array is included in `ALL_CHAPTERS` inside `src/data/missions/index.ts`
   (existing chapters are already wired in — only new chapter *files* need
   this step).

4. **Restart the dev server.** A built-in validator runs automatically every
   time the app starts in development and will throw a clear, specific
   error — not a cryptic crash — if you:
   - reuse a mission id that already exists
   - reference a `prerequisites` id that doesn't exist
   - create a circular prerequisite chain (A needs B, B needs A)
   - reference a `command` that isn't defined in `COMMAND_SPECS`
   - leave `treeX`/`treeY` outside the 0-100 range
   - forget `exampleCommand` on an objective

   If you see one of these errors, the message tells you exactly which
   mission and field caused it.

## Adding a brand new command (not just a mission using existing ones)

1. Add an entry to `COMMAND_SPECS` in `src/data/commands.ts` — this powers
   the Command Deck button and the validator.
2. Add a matching `case "yourcommand":` inside the big `switch` in
   `executeCommand`, in `src/store/useGameStore.ts`. Look at `find`, `wc`,
   or `chmod` for examples of varying complexity (read-only lookup,
   read-with-permission-check, and file-system-mutating respectively).
3. Reference the new command's id in any mission objective's `command`
   field, same as any existing command.

## What's playable right now

**Chapter 1 — Recon Basics** (6 missions): `pwd`, `ls`, `cd`, `cat`, `grep`,
and a consistency-themed wrap-up mission that reviews `help`. Culminates in
extracting leaked credentials from `/admin`.

**Chapter 2 — Deeper Access** (4 missions): `find` (search the whole file
system by name), `head`/`tail` (preview long files from either end), `wc`
(count lines), and `chmod` (fix a file with no read permission at all — a
vault key that Chapter 1's commands couldn't touch). The permissions
mission requires completing *both* the preview and counting missions first,
demonstrating a converging (not just linear) skill tree.

**Chapter 3 — Traces** (2 missions): `whoami` and `history`. A short
narrative arc that circles back to the `svc-backup` account discovered in
Chapter 1, ending on the idea that the player's own actions have been
logged the whole time too.

That's 12 missions total across 10 tiers.

**`nmap`** is also fully implemented (data and behavior both) but not yet
used by any mission — it's there as a real, working example of a command
beyond the original set, against a small simulated network in
`src/data/network.ts`. Try `nmap 192.168.1.50` or `nmap 10.0.4.12` directly
in Advanced Mode to see it work, or build a mission around it using the
Mission Editor.

## Change art style

All drawing happens in `FarmScene.ts` using Phaser's `Graphics` API (no
image assets needed) — tweak the `PALETTE` object or the `render*` methods
per growth stage.

## Troubleshooting

### "trying to use tailwindcss directly as a PostCSS plugin"

This means your local `node_modules` has old Tailwind v3 files left over from
before, while the config in this project expects v4 (which is what ships
with Next.js 16). Fix it by clearing the stale install:

```
rm -rf node_modules package-lock.json
npm install
npm run dev
```

On Windows (PowerShell):

```
Remove-Item -Recurse -Force node_modules, package-lock.json
npm install
npm run dev
```

This project uses Tailwind v4, which changed two things from v3:
`postcss.config.js` now points at `@tailwindcss/postcss` instead of
`tailwindcss` directly, and `globals.css` uses a single `@import
"tailwindcss";` line instead of the old `@tailwind base/components/utilities`
directives. There's no `tailwind.config.js` file anymore — v4 doesn't need
one for a project this size.

### Ctrl+C prints "Terminate batch job (Y/N)?" and won't stop the dev server

This isn't a bug in the code — it's `cmd.exe` (Windows' default terminal)
intercepting Ctrl+C before Node can shut down cleanly. Two fixes, pick one:

1. **Run your terminal in PowerShell or Windows Terminal instead of cmd.exe.**
   In VS Code: click the terminal dropdown (small chevron next to the `+` in
   the terminal panel) → select "PowerShell" as the default profile. Reopen
   the terminal and `npm run dev` again — Ctrl+C will now stop it in one
   press, no prompt.

2. **If you want to keep cmd.exe**, just type `Y` and press Enter when
   prompted — it does stop the server, it's just an extra confirmation step
   cmd.exe adds that PowerShell doesn't.

Git Bash and macOS/Linux terminals don't have this issue at all.

### "Cannot suspend/resume a closed AudioContext"

This comes from Phaser, not from this app's own sound effects code. Phaser
creates its own internal audio context by default even if a game never
plays a single Phaser sound — and in dev mode, Turbopack's hot-reload can
destroy and recreate the Phaser game instance while that internal context
is mid-lifecycle, producing this error. `FarmCanvas.tsx` disables Phaser's
audio subsystem entirely (`audio: { noAudio: true }` in the game config)
specifically to prevent this, since every actual sound effect in this app
goes through the separate, lightweight Web Audio code in `lib/sound.ts`
instead. If you see this error after editing `FarmCanvas.tsx` yourself,
check that `noAudio: true` is still present in the config.

## Notes

- Progression (XP, completed missions, plot growth, streak) is saved to
  `localStorage` automatically — closing the tab and coming back preserves
  everything.
- "Advanced Mode" (the raw terminal) is fully wired to the same store, so
  switching between Command Deck and terminal mid-session doesn't lose
  progress.
- **Streaks are gated on real practice.** The streak only increases when you
  actually complete a mission objective on a new calendar day — not just
  from opening the app. Miss a day and it resets to 1.
- **Sound effects** are synthesized in-browser via the Web Audio API (see
  `src/lib/sound.ts`) — no audio files to download or host. There's a
  speaker icon top-right to mute them.
- **Level-up animation**: completing enough XP to cross a level threshold
  triggers a full-screen celebration overlay (`LevelUpOverlay.tsx`) with a
  radiating particle effect, auto-dismissing after ~2.6 seconds or on tap.
- All of this routes through a small event queue on the store
  (`pushEvent`/`consumeEvents`) so the store itself never imports audio or
  animation code directly — `useGameEvents.ts` polls and dispatches.
- **Every objective shows its command name, hidden behind a tap.** The
  Mission Detail panel, the Command Deck's "next objective" banner, and the
  Advanced Terminal's hint banner all show just the command name by
  default (e.g. `grep`) — tapping it reveals the full syntax (e.g. `grep
  AUTH_FAIL system.log`). This keeps a little friction in figuring out the
  arguments yourself, while still giving you an answer key when you're
  stuck. The reveal resets automatically whenever you move to the next
  objective.
- **Objectives only complete when the command actually succeeds.** Typing
  the right command with the right arguments isn't enough if it fails
  (wrong path, permission denied, etc.) — the store checks the command's
  actual output for an error before marking anything done. This also means
  `chmod`/`cat` example commands use full absolute paths
  (`/etc/config/backup/vault.key`) rather than bare filenames, since a bare
  filename only resolves if you happen to already be in that exact
  directory.
- **Permissions are real, sort of.** `chmod` actually rewrites a file's
  permission string in the virtual file system, and `cat`/`head`/`tail`/`wc`
  all check it — try reading `vault.key` before fixing its permissions and
  you'll get a `Permission denied`, same as a real shell.
- **The farm scrolls.** As more tiers get added (whether by you or future
  chapters), the canvas grows taller rather than squeezing everything into
  a fixed height — the wrapper around it scrolls vertically. New missions
  at higher tiers naturally land further up, so the farm grows upward as
  your skill tree deepens, matching how `suggestOpenTreeSlot` positions
  auto-placed nodes in the Mission Editor.
- **Full reset.** The ⟲ button next to the mute toggle wipes XP, streak,
  every mission's growth, and every objective's completion state, then
  clears the saved game from `localStorage` — with a confirmation dialog
  first, since it's irreversible. Useful for starting over, testing new
  missions you've added, or just watching the whole farm grow again from
  one seed.
- **A wart worth knowing about if you're extending this further:**
  objective completion (`objectives[].isComplete`) is tracked by mutating
  the `MISSION_TREE` mission objects directly, rather than living in
  Zustand state. This works fine for normal play, but it means objective
  checkmarks reset only on a full page reload or by calling `resetGame()`
  (which explicitly walks `MISSION_TREE` and resets every `isComplete`
  flag) — they are NOT covered by the persist/migrate system the way
  `xp`, `plots`, and `unlockedMissionIds` are. If you build something new
  that reads objective state outside of `executeCommand` or `resetGame`,
  keep this in mind. The same applies to draft missions edited in the
  Mission Editor and previewed live — their objectives also mutate in
  place rather than through Zustand.
- **Mission Editor.** Build, validate, and playtest new missions entirely
  through a form at `/editor`, without writing any code until you're ready
  to commit. Drafts persist across reloads (separately from play
  progress), and a draft can be temporarily merged into the live game for
  real playtesting via "Preview in farm" — every component that looks up
  mission data (`FarmCanvas`, `CommandDeck`, `MissionDetailPanel`) checks
  live drafts through `getEffectiveMissionTree`/`getEffectiveMissionById`
  on the store, so a draft in preview behaves identically to a real
  mission everywhere in the app until you turn preview off.
