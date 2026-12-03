package dev.portfolio.employees.employee;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.Table;
import java.math.BigDecimal;
import java.util.UUID;

/**
 * An employee record. The database key stays internal; clients only ever see the random public id, so ids
 * cannot be guessed or counted. Validation happens on {@link EmployeeRequest} before anything reaches here.
 */
@Entity
@Table(name = "employees", indexes = {
        @Index(name = "idx_employees_department", columnList = "department"),
        @Index(name = "idx_employees_owner", columnList = "owner_id")
})
public class Employee {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    @Column(name = "id")
    private Long databaseId;

    @Column(name = "public_id", nullable = false, unique = true, updatable = false)
    private UUID publicId = UUID.randomUUID();

    @Column(nullable = false, length = 80)
    private String firstName;

    @Column(nullable = false, length = 80)
    private String lastName;

    @Column(nullable = false, unique = true, length = 160)
    private String email;

    @Column(nullable = false, length = 100)
    private String department;

    @Column(nullable = false, length = 100)
    private String jobTitle;

    private BigDecimal salary;

    /** The account that added the record; null for sample records and records from before owners existed. */
    @Column(name = "owner_id", updatable = false)
    private UUID ownerId;

    protected Employee() {
        // for JPA
    }

    public Employee(String firstName, String lastName, String email, String department, String jobTitle,
                    BigDecimal salary, UUID ownerId) {
        update(firstName, lastName, email, department, jobTitle, salary);
        this.ownerId = ownerId;
    }

    public void update(String firstName, String lastName, String email, String department, String jobTitle,
                       BigDecimal salary) {
        this.firstName = firstName;
        this.lastName = lastName;
        this.email = email;
        this.department = department;
        this.jobTitle = jobTitle;
        this.salary = salary;
    }

    public UUID getPublicId() { return publicId; }
    public String getFirstName() { return firstName; }
    public String getLastName() { return lastName; }
    public String getEmail() { return email; }
    public String getDepartment() { return department; }
    public String getJobTitle() { return jobTitle; }
    public BigDecimal getSalary() { return salary; }
    public UUID getOwnerId() { return ownerId; }
}
