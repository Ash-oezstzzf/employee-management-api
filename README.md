# PeopleDesk: Employee Directory

[![Build and test](https://github.com/Ash-oezstzzf/employee-management-api/actions/workflows/ci.yml/badge.svg)](https://github.com/Ash-oezstzzf/employee-management-api/actions/workflows/ci.yml)
[![CodeQL](https://github.com/Ash-oezstzzf/employee-management-api/actions/workflows/codeql.yml/badge.svg)](https://github.com/Ash-oezstzzf/employee-management-api/actions/workflows/codeql.yml)
[![Container image scan](https://github.com/Ash-oezstzzf/employee-management-api/actions/workflows/image-scan.yml/badge.svg)](https://github.com/Ash-oezstzzf/employee-management-api/actions/workflows/image-scan.yml)

An employee directory for a small HR team: search people, browse departments, export a CSV report, and keep salaries private. An Angular 22 app served by a Spring Boot 4 API on PostgreSQL, in six languages (English, German, French, Italian, Spanish and Hindi), accessible (WCAG 2.1 AA) and built to be safe on the public internet.

**Live demo:** https://employee-directory-demo-6f32.onrender.com/. Create an account with any made-up email. The sample records are fictional and read-only; the ones you add are yours to edit. The demo runs on a free tier, so the first request after a quiet period takes about a minute.

![The employee directory with summary cards, search and the employee table](docs/screenshots/directory.png)

| German interface | Typed form in a focus-managed dialog | Phone layout |
|---|---|---|
| ![Departments page in German](docs/screenshots/departments-de.png) | ![Add employee dialog](docs/screenshots/add-employee.png) | ![Directory as cards on a phone](docs/screenshots/directory-mobile.png) |

## What this project shows

- **Modern Angular:** standalone components, signals with a small signal store (`EmployeeStore`), zoneless change detection, lazy routes with functional guards, a functional HTTP interceptor, typed reactive forms with inline validation, and `@defer` for dialogs.
- **Product details:** client-side search and department filters on computed signals; salaries hidden from everyone but the record's owner (and admins), enforced by the server; CSV export that defuses spreadsheet formula injection; card layout on phones.
- **Internationalisation without a library:** typed translations in EN, DE, FR, IT, ES and HI (a missing text in any language fails the build), a language picker, plural rules per language (`Intl.PluralRules`), local number formats, translated page titles.
- **Accessibility:** skip link, visible focus, dialogs that trap and return focus and close with Escape, labelled form errors, contrast checked with axe in every end-to-end run.
- **Backend:** Spring Boot 4.2 and Spring Security 7, packages by feature, DTOs at the edge, Flyway migrations, Bean Validation, Micrometer metrics, and the schema tested on real PostgreSQL with Testcontainers.
- **Security:** a session token in an HttpOnly `__Host-` cookie, CSRF tokens, a strict nonce-based CSP, account lockout, rate limits, Cloudflare Turnstile on sign-up, email confirmation and password reset with one-time codes, sessions the server can end early (sign out, sign out everywhere, password change), a breached-password check, an audit log and record ownership. The threat model is in [SECURITY.md](SECURITY.md), and the evidence for each OWASP Top 10 category in [docs/security/owasp-top10.md](docs/security/owasp-top10.md).

## Architecture

```text
Browser (Angular 22)                     Spring Boot 4.2 API                       PostgreSQL
 routes: login, directory,   /api/*      security: cookie + CSRF, JWT check,       employees
 departments, reports       -------->    rate limits, CSP nonce                    app_users
 EmployeeStore (signals)    <--------    employee: controller -> service -> JPA    (Flyway V1, V2)
 interceptor: 401 -> login    JSON       account: sign-up, sign-in, lockout
```

The API also serves the built Angular app, so everything runs on one origin with no CORS in production.

| Package / folder | Responsibility |
|---|---|
| `employee` | Entity, request/response DTOs, search with escaped `LIKE` patterns, service with ownership and salary rules, controller |
| `account` | Sign-up (honeypot, Turnstile, throwaway-domain and DNS checks), email codes for confirming sign-ups and resetting passwords, sign-in with lockout, token issuing, session endpoint, admin account list |
| `mail` | Sending email through Brevo's HTTP API, or the log in local development |
| `security` | Security filter chain, session cookie, JWT config, CSRF, rate limits, current user |
| `web` | Error handling, request and audit logging, CSP nonce, Angular app shell |
| `frontend/src/app/core` | Auth service, guards and interceptor; employee API and store; i18n; UI state |
| `frontend/src/app/features` | Login, directory, departments, reports, employee form and help dialogs |

## Quality checks

| Layer | Tool | What it covers |
|---|---|---|
| Unit and component | Vitest | Store logic, CSV export, interceptor, translations, and the whole app bootstrapped like production with a faked backend |
| API | JUnit + MockMvc | Validation, ownership, salary privacy, search escaping, token checks, exposed endpoints, headers, rate limits, Turnstile, email codes (with a recording mailer) |
| Database | Testcontainers PostgreSQL 18 | Migrations, schema validation and search on real PostgreSQL |
| End-to-end | Playwright | The real stack in a browser: sign-in, records, language switch, CSRF, cookie flags, forged tokens, stored XSS, CSP |
| Accessibility | axe-core | WCAG 2.1 AA on every page and dialog |
| Security scanning | CodeQL, Trivy, OWASP ZAP, gitleaks, Dependabot, `npm audit` | Code, container image, the running app, the git history (secrets) and dependencies |

CI runs all of them on every push.

## Run locally

Requirements: Java 17+, Maven 3.9+, Node 22+, PostgreSQL 16+.

Create an untracked `.env` in the project root with `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` and a random `JWT_SECRET` of at least 32 characters. For plain-HTTP development outside `localhost`, also set `SESSION_COOKIE_SECURE=false`.

```sh
mvn spring-boot:run                    # API on http://localhost:8080 (Flyway creates the schema)
cd frontend && npm ci && npm start     # UI on http://localhost:4200, /api proxied to 8080
```

Optional settings:

- `API_DOCS_ENABLED=true` serves the interactive API documentation at `/docs`.
- Rate limits: `AUTH_RATE_LIMIT_PER_MINUTE` (default 10), `API_RATE_LIMIT_PER_MINUTE` (120), `SIGNUP_RATE_LIMIT_PER_HOUR` (5), `LOGIN_LOCKOUT_THRESHOLD` (5), `LOGIN_LOCKOUT_MINUTES` (15).
- `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` switch on the Cloudflare Turnstile check on sign-up; without them it is off. See [SECURITY.md](SECURITY.md#operations).
- `BREVO_API_KEY` and `MAIL_FROM` (a sender address verified in Brevo; `MAIL_FROM_NAME` defaults to PeopleDesk) switch on email codes: new accounts confirm their address with a 6-digit code, and "Forgot password?" appears on the sign-in page. Without them, sign-up signs straight in as before. For local development, `MAIL_LOG_ONLY=true` writes the emails to the log instead. `MAIL_RATE_LIMIT_PER_HOUR` (default 10) caps code requests per IP.
- `BREACHED_PASSWORD_CHECK` (default `true`) refuses new passwords that appear in known data breaches, using the free Pwned Passwords range API (only a 5-character hash prefix leaves the server). Set it to `false` to work fully offline.

## Test

```sh
mvn test                                         # API and security tests (PostgreSQL tests need Docker)
cd frontend && npm test                          # unit and app tests
E2E_BASE_URL=http://localhost:8080 npm run e2e   # end-to-end, security and accessibility tests against a running app
```

For local end-to-end runs, start the API with `AUTH_RATE_LIMIT_PER_MINUTE=200` and `SIGNUP_RATE_LIMIT_PER_HOUR=200`.

## API

All endpoints under `/api/employees` need a session. Requests that change data must send the `XSRF-TOKEN` cookie value in the `X-XSRF-TOKEN` header (Angular does this automatically).

| Method and path | Purpose |
|---|---|
| `POST /api/auth/register`, `POST /api/auth/login` | Start a session (sets the HttpOnly cookie) |
| `GET /api/auth/session`, `POST /api/auth/logout` | Current session (204 if none), sign out |
| `POST /api/auth/verify-email`, `POST /api/auth/verify-email/resend` | Confirm a new account with the emailed code (signs in), ask for a new code |
| `POST /api/auth/password/forgot`, `POST /api/auth/password/reset` | Email a reset code (same answer for every address), set a new password with it (signs in) |
| `POST /api/account/password` | Change the password while signed in (current + new password); ends every other session and renews this one |
| `POST /api/account/sign-out-everywhere` | End every session of the account, on every device |
| `GET /api/auth/human-check` | Public Turnstile site key for the sign-up form (null when off) |
| `GET /api/employees?q=&department=` | Every matching record (used for the CSV export), optionally searched by name, email or job title and filtered by department |
| `GET /api/employees/page?q=&department=&sort=&direction=&page=&size=` | One page of the same search, for the directory table. `sort` is `name`, `department`, `jobTitle` or `email` (not salary, whose order would reveal hidden salaries); `page` counts from 0; `size` defaults to 25 and is cut to 100 |
| `GET /api/employees/summary` | Totals for the whole directory: head count, people per department, and the average of the salaries the caller may see |
| `GET /api/employees/{id}` | One record |
| `POST /api/employees`, `PUT /api/employees/{id}`, `DELETE /api/employees/{id}` | Create, replace, delete (owner or admin) |
| `GET /api/admin/accounts` | Accounts (admins only) |

## Deployment

- [deploy/render/Dockerfile](deploy/render/Dockerfile): the single container behind the live demo on Render.
- [deploy/blue-green](deploy/blue-green/README.md): a self-hosted Docker Compose setup with two API slots behind Nginx, for releases without downtime and quick rollback.

The modernization history (from a Spring Boot 3 API with a plain Angular page to this version) is in [PROJECT_PROCESS.md](PROJECT_PROCESS.md).
