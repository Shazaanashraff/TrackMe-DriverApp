# Pingo Driver App

Expo React Native app (SDK ~54) for Track Me bus drivers: go on duty, broadcast live GPS to the
Track Me backend, scan riders' QR passes, record a custom route's first rides, and send riders
quick updates. Part of Track Me with the
[backend](https://github.com/Shazaanashraff/TrackMe-backend),
[web admin](https://github.com/Shazaanashraff/TrackMe-WebAdmin) and
[user app](https://github.com/Shazaanashraff/TrackMe-UserApp); it shares no code with them.

## Run it

```bash
npm install
cp .env.example .env     # set EXPO_PUBLIC_API_HOST (local) or EXPO_PUBLIC_API_URL (deployed backend)
npx expo start
```

Full setup, environment variables and device notes: [docs/processes/SETUP.md](docs/processes/SETUP.md).

## Test it

```bash
npm test             # Jest: unit + integration (what CI runs)
npm run typecheck
npm run lint
npm run test:e2e     # Maestro flows in .maestro/ (npm run test:e2e:dry to parse only)
```

Details: [docs/testing/README.md](docs/testing/README.md).

## Documentation

- [docs/README.md](docs/README.md) — the map of every doc (overview, modules, processes, testing, design, history).
- [CLAUDE.md](CLAUDE.md) — the contributor and agent guide: app shape, where to look, the rules.
- [CHANGELOG.md](CHANGELOG.md) — release notes. Per-change log: [docs/CHANGES.md](docs/CHANGES.md).
