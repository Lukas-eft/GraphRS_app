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
