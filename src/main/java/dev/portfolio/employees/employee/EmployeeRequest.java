package dev.portfolio.employees.employee;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.Locale;

/**
 * What a client may send to create or replace an employee record. Text is cleaned before validation runs, so a
 * name made only of control characters is rejected as blank. Emails are stored in lower case. The owner and the
 * ids are never taken from the client.
 */
public record EmployeeRequest(
        @NotBlank @Size(max = 80) String firstName,
        @NotBlank @Size(max = 80) String lastName,
        @NotBlank @Email @Size(max = 160) String email,
        @NotBlank @Size(max = 100) String department,
        @NotBlank @Size(max = 100) String jobTitle,
        @DecimalMin("0.00") @Digits(integer = 12, fraction = 2) BigDecimal salary) {

    public EmployeeRequest {
        firstName = PlainText.clean(firstName);
        lastName = PlainText.clean(lastName);
        email = email == null ? null : PlainText.clean(email).toLowerCase(Locale.ROOT);
        department = PlainText.clean(department);
        jobTitle = PlainText.clean(jobTitle);
    }
}
