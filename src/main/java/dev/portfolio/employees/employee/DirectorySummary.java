package dev.portfolio.employees.employee;

import java.math.BigDecimal;
import java.util.List;

/**
 * Totals for the whole directory, so the browser never has to load every record to show them. The average covers
 * only the salaries this user may see (their own records, or all for an admin), as the records themselves do.
 */
public record DirectorySummary(long totalEmployees, List<DepartmentCount> departments, BigDecimal averageSalary) {
}
