/**
 * Written notice on carrying ID (§ 2a Abs. 2 SchwarzArbG), German, to print and sign.
 * The employer keeps the signed original while the person works there and shows it in a
 * customs check; a scan can go under "Unterlagen" (kind id_notice).
 */
const MARGIN = 20;
const WIDTH = 170;
const SIGN_LINE = 75;

export async function idNoticePdf(employeeName: string, shopName: string): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = 24;
  const para = (text: string, gap = 6) => {
    const lines = doc.splitTextToSize(text, WIDTH) as string[];
    doc.text(lines, MARGIN, y);
    y += lines.length * 5.2 + gap;
  };
  const signature = (label: string) => {
    y += 14;
    doc.line(MARGIN, y, MARGIN + SIGN_LINE, y);
    doc.line(MARGIN + 95, y, MARGIN + 95 + SIGN_LINE, y);
    doc.setFontSize(8.5);
    doc.text('Ort, Datum', MARGIN, y + 4.5);
    doc.text(label, MARGIN + 95, y + 4.5);
    doc.setFontSize(10.5);
    y += 14;
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  para('Hinweis zur Mitführungs- und Vorlagepflicht von Ausweispapieren', 2);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  para('nach § 2a Abs. 2 Schwarzarbeitsbekämpfungsgesetz (SchwarzArbG)', 8);

  doc.setFontSize(10.5);
  para(`Arbeitgeber: ${shopName || '______________________________'}`, 2);
  para(`Mitarbeiter/in: ${employeeName}`, 8);
  para('Sie sind verpflichtet, während Ihrer Arbeit einen gültigen Personalausweis, Reisepass, Pass- oder Ausweisersatz im Original mitzuführen und ihn den Behörden der Zollverwaltung auf Verlangen sofort vorzulegen.');
  para('Das gilt während der gesamten Arbeitszeit. Der Ausweis gilt als mitgeführt, wenn er griffbereit ist (z. B. in der Tasche im Salon). Führerschein oder Krankenkassenkarte reichen nicht.');
  para('Wer den Ausweis nicht mitführt oder nicht vorlegt, handelt ordnungswidrig. Es droht ein Bußgeld von bis zu 5.000 €.', 4);

  signature('Unterschrift Arbeitgeber');
  doc.setFont('helvetica', 'bold');
  para('Bestätigung der Mitarbeiterin / des Mitarbeiters', 2);
  doc.setFont('helvetica', 'normal');
  para('Ich wurde über die Mitführungs- und Vorlagepflicht von Ausweispapieren nach § 2a SchwarzArbG belehrt und habe den Inhalt verstanden.', 2);
  signature(`Unterschrift ${employeeName}`);

  doc.setFontSize(8.5);
  doc.setTextColor(120);
  para('Original aufbewahren, solange die Person bei Ihnen arbeitet, und bei einer Prüfung des Zolls vorlegen. Eine Kopie kann zusätzlich digital gespeichert werden.');
  return doc.output('blob');
}
