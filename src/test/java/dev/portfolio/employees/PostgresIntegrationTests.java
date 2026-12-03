package dev.portfolio.employees;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import dev.portfolio.employees.support.Browser;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;

/**
 * Runs the app against a real PostgreSQL (same major version as production) instead of H2: the Flyway
 * migrations build the schema, Hibernate validates the entities against it, and the API works end to end,
 * including the search query with its escaped LIKE pattern. Skipped on machines without Docker; always runs in CI.
 */
@Testcontainers(disabledWithoutDocker = true)
@SpringBootTest(properties = "JWT_SECRET=postgres-integration-test-secret-32-chars")
@AutoConfigureMockMvc
class PostgresIntegrationTests {

    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:18-alpine");

    @Autowired MockMvc mvc;
    @Autowired JdbcTemplate jdbc;

    @Test
    void flywayBuildsTheSchemaThatHibernateValidates() {
        Integer applied = jdbc.queryForObject(
                "select count(*) from flyway_schema_history where version in ('1', '2') and success", Integer.class);
        assertThat(applied).isEqualTo(2);
        Integer indexes = jdbc.queryForObject(
                "select count(*) from pg_indexes where schemaname = current_schema() and tablename = 'employees' and indexname in ('idx_employees_department','idx_employees_owner','idx_employees_name_search')",
                Integer.class);
        assertThat(indexes).isEqualTo(3);
    }

    @Test
    void theApiWorksEndToEndOnPostgres() throws Exception {
        Browser browser = new Browser(mvc).open();
        browser.register("pg-" + UUID.randomUUID() + "@example.test", "correct-horse-battery").andExpect(status().isCreated());
        String email = "pg.person-" + UUID.randomUUID() + "@example.test";
        browser.perform(post("/api/employees").content("{\"firstName\":\"Postgres\",\"lastName\":\"Person_100%\",\"email\":\""
                        + email + "\",\"department\":\"Data\",\"jobTitle\":\"DBA\",\"salary\":71000.50}"))
                .andExpect(status().isCreated());

        browser.perform(get("/api/employees").param("q", "person_100%").param("department", "DATA"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].salary").value(71000.50));
        browser.perform(get("/api/employees").param("q", "person_1000")).andExpect(jsonPath("$.length()").value(0));

        String stored = jdbc.queryForObject("select department from employees where email = ?", String.class, email);
        assertThat(stored).isEqualTo("Data");
    }
}
