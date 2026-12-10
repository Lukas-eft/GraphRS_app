import React, { useMemo, useState } from 'react';
import {
  createCourseAsAdmin,
  deleteCourseAsAdmin,
  deleteLessonAsAdmin,
  upsertLessonAsAdmin,
} from '../../lib/api';
import { SCHOOL_CONFIGS, getSchoolConfig } from '../../lib/curriculum';
import { useI18n } from '../../lib/i18n';
import type { Course, Lesson, LessonQuestion, Tutorial } from '../../types/database';
import { AppleWheelSelect } from '../AppleWheelSelect';
import { MathFormula, SmartMath } from '../MathText';

interface AdminLessonEditorProps {
  compact?: boolean;
  courses: Course[];
  lessons: Lesson[];
  tutorials: Tutorial[];
  onCoursesChange: (next: Course[]) => void;
  onLessonsChange: (next: Lesson[]) => void;
  onPreviewLesson: (lesson: Lesson) => void;
  onShowToast: (msg: string) => void;
  onCatalogSynced: () => Promise<void>;
}

const LATEX_SNIPPETS = [
  { label: 'Bruch', code: '$\\frac{a}{b}$' },
  { label: 'x²', code: '$x^2$' },
  { label: '√', code: '$\\sqrt{x}$' },
  { label: '·', code: ' \\cdot ' },
  { label: 'π', code: '$\\pi$' },
  { label: '°', code: '^{\\circ}' },
];

const QUESTION_TEMPLATES: { id: string; label: string; create: (idx: number) => LessonQuestion }[] = [
  {
    id: 'equation',
    label: 'Gleichung',
    create: () => ({
      prompt: 'Löse die Gleichung nach $x$ auf.',
      formula: '$2x + 4 = 12$',
      options: ['$x = 4$', '$x = 3$', '$x = 5$', '$x = 6$'],
      correctAnswer: '$x = 4$',
      explanation: 'Erst $4$ subtrahieren ($2x = 8$), dann durch $2$ teilen: $x = 4$.',
    }),
  },
  {
    id: 'function',
    label: 'Funktion',
    create: () => ({
      prompt: 'Berechne den Funktionswert $f(3)$.',
      formula: '$f(x) = 2x - 1$',
      options: ['$5$', '$4$', '$6$', '$7$'],
      correctAnswer: '$5$',
      explanation: 'Setze $x = 3$ ein: $f(3) = 2 \\cdot 3 - 1 = 5$.',
    }),
  },
  {
    id: 'table',
    label: 'Wertetabelle',
    create: () => ({
      prompt: 'Welcher Wert fehlt in der Wertetabelle?',
      formula: '$f(x) = 2x + 1$',
      tableData: { x: ['0', '1', '2'], fx: ['1', '3', '?'] },
      options: ['$5$', '$4$', '$6$', '$7$'],
      correctAnswer: '$5$',
      explanation: 'Für $x = 2$ gilt $f(2) = 2 \\cdot 2 + 1 = 5$.',
    }),
  },
  {
    id: 'geometry',
    label: 'Geometrie',
    create: () => ({
      prompt: 'Berechne den Flächeninhalt eines Rechtecks mit $a = 6\\,\\text{cm}$ und $b = 4\\,\\text{cm}$.',
      formula: '$A = a \\cdot b$',
      options: ['$24\\,\\text{cm}^2$', '$20\\,\\text{cm}^2$', '$10\\,\\text{cm}^2$', '$28\\,\\text{cm}^2$'],
      correctAnswer: '$24\\,\\text{cm}^2$',
      explanation: 'Multipliziere beide Seiten: $6 \\cdot 4 = 24\\,\\text{cm}^2$.',
    }),
  },
];

const INPUT_CLASS =
  'w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3.5 py-2.5 text-[13px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b] transition-colors';

const LABEL_CLASS = 'block text-[12px] font-medium text-[#a1a1aa]';

function createEmptyQuestion(): LessonQuestion {
  return QUESTION_TEMPLATES[0].create(1);
}

interface LessonDraft {
  id?: string;
  course_id: string;
  section_index: number;
  section_title: string;
  sort_order: number;
  unit_label: string;
  title: string;
  subtitle: string;
  duration_minutes: number;
  xp_reward: number;
  node_type: 'lesson' | 'bonus';
  related_tutorial_id: string;
  curriculum_ref: string;
  questions: LessonQuestion[];
}

function createEmptyLessonDraft(courseId: string, courseLessons: Lesson[]): LessonDraft {
  const maxOrder = courseLessons.reduce((max, l) => Math.max(max, l.sort_order), 0);
  const lastSec = courseLessons[courseLessons.length - 1]?.section_index ?? 1;
  const lastSecTitle =
    courseLessons[courseLessons.length - 1]?.section_title || 'Grundlagen';
  return {
    course_id: courseId,
    section_index: lastSec,
    section_title: lastSecTitle,
    sort_order: maxOrder + 1,
    unit_label: `Lektion ${String(maxOrder + 1).padStart(2, '0')}`,
    title: '',
    subtitle: 'Übungen & Aufgaben',
    duration_minutes: 4,
    xp_reward: 60,
    node_type: 'lesson',
    related_tutorial_id: '',
    curriculum_ref: '',
    questions: [createEmptyQuestion()],
  };
}

type FocusTarget =
  | { qIdx: number; field: 'prompt' | 'formula' | 'explanation' }
  | { qIdx: number; field: 'option'; optIdx: number };

export const AdminLessonEditor: React.FC<AdminLessonEditorProps> = ({
  compact = false,
  courses,
  lessons,
  tutorials,
  onCoursesChange,
  onLessonsChange,
  onPreviewLesson,
  onShowToast,
  onCatalogSynced,
}) => {
  const { t } = useI18n();
  const [selectedCourseId, setSelectedCourseId] = useState<string>(courses[0]?.id || 'math-1');
  const [courseSearch, setCourseSearch] = useState('');
  const [showNewCourse, setShowNewCourse] = useState(false);
  const [confirmDeleteCourse, setConfirmDeleteCourse] = useState(false);
  const [deletingCourse, setDeletingCourse] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [templateMenuOpen, setTemplateMenuOpen] = useState(false);
  const [mobilePane, setMobilePane] = useState<'list' | 'editor'>('list');

  const [newCourseTitle, setNewCourseTitle] = useState('');
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseSchool, setNewCourseSchool] = useState('Gymnasium');
  const [newCourseBranch, setNewCourseBranch] = useState('NTG');
  const [newCourseGrade, setNewCourseGrade] = useState('10. Klasse');
  const [newCourseUnit, setNewCourseUnit] = useState('Neue Unterrichtseinheit.');
  const [creatingCourse, setCreatingCourse] = useState(false);

  const courseLessons = useMemo(
    () =>
      lessons
        .filter((l) => l.course_id === selectedCourseId)
        .sort((a, b) => {
          const secDiff = (a.section_index ?? 1) - (b.section_index ?? 1);
          return secDiff !== 0 ? secDiff : a.sort_order - b.sort_order;
        }),
    [lessons, selectedCourseId]
  );

  // Group sidebar lessons cleanly by Abschnitt (matching HomeView)
  const groupedLessons = useMemo(() => {
    const groups: { sectionIndex: number; sectionTitle: string; items: Lesson[] }[] = [];
    for (const l of courseLessons) {
      const secIdx = l.section_index ?? 1;
      const secTitle = l.section_title || `Abschnitt ${secIdx}`;
      const existing = groups.find((g) => g.sectionIndex === secIdx);
      if (existing) {
        existing.items.push(l);
      } else {
        groups.push({ sectionIndex: secIdx, sectionTitle: secTitle, items: [l] });
      }
    }
    return groups;
  }, [courseLessons]);

  const [draft, setDraft] = useState<LessonDraft>(() =>
    createEmptyLessonDraft(selectedCourseId, courseLessons)
  );
  const [activeQIdx, setActiveQIdx] = useState(0);
  const [focusTarget, setFocusTarget] = useState<FocusTarget>({ qIdx: 0, field: 'formula' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteActive, setConfirmDeleteActive] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const filteredCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    return courses.filter(
      (c) =>
        !q ||
        c.title.toLowerCase().includes(q) ||
        (c.code || '').toLowerCase().includes(q) ||
        (c.school_type || '').toLowerCase().includes(q)
    );
  }, [courses, courseSearch]);

  const handleSelectCourse = (courseId: string) => {
    setSelectedCourseId(courseId);
    const nextCourseLessons = lessons
      .filter((l) => l.course_id === courseId)
      .sort((a, b) => a.sort_order - b.sort_order);
    setDraft(createEmptyLessonDraft(courseId, nextCourseLessons));
    setActiveQIdx(0);
    setFormError(null);
    setConfirmDeleteActive(false);
    setConfirmDeleteCourse(false);
  };

  const handleDeleteSelectedCourse = async () => {
    const targetCourse = courses.find((c) => c.id === selectedCourseId);
    if (!targetCourse) return;
    if (!confirmDeleteCourse) {
      setConfirmDeleteCourse(true);
      return;
    }
    setDeletingCourse(true);
    try {
      await deleteCourseAsAdmin(targetCourse.id);
      const nextCourses = courses.filter((c) => c.id !== targetCourse.id);
      const nextLessons = lessons.filter((l) => l.course_id !== targetCourse.id);
      onCoursesChange(nextCourses);
      onLessonsChange(nextLessons);
      const fallbackId = nextCourses[0]?.id || '';
      setSelectedCourseId(fallbackId);
      setDraft(
        createEmptyLessonDraft(
          fallbackId,
          nextLessons.filter((l) => l.course_id === fallbackId)
        )
      );
      setConfirmDeleteCourse(false);
      await onCatalogSynced();
      onShowToast(`${t.admCourseDeletedToast} ${targetCourse.title}`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Löschen fehlgeschlagen.');
    } finally {
      setDeletingCourse(false);
    }
  };

  const handleLoadLesson = (l: Lesson, asDuplicate = false) => {
    setFormError(null);
    setConfirmDeleteActive(false);
    setActiveQIdx(0);
    setDetailsOpen(false);
    if (compact) setMobilePane('editor');
    setDraft({
      id: asDuplicate ? undefined : l.id,
      course_id: l.course_id,
      section_index: l.section_index ?? 1,
      section_title: l.section_title || 'Grundlagen',
      sort_order: asDuplicate ? courseLessons.length + 1 : l.sort_order,
      unit_label: l.unit_label,
      title: asDuplicate ? `${l.title} (Kopie)` : l.title,
      subtitle: l.subtitle,
      duration_minutes: l.duration_minutes,
      xp_reward: l.xp_reward,
      node_type: l.node_type,
      related_tutorial_id: l.related_tutorial_id || '',
      curriculum_ref: l.curriculum_ref || '',
      questions:
        l.questions.length > 0
          ? l.questions.map((q) => ({
              ...q,
              options: [...q.options],
              tableData: q.tableData
                ? { x: [...q.tableData.x], fx: [...q.tableData.fx] }
                : undefined,
            }))
          : [createEmptyQuestion()],
    });
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newCourseTitle.trim().length < 3) {
      onShowToast('Kurstitel muss mindestens 3 Zeichen haben.');
      return;
    }
    setCreatingCourse(true);
    try {
      const created = await createCourseAsAdmin({
        title: newCourseTitle,
        code: newCourseCode,
        school_type: newCourseSchool,
        branch: newCourseBranch,
        grade_level: newCourseGrade,
        section_label: `Lehrplan · ${newCourseSchool} ${newCourseGrade}`,
        unit_title: newCourseUnit,
      });
      onCoursesChange([...courses, created]);
      setSelectedCourseId(created.id);
      setDraft(createEmptyLessonDraft(created.id, []));
      setShowNewCourse(false);
      setNewCourseTitle('');
      setNewCourseCode('');
      await onCatalogSynced();
      onShowToast(`Kurs „${created.title}“ erstellt!`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Kurs konnte nicht erstellt werden.');
    } finally {
      setCreatingCourse(false);
    }
  };

  const updateQuestion = (qIdx: number, updater: (q: LessonQuestion) => LessonQuestion) => {
    setDraft((prev) => {
      const nextQs = [...prev.questions];
      if (!nextQs[qIdx]) return prev;
      nextQs[qIdx] = updater(nextQs[qIdx]);
      return { ...prev, questions: nextQs };
    });
  };

  const insertLatexSnippet = (snippet: string) => {
    const targetQ = draft.questions[focusTarget.qIdx] ? focusTarget.qIdx : activeQIdx;
    updateQuestion(targetQ, (q) => {
      if (focusTarget.field === 'option') {
        const nextOpts = [...q.options];
        const prevVal = nextOpts[focusTarget.optIdx] || '';
        const nextVal = prevVal + snippet;
        const otherStillHasCorrect = nextOpts.some(
          (o, i) => i !== focusTarget.optIdx && o === q.correctAnswer
        );
        nextOpts[focusTarget.optIdx] = nextVal;
        const wasCorrect = q.correctAnswer === prevVal && !otherStillHasCorrect;
        return {
          ...q,
          options: nextOpts,
          correctAnswer: wasCorrect ? nextVal : q.correctAnswer,
        };
      }
      return {
        ...q,
        [focusTarget.field]: (q[focusTarget.field] || '') + snippet,
      };
    });
  };

  const handleMoveQuestion = (idx: number, dir: -1 | 1) => {
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= draft.questions.length) return;
    setDraft((prev) => {
      const next = [...prev.questions];
      [next[idx], next[swapIdx]] = [next[swapIdx], next[idx]];
      return { ...prev, questions: next };
    });
    setActiveQIdx(swapIdx);
  };

  const validateDraft = (): string | null => {
    if (!draft.course_id) return 'Bitte wähle einen Kurs aus.';
    if (draft.title.trim().length < 2) return 'Bitte gib einen Lektionstitel ein.';
    if (draft.questions.length === 0) return 'Bitte füge mindestens eine Aufgabe hinzu.';
    for (let i = 0; i < draft.questions.length; i++) {
      const q = draft.questions[i];
      if (!q.prompt.trim()) return `Aufgabe ${i + 1}: Aufgabenstellung darf nicht leer sein.`;
      const trimmedOpts = q.options.map((o) => o.trim());
      if (trimmedOpts.some((o) => !o)) {
        return `Aufgabe ${i + 1}: Bitte alle 4 Antworten ausfüllen.`;
      }
      if (new Set(trimmedOpts).size !== trimmedOpts.length) {
        return `Aufgabe ${i + 1}: Antworten dürfen nicht doppelt vorkommen.`;
      }
      if (!trimmedOpts.includes(q.correctAnswer.trim())) {
        return `Aufgabe ${i + 1}: Bitte markiere die richtige Antwort.`;
      }
    }
    return null;
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationErr = validateDraft();
    if (validationErr) {
      setFormError(validationErr);
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      const cleanedQuestions: LessonQuestion[] = draft.questions.map((q) => {
        const cleanedOpts = q.options.map((o) => o.trim());
        return {
          prompt: q.prompt.trim(),
          formula: q.formula.trim(),
          tableData: q.tableData
            ? {
                x: q.tableData.x.map((v) => String(v ?? '').trim()),
                fx: q.tableData.fx.map((v) => String(v ?? '').trim()),
              }
            : undefined,
          options: cleanedOpts,
          correctAnswer: q.correctAnswer.trim(),
          explanation: q.explanation.trim(),
        };
      });

      const saved = await upsertLessonAsAdmin({
        id: draft.id,
        course_id: draft.course_id,
        section_index: Number(draft.section_index) || 1,
        section_title: draft.section_title.trim() || 'Grundlagen',
        sort_order: Number(draft.sort_order) || 1,
        unit_label: draft.unit_label.trim() || 'Lektion 01',
        title: draft.title.trim(),
        subtitle: draft.subtitle.trim() || 'Übungen & Aufgaben',
        duration_minutes: Math.max(1, Number(draft.duration_minutes) || 4),
        xp_reward: Math.max(10, Number(draft.xp_reward) || 60),
        node_type: draft.node_type,
        related_tutorial_id: draft.related_tutorial_id || null,
        curriculum_ref: draft.curriculum_ref.trim(),
        questions: cleanedQuestions,
      });

      const nextLessons = lessons.some((l) => l.id === saved.id)
        ? lessons.map((l) => (l.id === saved.id ? saved : l))
        : [...lessons, saved];
      onLessonsChange(nextLessons);
      setDraft((prev) => ({ ...prev, id: saved.id, questions: cleanedQuestions }));
      await onCatalogSynced();
      onShowToast(
        draft.id ? `Lektion „${saved.title}“ aktualisiert!` : `Lektion „${saved.title}“ erstellt!`
      );
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteCurrentLesson = async () => {
    if (!draft.id) return;
    const target = lessons.find((l) => l.id === draft.id);
    if (!target) return;
    setDeleting(true);
    try {
      await deleteLessonAsAdmin(target.id);
      const next = lessons.filter((item) => item.id !== target.id);
      onLessonsChange(next);
      setDraft(
        createEmptyLessonDraft(
          selectedCourseId,
          next.filter((x) => x.course_id === selectedCourseId)
        )
      );
      setConfirmDeleteActive(false);
      await onCatalogSynced();
      onShowToast(`Lektion „${target.title}“ gelöscht`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Löschen fehlgeschlagen.');
    } finally {
      setDeleting(false);
    }
  };

  const handlePreviewDraft = () => {
    const validationErr = validateDraft();
    if (validationErr) {
      setFormError(validationErr);
      return;
    }
    setFormError(null);
    onPreviewLesson({
      id: draft.id || 'preview-draft',
      course_id: draft.course_id,
      section_index: draft.section_index,
      section_title: draft.section_title,
      sort_order: draft.sort_order,
      unit_label: draft.unit_label || 'Vorschau',
      title: draft.title || 'Lektions-Vorschau',
      subtitle: draft.subtitle,
      duration_minutes: draft.duration_minutes,
      xp_reward: draft.xp_reward,
      node_type: draft.node_type,
      related_tutorial_id: draft.related_tutorial_id || null,
      curriculum_ref: draft.curriculum_ref,
      questions: draft.questions,
    });
  };

  const activeQ = draft.questions[activeQIdx] || draft.questions[0];
  const schoolCfg = getSchoolConfig(newCourseSchool);
  const loadedLesson = draft.id ? lessons.find((l) => l.id === draft.id) : undefined;

  const showList = !compact || mobilePane === 'list';
  const showEditor = !compact || mobilePane === 'editor';

  const courseOptions = useMemo(
    () => filteredCourses.map((c) => ({ id: c.id, label: c.title })),
    [filteredCourses]
  );
  const tutorialOptions = useMemo(
    () => [
      { id: '', label: 'Kein Video' },
      ...tutorials.map((t) => ({ id: t.id, label: t.title })),
    ],
    [tutorials]
  );

  return (
    <div
      className={`h-full grid gap-5 min-h-0 ${
        compact ? 'grid-cols-1' : 'grid-cols-12'
      }`}
    >
      {/* Left Sidebar: Clean SettingsView/ProfilView list style */}
      {showList && (
      <div
        className={`${
          compact ? 'col-span-1' : 'col-span-4'
        } h-full flex flex-col gap-4 min-h-0 animate-view-enter`}
      >
        {/* Course Selector */}
        <div className="shrink-0 space-y-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
              Kurs
            </span>
            <button
              type="button"
              onClick={() => setShowNewCourse((v) => !v)}
              className="text-[12px] font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
            >
              {showNewCourse ? 'Abbrechen' : '+ Neuer Kurs'}
            </button>
          </div>

          <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-3 space-y-2">
            {showNewCourse && (
              <div className="rounded-xl border border-[#27272a] bg-[#09090b] p-3 space-y-2.5 mb-1">
                <input
                  type="text"
                  value={newCourseTitle}
                  onChange={(e) => setNewCourseTitle(e.target.value)}
                  placeholder="Kurstitel (z. B. Gym 10 Zusatz)"
                  className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-3 py-2 text-[13px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newCourseCode}
                    onChange={(e) => setNewCourseCode(e.target.value)}
                    placeholder="Code (GYM-X)"
                    className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-3 py-2 font-mono text-[12px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b]"
                  />
                  <AppleWheelSelect
                    compact
                    label="Schulform"
                    value={newCourseSchool}
                    options={SCHOOL_CONFIGS.map((s) => ({ id: s.id, label: s.label }))}
                    onChange={(val) => {
                      const cfg = getSchoolConfig(val);
                      setNewCourseSchool(cfg.id);
                      setNewCourseBranch(cfg.branches[0].id);
                      setNewCourseGrade(cfg.defaultGrade);
                    }}
                  />
                  <AppleWheelSelect
                    compact
                    label="Zweig"
                    value={newCourseBranch}
                    options={[
                      ...schoolCfg.branches.map((b) => ({ id: b.id, label: b.shortLabel })),
                      { id: 'ALL', label: 'ALL' },
                    ]}
                    onChange={setNewCourseBranch}
                  />
                  <AppleWheelSelect
                    compact
                    label="Klasse"
                    value={newCourseGrade}
                    options={schoolCfg.grades.map((g) => ({ id: g, label: g }))}
                    onChange={setNewCourseGrade}
                  />
                </div>
                <input
                  type="text"
                  value={newCourseUnit}
                  onChange={(e) => setNewCourseUnit(e.target.value)}
                  placeholder="Kurzbeschreibung"
                  className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-3 py-2 text-[13px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b]"
                />
                <button
                  type="button"
                  disabled={creatingCourse}
                  onClick={handleCreateCourse}
                  className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] py-2 text-[12.5px] font-semibold transition-colors cursor-pointer"
                >
                  {creatingCourse ? 'Wird erstellt...' : 'Kurs anlegen'}
                </button>
              </div>
            )}

            <div className="relative">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#71717a"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
              >
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                type="text"
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                placeholder="Kurs suchen..."
                className="w-full rounded-xl border border-[#27272a] bg-[#09090b] pl-8 pr-3 py-2 text-[12.5px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b] transition-colors"
              />
            </div>

            <AppleWheelSelect
              compact
              value={selectedCourseId}
              options={courseOptions}
              onChange={handleSelectCourse}
              placeholder="Kurs wählen..."
            />

            {courses.length > 0 && selectedCourseId && (
              <div className="flex items-center justify-end gap-2 pt-1">
                {confirmDeleteCourse && (
                  <button
                    type="button"
                    disabled={deletingCourse}
                    onClick={() => setConfirmDeleteCourse(false)}
                    className="rounded-lg border border-[#27272a] bg-[#09090b] hover:bg-[#18181b] px-2.5 py-1 text-[11px] font-medium text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
                  >
                    {t.setCancel}
                  </button>
                )}
                <button
                  type="button"
                  disabled={deletingCourse}
                  onClick={() => void handleDeleteSelectedCourse()}
                  className="rounded-lg border border-[#dc2626]/35 bg-[#dc2626]/10 hover:bg-[#dc2626]/20 disabled:opacity-50 px-2.5 py-1 text-[11px] font-semibold text-[#dc2626] transition-colors cursor-pointer"
                >
                  {confirmDeleteCourse ? t.admDeleteCourseConfirm : t.admDeleteCourse}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Grouped Lessons List (exact SettingsView / ProfilView typography & spacing) */}
        <div className="flex-1 flex flex-col min-h-[260px] md:min-h-0 gap-2">
          <div className="shrink-0 flex items-center justify-between gap-2 px-1">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
              Lektionen ({courseLessons.length})
            </span>
            <button
              type="button"
              onClick={() => {
                setDraft(createEmptyLessonDraft(selectedCourseId, courseLessons));
                setActiveQIdx(0);
                setDetailsOpen(false);
                setConfirmDeleteActive(false);
                setFormError(null);
                if (compact) setMobilePane('editor');
              }}
              className="keep-dark-btn rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer"
            >
              + Neue Lektion
            </button>
          </div>

          <div className="flex-1 min-h-0 rounded-2xl border border-[#27272a] bg-[#141416] overflow-y-auto admin-scroll">
            {courseLessons.length === 0 ? (
              <div className="p-6 text-center text-[13px] text-[#a1a1aa]">
                Noch keine Lektionen in diesem Kurs.
              </div>
            ) : (
              groupedLessons.map((group) => (
                <div key={group.sectionIndex}>
                  <div className="sticky top-0 z-10 px-4 py-2 bg-[#141416]/95 backdrop-blur-sm border-b border-[#27272a] flex items-center justify-between">
                    <span className="text-[11.5px] font-medium text-[#71717a] truncate">
                      {String(group.sectionIndex).padStart(2, '0')} · {group.sectionTitle}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums text-[#71717a] shrink-0 ml-2">
                      {group.items.length}
                    </span>
                  </div>
                  <div className="divide-y divide-[#27272a]">
                    {group.items.map((l) => {
                      const isSelected = draft.id === l.id;
                      return (
                        <button
                          key={l.id}
                          type="button"
                          onClick={() => handleLoadLesson(l, false)}
                          className={`w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                            isSelected ? 'bg-[#18181b]' : 'hover:bg-[#18181b]/60'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              {isSelected && (
                                <span className="status-dot-accent w-1.5 h-1.5 rounded-full bg-[#fafafa] shrink-0" />
                              )}
                              <p className="text-[13.5px] font-semibold text-[#fafafa] truncate">
                                {l.title}
                              </p>
                            </div>
                            <p className="text-[11.5px] text-[#a1a1aa] mt-0.5 truncate">
                              {l.node_type === 'bonus'
                                ? 'Abschnitts-Bonus'
                                : `${l.questions.length} Aufgaben`}{' '}
                              · {l.duration_minutes} Min. · +{l.xp_reward} XP
                            </p>
                          </div>
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke={isSelected ? '#fafafa' : '#71717a'}
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="shrink-0"
                          >
                            <path d="m9 18 6-6-6-6" />
                          </svg>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
      )}

      {/* Right Pane: Intuitive Visual Lesson Builder */}
      {showEditor && (
      <form
        onSubmit={handleSaveLesson}
        className={`${
          compact ? 'col-span-1' : 'col-span-8'
        } h-full flex flex-col min-h-0 rounded-2xl border border-[#27272a] bg-[#141416] overflow-hidden animate-view-enter`}
      >
        {/* Sticky Header with Preview / Duplicate / Delete */}
        <div
          className={`shrink-0 ${
            compact ? 'px-4 py-3' : 'px-5 py-3.5'
          } border-b border-[#27272a] flex items-center justify-between gap-2.5`}
        >
          <div className="min-w-0 flex-1">
            {compact ? (
              <button
                type="button"
                onClick={() => setMobilePane('list')}
                className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#fafafa] hover:text-[#e4e4e7] cursor-pointer"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="m15 18-6-6 6-6" />
                </svg>
                <span className="truncate">
                  {draft.id ? 'Lektion bearbeiten' : 'Neue Lektion'}
                </span>
              </button>
            ) : (
              <>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
                  {draft.id ? 'Lektion bearbeiten' : 'Neue Lektion erstellen'}
                </p>
                <h2 className="text-[16px] font-bold tracking-tight text-[#fafafa] truncate mt-0.5">
                  {draft.title.trim() || 'Titel eingeben...'}
                </h2>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {loadedLesson && (
              <>
                {!compact && (
                  <button
                    type="button"
                    onClick={() => handleLoadLesson(loadedLesson, true)}
                    title="Lektion duplizieren"
                    className="rounded-xl border border-[#27272a] bg-[#09090b] hover:bg-[#18181b] px-2.5 py-2 text-[12px] font-medium text-[#e4e4e7] transition-colors cursor-pointer"
                  >
                    Duplizieren
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setConfirmDeleteActive((v) => !v)}
                  title="Lektion löschen"
                  aria-label="Lektion löschen"
                  className="w-8 h-8 rounded-xl border border-[#27272a] bg-[#09090b] hover:border-[#dc2626]/50 hover:bg-[#dc2626]/10 flex items-center justify-center text-[#a1a1aa] hover:text-[#dc2626] transition-colors cursor-pointer"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M3 6h18" />
                    <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                    <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                  </svg>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handlePreviewDraft}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#27272a] bg-[#18181b] hover:bg-[#27272a] px-3 py-1.5 text-[12px] font-semibold text-[#fafafa] transition-colors cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polygon points="6 3 20 12 6 21 6 3" />
              </svg>
              <span>Testen</span>
            </button>
          </div>
        </div>

        {/* Inline Delete Confirmation Banner */}
        {confirmDeleteActive && draft.id && (
          <div className="shrink-0 px-5 py-2.5 bg-[#dc2626]/10 border-b border-[#dc2626]/30 flex items-center justify-between gap-3">
            <span className="text-[12.5px] font-medium text-[#dc2626]">
              Diese Lektion wirklich dauerhaft löschen?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteActive(false)}
                className="rounded-lg border border-[#27272a] bg-[#141416] px-3 py-1 text-[12px] font-medium text-[#fafafa] cursor-pointer"
              >
                Abbrechen
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteCurrentLesson}
                className="rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] px-3 py-1 text-[12px] font-semibold text-white cursor-pointer"
              >
                {deleting ? 'Lösche...' : 'Löschen'}
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Builder Body */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto admin-scroll ${
            compact ? 'px-3.5 py-3.5 space-y-4' : 'px-5 py-4 space-y-5'
          }`}
        >
          {/* Step 1: Title + Optional Details */}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className={LABEL_CLASS}>Titel der Lektion *</label>
              <input
                type="text"
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                placeholder="z. B. Lineare Gleichungen · Grundlagen"
                className={INPUT_CLASS}
              />
            </div>

            <div className="rounded-xl border border-[#27272a] bg-[#09090b] overflow-hidden">
              <button
                type="button"
                onClick={() => setDetailsOpen((v) => !v)}
                className="w-full px-4 py-3 flex items-center justify-between gap-2 hover:bg-[#141416] transition-colors cursor-pointer"
              >
                <div className="text-left min-w-0">
                  <p className="text-[13px] font-semibold text-[#fafafa]">Einstellungen</p>
                  <p className="text-[11.5px] text-[#a1a1aa] mt-0.5 truncate">
                    Abschnitt {draft.section_index} ({draft.section_title}) · {draft.duration_minutes}{' '}
                    Min. · +{draft.xp_reward} XP ·{' '}
                    {draft.node_type === 'bonus' ? 'Bonus' : 'Lektion'}
                  </p>
                </div>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#a1a1aa"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className={`shrink-0 transition-transform duration-200 ${
                    detailsOpen ? 'rotate-180' : ''
                  }`}
                >
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>

              {detailsOpen && (
                <div className="p-4 pt-3 border-t border-[#27272a] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>Typ</label>
                    <AppleWheelSelect
                      compact
                      value={draft.node_type}
                      options={[
                        { id: 'lesson', label: 'Normale Lektion' },
                        { id: 'bonus', label: 'Abschnitts-Bonus' },
                      ]}
                      onChange={(val) =>
                        setDraft({ ...draft, node_type: val as 'lesson' | 'bonus' })
                      }
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>Abschnitt (Nr. &amp; Name)</label>
                    <div className="flex gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={draft.section_index}
                        onChange={(e) =>
                          setDraft({ ...draft, section_index: Number(e.target.value) || 1 })
                        }
                        className="w-14 rounded-xl border border-[#27272a] bg-[#141416] px-2.5 py-2 font-mono text-[13px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                      />
                      <input
                        type="text"
                        value={draft.section_title}
                        onChange={(e) => setDraft({ ...draft, section_title: e.target.value })}
                        placeholder="Abschnitt"
                        className="flex-1 min-w-0 rounded-xl border border-[#27272a] bg-[#141416] px-2.5 py-2 text-[13px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>Dauer (Min.) &amp; XP</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="number"
                        min={1}
                        value={draft.duration_minutes}
                        onChange={(e) =>
                          setDraft({ ...draft, duration_minutes: Number(e.target.value) || 1 })
                        }
                        className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-2.5 py-2 font-mono text-[13px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                      />
                      <input
                        type="number"
                        min={10}
                        step={5}
                        value={draft.xp_reward}
                        onChange={(e) =>
                          setDraft({ ...draft, xp_reward: Number(e.target.value) || 50 })
                        }
                        className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-2.5 py-2 font-mono text-[13px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>Untertitel</label>
                    <input
                      type="text"
                      value={draft.subtitle}
                      onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                      className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-3 py-2 text-[13px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>Reihenfolge</label>
                    <input
                      type="number"
                      min={1}
                      value={draft.sort_order}
                      onChange={(e) =>
                        setDraft({ ...draft, sort_order: Number(e.target.value) || 1 })
                      }
                      className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-3 py-2 font-mono text-[13px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>Hilfe-Video</label>
                    <AppleWheelSelect
                      compact
                      value={draft.related_tutorial_id}
                      options={tutorialOptions}
                      onChange={(val) => setDraft({ ...draft, related_tutorial_id: val })}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Step 2: Intuitive Questions Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#a1a1aa]">
                Aufgaben ({draft.questions.length})
              </span>

              <button
                type="button"
                onClick={() => setTemplateMenuOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-[#27272a] bg-[#09090b] hover:bg-[#18181b] px-2.5 py-1 text-[12px] font-medium text-[#fafafa] transition-colors cursor-pointer"
              >
                <span>{templateMenuOpen ? 'Schließen' : '+ Aufgabe'}</span>
              </button>
            </div>

            {templateMenuOpen && (
              <div className="animate-accordion-open grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-xl border border-[#27272a] bg-[#09090b] p-2.5">
                {QUESTION_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      const nextIdx = draft.questions.length;
                      setDraft({
                        ...draft,
                        questions: [...draft.questions, tpl.create(nextIdx + 1)],
                      });
                      setActiveQIdx(nextIdx);
                      setTemplateMenuOpen(false);
                    }}
                    className="rounded-xl border border-[#27272a] bg-[#141416] hover:bg-[#18181b] active:scale-[0.98] px-2.5 py-2 text-[12px] font-medium text-[#fafafa] transition-all cursor-pointer text-center"
                  >
                    + {tpl.label}
                  </button>
                ))}
              </div>
            )}

            {/* Question Tabs (horizontal scroll on mobile) + Reorder/Remove */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 flex-1">
                {draft.questions.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveQIdx(idx)}
                    className={
                      idx === activeQIdx
                        ? 'keep-dark-btn shrink-0 rounded-xl bg-[#fafafa] text-[#18181b] px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer'
                        : 'shrink-0 rounded-xl border border-[#27272a] bg-[#09090b] text-[#a1a1aa] hover:text-[#fafafa] px-3 py-1.5 text-[12px] font-medium transition-colors cursor-pointer'
                    }
                  >
                    {compact ? `#${idx + 1}` : `Aufgabe ${idx + 1}`}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={activeQIdx === 0}
                  onClick={() => handleMoveQuestion(activeQIdx, -1)}
                  className="w-8 h-8 rounded-lg border border-[#27272a] bg-[#09090b] hover:bg-[#18181b] disabled:opacity-35 flex items-center justify-center text-[#fafafa] transition-colors cursor-pointer"
                  title="Nach links"
                  aria-label="Aufgabe nach vorne"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m15 18-6-6 6-6" />
                  </svg>
                </button>
                <button
                  type="button"
                  disabled={activeQIdx >= draft.questions.length - 1}
                  onClick={() => handleMoveQuestion(activeQIdx, 1)}
                  className="w-8 h-8 rounded-lg border border-[#27272a] bg-[#09090b] hover:bg-[#18181b] disabled:opacity-35 flex items-center justify-center text-[#fafafa] transition-colors cursor-pointer"
                  title="Nach rechts"
                  aria-label="Aufgabe nach hinten"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="m9 18 6-6-6-6" />
                  </svg>
                </button>
                <button
                  type="button"
                  disabled={draft.questions.length <= 1}
                  onClick={() => {
                    if (draft.questions.length <= 1) return;
                    const next = draft.questions.filter((_, i) => i !== activeQIdx);
                    setDraft({ ...draft, questions: next });
                    setActiveQIdx(Math.max(0, activeQIdx - 1));
                  }}
                  className="w-8 h-8 rounded-lg border border-[#27272a] bg-[#09090b] hover:border-[#dc2626]/50 hover:bg-[#dc2626]/10 disabled:opacity-35 flex items-center justify-center text-[#a1a1aa] hover:text-[#dc2626] transition-colors cursor-pointer"
                  title="Aufgabe entfernen"
                  aria-label="Aufgabe entfernen"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M18 6 6 18" />
                    <path d="m6 6 12 12" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Active Question Card */}
            {activeQ && (
              <div
                className={`rounded-2xl border border-[#27272a] bg-[#09090b] ${
                  compact ? 'p-3.5 space-y-3.5' : 'p-4 space-y-4'
                }`}
              >
                {/* Question & Formula */}
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className={LABEL_CLASS}>Aufgabenstellung</label>
                      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                        {LATEX_SNIPPETS.map((s) => (
                          <button
                            key={s.label}
                            type="button"
                            onClick={() => insertLatexSnippet(s.code)}
                            title={`Einfügen: ${s.code}`}
                            className="shrink-0 rounded-md border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-2 py-0.5 font-mono text-[11px] text-[#e4e4e7] transition-colors cursor-pointer"
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={activeQ.prompt}
                    onFocus={() => setFocusTarget({ qIdx: activeQIdx, field: 'prompt' })}
                    onChange={(e) =>
                      updateQuestion(activeQIdx, (q) => ({ ...q, prompt: e.target.value }))
                    }
                    placeholder="z. B. Löse die Gleichung nach $x$ auf."
                    className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-3.5 py-2.5 text-[13px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b]"
                  />

                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>Hauptformel (optional)</label>
                    <input
                      type="text"
                      value={activeQ.formula}
                      onFocus={() => setFocusTarget({ qIdx: activeQIdx, field: 'formula' })}
                      onChange={(e) =>
                        updateQuestion(activeQIdx, (q) => ({ ...q, formula: e.target.value }))
                      }
                      placeholder="z. B. $2x + 4 = 12$"
                      className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-3.5 py-2.5 font-mono text-[13px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b]"
                    />
                  </div>

                  {/* Unified Live Preview Card */}
                  {(activeQ.prompt.trim() || activeQ.formula.trim()) && (
                    <div className="math-grid rounded-xl border border-[#27272a] bg-[#141416] px-4 py-3 space-y-2">
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-[#71717a]">
                        Live-Vorschau
                      </p>
                      {activeQ.prompt.trim() && (
                        <div className="text-[13.5px] font-medium text-[#fafafa]">
                          <SmartMath text={activeQ.prompt} />
                        </div>
                      )}
                      {activeQ.formula.trim() && (
                        <div className="pt-1 text-center text-[15px] text-[#fafafa] overflow-x-auto no-scrollbar">
                          <MathFormula math={activeQ.formula} />
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 4 Answer Options */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className={LABEL_CLASS}>Antworten</label>
                    <span className="text-[11px] text-[#71717a]">
                      Kreis = richtige Lösung
                    </span>
                  </div>
                  <div
                    className={`grid gap-2 ${
                      compact ? 'grid-cols-1' : 'grid-cols-1 sm:grid-cols-2'
                    }`}
                  >
                    {activeQ.options.map((opt, optIdx) => {
                      const isRight = activeQ.correctAnswer === opt && opt.trim().length > 0;
                      return (
                        <div
                          key={optIdx}
                          className={`rounded-xl border p-2.5 space-y-2 transition-colors ${
                            isRight
                              ? 'border-[#fafafa] bg-[#18181b]'
                              : 'border-[#27272a] bg-[#141416]'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                updateQuestion(activeQIdx, (q) => ({ ...q, correctAnswer: opt }))
                              }
                              aria-label={`Antwort ${optIdx + 1} als richtig markieren`}
                              aria-pressed={isRight}
                              className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                                isRight
                                  ? 'keep-dark-btn border-[#fafafa] bg-[#fafafa] text-[#18181b]'
                                  : 'border-[#3f3f46] bg-[#09090b] hover:border-[#71717a]'
                              }`}
                            >
                              {isRight && (
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  width="11"
                                  height="11"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="3"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                >
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                              )}
                            </button>
                            <input
                              type="text"
                              value={opt}
                              onFocus={() =>
                                setFocusTarget({ qIdx: activeQIdx, field: 'option', optIdx })
                              }
                              onChange={(e) => {
                                const nextVal = e.target.value;
                                updateQuestion(activeQIdx, (q) => {
                                  const nextOpts = [...q.options];
                                  const otherStillHasCorrect = nextOpts.some(
                                    (o, i) => i !== optIdx && o === q.correctAnswer
                                  );
                                  const wasCorrect =
                                    q.correctAnswer === nextOpts[optIdx] && !otherStillHasCorrect;
                                  nextOpts[optIdx] = nextVal;
                                  return {
                                    ...q,
                                    options: nextOpts,
                                    correctAnswer: wasCorrect ? nextVal : q.correctAnswer,
                                  };
                                });
                              }}
                              placeholder={`Antwort ${optIdx + 1}`}
                              className="flex-1 min-w-0 rounded-lg border border-[#27272a] bg-[#09090b] px-2.5 py-1.5 font-mono text-[12.5px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b]"
                            />
                          </div>
                          {opt.includes('$') && (
                            <div className="text-center text-[12.5px] text-[#e4e4e7]">
                              <SmartMath text={opt} />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Explanation */}
                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>Lösungsweg / Erklärung</label>
                  <textarea
                    rows={2}
                    value={activeQ.explanation}
                    onFocus={() => setFocusTarget({ qIdx: activeQIdx, field: 'explanation' })}
                    onChange={(e) =>
                      updateQuestion(activeQIdx, (q) => ({ ...q, explanation: e.target.value }))
                    }
                    placeholder="Kurze Erklärung nach dem Antworten..."
                    className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-3.5 py-2.5 text-[13px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b]"
                  />
                </div>

                {/* Optional Value Table */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[#27272a] bg-[#141416] px-3.5 py-2.5">
                    <div>
                      <p className="text-[13px] font-semibold text-[#fafafa]">Wertetabelle</p>
                      <p className="text-[11.5px] text-[#a1a1aa]">
                        Optional x- und f(x)-Werte einblenden
                      </p>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={Boolean(activeQ.tableData)}
                      onClick={() => {
                        const enabled = !activeQ.tableData;
                        updateQuestion(activeQIdx, (q) => ({
                          ...q,
                          tableData: enabled
                            ? { x: ['0', '1', '2'], fx: ['1', '3', '?'] }
                            : undefined,
                        }));
                      }}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                        activeQ.tableData ? 'bg-[#fafafa]' : 'bg-[#27272a]'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full transition-transform ${
                          activeQ.tableData
                            ? 'translate-x-6 bg-[#18181b]'
                            : 'translate-x-1 bg-[#71717a]'
                        }`}
                      />
                    </button>
                  </div>

                  {activeQ.tableData && (
                    <div className="rounded-xl border border-[#27272a] bg-[#141416] p-3 space-y-2">
                      <div className="grid grid-cols-4 gap-2 items-center">
                        <span className="font-mono text-[12px] font-semibold text-[#a1a1aa] text-center">
                          x
                        </span>
                        {activeQ.tableData.x.map((val, ti) => (
                          <input
                            key={ti}
                            type="text"
                            value={val}
                            onChange={(e) => {
                              const nextX = [...activeQ.tableData!.x];
                              nextX[ti] = e.target.value;
                              updateQuestion(activeQIdx, (q) => ({
                                ...q,
                                tableData: { ...q.tableData!, x: nextX },
                              }));
                            }}
                            className="rounded-lg border border-[#27272a] bg-[#09090b] px-2 py-1.5 text-center font-mono text-[12.5px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                          />
                        ))}
                      </div>
                      <div className="grid grid-cols-4 gap-2 items-center">
                        <span className="font-mono text-[12px] font-semibold text-[#a1a1aa] text-center">
                          f(x)
                        </span>
                        {activeQ.tableData.fx.map((val, ti) => (
                          <input
                            key={ti}
                            type="text"
                            value={val}
                            onChange={(e) => {
                              const nextFx = [...activeQ.tableData!.fx];
                              nextFx[ti] = e.target.value;
                              updateQuestion(activeQIdx, (q) => ({
                                ...q,
                                tableData: { ...q.tableData!, fx: nextFx },
                              }));
                            }}
                            className="rounded-lg border border-[#27272a] bg-[#09090b] px-2 py-1.5 text-center font-mono text-[12.5px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Bottom Save Bar */}
        <div className="shrink-0 px-5 py-3.5 border-t border-[#27272a] bg-[#141416] space-y-2.5">
          {formError && (
            <p className="text-[12px] text-[#dc2626] bg-[#dc2626]/10 border border-[#dc2626]/30 rounded-xl px-3.5 py-2">
              {formError}
            </p>
          )}
          <button
            type="submit"
            disabled={saving}
            className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] active:scale-[0.99] disabled:opacity-60 text-[#18181b] py-2.5 text-[13.5px] font-semibold transition-all cursor-pointer"
          >
            {saving
              ? 'Lektion wird gespeichert...'
              : draft.id
              ? 'Änderungen speichern'
              : 'Lektion veröffentlichen'}
          </button>
        </div>
      </form>
      )}
    </div>
  );
};
