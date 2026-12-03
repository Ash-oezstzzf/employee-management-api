# PeopleDesk: Employee Management

An employee directory for a small HR team: an Angular 22 app served by a Spring Boot 4 API with PostgreSQL. Search, department views, a CSV report, typed forms, English and German, WCAG 2.1 AA, and security built in from the start (see [SECURITY.md](SECURITY.md)).

**Live demo:** https://employee-directory-demo-6f32.onrender.com/ (free tier: the first request after a quiet period takes about a minute). Sample records are fictional and read-only; create an account to add your own.

## Stack

- **Frontend:** Angular 22, standalone components, signals and a signal store, zoneless change detection, lazy routes with guards, typed reactive forms, functional HTTP interceptor, library-free EN/DE i18n. Tests: Vitest unit tests, Playwright end-to-end tests, axe accessibility checks.
- **Backend:** Spring Boot 4.2 (Java 17), Spring Security 7 with a JWT in an HttpOnly cookie plus CSRF tokens, JPA/Hibernate 7, Flyway, Bean Validation, Micrometer, springdoc OpenAPI (development only). Tests: JUnit with MockMvc, Testcontainers PostgreSQL.
- **Security pipeline:** CodeQL, Trivy image scan, OWASP ZAP baseline, Dependabot, `npm audit`, SHA-pinned actions.

## How it fits together

| Package / folder | Responsibility |
|---|---|
| `employee` | Entity, request/response DTOs, search, service with ownership and salary rules, controller |
| `account` | Sign-up, sign-in with lockout, token issuing, session endpoint, admin account list |
| `security` | Security filter chain, session cookie, JWT config, CSRF, rate limits, current user |
| `web` | Error handling, request and audit logging, CSP nonce, Angular app shell |
| `frontend/src/app/core` | Auth service, guards and interceptor; employee API and store; i18n; UI state |
| `frontend/src/app/features` | Login, directory, departments, reports, employee form and help dialogs |

Every signed-in user sees the directory. Only the person who added a record (or an admin) can edit it, delete it or see its salary.

## Run locally

Requirements: Java 17+, Maven 3.9+, Node 22+, PostgreSQL 16+.

Create an untracked `.env` in the project root with `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` and a random `JWT_SECRET` of at least 32 characters. For plain-HTTP development outside `localhost`, also set `SESSION_COOKIE_SECURE=false`.

```sh
mvn spring-boot:run          # API on http://localhost:8080 (Flyway creates the schema)
cd frontend && npm ci && npm start   # UI on http://localhost:4200, /api proxied to 8080
```

Set `API_DOCS_ENABLED=true` to open the interactive API documentation at `/docs`.

Rate limits are configurable: `AUTH_RATE_LIMIT_PER_MINUTE` (default 10), `API_RATE_LIMIT_PER_MINUTE` (120), `SIGNUP_RATE_LIMIT_PER_HOUR` (5), `LOGIN_LOCKOUT_THRESHOLD` (5), `LOGIN_LOCKOUT_MINUTES` (15).

Sign-up is protected by Cloudflare Turnstile when `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` are set; without them the check is off (tests, local development). See [SECURITY.md](SECURITY.md#operations).

## API

All endpoints under `/api/employees` need a session. Requests that change data must send the `XSRF-TOKEN` cookie value in the `X-XSRF-TOKEN` header (Angular does this automatically).

| Method and path | Purpose |
|---|---|
| `POST /api/auth/register`, `POST /api/auth/login` | Start a session (sets the HttpOnly cookie) |
| `GET /api/auth/session`, `POST /api/auth/logout` | Current session (204 if none), sign out |
| `GET /api/auth/human-check` | Public Turnstile site key for the sign-up form (null when off) |
| `GET /api/employees?q=&department=` | List, optionally searched by name, email or job title and filtered by department |
| `GET /api/employees/{id}` | One record |
| `POST /api/employees`, `PUT /api/employees/{id}`, `DELETE /api/employees/{id}` | Create, replace, delete (owner or admin) |
| `GET /api/admin/accounts` | Accounts (admins only) |

## Test

```sh
mvn test                                   # API, security and exposure tests (PostgreSQL tests need Docker)
cd frontend && npm test                    # unit and app tests
E2E_BASE_URL=http://localhost:8080 npm run e2e   # end-to-end, security and accessibility tests against a running app
```

CI runs all of these, plus the scans listed in [SECURITY.md](SECURITY.md). Deployment: [deploy/render/Dockerfile](deploy/render/Dockerfile) (single container on Render) and [deploy/blue-green](deploy/blue-green/README.md).
