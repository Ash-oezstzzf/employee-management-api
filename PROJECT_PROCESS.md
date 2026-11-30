# Project process log

## Goal

Demonstrate a backend feature a small HR team could commission: a documented API for maintaining, finding, and validating employee records.

## Work completed

1. Defined an employee record with first name, last name, unique email, department, job title, and optional salary.
2. Added Spring Boot REST endpoints for create, read, update, delete, and name/department search.
3. Added Bean Validation for required fields, email format, text limits, and non-negative salary. Duplicate emails return HTTP 409; missing IDs return HTTP 404.
4. Added JPA persistence with an in-memory H2 database and two synthetic demo records.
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

- All employee names and emails in tests, examples, and startup data are synthetic; `.test` addresses are reserved examples.
- No credentials or personal contact details are stored in the project.
- Authentication and production database configuration are explicitly out of scope for this demonstration.

## GitHub status

The project is isolated in its own local Git repository folder. No GitHub remote is configured and no code has been uploaded yet.
