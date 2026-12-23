package dev.portfolio.employees.employee;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EmployeeRepository extends JpaRepository<Employee, Long> {

    long deleteByOwnerIdIn(Collection<UUID> ownerIds);

    Optional<Employee> findByPublicId(UUID publicId);

    Optional<Employee> findByEmail(String email);

    /**
     * Search by part of the name, email or job title, optionally within one department (both case-insensitive).
     * Parameters are always bound, never concatenated into the query. The casts tell PostgreSQL the parameter
     * type when a filter is not used (null).
     */
    String MATCHES = """
            where (cast(:pattern as string) is null
                   or lower(concat(e.firstName, ' ', e.lastName)) like cast(:pattern as string) escape '\\'
                   or lower(e.email) like cast(:pattern as string) escape '\\'
                   or lower(e.jobTitle) like cast(:pattern as string) escape '\\')
              and (cast(:department as string) is null or lower(e.department) = cast(:department as string))
            """;

    @Query("select e from Employee e " + MATCHES
            + " order by lower(e.lastName), lower(e.firstName), e.databaseId")
    List<Employee> search(@Param("pattern") String pattern, @Param("department") String department);

    /** The same search, one page at a time, in the order the pageable asks for (see EmployeeSort). */
    @Query(value = "select e from Employee e " + MATCHES, countQuery = "select count(e) from Employee e " + MATCHES)
    Page<Employee> searchPage(@Param("pattern") String pattern, @Param("department") String department, Pageable pageable);

    @Query("select new dev.portfolio.employees.employee.DepartmentCount(e.department, count(e)) "
            + "from Employee e group by e.department")
    List<DepartmentCount> countByDepartment();

    /** Average of the salaries one user may see: all of them for an admin, otherwise only their own records'. */
    @Query("select avg(e.salary) from Employee e where e.salary is not null and (:everyone = true or e.ownerId = :owner)")
    Double averageVisibleSalary(@Param("everyone") boolean everyone, @Param("owner") UUID owner);
}
