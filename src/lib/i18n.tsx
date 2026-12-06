import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type AppLanguage = 'de' | 'en' | 'ru';

const LANG_STORAGE_KEY = 'graphrs_language';

export const LANGUAGE_OPTIONS: Array<{ id: AppLanguage; short: string; label: string }> = [
  { id: 'de', short: 'DE', label: 'Deutsch' },
  { id: 'en', short: 'EN', label: 'English' },
  { id: 'ru', short: 'RU', label: 'Русский' },
];

const TRANSLATIONS = {
  de: {
    // BottomNav
    navLearn: 'Lernen',
    navTutorials: 'Tutorials',
    navLiga: 'Liga',
    navProfil: 'Profil',

    // HomeView
    homeReady: 'Bereit für eine Lektion?',
    homePath: 'Dein Lernpfad',
    homeSection: 'Abschnitt',
    homeDone: '✓ Fertig',
    homeStart: 'Starten',
    homeDailyGoal: 'Dein Tagesziel',

    // TutorialsView
    tutEyebrow: 'Schritt für Schritt verstehen',
    tutTitle: 'Video-Tutorials',
    tutSearch: 'Thema oder Video suchen...',
    tutContinue: 'Weiter ansehen',
    tutSuggestion: 'Vorschlag',
    tutCurrentSection: 'Dein aktueller Abschnitt',
    tutEmptyTitle: 'Keine Tutorials gefunden',
    tutEmptySub: 'Versuche einen anderen Suchbegriff oder Filter.',
    tutWatched: 'Gesehen',
    tutNew: 'Neu',
    tutPlaylistEyebrow: 'Prüfungsvorbereitung',
    tutPlaylistTitle: 'Kompakt-Playlist: Alle Themen',
    tutPlaylistStart: 'Starten',

    // LigaView
    ligaTitle: 'Graph-Liga',
    ligaPromotePrefix: 'Die Top 3 steigen am Freitag in Liga',
    ligaPromoteSuffix: 'auf',
    ligaMaxTier: 'Höchste Liga erreicht — verteidige deinen Platz bis Freitag',
    ligaLive: 'Live',
    ligaRankings: 'Rangliste',
    ligaMember: 'Mitglied',
    ligaMembers: 'Mitglieder',
    ligaXpWeek: 'XP diese Woche',
    ligaPromoZone: '↑ Aufstiegszone',
    ligaYou: 'Du',
    ligaOpenSpot: 'Freier Platz',
    ligaStillOpen: 'Noch offen',
    ligaDay: 'Tag',
    ligaDays: 'Tage',
    ligaHoursShort: 'Std.',
    ligaStreak: 'Serie',

    // SettingsView
    setBack: 'Zurück zum Profil',
    setTitle: 'Einstellungen',
    setCurriculumSection: 'Lehrplan & Schule',
    setSchoolType: 'Schulform',
    setBranch: 'Zweig',
    setGrade: 'Jahrgangsstufe',
    setGoalSection: 'Lernziel & Audio',
    setDailyGoal: 'Tagesziel',
    setSound: 'Soundeffekte',
    setHaptic: 'Haptisches Feedback',
    setAppearanceSection: 'Darstellung',
    setTheme: 'Theme',
    setThemeSub: 'Erscheinungsbild',
    setLight: 'Hell',
    setDark: 'Dunkel',
    setLanguage: 'Sprache',
    setLanguageSub: 'App-Sprache',
    setAccountSection: 'Konto',
    setName: 'Name',
    setAvatar: 'Profilbild',
    setExport: 'Lerndaten exportieren',
    setLogout: 'Abmelden',
    setCancel: 'Abbrechen',
    setSave: 'Speichern',
    setLanguageToast: 'Sprache: Deutsch',

    // VideoPlayerModal
    vidBack: 'Zurück',
    vidQuality: 'Qualität',
    vidChapters: 'Kapitel im Video',
    vidStartLesson: 'Passende Lektion starten',

    // LessonModal
    lesCancel: 'Abbrechen',
    lesReview: 'Wiederholung',
    lesFinished: 'Lektion abgeschlossen',
    lesGreatJob: 'Stark gemacht!',
    lesBackToPath: 'Weiter zum Lernpfad',
  },
  en: {
    navLearn: 'Learn',
    navTutorials: 'Tutorials',
    navLiga: 'League',
    navProfil: 'Profile',

    homeReady: 'Ready for a lesson?',
    homePath: 'Your learning path',
    homeSection: 'Section',
    homeDone: '✓ Done',
    homeStart: 'Start',
    homeDailyGoal: 'Your daily goal',

    tutEyebrow: 'Understand step by step',
    tutTitle: 'Video Tutorials',
    tutSearch: 'Search topic or video...',
    tutContinue: 'Continue watching',
    tutSuggestion: 'Suggested',
    tutCurrentSection: 'Your current section',
    tutEmptyTitle: 'No tutorials found',
    tutEmptySub: 'Try a different search term or filter.',
    tutWatched: 'Watched',
    tutNew: 'New',
    tutPlaylistEyebrow: 'Exam preparation',
    tutPlaylistTitle: 'Compact Playlist: All Topics',
    tutPlaylistStart: 'Start',

    ligaTitle: 'Graph League',
    ligaPromotePrefix: 'Top 3 advance on Friday to League',
    ligaPromoteSuffix: '',
    ligaMaxTier: 'Top league reached — defend your spot until Friday',
    ligaLive: 'Live',
    ligaRankings: 'Rankings',
    ligaMember: 'Member',
    ligaMembers: 'Members',
    ligaXpWeek: 'XP this week',
    ligaPromoZone: '↑ Promotion Zone',
    ligaYou: 'You',
    ligaOpenSpot: 'Open spot',
    ligaStillOpen: 'Still open',
    ligaDay: 'day',
    ligaDays: 'days',
    ligaHoursShort: 'hrs',
    ligaStreak: 'streak',

    setBack: 'Back to Profile',
    setTitle: 'Settings',
    setCurriculumSection: 'Curriculum & School',
    setSchoolType: 'School type',
    setBranch: 'Track',
    setGrade: 'Grade level',
    setGoalSection: 'Goal & Audio',
    setDailyGoal: 'Daily goal',
    setSound: 'Sound effects',
    setHaptic: 'Haptic feedback',
    setAppearanceSection: 'Appearance',
    setTheme: 'Theme',
    setThemeSub: 'Color scheme',
    setLight: 'Light',
    setDark: 'Dark',
    setLanguage: 'Language',
    setLanguageSub: 'App language',
    setAccountSection: 'Account',
    setName: 'Name',
    setAvatar: 'Profile picture',
    setExport: 'Export learning data',
    setLogout: 'Log out',
    setCancel: 'Cancel',
    setSave: 'Save',
    setLanguageToast: 'Language: English',

    vidBack: 'Back',
    vidQuality: 'Quality',
    vidChapters: 'Chapters in video',
    vidStartLesson: 'Start matching lesson',

    lesCancel: 'Cancel',
    lesReview: 'Review',
    lesFinished: 'Lesson completed',
    lesGreatJob: 'Well done!',
    lesBackToPath: 'Back to learning path',
  },
  ru: {
    navLearn: 'Учёба',
    navTutorials: 'Видео',
    navLiga: 'Лига',
    navProfil: 'Профиль',

    homeReady: 'Готов к уроку?',
    homePath: 'Твой план обучения',
    homeSection: 'Раздел',
    homeDone: '✓ Готово',
    homeStart: 'Начать',
    homeDailyGoal: 'Цель на день',

    tutEyebrow: 'Понимай шаг за шагом',
    tutTitle: 'Видеоуроки',
    tutSearch: 'Поиск темы или видео...',
    tutContinue: 'Продолжить просмотр',
    tutSuggestion: 'Рекомендация',
    tutCurrentSection: 'Твой текущий раздел',
    tutEmptyTitle: 'Видео не найдены',
    tutEmptySub: 'Попробуй другой запрос или фильтр.',
    tutWatched: 'Просмотрено',
    tutNew: 'Новое',
    tutPlaylistEyebrow: 'Подготовка к экзамену',
    tutPlaylistTitle: 'Плейлист: все темы',
    tutPlaylistStart: 'Начать',

    ligaTitle: 'Граф-Лига',
    ligaPromotePrefix: 'Топ-3 в пятницу переходят в Лигу',
    ligaPromoteSuffix: '',
    ligaMaxTier: 'Высшая лига достигнута — удержи место до пятницы',
    ligaLive: 'Live',
    ligaRankings: 'Рейтинг',
    ligaMember: 'Участник',
    ligaMembers: 'Участников',
    ligaXpWeek: 'XP за неделю',
    ligaPromoZone: '↑ Зона повышения',
    ligaYou: 'Ты',
    ligaOpenSpot: 'Свободно',
    ligaStillOpen: 'Пока свободно',
    ligaDay: 'дн.',
    ligaDays: 'дн.',
    ligaHoursShort: 'ч.',
    ligaStreak: 'серия',

    setBack: 'Назад в профиль',
    setTitle: 'Настройки',
    setCurriculumSection: 'Программа и школа',
    setSchoolType: 'Тип школы',
    setBranch: 'Профиль',
    setGrade: 'Класс',
    setGoalSection: 'Цель и звук',
    setDailyGoal: 'Цель на день',
    setSound: 'Звуковые эффекты',
    setHaptic: 'Тактильный отклик',
    setAppearanceSection: 'Оформление',
    setTheme: 'Тема',
    setThemeSub: 'Внешний вид',
    setLight: 'Светлая',
    setDark: 'Тёмная',
    setLanguage: 'Язык',
    setLanguageSub: 'Язык приложения',
    setAccountSection: 'Аккаунт',
    setName: 'Имя',
    setAvatar: 'Фото профиля',
    setExport: 'Экспорт данных',
    setLogout: 'Выйти',
    setCancel: 'Отмена',
    setSave: 'Сохранить',
    setLanguageToast: 'Язык: Русский',

    vidBack: 'Назад',
    vidQuality: 'Качество',
    vidChapters: 'Главы в видео',
    vidStartLesson: 'Перейти к уроку',

    lesCancel: 'Отмена',
    lesReview: 'Повторение',
    lesFinished: 'Урок завершён',
    lesGreatJob: 'Отличная работа!',
    lesBackToPath: 'К плану обучения',
  },
} as const;

export type TranslationStrings = { [K in keyof (typeof TRANSLATIONS)['de']]: string };

interface I18nContextValue {
  lang: AppLanguage;
  setLang: (next: AppLanguage) => void;
  t: TranslationStrings;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'de',
  setLang: () => {},
  t: TRANSLATIONS.de,
});

function getInitialLanguage(): AppLanguage {
  if (typeof window === 'undefined') return 'de';
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'de' || saved === 'en' || saved === 'ru') return saved;
  } catch {
    // ignore storage errors
  }
  return 'de';
}

export const I18nProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<AppLanguage>(getInitialLanguage);

  const setLang = (next: AppLanguage) => {
    setLangState(next);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      setLang,
      t: TRANSLATIONS[lang],
    }),
    [lang]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
};

export function useI18n(): I18nContextValue {
  return useContext(I18nContext);
}
