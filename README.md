# Employee Management API

A sample Spring Boot REST API for a small HR team to maintain employee records. It demonstrates CRUD endpoints, validation, search, persistence, predictable HTTP errors, and generated OpenAPI documentation.

## Requirements

- Java 17+
- Maven 3.9+

## Run

```sh
mvn spring-boot:run
```

The API is available at `http://localhost:8080/api/employees`; interactive API documentation is at `http://localhost:8080/docs`.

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

The demo uses an in-memory H2 database and seeds two synthetic sample employees on startup. Authentication and production database configuration are intentionally outside this demo's scope.
