package dev.portfolio.employees.employee;

import java.math.BigDecimal;
import java.util.List;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/** Fills an empty directory with a few fictional sample records so a first-time visitor sees something. */
@Component
class DemoEmployees implements ApplicationRunner {

    private final EmployeeRepository repository;

    DemoEmployees(EmployeeRepository repository) {
        this.repository = repository;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (repository.count() > 0) {
            return;
        }
        repository.saveAll(List.of(
                sample("Sample", "Employee", "Engineering", "Java Developer", "80000.00"),
                sample("Demo", "Teammate", "Operations", "Coordinator", "62000.00"),
                sample("Example", "Analyst", "Finance", "Financial Analyst", "71000.00"),
                sample("Test", "Designer", "Engineering", "UX Designer", "68000.00")));
    }

    private static Employee sample(String first, String last, String department, String title, String salary) {
        String email = (first + "." + last + "@example.test").toLowerCase(java.util.Locale.ROOT);
        return new Employee(first, last, email, department, title, new BigDecimal(salary), null);
    }
}
