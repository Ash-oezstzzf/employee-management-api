import { describe, expect, it } from 'vitest';
import { csvCell, toCsv } from './csv';

describe('CSV export', () => {
  it('quotes every cell and doubles embedded quotes', () => {
    expect(toCsv([['Name', 'Note'], ['Ada "the first"', 'a,b']])).toBe('"Name","Note"\r\n"Ada ""the first""","a,b"');
  });

  it('neutralises cells a spreadsheet would run as formulas', () => {
    for (const formula of ['=1+1', '+1', '-1', '@SUM(A1)', '\tx', '\rx']) {
      expect(csvCell(formula).startsWith(`"'`)).toBe(true);
    }
    expect(csvCell('Ada')).toBe('"Ada"');
  });
});
