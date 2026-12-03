# PeopleDesk frontend

Angular 22 app for the PeopleDesk employee directory. See the [project README](../README.md) for the architecture, and run it against the Spring Boot API:

```sh
npm ci
npm start          # http://localhost:4200, /api proxied to http://localhost:8080
npm test           # Vitest unit and app tests
npm run build
E2E_BASE_URL=http://localhost:8080 npm run e2e   # Playwright against a running app (Edge locally, Chromium in CI)
```
