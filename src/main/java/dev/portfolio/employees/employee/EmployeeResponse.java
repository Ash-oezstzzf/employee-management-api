package dev.portfolio.employees.employee;

import com.fasterxml.jackson.annotation.JsonPropertyOrder;
import dev.portfolio.employees.security.CurrentUser;
import java.math.BigDecimal;
import java.util.UUID;

/**
 * An employee as clients see it: the public id (never the database key), whether the caller may change the
 * record, and the salary only for callers allowed to see it. Salary is personal data, so it is shared on a
 * need-to-know basis: with the person who added the record and with admins (data minimisation, GDPR Art. 5).
 */
@JsonPropertyOrder({"id", "firstName", "lastName", "email", "department", "jobTitle", "salary", "salaryHidden", "canEdit"})
public record EmployeeResponse(
        UUID id,
        String firstName,
        String lastName,
        String email,
        String department,
        String jobTitle,
        BigDecimal salary,
        boolean salaryHidden,
        boolean canEdit) {

    static EmployeeResponse from(Employee employee, CurrentUser user) {
        boolean mine = user.mayChange(employee.getOwnerId());
        return new EmployeeResponse(employee.getPublicId(), employee.getFirstName(), employee.getLastName(),
                employee.getEmail(), employee.getDepartment(), employee.getJobTitle(),
                mine ? employee.getSalary() : null, !mine, mine);
    }
}
