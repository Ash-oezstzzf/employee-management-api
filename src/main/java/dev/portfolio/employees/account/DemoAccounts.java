package dev.portfolio.employees.account;

import dev.portfolio.employees.employee.EmployeeRepository;
import dev.portfolio.employees.web.AuditLog;
import io.micrometer.core.instrument.MeterRegistry;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * "Try the demo": every visitor gets a fresh throwaway account, so nobody can lock, change or take over a
 * shared demo login. The password is random and never shown, so the account is only reachable through the
 * session cookie it was created with. Demo accounts and the employee records they added are removed after a day.
 * Sign-ups and demo accounts share the hourly per-IP cap in RateLimitFilter.
 */
@Service
public class DemoAccounts {

    /** A reserved top-level domain (RFC 2606): these addresses can never receive email. */
    public static final String DOMAIN = "@demo.invalid";
    public static final Duration LIFETIME = Duration.ofHours(24);

    private static final SecureRandom RANDOM = new SecureRandom();

    private final AppUserRepository users;
    private final EmployeeRepository employees;
    private final PasswordEncoder passwords;
    private final TokenIssuer tokens;
    private final MeterRegistry metrics;
    private final AuditLog audit;
    private final Clock clock = Clock.systemUTC();

    public DemoAccounts(AppUserRepository users, EmployeeRepository employees, PasswordEncoder passwords, TokenIssuer tokens,
                        MeterRegistry metrics, AuditLog audit) {
        this.users = users;
        this.employees = employees;
        this.passwords = passwords;
        this.tokens = tokens;
        this.metrics = metrics;
        this.audit = audit;
    }

    @Transactional
    public SignedIn create() {
        AppUser demo = new AppUser("demo-" + random(6) + DOMAIN, passwords.encode(random(24)));
        // Demo addresses cannot receive mail, and nobody else can ever sign in to them, so there is nothing to confirm.
        demo.markEmailVerified();
        AppUser user = users.save(demo);
        metrics.counter("peopledesk.auth.demo_accounts").increment();
        audit.event("DEMO_SIGNUP", user.getId());
        return SignedIn.of(user, tokens.issue(user));
    }

    /** Removes demo accounts older than a day, together with the employee records they added. */
    @Scheduled(fixedDelayString = "PT1H", initialDelayString = "PT10M")
    @Transactional
    public int removeExpired() {
        List<AppUser> expired = users.findByEmailEndingWithAndCreatedAtBefore(DOMAIN, clock.instant().minus(LIFETIME));
        if (expired.isEmpty()) {
            return 0;
        }
        List<UUID> ids = expired.stream().map(AppUser::getId).toList();
        employees.deleteByOwnerIdIn(ids);
        users.deleteAll(expired);
        return expired.size();
    }

    private static String random(int bytes) {
        byte[] value = new byte[bytes];
        RANDOM.nextBytes(value);
        return HexFormat.of().formatHex(value);
    }
}
