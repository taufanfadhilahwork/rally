# Rally — Tennis Scoreboard

A mobile-only web app for judges to keep the score of a tennis match and share the result as an Instagram story.

## Flow

1. **New match** — enter a team name (optional) and one or two players per team. One player = singles, two = doubles. Pick the deuce rule: *Advantage* (win by two) or *Golden point*.
2. **Scoreboard** — tap a team's half of the screen to give them the point (0 → 15 → 30 → 40 → game, with deuce / AD). The middle rail shows the match clock, who leads, an undo button and a finish button. The serving side is marked with a yellow ball and alternates each game. There are no sets; the judge ends the match with the flag button.
3. **Result** — a 1080×1920 story is generated with players, game score and duration. By default it is a 7‑second **MP4 video** in which the header, teams, score (counting up), winner pill, stats and the site domain animate in; a static PNG is generated too. *Share to Instagram Story* opens the phone's share sheet (choose Instagram → Story) with the video once it is ready; *Share as image* sends the PNG. On browsers without file sharing the file is downloaded instead.

### Story video

The video is rendered entirely in the browser: every frame is drawn on a canvas by `drawStory(ctx, match, t)` in `src/share.ts`, encoded with the WebCodecs `VideoEncoder` (H.264, hardware-accelerated on phones) and muxed to MP4 by [mediabunny](https://mediabunny.dev). Rendering starts as soon as the result screen opens and shows a progress bar; it takes a few seconds on a phone. WebCodecs is available on Android Chrome 94+ and iOS 16.4+ (any browser, since they all run on WebKit there). Where it is missing or the encoder refuses the configuration, the app silently falls back to sharing the static image.

Matches are saved in the browser (`localStorage`), so a refresh resumes the match in progress and the home screen lists recent results.

## Install as an app

Rally is a PWA (installable, works offline once loaded):

- **Desktop (Chrome/Edge)** — click the install icon in the address bar, or use the "Install Rally" card on the Home screen.
- **Android** — the Home screen shows an "Install Rally" card backed by the browser's native install prompt.
- **iPhone/iPad (any browser)** — tap the Share icon, then "Add to Home Screen". Apple requires every iOS browser to use WebKit, and this option comes from WebKit itself, so it works the same way in Chrome, Firefox or Edge as it does in Safari. No iOS browser exposes an automatic install prompt, so the Home screen shows this instruction instead of a button.

Once installed it opens full-screen with no browser chrome, and a service worker (via `vite-plugin-pwa`) precaches the app shell so it keeps working with no signal, which matters courtside. New deploys are picked up automatically the next time the app is opened.

Icons live in `public/icons/` and are generated from `public/icon.svg` by `npm run icons` (uses `sharp`); the script also cuts a maskable variant with a full-bleed background for Android's adaptive icon shapes. Re-run it after changing `icon.svg` and commit the resulting PNGs.

## Layout

The app is designed for phones in portrait and landscape. On a desktop browser it renders inside a phone-sized landscape frame.

## Development

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
npm run preview  # serve the build
```

To test on a phone on the same Wi‑Fi run `npm run dev -- --host` and open the printed network URL. Note that `navigator.share` with files requires HTTPS or `localhost`, so for the Instagram share test use a tunnel (e.g. `npx localtunnel --port 5173`) or a deployed build.

## Stack

Vite + React + TypeScript, plain CSS with container queries (no UI library). Story image is drawn with the Canvas API in `src/share.ts`; scoring rules live in `src/scoring.ts`.
