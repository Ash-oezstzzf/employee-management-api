package dev.portfolio.employees;

import java.util.List;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class EmployeeService {
    private final EmployeeRepository repository;
    public EmployeeService(EmployeeRepository repository) { this.repository = repository; }

    public List<Employee> find(String q, String department) {
        return repository.search(blankToNull(q), blankToNull(department));
    }
    public Employee get(Long id) {
        return repository.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Employee not found"));
    }
    public Employee create(Employee employee) { return save(employee); }
    public Employee update(Long id, Employee input) {
        Employee current = get(id);
        current.setFirstName(input.getFirstName()); current.setLastName(input.getLastName());
        current.setEmail(input.getEmail()); current.setDepartment(input.getDepartment());
        current.setJobTitle(input.getJobTitle()); current.setSalary(input.getSalary());
        return save(current);
    }
    public void delete(Long id) {
        if (!repository.existsById(id)) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Employee not found");
        repository.deleteById(id);
    }
    private Employee save(Employee employee) {
        try { return repository.save(employee); }
        catch (DataIntegrityViolationException ex) { throw new ResponseStatusException(HttpStatus.CONFLICT, "An employee with this email already exists"); }
    }
    private String blankToNull(String value) { return value == null || value.isBlank() ? null : value.trim(); }
}
