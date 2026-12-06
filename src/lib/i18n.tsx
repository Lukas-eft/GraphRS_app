import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';

export type AppLanguage = 'de' | 'en' | 'ru';

const LANG_STORAGE_KEY = 'graphrs_language';

export const LANGUAGE_OPTIONS: Array<{ id: AppLanguage; short: string; label: string }> = [
  { id: 'de', short: 'DE', label: 'Deutsch' },
  { id: 'en', short: 'EN', label: 'English' },
  { id: 'ru', short: 'RU', label: 'Русский' },
];

export const CATEGORY_LABELS: Record<AppLanguage, Record<string, string>> = {
  de: {
    Alle: 'Alle',
    Terme: 'Terme',
    Gleichungen: 'Gleichungen',
    Funktionen: 'Funktionen',
    Geometrie: 'Geometrie',
    Analysis: 'Analysis',
    Stochastik: 'Stochastik',
  },
  en: {
    Alle: 'All',
    Terme: 'Expressions',
    Gleichungen: 'Equations',
    Funktionen: 'Functions',
    Geometrie: 'Geometry',
    Analysis: 'Calculus',
    Stochastik: 'Probability',
  },
  ru: {
    Alle: 'Все',
    Terme: 'Выражения',
    Gleichungen: 'Уравнения',
    Funktionen: 'Функции',
    Geometrie: 'Геометрия',
    Analysis: 'Матанализ',
    Stochastik: 'Вероятность',
  },
};

export const DAY_NAMES_SHORT: Record<AppLanguage, string[]> = {
  de: ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  ru: ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'],
};

export const DAY_NAMES_FULL: Record<AppLanguage, string[]> = {
  de: ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  ru: ['Воскресенье', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'],
};

export const MONTH_NAMES_SHORT: Record<AppLanguage, string[]> = {
  de: ['Jan.', 'Feb.', 'Mär.', 'Apr.', 'Mai', 'Jun.', 'Jul.', 'Aug.', 'Sep.', 'Okt.', 'Nov.', 'Dez.'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ru: ['Янв.', 'Фев.', 'Мар.', 'Апр.', 'Май', 'Июн.', 'Июл.', 'Авг.', 'Сен.', 'Окт.', 'Ноя.', 'Дек.'],
};

const TRANSLATIONS = {
  de: {
    // Device Switcher & TopAppBar
    devicePhone: 'Handy',
    deviceRotate: 'Drehen',
    topAddCourse: 'Kurs hinzufügen',
    topStreakSuffix: 'Lernserie',

    // BottomNav
    navLearn: 'Lernen',
    navTutorials: 'Tutorials',
    navLiga: 'Liga',
    navProfil: 'Profil',

    // HomeView
    homeEyebrow: 'Jeden Tag ein bisschen weiter',
    homeReady: 'Bereit für eine Lektion?',
    homeCourseDone: 'Kurs abgeschlossen!',
    homePath: 'Dein Lernpfad',
    homeSection: 'Abschnitt',
    homeDone: '✓ Fertig',
    homeStart: 'Starten',
    homeWellDone: 'Gut gemacht!',
    homeSectionBonus: 'Abschnitts-Bonus',
    homeDailyGoal: 'Dein Tagesziel',
    homeGoalDoneTitle: 'Geschafft!',
    homeGoalDoneSub: 'Tagesziel erreicht.',
    homeGoalLeftPrefix: 'Noch',
    homeGoalLesson: 'Lektion',
    homeGoalLessons: 'Lektionen',
    homeGoalAlmostThere: 'Du bist fast da.',
    homeLockedPrefix: 'Schließe zuerst „',
    homeLockedFallback: 'die aktive Lektion',
    homeLockedSuffix: '“ ab.',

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
    tutPlaylistMetaPrefix: 'Alle',
    tutPlaylistMetaMid: 'Videos am Stück ·',
    tutPlaylistMin: 'Min.',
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

    // ProfilView
    profEyebrow: 'Dein Lernprofil',
    profTitle: 'Profil',
    profSince: 'Seit',
    profOverview: 'Übersicht',
    profStreak: 'Lernserie',
    profRecord: 'Rekord',
    profStudyTime: 'Lernzeit',
    profThisWeek: 'Diese Woche',
    profWeeklyActivity: 'Wochenaktivität',
    profActiveDaysOf7: 'von 7 Tagen aktiv',
    profRestDay: 'Ruhetag',
    profGoalSettings: 'Lernziel & Einstellungen',
    profDailyGoalSub: 'Tägliche Lektionen festlegen',
    profPerDay: '/ Tag',
    profReminder: 'Lern-Erinnerung',
    profReminderSub: 'Täglich um 18:00 Uhr',
    profAccountPrivacy: 'Konto & Datenschutz',
    profAccountPrivacySub: 'E-Mail, Passwort & Daten',
    profAdminPanel: 'Admin Panel',
    profAdminPanelSub: 'Videos hochladen & Lektionen erstellen',
    profMinShort: 'Min.',
    profHrShort: 'Std.',

    // SettingsView
    setBack: 'Zurück zum Profil',
    setTitle: 'Einstellungen',
    setCurriculumSection: 'Lehrplan & Schule',
    setSchoolType: 'Schulform',
    setSchoolTypeSub: 'Offizieller LehrplanPLUS',
    setBranch: 'Zweig',
    setBranchSub: 'Fachrichtung & Niveau',
    setGrade: 'Klassenstufe',
    setGradeSub: 'Aktuelle Jahrgangsstufe',
    setGeneralSection: 'Allgemein',
    setDailyGoal: 'Tagesziel',
    setDailyGoalSub: 'Lektionen pro Tag',
    setSound: 'Soundeffekte',
    setSoundSub: 'Töne bei Aufgaben & Antworten',
    setHaptic: 'Haptisches Feedback',
    setHapticSub: 'Dezente Vibrationen',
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
    setAvatarUploading: 'Wird hochgeladen...',
    setAvatarActive: 'Eigenes Bild aktiv',
    setAvatarInitials: 'Initialen werden angezeigt',
    setRemove: 'Entfernen',
    setChange: 'Ändern',
    setExport: 'Datenschutz & Export',
    setExportSub: 'Lernfortschritt als JSON laden',
    setAdminOpen: 'Admin Panel öffnen',
    setAdminOpenSub: 'Videos & Lektionen verwalten',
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
    lesPreviewDone: 'Vorschau beendet',
    lesGreatJob: 'Stark gemacht!',
    lesBackToPath: 'Weiter zum Lernpfad',
    lesSaving: 'Fortschritt wird gespeichert...',
    lesUnderstoodNext: 'Verstanden · Weiter →',
    lesNextTask: 'Nächste Aufgabe →',
    lesFinishBtn: 'Lektion abschließen',
    lesHelpVideo: 'Hilfe? Video-Tutorial ansehen →',
    lesHits: 'Treffer',
  },
  en: {
    devicePhone: 'Phone',
    deviceRotate: 'Rotate',
    topAddCourse: 'Add course',
    topStreakSuffix: 'streak',

    navLearn: 'Learn',
    navTutorials: 'Tutorials',
    navLiga: 'League',
    navProfil: 'Profile',

    homeEyebrow: 'A little further every day',
    homeReady: 'Ready for a lesson?',
    homeCourseDone: 'Course completed!',
    homePath: 'Your learning path',
    homeSection: 'Section',
    homeDone: '✓ Done',
    homeStart: 'Start',
    homeWellDone: 'Well done!',
    homeSectionBonus: 'Section Bonus',
    homeDailyGoal: 'Your daily goal',
    homeGoalDoneTitle: 'Done!',
    homeGoalDoneSub: 'Daily goal reached.',
    homeGoalLeftPrefix: 'Only',
    homeGoalLesson: 'lesson left',
    homeGoalLessons: 'lessons left',
    homeGoalAlmostThere: "You're almost there.",
    homeLockedPrefix: 'Complete "',
    homeLockedFallback: 'the active lesson',
    homeLockedSuffix: '" first.',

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
    tutPlaylistMetaPrefix: 'All',
    tutPlaylistMetaMid: 'videos back-to-back ·',
    tutPlaylistMin: 'min',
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

    profEyebrow: 'Your learning profile',
    profTitle: 'Profile',
    profSince: 'Since',
    profOverview: 'Overview',
    profStreak: 'Streak',
    profRecord: 'Best',
    profStudyTime: 'Study time',
    profThisWeek: 'This week',
    profWeeklyActivity: 'Weekly activity',
    profActiveDaysOf7: 'of 7 days active',
    profRestDay: 'Rest day',
    profGoalSettings: 'Goal & Settings',
    profDailyGoalSub: 'Set daily lessons target',
    profPerDay: '/ day',
    profReminder: 'Study reminder',
    profReminderSub: 'Daily at 6:00 PM',
    profAccountPrivacy: 'Account & Privacy',
    profAccountPrivacySub: 'Email, password & data',
    profAdminPanel: 'Admin Panel',
    profAdminPanelSub: 'Upload videos & create lessons',
    profMinShort: 'min',
    profHrShort: 'hrs',

    setBack: 'Back to Profile',
    setTitle: 'Settings',
    setCurriculumSection: 'Curriculum & School',
    setSchoolType: 'School type',
    setSchoolTypeSub: 'Official curriculum',
    setBranch: 'Track',
    setBranchSub: 'Focus & level',
    setGrade: 'Grade level',
    setGradeSub: 'Current grade',
    setGeneralSection: 'General',
    setDailyGoal: 'Daily goal',
    setDailyGoalSub: 'Lessons per day',
    setSound: 'Sound effects',
    setSoundSub: 'Audio feedback on answers',
    setHaptic: 'Haptic feedback',
    setHapticSub: 'Subtle vibrations',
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
    setAvatarUploading: 'Uploading...',
    setAvatarActive: 'Custom photo active',
    setAvatarInitials: 'Showing initials',
    setRemove: 'Remove',
    setChange: 'Change',
    setExport: 'Privacy & Export',
    setExportSub: 'Download learning progress as JSON',
    setAdminOpen: 'Open Admin Panel',
    setAdminOpenSub: 'Manage videos & lessons',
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
    lesPreviewDone: 'Preview finished',
    lesGreatJob: 'Well done!',
    lesBackToPath: 'Back to learning path',
    lesSaving: 'Saving progress...',
    lesUnderstoodNext: 'Got it · Next →',
    lesNextTask: 'Next question →',
    lesFinishBtn: 'Complete lesson',
    lesHelpVideo: 'Need help? Watch video tutorial →',
    lesHits: 'Score',
  },
  ru: {
    devicePhone: 'Телефон',
    deviceRotate: 'Повернуть',
    topAddCourse: 'Добавить курс',
    topStreakSuffix: 'серия',

    navLearn: 'Учёба',
    navTutorials: 'Видео',
    navLiga: 'Лига',
    navProfil: 'Профиль',

    homeEyebrow: 'Каждый день чуть дальше',
    homeReady: 'Готов к уроку?',
    homeCourseDone: 'Курс пройден!',
    homePath: 'Твой план обучения',
    homeSection: 'Раздел',
    homeDone: '✓ Готово',
    homeStart: 'Начать',
    homeWellDone: 'Отлично!',
    homeSectionBonus: 'Бонус раздела',
    homeDailyGoal: 'Цель на день',
    homeGoalDoneTitle: 'Готово!',
    homeGoalDoneSub: 'Цель дня выполнена.',
    homeGoalLeftPrefix: 'Осталось',
    homeGoalLesson: 'урок',
    homeGoalLessons: 'ур.',
    homeGoalAlmostThere: 'Ты почти у цели.',
    homeLockedPrefix: 'Сначала пройди «',
    homeLockedFallback: 'активный урок',
    homeLockedSuffix: '».',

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
    tutPlaylistMetaPrefix: 'Все',
    tutPlaylistMetaMid: 'видео подряд ·',
    tutPlaylistMin: 'мин.',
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

    profEyebrow: 'Твой профиль обучения',
    profTitle: 'Профиль',
    profSince: 'С',
    profOverview: 'Обзор',
    profStreak: 'Серия',
    profRecord: 'Рекорд',
    profStudyTime: 'Время учёбы',
    profThisWeek: 'За эту неделю',
    profWeeklyActivity: 'Активность за неделю',
    profActiveDaysOf7: 'из 7 дней активно',
    profRestDay: 'Выходной',
    profGoalSettings: 'Цель и настройки',
    profDailyGoalSub: 'Установить цель уроков в день',
    profPerDay: '/ день',
    profReminder: 'Напоминание',
    profReminderSub: 'Ежедневно в 18:00',
    profAccountPrivacy: 'Аккаунт и данные',
    profAccountPrivacySub: 'Почта, пароль и экспорт',
    profAdminPanel: 'Админ-панель',
    profAdminPanelSub: 'Загрузка видео и уроков',
    profMinShort: 'мин.',
    profHrShort: 'ч.',

    setBack: 'Назад в профиль',
    setTitle: 'Настройки',
    setCurriculumSection: 'Программа и школа',
    setSchoolType: 'Тип школы',
    setSchoolTypeSub: 'Учебная программа',
    setBranch: 'Профиль',
    setBranchSub: 'Направление и уровень',
    setGrade: 'Класс',
    setGradeSub: 'Текущий класс',
    setGeneralSection: 'Общие',
    setDailyGoal: 'Цель на день',
    setDailyGoalSub: 'Уроков в день',
    setSound: 'Звуковые эффекты',
    setSoundSub: 'Звуки при ответах',
    setHaptic: 'Тактильный отклик',
    setHapticSub: 'Лёгкая вибрация',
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
    setAvatarUploading: 'Загрузка...',
    setAvatarActive: 'Своё фото активно',
    setAvatarInitials: 'Показаны инициалы',
    setRemove: 'Удалить',
    setChange: 'Изменить',
    setExport: 'Конфиденциальность и экспорт',
    setExportSub: 'Скачать прогресс в JSON',
    setAdminOpen: 'Открыть админ-панель',
    setAdminOpenSub: 'Управление видео и уроками',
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
    lesPreviewDone: 'Просмотр завершён',
    lesGreatJob: 'Отличная работа!',
    lesBackToPath: 'К плану обучения',
    lesSaving: 'Сохранение прогресса...',
    lesUnderstoodNext: 'Понятно · Далее →',
    lesNextTask: 'Следующий вопрос →',
    lesFinishBtn: 'Завершить урок',
    lesHelpVideo: 'Нужна помощь? Смотреть видеоурок →',
    lesHits: 'Верно',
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
