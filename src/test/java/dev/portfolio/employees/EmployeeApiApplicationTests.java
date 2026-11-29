package dev.portfolio.employees;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest @AutoConfigureMockMvc
class EmployeeApiApplicationTests {
    @Autowired MockMvc mvc;

    @Test void rejectsInvalidEmployeeAndAcceptsValidEmployee() throws Exception {
        mvc.perform(post("/api/employees").contentType(MediaType.APPLICATION_JSON)
                .content("{\"firstName\":\"\",\"email\":\"bad\"}"))
                .andExpect(status().isBadRequest());
        mvc.perform(post("/api/employees").contentType(MediaType.APPLICATION_JSON)
                .content("{\"firstName\":\"New\",\"lastName\":\"Hire\",\"email\":\"new.hire@example.test\",\"department\":\"Engineering\",\"jobTitle\":\"Developer\",\"salary\":\"80000.00\"}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.id").isNumber());
    }

    @Test void unknownEmployeeReturnsNotFound() throws Exception {
        mvc.perform(get("/api/employees/999999")).andExpect(status().isNotFound());
    }
}
