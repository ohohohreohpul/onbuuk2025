import type { LegalProfile } from '../legalProfile';
import { document, fullCompanyName, heading, paragraph, serviceList, when } from './parts';

/** "24 Stunden" / "1 Stunde" */
const hoursText = (hours: number): string => (hours === 1 ? '1 Stunde' : `${hours} Stunden`);

/** Allgemeine Geschäftsbedingungen for appointments (and vouchers, if sold). */
export function agbTemplate(profile: LegalProfile): string {
  const company = fullCompanyName(profile);
  const hasLateFee = profile.lateCancellationFeePercent > 0 && profile.freeCancellationHours > 0;
  return document(
    heading('Allgemeine Geschäftsbedingungen'),
    heading('§ 1 Geltungsbereich'),
    paragraph(`Diese Allgemeinen Geschäftsbedingungen gelten für alle Verträge über ${serviceList(profile.services)}${profile.sellsVouchers ? ' sowie über Gutscheine' : ''} zwischen ${company}, ${profile.street}, ${profile.postalCode} ${profile.city} (im Folgenden „wir“) und unseren Kundinnen und Kunden (im Folgenden „Sie“), insbesondere wenn diese über unsere Online-Terminbuchung geschlossen werden. Abweichende Bedingungen gelten nur, wenn wir ihnen ausdrücklich zustimmen.`),
    heading('§ 2 Vertragsschluss'),
    paragraph('Die Darstellung unserer Leistungen in der Online-Terminbuchung ist kein bindendes Angebot. Mit dem Absenden der Buchung geben Sie ein verbindliches Angebot ab. Der Vertrag kommt zustande, wenn wir die Buchung per E-Mail bestätigen. Vor dem Absenden können Sie Ihre Angaben jederzeit prüfen und korrigieren. Die Vertragssprache ist Deutsch.'),
    heading('§ 3 Preise und Zahlung'),
    paragraph(`Es gelten die zum Zeitpunkt der Buchung angegebenen Preise. ${profile.hasOnlinePayment ? 'Sie können vor Ort oder, soweit angeboten, online über die in der Buchung angezeigten Zahlungsarten bezahlen. Bei Online-Zahlung ist der Betrag mit Vertragsschluss fällig.' : 'Die Bezahlung erfolgt vor Ort nach der Behandlung.'}`),
    heading('§ 4 Terminabsage durch Sie'),
    cancellationParagraph(profile, hasLateFee),
    heading('§ 5 Verspätung und Terminänderung durch uns'),
    paragraph('Bei Verspätung behalten wir uns vor, die Behandlungszeit entsprechend zu verkürzen, damit nachfolgende Termine eingehalten werden können. Müssen wir einen Termin aus wichtigem Grund (z. B. Krankheit) absagen, informieren wir Sie so früh wie möglich und bieten einen Ersatztermin an; bereits geleistete Zahlungen für den abgesagten Termin erstatten wir, wenn Sie keinen Ersatztermin wünschen.'),
    heading('§ 6 Gesundheitliche Hinweise'),
    paragraph('Bitte informieren Sie uns vor der Behandlung über gesundheitliche Einschränkungen, Allergien, Schwangerschaft oder Medikamente, die für die Behandlung von Bedeutung sein können. Unsere Leistungen ersetzen keine ärztliche Diagnose oder Behandlung. Wir können eine Behandlung ablehnen, wenn gesundheitliche Gründe dagegen sprechen.'),
    when(profile.sellsVouchers, vouchersSection()),
    heading(profile.sellsVouchers ? '§ 8 Haftung' : '§ 7 Haftung'),
    paragraph('Wir haften unbeschränkt für Schäden aus der Verletzung des Lebens, des Körpers oder der Gesundheit sowie für Schäden, die auf Vorsatz oder grober Fahrlässigkeit beruhen. Bei leicht fahrlässiger Verletzung wesentlicher Vertragspflichten ist die Haftung auf den vertragstypischen, vorhersehbaren Schaden begrenzt. Im Übrigen ist die Haftung für leichte Fahrlässigkeit ausgeschlossen. Für mitgebrachte Wertgegenstände haften wir nur bei Vorsatz oder grober Fahrlässigkeit.'),
    heading(profile.sellsVouchers ? '§ 9 Schlussbestimmungen' : '§ 8 Schlussbestimmungen'),
    paragraph(
      'Es gilt das Recht der Bundesrepublik Deutschland. Gegenüber Verbraucherinnen und Verbrauchern gilt diese Rechtswahl nur, soweit dadurch nicht der Schutz durch zwingende Bestimmungen des Staates ihres gewöhnlichen Aufenthalts entzogen wird.',
      (profile.hasOnlinePayment || profile.sellsVouchers) && 'Verbraucherinnen und Verbrauchern steht ein gesetzliches Widerrufsrecht zu; Einzelheiten finden Sie in unserer Widerrufsbelehrung.',
      'Sollte eine Bestimmung dieser Bedingungen unwirksam sein, bleibt die Wirksamkeit der übrigen Bestimmungen unberührt.',
    ),
  );
}

function cancellationParagraph(profile: LegalProfile, hasLateFee: boolean): string {
  if (profile.freeCancellationHours === 0) {
    return paragraph('Sie können gebuchte Termine jederzeit kostenfrei absagen oder verschieben. Bitte sagen Sie so früh wie möglich ab, damit wir den Termin anderweitig vergeben können.');
  }
  const deadline = `bis ${hoursText(profile.freeCancellationHours)} vor Terminbeginn`;
  if (!hasLateFee) {
    return paragraph(`Bitte sagen Sie Termine ${deadline} ab oder verschieben Sie sie. Eine Absage ist kostenfrei.`);
  }
  return document(
    paragraph(`Sie können Termine ${deadline} kostenfrei absagen oder verschieben (per E-Mail, telefonisch oder über den Link in Ihrer Buchungsbestätigung).`),
    paragraph(`Bei einer späteren Absage oder wenn Sie den Termin nicht wahrnehmen, berechnen wir eine pauschale Ausfallgebühr von ${profile.lateCancellationFeePercent} % des Preises der gebuchten Leistung, sofern wir den Termin nicht anderweitig vergeben können. Ihnen bleibt ausdrücklich der Nachweis gestattet, dass uns kein oder ein wesentlich geringerer Schaden entstanden ist. Ersparte Aufwendungen rechnen wir an. Ihr gesetzliches Widerrufsrecht bleibt unberührt.`),
  );
}

function vouchersSection(): string {
  return document(
    heading('§ 7 Gutscheine'),
    paragraph('Gutscheine können für alle Leistungen eingelöst werden, soweit auf dem Gutschein nichts anderes angegeben ist. Ein Wertgutschein ist drei Jahre gültig, gerechnet ab dem Ende des Jahres, in dem er gekauft wurde (§§ 195, 199 BGB). Ist auf einem Leistungsgutschein eine bestimmte Behandlung angegeben, bleibt er für diese Behandlung gültig; bei Preisänderungen gilt der beim Kauf gezahlte Betrag als Wert.'),
    paragraph('Ein verbleibendes Guthaben bleibt bis zum Ablauf der Gültigkeit erhalten. Bei Verlust ersetzen wir einen Gutschein, soweit er anhand des Gutscheincodes eindeutig zugeordnet werden kann und noch nicht eingelöst wurde.'),
  );
}
