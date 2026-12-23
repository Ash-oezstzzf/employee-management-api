package dev.portfolio.employees.employee;

import dev.portfolio.employees.web.ApiException;
import org.springframework.http.HttpStatus;

public class InvalidListRequestException extends ApiException {

    public InvalidListRequestException() {
        super(HttpStatus.BAD_REQUEST, "Sort by name, department, jobTitle or email, in asc or desc order.");
    }
}
