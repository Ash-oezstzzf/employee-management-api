/**
 * Builds a CSV file (RFC 4180 quoting). Cells that a spreadsheet would run as a formula (=, +, -, @, tab,
 * carriage return) get a leading apostrophe, so a name like "=HYPERLINK(...)" stays text (CSV injection, OWASP).
 */
export function toCsv(rows: readonly (readonly string[])[]): string {
  return rows.map(row => row.map(csvCell).join(',')).join('\r\n');
}

export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}
