# Ouxi

## Run

1. Install Node.js 22.12+ and npm. Run `npm ci`.
2. For a local walkthrough, leave both environment variables blank. Run `npm run dev` and open the printed URL. Choose **Sign up → Try local preview**. This is a single-device preview, not authentication. It stores a profile in browser local storage (including compressed photos, subject to browser quota), omits coordinates on disk and never supplies other members. Use **Profile → Delete account** to clear it. Don't use sensitive information on shared devices.
3. For real accounts, follow the steps below and restart Vite. Never commit `.env`.
4. Run `npx tsc --noEmit`, `npm run build`, then `npm run preview`. Serve the **entire** `dist` directory at the root of an HTTPS site, including the public assets. Set `og:image` in `index.html` to the absolute deployed `/og.png` URL for external social crawlers.

## Supabase configuration

1. Create a new Supabase project. Run `supabase.sql` once in its SQL editor, as the project owner. It uses the existing `auth`, `storage` and `supabase_realtime` infrastructure. No seed profiles are installed. Supabase row-level security replaces Firebase rules.
2. Copy `.env.example` to `.env`. Set `VITE_SUPABASE_URL` to the project URL and `VITE_SUPABASE_ANON_KEY` to the browser publishable or legacy anon key. **Never** use a secret or service-role key here. Vite embeds these values at build time.
3. In Authentication → URL Configuration, set your site URL and allow the exact redirect origins/paths, including `http://localhost:5173/` and your production URL. Enable email auth with magic links and configure SMTP for production.
4. Enable Google in Authentication → Providers. Create a Google OAuth web client with the authorized JS origins and the exact callback URL shown in the Supabase Google provider settings. Enter its client ID and secret in Supabase only. OAuth creates the Auth user; the public-facing profile is persisted only after the adult check and onboarding.
5. Verify the private `media` bucket, message publication, RLS policies and auth redirects in staging. Test two consenting adult accounts with compatible preferences, a photo and the same city, mutual likes, chat, block, and deletion. HTTPS or localhost is required for geolocation and some sharing features.

## Files

- `index.html`, `public/mark.svg`, `public/og.png`, `public/chrome.webp`: metadata, logo, social preview and a transparent still rendered from the chain scene.
- `src/main.tsx`, `src/App.tsx`: React entry, motion, landing sections, session and sign-in.
- `src/Scene.tsx`: R3F instanced spline, Drei studio environment and ShaderGradient. `src/glass.ts` adapts the rim and edge math of dashersw/liquid-glass-js for a shared SVG displacement map and live CSS backdrop blur, rather than taking page screenshots per control. Upstream Container and MIT license in `vendor/`. Paper Design's LiquidMetal shader runs through the O/X mask.
- `src/index.css`: Tailwind, typography, layout, effects, breakpoints and motion fallbacks.
- `src/data.ts`, `src/ProfileForm.tsx`, `src/Member.tsx`: Supabase client, types, onboarding, private media, discovery, matches, chat, filters and settings.
- `supabase.sql`: schema, trigger, policies and RPCs for private browsing, atomic matching, blocking and deletion. Reports are `reactions` rows with kind `report`, visible only to database administrators.
- `package.json`, `package-lock.json`, `tsconfig.json`, `vite.config.ts`: dependencies, scripts and build configuration.
- `node database-test.mjs`: local PGlite smoke test, using temporary in-memory schemas and generated IDs, never the configured Supabase project. Expected counts: 1, 1, 0. `npx playwright install chromium` then `node flow.cjs` with the unconfigured dev server on port 5173 checks the local mobile flow.

## Before public launch

- Paid tiers are previews, not purchases. Super likes use a separate reaction type with mutual-like matching. Identity/selfie verification and automatic media moderation are placeholders. Birth dates are self-declared. Implement independent age/identity assurance, abuse prevention, report handling, retention/cleanup of abandoned uploads and moderation before opening registration. Email or Google ownership is not proof of identity.
- City suggestions and optional reverse lookup use the public Photon service (OpenStreetMap). Use an appropriate hosted service or your own instance at scale. Browser location is optional and exact coordinates are never returned by discovery. Distances are approximate; add anti-triangulation controls and rate limits before public use. Validate your privacy, consent and terms disclosures for your jurisdiction.
- A private bucket uses signed URLs valid for one hour; already issued URLs can survive blocks until expiry. Chat is access-controlled, not end-to-end encrypted. Test deletion, backups, storage quotas, email delivery and realtime reconnects with the live project. The included single-file Vite configuration inlines JS chunks, so heavy scenes mount conditionally but do not get independent network chunks.
