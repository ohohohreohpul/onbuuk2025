import { formatMinutes, groupByDay } from './personnelRules';
import { fill, pdfTextFor } from './personnelText';
import type { Employee, MonthData } from './personnelTypes';

interface TimesheetInput {
  employee: Employee;
  month: MonthData;
  shopName: string;
  language: string;
}

const MARGIN = 18;
const ROW_HEIGHT = 7;
const PAGE_BOTTOM = 270;
const COLUMNS = [MARGIN, 62, 92, 122, 152] as const;

/** Monthly record of working hours (start, end, break, hours per day) to print and sign. */
export async function timesheetPdf({ employee, month, shopName, language }: TimesheetInput): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const t = pdfTextFor(language);
  const locale = language === 'de' ? 'de-DE' : 'en-GB';
  const time = (iso: string) => new Date(iso).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
  const monthLabel = new Date(`${month.month}T12:00:00`).toLocaleDateString(locale, { month: 'long', year: 'numeric' });

  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(t.pdfTitle, MARGIN, 22);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(shopName, MARGIN, 29);
  doc.text(`${t.pdfEmployee}: ${employee.full_name}`, MARGIN, 36);
  doc.text(`${t.pdfMonth}: ${monthLabel}`, MARGIN, 42);

  let y = 54;
  const header = () => {
    doc.setFont('helvetica', 'bold');
    [t.pdfDate, t.pdfStart, t.pdfEnd, t.pdfBreak, t.pdfHours].forEach((label, index) => doc.text(label, COLUMNS[index], y));
    doc.setFont('helvetica', 'normal');
    doc.line(MARGIN, y + 2, 192, y + 2);
    y += ROW_HEIGHT + 1;
  };
  header();

  const counted = month.entries.filter((entry) => !entry.voided_at && entry.ended_at);
  for (const { day: workDay, entries } of groupByDay(counted)) {
    for (const entry of entries) {
      if (y > PAGE_BOTTOM) {
        doc.addPage();
        y = 22;
        header();
      }
      doc.text(day(workDay), COLUMNS[0], y);
      doc.text(time(entry.started_at), COLUMNS[1], y);
      doc.text(entry.ended_at ? time(entry.ended_at) : '', COLUMNS[2], y);
      doc.text(String(entry.break_minutes), COLUMNS[3], y);
      doc.text(formatMinutes(entry.minutes), COLUMNS[4], y);
      y += ROW_HEIGHT;
    }
  }

  const total = counted.reduce((sum, entry) => sum + entry.minutes, 0);
  doc.line(MARGIN, y - 4, 192, y - 4);
  doc.setFont('helvetica', 'bold');
  doc.text(t.pdfTotal, COLUMNS[0], y + 1);
  doc.text(formatMinutes(total), COLUMNS[4], y + 1);
  doc.setFont('helvetica', 'normal');

  y = Math.min(y + 14, PAGE_BOTTOM);
  const signoff = month.signoff
    ? fill(t.pdfSigned, { date: new Date(month.signoff.signed_at).toLocaleDateString(locale), by: month.signoff.signed_by ?? '' })
    : t.pdfOpen;
  doc.text(signoff, MARGIN, y);

  y += 20;
  doc.line(MARGIN, y, 90, y);
  doc.line(110, y, 182, y);
  doc.setFontSize(9);
  doc.text(t.pdfSignEmployer, MARGIN, y + 5);
  doc.text(t.pdfSignEmployee, 110, y + 5);

  return doc.output('blob');
}
