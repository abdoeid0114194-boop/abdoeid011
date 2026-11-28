import React, { useEffect, useState } from 'react';
import { BookOpen, CheckCircle2, Circle, GitFork, MessageSquare, Radio, ClipboardCheck, AlertCircle, Search, Target } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { t } from '../lib/i18n';
import { filterCurriculumLessons } from '../utils/studyMath';
import { buildVisualExplanationSpec } from '../utils/visualExplainerEngine';
import { VisualExplanationCard } from './VisualExplanationCard';
import type { AppLanguage, GradeInfo, LessonDetail, LessonSummary, SubjectInfo } from '../types';

interface CurriculumViewProps {
  lang: AppLanguage;
  grades: GradeInfo[];
  subjects: SubjectInfo[];
  lessons: LessonSummary[];
  initialGradeId: string;
  selectedLessonId: string | null;
  onSelectLesson: (lessonId: string | null) => void;
  onLessonCompletionChange: (lessonId: string, completed: boolean) => void;
  onLaunchTutor: (lessonId: string) => void;
  onLaunchMindMap: (lessonId: string) => void;
  onLaunchClassroom: (lessonId: string) => void;
  onLaunchExam: (lessonId: string) => void;
  onLaunchGoals?: (lessonId: string) => void;
}

export const CurriculumView: React.FC<CurriculumViewProps> = ({
  lang,
  grades,
  subjects,
  lessons,
  initialGradeId,
  selectedLessonId,
  onSelectLesson,
  onLessonCompletionChange,
  onLaunchTutor,
  onLaunchMindMap,
  onLaunchClassroom,
  onLaunchExam,
  onLaunchGoals,
}) => {
  const [gradeFilter, setGradeFilter] = useState(initialGradeId);
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [semesterFilter, setSemesterFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [detail, setDetail] = useState<LessonDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedGradeObj = grades.find((g) => g.id === gradeFilter);
  const visibleSubjects = subjects.filter((s) => s.gradeId === gradeFilter);
  const gradeLessons = lessons.filter((l) => visibleSubjects.some((s) => s.id === l.subjectId));
  const visibleLessons = filterCurriculumLessons(gradeLessons, {
    subjectId: subjectFilter,
    semester: semesterFilter,
    query: searchQuery,
  });

  useEffect(() => {
    if (!selectedLessonId) {
      setDetail(null);
      return;
    }
    let cancelled = false;
    setLoadingDetail(true);
    setError(null);
    apiFetch<{ lesson: LessonDetail }>(`/lessons/${selectedLessonId}`)
      .then((res) => {
        if (!cancelled) setDetail(res.lesson);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : t(lang, 'تعذر تحميل الدرس.', 'Failed to load lesson.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedLessonId, lang]);

  async function toggleCompleted(lessonId: string, nextVal: boolean) {
    try {
      await apiFetch(`/lessons/${lessonId}/complete`, {
        method: 'POST',
        body: JSON.stringify({ completed: nextVal }),
      });
      if (detail && detail.id === lessonId) {
        setDetail({ ...detail, completed: nextVal });
      }
      onLessonCompletionChange(lessonId, nextVal);
    } catch {
      // ignore transient toggle error
    }
  }

  return (
    <div className="space-y-6">
      {/* Grounded Curriculum Hierarchy & Scope Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-sky-200/80 bg-gradient-to-r from-sky-50/90 via-indigo-50/70 to-teal-50/80 p-4 text-xs text-slate-700 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900 dark:text-slate-300">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-sky-400" />
        <div className="space-y-1">
          <p className="font-semibold text-slate-800 dark:text-slate-200">
            {selectedGradeObj
              ? `${selectedGradeObj.country} ← ${selectedGradeObj.stage} ← ${selectedGradeObj.systemName} ← ${lang === 'en' ? selectedGradeObj.nameEn : selectedGradeObj.nameAr}`
              : t(lang, 'محرك المناهج الهرمي', 'Hierarchical Curriculum Engine')}
          </p>
          <p className="leading-relaxed">
            {t(
              lang,
              'الدروس المحملة مسبقًا هي عينات استرشادية مبدئية للمنهج المصري وليست نسخة كاملة من كل كتب الوزارة؛ ويمكن للمسؤول نشر كتب ودروس جديدة وتعديلها، أو يمكنك رفع كتبك PDF لتحليلها مباشرة.',
              'Preloaded lessons are starter illustrative Egyptian curriculum samples rather than full official ministry textbooks; Admins can publish/edit lessons or you can upload your own PDFs.'
            )}
          </p>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label htmlFor="curr-grade" className="sr-only">
              {t(lang, 'الصف الدراسي', 'Grade')}
            </label>
            <select
              id="curr-grade"
              value={gradeFilter}
              onChange={(e) => {
                setGradeFilter(e.target.value);
                setSubjectFilter('all');
                onSelectLesson(null);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              {grades.map((g) => (
                <option key={g.id} value={g.id}>
                  {lang === 'en' ? g.nameEn : g.nameAr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="curr-semester" className="sr-only">
              {t(lang, 'الفصل الدراسي', 'Semester')}
            </label>
            <select
              id="curr-semester"
              value={semesterFilter}
              onChange={(e) => setSemesterFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            >
              <option value="all">{t(lang, 'كل الفصول الدراسية', 'All Semesters')}</option>
              <option value="الفصل الدراسي الأول">{t(lang, 'الفصل الدراسي الأول', 'First Semester')}</option>
              <option value="الفصل الدراسي الثاني">{t(lang, 'الفصل الدراسي الثاني', 'Second Semester')}</option>
              <option value="الفصل الدراسي الأول والثاني">{t(lang, 'العام الكامل (الأول والثاني)', 'Full Year')}</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setSubjectFilter('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                subjectFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              {t(lang, 'كل المواد', 'All Subjects')}
            </button>
            {visibleSubjects.map((subj) => (
              <button
                key={subj.id}
                type="button"
                onClick={() => setSubjectFilter(subj.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  subjectFilter === subj.id
                    ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
                }`}
              >
                {lang === 'en' ? subj.nameEn : subj.nameAr}
              </button>
            ))}
          </div>
        </div>

        <div className="relative min-w-56 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute start-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t(lang, 'ابحث باسم الدرس أو الوحدة أو المفهوم...', 'Search lesson, unit, or keyword...')}
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pe-3 ps-8 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
          />
        </div>
      </div>

      {/* Two-Column Curriculum Browser & Lesson Reader */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <aside className="space-y-2.5 lg:col-span-4">
          <h2 className="font-display text-sm font-bold text-slate-700 dark:text-slate-300">
            {t(lang, `الدروس المتاحة (${visibleLessons.length})`, `Available Lessons (${visibleLessons.length})`)}
          </h2>
          {visibleLessons.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              {t(lang, 'لا توجد دروس مطابقة لبحثك أو هذا الصف بعد.', 'No lessons match your search or grade yet.')}
            </div>
          ) : (
            <ul className="space-y-2">
              {visibleLessons.map((lesson) => {
                const isSelected = selectedLessonId === lesson.id;
                return (
                  <li key={lesson.id}>
                    <button
                      type="button"
                      onClick={() => onSelectLesson(lesson.id)}
                      className={`w-full rounded-xl border p-3.5 text-start transition-colors ${
                        isSelected
                          ? 'border-blue-600 bg-blue-50/70 dark:border-sky-500 dark:bg-sky-950/40'
                          : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          {lang === 'en' ? lesson.titleEn : lesson.titleAr}
                        </p>
                        {lesson.completed ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <BookOpen className="h-4 w-4 shrink-0 text-slate-400" />
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        {lang === 'en' ? lesson.unitTitleEn : lesson.unitTitleAr}
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {lesson.difficulty} · {lesson.pageRange} · {lesson.isSampleReference ? t(lang, 'عينة استرشادية', 'Starter Sample') : t(lang, 'منهج منشور', 'Published')}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        <section className="lg:col-span-8">
          {!selectedLessonId && (
            <div className="flex min-h-80 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
              <BookOpen className="mb-3 h-8 w-8 text-blue-700 dark:text-sky-400" />
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                {t(lang, 'اختر درسًا لبدء القراءة والتفاعل', 'Select a lesson to start studying')}
              </h3>
              <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
                {t(
                  lang,
                  'ستظهر هنا أهداف التعلم، التعريفات، القوانين، الأمثلة المحلولة، والمصادر الموثقة مع أدوات الذكاء الاصطناعي.',
                  'Learning objectives, definitions, formulas, examples, and official textbook citations will open here.'
                )}
              </p>
            </div>
          )}

          {loadingDetail && (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              {t(lang, 'جاري تحميل محتوى الدرس...', 'Loading lesson content...')}
            </div>
          )}

          {error && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-sm text-red-700 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </div>
          )}

          {detail && !loadingDetail && (
            <article className="space-y-6 rounded-2xl border border-sky-200/80 bg-gradient-to-br from-white/95 via-sky-50/50 to-emerald-50/50 p-6 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900">
              <header className="space-y-3 border-b border-slate-200 pb-5 dark:border-slate-800">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {lang === 'en' ? detail.unitTitleEn : detail.unitTitleAr} · {detail.pageRange}
                    </p>
                    <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                      {lang === 'en' ? detail.titleEn : detail.titleAr}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {t(lang, 'المصدر:', 'Source:')} {detail.sourceBook} ({detail.curriculumYear})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleCompleted(detail.id, !detail.completed)}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold whitespace-nowrap ${
                      detail.completed
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {detail.completed ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                    <span>{detail.completed ? t(lang, 'مكتمل', 'Completed') : t(lang, 'تحديد كمكتمل', 'Mark Completed')}</span>
                  </button>
                </div>

                {/* Action Toolbar */}
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  {onLaunchGoals && (
                    <button
                      type="button"
                      onClick={() => onLaunchGoals(detail.id)}
                      className="flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-500 to-rose-600 px-3 py-2 text-xs font-bold text-white hover:brightness-110 whitespace-nowrap"
                    >
                      <Target className="h-3.5 w-3.5" />
                      <span>{t(lang, 'أهداف المذاكرة والتسميع', 'Study Goals & Recite')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onLaunchTutor(detail.id)}
                    className="flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>{t(lang, 'اشرح بالمعلم الذكي', 'Explain with Tutor')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLaunchMindMap(detail.id)}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white/80 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    <GitFork className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
                    <span>{t(lang, 'خريطة ذهنية', 'Mind Map')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLaunchClassroom(detail.id)}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white/80 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    <Radio className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
                    <span>{t(lang, 'حصة صوتية بمدرسين', 'Live Voice Class')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onLaunchExam(detail.id)}
                    className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white/80 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-800"
                  >
                    <ClipboardCheck className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400" />
                    <span>{t(lang, 'اختبار على الدرس', 'Practice Quiz')}</span>
                  </button>
                </div>
              </header>

              {/* Visual Illustration & Animated Concept Diagram */}
              <VisualExplanationCard
                spec={buildVisualExplanationSpec({
                  lessonTitle: lang === 'en' ? detail.titleEn : detail.titleAr,
                  subjectName: subjects.find((s) => s.id === detail.subjectId)?.nameAr,
                  text: [
                    ...detail.objectives,
                    ...detail.sections.map((s) => `${s.heading}: ${s.content}`),
                  ].join('\n'),
                  formula: detail.laws[0]?.formula,
                })}
                lang={lang}
              />

              {/* Objectives */}
              {detail.objectives.length > 0 && (
                <section className="space-y-2">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {t(lang, 'أهداف التعلم', 'Learning Objectives')}
                  </h3>
                  <ul className="list-disc space-y-1 ps-5 text-sm text-slate-700 dark:text-slate-300">
                    {detail.objectives.map((obj, idx) => (
                      <li key={idx}>{obj}</li>
                    ))}
                  </ul>
                </section>
              )}

              {/* Lesson Sections */}
              <section className="space-y-4">
                {detail.sections.map((sec) => (
                  <div key={sec.id} className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/50">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">{sec.heading}</h4>
                      <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        {t(lang, `ص ${sec.pageNumber}`, `p. ${sec.pageNumber}`)}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{sec.content}</p>
                  </div>
                ))}
              </section>

              {/* Definitions & Laws */}
              {(detail.definitions.length > 0 || detail.laws.length > 0) && (
                <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {detail.definitions.map((d, idx) => (
                    <div key={`def_${idx}`} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                      <p className="text-xs font-semibold text-blue-700 dark:text-sky-400">
                        {t(lang, 'تعريف أساسي', 'Key Definition')} {d.page ? `· ص ${d.page}` : ''}
                      </p>
                      <h4 className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">{d.term}</h4>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{d.definition}</p>
                    </div>
                  ))}
                  {detail.laws.map((l, idx) => (
                    <div key={`law_${idx}`} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                      <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        {t(lang, 'قانون وعلاقة رياضية', 'Formula / Law')} {l.page ? `· ص ${l.page}` : ''}
                      </p>
                      <h4 className="mt-1 font-display text-sm font-bold text-slate-900 dark:text-white">{l.title}</h4>
                      <p dir="ltr" className="mt-2 rounded-lg bg-slate-100 px-3 py-2 font-mono text-xs font-semibold text-slate-900 dark:bg-slate-950 dark:text-sky-300">
                        {l.formula}
                      </p>
                      <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">{l.explanation}</p>
                    </div>
                  ))}
                </section>
              )}

              {/* Worked Examples */}
              {detail.examples.length > 0 && (
                <section className="space-y-3">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {t(lang, 'أمثلة وتطبيقات محلولة', 'Worked Examples')}
                  </h3>
                  {detail.examples.map((ex, idx) => (
                    <div key={idx} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">{ex.title}</h4>
                      <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{ex.problem}</p>
                      <p className="mt-2 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                        <span className="font-bold">{t(lang, 'الحل:', 'Solution:')}</span> {ex.solution}
                      </p>
                    </div>
                  ))}
                </section>
              )}
            </article>
          )}
        </section>
      </div>
    </div>
  );
};
