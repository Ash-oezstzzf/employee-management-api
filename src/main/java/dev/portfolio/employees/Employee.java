package dev.portfolio.employees;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.UUID;
import com.fasterxml.jackson.annotation.JsonIgnore;

@Entity
@Table(name = "employees", indexes = {@jakarta.persistence.Index(name="idx_employees_department", columnList="department"), @jakarta.persistence.Index(name="idx_employees_last_first", columnList="last_name,first_name")})
public class Employee {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY) @Column(name="id") @JsonIgnore
    private Long databaseId;
    @Column(name="public_id", nullable=false, unique=true, updatable=false)
    private UUID publicId = UUID.randomUUID();
    @NotBlank @Size(max = 80)
    private String firstName;
    @NotBlank @Size(max = 80)
    private String lastName;
    @NotBlank @Email @Size(max = 160) @Column(unique = true, nullable = false)
    private String email;
    @NotBlank @Size(max = 100)
    private String department;
    @NotBlank @Size(max = 100)
    private String jobTitle;
    @DecimalMin(value = "0.00")
    private BigDecimal salary;

    protected Employee() { }

    public Employee(String firstName, String lastName, String email, String department, String jobTitle, BigDecimal salary) {
        this.firstName = firstName; this.lastName = lastName; this.email = email;
        this.department = department; this.jobTitle = jobTitle; this.salary = salary;
    }
    @jakarta.persistence.PrePersist @jakarta.persistence.PreUpdate
    private void sanitize() {
        firstName = clean(firstName); lastName = clean(lastName);
        email = clean(email).toLowerCase(java.util.Locale.ROOT);
        department = clean(department); jobTitle = clean(jobTitle);
    }
    private String clean(String value) { return value == null ? null : value.strip().replaceAll("[\\p{Cntrl}&&[^\\t]]", ""); }
    public UUID getId() { return publicId; }
    public String getFirstName() { return firstName; }
    public void setFirstName(String firstName) { this.firstName = firstName; }
    public String getLastName() { return lastName; }
    public void setLastName(String lastName) { this.lastName = lastName; }
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }
    public String getDepartment() { return department; }
    public void setDepartment(String department) { this.department = department; }
    public String getJobTitle() { return jobTitle; }
    public void setJobTitle(String jobTitle) { this.jobTitle = jobTitle; }
    public BigDecimal getSalary() { return salary; }
    public void setSalary(BigDecimal salary) { this.salary = salary; }
}
