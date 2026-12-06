import React, { useMemo, useState } from 'react';
import {
  createCourseAsAdmin,
  deleteLessonAsAdmin,
  upsertLessonAsAdmin,
} from '../../lib/api';
import { SCHOOL_CONFIGS, getSchoolConfig } from '../../lib/curriculum';
import type { Course, Lesson, LessonQuestion, Tutorial } from '../../types/database';
import { MathFormula, SmartMath } from '../MathText';

interface AdminLessonEditorProps {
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
  { label: 'x', code: '$x$' },
  { label: 'Bruch', code: '$\\frac{a}{b}$' },
  { label: 'x²', code: '$x^2$' },
  { label: '√x', code: '$\\sqrt{x}$' },
  { label: '·', code: ' \\cdot ' },
  { label: 'π', code: '$\\pi$' },
  { label: 'Grad', code: '^{\\circ}' },
  { label: '∫', code: '$\\int_{0}^{2} x \\, dx$' },
  { label: 'Vektor', code: '$\\vec{v}$' },
];

const INPUT_CLASS =
  'w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 py-2 text-[13px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b] transition-colors';

const LABEL_CLASS = 'block text-[12px] font-medium text-[#a1a1aa]';

function createEmptyQuestion(idx = 1): LessonQuestion {
  return {
    prompt: `Aufgabe ${idx}: Löse die Gleichung nach $x$ auf.`,
    formula: '$2x + 4 = 12$',
    options: ['$x = 4$', '$x = 3$', '$x = 5$', '$x = 6$'],
    correctAnswer: '$x = 4$',
    explanation: 'Subtrahiere $4$ und teile durch $2$: $x = 4$.',
  };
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
    questions: [createEmptyQuestion(1)],
  };
}

type FocusTarget =
  | { qIdx: number; field: 'prompt' | 'formula' | 'explanation' }
  | { qIdx: number; field: 'option'; optIdx: number };

export const AdminLessonEditor: React.FC<AdminLessonEditorProps> = ({
  courses,
  lessons,
  tutorials,
  onCoursesChange,
  onLessonsChange,
  onPreviewLesson,
  onShowToast,
  onCatalogSynced,
}) => {
  const [selectedCourseId, setSelectedCourseId] = useState<string>(courses[0]?.id || 'math-1');
  const [courseSearch, setCourseSearch] = useState('');
  const [showNewCourse, setShowNewCourse] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);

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

  const [draft, setDraft] = useState<LessonDraft>(() =>
    createEmptyLessonDraft(selectedCourseId, courseLessons)
  );
  const [activeQIdx, setActiveQIdx] = useState(0);
  const [focusTarget, setFocusTarget] = useState<FocusTarget>({ qIdx: 0, field: 'formula' });
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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
    setConfirmDeleteId(null);
  };

  const handleLoadLesson = (l: Lesson, asDuplicate = false) => {
    setFormError(null);
    setConfirmDeleteId(null);
    setActiveQIdx(0);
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
          : [createEmptyQuestion(1)],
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
      if (!q.prompt.trim()) return `Aufgabe ${i + 1}: Fragestellung darf nicht leer sein.`;
      const trimmedOpts = q.options.map((o) => o.trim());
      if (trimmedOpts.some((o) => !o)) {
        return `Aufgabe ${i + 1}: Alle 4 Antwort-Optionen müssen ausgefüllt sein.`;
      }
      if (new Set(trimmedOpts).size !== trimmedOpts.length) {
        return `Aufgabe ${i + 1}: Antwort-Optionen dürfen keine Duplikate enthalten.`;
      }
      if (!trimmedOpts.includes(q.correctAnswer.trim())) {
        return `Aufgabe ${i + 1}: Bitte markiere eine gültige richtige Antwort.`;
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
                x: q.tableData.x.map((v) => v.trim()),
                fx: q.tableData.fx.map((v) => v.trim()),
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

  const handleDeleteLesson = async (l: Lesson) => {
    setDeletingId(l.id);
    try {
      await deleteLessonAsAdmin(l.id);
      const next = lessons.filter((item) => item.id !== l.id);
      onLessonsChange(next);
      if (draft.id === l.id) {
        setDraft(
          createEmptyLessonDraft(
            selectedCourseId,
            next.filter((x) => x.course_id === selectedCourseId)
          )
        );
      }
      setConfirmDeleteId(null);
      await onCatalogSynced();
      onShowToast(`Lektion „${l.title}“ gelöscht`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Löschen fehlgeschlagen.');
    } finally {
      setDeletingId(null);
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

  return (
    <div className="md:h-full grid grid-cols-1 md:grid-cols-12 gap-5 md:min-h-0">
      {/* Left Sidebar: Full-height split-pane with independent scrolling */}
      <div className="md:col-span-4 md:h-full flex flex-col gap-3.5 md:min-h-0">
        {/* Course Picker */}
        <div className="shrink-0 space-y-2">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
              Kurs
            </span>
            <button
              type="button"
              onClick={() => setShowNewCourse((v) => !v)}
              className="rounded-lg border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-2.5 py-1 text-[11.5px] font-medium text-[#fafafa] transition-colors cursor-pointer"
            >
              {showNewCourse ? 'Abbrechen' : '+ Neuer Kurs'}
            </button>
          </div>

          <div className="rounded-2xl border border-[#27272a] bg-[#141416] p-3 space-y-2">
            {showNewCourse && (
              <div className="rounded-xl border border-[#27272a] bg-[#09090b] p-3 space-y-2">
                <input
                  type="text"
                  value={newCourseTitle}
                  onChange={(e) => setNewCourseTitle(e.target.value)}
                  placeholder="Kurstitel (z. B. Gym 10 Zusatz)"
                  className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-2.5 py-1.5 text-[12.5px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={newCourseCode}
                    onChange={(e) => setNewCourseCode(e.target.value)}
                    placeholder="Code (GYM-X)"
                    className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-2.5 py-1.5 font-mono text-[12px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b]"
                  />
                  <select
                    value={newCourseSchool}
                    onChange={(e) => {
                      const cfg = getSchoolConfig(e.target.value);
                      setNewCourseSchool(cfg.id);
                      setNewCourseBranch(cfg.branches[0].id);
                      setNewCourseGrade(cfg.defaultGrade);
                    }}
                    className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-2.5 py-1.5 text-[12.5px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                  >
                    {SCHOOL_CONFIGS.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                  <select
                    value={newCourseBranch}
                    onChange={(e) => setNewCourseBranch(e.target.value)}
                    className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-2.5 py-1.5 text-[12.5px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                  >
                    {schoolCfg.branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.shortLabel}
                      </option>
                    ))}
                    <option value="ALL">ALL</option>
                  </select>
                  <select
                    value={newCourseGrade}
                    onChange={(e) => setNewCourseGrade(e.target.value)}
                    className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-2.5 py-1.5 text-[12.5px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                  >
                    {schoolCfg.grades.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  value={newCourseUnit}
                  onChange={(e) => setNewCourseUnit(e.target.value)}
                  placeholder="Kurzbeschreibung"
                  className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-2.5 py-1.5 text-[12.5px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b]"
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
                placeholder="Kurs filtern..."
                className="w-full rounded-xl border border-[#27272a] bg-[#09090b] pl-8 pr-3 py-1.5 text-[12.5px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b] transition-colors"
              />
            </div>

            <select
              value={selectedCourseId}
              onChange={(e) => handleSelectCourse(e.target.value)}
              className="w-full rounded-xl border border-[#27272a] bg-[#09090b] px-3 py-2 text-[12.5px] font-medium text-[#fafafa] focus:outline-none focus:border-[#52525b] transition-colors"
            >
              {filteredCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Lessons List (fills remaining sidebar height & scrolls smoothly) */}
        <div className="flex-1 flex flex-col min-h-[260px] md:min-h-0 gap-2">
          <div className="shrink-0 flex items-center justify-between gap-2 px-0.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
              Lektionen ({courseLessons.length})
            </span>
            <button
              type="button"
              onClick={() => {
                setDraft(createEmptyLessonDraft(selectedCourseId, courseLessons));
                setActiveQIdx(0);
                setDetailsOpen(true);
                setFormError(null);
              }}
              className="keep-dark-btn rounded-lg bg-[#fafafa] hover:bg-[#e4e4e7] text-[#18181b] px-2.5 py-1 text-[11.5px] font-semibold transition-colors cursor-pointer"
            >
              + Neue Lektion
            </button>
          </div>

          <div className="flex-1 min-h-0 rounded-2xl border border-[#27272a] bg-[#141416] divide-y divide-[#27272a] overflow-y-auto admin-scroll">
            {courseLessons.length === 0 ? (
              <div className="p-6 text-center text-[12.5px] text-[#a1a1aa]">
                Noch keine Lektionen in diesem Kurs.
              </div>
            ) : (
              courseLessons.map((l) => {
                const isSelected = draft.id === l.id;
                const isConfirming = confirmDeleteId === l.id;
                return (
                  <div
                    key={l.id}
                    className={`px-3.5 py-3 transition-colors ${
                      isSelected ? 'bg-[#18181b]' : 'hover:bg-[#18181b]/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleLoadLesson(l, false)}
                        className="text-left min-w-0 flex-1 cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5">
                          {isSelected && (
                            <span className="status-dot-accent w-1.5 h-1.5 rounded-full bg-[#fafafa] shrink-0" />
                          )}
                          <p className="text-[11px] font-medium text-[#a1a1aa] truncate">
                            Abschnitt {l.section_index ?? 1} · #{l.sort_order} ·{' '}
                            {l.node_type === 'bonus' ? 'Bonus' : `${l.questions.length} Aufgaben`}
                          </p>
                        </div>
                        <p className="text-[13.5px] font-semibold text-[#fafafa] truncate mt-0.5">
                          {l.title}
                        </p>
                        <p className="text-[11.5px] font-mono tabular-nums text-[#71717a] mt-0.5">
                          +{l.xp_reward} XP · {l.duration_minutes} Min.
                        </p>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleLoadLesson(l, true)}
                          title="Duplizieren"
                          aria-label="Duplizieren"
                          className="w-7 h-7 rounded-lg border border-[#27272a] bg-[#09090b] hover:bg-[#27272a] flex items-center justify-center text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="13"
                            height="13"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                            <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(isConfirming ? null : l.id)}
                          title="Löschen"
                          aria-label="Löschen"
                          className="w-7 h-7 rounded-lg border border-[#27272a] bg-[#09090b] hover:border-[#dc2626]/50 hover:bg-[#dc2626]/10 flex items-center justify-center text-[#a1a1aa] hover:text-[#dc2626] transition-colors cursor-pointer"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="13"
                            height="13"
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
                      </div>
                    </div>

                    {isConfirming && (
                      <div className="mt-2.5 pt-2.5 border-t border-[#27272a] flex items-center justify-between gap-2">
                        <span className="text-[12px] font-medium text-[#dc2626]">
                          Lektion löschen?
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-[#27272a] bg-[#09090b] hover:bg-[#27272a] px-2.5 py-1 text-[11.5px] font-medium text-[#e4e4e7] transition-colors cursor-pointer"
                          >
                            Abbrechen
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === l.id}
                            onClick={() => handleDeleteLesson(l)}
                            className="rounded-lg bg-[#dc2626] hover:bg-[#b91c1c] px-2.5 py-1 text-[11.5px] font-semibold text-white transition-colors cursor-pointer"
                          >
                            {deletingId === l.id ? '...' : 'Löschen'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Right Pane: Sticky Header + Smooth Scrollable Body + Sticky Footer */}
      <form
        onSubmit={handleSaveLesson}
        className="md:col-span-8 md:h-full flex flex-col md:min-h-0 rounded-2xl border border-[#27272a] bg-[#141416] overflow-hidden"
      >
        {/* Sticky Editor Header */}
        <div className="shrink-0 px-5 py-3.5 border-b border-[#27272a] flex items-center justify-between gap-3 flex-wrap">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#a1a1aa]">
              {draft.id ? 'Lektion bearbeiten' : 'Neue Lektion'}
            </p>
            <h2 className="text-[16px] font-bold tracking-tight text-[#fafafa] truncate mt-0.5">
              {draft.title.trim() || 'Unbenannte Lektion'}
            </h2>
          </div>
          <button
            type="button"
            onClick={handlePreviewDraft}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#27272a] bg-[#18181b] hover:bg-[#27272a] px-3.5 py-2 text-[12.5px] font-semibold text-[#fafafa] transition-colors cursor-pointer shrink-0"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polygon points="6 3 20 12 6 21 6 3" />
            </svg>
            <span>Als Schüler testen</span>
          </button>
        </div>

        {/* Scrollable Editor Body */}
        <div className="flex-1 min-h-0 overflow-y-auto admin-scroll px-5 py-4 space-y-5">
          {/* Primary Title + Collapsible Metadata Accordion */}
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2 space-y-1.5">
                <label className={LABEL_CLASS}>Lektionstitel *</label>
                <input
                  type="text"
                  value={draft.title}
                  onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                  placeholder="z. B. Lineare Gleichungen · Grundlagen"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="space-y-1.5">
                <label className={LABEL_CLASS}>Typ</label>
                <select
                  value={draft.node_type}
                  onChange={(e) =>
                    setDraft({ ...draft, node_type: e.target.value as 'lesson' | 'bonus' })
                  }
                  className={INPUT_CLASS}
                >
                  <option value="lesson">Normale Lektion</option>
                  <option value="bonus">Abschnitts-Bonus</option>
                </select>
              </div>
            </div>

            {/* Collapsible Details Accordion (keeps form compact & scannable) */}
            <div className="rounded-xl border border-[#27272a] bg-[#09090b] overflow-hidden">
              <button
                type="button"
                onClick={() => setDetailsOpen((v) => !v)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-[#141416] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2 text-left min-w-0">
                  <span className="text-[12.5px] font-semibold text-[#fafafa]">
                    Lektions-Details
                  </span>
                  <span className="text-[12px] text-[#71717a] truncate">
                    Abschnitt {draft.section_index} · {draft.duration_minutes} Min. · +{draft.xp_reward} XP
                  </span>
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
                <div className="p-3.5 pt-2 border-t border-[#27272a] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>Abschnitt (Nr. &amp; Titel)</label>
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
                        placeholder="Abschnittstitel"
                        className="flex-1 min-w-0 rounded-xl border border-[#27272a] bg-[#141416] px-2.5 py-2 text-[13px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b]"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>Einheit &amp; Position</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={draft.unit_label}
                        onChange={(e) => setDraft({ ...draft, unit_label: e.target.value })}
                        placeholder="Lektion 01"
                        className="flex-1 min-w-0 rounded-xl border border-[#27272a] bg-[#141416] px-2.5 py-2 text-[13px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b]"
                      />
                      <input
                        type="number"
                        min={1}
                        value={draft.sort_order}
                        onChange={(e) =>
                          setDraft({ ...draft, sort_order: Number(e.target.value) || 1 })
                        }
                        className="w-16 rounded-xl border border-[#27272a] bg-[#141416] px-2.5 py-2 font-mono text-[13px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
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

                  <div className="sm:col-span-2 space-y-1.5">
                    <label className={LABEL_CLASS}>Untertitel / Lehrplan-Hinweis</label>
                    <input
                      type="text"
                      value={draft.subtitle}
                      onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
                      className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-3 py-2 text-[13px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className={LABEL_CLASS}>Hilfe-Video-Tutorial</label>
                    <select
                      value={draft.related_tutorial_id}
                      onChange={(e) => setDraft({ ...draft, related_tutorial_id: e.target.value })}
                      className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-3 py-2 text-[13px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                    >
                      <option value="">Kein Tutorial verknüpft</option>
                      {tutorials.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.unit_label}: {t.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Questions Builder */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 flex-wrap">
                {draft.questions.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveQIdx(idx)}
                    className={
                      idx === activeQIdx
                        ? 'keep-dark-btn rounded-xl bg-[#fafafa] text-[#18181b] px-3 py-1.5 font-mono text-[12px] font-bold transition-colors cursor-pointer'
                        : 'rounded-xl border border-[#27272a] bg-[#09090b] text-[#a1a1aa] hover:text-[#fafafa] hover:border-[#3f3f46] px-3 py-1.5 font-mono text-[12px] transition-colors cursor-pointer'
                    }
                  >
                    Aufg. {idx + 1}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const nextIdx = draft.questions.length;
                    setDraft({
                      ...draft,
                      questions: [...draft.questions, createEmptyQuestion(nextIdx + 1)],
                    });
                    setActiveQIdx(nextIdx);
                  }}
                  className="rounded-xl border border-dashed border-[#3f3f46] px-3 py-1.5 text-[12px] font-medium text-[#fafafa] hover:bg-[#18181b] transition-colors cursor-pointer"
                >
                  + Aufgabe
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={activeQIdx === 0}
                  onClick={() => handleMoveQuestion(activeQIdx, -1)}
                  className="w-8 h-8 rounded-lg border border-[#27272a] bg-[#09090b] hover:bg-[#18181b] disabled:opacity-35 flex items-center justify-center text-[#fafafa] transition-colors cursor-pointer"
                  title="Nach oben"
                  aria-label="Aufgabe nach oben"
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
                    <path d="m18 15-6-6-6 6" />
                  </svg>
                </button>
                <button
                  type="button"
                  disabled={activeQIdx >= draft.questions.length - 1}
                  onClick={() => handleMoveQuestion(activeQIdx, 1)}
                  className="w-8 h-8 rounded-lg border border-[#27272a] bg-[#09090b] hover:bg-[#18181b] disabled:opacity-35 flex items-center justify-center text-[#fafafa] transition-colors cursor-pointer"
                  title="Nach unten"
                  aria-label="Aufgabe nach unten"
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
                    <path d="m6 9 6 6 6-6" />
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

            {/* LaTeX Quick-Insert Toolbar */}
            <div className="flex items-center gap-1.5 flex-wrap rounded-xl border border-[#27272a] bg-[#09090b] px-3 py-2">
              <span className="text-[11px] font-semibold text-[#71717a] mr-1">LaTeX</span>
              {LATEX_SNIPPETS.map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => insertLatexSnippet(s.code)}
                  className="rounded-lg border border-[#27272a] bg-[#141416] hover:bg-[#18181b] px-2 py-0.5 font-mono text-[11.5px] text-[#e4e4e7] transition-colors cursor-pointer"
                >
                  {s.label}
                </button>
              ))}
            </div>

            {/* Active Question Editor */}
            {activeQ && (
              <div className="rounded-2xl border border-[#27272a] bg-[#09090b] p-4 space-y-4">
                {/* Prompt */}
                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>Fragestellung (LaTeX mit $...$)</label>
                  <input
                    type="text"
                    value={activeQ.prompt}
                    onFocus={() => setFocusTarget({ qIdx: activeQIdx, field: 'prompt' })}
                    onChange={(e) =>
                      updateQuestion(activeQIdx, (q) => ({ ...q, prompt: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-3 py-2 text-[13px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                  />
                  <div className="px-1 text-[12.5px] text-[#e4e4e7]">
                    <SmartMath text={activeQ.prompt} />
                  </div>
                </div>

                {/* Formula */}
                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>Formel-Box (optional)</label>
                  <input
                    type="text"
                    value={activeQ.formula}
                    onFocus={() => setFocusTarget({ qIdx: activeQIdx, field: 'formula' })}
                    onChange={(e) =>
                      updateQuestion(activeQIdx, (q) => ({ ...q, formula: e.target.value }))
                    }
                    placeholder="z. B. $f(x) = 2x^2 - 8$"
                    className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-3 py-2 font-mono text-[13px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b]"
                  />
                  {activeQ.formula.trim() && (
                    <div className="math-grid rounded-xl border border-[#27272a] bg-[#141416] px-3 py-2.5 text-center text-sm text-[#fafafa] overflow-x-auto no-scrollbar">
                      <MathFormula math={activeQ.formula} />
                    </div>
                  )}
                </div>

                {/* Optional Value Table (shadcn/ui Toggle Switch) */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[#27272a] bg-[#141416] px-3.5 py-2.5">
                    <div>
                      <p className="text-[12.5px] font-semibold text-[#fafafa]">
                        Wertetabelle anzeigen
                      </p>
                      <p className="text-[11.5px] text-[#a1a1aa]">
                        x- und f(x)-Werte für die Aufgabe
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

                {/* 4 Answer Options */}
                <div className="space-y-2">
                  <label className={LABEL_CLASS}>
                    Antwort-Optionen (Kreis markiert die richtige Lösung)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                              aria-label={`Option ${optIdx + 1} als richtig markieren`}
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
                              placeholder={`Option ${optIdx + 1}`}
                              className="flex-1 min-w-0 rounded-lg border border-[#27272a] bg-[#09090b] px-2.5 py-1.5 font-mono text-[12.5px] text-[#fafafa] placeholder-[#71717a] focus:outline-none focus:border-[#52525b]"
                            />
                          </div>
                          <div className="text-center text-[12.5px] text-[#e4e4e7] min-h-[20px]">
                            <SmartMath text={opt || '—'} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Explanation */}
                <div className="space-y-1.5">
                  <label className={LABEL_CLASS}>Erklärung / Lösungsweg</label>
                  <textarea
                    rows={2}
                    value={activeQ.explanation}
                    onFocus={() => setFocusTarget({ qIdx: activeQIdx, field: 'explanation' })}
                    onChange={(e) =>
                      updateQuestion(activeQIdx, (q) => ({ ...q, explanation: e.target.value }))
                    }
                    className="w-full rounded-xl border border-[#27272a] bg-[#141416] px-3 py-2 text-[13px] text-[#fafafa] focus:outline-none focus:border-[#52525b]"
                  />
                  <div className="px-1 text-[12px] text-[#a1a1aa]">
                    <SmartMath text={activeQ.explanation} />
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Bottom Action Bar (always reachable without scrolling) */}
        <div className="shrink-0 px-5 py-3.5 border-t border-[#27272a] bg-[#141416] space-y-2.5">
          {formError && (
            <p className="text-[12px] text-[#dc2626] bg-[#dc2626]/10 border border-[#dc2626]/30 rounded-xl px-3 py-2">
              {formError}
            </p>
          )}
          <button
            type="submit"
            disabled={saving}
            className="keep-dark-btn w-full rounded-xl bg-[#fafafa] hover:bg-[#e4e4e7] disabled:opacity-60 text-[#18181b] py-2.5 text-[13.5px] font-semibold transition-colors cursor-pointer"
          >
            {saving
              ? 'Lektion wird gespeichert...'
              : draft.id
              ? 'Änderungen speichern'
              : 'Neue Lektion veröffentlichen'}
          </button>
        </div>
      </form>
    </div>
  );
};
