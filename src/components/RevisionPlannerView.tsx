import React, { useEffect, useState } from 'react';
import { Layers, Calendar, BarChart3, CheckCircle2, Circle, Plus, Trash2, Sparkles, Brain } from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { t } from '../lib/i18n';
import type { AppLanguage, LessonSummary, RevisionCard, StudentMemoryProfile, StudyPlanItem } from '../types';

interface RevisionPlannerViewProps {
  lang: AppLanguage;
  lessons: LessonSummary[];
  cards: RevisionCard[];
  plans: StudyPlanItem[];
  progress: {
    totalLessons: number;
    completedLessons: number;
    mindMapsCount: number;
    docsCount: number;
    examsTaken: number;
    avgExamScore: number;
    weakTopics?: Array<{ topic: string; count: number }>;
  } | null;
  onCardsChange: (cards: RevisionCard[]) => void;
  onPlansChange: (plans: StudyPlanItem[]) => void;
}

export const RevisionPlannerView: React.FC<RevisionPlannerViewProps> = ({
  lang,
  lessons,
  cards,
  plans,
  progress,
  onCardsChange,
  onPlansChange,
}) => {
  const [tab, setTab] = useState<'flashcards' | 'summaries' | 'planner' | 'progress'>('flashcards');
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const [revLessonId, setRevLessonId] = useState(lessons[0]?.id || '');
  const [revType, setRevType] = useState<'short' | 'detailed' | 'night_before' | 'flashcards'>('night_before');
  const [summaryResult, setSummaryResult] = useState<{ summaryMarkdown: string; keyPoints: string[] } | null>(null);
  const [generatingRev, setGeneratingRev] = useState(false);

  const [planTitle, setPlanTitle] = useState('');
  const [planSubject, setPlanSubject] = useState('الكيمياء');
  const [planMinutes, setPlanMinutes] = useState(45);
  const [planDate, setPlanDate] = useState(new Date().toISOString().slice(0, 10));
  const [memory, setMemory] = useState<StudentMemoryProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!revLessonId && lessons.length > 0) {
      setRevLessonId(lessons[0].id);
    }
  }, [lessons, revLessonId]);

  useEffect(() => {
    apiFetch<{ memory: StudentMemoryProfile }>('/student/memory')
      .then((res) => setMemory(res.memory))
      .catch(() => {});
  }, [tab]);

  async function handleClearMemory() {
    setError(null);
    try {
      const res = await apiFetch<{ memory: StudentMemoryProfile }>('/student/memory', { method: 'DELETE' });
      setMemory(res.memory);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر مسح الذاكرة.', 'Failed to clear memory.'));
    }
  }

  const currentCard = cards[cardIndex] || null;

  async function handleRateCard(quality: 1 | 2 | 3 | 4) {
    if (!currentCard) return;
    try {
      const res = await apiFetch<{ intervalDays: number; easeFactor: number; repetitions: number; nextReviewAt: string }>(
        `/revision/cards/${currentCard.id}/review`,
        {
          method: 'POST',
          body: JSON.stringify({ quality }),
        }
      );
      const updated = cards.map((c) => (c.id === currentCard.id ? { ...c, ...res } : c));
      onCardsChange(updated);
      setFlipped(false);
      setCardIndex((i) => (cards.length > 0 ? (i + 1) % cards.length : 0));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر تسجيل تقييم البطاقة.', 'Failed to record review rating.'));
    }
  }

  async function handleGenerateRevision() {
    setError(null);
    setGeneratingRev(true);
    try {
      const res = await apiFetch<{
        summaryMarkdown: string;
        keyPoints: string[];
        cards: RevisionCard[];
      }>('/revision/generate', {
        method: 'POST',
        body: JSON.stringify({ lessonId: revLessonId, revisionType: revType }),
      });
      setSummaryResult({ summaryMarkdown: res.summaryMarkdown, keyPoints: res.keyPoints });
      if (res.cards.length > 0) {
        onCardsChange([...res.cards, ...cards]);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر توليد المراجعة.', 'Failed to generate revision bundle.'));
    } finally {
      setGeneratingRev(false);
    }
  }

  async function handleAddPlan(e: React.FormEvent) {
    e.preventDefault();
    if (!planTitle.trim()) return;
    try {
      const res = await apiFetch<{ plan: StudyPlanItem }>('/study-plans', {
        method: 'POST',
        body: JSON.stringify({
          title: planTitle.trim(),
          subjectName: planSubject,
          scheduledDate: planDate,
          durationMinutes: planMinutes,
        }),
      });
      onPlansChange([...plans, res.plan]);
      setPlanTitle('');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر إضافة المهمة.', 'Failed to add task.'));
    }
  }

  async function handleTogglePlan(planId: string, completed: boolean) {
    try {
      await apiFetch(`/study-plans/${planId}`, {
        method: 'PATCH',
        body: JSON.stringify({ completed }),
      });
      onPlansChange(plans.map((p) => (p.id === planId ? { ...p, completed } : p)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر تحديث المهمة.', 'Failed to update task.'));
    }
  }

  async function handleDeletePlan(planId: string) {
    try {
      await apiFetch(`/study-plans/${planId}`, { method: 'DELETE' });
      onPlansChange(plans.filter((p) => p.id !== planId));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t(lang, 'تعذر حذف المهمة.', 'Failed to delete task.'));
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 w-fit dark:bg-slate-800">
        {(
          [
            ['flashcards', t(lang, 'بطاقات المراجعة المتباعدة', 'Spaced Flashcards'), Layers],
            ['summaries', t(lang, 'الملخصات وليلة الامتحان', 'Smart Summaries'), Sparkles],
            ['planner', t(lang, 'خطة المذاكرة', 'Study Planner'), Calendar],
            ['progress', t(lang, 'المستوى ونقاط الضعف', 'Progress & Analytics'), BarChart3],
          ] as Array<[typeof tab, string, React.ComponentType<{ className?: string }>]>
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === id
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-950 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
          {error}
        </div>
      )}

      {tab === 'flashcards' && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          {currentCard ? (
            <div className="mx-auto max-w-xl space-y-5 text-center">
              <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                {currentCard.subjectName} · {currentCard.lessonTitle} · {cardIndex + 1} / {cards.length}
              </p>

              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="flex min-h-52 w-full flex-col items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 p-6 transition-colors hover:border-blue-400 dark:border-slate-700 dark:bg-slate-800/70"
              >
                <span className="mb-2 text-[11px] font-semibold text-blue-700 dark:text-sky-400">
                  {flipped ? t(lang, 'الإجابة', 'Answer') : t(lang, 'السؤال (اضغط لكشف الإجابة)', 'Question (Click to flip)')}
                </span>
                <p className="font-display text-lg font-bold leading-relaxed text-slate-900 dark:text-white">
                  {flipped ? currentCard.back : currentCard.front}
                </p>
              </button>

              <div className="grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => handleRateCard(1)}
                  className="rounded-lg border border-red-200 bg-red-50 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 dark:border-red-900/40 dark:bg-red-950/30 dark:text-red-300"
                >
                  {t(lang, 'صعب (أعد)', 'Hard (1d)')}
                </button>
                <button
                  type="button"
                  onClick={() => handleRateCard(2)}
                  className="rounded-lg border border-amber-200 bg-amber-50 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-300"
                >
                  {t(lang, 'متوسط', 'Medium')}
                </button>
                <button
                  type="button"
                  onClick={() => handleRateCard(3)}
                  className="rounded-lg border border-blue-200 bg-blue-50 py-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 dark:border-sky-900/40 dark:bg-sky-950/30 dark:text-sky-300"
                >
                  {t(lang, 'جيد', 'Good')}
                </button>
                <button
                  type="button"
                  onClick={() => handleRateCard(4)}
                  className="rounded-lg border border-emerald-200 bg-emerald-50 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-300"
                >
                  {t(lang, 'سهل جدًا', 'Easy')}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 tabular-nums">
                {t(lang, `الفاصل الحالي للتكرار: ${currentCard.intervalDays} يوم · التكرارات: ${currentCard.repetitions}`, `Current interval: ${currentCard.intervalDays}d · Reps: ${currentCard.repetitions}`)}
              </p>
            </div>
          ) : (
            <p className="py-10 text-center text-sm text-slate-500">{t(lang, 'لا توجد بطاقات مراجعة بعد.', 'No revision cards yet.')}</p>
          )}
        </section>
      )}

      {tab === 'summaries' && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-48 flex-1">
              <label htmlFor="rev-lesson" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                {t(lang, 'الدرس', 'Lesson')}
              </label>
              <select
                id="rev-lesson"
                value={revLessonId}
                onChange={(e) => setRevLessonId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                {lessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {lang === 'en' ? l.titleEn : l.titleAr}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="rev-type" className="mb-1 block text-xs font-semibold text-slate-600 dark:text-slate-300">
                {t(lang, 'نوع المراجعة', 'Summary Mode')}
              </label>
              <select
                id="rev-type"
                value={revType}
                onChange={(e) => setRevType(e.target.value as typeof revType)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
              >
                <option value="short">{t(lang, 'ملخص قصير', 'Short Summary')}</option>
                <option value="detailed">{t(lang, 'ملخص تفصيلي', 'Detailed Summary')}</option>
                <option value="night_before">{t(lang, 'مراجعة ليلة الامتحان', 'Night-Before-Exam')}</option>
                <option value="flashcards">{t(lang, 'توليد بطاقات تعليمية', 'Generate Flashcards')}</option>
              </select>
            </div>
            <button
              type="button"
              disabled={generatingRev}
              onClick={handleGenerateRevision}
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
            >
              {generatingRev ? t(lang, 'جاري التوليد...', 'Generating...') : t(lang, 'توليد حزمة المراجعة', 'Generate Revision')}
            </button>
          </div>

          {summaryResult && (
            <div className="space-y-4 border-t border-slate-200 pt-4 dark:border-slate-800">
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                {summaryResult.summaryMarkdown}
              </div>
              {summaryResult.keyPoints.length > 0 && (
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {t(lang, 'أهم النقاط للتركيز', 'Key Takeaways')}
                  </h4>
                  <ul className="mt-2 list-disc space-y-1 ps-5 text-xs text-slate-700 dark:text-slate-300">
                    {summaryResult.keyPoints.map((pt, i) => (
                      <li key={i}>{pt}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {tab === 'planner' && (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <form onSubmit={handleAddPlan} className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <input
              type="text"
              value={planTitle}
              onChange={(e) => setPlanTitle(e.target.value)}
              placeholder={t(lang, 'مهمة مذاكرة جديدة...', 'New study task...')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-5 dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              value={planSubject}
              onChange={(e) => setPlanSubject(e.target.value)}
              placeholder={t(lang, 'المادة', 'Subject')}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="date"
              value={planDate}
              onChange={(e) => setPlanDate(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums sm:col-span-2 dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="number"
              min={10}
              max={240}
              value={planMinutes}
              onChange={(e) => setPlanMinutes(Number(e.target.value))}
              className="rounded-lg border border-slate-300 px-3 py-2 text-xs tabular-nums sm:col-span-1 dark:border-slate-700 dark:bg-slate-950"
            />
            <button
              type="submit"
              className="flex items-center justify-center gap-1 rounded-lg bg-blue-700 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800 sm:col-span-2"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{t(lang, 'إضافة', 'Add')}</span>
            </button>
          </form>

          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {plans.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                <button
                  type="button"
                  onClick={() => handleTogglePlan(p.id, !p.completed)}
                  className="flex flex-1 items-center gap-3 text-start"
                >
                  {p.completed ? (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <Circle className="h-5 w-5 shrink-0 text-slate-400" />
                  )}
                  <div>
                    <p className={`text-sm font-medium ${p.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                      {p.title}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {p.subjectName} · {p.scheduledDate} · {p.durationMinutes} {t(lang, 'دقيقة', 'min')}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${p.title}`}
                  onClick={() => handleDeletePlan(p.id)}
                  className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tab === 'progress' && (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            {t(lang, 'ملخص الأداء واكتشاف نقاط الضعف', 'Learning Progress & Weak Topics')}
          </h3>
          {progress ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                  <p className="text-xs text-slate-500">{t(lang, 'الدروس المكتملة', 'Lessons Completed')}</p>
                  <p className="mt-1 font-display text-xl font-bold tabular-nums">{progress.completedLessons} / {progress.totalLessons}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                  <p className="text-xs text-slate-500">{t(lang, 'عدد الامتحانات', 'Exams Taken')}</p>
                  <p className="mt-1 font-display text-xl font-bold tabular-nums">{progress.examsTaken}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                  <p className="text-xs text-slate-500">{t(lang, 'المتوسط العام', 'Average Score')}</p>
                  <p className="mt-1 font-display text-xl font-bold tabular-nums">{progress.avgExamScore}%</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60">
                  <p className="text-xs text-slate-500">{t(lang, 'الخرائط الذهنية', 'Mind Maps')}</p>
                  <p className="mt-1 font-display text-xl font-bold tabular-nums">{progress.mindMapsCount}</p>
                </div>
              </div>

              <div>
                <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {t(lang, 'الموضوعات التي تحتاج مراجعة إضافية', 'Topics Requiring Additional Practice')}
                </h4>
                {progress.weakTopics && progress.weakTopics.length > 0 ? (
                  <ul className="mt-2 space-y-2">
                    {progress.weakTopics.map((wt) => (
                      <li key={wt.topic} className="flex items-center justify-between rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs dark:border-amber-900/40 dark:bg-amber-950/30">
                        <span className="font-semibold text-amber-900 dark:text-amber-200">{wt.topic}</span>
                        <span className="tabular-nums text-amber-700 dark:text-amber-300">{wt.count} {t(lang, 'أخطاء', 'errors')}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-xs text-slate-500">
                    {t(lang, 'لا توجد نقاط ضعف مسجلة حتى الآن — قم بحل امتحان ليتم تحليل مستواك بدقة.', 'No weak points flagged yet. Complete an exam to analyze weak topics.')}
                  </p>
                )}
              </div>

              {memory && (
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-800/40">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Brain className="h-4 w-4 text-blue-700 dark:text-sky-400" />
                      <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {t(lang, 'الذاكرة التعليمية للطالب (تُستخدم لتخصيص المعلم والاختبارات)', 'Student Learning Memory Profile')}
                      </h4>
                    </div>
                    <button
                      type="button"
                      onClick={handleClearMemory}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-red-50 hover:text-red-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      {t(lang, 'مسح سجل المحادثات والحصص', 'Clear Conversation & Voice Memory')}
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                    <div>
                      <p className="text-slate-500">{t(lang, 'مستوى الفهم المقدر', 'Estimated Level')}</p>
                      <p className="font-bold text-slate-900 dark:text-white">{memory.understandingLevel}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">{t(lang, 'الدروس المكتملة', 'Completed Lessons')}</p>
                      <p className="font-bold tabular-nums text-slate-900 dark:text-white">{memory.completedLessonsCount}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">{t(lang, 'الحصص الصوتية المحفوظة', 'Saved Voice Sessions')}</p>
                      <p className="font-bold tabular-nums text-slate-900 dark:text-white">{memory.voiceSessionsCount}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">{t(lang, 'أهداف المذاكرة النشطة', 'Active Goals')}</p>
                      <p className="font-bold tabular-nums text-slate-900 dark:text-white">{memory.activeStudyGoals.length}</p>
                    </div>
                  </div>
                  {memory.completedLessonTitles.length > 0 && (
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      <span className="font-semibold">{t(lang, 'آخر الدروس المنجزة:', 'Completed:')}</span>{' '}
                      {memory.completedLessonTitles.join(' · ')}
                    </p>
                  )}
                </div>
              )}
            </div>
          ) : null}
        </section>
      )}
    </div>
  );
};
