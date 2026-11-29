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

## Build and verification

- Java: Eclipse Temurin 17.0.21.1. The official GitHub release SHA-256 matched its release metadata, and Windows Authenticode verified the Eclipse Foundation signature.
- Maven: Apache Maven 3.10.2. The official Apache SHA-512 matched before extraction.
- Dependencies were downloaded from Maven Central into the workspace-local Maven cache.
- Ran `mvn test`: 2 tests passed, 0 failures, 0 errors.

## Security and data choices

- All employee names and emails in tests, examples, and startup data are synthetic; `.test` addresses are reserved examples.
- No credentials or personal contact details are stored in the project.
- Authentication and production database configuration are explicitly out of scope for this demonstration.

## GitHub status

The project is isolated in its own local Git repository folder. GitHub creation and push are waiting for sign-in in the saved GitHub browser tab. No code has been uploaded yet.
