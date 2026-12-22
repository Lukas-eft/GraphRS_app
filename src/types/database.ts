export interface Profile {
  id: string;
  full_name: string;
  username: string;
  avatar_initials: string;
  avatar_url?: string | null;
  school_type: string;
  branch: string;
  grade_level: string;
  learning_goals: string[];
  daily_minutes_goal: number;
  daily_lessons_goal: number;
  daily_reminder: boolean;
  sound_effects: boolean;
  haptic_feedback: boolean;
  show_weakness_practice?: boolean;
  theme: 'dark' | 'light';
  active_course_id: string;
  streak_days: number;
  best_streak_days: number;
  streak_freezes?: number;
  weekly_xp: number;
  total_xp: number;
  total_minutes_week: number;
  onboarding_completed: boolean;
  home_tour_completed?: boolean;
  is_admin?: boolean;
  is_teacher?: boolean;
  is_developer?: boolean;
  is_banned?: boolean;
  ban_reason?: string | null;
  banned_at?: string | null;
  teacher_request_blocked?: boolean;
  created_at: string;
  updated_at: string;
}

export interface CourseTranslation {
  title?: string;
  section_label?: string;
  unit_title?: string;
}

export interface Course {
  id: string;
  title: string;
  code: string | null;
  section_label: string;
  unit_title: string;
  description?: string;
  is_default: boolean;
  is_teacher_course?: boolean;
  sort_order: number;
  created_by: string | null;
  school_type?: string | null;
  branch?: string | null;
  grade_level?: string | null;
  translations?: Partial<Record<'de' | 'en' | 'ru', CourseTranslation>>;
  /** Runtime enrollment metadata loaded from public.user_courses */
  can_leave?: boolean;
  enrolled_via_user_courses?: boolean;
}

export interface AdminCourseMember {
  user_id: string;
  course_id: string;
  username: string;
  full_name: string;
  avatar_initials: string;
  avatar_url?: string | null;
  can_leave: boolean;
  joined_at: string;
  is_creator: boolean;
}

export interface AdminUserSuggestion {
  user_id: string;
  username: string;
  full_name: string;
  avatar_initials: string;
  avatar_url?: string | null;
}

export interface InteractiveExerciseConfig {
  slope?: number;
  intercept?: number;
  targetDx?: number;
  targetDy?: number;
  min?: number;
  max?: number;
  step?: number;
  targetValue?: number;
  unit?: string;
  targetAngle?: number;
  givenAngle?: number;
  angleMode?: 'supplementary' | 'complementary' | 'triangle' | 'direct';
  pairs?: Array<{ left: string; right: string }>;
}

export interface LessonQuestion {
  prompt: string;
  formula: string;
  tableData?: {
    x: Array<string | number>;
    fx: Array<string | number>;
  };
  options: string[];
  correctAnswer: string;
  explanation: string;
  inputType?: 'choice' | 'text' | 'slope_triangle' | 'angle_slider' | 'number_line' | 'match_pairs';
  interactiveConfig?: InteractiveExerciseConfig;
  requireSimplifiedFraction?: boolean;
  acceptedAnswers?: string[];
  hint?: string;
  isBonusStep?: boolean;
  answerUnit?: string;
}

export type ExerciseQuestion = LessonQuestion;

export interface LessonTranslation {
  section_title?: string;
  unit_label?: string;
  title?: string;
  subtitle?: string;
  questions?: LessonQuestion[];
}

export interface Lesson {
  id: string;
  course_id: string;
  section_index?: number;
  section_title?: string;
  sort_order: number;
  unit_label: string;
  title: string;
  subtitle: string;
  duration_minutes: number;
  xp_reward: number;
  node_type: 'lesson' | 'bonus';
  related_tutorial_id: string | null;
  curriculum_ref?: string;
  questions: LessonQuestion[];
  translations?: Partial<Record<'de' | 'en' | 'ru', LessonTranslation>>;
}

export interface UserLessonProgress {
  lesson_id: string;
  status: 'in_progress' | 'completed';
  score: number;
  completed_at: string;
}

export interface TutorialChapter {
  time: string;
  label: string;
}

export interface Tutorial {
  id: string;
  course_id: string | null;
  unit_label: string;
  section_label: string;
  category: string;
  title: string;
  subtitle: string;
  description: string;
  duration: string;
  duration_seconds: number;
  formula: string;
  thumb_type: 'terms' | 'linear' | 'graph' | 'binom' | 'slope' | string;
  is_featured: boolean;
  sort_order: number;
  chapters: TutorialChapter[];
  created_by?: string | null;
  video_url?: string | null;
  video_storage_path?: string | null;
  thumbnail_url?: string | null;
  thumbnail_storage_path?: string | null;
}

export type TeacherRequestStatus = 'pending' | 'approved' | 'rejected' | 'blocked';

export interface TeacherRequest {
  id: string;
  user_id: string;
  applicant_name: string;
  applicant_username: string;
  applicant_email?: string;
  school_name: string;
  note: string;
  status: TeacherRequestStatus;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at: string;
  updated_at: string;
  current_is_teacher?: boolean;
  current_blocked?: boolean;
  avatar_initials?: string;
  avatar_url?: string | null;
  school_type?: string;
  grade_level?: string;
}

export interface UserTutorialProgress {
  tutorial_id: string;
  progress_percent: number;
  status: 'new' | 'in_progress' | 'completed';
  updated_at?: string;
}

export interface DailyActivity {
  activity_date: string;
  minutes_learned: number;
  lessons_completed: number;
  xp_earned: number;
}

export interface LeaderboardEntry {
  id: string;
  user_id: string;
  display_name: string;
  avatar_initials: string;
  avatar_url?: string | null;
  streak_days: number;
  weekly_xp: number;
  trend: 'up' | 'same' | 'down';
  league_tier: number;
  last_promoted_week?: string | null;
  last_promoted_tier?: number | null;
  school_type?: string;
  grade_level?: string;
}

export interface OnboardingDraft {
  goals: string[];
  schoolType: string;
  branch: string;
  gradeLevel: string;
  dailyMinutes: number;
  dailyReminder: boolean;
}

export interface ExerciseMistake {
  id: string;
  user_id: string;
  course_id: string | null;
  lesson_id: string;
  lesson_title: string;
  section_title: string;
  question_index: number;
  question_prompt: string;
  question_formula: string;
  selected_answer: string;
  correct_answer: string;
  explanation: string;
  is_review: boolean;
  created_at: string;
}

export interface PiNotebook {
  id: string;
  user_id: string;
  title: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface PiChatSession {
  id: string;
  user_id: string;
  notebook_id?: string | null;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface PiChatMessage {
  id: string;
  session_id?: string | null;
  role: 'user' | 'assistant';
  content: string;
  image_url?: string | null;
  off_topic?: boolean;
  created_at: string;
}

export interface PiRateLimitStatus {
  used: number;
  remaining: number;
  limit: number;
  unlimited?: boolean;
  resetAt: string | null;
}

export interface AdminManagedUser {
  id: string;
  full_name: string;
  username: string;
  email: string | null;
  total_xp: number;
  streak_days: number;
  is_teacher: boolean;
  is_admin: boolean;
  is_developer: boolean;
  is_banned: boolean;
  ban_reason: string | null;
  banned_at: string | null;
  warning_count: number;
  created_at: string;
}

export interface UserWarning {
  id: string;
  user_id: string;
  message: string;
  acknowledged_at: string | null;
  created_at: string;
}

export interface PublicUserProfile {
  id: string;
  full_name: string;
  username: string;
  avatar_initials: string;
  avatar_url?: string | null;
  school_type?: string | null;
  branch?: string | null;
  grade_level?: string | null;
  streak_days: number;
  best_streak_days: number;
  weekly_xp: number;
  total_xp: number;
  is_teacher: boolean;
  is_admin: boolean;
  is_developer: boolean;
  is_demo?: boolean;
  created_at: string;
  completed_lessons_count: number;
  active_days_7: number;
  league_tier: number;
  daily_activity?: Array<{
    activity_date: string;
    minutes_spent: number;
    lessons_completed: number;
    xp_earned: number;
  }>;
}

export interface AdminUserReport {
  id: string;
  reported_user_id: string;
  reported_name: string | null;
  reported_username: string | null;
  reported_avatar_url: string | null;
  reported_avatar_initials: string | null;
  reported_is_admin: boolean;
  reported_is_banned: boolean;
  reported_warning_count: number;
  reporter_user_id: string;
  reporter_name: string | null;
  reporter_username: string | null;
  reason: string;
  details: string | null;
  status: 'open' | 'resolved' | 'dismissed';
  created_at: string;
}

export interface TeacherCourseAnalytics {
  course_id: string;
  enrolled_count: number;
  active_students_7d: number;
  avg_minutes_7d: number;
  avg_completion_pct: number;
  total_mistakes: number;
  top_mistakes: Array<{
    lesson_title: string;
    question_prompt: string;
    mistake_count: number;
    common_wrong_answer: string;
  }>;
  hardest_lessons: Array<{
    lesson_id: string;
    lesson_title: string;
    completions: number;
    avg_score: number;
    mistake_count: number;
  }>;
}

export type AppView =
  | 'welcome'
  | 'onboarding'
  | 'home'
  | 'tutorials'
  | 'pi'
  | 'liga'
  | 'profil'
  | 'settings'
  | 'admin'
  | 'platform'
  | 'developer'
  | 'teacher';
