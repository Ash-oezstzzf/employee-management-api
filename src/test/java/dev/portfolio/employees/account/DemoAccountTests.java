package dev.portfolio.employees.account;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import dev.portfolio.employees.support.Browser;
import dev.portfolio.employees.employee.EmployeeRepository;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

/** "Try the demo": a throwaway account per visitor, removed with its employee records after a day. */
@SpringBootTest
@ActiveProfiles("test")
@AutoConfigureMockMvc
class DemoAccountTests {

    @Autowired MockMvc mvc;
    @Autowired AppUserRepository users;
    @Autowired EmployeeRepository employees;
    @Autowired DemoAccounts demoAccounts;
    @Autowired JdbcTemplate jdbc;

    private static String person() {
        return "{\"firstName\":\"Demo\",\"lastName\":\"Visitor\",\"email\":\"visitor-" + UUID.randomUUID()
                + "@example.test\",\"department\":\"Engineering\",\"jobTitle\":\"Developer\",\"salary\":70000}";
    }

    @Test
    void eachVisitorGetsTheirOwnSignedInDemoAccount() throws Exception {
        Browser first = new Browser(mvc).open();
        String email = first.perform(post("/api/auth/demo"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.role").value("USER"))
                .andExpect(jsonPath("$.token").doesNotExist())
                .andReturn().getResponse().getContentAsString();
        assertThat(email).contains(DemoAccounts.DOMAIN);
        first.perform(get("/api/auth/session")).andExpect(status().isOk());
        first.perform(post("/api/employees").content(person())).andExpect(status().isCreated());

        Browser second = new Browser(mvc).open();
        String other = second.perform(post("/api/auth/demo")).andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        assertThat(other).isNotEqualTo(email);
    }

    @Test
    void theDemoNeedsTheCsrfTokenLikeEveryOtherPost() throws Exception {
        mvc.perform(post("/api/auth/demo")).andExpect(status().isForbidden());
    }

    @Test
    void demoAccountsOlderThanADayAreRemovedWithTheirRecords() throws Exception {
        Browser visitor = new Browser(mvc).open();
        visitor.perform(post("/api/auth/demo")).andExpect(status().isCreated());
        visitor.perform(post("/api/employees").content(person())).andExpect(status().isCreated());
        AppUser demo = users.findAll().stream()
                .filter(user -> user.getEmail().endsWith(DemoAccounts.DOMAIN))
                .reduce((a, b) -> b.getCreatedAt().isAfter(a.getCreatedAt()) ? b : a).orElseThrow();
        long recordsBefore = employees.count();

        assertThat(demoAccounts.removeExpired()).isZero();
        jdbc.update("update app_users set created_at = ? where id = ?",
                Timestamp.from(Instant.now().minus(DemoAccounts.LIFETIME).minusSeconds(60)), demo.getId());

        assertThat(demoAccounts.removeExpired()).isEqualTo(1);
        assertThat(users.findById(demo.getId())).isEmpty();
        assertThat(employees.count()).isEqualTo(recordsBefore - 1);
    }
}
