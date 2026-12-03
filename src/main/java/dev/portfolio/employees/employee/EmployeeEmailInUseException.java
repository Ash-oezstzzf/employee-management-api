package dev.portfolio.employees.employee;

import dev.portfolio.employees.web.ApiException;
import org.springframework.http.HttpStatus;

public class EmployeeEmailInUseException extends ApiException {

    public EmployeeEmailInUseException() {
        super(HttpStatus.CONFLICT, "An employee with this email already exists");
    }
}
