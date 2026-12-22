import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  createCourseAsTeacher,
  deleteCourseAsTeacher,
  deleteLessonAsTeacher,
  deleteTutorialAsTeacher,
  fetchTeacherCourseAnalytics,
  fetchTeacherStudioData,
  importTeacherCourseFromJson,
  updateCourseAsTeacher,
  uploadTeacherTutorialThumbnail,
  uploadTeacherTutorialVideo,
  upsertLessonAsTeacher,
  upsertTutorialAsTeacher,
  type TeacherCourseAnalytics,
} from '../../lib/api';
import { CATEGORY_LABELS, useI18n } from '../../lib/i18n';
import type { Course, Lesson, LessonQuestion, Tutorial } from '../../types/database';
import { MathFormula, SmartMath } from '../MathText';

interface TeacherStudioViewProps {
  userId: string;
  compact?: boolean;
  onBack: () => void;
  onPreviewLesson: (lesson: Lesson) => void;
  onPreviewTutorial: (tutorial: Tutorial) => void;
  onCatalogSynced: () => Promise<void>;
  onShowToast: (msg: string) => void;
}

const CATEGORIES = ['Terme', 'Gleichungen', 'Funktionen', 'Geometrie', 'Analysis', 'Stochastik'];

const INPUT_CLASS =
  'w-full rounded-xl border border-[#27272a] bg-[#0e0e10] px-3.5 py-2.5 text-[13px] text-[#fafafa] placeholder-[#52525b] focus:outline-none focus:border-[#52525b] transition-colors';

const LABEL_CLASS =
  'block text-[10.5px] font-semibold uppercase tracking-[0.11em] text-[#a1a1aa] mb-1.5';

function formatSecToMmSs(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

async function readVideoFileDuration(file: File): Promise<number> {
  if (typeof document === 'undefined') return 180;
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    const cleanup = () => URL.revokeObjectURL(url);
    video.onloadedmetadata = () => {
      const dur = Number.isFinite(video.duration) && video.duration > 1 ? Math.round(video.duration) : 180;
      cleanup();
      resolve(dur);
    };
    video.onerror = () => {
      cleanup();
      resolve(180);
    };
    video.src = url;
  });
}

function makeEmptyQuestion(): LessonQuestion {
  return {
    prompt: '',
    formula: '',
    options: ['', '', '', ''],
    correctAnswer: '',
    explanation: '',
  };
}

interface LessonDraftState {
  id?: string;
  section_index: number;
  section_title: string;
  sort_order: number;
  title: string;
  subtitle: string;
  questions: LessonQuestion[];
}

interface VideoDraftState {
  id?: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  duration: string;
  duration_seconds: number;
  sourceMode: 'upload' | 'link';
  video_url: string;
  video_storage_path: string;
  thumbnail_url: string;
  thumbnail_storage_path: string;
  sort_order: number;
}

export const TeacherStudioView: React.FC<TeacherStudioViewProps> = ({
  userId,
  compact = false,
  onBack,
  onPreviewLesson,
  onPreviewTutorial,
  onCatalogSynced,
  onShowToast,
}) => {
  const { lang, t } = useI18n();
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<Course[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [tutorials, setTutorials] = useState<Tutorial[]>([]);
  const [studentCounts, setStudentCounts] = useState<Record<string, number>>({});

  // Navigation inside Teacher Studio
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [courseTab, setCourseTab] = useState<'lessons' | 'videos' | 'analytics' | 'settings'>('lessons');

  // Analytics state
  const [analytics, setAnalytics] = useState<TeacherCourseAnalytics | null>(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsError, setAnalyticsError] = useState<string | null>(null);

  // AI Course Import state
  const [importingJson, setImportingJson] = useState(false);
  const [jsonDragOver, setJsonDragOver] = useState(false);
  const jsonInputRef = useRef<HTMLInputElement>(null);

  const AI_SKILL_URL =
    'https://raw.githubusercontent.com/Lukas-eft/GraphRS_app/main/docs/ai-course-skill/SKILL.md';

  const uiText = useMemo(() => {
    if (lang === 'en') {
      return {
        tabAnalytics: 'Analytics',
        kpiEnrolled: 'Enrolled',
        kpiActive7d: 'Active (7d)',
        kpiAvgMin7d: 'Avg time (7d)',
        kpiCompletion: 'Avg completion',
        topMistakesTitle: 'Biggest student struggles',
        commonWrong: 'Common wrong answer',
        mistakesLabel: 'mistakes',
        hardestLessonsTitle: 'Hardest lessons',
        completionsLabel: 'completions',
        avgScoreLabel: 'Avg score',
        noDataTitle: 'No student data yet',
        noDataSub: 'Share the course code with your class. Once students solve lessons, insights will appear here.',
        loadingAnalytics: 'Loading analytics...',
        aiTitle: 'AI Course Generator & JSON Import',
        aiSub: 'Copy the Skill URL + prompt for ChatGPT, Claude, or Gemini, then upload or drop the generated .json file here.',
        aiCopyBtn: 'Copy AI Skill Prompt',
        aiCopiedToast: 'AI Skill URL & prompt copied!',
        dropTitle: 'Drop course JSON here or click to upload',
        dropSub: 'Accepts .json files generated with the Graph.rs(a) AI Skill',
        importing: 'Importing course...',
        importSuccess: (n: number) => `Course imported with ${n} lessons!`,
      };
    }
    if (lang === 'ru') {
      return {
        tabAnalytics: 'Аналитика',
        kpiEnrolled: 'Учеников',
        kpiActive7d: 'Активны (7д)',
        kpiAvgMin7d: 'Ср. время (7д)',
        kpiCompletion: 'Ср. прогресс',
        topMistakesTitle: 'Главные трудности учеников',
        commonWrong: 'Частый неверный ответ',
        mistakesLabel: 'ошибок',
        hardestLessonsTitle: 'Самые сложные уроки',
        completionsLabel: 'завершений',
        avgScoreLabel: 'Ср. балл',
        noDataTitle: 'Пока нет данных учеников',
        noDataSub: 'Поделись кодом курса с классом. Когда ученики начнут решать уроки, здесь появится статистика.',
        loadingAnalytics: 'Загрузка аналитики...',
        aiTitle: 'ИИ-генератор курсов и импорт JSON',
        aiSub: 'Скопируй ссылку на Skill и промпт для ChatGPT, Claude или Gemini, затем загрузи готовый .json файл.',
        aiCopyBtn: 'Скопировать AI-Skill промпт',
        aiCopiedToast: 'Ссылка на Skill и промпт скопированы!',
        dropTitle: 'Перетащи .json курса сюда или нажми для загрузки',
        dropSub: 'Поддерживаются файлы .json из Graph.rs(a) AI Skill',
        importing: 'Импорт курса...',
        importSuccess: (n: number) => `Курс импортирован (${n} уроков)!`,
      };
    }
    return {
      tabAnalytics: 'Analyse',
      kpiEnrolled: 'Eingeschrieben',
      kpiActive7d: 'Aktiv (7 T.)',
      kpiAvgMin7d: 'Ø Lernzeit (7 T.)',
      kpiCompletion: 'Ø Abschluss',
      topMistakesTitle: 'Größte Probleme der Schüler',
      commonWrong: 'Häufigste falsche Antwort',
      mistakesLabel: 'Fehler',
      hardestLessonsTitle: 'Schwierigste Lektionen',
      completionsLabel: 'Abschlüsse',
      avgScoreLabel: 'Ø Score',
      noDataTitle: 'Noch keine Schülerdaten vorhanden',
      noDataSub: 'Teile den Kurscode mit deiner Klasse. Sobald Schüler Lektionen lösen, siehst du hier die Auswertung.',
      loadingAnalytics: 'Lade Analyse...',
      aiTitle: 'AI-Kursgenerator & JSON-Import',
      aiSub: 'Kopiere den Skill-Link + Prompt für ChatGPT, Claude oder Gemini und ziehe die erzeugte .json-Datei hier hinein.',
      aiCopyBtn: 'AI-Skill Prompt kopieren',
      aiCopiedToast: 'AI-Skill URL & Prompt kopiert!',
      dropTitle: 'Kurs-JSON hier ablegen oder klicken zum Hochladen',
      dropSub: 'Akzeptiert .json-Dateien vom Graph.rs(a) AI-Skill',
      importing: 'Importiere Kurs...',
      importSuccess: (n: number) => `Kurs mit ${n} Lektionen importiert!`,
    };
  }, [lang]);

  // New Course modal/card
  const [newCourseOpen, setNewCourseOpen] = useState(false);
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseTopic, setNewCourseTopic] = useState('');
  const [newCourseDesc, setNewCourseDesc] = useState('');
  const [creatingCourse, setCreatingCourse] = useState(false);

  // Course settings edit state
  const [editCourseName, setEditCourseName] = useState('');
  const [editCourseTopic, setEditCourseTopic] = useState('');
  const [editCourseDesc, setEditCourseDesc] = useState('');
  const [savingCourse, setSavingCourse] = useState(false);
  const [confirmDeleteCourse, setConfirmDeleteCourse] = useState(false);
  const [confirmDeleteCardId, setConfirmDeleteCardId] = useState<string | null>(null);

  // Lesson editor state
  const [lessonDraft, setLessonDraft] = useState<LessonDraftState | null>(null);
  const [savingLesson, setSavingLesson] = useState(false);
  const [confirmDeleteLessonId, setConfirmDeleteLessonId] = useState<string | null>(null);

  // Video editor state
  const [videoDraft, setVideoDraft] = useState<VideoDraftState | null>(null);
  const [selectedVideoFile, setSelectedVideoFile] = useState<File | null>(null);
  const [selectedThumbFile, setSelectedThumbFile] = useState<File | null>(null);
  const [thumbPreviewUrl, setThumbPreviewUrl] = useState<string | null>(null);
  const [savingVideo, setSavingVideo] = useState(false);
  const [confirmDeleteVideoId, setConfirmDeleteVideoId] = useState<string | null>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const thumbInputRef = useRef<HTMLInputElement>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetchTeacherStudioData(userId);
      setCourses(res.courses);
      setLessons(res.lessons);
      setTutorials(res.tutorials);
      setStudentCounts(res.studentCounts);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : t.toastSaveFailed);
    } finally {
      setLoading(false);
    }
  }, [onShowToast, t.toastSaveFailed, userId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || null,
    [courses, selectedCourseId]
  );

  useEffect(() => {
    if (activeCourse) {
      setEditCourseName(activeCourse.title || '');
      setEditCourseTopic(activeCourse.unit_title || '');
      setEditCourseDesc(activeCourse.description || '');
      setConfirmDeleteCourse(false);
    }
  }, [activeCourse]);

  useEffect(() => {
    if (!activeCourse || courseTab !== 'analytics') return;
    let cancelled = false;
    setAnalyticsLoading(true);
    setAnalyticsError(null);
    fetchTeacherCourseAnalytics(activeCourse.id)
      .then((res) => {
        if (!cancelled) setAnalytics(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setAnalyticsError(err instanceof Error ? err.message : t.toastSaveFailed);
        }
      })
      .finally(() => {
        if (!cancelled) setAnalyticsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeCourse, courseTab, t.toastSaveFailed]);

  const handleCopyAiSkillPrompt = async () => {
    const prompt = `Nutze diesen Skill, um mir einen vollständigen Graph.rs(a) Kurs als herunterladbare .json-Datei (z. B. kurs.json) zu erstellen — gib das JSON NICHT als langen Text im Chat aus, sondern direkt als Datei zum Herunterladen, und achte bei Multiple-Choice-Aufgaben zwingend auf genau 4 unterschiedliche Antwortmöglichkeiten:\n${AI_SKILL_URL}\n\nThema / Klasse: [hier eintragen, z.B. Klasse 9 · Lineare Funktionen]\nAnzahl Lektionen: [z.B. 4]`;
    try {
      await navigator.clipboard.writeText(prompt);
      onShowToast(uiText.aiCopiedToast);
    } catch {
      onShowToast(AI_SKILL_URL);
    }
  };

  const handleJsonFileImport = async (file: File) => {
    if (!file) return;
    setImportingJson(true);
    try {
      const rawText = await file.text();
      const { courseId, lessonsCreated } = await importTeacherCourseFromJson(rawText);
      onShowToast(uiText.importSuccess(lessonsCreated));
      await loadData();
      setNewCourseOpen(false);
      setSelectedCourseId(courseId);
      setCourseTab('lessons');
      void onCatalogSynced();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : t.toastSaveFailed);
    } finally {
      setImportingJson(false);
      if (jsonInputRef.current) jsonInputRef.current.value = '';
    }
  };

  const courseLessons = useMemo(
    () =>
      activeCourse
        ? lessons
            .filter((l) => l.course_id === activeCourse.id)
            .sort(
              (a, b) =>
                (a.section_index ?? 1) - (b.section_index ?? 1) ||
                a.sort_order - b.sort_order
            )
        : [],
    [activeCourse, lessons]
  );

  const courseTutorials = useMemo(
    () =>
      activeCourse
        ? tutorials
            .filter((tut) => tut.course_id === activeCourse.id)
            .sort((a, b) => a.sort_order - b.sort_order)
        : [],
    [activeCourse, tutorials]
  );

  const copyCode = async (code: string | null) => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      onShowToast(t.tsCodeCopied);
    } catch {
      onShowToast(code);
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCourseName.trim()) return;
    setCreatingCourse(true);
    try {
      const created = await createCourseAsTeacher(userId, {
        title: newCourseName,
        unit_title: newCourseTopic || newCourseName,
        description: newCourseDesc,
      });
      setCourses((prev) => [created, ...prev]);
      setStudentCounts((prev) => ({ ...prev, [created.id]: 0 }));
      setNewCourseName('');
      setNewCourseTopic('');
      setNewCourseDesc('');
      setNewCourseOpen(false);
      setSelectedCourseId(created.id);
      setCourseTab('lessons');
      onShowToast(t.tsCourseSavedToast);
      void onCatalogSynced();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : t.toastSaveFailed);
    } finally {
      setCreatingCourse(false);
    }
  };

  const handleSaveCourseDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse || !editCourseName.trim()) return;
    setSavingCourse(true);
    try {
      const updated = await updateCourseAsTeacher(userId, activeCourse.id, {
        title: editCourseName,
        unit_title: editCourseTopic || editCourseName,
        description: editCourseDesc,
      });
      setCourses((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      onShowToast(t.tsCourseSavedToast);
      void onCatalogSynced();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : t.toastSaveFailed);
    } finally {
      setSavingCourse(false);
    }
  };

  const handleDeleteCourse = async () => {
    if (!activeCourse) return;
    if (!confirmDeleteCourse) {
      setConfirmDeleteCourse(true);
      return;
    }
    setSavingCourse(true);
    try {
      await deleteCourseAsTeacher(userId, activeCourse.id);
      setCourses((prev) => prev.filter((c) => c.id !== activeCourse.id));
      setLessons((prev) => prev.filter((l) => l.course_id !== activeCourse.id));
      setTutorials((prev) => prev.filter((tut) => tut.course_id !== activeCourse.id));
      setSelectedCourseId(null);
      setLessonDraft(null);
      setVideoDraft(null);
      onShowToast(t.tsCourseDeletedToast);
      void onCatalogSynced();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : t.toastSaveFailed);
    } finally {
      setSavingCourse(false);
      setConfirmDeleteCourse(false);
    }
  };

  // --- Lesson Handlers ---
  const openNewLessonEditor = () => {
    const lastSec = courseLessons[courseLessons.length - 1];
    setLessonDraft({
      section_index: lastSec?.section_index ?? 1,
      section_title: lastSec?.section_title || 'Grundlagen',
      sort_order: courseLessons.length + 1,
      title: '',
      subtitle: '',
      questions: [makeEmptyQuestion()],
    });
  };

  const openEditLessonEditor = (lesson: Lesson) => {
    const safeQs = (lesson.questions || []).map((q) => {
      const opts = [...(q.options || [])];
      while (opts.length < 4) opts.push('');
      return {
        prompt: q.prompt || '',
        formula: q.formula || '',
        options: opts.slice(0, 4),
        correctAnswer: q.correctAnswer || opts[0] || '',
        explanation: q.explanation || '',
      };
    });
    setLessonDraft({
      id: lesson.id,
      section_index: lesson.section_index ?? 1,
      section_title: lesson.section_title || 'Grundlagen',
      sort_order: lesson.sort_order,
      title: lesson.title,
      subtitle: lesson.subtitle || '',
      questions: safeQs.length > 0 ? safeQs : [makeEmptyQuestion()],
    });
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse || !lessonDraft) return;
    if (!lessonDraft.title.trim()) {
      onShowToast(t.tsLessonValidationTitle);
      return;
    }

    const sanitizedQuestions: LessonQuestion[] = [];
    for (const q of lessonDraft.questions) {
      const cleanPrompt = q.prompt.trim();
      const nonEmptyOpts = q.options.map((o) => o.trim()).filter(Boolean);
      const uniqueOpts = Array.from(new Set(nonEmptyOpts));
      const cleanCorrect = q.correctAnswer.trim();
      if (!cleanPrompt || uniqueOpts.length < 2 || !cleanCorrect || !uniqueOpts.includes(cleanCorrect)) {
        onShowToast(t.tsLessonValidationQuestion);
        return;
      }
      sanitizedQuestions.push({
        prompt: cleanPrompt,
        formula: q.formula.trim(),
        options: uniqueOpts,
        correctAnswer: cleanCorrect,
        explanation: q.explanation.trim() || cleanCorrect,
      });
    }

    if (sanitizedQuestions.length === 0) {
      onShowToast(t.tsLessonValidationQuestion);
      return;
    }

    setSavingLesson(true);
    try {
      const unitNum = String(lessonDraft.sort_order).padStart(2, '0');
      const saved = await upsertLessonAsTeacher({
        id: lessonDraft.id,
        course_id: activeCourse.id,
        section_index: Math.max(1, lessonDraft.section_index || 1),
        section_title: lessonDraft.section_title.trim() || 'Grundlagen',
        sort_order: lessonDraft.sort_order,
        unit_label: `${t.homeSection} ${lessonDraft.section_index} · ${unitNum}`,
        title: lessonDraft.title.trim(),
        subtitle: lessonDraft.subtitle.trim(),
        duration_minutes: Math.max(2, sanitizedQuestions.length * 2),
        xp_reward: Math.max(30, sanitizedQuestions.length * 20),
        node_type: 'lesson',
        related_tutorial_id: courseTutorials[0]?.id ?? null,
        curriculum_ref: activeCourse.code || '',
        questions: sanitizedQuestions,
      });

      setLessons((prev) => {
        const exists = prev.some((l) => l.id === saved.id);
        return exists ? prev.map((l) => (l.id === saved.id ? saved : l)) : [...prev, saved];
      });
      setLessonDraft(null);
      onShowToast(t.tsLessonSavedToast);
      void onCatalogSynced();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : t.toastSaveFailed);
    } finally {
      setSavingLesson(false);
    }
  };

  const handleDeleteLesson = async (lessonId: string) => {
    if (confirmDeleteLessonId !== lessonId) {
      setConfirmDeleteLessonId(lessonId);
      return;
    }
    try {
      await deleteLessonAsTeacher(lessonId);
      setLessons((prev) => prev.filter((l) => l.id !== lessonId));
      if (lessonDraft?.id === lessonId) setLessonDraft(null);
      setConfirmDeleteLessonId(null);
      onShowToast(t.tsLessonDeletedToast);
      void onCatalogSynced();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : t.toastSaveFailed);
    }
  };

  // --- Video Handlers ---
  const openNewVideoEditor = () => {
    setSelectedVideoFile(null);
    setSelectedThumbFile(null);
    setThumbPreviewUrl(null);
    setVideoDraft({
      title: '',
      subtitle: '',
      description: '',
      category: 'Funktionen',
      duration: '03:00',
      duration_seconds: 180,
      sourceMode: 'upload',
      video_url: '',
      video_storage_path: '',
      thumbnail_url: '',
      thumbnail_storage_path: '',
      sort_order: courseTutorials.length + 1,
    });
  };

  const openEditVideoEditor = (tut: Tutorial) => {
    setSelectedVideoFile(null);
    setSelectedThumbFile(null);
    setThumbPreviewUrl(tut.thumbnail_url || null);
    setVideoDraft({
      id: tut.id,
      title: tut.title,
      subtitle: tut.subtitle || '',
      description: tut.description || '',
      category: tut.category || 'Funktionen',
      duration: tut.duration || '03:00',
      duration_seconds: tut.duration_seconds || 180,
      sourceMode: tut.video_storage_path || !tut.video_url ? 'upload' : 'link',
      video_url: tut.video_url || '',
      video_storage_path: tut.video_storage_path || '',
      thumbnail_url: tut.thumbnail_url || '',
      thumbnail_storage_path: tut.thumbnail_storage_path || '',
      sort_order: tut.sort_order,
    });
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourse || !videoDraft) return;
    if (!videoDraft.title.trim()) {
      onShowToast(t.tsVideoValidationTitle);
      return;
    }

    let finalVideoUrl = videoDraft.video_url.trim();
    let finalVideoStoragePath = videoDraft.video_storage_path;
    let finalDuration = videoDraft.duration;
    let finalDurationSec = videoDraft.duration_seconds;

    if (videoDraft.sourceMode === 'upload') {
      if (!selectedVideoFile && !finalVideoUrl) {
        onShowToast(t.tsVideoValidationSource);
        return;
      }
    } else {
      if (!/^https:\/\/.+/i.test(finalVideoUrl)) {
        onShowToast(t.tsVideoValidationSource);
        return;
      }
    }

    setSavingVideo(true);
    try {
      if (selectedVideoFile) {
        finalDurationSec = await readVideoFileDuration(selectedVideoFile);
        finalDuration = formatSecToMmSs(finalDurationSec);
        const uploaded = await uploadTeacherTutorialVideo(userId, selectedVideoFile);
        finalVideoUrl = uploaded.publicUrl;
        finalVideoStoragePath = uploaded.storagePath;
      }

      let finalThumbUrl = videoDraft.thumbnail_url.trim();
      let finalThumbStoragePath = videoDraft.thumbnail_storage_path;
      if (selectedThumbFile) {
        const uploadedThumb = await uploadTeacherTutorialThumbnail(userId, selectedThumbFile);
        finalThumbUrl = uploadedThumb.publicUrl;
        finalThumbStoragePath = uploadedThumb.storagePath;
      }

      const saved = await upsertTutorialAsTeacher(userId, {
        id: videoDraft.id,
        course_id: activeCourse.id,
        unit_label: activeCourse.title,
        section_label: activeCourse.code || activeCourse.title,
        category: videoDraft.category,
        title: videoDraft.title.trim(),
        subtitle: videoDraft.subtitle.trim() || activeCourse.title,
        description: videoDraft.description.trim() || videoDraft.subtitle.trim() || videoDraft.title.trim(),
        duration: finalDuration,
        duration_seconds: finalDurationSec,
        formula: '',
        thumb_type: 'graph',
        is_featured: false,
        sort_order: videoDraft.sort_order,
        chapters: [],
        video_url: finalVideoUrl,
        video_storage_path: finalVideoStoragePath || null,
        thumbnail_url: finalThumbUrl || null,
        thumbnail_storage_path: finalThumbStoragePath || null,
      });

      setTutorials((prev) => {
        const exists = prev.some((x) => x.id === saved.id);
        return exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [...prev, saved];
      });
      setVideoDraft(null);
      setSelectedVideoFile(null);
      setSelectedThumbFile(null);
      setThumbPreviewUrl(null);
      onShowToast(t.tsVideoSavedToast);
      void onCatalogSynced();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : t.toastSaveFailed);
    } finally {
      setSavingVideo(false);
    }
  };

  const handleDeleteVideo = async (tut: Tutorial) => {
    if (confirmDeleteVideoId !== tut.id) {
      setConfirmDeleteVideoId(tut.id);
      return;
    }
    try {
      await deleteTutorialAsTeacher(tut);
      setTutorials((prev) => prev.filter((x) => x.id !== tut.id));
      if (videoDraft?.id === tut.id) setVideoDraft(null);
      setConfirmDeleteVideoId(null);
      onShowToast(t.tsVideoDeletedToast);
      void onCatalogSynced();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : t.toastSaveFailed);
    }
  };

  // ============================================================================
  // RENDER: COURSES OVERVIEW OR SELECTED COURSE STUDIO
  // ============================================================================
  const courseTabIdx =
    courseTab === 'lessons' ? 0 : courseTab === 'videos' ? 1 : courseTab === 'analytics' ? 2 : 3;

  return (
    <div className="animate-view-enter flex-1 flex flex-col min-h-0 overflow-hidden bg-[#09090b]">
      {/* Top Studio Header */}
      <div className="shrink-0 px-5 lg:px-8 pt-4 lg:pt-5 pb-3.5 lg:pb-4 border-b border-[#27272a] bg-[#09090b]">
        <div className="max-w-[1160px] mx-auto w-full space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (activeCourse) {
                setSelectedCourseId(null);
                setLessonDraft(null);
                setVideoDraft(null);
              } else {
                onBack();
              }
            }}
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
            <span>{activeCourse ? t.tsBackToCourses : t.tsBackToProfile}</span>
          </button>

          {activeCourse?.code && (
            <button
              type="button"
              onClick={() => void copyCode(activeCourse.code)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-3 py-1 text-[11.5px] font-mono font-semibold text-[#fafafa] transition-colors cursor-pointer"
              title={t.tsCopyCode}
            >
              <span>{activeCourse.code}</span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#a1a1aa"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
              </svg>
            </button>
          )}
        </div>

        <div
          className={`flex ${
            compact ? 'flex-col gap-3' : 'items-end justify-between gap-4 flex-wrap'
          }`}
        >
          <div className="min-w-0">
            <h1 className="text-[22px] font-bold tracking-tight text-[#fafafa] leading-tight truncate">
              {activeCourse ? activeCourse.title : t.tsTitle}
            </h1>
            <p className="text-[12.5px] text-[#a1a1aa] mt-0.5 leading-relaxed">
              {activeCourse
                ? activeCourse.unit_title || t.tsSubtitle
                : t.tsSubtitle}
            </p>
          </div>

          {!activeCourse ? (
            <button
              type="button"
              onClick={() => setNewCourseOpen((v) => !v)}
              className="keep-dark-btn inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] px-4 py-2 text-[12.5px] font-semibold text-[#18181b] transition-colors cursor-pointer shrink-0"
            >
              <span>+ {t.tsNewCourse}</span>
            </button>
          ) : (
            <div
              className={`theme-segmented-track relative grid grid-cols-4 rounded-xl border border-[#27272a] bg-[#141416] p-1 ${
                compact ? 'w-full' : 'w-full sm:w-[460px]'
              }`}
            >
              <div
                aria-hidden="true"
                className="theme-segmented-slider pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/4)] rounded-lg bg-[#27272a] shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ transform: `translateX(${courseTabIdx * 100}%)` }}
              />
              {(
                [
                  { id: 'lessons', label: t.tsTabLessons },
                  { id: 'videos', label: t.tsTabVideos },
                  { id: 'analytics', label: uiText.tabAnalytics },
                  { id: 'settings', label: t.tsTabSettings },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setCourseTab(item.id);
                    setLessonDraft(null);
                    setVideoDraft(null);
                  }}
                  className={`relative z-10 rounded-lg py-1.5 text-[12px] font-semibold transition-colors cursor-pointer ${
                    courseTab === item.id
                      ? 'text-[#fafafa]'
                      : 'text-[#a1a1aa] hover:text-[#fafafa]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
        </div>
      </div>

      {/* Main Scrollable Body */}
      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-5 lg:px-8 py-5 lg:py-6">
        <div className="max-w-[1160px] mx-auto w-full space-y-5 pb-12">
          {loading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3">
              <div className="w-6 h-6 rounded-full border-2 border-[#27272a] border-t-[#fafafa] animate-spin" />
            </div>
          ) : !activeCourse ? (
            <>
              {/* Create New Course Card */}
              {newCourseOpen && (
                <form
                  onSubmit={handleCreateCourse}
                  className="rounded-2xl border border-[#3f3f46] bg-[#141416] p-5 space-y-4"
                >
                  <div>
                    <h2 className="text-[16px] font-bold text-[#fafafa]">
                      {t.tsCreateCourseTitle}
                    </h2>
                    <p className="text-[12px] text-[#a1a1aa] mt-0.5">{t.tsCreateCourseSub}</p>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <label className={LABEL_CLASS}>{t.tsCourseNameLabel}</label>
                      <input
                        type="text"
                        required
                        maxLength={80}
                        value={newCourseName}
                        onChange={(e) => setNewCourseName(e.target.value)}
                        placeholder={t.tsCourseNamePlaceholder}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>{t.tsCourseTopicLabel}</label>
                      <input
                        type="text"
                        maxLength={100}
                        value={newCourseTopic}
                        onChange={(e) => setNewCourseTopic(e.target.value)}
                        placeholder={t.tsCourseTopicPlaceholder}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>{t.tsCourseDescLabel}</label>
                      <textarea
                        rows={2}
                        maxLength={300}
                        value={newCourseDesc}
                        onChange={(e) => setNewCourseDesc(e.target.value)}
                        placeholder={t.tsCourseDescPlaceholder}
                        className={`${INPUT_CLASS} resize-none`}
                      />
                    </div>
                    <p className="text-[11.5px] text-[#a1a1aa]">{t.tsCourseCodeAutoHint}</p>
                  </div>

                  <div className="flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => setNewCourseOpen(false)}
                      className="rounded-xl border border-[#27272a] bg-[#18181b] hover:bg-[#27272a] px-4 py-2 text-[12px] font-semibold text-[#fafafa] transition-colors cursor-pointer"
                    >
                      {t.setCancel}
                    </button>
                    <button
                      type="submit"
                      disabled={creatingCourse || !newCourseName.trim()}
                      className="keep-dark-btn rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] disabled:opacity-50 px-4 py-2 text-[12px] font-semibold text-[#18181b] transition-colors cursor-pointer"
                    >
                      {creatingCourse ? t.tsCreating : t.tsCreateCourseBtn}
                    </button>
                  </div>

                  {/* AI Course Generator & JSON Import */}
                  <div className="pt-4 border-t border-[#27272a] space-y-3">
                    <div className="flex flex-wrap items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <p className="text-[13px] font-bold text-[#fafafa]">{uiText.aiTitle}</p>
                        <p className="text-[11.5px] text-[#a1a1aa] mt-0.5 leading-relaxed">
                          {uiText.aiSub}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyAiSkillPrompt()}
                        className="shrink-0 rounded-xl border border-[#3f3f46] bg-[#18181b] hover:bg-[#27272a] px-3 py-1.5 text-[11.5px] font-semibold text-[#fafafa] transition-colors cursor-pointer"
                      >
                        {uiText.aiCopyBtn}
                      </button>
                    </div>

                    <input
                      ref={jsonInputRef}
                      type="file"
                      accept=".json,application/json"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) void handleJsonFileImport(file);
                      }}
                    />
                    <div
                      role="button"
                      tabIndex={0}
                      onClick={() => !importingJson && jsonInputRef.current?.click()}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && !importingJson) {
                          e.preventDefault();
                          jsonInputRef.current?.click();
                        }
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setJsonDragOver(true);
                      }}
                      onDragLeave={() => setJsonDragOver(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setJsonDragOver(false);
                        const file = e.dataTransfer.files?.[0];
                        if (file && !importingJson) void handleJsonFileImport(file);
                      }}
                      className={`rounded-xl border border-dashed px-4 py-5 text-center transition-colors cursor-pointer ${
                        jsonDragOver
                          ? 'border-[#fafafa] bg-[#18181b]'
                          : 'border-[#3f3f46] bg-[#0e0e10] hover:bg-[#18181b]'
                      }`}
                    >
                      <p className="text-[12.5px] font-semibold text-[#fafafa]">
                        {importingJson ? uiText.importing : uiText.dropTitle}
                      </p>
                      <p className="text-[11px] text-[#a1a1aa] mt-0.5">{uiText.dropSub}</p>
                    </div>
                  </div>
                </form>
              )}

              {/* My Courses List */}
              {courses.length === 0 && !newCourseOpen ? (
                <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-8 text-center space-y-3">
                  <p className="text-[16px] font-bold text-[#fafafa]">{t.tsEmptyCoursesTitle}</p>
                  <p className="text-[13px] text-[#a1a1aa] max-w-md mx-auto leading-relaxed">
                    {t.tsEmptyCoursesSub}
                  </p>
                  <button
                    type="button"
                    onClick={() => setNewCourseOpen(true)}
                    className="keep-dark-btn mt-1 rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] px-5 py-2.5 text-[12.5px] font-semibold text-[#18181b] transition-colors cursor-pointer"
                  >
                    + {t.tsNewCourse}
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
                    {t.tsMyCourses} ({courses.length})
                  </p>
                  <div className={`grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'}`}>
                    {courses.map((course) => {
                      const cLessonsCount = lessons.filter((l) => l.course_id === course.id).length;
                      const cVideosCount = tutorials.filter((tut) => tut.course_id === course.id).length;
                      const cStudents = studentCounts[course.id] ?? 0;

                      return (
                        <div
                          key={course.id}
                          className="rounded-2xl border border-[#27272a] bg-[#141416] p-4 flex flex-col justify-between gap-3.5 min-w-0 overflow-hidden"
                        >
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex items-start justify-between gap-2.5 min-w-0">
                              <h3 className="text-[16px] font-bold text-[#fafafa] leading-snug min-w-0 break-words">
                                {course.title}
                              </h3>
                              {course.code && (
                                <button
                                  type="button"
                                  onClick={() => void copyCode(course.code)}
                                  title={t.tsCopyCode}
                                  className="shrink-0 rounded-lg border border-[#27272a] bg-[#0e0e10] hover:bg-[#18181b] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#fafafa] cursor-pointer"
                                >
                                  {course.code}
                                </button>
                              )}
                            </div>
                            <p className="text-[12.5px] text-[#a1a1aa] line-clamp-2 break-words">
                              {course.description || course.unit_title}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-[#27272a]">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-[#a1a1aa]">
                              <span>
                                <strong className="text-[#fafafa]">{cLessonsCount}</strong>{' '}
                                {t.tsLessonsCount}
                              </span>
                              <span>
                                <strong className="text-[#fafafa]">{cVideosCount}</strong>{' '}
                                {t.tsVideosCount}
                              </span>
                              <span>
                                <strong className="text-[#fafafa]">{cStudents}</strong>{' '}
                                {t.tsStudentsCount}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={savingCourse}
                                onClick={async () => {
                                  if (confirmDeleteCardId !== course.id) {
                                    setConfirmDeleteCardId(course.id);
                                    return;
                                  }
                                  setSavingCourse(true);
                                  try {
                                    await deleteCourseAsTeacher(userId, course.id);
                                    setCourses((prev) => prev.filter((c) => c.id !== course.id));
                                    setLessons((prev) =>
                                      prev.filter((l) => l.course_id !== course.id)
                                    );
                                    setTutorials((prev) =>
                                      prev.filter((tut) => tut.course_id !== course.id)
                                    );
                                    setConfirmDeleteCardId(null);
                                    onShowToast(t.tsCourseDeletedToast);
                                    void onCatalogSynced();
                                  } catch (err) {
                                    onShowToast(
                                      err instanceof Error ? err.message : t.toastSaveFailed
                                    );
                                  } finally {
                                    setSavingCourse(false);
                                  }
                                }}
                                className="rounded-xl border border-[#dc2626]/35 bg-[#dc2626]/10 hover:bg-[#dc2626]/20 disabled:opacity-50 px-2.5 py-1.5 text-[11.5px] font-semibold text-[#dc2626] transition-colors cursor-pointer"
                              >
                                {confirmDeleteCardId === course.id
                                  ? t.tsDeleteCourseConfirm
                                  : t.tsDeleteLesson}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedCourseId(course.id);
                                  setCourseTab('lessons');
                                  setLessonDraft(null);
                                  setVideoDraft(null);
                                  setConfirmDeleteCardId(null);
                                }}
                                className="keep-dark-btn rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] px-3.5 py-1.5 text-[12px] font-semibold text-[#18181b] transition-colors cursor-pointer"
                              >
                                {t.tsEditCourse}
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          ) : courseTab === 'lessons' ? (
            lessonDraft ? (
              /* SIMPLE GUIDED LESSON EDITOR */
              <form onSubmit={handleSaveLesson} className="space-y-4">
                <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-4 space-y-3.5">
                  <div>
                    <label className={LABEL_CLASS}>{t.tsLessonTitleLabel}</label>
                    <input
                      type="text"
                      required
                      maxLength={80}
                      value={lessonDraft.title}
                      onChange={(e) =>
                        setLessonDraft({ ...lessonDraft, title: e.target.value })
                      }
                      placeholder={t.tsLessonTitlePlaceholder}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className={`grid gap-3 ${compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-3'}`}>
                    <div>
                      <label className={LABEL_CLASS}>{t.tsLessonSectionNumLabel}</label>
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={lessonDraft.section_index}
                        onChange={(e) =>
                          setLessonDraft({
                            ...lessonDraft,
                            section_index: Math.max(1, Number(e.target.value) || 1),
                          })
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className={LABEL_CLASS}>{t.tsLessonSectionTitleLabel}</label>
                      <input
                        type="text"
                        maxLength={60}
                        value={lessonDraft.section_title}
                        onChange={(e) =>
                          setLessonDraft({ ...lessonDraft, section_title: e.target.value })
                        }
                        placeholder={t.tsLessonSectionTitlePlaceholder}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>{t.tsLessonSubtitleLabel}</label>
                    <input
                      type="text"
                      maxLength={100}
                      value={lessonDraft.subtitle}
                      onChange={(e) =>
                        setLessonDraft({ ...lessonDraft, subtitle: e.target.value })
                      }
                      placeholder={t.tsLessonSubtitlePlaceholder}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>

                {/* Questions Header */}
                <div className="flex items-center justify-between gap-3 pt-1">
                  <div>
                    <h3 className="text-[14px] font-bold text-[#fafafa]">
                      {t.tsQuestionsHeading} ({lessonDraft.questions.length})
                    </h3>
                    <p className="text-[11.5px] text-[#a1a1aa]">{t.tsQuestionsHint}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setLessonDraft({
                        ...lessonDraft,
                        questions: [...lessonDraft.questions, makeEmptyQuestion()],
                      })
                    }
                    className="rounded-xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-3 py-1.5 text-[12px] font-semibold text-[#fafafa] transition-colors cursor-pointer"
                  >
                    + {t.tsAddQuestion}
                  </button>
                </div>

                {/* Question Cards */}
                <div className="space-y-3.5">
                  {lessonDraft.questions.map((q, qIdx) => (
                    <div
                      key={qIdx}
                      className="rounded-2xl border border-[#27272a] bg-[#141416] p-4 space-y-3.5"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[12px] font-bold uppercase tracking-wider text-[#fafafa]">
                          {t.tsQuestionNumber} {qIdx + 1}
                        </span>
                        {lessonDraft.questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setLessonDraft({
                                ...lessonDraft,
                                questions: lessonDraft.questions.filter((_, i) => i !== qIdx),
                              })
                            }
                            className="text-[11.5px] font-medium text-[#dc2626] hover:underline cursor-pointer"
                          >
                            {t.tsDeleteLesson}
                          </button>
                        )}
                      </div>

                      <div>
                        <label className={LABEL_CLASS}>{t.tsQuestionPromptLabel}</label>
                        <input
                          type="text"
                          value={q.prompt}
                          onChange={(e) => {
                            const next = [...lessonDraft.questions];
                            next[qIdx] = { ...q, prompt: e.target.value };
                            setLessonDraft({ ...lessonDraft, questions: next });
                          }}
                          placeholder={t.tsQuestionPromptPlaceholder}
                          className={INPUT_CLASS}
                        />
                      </div>

                      <div>
                        <label className={LABEL_CLASS}>{t.tsQuestionFormulaLabel}</label>
                        <input
                          type="text"
                          value={q.formula}
                          onChange={(e) => {
                            const next = [...lessonDraft.questions];
                            next[qIdx] = { ...q, formula: e.target.value };
                            setLessonDraft({ ...lessonDraft, questions: next });
                          }}
                          placeholder={t.tsQuestionFormulaPlaceholder}
                          className={`${INPUT_CLASS} font-mono`}
                        />
                        {q.formula.trim() && (
                          <div className="mt-2 rounded-xl border border-[#27272a] bg-[#0e0e10] px-3 py-2 flex items-center gap-2 text-[12px] text-[#a1a1aa]">
                            <span>{t.tsQuestionFormulaPreview}:</span>
                            <span className="text-[#fafafa]">
                              <MathFormula math={q.formula} />
                            </span>
                          </div>
                        )}
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <label className="text-[10.5px] font-semibold uppercase tracking-[0.11em] text-[#a1a1aa]">
                            {t.tsQuestionOptionsLabel}
                          </label>
                          <span className="text-[11px] text-[#71717a]">
                            {t.tsQuestionOptionsHint}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {q.options.map((opt, optIdx) => {
                            const isCorrect = opt.trim() !== '' && q.correctAnswer === opt;
                            return (
                              <div key={optIdx} className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={!opt.trim()}
                                  title={t.tsQuestionMarkCorrect}
                                  onClick={() => {
                                    const next = [...lessonDraft.questions];
                                    next[qIdx] = { ...q, correctAnswer: opt };
                                    setLessonDraft({ ...lessonDraft, questions: next });
                                  }}
                                  className={`w-8 h-8 rounded-full border flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-35 ${
                                    isCorrect
                                      ? 'keep-dark-btn border-[#fafafa] bg-[#fafafa] text-[#18181b]'
                                      : 'border-[#3f3f46] bg-[#0e0e10] text-transparent hover:border-[#71717a]'
                                  }`}
                                >
                                  <svg
                                    xmlns="http://www.w3.org/2000/svg"
                                    width="14"
                                    height="14"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2.6"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  >
                                    <polyline points="20 6 9 17 4 12" />
                                  </svg>
                                </button>
                                <input
                                  type="text"
                                  value={opt}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    const next = [...lessonDraft.questions];
                                    const nextOpts = [...q.options];
                                    const wasCorrect = q.correctAnswer === opt && opt !== '';
                                    nextOpts[optIdx] = val;
                                    next[qIdx] = {
                                      ...q,
                                      options: nextOpts,
                                      correctAnswer: wasCorrect
                                        ? val
                                        : q.correctAnswer || (optIdx === 0 ? val : q.correctAnswer),
                                    };
                                    setLessonDraft({ ...lessonDraft, questions: next });
                                  }}
                                  placeholder={`${t.tsQuestionOptionPlaceholder} ${optIdx + 1}`}
                                  className={INPUT_CLASS}
                                />
                                {isCorrect && (
                                  <span className="shrink-0 text-[10.5px] font-semibold text-[#fafafa]">
                                    {t.tsQuestionCorrectBadge}
                                  </span>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label className={LABEL_CLASS}>{t.tsQuestionHintLabel}</label>
                        <input
                          type="text"
                          value={q.explanation}
                          onChange={(e) => {
                            const next = [...lessonDraft.questions];
                            next[qIdx] = { ...q, explanation: e.target.value };
                            setLessonDraft({ ...lessonDraft, questions: next });
                          }}
                          placeholder={t.tsQuestionHintPlaceholder}
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Save / Cancel Bar */}
                <div className="flex items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => setLessonDraft(null)}
                    className="rounded-xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-4 py-2.5 text-[12.5px] font-semibold text-[#fafafa] transition-colors cursor-pointer"
                  >
                    {t.setCancel}
                  </button>
                  <button
                    type="submit"
                    disabled={savingLesson}
                    className="keep-dark-btn rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] disabled:opacity-50 px-5 py-2.5 text-[12.5px] font-semibold text-[#18181b] transition-colors cursor-pointer"
                  >
                    {savingLesson ? t.tsSaving : t.tsSaveLesson}
                  </button>
                </div>
              </form>
            ) : (
              /* LESSONS LIST */
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[12.5px] text-[#a1a1aa]">{t.tsLessonsHint}</p>
                  <button
                    type="button"
                    onClick={openNewLessonEditor}
                    className="keep-dark-btn rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] px-4 py-2 text-[12.5px] font-semibold text-[#18181b] transition-colors cursor-pointer"
                  >
                    + {t.tsNewLesson}
                  </button>
                </div>

                {courseLessons.length === 0 ? (
                  <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-8 text-center space-y-2">
                    <p className="text-[15px] font-bold text-[#fafafa]">{t.tsNoLessonsTitle}</p>
                    <p className="text-[12.5px] text-[#a1a1aa]">{t.tsNoLessonsSub}</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {courseLessons.map((lesson, idx) => (
                      <div
                        key={lesson.id}
                        className="rounded-2xl border border-[#27272a] bg-[#141416] p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#a1a1aa]">
                            {t.homeSection} {lesson.section_index ?? 1} · {lesson.section_title || 'Grundlagen'} · #{idx + 1}
                          </p>
                          <h3 className="text-[14.5px] font-bold text-[#fafafa] truncate mt-0.5">
                            {lesson.title}
                          </h3>
                          {lesson.subtitle && (
                            <p className="text-[12px] text-[#a1a1aa] truncate mt-0.5">
                              {lesson.subtitle}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onPreviewLesson(lesson)}
                            className="rounded-xl border border-[#27272a] bg-[#18181b] hover:bg-[#27272a] px-3 py-1.5 text-[12px] font-medium text-[#fafafa] transition-colors cursor-pointer"
                          >
                            {t.tsPreviewLesson}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditLessonEditor(lesson)}
                            className="keep-dark-btn rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] px-3 py-1.5 text-[12px] font-semibold text-[#18181b] transition-colors cursor-pointer"
                          >
                            {t.tsEditCourse}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteLesson(lesson.id)}
                            className="rounded-xl border border-[#dc2626]/35 bg-[#dc2626]/10 hover:bg-[#dc2626]/20 px-3 py-1.5 text-[12px] font-semibold text-[#dc2626] transition-colors cursor-pointer"
                          >
                            {confirmDeleteLessonId === lesson.id
                              ? t.tsDeleteLessonConfirm
                              : t.tsDeleteLesson}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          ) : courseTab === 'videos' ? (
            videoDraft ? (
              /* SIMPLE GUIDED VIDEO UPLOAD / EDITOR */
              <form onSubmit={handleSaveVideo} className="space-y-4">
                <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-4 space-y-3.5">
                  <div>
                    <label className={LABEL_CLASS}>{t.tsVideoTitleLabel}</label>
                    <input
                      type="text"
                      required
                      maxLength={90}
                      value={videoDraft.title}
                      onChange={(e) =>
                        setVideoDraft({ ...videoDraft, title: e.target.value })
                      }
                      placeholder={t.tsVideoTitlePlaceholder}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>{t.tsVideoDescLabel}</label>
                    <textarea
                      rows={2}
                      maxLength={400}
                      value={videoDraft.description}
                      onChange={(e) =>
                        setVideoDraft({ ...videoDraft, description: e.target.value })
                      }
                      placeholder={t.tsVideoDescPlaceholder}
                      className={`${INPUT_CLASS} resize-none`}
                    />
                  </div>

                  <div>
                    <label className={LABEL_CLASS}>{t.tsVideoCategoryLabel}</label>
                    <div className="flex flex-wrap gap-1.5">
                      {CATEGORIES.map((cat) => {
                        const selected = videoDraft.category === cat;
                        return (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setVideoDraft({ ...videoDraft, category: cat })}
                            className={`rounded-full px-3 py-1 text-[12px] font-semibold transition-colors cursor-pointer ${
                              selected
                                ? 'keep-dark-btn bg-[#fafafa] text-[#18181b]'
                                : 'border border-[#27272a] bg-[#0e0e10] text-[#a1a1aa] hover:text-[#fafafa]'
                            }`}
                          >
                            {CATEGORY_LABELS[lang][cat] || cat}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Video Source Card */}
                <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-4 space-y-3.5">
                  <div className="grid grid-cols-2 rounded-xl border border-[#27272a] bg-[#0e0e10] p-1 gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setVideoDraft({ ...videoDraft, sourceMode: 'upload' })
                      }
                      className={`rounded-lg py-2 text-[12px] font-semibold transition-colors cursor-pointer ${
                        videoDraft.sourceMode === 'upload'
                          ? 'keep-dark-btn bg-[#fafafa] text-[#18181b]'
                          : 'text-[#a1a1aa] hover:text-[#fafafa]'
                      }`}
                    >
                      {t.tsVideoSourceUpload}
                    </button>
                    <button
                      type="button"
                      onClick={() => setVideoDraft({ ...videoDraft, sourceMode: 'link' })}
                      className={`rounded-lg py-2 text-[12px] font-semibold transition-colors cursor-pointer ${
                        videoDraft.sourceMode === 'link'
                          ? 'keep-dark-btn bg-[#fafafa] text-[#18181b]'
                          : 'text-[#a1a1aa] hover:text-[#fafafa]'
                      }`}
                    >
                      {t.tsVideoSourceLink}
                    </button>
                  </div>

                  {videoDraft.sourceMode === 'upload' ? (
                    <div className="space-y-2">
                      <input
                        ref={videoInputRef}
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime,video/ogg"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          if (file.size > 200 * 1024 * 1024) {
                            onShowToast(t.tsVideoPickHint);
                            return;
                          }
                          setSelectedVideoFile(file);
                        }}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => videoInputRef.current?.click()}
                        className="w-full rounded-xl border border-dashed border-[#3f3f46] bg-[#0e0e10] hover:bg-[#18181b] p-5 text-center space-y-1 transition-colors cursor-pointer"
                      >
                        <p className="text-[13px] font-semibold text-[#fafafa]">
                          {selectedVideoFile ? selectedVideoFile.name : t.tsVideoPickFile}
                        </p>
                        <p className="text-[11.5px] text-[#a1a1aa]">
                          {selectedVideoFile
                            ? `${t.tsVideoSelectedFile} · ${(
                                selectedVideoFile.size /
                                (1024 * 1024)
                              ).toFixed(1)} MB`
                            : videoDraft.video_url
                            ? `${t.tsVideoPickFile} (bereits hochgeladen)`
                            : t.tsVideoPickHint}
                        </p>
                      </button>
                    </div>
                  ) : (
                    <div>
                      <label className={LABEL_CLASS}>{t.tsVideoUrlLabel}</label>
                      <input
                        type="url"
                        value={videoDraft.video_url}
                        onChange={(e) =>
                          setVideoDraft({ ...videoDraft, video_url: e.target.value })
                        }
                        placeholder={t.tsVideoUrlPlaceholder}
                        className={INPUT_CLASS}
                      />
                    </div>
                  )}

                  {/* Optional Thumbnail */}
                  <div className="pt-1 flex items-center justify-between gap-3">
                    <input
                      ref={thumbInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setSelectedThumbFile(file);
                        setThumbPreviewUrl(URL.createObjectURL(file));
                      }}
                      className="hidden"
                    />
                    <div className="flex items-center gap-3 min-w-0">
                      {thumbPreviewUrl && (
                        <img
                          src={thumbPreviewUrl}
                          alt="Thumbnail"
                          className="w-16 h-10 rounded-lg object-cover border border-[#27272a] shrink-0"
                        />
                      )}
                      <span className="text-[12px] font-medium text-[#a1a1aa] truncate">
                        {selectedThumbFile ? selectedThumbFile.name : t.tsVideoThumbLabel}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => thumbInputRef.current?.click()}
                      className="rounded-xl border border-[#27272a] bg-[#18181b] hover:bg-[#27272a] px-3 py-1.5 text-[12px] font-semibold text-[#fafafa] transition-colors cursor-pointer shrink-0"
                    >
                      {t.tsVideoThumbPick}
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    disabled={savingVideo}
                    onClick={() => setVideoDraft(null)}
                    className="rounded-xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-4 py-2.5 text-[12.5px] font-semibold text-[#fafafa] transition-colors cursor-pointer"
                  >
                    {t.setCancel}
                  </button>
                  <button
                    type="submit"
                    disabled={savingVideo}
                    className="keep-dark-btn rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] disabled:opacity-50 px-5 py-2.5 text-[12.5px] font-semibold text-[#18181b] transition-colors cursor-pointer"
                  >
                    {savingVideo ? t.tsVideoUploading : t.tsVideoSave}
                  </button>
                </div>
              </form>
            ) : (
              /* VIDEOS LIST */
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[12.5px] text-[#a1a1aa]">{t.tsVideosHint}</p>
                  <button
                    type="button"
                    onClick={openNewVideoEditor}
                    className="keep-dark-btn rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] px-4 py-2 text-[12.5px] font-semibold text-[#18181b] transition-colors cursor-pointer"
                  >
                    + {t.tsNewVideo}
                  </button>
                </div>

                {courseTutorials.length === 0 ? (
                  <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-8 text-center space-y-2">
                    <p className="text-[15px] font-bold text-[#fafafa]">{t.tsNoVideosTitle}</p>
                    <p className="text-[12.5px] text-[#a1a1aa]">{t.tsNoVideosSub}</p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {courseTutorials.map((tut) => (
                      <div
                        key={tut.id}
                        className="rounded-2xl border border-[#27272a] bg-[#141416] p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-16 h-11 rounded-xl border border-[#27272a] bg-[#0e0e10] overflow-hidden shrink-0 flex items-center justify-center">
                            {tut.thumbnail_url ? (
                              <img
                                src={tut.thumbnail_url}
                                alt={tut.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                width="16"
                                height="16"
                                viewBox="0 0 24 24"
                                fill="currentColor"
                                className="text-[#a1a1aa]"
                              >
                                <polygon points="6 4 20 12 6 20 6 4" />
                              </svg>
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#a1a1aa]">
                              {CATEGORY_LABELS[lang][tut.category] || tut.category} · {tut.duration}
                            </p>
                            <h3 className="text-[14.5px] font-bold text-[#fafafa] truncate">
                              {tut.title}
                            </h3>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => onPreviewTutorial(tut)}
                            className="rounded-xl border border-[#27272a] bg-[#18181b] hover:bg-[#27272a] px-3 py-1.5 text-[12px] font-medium text-[#fafafa] transition-colors cursor-pointer"
                          >
                            {t.tsPreviewLesson}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditVideoEditor(tut)}
                            className="keep-dark-btn rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] px-3 py-1.5 text-[12px] font-semibold text-[#18181b] transition-colors cursor-pointer"
                          >
                            {t.tsEditCourse}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteVideo(tut)}
                            className="rounded-xl border border-[#dc2626]/35 bg-[#dc2626]/10 hover:bg-[#dc2626]/20 px-3 py-1.5 text-[12px] font-semibold text-[#dc2626] transition-colors cursor-pointer"
                          >
                            {confirmDeleteVideoId === tut.id
                              ? t.tsVideoDeleteConfirm
                              : t.tsDeleteLesson}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          ) : courseTab === 'analytics' ? (
            /* COURSE ANALYTICS TAB */
            <div className="space-y-4">
              {analyticsLoading ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2.5 text-[#a1a1aa] text-[12.5px]">
                  <div className="w-6 h-6 rounded-full border-2 border-[#27272a] border-t-[#fafafa] animate-spin" />
                  <span>{uiText.loadingAnalytics}</span>
                </div>
              ) : analyticsError ? (
                <div className="rounded-2xl border border-[#dc2626]/30 bg-[#dc2626]/10 p-5 text-[12.5px] text-[#fafafa]">
                  {analyticsError}
                </div>
              ) : !analytics || (analytics.enrolled_count === 0 && analytics.total_mistakes === 0) ? (
                <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-8 text-center space-y-2">
                  <p className="text-[15px] font-bold text-[#fafafa]">{uiText.noDataTitle}</p>
                  <p className="text-[12.5px] text-[#a1a1aa] max-w-md mx-auto leading-relaxed">
                    {uiText.noDataSub}
                  </p>
                </div>
              ) : (
                <>
                  {/* KPI Cards */}
                  <div className={`grid gap-3 ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
                    <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-4">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.11em] text-[#a1a1aa]">
                        {uiText.kpiEnrolled}
                      </p>
                      <p className="text-[24px] font-bold text-[#fafafa] mt-1">
                        {analytics.enrolled_count}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-4">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.11em] text-[#a1a1aa]">
                        {uiText.kpiActive7d}
                      </p>
                      <p className="text-[24px] font-bold text-[#fafafa] mt-1">
                        {analytics.active_students_7d}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-4">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.11em] text-[#a1a1aa]">
                        {uiText.kpiAvgMin7d}
                      </p>
                      <p className="text-[24px] font-bold text-[#fafafa] mt-1">
                        {analytics.avg_minutes_7d > 0
                          ? `${analytics.avg_minutes_7d} min`
                          : (analytics.avg_seconds_7d ?? 0) > 0
                          ? '< 1 min'
                          : '0 min'}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-4">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.11em] text-[#a1a1aa]">
                        {uiText.kpiCompletion}
                      </p>
                      <p className="text-[24px] font-bold text-[#fafafa] mt-1">
                        {analytics.avg_completion_pct}%
                      </p>
                    </div>
                  </div>

                  {/* Top Mistakes */}
                  <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-5 space-y-3">
                    <h3 className="text-[14px] font-bold text-[#fafafa]">
                      {uiText.topMistakesTitle}
                    </h3>
                    {analytics.top_mistakes.length === 0 ? (
                      <p className="text-[12.5px] text-[#a1a1aa]">—</p>
                    ) : (
                      <div className="space-y-2">
                        {analytics.top_mistakes.map((m, idx) => (
                          <div
                            key={`${m.lesson_title}-${idx}`}
                            className="rounded-xl border border-[#27272a] bg-[#0e0e10] p-3 flex flex-wrap items-start justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#a1a1aa]">
                                {m.lesson_title}
                              </p>
                              <p className="text-[13px] font-medium text-[#fafafa] mt-0.5 break-words">
                                <SmartMath text={m.question_prompt} />
                              </p>
                              {m.common_wrong_answer && (
                                <p className="text-[11.5px] text-[#a1a1aa] mt-1">
                                  {uiText.commonWrong}:{' '}
                                  <span className="text-[#fafafa]">
                                    <SmartMath text={m.common_wrong_answer} />
                                  </span>
                                </p>
                              )}
                            </div>
                            <span className="shrink-0 rounded-full border border-[#dc2626]/35 bg-[#dc2626]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#dc2626]">
                              {m.mistake_count} {uiText.mistakesLabel}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Hardest Lessons */}
                  <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-5 space-y-3">
                    <h3 className="text-[14px] font-bold text-[#fafafa]">
                      {uiText.hardestLessonsTitle}
                    </h3>
                    {analytics.hardest_lessons.length === 0 ? (
                      <p className="text-[12.5px] text-[#a1a1aa]">—</p>
                    ) : (
                      <div className="space-y-2">
                        {analytics.hardest_lessons.map((l) => (
                          <div
                            key={l.lesson_id}
                            className="rounded-xl border border-[#27272a] bg-[#0e0e10] p-3 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-[13px] font-semibold text-[#fafafa] truncate">
                                {l.lesson_title}
                              </p>
                              <p className="text-[11.5px] text-[#a1a1aa] mt-0.5">
                                {l.completions} {uiText.completionsLabel} · {uiText.avgScoreLabel}:{' '}
                                <span className="text-[#fafafa] font-semibold">{l.avg_score}%</span>
                              </p>
                            </div>
                            <span className="shrink-0 rounded-full border border-[#27272a] bg-[#18181b] px-2.5 py-0.5 text-[11px] font-semibold text-[#a1a1aa]">
                              {l.mistake_count} {uiText.mistakesLabel}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          ) : (
            /* COURSE & CODE SETTINGS TAB */
            <div className="space-y-4">
              {/* Join Code Share Card */}
              <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-5 space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
                  {t.tsSettingsCodeTitle}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#27272a] bg-[#0e0e10] px-4 py-3">
                  <span className="font-mono text-[24px] font-bold tracking-[0.14em] text-[#fafafa]">
                    {activeCourse.code || '—'}
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyCode(activeCourse.code)}
                    className="keep-dark-btn rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] px-4 py-2 text-[12px] font-semibold text-[#18181b] transition-colors cursor-pointer"
                  >
                    {t.tsCopyCode}
                  </button>
                </div>
                <p className="text-[12.5px] text-[#a1a1aa] leading-relaxed">
                  {t.tsSettingsCodeHowTo}
                </p>
              </div>

              {/* Edit Course Details */}
              <form
                onSubmit={handleSaveCourseDetails}
                className="rounded-2xl border border-[#27272a] bg-[#141416] p-5 space-y-3.5"
              >
                <div>
                  <label className={LABEL_CLASS}>{t.tsCourseNameLabel}</label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={editCourseName}
                    onChange={(e) => setEditCourseName(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>{t.tsCourseTopicLabel}</label>
                  <input
                    type="text"
                    maxLength={100}
                    value={editCourseTopic}
                    onChange={(e) => setEditCourseTopic(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className={LABEL_CLASS}>{t.tsCourseDescLabel}</label>
                  <textarea
                    rows={2}
                    maxLength={300}
                    value={editCourseDesc}
                    onChange={(e) => setEditCourseDesc(e.target.value)}
                    className={`${INPUT_CLASS} resize-none`}
                  />
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    type="submit"
                    disabled={savingCourse || !editCourseName.trim()}
                    className="keep-dark-btn rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] disabled:opacity-50 px-5 py-2.5 text-[12.5px] font-semibold text-[#18181b] transition-colors cursor-pointer"
                  >
                    {savingCourse ? t.tsSaving : t.tsSettingsSaveCourse}
                  </button>
                </div>
              </form>

              {/* Delete Course Danger Zone */}
              <div className="rounded-2xl border border-[#dc2626]/30 bg-[#dc2626]/5 p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#dc2626]">
                    {t.tsDangerZone}
                  </p>
                  <p className="text-[14px] font-bold text-[#fafafa] mt-0.5">
                    {t.tsDeleteCourse}
                  </p>
                  <p className="text-[12px] text-[#a1a1aa] mt-0.5">{t.tsDeleteCourseSub}</p>
                </div>
                <button
                  type="button"
                  disabled={savingCourse}
                  onClick={() => void handleDeleteCourse()}
                  className="rounded-xl border border-[#dc2626]/40 bg-[#dc2626]/15 hover:bg-[#dc2626]/25 disabled:opacity-50 px-4 py-2 text-[12.5px] font-semibold text-[#dc2626] transition-colors cursor-pointer"
                >
                  {confirmDeleteCourse ? t.tsDeleteCourseConfirm : t.tsDeleteCourse}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
