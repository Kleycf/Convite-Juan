# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

A digital baby-shower invitation ("Chá de Bebê do Juan", 10 Jan 2027). Two independent parts:

1. **A video pipeline** (`scripts/`) that re-renders an existing 9:16 invitation video, replacing the text on the card scene with Juan's event details.
2. **A static RSVP page** (`site/`) that plays the video, then shows a form that assigns a diaper size and opens WhatsApp with a pre-filled confirmation.

`.llm/PROJETO.md` is the full project brief (in Portuguese): event data, video timeline, page flow, deploy steps, and backlog ideas. Read it before non-trivial changes. All user-facing text is pt-BR.

## Site (`site/`)

- Plain HTML/CSS/JS in a single `index.html`: no framework, no build step, no tests. Serving the folder statically (`python -m http.server -d site`) works for UI checks; `/api` then fails and the page silently uses its fallback. For the full stack: `cd site && npx vercel link && npx vercel env pull .env.local && npx vercel dev` (needs Node 18+, which is not installed on this machine yet).
- Deployed to Vercel with **Root Directory = `site`**, Framework Preset "Other", no build command (`cd site && vercel --prod` for CLI deploys). `vercel.json` only sets cache headers: media is cached 7 days, so **rename the video file (e.g. `convite-v2.mp4`) and update `src` when replacing it**.
- Asset paths in `index.html` are relative (`convite.mp4`, `poster.jpg`, `poster_end.jpg`); keep them that way.
- Event data lives in the `CFG` object at the top of the `<script>` (baby name, date, time, address, WhatsApp number, size weights). The date/time is also hardcoded in the `.info` paragraph and the WhatsApp number in the `.num` paragraph of the HTML — update both when changing `CFG`.
- Page flow: `#open` cover (a tap is required so audio can play on mobile; falls back to muted) → `#vid` with `#skip` → `#rsvp` card on top of `poster_end.jpg` → form → `#res` with size + `wa.me` link.
- **Diaper size comes from the server first**: `site/api/rsvp.js` runs an atomic Lua script in Upstash Redis. If `rsvp:<norm(nome)>` exists, the guest keeps that size. Otherwise it takes the size with the largest free share `(quota − count)/quota` from `QUOTAS` in `site/api/_lib.js`. **`QUOTAS` and `CFG.tamanhos` must hold the same numbers**, and `norm()` is duplicated in `_lib.js` and `index.html`.
- **Fallback (no API, error, or 8 s timeout, and on the old Claude artifact copy)**: the guest's name is normalized (strip accents, lowercase, collapse spaces), hashed (FNV-1a + murmur3 finalizer), and `hash % total` picks a bucket from the weighted `CFG.tamanhos` list. Same name → same size on reload. The split is statistical, not exact, because there is no shared state. Changing the normalization, the hash, or the weights reassigns sizes for guests who already got one.
- Partner fields are optional, but if one of name/RG is filled the other becomes required.
- Backend layout: `site/api/_lib.js` (shared; the `_` prefix keeps it from becoming a route), `rsvp.js` (POST, public), `export.js` (GET CSV / `?resumo=1` totals / DELETE purge, all behind `Authorization: Bearer $ADMIN_PASSWORD`), and `site/admin.html` as its UI. The Redis client uses `automaticDeserialization: false`, so values come back as raw strings and HGETALL may return a flat array (see `toObj` in `export.js`). Env vars: `KV_REST_API_URL`/`KV_REST_API_TOKEN` (or `UPSTASH_REDIS_REST_*`) and `ADMIN_PASSWORD`.
- Privacy constraint: RGs are stored only in Redis, behind the admin password, and are meant to be purged after the event (button in `/admin`). Never log or expose them elsewhere.
- Open Graph URLs and `convite.ics` hardcode `https://cha-do-principe-juan.vercel.app`; change both if the domain changes. Calendar times are in `CFG.inicio`/`CFG.fim` and duplicated in `convite.ics` (end time 19h is an estimate).

## Video pipeline (`scripts/`)

Python + OpenCV + Pillow + NumPy, with `ffmpeg` on PATH (`pip install opencv-python pillow numpy`). Both scripts use paths relative to the working directory and expect the original video as `in.mp4` there:

```bash
python scripts/clean.py    # frame at 25s → F25.png, text mask → mask.png, inpainted card → C.png
python scripts/render.py   # composites new animated text over C.png → convite_juan.mp4 (audio copied from in.mp4)
ffmpeg -i convite_juan.mp4 -c:v libx264 -preset veryfast -crf 25 -c:a aac -b:a 96k -movflags +faststart site/convite.mp4
```

- `render.py` only touches frames between 19.25 s and 27.8 s (crossfade in from bokeh, static card 20.2–26.85 s, crossfade out). Crossfade weights are estimated per frame by least squares on the frame's side strips (`est_b`). Everything else is copied untouched.
- Text is defined in the `lines` list (text, font, RGB color, center x/y on a 720×1280 frame). The `order` array inside `textlayer()` is index-aligned with `lines` (lines in the same row share an order value) and `no` is the number of distinct orders; **edit them together when adding or removing lines**.
- Run the scripts from the project root (fonts are loaded from `fonts/Quicksand/…` and `fonts/Pacifico/…`). `referencia/` (meant to hold `original.mp4` and `convite_juan.mp4`) is currently empty and its `.mp4` files are git-ignored.
- Regenerate the posters/OG image from the final video with ffmpeg (`poster.jpg` = frame at 0.5 s, `poster_end.jpg` = 38.5 s; the `og.jpg` command is in `.llm/PROJETO.md`).
