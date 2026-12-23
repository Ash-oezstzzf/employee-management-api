# OWASP Top 10 (2025): where the evidence is

This page maps each OWASP Top 10 category to the code, configuration, tests and CI jobs that cover it, so each claim can be checked. [SECURITY.md](../../SECURITY.md) explains the threat model and the reasoning behind each control. Java paths are under `src/main/java/dev/portfolio/employees/` and tests under `src/test/java/dev/portfolio/employees/`.

## A01 Broken Access Control

| Kind | Evidence |
|---|---|
| Code | `security/SecurityConfig.java`: deny-by-default for `/api/**`, `/api/admin/**` needs `ROLE_ADMIN`. `employee/EmployeeService.java`: only the owner or an admin may change or delete a record (`EmployeeNotYoursException`, 403); salaries come back as `null` with `salaryHidden: true` for everyone else. |
| Data | `db/migration/V1__uuid_accounts_and_hot_indexes.sql`: random UUID ids, not counters. |
| Tests | `EmployeeApiTests`; `frontend/e2e/security.e2e.ts` ("the API and internal endpoints are closed to anonymous callers", "a normal user cannot reach admin endpoints"); `frontend/e2e/directory.e2e.ts` |

## A02 Security Misconfiguration

| Kind | Evidence |
|---|---|
| Code | `web/ContentSecurityPolicyFilter.java`: a nonce-based CSP with no `unsafe-inline`. `security/SecurityConfig.java`: HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP/CORP. `web/OpenApiConfig.java`: API docs off unless `API_DOCS_ENABLED=true`. |
| Config | `application.properties`: actuator exposes `health` only, with no details. |
| Tests | `ExposureTests` (`onlyTheHealthEndpointIsPublished`, `apiDocumentationIsOffUnlessExplicitlyEnabled`, `securityHeadersAreSentOnPagesAndApiResponses`, `httpsResponsesAskBrowsersToStayOnHttps`); `security.e2e.ts` ("pages are served with the hardening headers", "the strict CSP … is never violated by the app itself") |
| CI | OWASP ZAP baseline in `ci.yml` → e2e, with ignored rules explained one by one in `.zap/rules.tsv` |

## A03 Software Supply Chain Failures

| Kind | Evidence |
|---|---|
| Config | `frontend/package-lock.json`; exact dependency versions in `frontend/package.json`; `.github/dependabot.yml` (Maven, npm, Actions, Docker); every GitHub Action pinned to a commit SHA |
| CI | `npm audit --omit=dev --audit-level=high` in `ci.yml` → verify; Trivy image scan in `image-scan.yml`; gitleaks secret scan over the full history in `ci.yml` → secrets (config: `.gitleaks.toml`) |

## A04 Cryptographic Failures

| Kind | Evidence |
|---|---|
| Code | `security/JwtConfig.java` and `account/TokenIssuer.java`: HS256 with a secret of at least 32 bytes from the environment. `security/SessionCookie.java`: a `__Host-` cookie that is `Secure`, `HttpOnly` and `SameSite=Strict`. BCrypt for passwords and email codes. |
| Tests | `AuthTokenTests`; `security.e2e.ts` ("the session lives in an HttpOnly cookie that page scripts cannot read") |

## A05 Injection

| Kind | Evidence |
|---|---|
| Code | `employee/EmployeeRepository.java`: JPA with bound parameters only, and search patterns escape `%` and `_`. `employee/EmployeeRequest.java`: Bean Validation. `employee/PlainText.java`: strips control characters. `frontend/src/app/core/employees/csv.ts`: neutralises spreadsheet formulas. |
| Tests | `EmployeeApiTests`; `frontend/src/app/core/employees/csv.spec.ts`; `security.e2e.ts` ("employee text is shown as text, never run as HTML (stored XSS)") |
| CI | CodeQL `security-extended` in `codeql.yml` |

## A06 Insecure Design

| Kind | Evidence |
|---|---|
| Docs | Threat model (STRIDE table) in `SECURITY.md` |
| Code | Request DTOs have no id, owner or role fields, so clients cannot set them. Salaries are shared on a need-to-know basis. Failed sign-ins are counted even when the sign-in itself fails. |

## A07 Authentication Failures

| Kind | Evidence |
|---|---|
| Code | `account/AccountSessions.java`: lockout after `LOGIN_LOCKOUT_THRESHOLD` (5) failures for 15 minutes. `security/RateLimitFilter.java`: per-IP limits for sign-in, sign-up and the API. `account/PasswordBreaches.java`: refuses passwords found in breaches (k-anonymity). `account/SessionCheck.java` and `RevokedToken`: sessions the server can end early. `account/HumanCheck.java`: Cloudflare Turnstile on sign-up. |
| Tests | `AuthTokenTests`, `AccountSessionTests`, `PasswordBreachesTests`, `HumanCheckSignupTests`, `ExposureTests` (`signInAttemptsAreRateLimitedPerClient`, `newAccountsAreCappedPerClientPerHour`); `auth.e2e.ts` ("gives the same answer for a wrong password and an unknown email") |
| Open item | The live demo has no Turnstile keys set, so `/api/auth/human-check` returns `siteKey: null` and the human check is off there. The honeypot field and rate limits still apply. See SECURITY.md → Operations. |

## A08 Software or Data Integrity Failures

| Kind | Evidence |
|---|---|
| Code | Tokens are verified on every request (signature, issuer, expiry; no `alg: none`). Flyway-versioned schema in `db/migration/`. |
| Tests | `AuthTokenTests` and `security.e2e.ts` ("a forged token is rejected"); `PostgresIntegrationTests` (Testcontainers, real PostgreSQL) |

## A09 Security Logging and Alerting Failures

| Kind | Evidence |
|---|---|
| Code | `web/AuditLog.java`: a separate `audit` logger for `LOGIN_FAILED`, `ACCOUNT_LOCKED`, denied access and every create, update and delete, with user id, IP and request id, and emails only as hashes. `web/RequestLogFilter.java`: request log with a request id. Micrometer counters `peopledesk.auth.*` and `peopledesk.employees.*`. |
| Tests | `ExposureTests.everyResponseCarriesARequestId` |
| How it is watched | See SECURITY.md → Monitoring. The automatic response to a spike of failed sign-ins is the lockout plus the per-IP limit. There is no paging alert, and that is a known limitation of the free hosting. |

## A10 Mishandling of Exceptional Conditions

| Kind | Evidence |
|---|---|
| Code | `web/ApiErrorHandler.java`: 4xx responses carry a safe message, and 5xx responses carry only a request id. `web/AppErrorController.java`: `/error` never shows a stack trace. Outside services fail safe: the breached-password check fails open after 3 s, and Turnstile fails closed. |
| Tests | `ExposureTests.directRequestsToTheErrorPathAreAPlainNotFound` |
