package dev.portfolio.employees.employee;

import dev.portfolio.employees.web.ApiException;
import org.springframework.http.HttpStatus;

public class EmployeeNotFoundException extends ApiException {

    public EmployeeNotFoundException() {
        super(HttpStatus.NOT_FOUND, "Employee not found");
    }
}
