package dev.portfolio.employees;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import dev.portfolio.employees.employee.EmployeeRepository;
import dev.portfolio.employees.support.Browser;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The directory table loads one page at a time; search, department filter and sorting happen on the server. */
@SpringBootTest
@ActiveProfiles("test")
@AutoConfigureMockMvc
class EmployeePagingTests {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    @Autowired MockMvc mvc;
    @Autowired EmployeeRepository repository;
    @Autowired JdbcTemplate jdbc;
    Browser browser;

    @BeforeEach
    void signUpOnAnEmptyDirectory() throws Exception {
        repository.deleteAll();
        browser = new Browser(mvc).open();
        browser.register("pager-" + UUID.randomUUID() + "@example.test", "correct-horse-battery").andExpect(status().isCreated());
    }

    private void add(Browser who, String first, String last, String department, String title, String salary) throws Exception {
        String json = "{\"firstName\":\"" + first + "\",\"lastName\":\"" + last + "\",\"email\":\""
                + (first + "." + last).toLowerCase() + "@example.test\",\"department\":\"" + department
                + "\",\"jobTitle\":\"" + title + "\",\"salary\":" + salary + "}";
        who.perform(post("/api/employees").content(json)).andExpect(status().isCreated());
    }

    private JsonNode page(String query) throws Exception {
        return JSON.readTree(browser.perform(get("/api/employees/page" + query))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
    }

    private static List<String> lastNames(JsonNode page) {
        List<String> names = new ArrayList<>();
        page.get("items").forEach(item -> names.add(item.get("lastName").asString()));
        return names;
    }

    @Test
    void walksThroughEveryRecordOncePageByPage() throws Exception {
        for (String last : List.of("Garcia", "adams", "Fischer", "Baker", "Evans", "Chen", "Diaz")) {
            add(browser, "Sam", last, "Ops", "Analyst", "50000");
        }
        JsonNode first = page("?size=3");
        assertThat(first.get("totalItems").asLong()).isEqualTo(7);
        assertThat(first.get("totalPages").asInt()).isEqualTo(3);
        assertThat(first.get("page").asInt()).isZero();
        assertThat(first.get("size").asInt()).isEqualTo(3);

        List<String> all = new ArrayList<>(lastNames(first));
        all.addAll(lastNames(page("?size=3&page=1")));
        all.addAll(lastNames(page("?size=3&page=2")));
        // Case-insensitive name order, nothing repeated or skipped across pages.
        assertThat(all).containsExactly("adams", "Baker", "Chen", "Diaz", "Evans", "Fischer", "Garcia");
        assertThat(lastNames(page("?size=3&page=3"))).isEmpty();
    }

    @Test
    void sortsByTheChosenColumnInEitherDirection() throws Exception {
        add(browser, "Ada", "Lovelace", "Engineering", "Platform Engineer", "90000");
        add(browser, "Grace", "Hopper", "engineering", "Compiler Lead", "95000");
        add(browser, "Alan", "Turing", "Research", "Scientist", "null");

        assertThat(lastNames(page("?sort=name&direction=desc"))).containsExactly("Turing", "Lovelace", "Hopper");
        // Department ties are broken by name, so the order is always the same.
        assertThat(lastNames(page("?sort=department"))).containsExactly("Hopper", "Lovelace", "Turing");
        assertThat(lastNames(page("?sort=department&direction=desc"))).containsExactly("Turing", "Lovelace", "Hopper");
        assertThat(lastNames(page("?sort=jobTitle"))).containsExactly("Hopper", "Lovelace", "Turing");
        assertThat(lastNames(page("?sort=email&direction=DESC"))).containsExactly("Hopper", "Turing", "Lovelace");
    }

    @Test
    void refusesUnknownSortsIncludingSalary() throws Exception {
        // Sorting by salary would reveal the order of salaries the user may not see.
        browser.perform(get("/api/employees/page?sort=salary")).andExpect(status().isBadRequest());
        browser.perform(get("/api/employees/page?sort=ownerId")).andExpect(status().isBadRequest());
        browser.perform(get("/api/employees/page?direction=sideways")).andExpect(status().isBadRequest());
        browser.perform(get("/api/employees/page?page=abc")).andExpect(status().isBadRequest());
    }

    @Test
    void capsThePageSizeAndKeepsNumbersInRange() throws Exception {
        add(browser, "Ada", "Lovelace", "Engineering", "Dev", "1");
        assertThat(page("").get("size").asInt()).isEqualTo(25);
        assertThat(page("?size=100000").get("size").asInt()).isEqualTo(100);
        assertThat(page("?size=0").get("size").asInt()).isEqualTo(1);
        JsonNode negative = page("?page=-4&size=-1");
        assertThat(negative.get("page").asInt()).isZero();
        assertThat(lastNames(negative)).containsExactly("Lovelace");
        assertThat(page("?page=2147483647").get("items").size()).isZero();
    }

    @Test
    void searchesAndFiltersBeforePaging() throws Exception {
        for (int i = 0; i < 4; i++) {
            add(browser, "Eng" + i, "Builder" + i, "Engineering", "Platform Engineer", "1");
        }
        add(browser, "Res", "Thinker", "Research", "Platform Scientist", "1");

        JsonNode engineers = page("?department=ENGINEERING&size=3");
        assertThat(engineers.get("totalItems").asLong()).isEqualTo(4);
        assertThat(engineers.get("totalPages").asInt()).isEqualTo(2);
        assertThat(page("?q=platform&size=2").get("totalItems").asLong()).isEqualTo(5);
        assertThat(lastNames(page("?q=platform&department=research"))).containsExactly("Thinker");
        assertThat(page("?q=%25").get("totalItems").asLong()).isZero();
    }

    @Test
    void pagesHideOtherPeoplesSalariesLikeTheList() throws Exception {
        add(browser, "Ada", "Mine", "Engineering", "Dev", "99000");
        Browser colleague = new Browser(mvc).open();
        colleague.register("colleague-" + UUID.randomUUID() + "@example.test", "correct-horse-battery").andExpect(status().isCreated());
        colleague.perform(get("/api/employees/page"))
                .andExpect(jsonPath("$.items[0].salaryHidden").value(true))
                .andExpect(jsonPath("$.items[0].salary").doesNotExist())
                .andExpect(jsonPath("$.items[0].canEdit").value(false));
    }

    @Test
    void summarisesTheWholeDirectoryWithOnlyVisibleSalariesInTheAverage() throws Exception {
        add(browser, "Ada", "Lovelace", "Engineering", "Dev", "90000");
        add(browser, "Grace", "Hopper", "Engineering", "Dev", "100000");
        add(browser, "Alan", "Turing", "research", "Scientist", "null");
        Browser colleague = new Browser(mvc).open();
        String colleagueEmail = "colleague-" + UUID.randomUUID() + "@example.test";
        colleague.register(colleagueEmail, "correct-horse-battery").andExpect(status().isCreated());
        add(colleague, "Kat", "Johnson", "Analytics", "Mathematician", "40000");

        browser.perform(get("/api/employees/summary"))
                .andExpect(jsonPath("$.totalEmployees").value(4))
                .andExpect(jsonPath("$.departments.length()").value(3))
                .andExpect(jsonPath("$.departments[0].name").value("Analytics"))
                .andExpect(jsonPath("$.departments[1].name").value("Engineering"))
                .andExpect(jsonPath("$.departments[1].count").value(2))
                .andExpect(jsonPath("$.departments[2].name").value("research"))
                .andExpect(jsonPath("$.averageSalary").value(95000.0));
        colleague.perform(get("/api/employees/summary")).andExpect(jsonPath("$.averageSalary").value(40000.0));

        jdbc.update("update app_users set app_role = 'ADMIN' where email = ?", colleagueEmail);
        colleague.login(colleagueEmail, "correct-horse-battery").andExpect(status().isOk());
        colleague.perform(get("/api/employees/summary")).andExpect(jsonPath("$.averageSalary").value(76666.67));
    }

    @Test
    void anEmptyDirectoryHasNoAverage() throws Exception {
        browser.perform(get("/api/employees/summary"))
                .andExpect(jsonPath("$.totalEmployees").value(0))
                .andExpect(jsonPath("$.departments.length()").value(0))
                .andExpect(jsonPath("$.averageSalary").doesNotExist());
    }

    @Test
    void pagesAndTotalsNeedASignIn() throws Exception {
        mvc.perform(get("/api/employees/page")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/employees/summary")).andExpect(status().isUnauthorized());
    }
}
