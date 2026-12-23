# RED LIGHT: NIGHT RUN — by AX STUDIO

Mobile-first outdoor night-time physical multiplayer party game built with React, Vite, TypeScript, Tailwind CSS, procedural Web Audio synthesis, motion sensors, and optional Supabase Realtime.

## Quick Start

```bash
npm install
npm run dev
```

Without `.env`, the app runs in **Local / Demo Mode** (`BroadcastChannel` cross-tab sync + AI ghost bots). Copy `.env.example` to `.env` and add `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` for online multiplayer.

## Generating App & PWA Icons

The app uses `/public/red-light-logo.png` as the source for every PWA icon, favicon, Apple Touch Icon, and master Android APK icon. To generate all resized PNG assets onto a `#000000` background:

```bash
npm i -D sharp
npm run generate-icons
```

This creates:
- `public/icons/icon-192.png` & `public/icons/icon-512.png` (`purpose: "any"`)
- `public/icons/icon-maskable-192.png` & `public/icons/icon-maskable-512.png` (`purpose: "maskable"`, ~80% safe-zone scale)
- `public/icons/apple-touch-icon-180.png` (opaque `#000000` background)
- `public/icons/favicon-32.png` & `public/icons/favicon-16.png`
- `assets/icon.png` (`1024x1024` master icon ready for `@capacitor/assets`)

Until those generated files are present, `manifest.json` and `index.html` include safe fallback links pointing directly to `/red-light-logo.png`.

## Intro Audio & Logo Assets

- `public/ax-studio-intro.mp3` — played during Stage 1 (`AX STUDIO` monochrome splash)
- `public/red-light-logo.png` — displayed in Stage 2 loading, Home header, and PWA icons
 