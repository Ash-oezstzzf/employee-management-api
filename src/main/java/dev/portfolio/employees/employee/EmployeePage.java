package dev.portfolio.employees.employee;

import java.util.List;

/** One page of the directory, plus what a pager needs: the page number (from 0), its size and the totals. */
public record EmployeePage(List<EmployeeResponse> items, int page, int size, long totalItems, int totalPages) {
}
