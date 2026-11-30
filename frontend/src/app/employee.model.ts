export interface Employee {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  jobTitle: string;
  salary: number | null;
}

export type EmployeeInput = Omit<Employee, 'id'>;
