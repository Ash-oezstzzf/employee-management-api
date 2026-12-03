package dev.portfolio.employees.employee;

import dev.portfolio.employees.web.ApiException;
import org.springframework.http.HttpStatus;

public class EmployeeNotYoursException extends ApiException {

    public EmployeeNotYoursException() {
        super(HttpStatus.FORBIDDEN, "Only the person who added this employee can change or delete the record.");
    }
}
