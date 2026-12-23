package dev.portfolio.employees.employee;

import java.util.Locale;
import org.springframework.data.domain.Sort;
import org.springframework.data.domain.Sort.Direction;
import org.springframework.data.domain.Sort.Order;

/**
 * The columns the directory may be sorted by. Salary is left out on purpose: sorting by it would reveal the order of
 * salaries the user is not allowed to see.
 */
enum EmployeeSort {
    NAME("lastName", "firstName"),
    DEPARTMENT("department", "lastName", "firstName"),
    JOB_TITLE("jobTitle", "lastName", "firstName"),
    EMAIL("email");

    private final String[] properties;

    EmployeeSort(String... properties) {
        this.properties = properties;
    }

    /** Case-insensitive, with the database key last so pages never overlap or skip records. */
    Sort toSort(Direction direction) {
        Sort sort = Sort.unsorted();
        for (String property : properties) {
            sort = sort.and(Sort.by(new Order(direction, property).ignoreCase()));
        }
        return sort.and(Sort.by(Direction.ASC, "databaseId"));
    }

    static EmployeeSort parse(String value) {
        if (value == null || value.isBlank()) {
            return NAME;
        }
        return switch (value.trim().toLowerCase(Locale.ROOT)) {
            case "name" -> NAME;
            case "department" -> DEPARTMENT;
            case "jobtitle" -> JOB_TITLE;
            case "email" -> EMAIL;
            default -> throw new InvalidListRequestException();
        };
    }

    static Direction direction(String value) {
        if (value == null || value.isBlank()) {
            return Direction.ASC;
        }
        return switch (value.trim().toLowerCase(Locale.ROOT)) {
            case "asc" -> Direction.ASC;
            case "desc" -> Direction.DESC;
            default -> throw new InvalidListRequestException();
        };
    }
}
