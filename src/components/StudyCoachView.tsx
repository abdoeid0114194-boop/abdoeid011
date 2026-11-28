import React, { useEffect, useRef, useState } from 'react';
import {
  HeartHandshake,
  Send,
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  PlusCircle,
  Clock,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { t } from '../lib/i18n';
import {
  buildStudyCoachPlaybook,
  type StudyCoachProblemId,
} from '../utils/memoryGameEngine';
import { buildVisualExplanationSpec } from '../utils/visualExplainerEngine';
import { VisualExplanationCard } from './VisualExplanationCard';
import type { AppLanguage, CoachMessage, StudyPlanItem, SubjectInfo } from '../types';

interface StudyCoachViewProps {
  lang: AppLanguage;
  subjects: SubjectInfo[];
  onPlansCreated?: (newPlans: StudyPlanItem[]) => void;
  onNavigateGames?: () => void;
  onNavigateTutor?: () => void;
}

const PROBLEMS: Array<{
  id: StudyCoachProblemId;
  ar: string;
  en: string;
  descAr: string;
  descEn: string;
  accent: string;
}> = [
  {
    id: 'cant_start',
    ar: 'مش عارف أبدأ منين',
    en: "Can't get started",
    descAr: 'تسويف وصعوبة فتح الكتاب',
    descEn: 'Procrastination & blank-page block',
    accent: 'border-rose-200 bg-rose-50/80 text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-200',
  },
  {
    id: 'forget_fast',
    ar: 'بذاكر وبنسى بسرعة',
    en: 'Forget quickly',
    descAr: 'المعلومة بتتبخر بعد يومين',
    descEn: 'Low retention after reading',
    accent: 'border-amber-200 bg-amber-50/80 text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200',
  },
  {
    id: 'backlog',
    ar: 'مراكم عليا دروس كتير',
    en: 'Lesson backlog',
    descAr: 'حاسس إن المنهج سبقني',
    descEn: 'Overwhelmed by overdue lessons',
    accent: 'border-indigo-200 bg-indigo-50/80 text-indigo-800 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-200',
  },
  {
    id: 'distracted',
    ar: 'بتشتت وباخد الموبايل',
    en: 'Easily distracted',
    descAr: 'سرحان وضعف تركيز',
    descEn: 'Phone & attention drift',
    accent: 'border-teal-200 bg-teal-50/80 text-teal-800 dark:border-teal-900/50 dark:bg-teal-950/30 dark:text-teal-200',
  },
  {
    id: 'exam_fear',
    ar: 'خوف وتوتر من الامتحان',
    en: 'Exam anxiety',
    descAr: 'قلق بيمنعني أركز',
    descEn: 'Stress before tests',
    accent: 'border-violet-200 bg-violet-50/80 text-violet-800 dark:border-violet-900/50 dark:bg-violet-950/30 dark:text-violet-200',
  },
  {
    id: 'hard_subject',
    ar: 'مادة صعبة ومش فاهمها',
    en: 'Tough subject',
    descAr: 'معادلات ومفاهيم معقدة',
    descEn: 'Struggling with hard concepts',
    accent: 'border-sky-200 bg-sky-50/80 text-sky-800 dark:border-sky-900/50 dark:bg-sky-950/30 dark:text-sky-200',
  },
];

interface LocalCoachMessage extends CoachMessage {
  pending?: boolean;
  failed?: boolean;
  isLocalFallback?: boolean;
}

export const StudyCoachView: React.FC<StudyCoachViewProps> = ({
  lang,
  subjects,
  onPlansCreated,
  onNavigateGames,
  onNavigateTutor,
}) => {
  const [selectedProblem, setSelectedProblem] = useState<StudyCoachProblemId>('cant_start');
  const [minutesAvailable, setMinutesAvailable] = useState<number>(45);
  const [selectedSubject, setSelectedSubject] = useState<string>(
    subjects[0]?.nameAr || 'الكيمياء'
  );
  const [savingPlan, setSavingPlan] = useState(false);
  const [planSavedMsg, setPlanSavedMsg] = useState<string | null>(null);

  // Coach Chat State
  const [messages, setMessages] = useState<LocalCoachMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Focus Pomodoro Timer State
  const [presetMinutes, setPresetMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [sessionsCompleted, setSessionsCompleted] = useState(0);

  useEffect(() => {
    if (subjects.length > 0 && !subjects.some((s) => s.nameAr === selectedSubject)) {
      setSelectedSubject(subjects[0].nameAr);
    }
  }, [subjects, selectedSubject]);

  useEffect(() => {
    apiFetch<{ messages: CoachMessage[] }>('/ai/coach/messages')
      .then((res) => {
        if (Array.isArray(res?.messages)) {
          setMessages(res.messages.filter(Boolean));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          setSessionsCompleted((c) => c + 1);
          playGentleChime();
          return presetMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning, presetMinutes]);

  function playGentleChime() {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(783.99, ctx.currentTime + 0.25);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.55);
    } catch {
      // ignore audio errors
    }
  }

  const playbook = buildStudyCoachPlaybook(selectedProblem, minutesAvailable, selectedSubject);

  async function sendCoachMessage(rawText: string, retryTempId?: string) {
    const trimmed = rawText.trim();
    if (!trimmed || loading) return;

    const problemLabel = PROBLEMS.find((p) => p.id === selectedProblem)?.ar;
    const tempId = retryTempId || `pending_${Date.now()}`;

    setChatError(null);
    setLoading(true);

    if (retryTempId) {
      setMessages((prev) =>
        prev.map((m) => (m.id === retryTempId ? { ...m, pending: true, failed: false } : m))
      );
    } else {
      const optimistic: LocalCoachMessage = {
        id: tempId,
        role: 'user',
        problemTag: problemLabel,
        content: trimmed,
        createdAt: new Date().toISOString(),
        pending: true,
      };
      setMessages((prev) => [...prev, optimistic]);
    }

    try {
      const res = await apiFetch<{
        userMessage: CoachMessage;
        assistantMessage: CoachMessage;
      }>('/ai/study-coach', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          problemTag: problemLabel,
          language: lang,
        }),
      });

      if (!res?.userMessage || !res?.assistantMessage) {
        throw new Error('استجابة غير مكتملة من الخادم.');
      }

      setMessages((prev) => {
        const withoutTemp = prev.filter((m) => m.id !== tempId);
        return [...withoutTemp, res.userMessage, res.assistantMessage];
      });
      if (!retryTempId) setInput('');
      setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
    } catch (err) {
      setMessages((prev) =>
        prev.map((m) => (m.id === tempId ? { ...m, pending: false, failed: true } : m))
      );
      setChatError(
        err instanceof ApiError
          ? err.message
          : t(lang, 'تعذر إرسال رسالتك لمساعد المذاكرة. يمكنك استخدام الخطة العملية المجاورة أو إعادة المحاولة.', 'Could not reach Study Coach AI. You can use the practical plan beside or retry.')
      );
    } finally {
      setLoading(false);
    }
  }

  function handleShowLocalCoachPlanCard() {
    const summaryText = [
      `🧭 ${playbook.headline}`,
      playbook.empathyNote,
      ...playbook.steps.map((s, idx) => `${idx + 1}. ${s.technique} (${s.durationMinutes} دقيقة): ${s.title} — ${s.tip}`),
    ].join('\n\n');

    const localCardMsg: LocalCoachMessage = {
      id: `local_coach_${Date.now()}`,
      role: 'assistant',
      problemTag: PROBLEMS.find((p) => p.id === selectedProblem)?.ar,
      content: `${summaryText}\n\nℹ️ خطة عملية جاهزة من دليل المذاكرة المحلي (بدون استدعاء الذكاء الاصطناعي — يمكنك البدء بتنفيذها فورًا).`,
      visualAid: buildVisualExplanationSpec({
        text: summaryText,
        lessonTitle: playbook.headline,
        subjectName: selectedSubject,
        isCoaching: true,
      }),
      isLocalFallback: true,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, localCardMsg]);
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }), 60);
  }

  async function handleSavePlaybookToPlan() {
    if (savingPlan) return;
    setSavingPlan(true);
    setPlanSavedMsg(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const created: StudyPlanItem[] = [];
      for (const step of playbook.steps) {
        const res = await apiFetch<{ plan: StudyPlanItem }>('/study-plans', {
          method: 'POST',
          body: JSON.stringify({
            title: step.title,
            subjectName: selectedSubject,
            scheduledDate: today,
            durationMinutes: step.durationMinutes,
            priority: 'high',
          }),
        });
        if (res?.plan) created.push(res.plan);
      }
      if (created.length > 0 && onPlansCreated) {
        onPlansCreated(created);
      }
      setPlanSavedMsg(
        t(
          lang,
          `تمت إضافة ${created.length} مهام عملية إلى خطة مذاكرتك اليوم بنجاح!`,
          `Added ${created.length} steps to your daily study plan!`
        )
      );
    } catch {
      setPlanSavedMsg(t(lang, 'تعذر حفظ المهام في الخطة حاليًا.', 'Could not save steps right now.'));
    } finally {
      setSavingPlan(false);
    }
  }

  async function handleClearCoachChat() {
    try {
      await apiFetch('/ai/coach/messages', { method: 'DELETE' });
      setMessages([]);
      setChatError(null);
    } catch {
      // ignore
    }
  }

  const totalPresetSeconds = presetMinutes * 60;
  const progressRatio = Math.max(0, Math.min(1, secondsLeft / totalPresetSeconds));
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Uplifting Coach Hero Banner */}
      <section className="grid grid-cols-1 items-center gap-6 overflow-hidden rounded-2xl border border-rose-200/80 bg-gradient-to-br from-rose-50 via-amber-50/70 to-teal-50/70 p-6 lg:grid-cols-12 dark:border-rose-900/40 dark:from-slate-900 dark:via-rose-950/20 dark:to-slate-900">
        <div className="space-y-3 lg:col-span-8">
          <p className="text-xs font-bold text-rose-700 dark:text-rose-300">
            {t(lang, 'مساعد المذاكرة والتركيز · رفيقك وقت الصعوبات', 'Study Coach & Focus Mentor')}
          </p>
          <h2 className="font-display text-2xl font-extrabold text-slate-900 sm:text-3xl dark:text-white">
            {t(
              lang,
              'مش عارف تذاكر أو حاسس بضغط المنهج؟ احكي لي وهنرتّبها خطوة بخطوة.',
              'Stuck, overwhelmed, or struggling to start? Let us break it down together.'
            )}
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {t(
              lang,
              'اختر المشكلة التي تواجهك الآن لتجهيز خطة إنقاذ عملية قابلة للحفظ، أو تكلم مباشرة مع مساعد المذاكرة، أو شغّل مؤقت التركيز العميق.',
              'Choose your current study blocker for an actionable recovery plan, chat with your mentor, or start a deep-focus sprint.'
            )}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            {onNavigateGames && (
              <button
                type="button"
                onClick={onNavigateGames}
                className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-bold text-white hover:bg-violet-700 whitespace-nowrap"
              >
                {t(lang, 'جرّب ألعاب الحفظ لتنشيط عقلك', 'Warm up with Memory Games')}
              </button>
            )}
            {onNavigateTutor && (
              <button
                type="button"
                onClick={onNavigateTutor}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50 whitespace-nowrap dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              >
                {t(lang, 'الذهاب لشرح الدروس (المعلم الذكي)', 'Go to Smart Tutor')}
              </button>
            )}
          </div>
        </div>

        <div className="flex justify-center lg:col-span-4">
          <div className="relative h-44 w-44 overflow-hidden rounded-2xl border border-amber-200/80 bg-white shadow-sm sm:h-48 sm:w-48 dark:border-slate-700 dark:bg-slate-950">
            <img
              src="/src/assets/images/study_coach_illustration_1795883855466.jpg"
              alt={t(lang, 'بيئة مذاكرة هادئة ومشجعة مع مصباح وساعة رملية', 'Warm motivating study desk with lamp and hourglass')}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover animate-hero-breath"
            />
          </div>
        </div>
      </section>

      {/* Quick Struggle Selector */}
      <section className="space-y-3">
        <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
          {t(lang, '1. إيه أكتر حاجة مضايقاك في المذاكرة دلوقتي؟', '1. What is blocking your study session right now?')}
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PROBLEMS.map((p) => {
            const active = selectedProblem === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedProblem(p.id)}
                className={`rounded-xl border p-4 text-start transition-transform duration-150 hover:-translate-y-0.5 ${
                  active
                    ? `${p.accent} ring-2 ring-rose-500/70 dark:ring-rose-400/70`
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900'
                }`}
              >
                <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {lang === 'en' ? p.en : p.ar}
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  {lang === 'en' ? p.descEn : p.descAr}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Split: Coach Conversation + Actionable Recovery Plan & Pomodoro Timer */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Interactive Study Coach Chat */}
        <section className="flex min-h-[480px] flex-col rounded-2xl border border-rose-200/80 bg-gradient-to-br from-rose-50/75 via-amber-50/45 to-sky-50/70 p-5 lg:col-span-7 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300">
                <HeartHandshake className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {t(lang, 'حوار مباشر مع مساعد المذاكرة', 'Talk to Study Coach')}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t(lang, 'احكِ لي وضعك وسأقترح عليك خطوات تناسب يومك', 'Tell me how you feel and get a realistic micro-plan')}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleClearCoachChat}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{t(lang, 'مسح الحوار', 'Clear')}</span>
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto py-2 pe-1">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center rounded-xl bg-amber-50/50 p-6 text-center dark:bg-slate-800/40">
                <Sparkles className="mb-2 h-7 w-7 text-amber-600 dark:text-amber-400" />
                <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {t(lang, 'ابدأ الكلام — أنا هنا أسمعك وأرتب معك', 'Start talking — I am here to help you organize')}
                </p>
                <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                  {t(
                    lang,
                    'اختر جملة سريعة أو اكتب مشكلتك بحرية:',
                    'Pick a starter prompt or describe your situation freely:'
                  )}
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {[
                    'عندي امتحان كيمياء الأسبوع الجاي ومش عارف أبدأ منين',
                    'كل ما أقعد أذاكر بمسك الموبايل وبضيع ساعتين',
                    'بذاكر الأحياء كويس بس بنسى المصطلحات تاني يوم',
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setInput(sample)}
                      className="rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-rose-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.role === 'user' ? 'items-start' : 'items-end'}`}
                >
                  <div
                    className={`max-w-xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-gradient-to-br from-rose-600 to-amber-600 text-white shadow-sm'
                        : 'border border-teal-200/80 bg-teal-50/50 text-slate-900 dark:border-teal-900/50 dark:bg-slate-800 dark:text-slate-100'
                    }`}
                  >
                    {msg.role === 'assistant' && (
                      <VisualExplanationCard
                        spec={
                          msg.visualAid ||
                          buildVisualExplanationSpec({
                            text: msg.content,
                            lessonTitle: msg.problemTag || playbook.headline,
                            isCoaching: true,
                          })
                        }
                        lang={lang}
                        compact
                        isLocalFallback={msg.isLocalFallback}
                      />
                    )}
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                    {msg.pending && (
                      <p className="mt-1.5 text-[11px] opacity-85">
                        {t(lang, 'جاري الإرسال...', 'Sending...')}
                      </p>
                    )}
                    {msg.failed && (
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/25 pt-1.5 text-[11px]">
                        <span>{t(lang, 'تعذر رد الذكاء الاصطناعي — راجع التنبيه بالأسفل', 'AI reply failed — see alert below')}</span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={handleShowLocalCoachPlanCard}
                            className="inline-flex items-center gap-1 rounded-md bg-amber-300 px-2 py-0.5 font-bold text-slate-950 hover:bg-amber-200"
                          >
                            <span>{t(lang, 'خطة مصوّرة (بدون AI)', 'Visual Plan')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => sendCoachMessage(msg.content, msg.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-white/20 px-2 py-0.5 font-bold hover:bg-white/30"
                          >
                            <RefreshCw className="h-3 w-3" />
                            <span>{t(lang, 'إعادة الإرسال', 'Retry')}</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
            <div ref={messagesEndRef} />
          </div>

          {chatError && (
            <div
              role="alert"
              className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-medium text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300"
            >
              <span className="flex-1">{chatError}</span>
              <button
                type="button"
                onClick={handleShowLocalCoachPlanCard}
                className="rounded-lg bg-gradient-to-r from-rose-500 to-amber-500 px-3 py-1.5 text-xs font-extrabold text-white shadow-xs hover:brightness-110 whitespace-nowrap"
              >
                {t(lang, 'عرض خطة الإنقاذ المصوّرة (بدون AI)', 'Show Visual Recovery Plan (No AI)')}
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendCoachMessage(input);
            }}
            className="mt-3 flex items-center gap-2"
          >
            <label htmlFor="coach-input" className="sr-only">
              {t(lang, 'اكتب مشكلتك في المذاكرة', 'Write your study struggle')}
            </label>
            <input
              id="coach-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t(
                lang,
                'احكِ لي إيه اللي مضايقك في المذاكرة النهارده...',
                'Tell me what is holding back your studying today...'
              )}
              className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 focus:border-rose-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-3 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-50 whitespace-nowrap"
            >
              <Send className="h-4 w-4" />
              <span>{t(lang, 'إرسال', 'Send')}</span>
            </button>
          </form>
        </section>

        {/* Right Column: Instant Recovery Plan Builder + Focus Timer */}
        <aside className="space-y-5 lg:col-span-5">
          {/* Focus Sprint Timer */}
          <div className="rounded-2xl border border-teal-200 bg-gradient-to-br from-teal-50/90 to-sky-50/70 p-5 dark:border-teal-900/50 dark:from-slate-900 dark:to-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {t(lang, 'مؤقت التركيز العميق (بومودورو)', 'Deep Focus Timer')}
                </h3>
              </div>
              <span className="text-xs font-semibold text-teal-700 tabular-nums dark:text-teal-300">
                {t(lang, `جلسات منجزة: ${sessionsCompleted}`, `Completed: ${sessionsCompleted}`)}
              </span>
            </div>

            <div className="flex flex-col items-center gap-4 sm:flex-row">
              <div className="relative flex h-28 w-28 shrink-0 items-center justify-center">
                <svg className="h-28 w-28 -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="8"
                    className="text-slate-100 dark:text-slate-800"
                  />
                  <circle
                    cx="50"
                    cy="50"
                    r="42"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={2 * Math.PI * 42}
                    strokeDashoffset={2 * Math.PI * 42 * (1 - progressRatio)}
                    className="text-teal-600 transition-all duration-300 dark:text-teal-400"
                  />
                </svg>
                <span className="absolute font-mono text-xl font-bold text-slate-900 tabular-nums dark:text-white">
                  {mins}:{secs}
                </span>
              </div>

              <div className="flex flex-1 flex-col gap-2.5">
                <div className="flex flex-wrap gap-1.5">
                  {[15, 25, 50].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setPresetMinutes(m);
                        setSecondsLeft(m * 60);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold tabular-nums ${
                        presetMinutes === m
                          ? 'bg-teal-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200'
                      }`}
                    >
                      {m} {t(lang, 'د', 'm')}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTimerRunning((r) => !r)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-3 py-2 text-xs font-bold text-white hover:bg-teal-700"
                  >
                    {timerRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    <span>{timerRunning ? t(lang, 'إيقاف مؤقت', 'Pause') : t(lang, 'ابدأ التركيز', 'Start Focus')}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={t(lang, 'إعادة ضبط المؤقت', 'Reset timer')}
                    onClick={() => {
                      setTimerRunning(false);
                      setSecondsLeft(presetMinutes * 60);
                    }}
                    className="rounded-xl border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
                  >
                    <RotateCcw className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 3-Step Actionable Study Reset Plan */}
          <div className="rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50/90 to-rose-50/60 p-5 dark:border-amber-900/40 dark:from-slate-900 dark:to-slate-900">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {playbook.headline}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {playbook.empathyNote}
            </p>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <div>
                <label htmlFor="coach-subj" className="mb-1 block text-[11px] font-semibold text-slate-500">
                  {t(lang, 'المادة المستهدفة', 'Subject')}
                </label>
                <select
                  id="coach-subj"
                  value={selectedSubject}
                  onChange={(e) => setSelectedSubject(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.nameAr}>
                      {lang === 'en' ? s.nameEn : s.nameAr}
                    </option>
                  ))}
                  {subjects.length === 0 && <option value="الكيمياء">الكيمياء</option>}
                </select>
              </div>
              <div>
                <label htmlFor="coach-mins" className="mb-1 block text-[11px] font-semibold text-slate-500">
                  {t(lang, 'الوقت المتاح اليوم', 'Time Available')}
                </label>
                <select
                  id="coach-mins"
                  value={minutesAvailable}
                  onChange={(e) => setMinutesAvailable(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                >
                  <option value={30}>30 {t(lang, 'دقيقة', 'min')}</option>
                  <option value={45}>45 {t(lang, 'دقيقة', 'min')}</option>
                  <option value={60}>60 {t(lang, 'دقيقة', 'min')}</option>
                  <option value={90}>90 {t(lang, 'دقيقة', 'min')}</option>
                  <option value={120}>120 {t(lang, 'دقيقة', 'min')}</option>
                </select>
              </div>
            </div>

            <ol className="mt-4 space-y-2.5">
              {playbook.steps.map((step, i) => (
                <li
                  key={i}
                  className="rounded-xl border border-slate-100 bg-amber-50/40 p-3 dark:border-slate-800 dark:bg-slate-800/50"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-amber-800 dark:text-amber-300">
                      {i + 1}. {step.technique}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-500 tabular-nums dark:text-slate-400">
                      {step.durationMinutes} {t(lang, 'دقيقة', 'min')}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-white">{step.title}</p>
                  <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">{step.tip}</p>
                </li>
              ))}
            </ol>

            <button
              type="button"
              disabled={savingPlan}
              onClick={handleSavePlaybookToPlan}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-60"
            >
              <PlusCircle className="h-4 w-4" />
              <span>
                {savingPlan
                  ? t(lang, 'جاري الحفظ في خطتك...', 'Saving to your plan...')
                  : t(lang, 'أضف هذه الخطوات لخطة مذاكرتي اليوم', 'Save Steps to Today’s Study Plan')}
              </span>
            </button>

            {planSavedMsg && (
              <div className="mt-2.5 flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{planSavedMsg}</span>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
