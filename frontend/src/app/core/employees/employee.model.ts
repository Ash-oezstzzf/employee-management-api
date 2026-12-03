/** An employee as the API returns it. */
export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  jobTitle: string;
  /** Null when not set, or when the salary is hidden from the current user. */
  salary: number | null;
  /** True when the server withheld the salary (only the record's creator and admins see it). */
  salaryHidden: boolean;
  /** Whether the current user may edit or delete this record. */
  canEdit: boolean;
}

/** What the app sends to create or replace a record. */
export type EmployeeInput = Pick<Employee, 'firstName' | 'lastName' | 'email' | 'department' | 'jobTitle' | 'salary'>;

export function fullName(employee: Pick<Employee, 'firstName' | 'lastName'>): string {
  return `${employee.firstName} ${employee.lastName}`;
}

export function initials(employee: Pick<Employee, 'firstName' | 'lastName'>): string {
  return `${employee.firstName[0] ?? ''}${employee.lastName[0] ?? ''}`.toUpperCase();
}

/** One of five avatar colours, stable for each record. */
export function avatarColor(employee: Pick<Employee, 'id'>): number {
  return employee.id.charCodeAt(0) % 5;
}

/** Directory order: last name, then first name, ignoring case and accents. */
export function byName(a: Employee, b: Employee): number {
  return a.lastName.localeCompare(b.lastName, undefined, { sensitivity: 'base' })
    || a.firstName.localeCompare(b.firstName, undefined, { sensitivity: 'base' });
}
