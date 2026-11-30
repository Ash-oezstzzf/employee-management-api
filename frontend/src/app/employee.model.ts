export interface Employee {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  department: string;
  jobTitle: string;
  salary: number | null;
}

export type EmployeeInput = Omit<Employee, 'id'>;
