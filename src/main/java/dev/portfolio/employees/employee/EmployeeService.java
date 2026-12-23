package dev.portfolio.employees.employee;

import dev.portfolio.employees.security.CurrentUser;
import dev.portfolio.employees.web.AuditLog;
import io.micrometer.core.instrument.MeterRegistry;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Use cases of the employee directory. Everyone signed in sees the directory; only the person who added a record
 * (or an admin) may change or delete it, or see its salary. Entities never leave this layer.
 */
@Service
@Transactional
public class EmployeeService {

    static final int MAX_SEARCH_LENGTH = 100;
    static final int DEFAULT_PAGE_SIZE = 25;
    /** Larger requests are cut to this, so one call can never ask the database for the whole directory. */
    static final int MAX_PAGE_SIZE = 100;
    /** Keeps page * size far from integer overflow; no real directory has this many pages. */
    static final int MAX_PAGE_NUMBER = 100_000;

    private final EmployeeRepository repository;
    private final MeterRegistry metrics;
    private final AuditLog audit;

    public EmployeeService(EmployeeRepository repository, MeterRegistry metrics, AuditLog audit) {
        this.repository = repository;
        this.metrics = metrics;
        this.audit = audit;
    }

    @Transactional(readOnly = true)
    public List<EmployeeResponse> find(String query, String department, CurrentUser user) {
        return repository.search(pattern(query), lowerOrNull(department)).stream()
                .map(employee -> EmployeeResponse.from(employee, user))
                .toList();
    }

    @Transactional(readOnly = true)
    public EmployeePage page(String query, String department, String sort, String direction,
                             Integer page, Integer size, CurrentUser user) {
        int pageSize = size == null ? DEFAULT_PAGE_SIZE : Math.min(Math.max(size, 1), MAX_PAGE_SIZE);
        int pageNumber = page == null ? 0 : Math.min(Math.max(page, 0), MAX_PAGE_NUMBER);
        Sort order = EmployeeSort.parse(sort).toSort(EmployeeSort.direction(direction));
        Page<Employee> result = repository.searchPage(pattern(query), lowerOrNull(department),
                PageRequest.of(pageNumber, pageSize, order));
        return new EmployeePage(result.getContent().stream().map(employee -> EmployeeResponse.from(employee, user)).toList(),
                pageNumber, pageSize, result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public DirectorySummary summary(CurrentUser user) {
        List<DepartmentCount> departments = repository.countByDepartment().stream()
                .sorted(Comparator.comparing(DepartmentCount::name, String.CASE_INSENSITIVE_ORDER))
                .toList();
        long total = departments.stream().mapToLong(DepartmentCount::count).sum();
        Double average = repository.averageVisibleSalary(user.admin(), user.id());
        return new DirectorySummary(total, departments,
                average == null ? null : BigDecimal.valueOf(average).setScale(2, RoundingMode.HALF_UP));
    }

    @Transactional(readOnly = true)
    public EmployeeResponse get(UUID id, CurrentUser user) {
        return EmployeeResponse.from(find(id), user);
    }

    public EmployeeResponse create(EmployeeRequest request, CurrentUser user) {
        if (repository.findByEmail(request.email()).isPresent()) {
            throw new EmployeeEmailInUseException();
        }
        Employee employee = save(new Employee(request.firstName(), request.lastName(), request.email(),
                request.department(), request.jobTitle(), request.salary(), user.id()));
        metrics.counter("peopledesk.employees.created").increment();
        audit.event("EMPLOYEE_CREATED", user.id(), "employee", employee.getPublicId());
        return EmployeeResponse.from(employee, user);
    }

    public EmployeeResponse replace(UUID id, EmployeeRequest request, CurrentUser user) {
        Employee employee = findChangeable(id, user);
        repository.findByEmail(request.email())
                .filter(other -> !other.getPublicId().equals(id))
                .ifPresent(other -> { throw new EmployeeEmailInUseException(); });
        employee.update(request.firstName(), request.lastName(), request.email(), request.department(),
                request.jobTitle(), request.salary());
        save(employee);
        audit.event("EMPLOYEE_UPDATED", user.id(), "employee", id);
        return EmployeeResponse.from(employee, user);
    }

    public void delete(UUID id, CurrentUser user) {
        repository.delete(findChangeable(id, user));
        metrics.counter("peopledesk.employees.deleted").increment();
        audit.event("EMPLOYEE_DELETED", user.id(), "employee", id);
    }

    private Employee find(UUID id) {
        return repository.findByPublicId(id).orElseThrow(EmployeeNotFoundException::new);
    }

    private Employee findChangeable(UUID id, CurrentUser user) {
        Employee employee = find(id);
        if (!user.mayChange(employee.getOwnerId())) {
            audit.event("ACCESS_DENIED", user.id(), "employee", id);
            throw new EmployeeNotYoursException();
        }
        return employee;
    }

    /** The unique email index is the final word when two requests race each other. */
    private Employee save(Employee employee) {
        try {
            return repository.saveAndFlush(employee);
        } catch (DataIntegrityViolationException e) {
            throw new EmployeeEmailInUseException();
        }
    }

    /** "%text%" for a LIKE search, with LIKE's own wildcards escaped so they match literally. */
    static String pattern(String query) {
        String text = lowerOrNull(query);
        if (text == null) {
            return null;
        }
        if (text.length() > MAX_SEARCH_LENGTH) {
            text = text.substring(0, MAX_SEARCH_LENGTH);
        }
        return "%" + text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
    }

    private static String lowerOrNull(String value) {
        String clean = PlainText.clean(value);
        return clean == null || clean.isEmpty() ? null : clean.toLowerCase(Locale.ROOT);
    }
}
