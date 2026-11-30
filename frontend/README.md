# PeopleDesk Employee Directory

An Angular frontend for the Employee Management API. It supports employee search, department filtering, summary metrics, record creation and editing, duplicate-email feedback, and employee deletion. The Departments view drills into a team, the Reports view summarizes headcount and exports CSV, and the directory can switch between table and card layouts.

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
