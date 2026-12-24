import type { Translations } from '../../lib/bookingLanguage';

/**
 * What hair and beauty employers must do since 1 Jan 2026 (§ 2a Abs. 1 Nr. 11 SchwarzArbG).
 * Source: Handwerkskammer Konstanz and Koblenz information sheets (checked 2026-12-24).
 * Planned: electronic time recording (ArbZG draft of June 2026) is not law yet.
 */
export type DutyForm = 'paper' | 'electronic' | 'either';

export interface Duty {
  form: DutyForm;
  title: string;
  what: string;
  law: string;
}

interface DutiesText {
  title: string;
  intro: string;
  form_paper: string;
  form_electronic: string;
  form_either: string;
  planned: string;
  source: string;
  duties: Duty[];
}

export const PERSONNEL_DUTIES: Translations<DutiesText> = {
  de: {
    title: 'Was gilt für Ihr Personal?',
    intro: 'Seit 1. Januar 2026 zählen Friseur- und Kosmetikbetriebe zu den Branchen mit besonderen Pflichten gegen Schwarzarbeit. Der Zoll kann jederzeit prüfen.',
    form_paper: 'Papier + Unterschrift',
    form_electronic: 'Elektronisch',
    form_either: 'Papier oder digital',
    planned: 'Geplant, noch kein Gesetz: Die Bundesregierung will die Zeiterfassung elektronisch vorschreiben (Entwurf Juni 2026, Kleinbetriebe bis 10 Personen ausgenommen). Diese App erfasst schon heute elektronisch.',
    source: 'Quelle: Merkblätter der Handwerkskammern Konstanz und Koblenz. Keine Rechtsberatung.',
    duties: [
      { form: 'paper', title: 'Arbeitsvertrag', law: '§ 2 NachwG', what: 'Neue Verträge und wichtige Änderungen auf Papier, von beiden eigenhändig unterschrieben. E-Mail oder PDF reicht nicht mehr. Original aufbewahren, Scan zusätzlich hier hochladen.' },
      { form: 'electronic', title: 'Sofortmeldung', law: '§ 28a Abs. 4 SGB IV', what: 'Spätestens am ersten Arbeitstag elektronisch an die Rentenversicherung melden – auch für Minijob und Ausbildung. Zusätzlich zur normalen Anmeldung bei Krankenkasse oder Minijob-Zentrale.' },
      { form: 'paper', title: 'Hinweis zur Ausweispflicht', law: '§ 2a Abs. 2 SchwarzArbG', what: 'Jede Person schriftlich darauf hinweisen und mit Unterschrift bestätigen lassen. Aufbewahren, solange sie bei Ihnen arbeitet, und bei einer Prüfung vorlegen. Vorlage zum Drucken in jedem Profil.' },
      { form: 'either', title: 'Ausweis bei der Arbeit', law: '§ 2a Abs. 1 SchwarzArbG', what: 'Personalausweis oder Pass im Original griffbereit (Führerschein oder Kassenkarte zählen nicht). Bußgeld für die Person bis 5.000 €.' },
      { form: 'either', title: 'Arbeitszeit aufschreiben', law: '§ 17 MiLoG', what: 'Beginn, Ende und Dauer jedes Arbeitstags, spätestens 7 Tage danach. 2 Jahre aufbewahren, auf Deutsch, auf Verlangen im Salon vorzeigen. Das macht diese App.' },
      { form: 'either', title: 'Bei Prüfungen mitwirken', law: '§ 5 SchwarzArbG', what: 'Prüfung zulassen, Auskunft geben, Unterlagen vorlegen.' },
    ],
  },
  en: {
    title: 'What applies to your staff?',
    intro: 'Since 1 January 2026 hair and beauty businesses are on the list of sectors with special duties against undeclared work. Customs can check at any time.',
    form_paper: 'Paper + signature',
    form_electronic: 'Electronic',
    form_either: 'Paper or digital',
    planned: 'Planned, not law yet: the government wants electronic time recording (draft June 2026, businesses up to 10 people exempt). This app already records electronically.',
    source: 'Source: information sheets of the Handwerkskammer Konstanz and Koblenz. Not legal advice.',
    duties: [
      { form: 'paper', title: 'Employment contract', law: '§ 2 NachwG', what: 'New contracts and important changes on paper, signed by hand by both sides. Email or PDF is no longer enough. Keep the original and upload a scan here as well.' },
      { form: 'electronic', title: 'Sofortmeldung', law: '§ 28a (4) SGB IV', what: 'Report to the pension insurance electronically on the first working day at the latest – also for minijobs and trainees. In addition to the normal registration with the health insurer.' },
      { form: 'paper', title: 'ID notice', law: '§ 2a (2) SchwarzArbG', what: 'Tell every person in writing and have them confirm it with a signature. Keep it as long as they work for you and show it in a check. A print template is in every profile.' },
      { form: 'either', title: 'ID at work', law: '§ 2a (1) SchwarzArbG', what: 'Original ID card or passport at hand (driving licence or health card do not count). Fine for the person up to €5,000.' },
      { form: 'either', title: 'Record working time', law: '§ 17 MiLoG', what: 'Start, end and length of every working day, within 7 days. Keep 2 years, in German, show at the salon on request. This app does it.' },
      { form: 'either', title: 'Cooperate in checks', law: '§ 5 SchwarzArbG', what: 'Allow the check, give information, show documents.' },
    ],
  },
  th: {
    title: 'กฎสำหรับพนักงานของคุณ',
    intro: 'ตั้งแต่ 1 มกราคม 2026 ร้านทำผมและร้านเสริมสวยอยู่ในกลุ่มธุรกิจที่มีหน้าที่พิเศษเพื่อป้องกันการจ้างงานผิดกฎหมาย ศุลกากร (Zoll) ตรวจได้ทุกเมื่อ',
    form_paper: 'กระดาษ + ลายเซ็น',
    form_electronic: 'อิเล็กทรอนิกส์',
    form_either: 'กระดาษหรือดิจิทัล',
    planned: 'แผนในอนาคต ยังไม่เป็นกฎหมาย: รัฐบาลต้องการให้บันทึกเวลาทำงานแบบอิเล็กทรอนิกส์ (ร่างเดือนมิถุนายน 2026 ยกเว้นร้านที่มีไม่เกิน 10 คน) แอปนี้บันทึกแบบอิเล็กทรอนิกส์อยู่แล้ว',
    source: 'ที่มา: เอกสารของหอการช่าง (Handwerkskammer) Konstanz และ Koblenz ไม่ใช่คำปรึกษาทางกฎหมาย',
    duties: [
      { form: 'paper', title: 'สัญญาจ้าง', law: '§ 2 NachwG', what: 'สัญญาใหม่และการแก้ไขสำคัญต้องเป็นกระดาษ ลงลายมือชื่อด้วยมือทั้งสองฝ่าย อีเมลหรือ PDF ใช้ไม่ได้แล้ว เก็บต้นฉบับไว้ และอัปโหลดสำเนาสแกนไว้ที่นี่ด้วย' },
      { form: 'electronic', title: 'แจ้งเข้างานทันที (Sofortmeldung)', law: '§ 28a Abs. 4 SGB IV', what: 'แจ้งประกันบำนาญแบบอิเล็กทรอนิกส์อย่างช้าในวันแรกที่เริ่มงาน รวมถึงมินิจ็อบและนักเรียนฝึกงาน นอกเหนือจากการแจ้งประกันสุขภาพตามปกติ' },
      { form: 'paper', title: 'แจ้งเรื่องการพกบัตร', law: '§ 2a Abs. 2 SchwarzArbG', what: 'แจ้งพนักงานทุกคนเป็นลายลักษณ์อักษรและให้เซ็นรับทราบ เก็บไว้ตลอดที่เขาทำงานกับคุณ และแสดงเมื่อถูกตรวจ มีแบบฟอร์มให้พิมพ์ในโปรไฟล์ของแต่ละคน' },
      { form: 'either', title: 'พกบัตรขณะทำงาน', law: '§ 2a Abs. 1 SchwarzArbG', what: 'บัตรประชาชนหรือพาสปอร์ตตัวจริงต้องอยู่ใกล้ตัว (ใบขับขี่หรือบัตรประกันสุขภาพใช้ไม่ได้) พนักงานอาจถูกปรับสูงสุด 5,000 ยูโร' },
      { form: 'either', title: 'บันทึกเวลาทำงาน', law: '§ 17 MiLoG', what: 'เวลาเริ่ม เวลาเลิก และจำนวนชั่วโมงของทุกวัน ภายใน 7 วัน เก็บไว้ 2 ปี เป็นภาษาเยอรมัน และแสดงที่ร้านเมื่อถูกขอ แอปนี้ทำให้' },
      { form: 'either', title: 'ให้ความร่วมมือเมื่อถูกตรวจ', law: '§ 5 SchwarzArbG', what: 'ให้ตรวจ ให้ข้อมูล และแสดงเอกสาร' },
    ],
  },
};
