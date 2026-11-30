package dev.portfolio.employees;

import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface EmployeeRepository extends JpaRepository<Employee, Long> {
    @Query("select e from Employee e where " +
           "(cast(:q as string) is null or lower(concat(e.firstName, ' ', e.lastName)) like lower(concat('%', cast(:q as string), '%'))) and " +
           "(cast(:department as string) is null or lower(e.department) = lower(cast(:department as string)))")
    List<Employee> search(@Param("q") String q, @Param("department") String department);
}
