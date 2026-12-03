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

The API is available at `http://localhost:8080/api/employees`; interactive API documentation is at `http://localhost:8080/docs` when `API_DOCS_ENABLED=true` is set in your local `.env` (it is off by default so production does not publish the API map).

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

The API connects to PostgreSQL using `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` from an untracked `.env` file. Set `JWT_SECRET` to a random secret of at least 32 characters and `CORS_ALLOWED_ORIGINS` to exact trusted origins. Flyway adds public UUIDs and indexes without removing existing numeric keys or rows. Authentication, roles, rate limits, operational logging, and blue/green deployment are described in [SECURITY.md](SECURITY.md) and [deploy/blue-green/README.md](deploy/blue-green/README.md). Tests use a separate in-memory H2 database.
