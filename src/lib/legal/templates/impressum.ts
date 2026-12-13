import { needsCommercialRegister, type LegalProfile } from '../legalProfile';
import { document, heading, paragraph, postalAddress, representativeLabel, when } from './parts';

/** Impressum nach § 5 DDG und § 18 Abs. 2 MStV. */
export function impressumTemplate(profile: LegalProfile): string {
  const hasRegister = needsCommercialRegister(profile.legalForm) || profile.registerNumber !== '';
  return document(
    heading('Impressum'),
    paragraph('Angaben gemäß § 5 DDG'),
    paragraph(...postalAddress(profile)),
    paragraph(`${representativeLabel(profile)}:`, profile.ownerName),
    heading('Kontakt'),
    paragraph(profile.phone && `Telefon: ${profile.phone}`, `E-Mail: ${profile.email}`),
    when(hasRegister,
      heading('Registereintrag'),
      paragraph('Eintragung im Handelsregister.', `Registergericht: ${profile.registerCourt}`, `Registernummer: ${profile.registerNumber}`)),
    when(profile.vatId !== '',
      heading('Umsatzsteuer-ID'),
      paragraph('Umsatzsteuer-Identifikationsnummer gemäß § 27 a Umsatzsteuergesetz:', profile.vatId)),
    when(profile.supervisoryAuthority !== '',
      heading('Zuständige Aufsichtsbehörde'),
      paragraph(profile.supervisoryAuthority)),
    when(profile.professionalInfo !== '',
      heading('Berufsrechtliche Angaben'),
      paragraph(profile.professionalInfo)),
    heading('Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV'),
    paragraph(profile.ownerName, profile.street, `${profile.postalCode} ${profile.city}`),
    heading('Verbraucherstreitbeilegung'),
    paragraph('Wir sind nicht bereit oder verpflichtet, an Streitbeilegungsverfahren vor einer Verbraucherschlichtungsstelle teilzunehmen.'),
  );
}
