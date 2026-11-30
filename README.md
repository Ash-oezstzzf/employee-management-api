# Employee Management API

A sample Spring Boot REST API for a small HR team to maintain employee records. It demonstrates CRUD endpoints, validation, search, persistence, predictable HTTP errors, and generated OpenAPI documentation.

## Requirements

- Java 17+
- Maven 3.9+
- PostgreSQL 16+

## Run the API

```sh
mvn spring-boot:run
```

The API is available at `http://localhost:8080/api/employees`; interactive API documentation is at `http://localhost:8080/docs`.

## Run the Employee Directory frontend

In a second terminal:

```sh
cd frontend
npm ci --ignore-scripts
npm start
```

Open the URL printed by Angular CLI. The development server proxies `/api` requests to the Spring Boot service on port 8080.

## Example

```sh
curl -X POST http://localhost:8080/api/employees -H "Content-Type: application/json" -d '{"firstName":"New","lastName":"Hire","email":"new.hire@example.test","department":"Engineering","jobTitle":"Developer","salary":80000}'
curl "http://localhost:8080/api/employees?q=sample&department=Engineering"
```

Endpoints: `GET /api/employees`, `GET /api/employees/{id}`, `POST /api/employees`, `PUT /api/employees/{id}`, `DELETE /api/employees/{id}`. The list endpoint accepts optional `q` and `department` filters.

## Test

```sh
mvn test
```

The API connects to PostgreSQL on `localhost:5433`, using the `employee_management` database and `employee_app` role. The development cluster listens on loopback only. Create those locally before the first run, then place `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` in an untracked `.env` file in the project root. On the development machine used for this portfolio, start the prepared local database from the workspace root with `powershell -ExecutionPolicy Bypass -File .tools/start-portfolio-postgres.ps1`. The API seeds two synthetic sample employees only when the database is empty; later launches keep changes. Automated tests use a separate temporary in-memory H2 database. Authentication and production database configuration are intentionally outside this demo's scope.
