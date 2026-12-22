# Driver App (Pingo Driver)

Expo React Native app for bus drivers: go on duty, broadcast live GPS to the Track Me backend,
scan riders' QR passes, record a custom route's first rides, and message riders.

## Setup

```bash
npm install
npx expo start
```

## Environment
- Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_HOST` (or `EXPO_PUBLIC_API_URL` for a
  deployed backend). See the comments in `.env.example`.

## Tests
- `npm test` — unit + integration (Jest)
- `npm run typecheck` · `npm run lint`
- `npm run test:e2e` — Maestro flows in `.maestro/` (`npm run test:e2e:dry` to parse only)

## Docs
- Start at [CLAUDE.md](CLAUDE.md), then [docs/README.md](docs/README.md) for the full index.
