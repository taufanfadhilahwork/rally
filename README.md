# Rally — Tennis Scoreboard

A tennis scoreboard for recreational players and social-session hosts. Keep Rally’s familiar scoreboard, manage rotating doubles partners, and retain every session result for manual entry into Reclub.

## Session flow

1. **Create session** — name, optional location, first-to-N games target (4/6/8 presets or a custom positive whole number), and an optional court end date/time. The target can be edited until the first match starts.
2. **Add players** — one name per input, with controls to add another input or remove an unsaved player row and no application-imposed roster limit. Distinguishable names or nicknames prevent confusion. Add players at any point in an active session. A doubles match needs four players; the session can contain many more.
3. **Create match** — choose four distinct players using searchable dropdowns, optional team names, and Advantage or Golden point. Labels such as **Taufan – 3 games** count completed matches in this session, not individual tennis games. Winners and losers each receive one participation; discarded matches do not count.
4. **Choose service** — select the opening team and each team’s first server. The complete four-player rotation is previewed. The opening team appears left on desktop or top on mobile; panel positions stay fixed while the server changes.
5. **Score** — tap to award points and undo mistakes. A session match ends automatically when either team reaches the target; 4–3 is a valid first-to-4 result. Undo the winning point from the immediate result screen before starting another match. The optional court-time banner is a reminder only and never interrupts scoring.
6. **Review** — match history and individual standings are available throughout the session. Standings rank by match wins, then game difference; tied players share a rank, and players without completed matches remain unranked. Each partner receives their team’s win/loss and game totals.
7. **End session** — finish or explicitly discard the live match first. The final summary retains standings and complete chronological match history, including all four names, scores, winners, duration, and rules. Enter these results into Reclub manually. Finished sessions can be reopened.

### Corrections and storage

Correct saved players, team names, or final scores after reviewing a confirmation. Corrections retain the original result and timestamped revisions, update standings and dropdown participation counts, and refresh shared media. Original scoring snapshots remain intact.

Everything stays on the current device in `localStorage`; there is no account, server synchronization, or Reclub integration. Session histories have no configured match limit, though browser storage capacity still applies. Every scoring action is saved, and refreshing restores the live match. Save failures display a banner with a retry action. Existing standalone matches migrate to the versioned store, with the legacy keys retained as a backup.

## Quick match

The secondary **Quick match** entry keeps the recreational flow: enter one player per team for singles or two per team for doubles, choose the deuce rule and opening servers, then tap to score. Quick matches remain manually finished using the match menu, with the latest 30 results listed on Home.

Both modes retain the existing 1080×1920 Instagram story image and 7-second animated MP4 sharing, with image fallback when video encoding is unavailable.

### Story video

The video is rendered entirely in the browser: every frame is drawn on a canvas by `drawStory(ctx, match, t)` in `src/share.ts`, encoded with the WebCodecs `VideoEncoder` (H.264, hardware-accelerated on phones) and muxed to MP4 by [mediabunny](https://mediabunny.dev). Rendering starts as soon as the result screen opens and shows a progress bar; it takes a few seconds on a phone. WebCodecs is available on Android Chrome 94+ and iOS 16.4+ (any browser, since they all run on WebKit there). Where it is missing or the encoder refuses the configuration, the app silently falls back to sharing the static image.

## Install as an app

Rally is a PWA (installable, works offline once loaded):

- **Desktop (Chrome/Edge)** — click the install icon in the address bar, or use the "Install Rally" card on the Home screen.
- **Android** — the Home screen shows an "Install Rally" card backed by the browser's native install prompt.
- **iPhone/iPad (any browser)** — tap the Share icon, then "Add to Home Screen". Apple requires every iOS browser to use WebKit, and this option comes from WebKit itself, so it works the same way in Chrome, Firefox or Edge as it does in Safari. No iOS browser exposes an automatic install prompt, so the Home screen shows this instruction instead of a button.

Once installed it opens full-screen with no browser chrome, and a service worker (via `vite-plugin-pwa`) precaches the app shell so it keeps working with no signal, which matters courtside. New deploys are picked up automatically the next time the app is opened.

Icons live in `public/icons/` and are generated from `public/icon.svg` by `npm run icons` (uses `sharp`); the script also cuts a maskable variant with a full-bleed background for Android's adaptive icon shapes. Re-run it after changing `icon.svg` and commit the resulting PNGs.

## Layout

The app keeps its dark surfaces, orange/teal team colors, rounded cards, and typography. Phones use top/bottom scoreboard panels; desktop uses left/right panels and a larger workspace for session management. Rosters and histories scroll, and the standings table supports horizontal scrolling on narrow screens.

## Development

Use Node 22.12 or newer (Volta is pinned to Node 24.11.1).

```bash
npm ci
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm run preview  # serve the build
npm test         # scoring, serving order, participation, standings, corrections, migration
npm run lint
```

If your shell selects an older Node despite the Volta pin, run commands with `volta run --node 24.11.1 npm …` or select a supported Node version in your shell.

To test on a phone on the same Wi‑Fi run `npm run dev -- --host` and open the printed network URL. Note that `navigator.share` with files requires HTTPS or `localhost`, so for the Instagram share test use a tunnel (e.g. `npx localtunnel --port 5173`) or a deployed build.

## Stack

Vite + React + TypeScript, plain CSS with container queries (no UI library). Story image is drawn with the Canvas API in `src/share.ts`; scoring rules live in `src/scoring.ts`, session calculations in `src/sessions.ts`, and persistence/migration in `src/storage.ts`. Tests use Node’s built-in test runner and compile domain modules into the ignored `.cache/tests` directory.
