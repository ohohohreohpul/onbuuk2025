import type { LegalProfile } from '../legalProfile';
import { document, heading, paragraph, postalAddress } from './parts';

/**
 * Widerrufsbelehrung following the statutory model (Anlage 1 zu Art. 246a § 1 Abs. 2 EGBGB)
 * for services and vouchers, plus the model withdrawal form (Anlage 2).
 */
export function widerrufTemplate(profile: LegalProfile): string {
  const address = postalAddress(profile);
  return document(
    heading('Widerrufsbelehrung'),
    paragraph('Verbraucherinnen und Verbraucher haben ein Widerrufsrecht nach Maßgabe der folgenden Bestimmungen. Verbraucher ist jede natürliche Person, die ein Rechtsgeschäft zu Zwecken abschließt, die überwiegend weder ihrer gewerblichen noch ihrer selbständigen beruflichen Tätigkeit zugerechnet werden können.'),
    heading('Widerrufsrecht'),
    paragraph('Sie haben das Recht, binnen vierzehn Tagen ohne Angabe von Gründen diesen Vertrag zu widerrufen. Die Widerrufsfrist beträgt vierzehn Tage ab dem Tag des Vertragsabschlusses.'),
    paragraph(
      'Um Ihr Widerrufsrecht auszuüben, müssen Sie uns',
      ...address,
      profile.phone && `Telefon: ${profile.phone}`,
      `E-Mail: ${profile.email}`,
    ),
    paragraph('mittels einer eindeutigen Erklärung (z. B. ein mit der Post versandter Brief oder eine E-Mail) über Ihren Entschluss, diesen Vertrag zu widerrufen, informieren. Sie können dafür das beigefügte Muster-Widerrufsformular verwenden, das jedoch nicht vorgeschrieben ist.'),
    paragraph('Zur Wahrung der Widerrufsfrist reicht es aus, dass Sie die Mitteilung über die Ausübung des Widerrufsrechts vor Ablauf der Widerrufsfrist absenden.'),
    heading('Folgen des Widerrufs'),
    paragraph('Wenn Sie diesen Vertrag widerrufen, haben wir Ihnen alle Zahlungen, die wir von Ihnen erhalten haben, einschließlich der Lieferkosten (mit Ausnahme der zusätzlichen Kosten, die sich daraus ergeben, dass Sie eine andere Art der Lieferung als die von uns angebotene, günstigste Standardlieferung gewählt haben), unverzüglich und spätestens binnen vierzehn Tagen ab dem Tag zurückzuzahlen, an dem die Mitteilung über Ihren Widerruf dieses Vertrags bei uns eingegangen ist. Für diese Rückzahlung verwenden wir dasselbe Zahlungsmittel, das Sie bei der ursprünglichen Transaktion eingesetzt haben, es sei denn, mit Ihnen wurde ausdrücklich etwas anderes vereinbart; in keinem Fall werden Ihnen wegen dieser Rückzahlung Entgelte berechnet.'),
    paragraph('Haben Sie verlangt, dass die Dienstleistungen während der Widerrufsfrist beginnen sollen, so haben Sie uns einen angemessenen Betrag zu zahlen, der dem Anteil der bis zu dem Zeitpunkt, zu dem Sie uns von der Ausübung des Widerrufsrechts hinsichtlich dieses Vertrags unterrichten, bereits erbrachten Dienstleistungen im Vergleich zum Gesamtumfang der im Vertrag vorgesehenen Dienstleistungen entspricht.'),
    heading('Muster-Widerrufsformular'),
    paragraph('(Wenn Sie den Vertrag widerrufen wollen, dann füllen Sie bitte dieses Formular aus und senden Sie es zurück.)'),
    paragraph('An', ...address, `E-Mail: ${profile.email}`),
    paragraph(
      'Hiermit widerrufe(n) ich/wir (*) den von mir/uns (*) abgeschlossenen Vertrag über die Erbringung der folgenden Dienstleistung / den Kauf des folgenden Gutscheins (*)',
      '_______________________________________',
      'Bestellt am (*) / erhalten am (*): ______________',
      'Name des/der Verbraucher(s): ______________',
      'Anschrift des/der Verbraucher(s): ______________',
      'Unterschrift des/der Verbraucher(s) (nur bei Mitteilung auf Papier): ______________',
      'Datum: ______________',
    ),
    paragraph('(*) Unzutreffendes streichen.'),
  );
}
