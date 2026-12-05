package dev.portfolio.employees;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

/**
 * PeopleDesk API. Packages by feature: {@code employee} (the directory), {@code account} (sign-up, sign-in,
 * tokens, admin), {@code security} (HTTP security, JWT, rate limits) and {@code web} (errors, logging, app shell).
 */
@SpringBootApplication
@EnableScheduling
public class EmployeeApiApplication {

    public static void main(String[] args) {
        SpringApplication.run(EmployeeApiApplication.class, args);
    }
}
