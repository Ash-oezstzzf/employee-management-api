package dev.portfolio.employees;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Bean;
import java.math.BigDecimal;
import java.util.List;

@SpringBootApplication
public class EmployeeApiApplication {
    public static void main(String[] args) {
        SpringApplication.run(EmployeeApiApplication.class, args);
    }

    @Bean CommandLineRunner demoEmployees(EmployeeRepository employees) {
        return args -> {
            if (employees.count() == 0) {
                employees.saveAll(List.of(
                    new Employee("Sample", "Employee", "sample.employee@example.test", "Engineering", "Java Developer", new BigDecimal("80000.00")),
                    new Employee("Demo", "Teammate", "demo.teammate@example.test", "Operations", "Coordinator", new BigDecimal("62000.00"))
                ));
            }
        };
    }
}
