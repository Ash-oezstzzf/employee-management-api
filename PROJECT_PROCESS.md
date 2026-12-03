# Project process log

## Goal

Demonstrate a backend feature a small HR team could commission: a documented API for maintaining, finding, and validating employee records.

## Work completed

1. Defined an employee record with first name, last name, unique email, department, job title, and optional salary.
2. Added Spring Boot REST endpoints for create, read, update, delete, and name/department search.
3. Added Bean Validation for required fields, email format, text limits, and non-negative salary. Duplicate emails return HTTP 409; missing IDs return HTTP 404.
4. Added PostgreSQL persistence using a dedicated local database and app role. Application data survives restarts; automated tests use isolated in-memory H2.
5. Added Swagger/OpenAPI documentation at `/docs`.
6. Added integration tests for invalid and valid creation and missing-record behavior.
7. Added setup, example requests, endpoint list, and project scope to the README.
8. Added an Angular employee directory with search and department filters, summary metrics, create/edit form, duplicate-email feedback, and a recoverable delete confirmation.
9. Connected the frontend service to the existing REST API and configured the Angular development proxy.
10. Added Angular component tests for API filtering and directory summaries.
11. Added working Directory, Departments, and Reports views; department cards open a filtered directory, and Reports can download a CSV.
12. Added functional table/card layout controls and a help dialog. Empty and error states now offer the appropriate action.

## Build and verification

- Java: Eclipse Temurin 17.0.21.1. The official GitHub release SHA-256 matched its release metadata, and Windows Authenticode verified the Eclipse Foundation signature.
- Maven: Apache Maven 3.10.2. The official Apache SHA-512 matched before extraction.
- Dependencies were downloaded from Maven Central into the workspace-local Maven cache.
- Ran `mvn test`: 2 tests passed, 0 failures, 0 errors.
- Angular 22.3.0 frontend production build passed.
- Angular frontend tests passed (2 tests, 0 failures).
- Frontend dependency audit: 0 known vulnerabilities in the locked dependency tree.
- Final frontend verification: `npm test` passed (2 tests) and `npm run build` passed after the view and control updates.

## Security and data choices

- All employee names and email addresses in tests and starter records are synthetic `.test` examples.
- Database passwords are generated locally and kept only in Git-ignored `.env` files.
- The PostgreSQL development cluster listens on loopback only at port 5433.
- Automated tests use a separate in-memory H2 database; test runs do not connect to or clear the persistent PostgreSQL database.
- No personal data was sent to external services.

## PostgreSQL persistence

- Installed PostgreSQL 18.7 from EnterpriseDB?s official distribution and verified its SHA-256 against the Windows package catalog.
- Created a workspace-owned PostgreSQL cluster with separate `employee_management` database and `employee_app` role.
- Records survive API restarts. Startup data is seeded only if the database is empty.
- Verified persistence by creating a synthetic record, restarting the API, confirming the record remained, and deleting the verification record. The database retains two synthetic starter employees.
- Employee search query casts optional filters as text so PostgreSQL handles missing filters correctly.
- Backend verification: `mvn test` passed (2 tests); PostgreSQL restart check passed.

## GitHub status

- Public repository: https://github.com/Ash-oezstzzf/employee-management-api
- Latest PostgreSQL implementation commit pushed to `main`: `151f6ca`.
- Local `.env` credentials and PostgreSQL data are excluded from the repository.

## Security and deployment hardening — 2026-11-30

- Added a public UUID identifier to each employee while retaining the existing numeric database primary key and rows. Flyway backfills UUIDs and adds hot-query indexes without dropping columns or records.
- Added registration and login with BCrypt password hashes and signed, one-hour bearer tokens. New accounts are always `USER`; `/api/admin/accounts` requires `ADMIN`. Promote a verified account only with database administrator access as documented in `SECURITY.md`.
- Added strict configurable CORS, a restrictive CSP, JSON 401/403/error responses, per-IP API/auth throttles, input validation/control-character cleanup, request ID/access logs without bodies or credentials, and Actuator health.
- Added Angular sign-in/register screens, UUID client types, token headers, expiry handling, sign-out, and spreadsheet formula escaping for CSV exports.
- Added a Docker Compose blue/green deployment and rollback script/runbook. It requires a self-managed Docker host and TLS termination; it has not been deployed to a public host.
- Validation: Angular compiler type/template check passed. Full Maven tests could not be rerun in this shell because `mvn` and `java` are not on its PATH. Migration and Docker Compose execution also remain unverified locally.
- No credentials, JWT secrets, personal information, or database files were added to Git.

## Modernization (2026-12)

1. **Angular architecture:** replaced the single 20 KB component with lazy routes (`/login`, `/directory`, `/departments`, `/reports`), route guards, a functional auth interceptor, a signal-based `EmployeeStore`, typed reactive forms with inline validation, and dialogs with focus management (`DialogFocusDirective`), loaded with `@defer`.
2. **Frontend quality:** English and German (typed dictionaries, translated tab titles), WCAG 2.1 AA (axe in Playwright; text colours darkened to meet contrast), 25 Vitest tests, 24 Playwright end-to-end tests.
3. **Backend:** Spring Boot 3.5 → 4.2, packages by feature, request/response DTOs instead of exposing the entity, Spring Security OAuth2 resource-server JWT support, Micrometer counters, Testcontainers PostgreSQL tests, case-insensitive search across name, email and job title with escaped LIKE patterns.
4. **Security:** HttpOnly `__Host-` session cookie with CSRF tokens, record ownership, salary visible only to the owner and admins, lockout, honeypot, sign-up limit, audit log, nonce-based CSP, HSTS, COOP/CORP, CodeQL, Trivy, ZAP and Dependabot. Details in [SECURITY.md](SECURITY.md).
