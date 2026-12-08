import type { AppLanguage } from './i18n';

export type SchoolType = 'Gymnasium' | 'Realschule' | 'FOS/BOS' | 'Mittelschule';

export interface SchoolBranchOption {
  id: string;
  label: string;
  shortLabel: string;
}

export interface SchoolTypeConfig {
  id: SchoolType;
  label: string;
  branches: SchoolBranchOption[];
  grades: string[];
  defaultGrade: string;
}

export const SCHOOL_CONFIGS: SchoolTypeConfig[] = [
  {
    id: 'Gymnasium',
    label: 'Gymnasium',
    branches: [
      { id: 'NTG', label: 'Naturwissenschaftlich-technologisch (NTG)', shortLabel: 'NTG' },
      { id: 'SG/WSG', label: 'Sprachlich / Wirtschaftlich (SG / WSG)', shortLabel: 'SG / WSG' },
    ],
    grades: [
      '5. Klasse',
      '6. Klasse',
      '7. Klasse',
      '8. Klasse',
      '9. Klasse',
      '10. Klasse',
      '11. Klasse (Q11)',
      '12. Klasse (Q12)',
    ],
    defaultGrade: '10. Klasse',
  },
  {
    id: 'Realschule',
    label: 'Realschule',
    branches: [
      { id: 'Zweig I', label: 'Zweig I (Mathe-Naturwissenschaftlich)', shortLabel: 'Zweig I' },
      { id: 'Zweig II/III', label: 'Zweig II / III (Wirtschaft / Sprachen)', shortLabel: 'Zweig II/III' },
    ],
    grades: ['5. Klasse', '6. Klasse', '7. Klasse', '8. Klasse', '9. Klasse', '10. Klasse'],
    defaultGrade: '9. Klasse',
  },
  {
    id: 'FOS/BOS',
    label: 'FOS / BOS',
    branches: [
      { id: 'Technik', label: 'Technik (Mathe T)', shortLabel: 'Technik' },
      { id: 'Nicht-Technik', label: 'Wirtschaft / Sozial / Gestaltung', shortLabel: 'Nicht-Technik' },
    ],
    grades: ['11. Klasse (FOS/BOS)', '12. Klasse (Fachabi)', '13. Klasse (Abitur)'],
    defaultGrade: '12. Klasse (Fachabi)',
  },
  {
    id: 'Mittelschule',
    label: 'Hauptschule / Mittelschule',
    branches: [
      { id: 'M-Zug', label: 'M-Zug (Mittlerer Schulabschluss)', shortLabel: 'M-Zug' },
      { id: 'Regelklasse', label: 'Regelklasse (Quali)', shortLabel: 'Regelklasse' },
    ],
    grades: ['5. Klasse', '6. Klasse', '7. Klasse', '8. Klasse', '9. Klasse', '10. Klasse'],
    defaultGrade: '9. Klasse',
  },
];

export function getSchoolConfig(schoolType: string): SchoolTypeConfig {
  return SCHOOL_CONFIGS.find((s) => s.id === schoolType) || SCHOOL_CONFIGS[0];
}

const SCHOOL_LABELS: Record<AppLanguage, Record<string, string>> = {
  de: {
    Gymnasium: 'Gymnasium',
    Realschule: 'Realschule',
    'FOS/BOS': 'FOS / BOS',
    Mittelschule: 'Hauptschule / Mittelschule',
  },
  en: {
    Gymnasium: 'Grammar School (Gymnasium)',
    Realschule: 'Intermediate (Realschule)',
    'FOS/BOS': 'Vocational High (FOS / BOS)',
    Mittelschule: 'Secondary (Haupt-/Mittelschule)',
  },
  ru: {
    Gymnasium: 'Гимназия (Gymnasium)',
    Realschule: 'Реальшуле (Realschule)',
    'FOS/BOS': 'Техникум / лицей (FOS / BOS)',
    Mittelschule: 'Основная школа (Haupt-/Mittelschule)',
  },
};

const BRANCH_LABELS: Record<AppLanguage, Record<string, { full: string; short: string }>> = {
  de: {
    NTG: { full: 'Naturwissenschaftlich-technologisch (NTG)', short: 'NTG' },
    'SG/WSG': { full: 'Sprachlich / Wirtschaftlich (SG / WSG)', short: 'SG / WSG' },
    'Zweig I': { full: 'Zweig I (Mathe-Naturwissenschaftlich)', short: 'Zweig I' },
    'Zweig II/III': { full: 'Zweig II / III (Wirtschaft / Sprachen)', short: 'Zweig II/III' },
    Technik: { full: 'Technik (Mathe T)', short: 'Technik' },
    'Nicht-Technik': { full: 'Wirtschaft / Sozial / Gestaltung', short: 'Nicht-Technik' },
    'M-Zug': { full: 'M-Zug (Mittlerer Schulabschluss)', short: 'M-Zug' },
    Regelklasse: { full: 'Regelklasse (Quali)', short: 'Regelklasse' },
  },
  en: {
    NTG: { full: 'Science & Tech Track (NTG)', short: 'STEM (NTG)' },
    'SG/WSG': { full: 'Languages & Economics (SG / WSG)', short: 'Lang / Econ' },
    'Zweig I': { full: 'Track I (Math & Science)', short: 'Track I' },
    'Zweig II/III': { full: 'Track II / III (Business / Languages)', short: 'Track II/III' },
    Technik: { full: 'Engineering / Tech (Math T)', short: 'Tech' },
    'Nicht-Technik': { full: 'Business / Social / Design', short: 'Non-Tech' },
    'M-Zug': { full: 'M-Track (Intermediate Diploma)', short: 'M-Track' },
    Regelklasse: { full: 'Standard Track (Quali)', short: 'Standard' },
  },
  ru: {
    NTG: { full: 'Естественно-технический профиль (NTG)', short: 'Ест.-техн.' },
    'SG/WSG': { full: 'Языковой / экономический профиль (SG / WSG)', short: 'Гум. / экон.' },
    'Zweig I': { full: 'Профиль I (мат.-естественный)', short: 'Профиль I' },
    'Zweig II/III': { full: 'Профиль II / III (экономика / языки)', short: 'Профиль II/III' },
    Technik: { full: 'Технический профиль (Мат. T)', short: 'Техн.' },
    'Nicht-Technik': { full: 'Экономика / социология / дизайн', short: 'Нетехн.' },
    'M-Zug': { full: 'M-поток (средний аттестат)', short: 'M-поток' },
    Regelklasse: { full: 'Базовый поток (Quali)', short: 'Базовый' },
  },
};

export function getLocalizedSchoolLabel(schoolId: string, lang: AppLanguage): string {
  return SCHOOL_LABELS[lang][schoolId] || getSchoolConfig(schoolId).label;
}

export function getLocalizedBranchLabel(branchId: string, lang: AppLanguage): string {
  return BRANCH_LABELS[lang][branchId]?.full || branchId;
}

export function getLocalizedBranchShortLabel(branchId: string, lang: AppLanguage): string {
  return BRANCH_LABELS[lang][branchId]?.short || branchId;
}

export function getLocalizedGradeLabel(grade: string, lang: AppLanguage): string {
  if (lang === 'de') return grade;
  const numMatch = /^(\d+)\.\s*Klasse(?:\s*\(([^)]+)\))?$/.exec(grade.trim());
  if (!numMatch) return grade;
  const num = numMatch[1];
  const suffix = numMatch[2];
  if (lang === 'en') {
    const sufMap: Record<string, string> = {
      Q11: 'Q11',
      Q12: 'Q12',
      'FOS/BOS': 'FOS/BOS',
      Fachabi: 'Voc. Diploma',
      Abitur: 'Abitur',
    };
    const translatedSuf = suffix ? ` (${sufMap[suffix] || suffix})` : '';
    return `Grade ${num}${translatedSuf}`;
  }
  const ruSufMap: Record<string, string> = {
    Q11: 'Q11',
    Q12: 'Q12',
    'FOS/BOS': 'FOS/BOS',
    Fachabi: 'Диплом спец.',
    Abitur: 'Abitur',
  };
  const translatedSuf = suffix ? ` (${ruSufMap[suffix] || suffix})` : '';
  return `${num} класс${translatedSuf}`;
}
