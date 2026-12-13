import type { LegalProfile } from '../legalProfile';
import { PAYMENT_PROVIDER_DETAILS, document, heading, paragraph, postalAddress, when } from './parts';

/** Datenschutzerklärung nach Art. 13 DSGVO for a studio that takes bookings online. */
export function datenschutzTemplate(profile: LegalProfile): string {
  return document(
    heading('Datenschutzerklärung'),
    paragraph('Mit dieser Datenschutzerklärung informieren wir Sie darüber, welche personenbezogenen Daten wir verarbeiten, wenn Sie unsere Website und unsere Online-Terminbuchung nutzen, zu welchen Zwecken dies geschieht und welche Rechte Sie haben.'),
    heading('Verantwortlicher'),
    paragraph(...postalAddress(profile), profile.ownerName, profile.phone && `Telefon: ${profile.phone}`, `E-Mail: ${profile.email}`),
    heading('Aufruf der Website'),
    paragraph('Beim Aufruf unserer Seiten werden technisch notwendige Daten verarbeitet (z. B. IP-Adresse, Datum und Uhrzeit des Abrufs, aufgerufene Seite, Browser und Betriebssystem). Dies ist erforderlich, um die Seiten sicher und stabil auszuliefern. Rechtsgrundlage ist Art. 6 Abs. 1 lit. f DSGVO; unser berechtigtes Interesse liegt im sicheren Betrieb der Website.'),
    paragraph('Wir setzen nur technisch notwendige Speichertechniken ein (z. B. um Ihre Buchung während des Buchungsvorgangs zu behalten), § 25 Abs. 2 TDDDG. Analyse- oder Werbe-Cookies setzen wir über die Terminbuchung nicht ein.'),
    heading('Online-Terminbuchung'),
    paragraph('Wenn Sie einen Termin buchen, verarbeiten wir Ihren Namen, Ihre Kontaktdaten (E-Mail-Adresse, Telefonnummer), den gewünschten Termin und die gewählte Leistung sowie freiwillige Angaben im Anmerkungsfeld. Wir nutzen diese Daten, um den Termin zu vereinbaren, durchzuführen und abzurechnen und um Ihnen Buchungsbestätigungen, Terminerinnerungen und Mitteilungen zu Änderungen zu senden. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO (Vertrag und vorvertragliche Maßnahmen).'),
    when(profile.asksHealthInfo,
      heading('Gesundheitsangaben'),
      paragraph('Damit wir Sie sicher behandeln können, fragen wir gegebenenfalls nach gesundheitlichen Einschränkungen (z. B. Verletzungen, Allergien, Schwangerschaft). Diese Angaben sind besondere Kategorien personenbezogener Daten. Wir verarbeiten sie nur mit Ihrer ausdrücklichen Einwilligung (Art. 9 Abs. 2 lit. a DSGVO) und nur für Ihre Behandlung. Sie können die Einwilligung jederzeit mit Wirkung für die Zukunft widerrufen.')),
    when(profile.hasOnlinePayment, paymentSection(profile)),
    when(profile.sellsVouchers,
      heading('Gutscheine'),
      paragraph('Wenn Sie einen Gutschein kaufen, verarbeiten wir Ihren Namen, Ihre E-Mail-Adresse, den Betrag und gegebenenfalls den Namen der beschenkten Person, um den Gutschein auszustellen, zuzusenden und einzulösen. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO.')),
    when(profile.sendsNewsletter,
      heading('Newsletter und Angebote per E-Mail'),
      paragraph('Angebote und Neuigkeiten per E-Mail senden wir nur, wenn Sie eingewilligt haben (Art. 6 Abs. 1 lit. a DSGVO) oder soweit § 7 Abs. 3 UWG dies für eigene ähnliche Leistungen erlaubt. Sie können jederzeit widersprechen bzw. sich über den Abmeldelink in jeder E-Mail abmelden.')),
    heading('Buchungssystem und Auftragsverarbeitung'),
    paragraph(
      'Für die Online-Terminbuchung, den Versand von Buchungs-E-Mails und die Speicherung der Termindaten nutzen wir ein Buchungssystem eines externen Dienstleisters. Mit diesem besteht ein Vertrag zur Auftragsverarbeitung nach Art. 28 DSGVO; er verarbeitet die Daten nur nach unserer Weisung.',
      profile.bookingSystemProvider && `Anbieter: ${profile.bookingSystemProvider}`,
    ),
    heading('Speicherdauer'),
    paragraph('Wir löschen personenbezogene Daten, sobald sie für die genannten Zwecke nicht mehr erforderlich sind. Rechnungs- und Buchhaltungsunterlagen bewahren wir aufgrund gesetzlicher Pflichten (§ 147 AO, § 257 HGB) bis zu zehn Jahre auf. Gesundheitsangaben löschen wir, wenn Sie Ihre Einwilligung widerrufen oder sie für Ihre Behandlung nicht mehr benötigt werden.'),
    heading('Empfänger'),
    paragraph('Wir geben Ihre Daten nur weiter, wenn dies zur Durchführung des Vertrags erforderlich ist (z. B. an Zahlungsdienstleister), wir gesetzlich dazu verpflichtet sind oder Sie eingewilligt haben. Eine Übermittlung in Länder außerhalb der EU / des EWR findet nur statt, soweit die Voraussetzungen der Art. 44 ff. DSGVO erfüllt sind.'),
    heading('Ihre Rechte'),
    paragraph('Sie haben das Recht auf Auskunft (Art. 15 DSGVO), Berichtigung (Art. 16 DSGVO), Löschung (Art. 17 DSGVO), Einschränkung der Verarbeitung (Art. 18 DSGVO), Datenübertragbarkeit (Art. 20 DSGVO) sowie das Recht, erteilte Einwilligungen jederzeit mit Wirkung für die Zukunft zu widerrufen (Art. 7 Abs. 3 DSGVO).'),
    paragraph('Widerspruchsrecht: Soweit wir Daten auf Grundlage von Art. 6 Abs. 1 lit. f DSGVO verarbeiten, können Sie aus Gründen, die sich aus Ihrer besonderen Situation ergeben, jederzeit widersprechen (Art. 21 DSGVO). Der Verwendung Ihrer Daten für Direktwerbung können Sie jederzeit ohne Angabe von Gründen widersprechen.'),
    paragraph(`Wenden Sie sich dazu einfach an ${profile.email}. Sie haben außerdem das Recht, sich bei einer Datenschutz-Aufsichtsbehörde zu beschweren (Art. 77 DSGVO).`),
    heading('Pflicht zur Bereitstellung'),
    paragraph('Die Angabe von Name und Kontaktdaten ist für eine Buchung erforderlich; ohne diese Angaben können wir keinen Termin vereinbaren. Eine automatisierte Entscheidungsfindung einschließlich Profiling (Art. 22 DSGVO) findet nicht statt.'),
  );
}

function paymentSection(profile: LegalProfile): string {
  const providers = profile.paymentProviders.map((key) => PAYMENT_PROVIDER_DETAILS[key]);
  return document(
    heading('Online-Zahlung'),
    paragraph('Wenn Sie online bezahlen, werden die für die Zahlung erforderlichen Daten (z. B. Name, E-Mail-Adresse, Betrag, Zahlungsdaten) an den gewählten Zahlungsdienstleister übermittelt. Rechtsgrundlage ist Art. 6 Abs. 1 lit. b DSGVO. Die Zahlungsdienstleister verarbeiten die Daten auch in eigener Verantwortung, etwa zur Betrugsprävention und zur Erfüllung gesetzlicher Pflichten.'),
    ...providers.map((provider) => paragraph(`${provider.name}: ${provider.address}`, `Datenschutzhinweise: ${provider.privacyUrl}`)),
  );
}
