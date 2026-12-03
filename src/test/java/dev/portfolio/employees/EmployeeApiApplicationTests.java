package dev.portfolio.employees;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest @ActiveProfiles("test") @AutoConfigureMockMvc
class EmployeeApiApplicationTests {
    @Autowired MockMvc mvc;
    private String token;
    @org.junit.jupiter.api.BeforeEach void registerTestUser() throws Exception {
        MvcResult result=mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("{\"email\":\"test-"+java.util.UUID.randomUUID()+"@example.test\",\"password\":\"correct-horse-battery\"}")).andExpect(status().isCreated()).andReturn();
        token=com.fasterxml.jackson.databind.json.JsonMapper.builder().build().readTree(result.getResponse().getContentAsString()).get("token").asText();
    }

    @Test void rejectsInvalidEmployeeAndAcceptsValidEmployee() throws Exception {
        mvc.perform(post("/api/employees").header("Authorization","Bearer "+token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"firstName\":\"\",\"email\":\"bad\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/employees").header("Authorization","Bearer "+token).contentType(MediaType.APPLICATION_JSON)
                .content("{\"firstName\":\"New\",\"lastName\":\"Hire\",\"email\":\"new.hire@example.test\",\"department\":\"Engineering\",\"jobTitle\":\"Developer\",\"salary\":\"80000.00\"}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.id").isString());
    }

    @Test void unknownEmployeeReturnsNotFound() throws Exception {
        mvc.perform(get("/api/employees/"+java.util.UUID.randomUUID()).header("Authorization","Bearer "+token)).andExpect(status().isNotFound());
    }
    @Test void apiStillRequiresSignInWhileStaticPagesArePublic() throws Exception {
        mvc.perform(get("/api/employees")).andExpect(status().isUnauthorized());
        mvc.perform(get("/no-such-page.js")).andExpect(status().isNotFound());
    }
    @Test void malformedEmployeeIdReturnsBadRequest() throws Exception {
        mvc.perform(get("/api/employees/not-a-uuid").header("Authorization","Bearer "+token)).andExpect(status().isBadRequest());
    }
    @Test void standardUserCannotOpenAdminAccountList() throws Exception {
        mvc.perform(get("/api/admin/accounts").header("Authorization","Bearer "+token)).andExpect(status().isForbidden());
    }
}
