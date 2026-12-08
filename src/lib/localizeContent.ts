import type { AppLanguage } from './i18n';
import type { Course, Lesson } from '../types/database';

/**
 * Overlays localized metadata (title, section_label, unit_title) onto a Course
 * when `lang !== 'de'` and a translation entry is present.
 */
export function localizeCourse(course: Course, lang: AppLanguage): Course {
  if (lang === 'de') return course;
  const tr = course.translations?.[lang];
  if (!tr) return course;

  return {
    ...course,
    title: tr.title || course.title,
    section_label: tr.section_label || course.section_label,
    unit_title: tr.unit_title || course.unit_title,
  };
}

/**
 * Overlays localized metadata (section_title, unit_label, title, subtitle) and
 * localized question arrays onto a Lesson when `lang !== 'de'` and present.
 */
export function localizeLesson(lesson: Lesson, lang: AppLanguage): Lesson {
  if (lang === 'de') return lesson;
  const tr = lesson.translations?.[lang];
  if (!tr) return lesson;

  const localizedQuestions =
    Array.isArray(tr.questions) && tr.questions.length > 0 ? tr.questions : lesson.questions;

  return {
    ...lesson,
    section_title: tr.section_title || lesson.section_title,
    unit_label: tr.unit_label || lesson.unit_label,
    title: tr.title || lesson.title,
    subtitle: tr.subtitle || lesson.subtitle,
    questions: localizedQuestions,
  };
}
