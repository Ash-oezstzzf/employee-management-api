package dev.portfolio.employees.employee;

import dev.portfolio.employees.security.CurrentUser;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/employees")
@SecurityRequirement(name = "session")
public class EmployeeController {

    private final EmployeeService employees;

    public EmployeeController(EmployeeService employees) {
        this.employees = employees;
    }

    @GetMapping
    public List<EmployeeResponse> list(@RequestParam(required = false) String q,
                                       @RequestParam(required = false) String department,
                                       CurrentUser user) {
        return employees.find(q, department, user);
    }

    @GetMapping("/{id}")
    public EmployeeResponse get(@PathVariable UUID id, CurrentUser user) {
        return employees.get(id, user);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public EmployeeResponse create(@Valid @RequestBody EmployeeRequest request, CurrentUser user) {
        return employees.create(request, user);
    }

    @PutMapping("/{id}")
    public EmployeeResponse replace(@PathVariable UUID id, @Valid @RequestBody EmployeeRequest request, CurrentUser user) {
        return employees.replace(id, request, user);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id, CurrentUser user) {
        employees.delete(id, user);
    }
}
