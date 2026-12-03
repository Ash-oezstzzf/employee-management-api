package dev.portfolio.employees.account;

import dev.portfolio.employees.web.ApiException;
import org.springframework.http.HttpStatus;

public class AccountExistsException extends ApiException {

    public AccountExistsException() {
        super(HttpStatus.CONFLICT, "Account already exists");
    }
}
