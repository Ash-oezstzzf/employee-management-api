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

/** Columns the server can sort by. Salary is not one: its order would reveal hidden salaries. */
export type SortColumn = 'name' | 'department' | 'jobTitle' | 'email';
export type SortDirection = 'asc' | 'desc';

/** One page of the directory, as GET /api/employees/page returns it (page counts from 0). */
export interface EmployeePage {
  items: Employee[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface DepartmentSummary {
  name: string;
  count: number;
}

/** Totals for the whole directory; the average covers only salaries this user may see (null when none). */
export interface DirectorySummary {
  totalEmployees: number;
  departments: DepartmentSummary[];
  averageSalary: number | null;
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
