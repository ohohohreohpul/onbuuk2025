import { describe, expect, it } from 'vitest';
import { documentsOfYear, folderYears, pickableYears } from './documentYears';
import type { PersonnelDocument } from './personnelTypes';

const doc = (id: string, year: number) => ({ id, doc_year: year }) as PersonnelDocument;

describe('documentYears', () => {
  it('shows the current year plus every year with documents, newest first', () => {
    expect(folderYears([doc('a', 2024), doc('b', 2026), doc('c', 2024)], 2026)).toEqual([2026, 2024]);
  });

  it('always offers the current year even without documents', () => {
    expect(folderYears([], 2026)).toEqual([2026]);
  });

  it('offers this year and ten years back when filing', () => {
    const years = pickableYears(2026);
    expect(years[0]).toBe(2026);
    expect(years.at(-1)).toBe(2016);
  });

  it('picks only the documents of one year', () => {
    expect(documentsOfYear([doc('a', 2025), doc('b', 2026)], 2025).map((d) => d.id)).toEqual(['a']);
  });
});
