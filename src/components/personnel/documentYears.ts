import type { PersonnelDocument } from './personnelTypes';

/** How many past years the year picker offers (documents are kept for many years). */
const PAST_YEARS = 10;

/** Years to show as folders: every year that has documents plus the current one, newest first. */
export function folderYears(documents: PersonnelDocument[], currentYear: number): number[] {
  return [...new Set([currentYear, ...documents.map((document) => document.doc_year)])].sort((a, b) => b - a);
}

/** Years one can file a document under: this year and the ones before. */
export function pickableYears(currentYear: number): number[] {
  return Array.from({ length: PAST_YEARS + 1 }, (_, index) => currentYear - index);
}

export function documentsOfYear(documents: PersonnelDocument[], year: number): PersonnelDocument[] {
  return documents.filter((document) => document.doc_year === year);
}
