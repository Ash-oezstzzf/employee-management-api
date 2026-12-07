package dev.portfolio.employees;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import dev.portfolio.employees.employee.Employee;
import dev.portfolio.employees.employee.EmployeeRepository;
import dev.portfolio.employees.support.Browser;
import io.micrometer.core.instrument.MeterRegistry;
import java.math.BigDecimal;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
@ActiveProfiles("test")
@AutoConfigureMockMvc
class EmployeeApiTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Autowired MockMvc mvc;
    @Autowired EmployeeRepository repository;
    @Autowired MeterRegistry metrics;
    @Autowired JdbcTemplate jdbc;
    Browser browser;

    @BeforeEach
    void signUpOnAnEmptyDirectory() throws Exception {
        repository.deleteAll();
        browser = new Browser(mvc).open();
        browser.register("test-" + UUID.randomUUID() + "@example.test", "correct-horse-battery").andExpect(status().isCreated());
    }

    private static String person(String first, String last, String email, String department, String title, String salary) {
        return "{\"firstName\":\"" + first + "\",\"lastName\":\"" + last + "\",\"email\":\"" + email
                + "\",\"department\":\"" + department + "\",\"jobTitle\":\"" + title + "\",\"salary\":" + salary + "}";
    }

    private static String person(String email) {
        return person("Ada", "Example", email, "Engineering", "Developer", "70000");
    }

    private String create(String json) throws Exception {
        String body = browser.perform(post("/api/employees").content(json))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JSON.readTree(body).get("id").asString();
    }

    @Test
    void searchesByNameEmailOrJobTitleWithinADepartment() throws Exception {
        create(person("Ada", "Lovelace", "ada@example.test", "Engineering", "Platform Engineer", "90000"));
        create(person("Grace", "Hopper", "grace@example.test", "Engineering", "Compiler Lead", "95000"));
        create(person("Alan", "Turing", "alan@example.test", "Research", "Scientist", "null"));

        browser.perform(get("/api/employees")).andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].lastName").value("Hopper"));
        browser.perform(get("/api/employees?q=love")).andExpect(jsonPath("$[0].firstName").value("Ada"))
                .andExpect(jsonPath("$.length()").value(1));
        browser.perform(get("/api/employees?q=GRACE@")).andExpect(jsonPath("$.length()").value(1));
        browser.perform(get("/api/employees?q=compiler")).andExpect(jsonPath("$[0].lastName").value("Hopper"));
        browser.perform(get("/api/employees?department=engineering")).andExpect(jsonPath("$.length()").value(2));
        browser.perform(get("/api/employees?q=ada&department=Research")).andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void likeWildcardsInTheSearchAreMatchedLiterally() throws Exception {
        create(person("Percent", "Person", "p@example.test", "Ops", "Lead", "1"));
        // Unescaped, "%" and "_" would match every record.
        browser.perform(get("/api/employees").param("q", "%")).andExpect(jsonPath("$.length()").value(0));
        browser.perform(get("/api/employees").param("q", "_")).andExpect(jsonPath("$.length()").value(0));
        create(person("Rate", "Fifty_50%", "r@example.test", "Ops", "Lead", "1"));
        browser.perform(get("/api/employees").param("q", "fifty_50%"))
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].email").value("r@example.test"));
        browser.perform(get("/api/employees?q=" + "x".repeat(500))).andExpect(status().isOk());
    }

    @Test
    void responsesExposeThePublicIdButNotTheDatabaseKeyOrOwner() throws Exception {
        String id = create(person("shape@example.test"));
        browser.perform(get("/api/employees/" + id))
                .andExpect(jsonPath("$.id").value(id))
                .andExpect(jsonPath("$.canEdit").value(true))
                .andExpect(jsonPath("$.salaryHidden").value(false))
                .andExpect(jsonPath("$.databaseId").doesNotExist())
                .andExpect(jsonPath("$.publicId").doesNotExist())
                .andExpect(jsonPath("$.ownerId").doesNotExist());
    }

    @Test
    void replacesAndDeletesARecord() throws Exception {
        String id = create(person("draft@example.test"));
        browser.perform(put("/api/employees/" + id)
                        .content(person("Ada", "Final", "  FINAL@Example.test ", "Research", "Lead", "81000.25")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.lastName").value("Final"))
                .andExpect(jsonPath("$.email").value("final@example.test"))
                .andExpect(jsonPath("$.salary").value(81000.25));
        browser.perform(delete("/api/employees/" + id)).andExpect(status().isNoContent());
        browser.perform(get("/api/employees/" + id)).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.error").value("Employee not found"));
    }

    @Test
    void emailsMustBeUniqueIgnoringCase() throws Exception {
        create(person("same@example.test"));
        String other = create(person("other@example.test"));
        browser.perform(post("/api/employees").content(person("SAME@example.test")))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.error").value("An employee with this email already exists"));
        browser.perform(put("/api/employees/" + other).content(person("same@example.test")))
                .andExpect(status().isConflict());
        browser.perform(put("/api/employees/" + other).content(person("other@example.test")))
                .andExpect(status().isOk());
    }

    @Test
    void rejectsInvalidFields() throws Exception {
        browser.perform(post("/api/employees").content(person(" ", "X", "a@example.test", "D", "T", "1")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("Check the submitted fields."));
        browser.perform(post("/api/employees").content(person("\\u0007\\u0000", "X", "b@example.test", "D", "T", "1")))
                .andExpect(status().isBadRequest());
        browser.perform(post("/api/employees").content(person("A", "X", "not-an-email", "D", "T", "1")))
                .andExpect(status().isBadRequest());
        browser.perform(post("/api/employees").content(person("x".repeat(81), "X", "c@example.test", "D", "T", "1")))
                .andExpect(status().isBadRequest());
        browser.perform(post("/api/employees").content(person("A", "X", "d@example.test", "D", "T", "-1")))
                .andExpect(status().isBadRequest());
        browser.perform(post("/api/employees").content(person("A", "X", "e@example.test", "D", "T", "1.234")))
                .andExpect(status().isBadRequest());
        browser.perform(post("/api/employees").content("{\"firstName\":"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").value("The request is malformed."));
    }

    @Test
    void storesTextWithoutControlCharacters() throws Exception {
        String id = create(person("  Ada\\u0000 \\u001b ", "Example", "ctl@example.test", "Engineering", "Dev", "1"));
        browser.perform(get("/api/employees/" + id)).andExpect(jsonPath("$.firstName").value("Ada"));
    }

    @Test
    void onlyTheCreatorOrAnAdminMayChangeARecordOrSeeItsSalary() throws Exception {
        String id = create(person("Ada", "Mine", "mine@example.test", "Engineering", "Dev", "99000"));

        Browser colleague = new Browser(mvc).open();
        String colleagueEmail = "colleague-" + UUID.randomUUID() + "@example.test";
        colleague.register(colleagueEmail, "correct-horse-battery").andExpect(status().isCreated());
        colleague.perform(get("/api/employees/" + id))
                .andExpect(jsonPath("$.canEdit").value(false))
                .andExpect(jsonPath("$.salaryHidden").value(true))
                .andExpect(jsonPath("$.salary").doesNotExist())
                .andExpect(jsonPath("$.lastName").value("Mine"));
        colleague.perform(get("/api/employees")).andExpect(jsonPath("$[0].salary").doesNotExist());
        colleague.perform(delete("/api/employees/" + id)).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("Only the person who added this employee can change or delete the record."));
        colleague.perform(put("/api/employees/" + id).content(person("hijack@example.test")))
                .andExpect(status().isForbidden());

        jdbc.update("update app_users set app_role = 'ADMIN' where email = ?", colleagueEmail);
        colleague.login(colleagueEmail, "correct-horse-battery").andExpect(jsonPath("$.role").value("ADMIN"));
        colleague.perform(get("/api/employees/" + id))
                .andExpect(jsonPath("$.canEdit").value(true))
                .andExpect(jsonPath("$.salary").value(99000));
        colleague.perform(delete("/api/employees/" + id)).andExpect(status().isNoContent());
    }

    @Test
    void sampleRecordsWithoutAnOwnerAreReadOnlyForUsers() throws Exception {
        repository.save(new Employee("Sample", "Person", "sample@example.test", "Ops", "Lead", new BigDecimal("1000"), null));
        String id = repository.findAll().get(0).getPublicId().toString();
        browser.perform(get("/api/employees/" + id))
                .andExpect(jsonPath("$.canEdit").value(false))
                .andExpect(jsonPath("$.salaryHidden").value(true));
        browser.perform(delete("/api/employees/" + id)).andExpect(status().isForbidden());
    }

    @Test
    void countsDirectoryChangesInMetrics() throws Exception {
        double before = metrics.counter("peopledesk.employees.created").count();
        create(person("measured@example.test"));
        assertThat(metrics.counter("peopledesk.employees.created").count()).isEqualTo(before + 1);
    }

    @Test
    void standardUserCannotOpenAdminAccountList() throws Exception {
        browser.perform(get("/api/admin/accounts")).andExpect(status().isForbidden())
                .andExpect(jsonPath("$.error").value("You do not have access to this action."));
    }

    @Test
    void apiStillRequiresSignInWhileStaticPagesArePublic() throws Exception {
        mvc.perform(get("/api/employees")).andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.error").value("Sign in is required."));
        mvc.perform(get("/no-such-page.js")).andExpect(status().isNotFound());
    }

    @Test
    void appRoutesServeTheAngularShellWithAFreshCspNonceButUnknownPathsStay404() throws Exception {
        Set<String> nonces = new HashSet<>();
        String[] routes = {"/", "/login", "/directory", "/departments", "/reports", "/account", "/index.html"};
        for (String route : routes) {
            var response = mvc.perform(get(route))
                    .andExpect(status().isOk())
                    .andExpect(header().string("Cache-Control", "no-store"))
                    .andReturn().getResponse();
            String csp = response.getHeader("Content-Security-Policy");
            assertThat(csp).doesNotContain("unsafe-inline");
            String nonce = csp.replaceAll(".*'nonce-([^']+)'.*", "$1");
            assertThat(response.getContentAsString()).contains("<app-root ngCspNonce=\"" + nonce + "\">");
            nonces.add(nonce);
        }
        assertThat(nonces).hasSize(routes.length);
        mvc.perform(get("/admin-console")).andExpect(status().isNotFound());
        mvc.perform(get("/directory/../../etc/passwd")).andExpect(status().isBadRequest());
    }

    @Test
    void malformedIdReturnsBadRequestAndUnknownIdReturnsNotFound() throws Exception {
        browser.perform(get("/api/employees/not-a-uuid")).andExpect(status().isBadRequest());
        browser.perform(get("/api/employees/" + UUID.randomUUID())).andExpect(status().isNotFound());
    }
}
