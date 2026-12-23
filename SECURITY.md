# Security

PeopleDesk is a public demo of an HR employee directory, so it is built and tested as if it were exposed to the internet, because it is. Employee records contain personal data (names, work emails, salaries), which makes data minimisation and access control as important as keeping attackers out. This document covers what is protected, against whom, how, and what is deliberately left open.

## Reporting a vulnerability

Please open a [private security advisory](../../security/advisories/new) on this repository instead of a public issue. Do not include real personal data in reports. All sample records are fictional.

## Threat model

**Assets:** employee records, especially salaries; user accounts (email and password hash); session tokens; the signing secret (`JWT_SECRET`); database credentials; availability of the free-tier deployment.

**Actors:** anonymous internet visitors and bots; signed-in users trying to read or change other users' records; malicious websites the user visits while signed in; someone who obtains a copy of the logs or a CSV export; compromised dependencies or CI actions.

**Trust boundaries:** browser ↔ Render's HTTPS proxy ↔ Spring Boot app ↔ PostgreSQL. Only the app talks to the database. The browser is untrusted: every rule is enforced on the server, and the UI only mirrors it (e.g. hiding edit buttons, showing "Hidden" for a salary).

| Threat (STRIDE) | Example | Mitigation |
|---|---|---|
| Spoofing | Forged or tampered token, password guessing | Signed HS256 JWT checked for signature, issuer and expiry (Spring Security / Nimbus); BCrypt; lockout after 5 failures for 15 min; 10 sign-in requests per minute per IP |
| Tampering | Cross-site request forgery with the user's cookie | SameSite=Strict cookie **and** double-submit CSRF token (`XSRF-TOKEN` cookie → `X-XSRF-TOKEN` header) on every state-changing request |
| Tampering | A user edits or deletes someone else's record | Ownership check in the service layer: only the creator or an admin may change or delete a record (403 otherwise); sample records are read-only |
| Repudiation | "I didn't delete that employee" | Audit log of sign-ins, lockouts, denied access and every create, update and delete, with user id, client IP and request id |
| Information disclosure | Colleagues reading salaries | The API returns a salary only to the record's creator and admins; everyone else gets `salary: null, salaryHidden: true`. Totals and the CSV export only use salaries the user may see |
| Information disclosure | Token theft through XSS | Token only in an HttpOnly cookie; strict nonce-based CSP without `unsafe-inline`; Angular escapes all interpolated text |
| Information disclosure | Account discovery | Same error and similar timing for "no such account" and "wrong password"; lockout gives the same message |
| Information disclosure | Error details, internal endpoints | Generic error bodies with a request id; only `/actuator/health` published; API docs off in production |
| Tampering | CSV injection in exported reports | Cells starting with `=`, `+`, `-`, `@`, tab or carriage return are prefixed so spreadsheets treat them as text |
| Denial of service | Credential stuffing, sign-up floods, API hammering | Per-IP limits (sign-in, API, sign-ups per hour) using the real client IP from the trusted proxy; honeypot field and Cloudflare Turnstile against sign-up bots |
| Elevation of privilege | Self-assigning the admin role or a record owner | Registration always creates `USER`; the role is only changeable in the database; request DTOs have no owner, role or id fields; `/api/admin/**` requires `ROLE_ADMIN` |

## Controls by OWASP Top 10 (2025)

| Category | What PeopleDesk does | Verified by |
|---|---|---|
| A01 Broken Access Control | Deny-by-default for `/api/**`; admin routes need `ROLE_ADMIN`; record ownership enforced server-side; salaries only for owner and admins; random UUIDs instead of guessable ids | `EmployeeApiTests`, `directory.e2e.ts`, `security.e2e.ts` |
| A02 Security Misconfiguration | CSP with per-request nonce, HSTS (1 year), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP/CORP same-origin; actuator limited to health; Swagger UI off unless `API_DOCS_ENABLED=true`; exact CORS origins | `ExposureTests`, ZAP baseline |
| A03 Software Supply Chain Failures | Lockfiles; `npm audit` in CI; Dependabot for Maven, npm, Actions and Docker; Trivy scan of the production image; every GitHub Action pinned to a commit SHA | CI, `image-scan.yml` |
| A04 Cryptographic Failures | HTTPS only (HSTS); `Secure` + `__Host-` cookie; HS256 with a ≥256-bit secret from the environment; BCrypt for passwords | `AuthTokenTests` |
| A05 Injection | JPA with bound parameters only (search patterns escape `%` and `_`); Bean Validation on every request DTO; control characters stripped; no `innerHTML` in Angular; CSP as a second line against XSS; CSV formula neutralisation | `EmployeeApiTests`, XSS e2e test, `csv.spec.ts`, CodeQL |
| A06 Insecure Design | Threat model above; DTOs so clients cannot set internal fields; failure counts persist even when sign-in fails; salary shared on a need-to-know basis (GDPR Art. 5 data minimisation) | Design review, tests |
| A07 Authentication Failures | 12–72 character passwords; lockout; rate limits; Turnstile human check on sign-up; one-hour tokens that the server can end early (sign-out ends that session; a password change or reset and "sign out everywhere" end all of them); passwords found in data breaches refused; stale cookies cannot block sign-in | `AuthTokenTests`, `auth.e2e.ts` |
| A08 Software or Data Integrity Failures | Signed tokens verified on every request (no `alg: none`); Flyway-versioned schema; images built from pinned base images in CI | `AuthTokenTests`, Testcontainers tests |
| A09 Security Logging and Alerting Failures | Request log with request id; separate `audit` logger; emails only as hashes in logs; no bodies, passwords, tokens, hashes or salaries logged; Micrometer counters for sign-ins, lockouts and directory changes | Code review |
| A10 Mishandling of Exceptional Conditions | Central error handler: 4xx with a safe message, 5xx with only a request id; `/error` never shows stack traces | `ExposureTests` |

Each category's evidence (files, tests, CI jobs) is listed in [docs/security/owasp-top10.md](docs/security/owasp-top10.md).

The checks follow the intent of the OWASP ASVS level 1 requirements for session management (V3), access control (V4) and input validation (V5).

## Automated checks

| Check | Where | Fails the build when |
|---|---|---|
| Unit, API and security tests (JUnit, MockMvc) | `ci.yml` → verify | any test fails |
| PostgreSQL integration tests (Testcontainers) | `ci.yml` → verify | migrations, schema validation, search or API fail on real PostgreSQL |
| Dependency audit (`npm audit`) | `ci.yml` → verify | a high or critical advisory affects production dependencies |
| Frontend unit tests (Vitest) | `ci.yml` → verify | any test fails |
| End-to-end and accessibility tests (Playwright, axe) | `ci.yml` → e2e | any test fails, including CSRF, cookie flags, forged tokens, salary visibility, stored XSS and CSP violations |
| OWASP ZAP baseline (passive DAST) | `ci.yml` → e2e | a rule marked FAIL in `.zap/rules.tsv` triggers |
| CodeQL (SAST, `security-extended`) | `codeql.yml` | results appear under Security → Code scanning |
| Trivy image scan | `image-scan.yml` | a fixable HIGH or CRITICAL vulnerability is in the image |
| Secret scanning (gitleaks, MIT) | `ci.yml` → secrets | a key, token or password appears anywhere in the git history (placeholders and test-only values are allowed in `.gitleaks.toml`) |
| Dependabot | `.github/dependabot.yml` | opens weekly update pull requests |

GitHub secret scanning is on for public repositories. Enabling **push protection** (Settings → Code security) additionally blocks pushes that contain secrets.

## Known limitations (accepted for a demo)

- **Rate limits and lockout are per instance and in memory.** A restart resets them, and several instances would each have their own limits. A shared store (e.g. Redis) would be needed to scale out.
- **Lockout can be abused to lock someone out for 15 minutes.** This is the usual trade-off against password guessing; the per-IP limit slows it down.
- **Session checks cost two database lookups per request.** Every token carries its own id and the account's session version; each request checks that the account still exists, that the version still matches and that the token was not signed out. Both are primary-key lookups. Ended tokens are kept only until they would have expired anyway (cleaned up hourly).
- **Email confirmation depends on a mail provider.** With `BREVO_API_KEY` and `MAIL_FROM` set, a new account cannot sign in until its owner types the 6-digit code we email (stored as a BCrypt hash, valid for 10 minutes and 5 guesses, at most one a minute and five an hour per account; unconfirmed sign-ups are deleted after a day). Throwaway-inbox domains (the open-source [disposable-email-domains](https://github.com/disposable-email-domains/disposable-email-domains) list) are always refused, and domains whose DNS says they take no mail are refused when codes are on. Without a provider, sign-up signs straight in. Codes and their emails are in English only.
- **The breached-password check depends on an outside service.** New passwords (sign-up, reset, change) are checked against [Pwned Passwords](https://haveibeenpwned.com/Passwords) with k-anonymity: only the first 5 of 40 hex characters of the password's SHA-1 hash are sent, with padding switched on. If the service cannot be reached within 3 seconds the password is allowed (the 12-character minimum still applies), so an outage elsewhere never blocks sign-ups. `BREACHED_PASSWORD_CHECK=false` turns it off.
- **Registration is open.** Sign-up needs a Cloudflare Turnstile token (verified on the server, failing closed if Cloudflare is unreachable), plus the honeypot and per-IP limits. Turnstile stops most automated sign-ups, not a determined person creating accounts by hand. It loads a script and a frame from `challenges.cloudflare.com` on the sign-up form only; the CSP admits exactly that origin, and only when the check is configured.
- **Everyone signed in sees every record's name, email, department and job title.** This is a shared company directory by design; salaries, editing and deleting are restricted.
- **No data retention or erasure workflow.** A real HR system would need deletion periods and subject-access exports (GDPR Art. 15–17); this demo holds fictional data only.

## Monitoring

Failed sign-ins are handled automatically. Each one is written to the `audit` log as `LOGIN_FAILED`. After 5 in a row, the account is locked for 15 minutes (`ACCOUNT_LOCKED`, counted in `peopledesk.auth.lockouts`), and the per-IP limit slows down guessing across accounts. So a spike is stopped without anyone watching.

There is no paging alert. Render's free plan keeps recent logs but cannot alert on them, and the demo holds fictional data only. To check by hand, search the service's logs in the Render dashboard for `LOGIN_FAILED`, `ACCOUNT_LOCKED` and `429`. Many of them from one IP or against one account is a guessing attempt. A real deployment would ship the `audit` logger to a log store with an alert rule, such as more than 50 `LOGIN_FAILED` in 5 minutes.

## Operations

- Secrets (`JWT_SECRET`, database credentials) come from the environment: Render's settings in production, an untracked `.env` locally. `JWT_SECRET` must be at least 32 bytes; changing it signs everyone out.
- The human check is on when `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` are both set (Cloudflare dashboard → Turnstile → widget for the site's hostname). Without them, sign-up works without it, as in tests and local development. The secret key belongs in the host's environment settings only. Cloudflare's [test keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/) let you try the flow locally.
- Email codes are on when `BREVO_API_KEY` and `MAIL_FROM` are both set (Brevo dashboard → SMTP & API → API keys; the sender address must be verified in Brevo). Email goes out over Brevo's HTTPS API because Render's free plan blocks SMTP ports. The free plan allows 300 emails a day; the per-account and per-IP limits keep one person from using that up. Reset and code requests answer the same whether or not an account exists, and unknown addresses cost the same hashing work.
- Changing `JWT_SECRET` signs everyone out. To end every session of one account (for example after a reported compromise), the account owner uses "Sign out everywhere"; an operator can run `UPDATE app_users SET session_version = session_version + 1 WHERE email = '...'`.
- `SESSION_COOKIE_SECURE` defaults to `true`. Only plain-HTTP test setups outside localhost may set it to `false`.
- To promote an account to admin, connect to the database as an administrator and run `UPDATE app_users SET app_role='ADMIN' WHERE email=lower('account@example.test');`. The user must sign in again for the role to be in the token. There is deliberately no API for changing roles.
- To unlock an account early: `UPDATE app_users SET locked_until=NULL, failed_logins=0 WHERE email=lower('account@example.test');`.
- Watch for failed health checks, 5xx spikes, repeated 429 responses and `audit event=ACCOUNT_LOCKED` lines.
- Blue/green deployment and rollback: [deploy/blue-green/README.md](deploy/blue-green/README.md).
