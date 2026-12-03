-- Who added each employee record (only they or an admin may change or delete it, or see its salary).
-- Existing records have no owner.
ALTER TABLE employees ADD COLUMN IF NOT EXISTS owner_id uuid REFERENCES app_users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_employees_owner ON employees(owner_id);

-- Temporary account lockout after repeated failed sign-ins.
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS failed_logins integer NOT NULL DEFAULT 0;
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS locked_until timestamptz;
