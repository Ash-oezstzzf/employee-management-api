# PeopleDesk Employee Directory

An Angular frontend for the Employee Management API. It supports employee search, department filtering, summary metrics, record creation and editing, duplicate-email feedback, and employee deletion.

## Run

Start the Spring Boot API from the parent project with `mvn spring-boot:run`. In another terminal:

```sh
npm ci --ignore-scripts
npm start
```

Angular CLI prints the local URL. The development proxy forwards `/api` requests to `http://localhost:8080`.

## Verify

```sh
npm test
npm run build
```

Sample records are synthetic. Authentication and production authorization are outside this demo's scope.
