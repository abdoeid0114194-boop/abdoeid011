import React from 'react';
import {
  BookOpen,
  GitFork,
  MessageSquare,
  Radio,
  FileText,
  ClipboardCheck,
  CheckCircle2,
  Circle,
  HeartHandshake,
  Gamepad2,
  Target,
} from 'lucide-react';
import { t } from '../lib/i18n';
import type {
  AppLanguage,
  EngineHealth,
  LessonSummary,
  NavSection,
  StudyPlanItem,
  SubjectInfo,
  UserSession,
} from '../types';

interface HomeDashboardProps {
  lang: AppLanguage;
  user: UserSession;
  subjects: SubjectInfo[];
  lessons: LessonSummary[];
  plans: StudyPlanItem[];
  progress: {
    totalLessons: number;
    completedLessons: number;
    mindMapsCount: number;
    docsCount: number;
    examsTaken: number;
    avgExamScore: number;
  } | null;
  health: EngineHealth | null;
  onNavigate: (section: NavSection) => void;
  onOpenLesson: (lessonId: string) => void;
  onTogglePlanItem: (planId: string, completed: boolean) => void;
}

const LESSON_CARD_TINTS = [
  'border-teal-200/80 bg-teal-50/40 hover:border-teal-400 dark:border-slate-800 dark:bg-slate-800/40',
  'border-indigo-200/80 bg-indigo-50/40 hover:border-indigo-400 dark:border-slate-800 dark:bg-slate-800/40',
  'border-emerald-200/80 bg-emerald-50/40 hover:border-emerald-400 dark:border-slate-800 dark:bg-slate-800/40',
  'border-amber-200/80 bg-amber-50/40 hover:border-amber-400 dark:border-slate-800 dark:bg-slate-800/40',
];

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  lang,
  user,
  subjects,
  lessons,
  plans,
  progress,
  onNavigate,
  onOpenLesson,
  onTogglePlanItem,
}) => {
  const userSubjects = subjects.filter((s) => s.gradeId === user.gradeId);
  const featuredLessons = lessons.filter((l) => userSubjects.some((s) => s.id === l.subjectId)).slice(0, 4);

  return (
    <div className="space-y-7 animate-fade-slide-up">
      {/* Uplifting Illustrated Welcome Hero */}
      <section className="grid grid-cols-1 items-center gap-6 overflow-hidden rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50 via-teal-50/60 to-amber-50/70 p-6 lg:grid-cols-12 dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-800/80">
        <div className="space-y-3 lg:col-span-7">
          <p className="text-xs font-bold text-teal-700 dark:text-teal-300">
            {user.educationSystem} · {user.gradeName}
          </p>
          <h2 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
            {t(lang, `أهلًا ${user.name}، جاهز ليوم مذاكرة ممتع؟`, `Welcome back, ${user.name}`)}
          </h2>
          <p className="max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {t(
              lang,
              'اختر مسارك مباشرة: اسأل المعلم الذكي، تحدّث مع مساعد المذاكرة لتنظيم يومك، أو العب ألعاب الحفظ لتثبيت القوانين.',
              'Jump into your study flow: ask the Smart Tutor, chat with Study Coach, or play recall games.'
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('goals')}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-500 to-rose-600 px-4 py-2.5 text-xs font-extrabold text-white shadow-sm hover:brightness-110 whitespace-nowrap"
            >
              <Target className="h-4 w-4" />
              <span>{t(lang, 'أهداف المذاكرة والتسميع', 'Study Goals & Recite')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('tutor')}
              className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:brightness-110 whitespace-nowrap"
            >
              <MessageSquare className="h-4 w-4" />
              <span>{t(lang, 'اسأل المعلم الذكي', 'Ask Smart Tutor')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('coach')}
              className="flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-rose-700 whitespace-nowrap"
            >
              <HeartHandshake className="h-4 w-4" />
              <span>{t(lang, 'مساعد المذاكرة', 'Study Coach')}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('games')}
              className="flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-violet-700 whitespace-nowrap"
            >
              <Gamepad2 className="h-4 w-4" />
              <span>{t(lang, 'ألعاب الحفظ', 'Memory Games')}</span>
            </button>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-amber-200/80 bg-sky-50 shadow-sm lg:col-span-5 dark:border-slate-700 dark:bg-slate-950">
          <img
            src="/src/assets/images/hero_welcome_study_scene_1795883856400.jpg"
            alt={t(lang, 'لوحة المذاكرة التفاعلية', 'Interactive study workspace')}
            referrerPolicy="no-referrer"
            className="h-44 w-full object-cover sm:h-48 animate-hero-breath"
          />
          <div className="pointer-events-none absolute end-3 top-3 animate-float-slow" aria-hidden="true">
            <svg className="h-9 w-9 drop-shadow" viewBox="0 0 36 36" fill="none">
              <circle cx="18" cy="18" r="15" fill="#0D9488" fillOpacity="0.92" />
              <path d="M18 9L24 23H12L18 9Z" stroke="#FFFFFF" strokeWidth="2" strokeLinejoin="round" />
            </svg>
          </div>
          <div className="pointer-events-none absolute bottom-3 start-3 animate-orbit-gentle" aria-hidden="true">
            <svg className="h-9 w-9 drop-shadow" viewBox="0 0 36 36" fill="none">
              <circle cx="18" cy="18" r="13" stroke="#F59E0B" strokeWidth="2" strokeDasharray="4 4" />
              <circle cx="18" cy="5" r="3" fill="#F59E0B" />
            </svg>
          </div>
        </div>
      </section>

      {/* Colorful Quantitative Overview Strip */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/80 to-white p-4 dark:border-emerald-900/40 dark:from-slate-900 dark:to-slate-900">
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">{t(lang, 'الدروس المكتملة', 'Lessons Completed')}</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
            {progress ? `${progress.completedLessons} / ${progress.totalLessons}` : `0 / ${lessons.length}`}
          </p>
        </div>
        <div className="rounded-2xl border border-teal-200/80 bg-gradient-to-br from-teal-50/80 to-white p-4 dark:border-teal-900/40 dark:from-slate-900 dark:to-slate-900">
          <p className="text-xs font-semibold text-teal-700 dark:text-teal-300">{t(lang, 'الخرائط المحفوظة', 'Saved Mind Maps')}</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
            {progress?.mindMapsCount ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50/80 to-white p-4 dark:border-sky-900/40 dark:from-slate-900 dark:to-slate-900">
          <p className="text-xs font-semibold text-sky-700 dark:text-sky-300">{t(lang, 'الملفات المحللة', 'Analyzed PDFs')}</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
            {progress?.docsCount ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/80 to-white p-4 dark:border-amber-900/40 dark:from-slate-900 dark:to-slate-900">
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">{t(lang, 'متوسط الامتحانات', 'Exam Average')}</p>
          <p className="mt-1 font-display text-2xl font-extrabold text-slate-900 tabular-nums dark:text-white">
            {progress && progress.examsTaken > 0 ? `${progress.avgExamScore}%` : '—'}
          </p>
        </div>
      </section>

      {/* Main Split: Today's Study Plan + Recommended Lessons */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-sky-200/80 bg-gradient-to-br from-sky-50/90 via-indigo-50/60 to-teal-50/75 p-5 shadow-xs lg:col-span-7 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {t(lang, 'خطة المذاكرة اليومية', 'Today’s Study Plan')}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('revision')}
              className="text-xs font-semibold text-blue-700 hover:underline dark:text-sky-400"
            >
              {t(lang, 'إدارة الخطة', 'Manage Plan')}
            </button>
          </div>

          {plans.length === 0 ? (
            <div className="py-8 text-center">
              <p className="text-sm text-slate-600 dark:text-slate-400">
                {t(lang, 'لم تضف مهام مذاكرة بعد.', 'No study tasks scheduled yet.')}
              </p>
              <button
                type="button"
                onClick={() => onNavigate('coach')}
                className="mt-3 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-700"
              >
                {t(lang, 'رتّب خطتك مع مساعد المذاكرة', 'Build Plan with Study Coach')}
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-sky-200/60 dark:divide-slate-800">
              {plans.slice(0, 5).map((plan) => (
                <li key={plan.id} className="flex items-center justify-between gap-3 py-3">
                  <button
                    type="button"
                    onClick={() => onTogglePlanItem(plan.id, !plan.completed)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-start"
                  >
                    {plan.completed ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Circle className="h-5 w-5 shrink-0 text-sky-500" />
                    )}
                    <div className="min-w-0">
                      <p className={`truncate text-sm font-medium ${plan.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                        {plan.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {plan.subjectName} · <span className="tabular-nums">{plan.durationMinutes} {t(lang, 'دقيقة', 'min')}</span>
                      </p>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-amber-50/85 via-rose-50/55 to-emerald-50/75 p-5 shadow-xs lg:col-span-5 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              {t(lang, 'دروس مقترحة لصفك', 'Recommended Lessons')}
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('curriculum')}
              className="text-xs font-semibold text-blue-700 hover:underline dark:text-sky-400"
            >
              {t(lang, 'كل المناهج', 'All Subjects')}
            </button>
          </div>
          <ul className="space-y-2.5">
            {featuredLessons.map((lesson, idx) => (
              <li key={lesson.id}>
                <button
                  type="button"
                  onClick={() => onOpenLesson(lesson.id)}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-start transition-colors ${LESSON_CARD_TINTS[idx % LESSON_CARD_TINTS.length]}`}
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                      {lang === 'en' ? lesson.titleEn : lesson.titleAr}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">
                      {lang === 'en' ? lesson.unitTitleEn : lesson.unitTitleAr} · {lesson.pageRange}
                    </p>
                  </div>
                  <BookOpen className="h-4 w-4 shrink-0 text-blue-700 dark:text-sky-400" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Direct Tools Bar */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => onNavigate('mindmap')}
          className="flex items-center gap-3 rounded-2xl border border-teal-200/90 bg-gradient-to-br from-teal-50/90 to-emerald-50/75 p-4 text-start transition-transform duration-150 hover:-translate-y-0.5 hover:border-teal-400 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
            <GitFork className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">{t(lang, 'إنشاء خريطة ذهنية', 'Build Mind Map')}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t(lang, '4 طرق عرض وتصدير PNG', '4 views & PNG export')}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('classroom')}
          className="flex items-center gap-3 rounded-2xl border border-amber-200/90 bg-gradient-to-br from-amber-50/90 to-orange-50/75 p-4 text-start transition-transform duration-150 hover:-translate-y-0.5 hover:border-amber-400 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
            <Radio className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">{t(lang, 'الفصل الصوتي التفاعلي', 'Live Voice Class')}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'حوار مدرسَين ومقاطعة صوتية', 'Dual teachers & voice Q&A')}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('documents')}
          className="flex items-center gap-3 rounded-2xl border border-sky-200/90 bg-gradient-to-br from-sky-50/90 to-indigo-50/75 p-4 text-start transition-transform duration-150 hover:-translate-y-0.5 hover:border-sky-400 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
            <FileText className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">{t(lang, 'رفع وتحليل ملف PDF', 'Upload & Analyze PDF')}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'استخراج المفاهيم بالصفحة', 'Page-cited extraction')}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('exams')}
          className="flex items-center gap-3 rounded-2xl border border-indigo-200/90 bg-gradient-to-br from-indigo-50/90 to-violet-50/75 p-4 text-start transition-transform duration-150 hover:-translate-y-0.5 hover:border-indigo-400 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
            <ClipboardCheck className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-bold text-slate-900 dark:text-white">{t(lang, 'اختبر مستواك الآن', 'Practice Exam')}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'تصحيح مفصل لكل اختيار', 'Detailed grading & feedback')}</p>
          </div>
        </button>
      </section>
    </div>
  );
};
