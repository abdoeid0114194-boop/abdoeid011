import React, { useEffect, useState } from 'react';
import { ClipboardCheck, Clock, CheckCircle2, XCircle, Sparkles } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { t } from '../lib/i18n';
import type { AppLanguage, DocumentRecord, ExamRecord, LessonSummary } from '../types';

interface ExamCenterViewProps {
  lang: AppLanguage;
  lessons: LessonSummary[];
  documents: DocumentRecord[];
  initialLessonId?: string | null;
  initialDocId?: string | null;
}

export const ExamCenterView: React.FC<ExamCenterViewProps> = ({
  lang,
  lessons,
  documents,
  initialLessonId,
  initialDocId,
}) => {
  const [exams, setExams] = useState<ExamRecord[]>([]);
  const [activeExam, setActiveExam] = useState<ExamRecord | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);

  const [lessonId, setLessonId] = useState(initialLessonId || lessons[0]?.id || '');
  const [docId, setDocId] = useState(initialDocId || '');
  const [customTopic, setCustomTopic] = useState('');
  const [count, setCount] = useState(4);
  const [difficulty, setDifficulty] = useState('متوسط');
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [selectedTypes, setSelectedTypes] = useState<string[]>(['اختيار من متعدد', 'صح وخطأ']);
  const [generating, setGenerating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ exams: ExamRecord[] }>('/exams')
      .then((res) => setExams(res.exams))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (initialLessonId) {
      setLessonId(initialLessonId);
      setDocId('');
    }
  }, [initialLessonId]);

  useEffect(() => {
    if (initialDocId) {
      setDocId(initialDocId);
      setLessonId('');
    }
  }, [initialDocId]);

  useEffect(() => {
    if (!lessonId && !docId && !customTopic.trim() && lessons.length > 0) {
      setLessonId(lessons[0].id);
    }
  }, [lessons, lessonId, docId, customTopic]);

  // Countdown timer during active unsubmitted exam
  useEffect(() => {
    if (!activeExam || activeExam.submittedAt || secondsLeft <= 0) return;
    const timer = setInterval(() => {
      setSecondsLeft((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [activeExam, secondsLeft]);

  function toggleQuestionType(typeLabel: string) {
    setSelectedTypes((prev) =>
      prev.includes(typeLabel) ? (prev.length > 1 ? prev.filter((x) => x !== typeLabel) : prev) : [...prev, typeLabel]
    );
  }

  async function handleGenerateExam(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!lessonId && !docId && !customTopic.trim()) {
      setError(t(lang, 'اختر درسًا أو ملفًا أو اكتب موضوعًا لإنشاء الامتحان.', 'Select a lesson, PDF, or enter a topic first.'));
      return;
    }
    setGenerating(true);
    try {
      const res = await apiFetch<{ exam: ExamRecord }>('/ai/quiz', {
        method: 'POST',
        body: JSON.stringify({
          lessonId: !docId && !customTopic.trim() ? lessonId : undefined,
          documentId: docId || undefined,
          lessonTitle: customTopic.trim() || undefined,
          count,
          difficulty,
          durationMinutes,
          questionTypes: selectedTypes,
        }),
      });
      setExams((prev) => [res.exam, ...prev]);
      setActiveExam(res.exam);
      setAnswers({});
      setSecondsLeft(res.exam.durationMinutes * 60);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر إنشاء الامتحان.', 'Failed to generate exam.'));
    } finally {
      setGenerating(false);
    }
  }

  async function handleSubmitExam() {
    if (!activeExam) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await apiFetch<{
        result: {
          score: number;
          total: number;
          percentage: number;
          weakTopics: string[];
          submittedAt: string;
        };
      }>(`/exams/${activeExam.id}/submit`, {
        method: 'POST',
        body: JSON.stringify({ answers }),
      });

      const updatedExam: ExamRecord = {
        ...activeExam,
        studentAnswers: answers,
        score: res.result.score,
        total: res.result.total,
        percentage: res.result.percentage,
        weakTopics: res.result.weakTopics,
        submittedAt: res.result.submittedAt,
      };
      setActiveExam(updatedExam);
      setExams((prev) => prev.map((ex) => (ex.id === updatedExam.id ? updatedExam : ex)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر تصحيح الامتحان.', 'Failed to grade exam.'));
    } finally {
      setSubmitting(false);
    }
  }

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div className="space-y-6">
      {/* Exam Generator Form */}
      <form
        onSubmit={handleGenerateExam}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {t(lang, 'مولّد الامتحانات والتدريبات الذكي', 'NEXUS Exam Generator')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t(lang, 'تصحيح آلي مع شرح سبب صحة الإجابة الصحيحة وسبب خطأ كل اختيار آخر.', 'Instant grading with why-right and why-wrong explanations.')}
            </p>
          </div>
          <button
            type="submit"
            disabled={generating}
            className="flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            <span>{generating ? t(lang, 'جاري إعداد الأسئلة...', 'Generating...') : t(lang, 'إنشاء وبدء الامتحان', 'Generate & Start Exam')}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="ex-lesson" className="mb-1 block text-[11px] font-semibold text-slate-500">
              {t(lang, 'من درس منهجي', 'Lesson')}
            </label>
            <select
              id="ex-lesson"
              value={lessonId}
              onChange={(e) => {
                setLessonId(e.target.value);
                if (e.target.value) setDocId('');
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">{t(lang, '— اختر درسًا —', '— Select lesson —')}</option>
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {lang === 'en' ? l.titleEn : l.titleAr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ex-doc" className="mb-1 block text-[11px] font-semibold text-slate-500">
              {t(lang, 'أو ملف PDF', 'Or PDF')}
            </label>
            <select
              id="ex-doc"
              value={docId}
              onChange={(e) => {
                setDocId(e.target.value);
                if (e.target.value) setLessonId('');
              }}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">{t(lang, '— بدون ملف —', '— None —')}</option>
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.fileName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ex-topic" className="mb-1 block text-[11px] font-semibold text-slate-500">
              {t(lang, 'أو موضوع حر', 'Or Custom Topic')}
            </label>
            <input
              id="ex-topic"
              type="text"
              value={customTopic}
              onChange={(e) => setCustomTopic(e.target.value)}
              placeholder={t(lang, 'مثال: الاتزان الأيوني', 'e.g. Ionic Equilibrium')}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>

          <div>
            <label htmlFor="ex-count" className="mb-1 block text-[11px] font-semibold text-slate-500">
              {t(lang, 'عدد الأسئلة', 'Questions')}
            </label>
            <select
              id="ex-count"
              value={count}
              onChange={(e) => setCount(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
            >
              {[3, 4, 5, 8, 10].map((n) => (
                <option key={n} value={n}>{n}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="ex-diff" className="mb-1 block text-[11px] font-semibold text-slate-500">
              {t(lang, 'الصعوبة والوقت', 'Difficulty & Time')}
            </label>
            <div className="flex gap-2">
              <select
                id="ex-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="أساسي">{t(lang, 'أساسي', 'Basic')}</option>
                <option value="متوسط">{t(lang, 'متوسط', 'Medium')}</option>
                <option value="متقدم">{t(lang, 'متقدم (ثانوية)', 'Advanced')}</option>
              </select>
              <input
                type="number"
                aria-label={t(lang, 'الوقت بالدقائق', 'Minutes')}
                min={5}
                max={90}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-14 rounded-lg border border-slate-300 px-2 py-2 text-xs tabular-nums dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            {t(lang, 'أنواع الأسئلة:', 'Types:')}
          </span>
          {['اختيار من متعدد', 'صح وخطأ', 'أكمل', 'مسائل حسابية', 'أسئلة مقالية'].map((qt) => {
            const active = selectedTypes.includes(qt);
            return (
              <button
                key={qt}
                type="button"
                onClick={() => toggleQuestionType(qt)}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'border-blue-600 bg-blue-50 text-blue-800 dark:border-sky-500 dark:bg-sky-950/50 dark:text-sky-200'
                    : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-400'
                }`}
              >
                {qt}
              </button>
            );
          })}
        </div>
      </form>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Past Exams History */}
        <aside className="space-y-2.5 lg:col-span-4">
          <h3 className="font-display text-sm font-bold text-slate-700 dark:text-slate-300">
            {t(lang, `سجل الامتحانات (${exams.length})`, `Exam History (${exams.length})`)}
          </h3>
          {exams.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
              {t(lang, 'لم تقم بإنشاء امتحانات بعد.', 'No exams created yet.')}
            </div>
          ) : (
            <ul className="space-y-2">
              {exams.map((ex) => (
                <li key={ex.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveExam(ex);
                      setAnswers(ex.studentAnswers || {});
                      setSecondsLeft(ex.durationMinutes * 60);
                    }}
                    className={`w-full rounded-xl border p-3 text-start ${
                      activeExam?.id === ex.id
                        ? 'border-blue-600 bg-blue-50/70 dark:border-sky-500 dark:bg-sky-950/40'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
                    }`}
                  >
                    <p className="text-xs font-bold text-slate-900 dark:text-white">{ex.title}</p>
                    <p className="mt-1 text-[11px] text-slate-500 tabular-nums dark:text-slate-400">
                      {ex.subjectName} · {ex.questions.length} {t(lang, 'أسئلة', 'questions')} ·{' '}
                      {ex.submittedAt ? `${ex.percentage}%` : t(lang, 'قيد الحل', 'In progress')}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        {/* Active Exam Session or Detailed Results */}
        <section className="lg:col-span-8">
          {!activeExam ? (
            <div className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
              <ClipboardCheck className="mb-3 h-8 w-8 text-blue-700 dark:text-sky-400" />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {t(lang, 'أنشئ امتحانًا جديدًا أو اختر امتحانًا سابقًا لمراجعة نتائجه.', 'Generate a new exam or select a past exam to review.')}
              </p>
            </div>
          ) : (
            <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeExam.subjectName} · {activeExam.difficulty}
                  </p>
                  <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">{activeExam.title}</h3>
                </div>

                {activeExam.submittedAt ? (
                  <div className="text-end">
                    <p className="font-display text-2xl font-extrabold text-blue-700 tabular-nums dark:text-sky-400">
                      {activeExam.score} / {activeExam.total} ({activeExam.percentage}%)
                    </p>
                    <p className="text-xs text-slate-500">{t(lang, 'النتيجة النهائية', 'Final Score')}</p>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-800 tabular-nums dark:text-slate-200">
                    <Clock className="h-4 w-4 text-blue-700 dark:text-sky-400" />
                    <span>{String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}</span>
                  </div>
                )}
              </header>

              {activeExam.submittedAt && activeExam.weakTopics && activeExam.weakTopics.length > 0 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
                  <p className="font-bold">{t(lang, 'نقاط الضعف المكتشفة للمراجعة:', 'Detected Weak Topics:')}</p>
                  <p className="mt-1">{activeExam.weakTopics.join(' · ')}</p>
                </div>
              )}

              <div className="space-y-5">
                {activeExam.questions.map((q, idx) => {
                  const chosen = answers[q.id] ?? activeExam.studentAnswers?.[q.id] ?? '';
                  const isSubmitted = Boolean(activeExam.submittedAt);
                  const isCorrect =
                    isSubmitted &&
                    chosen.trim().toLowerCase() === q.correctAnswer.trim().toLowerCase();

                  return (
                    <div key={q.id} className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-bold text-slate-900 dark:text-white">
                          <span className="tabular-nums">{idx + 1}.</span> {q.prompt}
                        </p>
                        <span className="shrink-0 text-[11px] text-slate-500">{q.topic}</span>
                      </div>

                      {q.options && q.options.length > 0 ? (
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          {q.options.map((opt) => {
                            const selected = chosen === opt;
                            return (
                              <button
                                key={opt}
                                type="button"
                                disabled={isSubmitted}
                                onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                                className={`rounded-lg border px-3 py-2 text-start text-xs font-medium transition-colors ${
                                  isSubmitted && opt === q.correctAnswer
                                    ? 'border-emerald-500 bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                                    : isSubmitted && selected && opt !== q.correctAnswer
                                      ? 'border-red-400 bg-red-50 text-red-800 dark:bg-red-950/40 dark:text-red-200'
                                      : selected
                                        ? 'border-blue-600 bg-blue-50 text-blue-900 dark:border-sky-500 dark:bg-sky-950/40 dark:text-white'
                                        : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'
                                }`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <input
                          type="text"
                          disabled={isSubmitted}
                          value={chosen}
                          onChange={(e) => setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))}
                          placeholder={t(lang, 'اكتب إجابتك هنا...', 'Write your answer...')}
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                        />
                      )}

                      {isSubmitted && (
                        <div className="space-y-2 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-800/60">
                          <div className="flex items-center gap-1.5 font-bold">
                            {isCorrect ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <XCircle className="h-4 w-4 text-red-600 dark:text-red-400" />
                            )}
                            <span>
                              {t(lang, 'الإجابة الصحيحة:', 'Correct Answer:')} {q.correctAnswer}
                            </span>
                          </div>
                          <p className="text-slate-700 dark:text-slate-200">
                            <span className="font-semibold">{t(lang, 'لماذا هي صحيحة:', 'Why it is right:')}</span> {q.explanationRight}
                          </p>
                          {Object.entries(q.explanationWrong || {}).length > 0 && (
                            <div className="space-y-1 text-slate-600 dark:text-slate-300">
                              <p className="font-semibold">{t(lang, 'لماذا الخيارات الأخرى غير صحيحة:', 'Why other options are wrong:')}</p>
                              {Object.entries(q.explanationWrong).map(([opt, reason]) => (
                                <p key={opt}>• <span className="font-medium">{opt}:</span> {reason}</p>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {!activeExam.submittedAt && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmitExam}
                  className="w-full rounded-xl bg-blue-700 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
                >
                  {submitting ? t(lang, 'جاري التصحيح...', 'Grading...') : t(lang, 'تسليم الامتحان وعرض الشرح المفصل', 'Submit & Grade Exam')}
                </button>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
