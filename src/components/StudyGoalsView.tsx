import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Target,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  Sparkles,
  BookOpen,
  Brain,
  BookmarkCheck,
  Wrench,
  Mic,
  MicOff,
  Send,
  Award,
  AlertCircle,
  Plus,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { apiFetch, ApiError } from '../lib/api';
import { t } from '../lib/i18n';
import {
  buildLessonGoalsFromDetail,
  calculateGoalsCompletionPct,
  type LessonGoalsBlueprint,
  type RecitationEvaluation,
} from '../utils/studyGoalsEngine';
import { buildVisualExplanationSpec } from '../utils/visualExplainerEngine';
import { VisualExplanationCard } from './VisualExplanationCard';
import type {
  AppLanguage,
  LessonDetail,
  LessonSummary,
  RecitationAttemptRecord,
  StudyGoalProgressRecord,
  SubjectInfo,
} from '../types';

interface StudyGoalsViewProps {
  lang: AppLanguage;
  gradeId: string;
  gradeName: string;
  subjects: SubjectInfo[];
  lessons: LessonSummary[];
  initialLessonId?: string | null;
  onLaunchTutor?: (lessonId: string) => void;
  onLaunchGames?: () => void;
}

interface SpeechRecLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function buildQuickCustomBlueprint(lessonTitle: string, subjectName: string): LessonGoalsBlueprint {
  const safeKey = `custom_${Array.from(lessonTitle)
    .map((ch) => ch.charCodeAt(0).toString(16))
    .join('')
    .slice(0, 24)}`;

  return {
    lessonKey: safeKey || 'custom_lesson',
    lessonTitle,
    subjectName,
    isCustom: true,
    whatToDo: [
      {
        id: `${safeKey}_step_1`,
        label: `اقرأ العناوين الرئيسية والخريطة العامة لدرس "${lessonTitle}" في 5 دقائق`,
        hint: 'تحديد الصورة الكبيرة للدرس يمنع التوهان أثناء المذاكرة.',
      },
      {
        id: `${safeKey}_step_2`,
        label: 'استخرج المفاهيم الأساسية واربط كل سبب بنتيجته العلمية',
        hint: 'اسأل نفسك "لماذا" عند كل فقرة لتثبيت الفهم.',
      },
      {
        id: `${safeKey}_step_3`,
        label: 'لخّص القوانين والتعريفات المهمة ثم أخفِ الورقة وسمّعها غيبًا',
        hint: 'التسميع النشط يرفع التثبيت 3 أضعاف القراءة المتكررة.',
      },
      {
        id: `${safeKey}_step_4`,
        label: 'حل 5 أسئلة متدرجة الصعوبة بيدك على هذا الدرس فور الانتهاء',
        hint: 'ابدأ بالمثال المحلول ثم انتقل لمسائل الامتحانات السابقة.',
      },
    ],
    whatToKnow: [
      {
        id: `${safeKey}_know_1`,
        title: `الفكرة المحورية في ${lessonTitle}`,
        detail: `ما المشكلة العلمية أو الظاهرة التي يشرحها درس ${lessonTitle} وكيف ترتبط بباقي ${subjectName}؟`,
      },
      {
        id: `${safeKey}_know_2`,
        title: 'الشروط والعوامل المؤثرة',
        detail: 'العوامل التي تزيد أو تنقص من الظاهرة أو التفاعل والحالات الخاصة في مسائل الامتحان.',
      },
      {
        id: `${safeKey}_know_3`,
        title: 'أشهر الأخطاء والمقارنات',
        detail: 'المقارنة بين المصطلحات المتشابهة وتحويلات الوحدات القياسية قبل التعويض.',
      },
    ],
    whatToMemorize: [
      {
        id: `${safeKey}_mem_1`,
        kind: 'definition',
        title: `التعريف الأساسي لدرس ${lessonTitle}`,
        content: `اكتب هنا أو عدّل التعريف المرجعي الذي تريد حفظه وتسميعه من كتابك في درس ${lessonTitle} مع تحديد المفهوم والوحدة والشروط.`,
      },
      {
        id: `${safeKey}_mem_2`,
        kind: 'law',
        title: `القانون / القاعدة الأساسية في ${lessonTitle}`,
        formula: 'العلاقة الرياضية أو المعادلة الأساسية',
        content: `اذكر نص القانون والعوامل التي يتوقف عليها مع ذكر وحدة قياس كل متغير في درس ${lessonTitle}.`,
      },
    ],
    whatToDoSkills: [
      {
        id: `${safeKey}_skill_1`,
        label: `كتابة خطوات حل مسألة نموذجية في ${lessonTitle} بدون أخطاء في الوحدات`,
        exampleNote: 'اكتب المعطيات أولًا، ثم القانون، ثم التعويض، ثم التمييز.',
      },
      {
        id: `${safeKey}_skill_2`,
        label: 'تفسير الأسئلة المقالية (علل / ماذا يحدث عند) بالاعتماد على العلاقة العلمية',
        exampleNote: 'اربط بين السبب والقاعدة ثم اذكر النتيجة النهائية.',
      },
    ],
  };
}

export const StudyGoalsView: React.FC<StudyGoalsViewProps> = ({
  lang,
  gradeId,
  gradeName,
  subjects,
  lessons,
  initialLessonId,
  onLaunchTutor,
  onLaunchGames,
}) => {
  const gradeSubjects = useMemo(() => {
    const filtered = subjects.filter((s) => s.gradeId === gradeId);
    return filtered.length > 0 ? filtered : subjects;
  }, [subjects, gradeId]);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');
  const [selectedLessonId, setSelectedLessonId] = useState<string>(
    initialLessonId || lessons[0]?.id || 'les_chem_eq'
  );
  const [customTopicInput, setCustomTopicInput] = useState('');
  const [customBlueprint, setCustomBlueprint] = useState<LessonGoalsBlueprint | null>(null);

  const [lessonDetail, setLessonDetail] = useState<LessonDetail | null>(null);
  const [loadingLesson, setLoadingLesson] = useState(false);
  const [generatingAiGoals, setGeneratingAiGoals] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Saved Progress State
  const [progress, setProgress] = useState<StudyGoalProgressRecord>({
    lessonKey: selectedLessonId,
    checkedIds: [],
    recitedIds: [],
    lastScore: 0,
    updatedAt: '',
  });
  const [attempts, setAttempts] = useState<RecitationAttemptRecord[]>([]);

  // Memorize Hide/Show & Custom Card Addition
  const [hiddenItemIds, setHiddenItemIds] = useState<Record<string, boolean>>({});
  const [expandedSkillIds, setExpandedSkillIds] = useState<Record<string, boolean>>({});
  const [newMemTitle, setNewMemTitle] = useState('');
  const [newMemText, setNewMemText] = useState('');
  const [showAddMemForm, setShowAddMemForm] = useState(false);

  // Recitation Interactive State
  const [reciteTargetId, setReciteTargetId] = useState<string>('');
  const [reciteAnswer, setReciteAnswer] = useState('');
  const [submittingRecite, setSubmittingRecite] = useState(false);
  const [submittingAiRecite, setSubmittingAiRecite] = useState(false);
  const [latestEval, setLatestEval] = useState<RecitationEvaluation | null>(null);
  const [showModelAnswer, setShowModelAnswer] = useState(false);
  const [reciteError, setReciteError] = useState<string | null>(null);

  // Optional Voice Dictation
  const [isListening, setIsListening] = useState(false);
  const speechRef = useRef<SpeechRecLike | null>(null);
  const reciteSectionRef = useRef<HTMLElement | null>(null);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    );

  const filteredLessons = useMemo(() => {
    const gradeSubjectIds = new Set(gradeSubjects.map((s) => s.id));
    const base = gradeSubjects.length > 0 ? lessons.filter((l) => gradeSubjectIds.has(l.subjectId)) : lessons;
    const pool = base.length > 0 ? base : lessons;
    if (selectedSubjectId === 'all') return pool;
    return pool.filter((l) => l.subjectId === selectedSubjectId);
  }, [lessons, gradeSubjects, selectedSubjectId]);

  useEffect(() => {
    if (initialLessonId && lessons.some((l) => l.id === initialLessonId)) {
      setSelectedLessonId(initialLessonId);
      setCustomBlueprint(null);
    }
  }, [initialLessonId, lessons]);

  useEffect(() => {
    if (!customBlueprint && filteredLessons.length > 0 && !filteredLessons.some((l) => l.id === selectedLessonId)) {
      setSelectedLessonId(filteredLessons[0].id);
    }
  }, [filteredLessons, selectedLessonId, customBlueprint]);

  // Fetch lesson detail when using a curriculum lesson
  useEffect(() => {
    if (customBlueprint || !selectedLessonId) return;
    let cancelled = false;
    setLoadingLesson(true);
    setAiError(null);
    apiFetch<{ lesson: LessonDetail }>(`/lessons/${selectedLessonId}`)
      .then((res) => {
        if (!cancelled) setLessonDetail(res.lesson);
      })
      .catch(() => {
        if (!cancelled) setLessonDetail(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingLesson(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedLessonId, customBlueprint]);

  const activeSubjectName = useMemo(() => {
    if (customBlueprint) return customBlueprint.subjectName;
    if (lessonDetail) {
      const subj = subjects.find((s) => s.id === lessonDetail.subjectId);
      return subj ? (lang === 'en' ? subj.nameEn : subj.nameAr) : gradeName;
    }
    if (selectedSubjectId !== 'all') {
      const subj = subjects.find((s) => s.id === selectedSubjectId);
      if (subj) return lang === 'en' ? subj.nameEn : subj.nameAr;
    }
    return gradeName;
  }, [customBlueprint, lessonDetail, subjects, selectedSubjectId, lang, gradeName]);

  const blueprint: LessonGoalsBlueprint | null = useMemo(() => {
    if (customBlueprint) return customBlueprint;
    if (!lessonDetail) return null;
    return buildLessonGoalsFromDetail(lessonDetail, activeSubjectName);
  }, [customBlueprint, lessonDetail, activeSubjectName]);

  // Load saved progress & attempts for active blueprint
  useEffect(() => {
    if (!blueprint) return;
    let cancelled = false;
    setLatestEval(null);
    setReciteError(null);
    setShowModelAnswer(false);

    if (blueprint.whatToMemorize.length > 0) {
      setReciteTargetId((prev) =>
        blueprint.whatToMemorize.some((m) => m.id === prev) ? prev : blueprint.whatToMemorize[0].id
      );
    }

    apiFetch<{ progress: StudyGoalProgressRecord; attempts: RecitationAttemptRecord[] }>(
      `/study-goals/progress/${encodeURIComponent(blueprint.lessonKey)}`
    )
      .then((res) => {
        if (cancelled) return;
        if (res?.progress) setProgress(res.progress);
        if (Array.isArray(res?.attempts)) setAttempts(res.attempts);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [blueprint?.lessonKey]);

  const checkedSet = useMemo(() => new Set(progress.checkedIds), [progress.checkedIds]);
  const recitedSet = useMemo(() => new Set(progress.recitedIds), [progress.recitedIds]);

  const totalChecklist = (blueprint?.whatToDo.length ?? 0) + (blueprint?.whatToDoSkills.length ?? 0);
  const totalRecitable = blueprint?.whatToMemorize.length ?? 0;
  const completionPct = calculateGoalsCompletionPct({
    checkedCount: progress.checkedIds.length,
    totalChecklist,
    recitedCount: progress.recitedIds.length,
    totalRecitable,
  });

  const activeReciteItem = useMemo(() => {
    if (!blueprint) return null;
    return blueprint.whatToMemorize.find((m) => m.id === reciteTargetId) || blueprint.whatToMemorize[0] || null;
  }, [blueprint, reciteTargetId]);

  async function handleToggleCheck(itemId: string) {
    if (!blueprint) return;
    const next = new Set(progress.checkedIds);
    if (next.has(itemId)) {
      next.delete(itemId);
    } else {
      next.add(itemId);
    }
    const nextArr = Array.from(next);
    setProgress((prev) => ({ ...prev, checkedIds: nextArr }));
    try {
      await apiFetch(`/study-goals/progress/${encodeURIComponent(blueprint.lessonKey)}`, {
        method: 'PUT',
        body: JSON.stringify({
          checkedIds: nextArr,
          recitedIds: progress.recitedIds,
          lastScore: progress.lastScore,
        }),
      });
    } catch {
      // Keep local optimistic toggle if transient network issue
    }
  }

  function handleBuildQuickCustom() {
    const topic = customTopicInput.trim();
    if (topic.length < 2) {
      setAiError(t(lang, 'اكتب اسم الدرس أولًا لتجهيز أهدافه.', 'Enter a lesson name first.'));
      return;
    }
    setAiError(null);
    const subjName =
      selectedSubjectId !== 'all'
        ? subjects.find((s) => s.id === selectedSubjectId)?.nameAr || gradeName
        : gradeName;
    const built = buildQuickCustomBlueprint(topic, subjName);
    setCustomBlueprint(built);
    setReciteTargetId(built.whatToMemorize[0]?.id || '');
    setReciteAnswer('');
  }

  async function handleGenerateAiGoals() {
    const topic = customTopicInput.trim();
    if (topic.length < 2) {
      setAiError(t(lang, 'اكتب اسم الدرس أولًا لتوليده بالذكاء الاصطناعي.', 'Enter a lesson title first.'));
      return;
    }
    setAiError(null);
    setGeneratingAiGoals(true);
    const subjName =
      selectedSubjectId !== 'all'
        ? subjects.find((s) => s.id === selectedSubjectId)?.nameAr || gradeName
        : gradeName;
    try {
      const res = await apiFetch<{ goals: LessonGoalsBlueprint }>('/ai/study-goals', {
        method: 'POST',
        body: JSON.stringify({ lessonTitle: topic, subjectName: subjName }),
      });
      if (res?.goals) {
        setCustomBlueprint(res.goals);
        setReciteTargetId(res.goals.whatToMemorize[0]?.id || '');
        setReciteAnswer('');
      }
    } catch (err) {
      setAiError(
        err instanceof ApiError
          ? err.message
          : t(lang, 'تعذر توليد الأهداف بالذكاء الاصطناعي. يمكنك الضغط على "تجهيز أهداف الدرس فورًا".', 'AI generation failed; use instant template instead.')
      );
    } finally {
      setGeneratingAiGoals(false);
    }
  }

  function handleAddCustomMemorizeItem(e: React.FormEvent) {
    e.preventDefault();
    if (!blueprint || !newMemTitle.trim() || !newMemText.trim()) return;
    const base = customBlueprint || blueprint;
    const newItem = {
      id: `mem_custom_${Date.now()}`,
      kind: 'definition' as const,
      title: newMemTitle.trim(),
      content: newMemText.trim(),
    };
    const updated: LessonGoalsBlueprint = {
      ...base,
      whatToMemorize: [...base.whatToMemorize, newItem],
    };
    setCustomBlueprint(updated);
    setReciteTargetId(newItem.id);
    setNewMemTitle('');
    setNewMemText('');
    setShowAddMemForm(false);
  }

  function toggleSpeechInput() {
    if (!speechSupported) return;
    if (isListening && speechRef.current) {
      speechRef.current.stop();
      setIsListening(false);
      return;
    }
    try {
      const Win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecLike;
        webkitSpeechRecognition?: new () => SpeechRecLike;
      };
      const Ctor = Win.SpeechRecognition || Win.webkitSpeechRecognition;
      if (!Ctor) return;
      const rec = new Ctor();
      rec.lang = lang === 'en' ? 'en-US' : 'ar-EG';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (evt) => {
        const transcript = evt.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setReciteAnswer((prev) => (prev ? `${prev} ${transcript}` : transcript));
        }
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      speechRef.current = rec;
      rec.start();
      setIsListening(true);
    } catch {
      setIsListening(false);
    }
  }

  async function handleReciteSubmit(useAi: boolean) {
    if (!blueprint || !activeReciteItem) return;
    if (reciteAnswer.trim().length < 2) {
      setReciteError(t(lang, 'اكتب ما حفظته في مربع التسميع أولًا.', 'Write your recited answer first.'));
      return;
    }

    setReciteError(null);
    if (useAi) setSubmittingAiRecite(true);
    else setSubmittingRecite(true);

    try {
      const endpoint = useAi ? '/ai/recite-check' : '/study-goals/recite';
      const res = await apiFetch<{
        evaluation: RecitationEvaluation;
        attempt: RecitationAttemptRecord;
        progress: StudyGoalProgressRecord;
      }>(endpoint, {
        method: 'POST',
        body: JSON.stringify({
          lessonKey: blueprint.lessonKey,
          itemId: activeReciteItem.id,
          targetTitle: activeReciteItem.title,
          expectedText: activeReciteItem.content,
          expectedFormula: activeReciteItem.formula,
          studentAnswer: reciteAnswer,
        }),
      });
      setLatestEval(res.evaluation);
      if (res.progress) setProgress(res.progress);
      if (res.attempt) setAttempts((prev) => [res.attempt, ...prev].slice(0, 12));
    } catch (err) {
      setReciteError(
        err instanceof ApiError
          ? err.message
          : t(lang, 'تعذر تقييم التسميع الآن.', 'Could not evaluate recitation.')
      );
    } finally {
      setSubmittingRecite(false);
      setSubmittingAiRecite(false);
    }
  }

  return (
    <div className="space-y-6 animate-fade-slide-up">
      {/* Cheerful Study Goals & Recitation Hero Banner */}
      <section className="relative grid grid-cols-1 items-center gap-6 overflow-hidden rounded-3xl border border-amber-200/80 bg-gradient-to-br from-sky-100/90 via-amber-50/90 to-emerald-100/85 p-6 shadow-sm lg:grid-cols-12 dark:border-slate-800 dark:from-slate-900 dark:via-indigo-950/40 dark:to-teal-950/30">
        <div className="space-y-3 lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-xl bg-white/80 px-3 py-1 text-xs font-extrabold text-teal-800 shadow-xs dark:bg-slate-800/80 dark:text-teal-300">
            <Target className="h-4 w-4 text-rose-600" />
            <span>{t(lang, `خريطة الدرس والتسميع · ${gradeName}`, `Lesson Goals & Recitation · ${gradeName}`)}</span>
          </div>
          <h2 className="font-display text-2xl font-extrabold leading-snug text-slate-900 sm:text-3xl dark:text-white">
            {t(
              lang,
              'داخل تذاكر درس جديد؟ اعرف المطلوب منك أولًا ثم سمّع للمنصة!',
              'Starting a lesson? See exactly what to do, know, memorize, and apply — then recite!'
            )}
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-700 dark:text-slate-300">
            {t(
              lang,
              'اختر الدرس أو اكتب اسمه هنا لتظهر لك الأركان الأربعة: تعمل إيه، تكون عارف إيه، تحفظ إيه، وتعرف تحل إيه — ومعهم ركن التسميع والتصحيح الفوري.',
              'Pick a curriculum lesson or enter a custom topic to reveal your 4 pillars and test your memory with instant grading.'
            )}
          </p>

          {/* Progress Snapshot */}
          <div className="flex flex-wrap items-center gap-4 pt-1">
            <div className="flex items-center gap-2.5 rounded-2xl border border-amber-200 bg-white/85 px-3.5 py-2 shadow-xs dark:border-slate-700 dark:bg-slate-900/90">
              <img
                src="/src/assets/images/recitation_trophy_badge_1795884755839.jpg"
                alt={t(lang, 'وسام إتقان التسميع', 'Recitation Mastery Badge')}
                className="h-10 w-10 rounded-xl object-cover"
              />
              <div>
                <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  {t(lang, 'نسبة إتقان الدرس', 'Lesson Mastery')}
                </p>
                <p className="font-display text-lg font-extrabold text-amber-700 tabular-nums dark:text-amber-300">
                  {completionPct}%
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-sky-200 bg-white/85 px-3.5 py-2 text-xs shadow-xs dark:border-slate-700 dark:bg-slate-900/90">
              <p className="font-semibold text-slate-500 dark:text-slate-400">{t(lang, 'الخطوات والمهارات', 'Tasks & Skills')}</p>
              <p className="font-display text-base font-extrabold text-sky-700 tabular-nums dark:text-sky-300">
                {progress.checkedIds.length} / {totalChecklist}
              </p>
            </div>

            <div className="rounded-2xl border border-emerald-200 bg-white/85 px-3.5 py-2 text-xs shadow-xs dark:border-slate-700 dark:bg-slate-900/90">
              <p className="font-semibold text-slate-500 dark:text-slate-400">{t(lang, 'تم تسميعه بنجاح', 'Recited Items')}</p>
              <p className="font-display text-base font-extrabold text-emerald-700 tabular-nums dark:text-emerald-300">
                {progress.recitedIds.length} / {totalRecitable}
              </p>
            </div>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-amber-200/90 bg-white/80 shadow-md lg:col-span-5 dark:border-slate-700 dark:bg-slate-950">
          <img
            src="/src/assets/images/study_goals_hero_banner_1795884756674.jpg"
            alt={t(lang, 'مشهد أهداف المذاكرة وقائمة الإنجاز والعلوم', 'Illustrated study goals checklist and science workspace')}
            className="h-52 w-full object-cover animate-hero-breath"
          />
          <div className="pointer-events-none absolute inset-0" aria-hidden="true">
            <svg className="animate-float-slow absolute start-3 top-3 h-10 w-10 drop-shadow" viewBox="0 0 40 40" fill="none">
              <circle cx="20" cy="20" r="17" fill="#F59E0B" fillOpacity="0.92" />
              <path d="M13 20L18 25L28 15" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <svg className="animate-orbit-gentle absolute bottom-3 end-3 h-10 w-10" viewBox="0 0 40 40" fill="none">
              <circle cx="20" cy="20" r="15" stroke="#0EA5E9" strokeWidth="2.5" strokeDasharray="5 4" />
              <circle cx="20" cy="5" r="3.5" fill="#10B981" />
            </svg>
          </div>
        </div>
      </section>

      {/* Lesson Entry Selector ("أنا داخل الدرس الفلاني") */}
      <section className="space-y-4 rounded-2xl border border-indigo-200/80 bg-gradient-to-r from-indigo-50/90 via-sky-50/85 to-teal-50/90 p-5 shadow-xs dark:border-slate-800 dark:from-slate-900 dark:via-slate-900 dark:to-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
            {t(lang, '1. اختر الدرس الذي ستدخله الآن (أو اكتب اسمه)', '1. Choose the Lesson You Are Starting (or Type Any Topic)')}
          </h3>
          {customBlueprint && (
            <button
              type="button"
              onClick={() => setCustomBlueprint(null)}
              className="rounded-lg border border-indigo-300 bg-white px-3 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-50 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-300"
            >
              {t(lang, 'العودة لدروس المنهج', 'Back to Curriculum Lessons')}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label htmlFor="goals-subject" className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              {t(lang, 'المادة الدراسية', 'Subject')}
            </label>
            <select
              id="goals-subject"
              value={selectedSubjectId}
              onChange={(e) => {
                setSelectedSubjectId(e.target.value);
                setCustomBlueprint(null);
              }}
              className="w-full rounded-xl border border-indigo-200 bg-white/95 px-3 py-2.5 text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              <option value="all">{t(lang, 'كل مواد الصف', 'All Grade Subjects')}</option>
              {gradeSubjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {lang === 'en' ? s.nameEn : s.nameAr}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-8">
            <label htmlFor="goals-lesson" className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              {t(lang, 'اختر من الدروس الجاهزة بالمنهج', 'Select a Loaded Curriculum Lesson')}
            </label>
            <select
              id="goals-lesson"
              value={customBlueprint ? '' : selectedLessonId}
              onChange={(e) => {
                setCustomBlueprint(null);
                setSelectedLessonId(e.target.value);
              }}
              className="w-full rounded-xl border border-indigo-200 bg-white/95 px-3 py-2.5 text-xs font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            >
              {filteredLessons.map((l) => (
                <option key={l.id} value={l.id}>
                  {lang === 'en' ? l.titleEn : l.titleAr} — {lang === 'en' ? l.unitTitleEn : l.unitTitleAr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Custom Lesson Entry ("رايح الدرس الفلاني") */}
        <div className="flex flex-col gap-2.5 border-t border-indigo-200/70 pt-3 sm:flex-row sm:items-end dark:border-slate-800">
          <div className="flex-1">
            <label htmlFor="custom-lesson-input" className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
              {t(lang, 'أو اكتب اسم أي درس تاني رايح تذاكره دلوقتي:', 'Or enter any other lesson title you are about to study:')}
            </label>
            <input
              id="custom-lesson-input"
              type="text"
              value={customTopicInput}
              onChange={(e) => setCustomTopicInput(e.target.value)}
              placeholder={t(lang, 'مثال: قانون كيرشوف الثاني، أو التكاثر في النباتات الزهرية...', 'e.g. Kirchhoff Laws or Reproduction in Flowering Plants...')}
              className="w-full rounded-xl border border-teal-200 bg-white/95 px-3.5 py-2.5 text-sm text-slate-900 focus:border-teal-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleBuildQuickCustom}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-teal-600 to-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:brightness-110 whitespace-nowrap"
            >
              <Target className="h-4 w-4" />
              <span>{t(lang, 'تجهيز أهداف الدرس فورًا', 'Build Goals Instantly')}</span>
            </button>
            <button
              type="button"
              disabled={generatingAiGoals}
              onClick={handleGenerateAiGoals}
              className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:brightness-110 disabled:opacity-60 whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4" />
              <span>{generatingAiGoals ? t(lang, 'جاري التوليد...', 'Generating...') : t(lang, 'توليد بالذكاء الاصطناعي', 'Generate with AI')}</span>
            </button>
          </div>
        </div>

        {aiError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-2.5 text-xs font-semibold text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{aiError}</span>
          </div>
        )}
      </section>

      {loadingLesson && !blueprint && (
        <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-8 text-center text-sm font-semibold text-sky-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          {t(lang, 'جاري تحميل أهداف الدرس...', 'Loading lesson goals...')}
        </div>
      )}

      {blueprint && (
        <>
          {/* Active Lesson Header Ribbon */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50/90 via-rose-50/70 to-sky-50/90 px-5 py-3.5 dark:border-slate-800 dark:from-slate-900 dark:to-slate-900">
            <div>
              <p className="text-xs font-bold text-rose-700 dark:text-rose-300">{blueprint.subjectName}</p>
              <h3 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                {blueprint.lessonTitle}
              </h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {!blueprint.isCustom && onLaunchTutor && (
                <button
                  type="button"
                  onClick={() => onLaunchTutor(blueprint.lessonKey)}
                  className="rounded-xl bg-blue-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-blue-700 whitespace-nowrap"
                >
                  {t(lang, 'اشرح الدرس بالمعلم الذكي', 'Explain with Tutor')}
                </button>
              )}
              {onLaunchGames && (
                <button
                  type="button"
                  onClick={onLaunchGames}
                  className="rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-violet-700 whitespace-nowrap"
                >
                  {t(lang, 'ثبّت الحفظ بالألعاب', 'Play Memory Games')}
                </button>
              )}
            </div>
          </div>

          {/* Illustrated Concept Board for Active Lesson */}
          <VisualExplanationCard
            spec={buildVisualExplanationSpec({
              lessonTitle: blueprint.lessonTitle,
              subjectName: blueprint.subjectName,
              text: [
                ...blueprint.whatToKnow.map((k) => `${k.title}: ${k.detail}`),
                ...blueprint.whatToMemorize.map((m) => `${m.title}: ${m.content}`),
              ].join('\n'),
              formula: blueprint.whatToMemorize.find((m) => m.formula)?.formula,
            })}
            lang={lang}
            compact
          />

          {/* 4 Colorful Study Goal Pillars */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Pillar 1: المفروض تعمل إيه */}
            <section className="rounded-2xl border border-sky-200/90 bg-gradient-to-br from-sky-50/95 via-blue-50/70 to-indigo-50/60 p-5 shadow-xs dark:border-sky-900/40 dark:from-slate-900 dark:to-sky-950/20">
              <div className="mb-3 flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white shadow-xs">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                    {t(lang, '1. المفروض تعمل إيه في الدرس ده؟', '1. What You Should Do')}
                  </h4>
                  <p className="text-xs text-sky-800 dark:text-sky-300">
                    {t(lang, 'خطوات عملية — علم على كل خطوة تخلصها', 'Actionable steps — check off as you go')}
                  </p>
                </div>
              </div>
              <ul className="space-y-2.5">
                {blueprint.whatToDo.map((step) => {
                  const done = checkedSet.has(step.id);
                  return (
                    <li key={step.id}>
                      <button
                        type="button"
                        onClick={() => handleToggleCheck(step.id)}
                        className={`flex w-full items-start gap-3 rounded-xl border p-3 text-start transition-colors ${
                          done
                            ? 'border-emerald-300 bg-emerald-50/90 dark:border-emerald-800 dark:bg-emerald-950/30'
                            : 'border-sky-200/80 bg-white/80 hover:border-sky-400 dark:border-slate-700 dark:bg-slate-900/80'
                        }`}
                      >
                        {done ? (
                          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <Circle className="mt-0.5 h-5 w-5 shrink-0 text-sky-500" />
                        )}
                        <div className="min-w-0">
                          <p className={`text-sm font-bold ${done ? 'line-through text-slate-500 dark:text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                            {step.label}
                          </p>
                          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">{step.hint}</p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>

            {/* Pillar 2: المفروض تكون عارف وفاهم إيه */}
            <section className="rounded-2xl border border-emerald-200/90 bg-gradient-to-br from-emerald-50/95 via-teal-50/70 to-cyan-50/60 p-5 shadow-xs dark:border-emerald-900/40 dark:from-slate-900 dark:to-emerald-950/20">
              <div className="mb-3 flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white shadow-xs">
                  <Brain className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                    {t(lang, '2. المفروض تكون عارف وفاهم إيه؟', '2. What You Should Understand')}
                  </h4>
                  <p className="text-xs text-emerald-800 dark:text-emerald-300">
                    {t(lang, 'الأفكار والمفاهيم الأساسية التي يقوم عليها الدرس', 'Core concepts & learning outcomes')}
                  </p>
                </div>
              </div>
              <ul className="space-y-2.5">
                {blueprint.whatToKnow.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-xl border border-emerald-200/80 bg-white/85 p-3 dark:border-slate-700 dark:bg-slate-900/80"
                  >
                    <p className="font-display text-sm font-bold text-emerald-900 dark:text-emerald-300">{item.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">{item.detail}</p>
                  </li>
                ))}
              </ul>
            </section>

            {/* Pillar 3: المفروض تكون حافظ إيه */}
            <section className="rounded-2xl border border-amber-200/90 bg-gradient-to-br from-amber-50/95 via-orange-50/75 to-rose-50/60 p-5 shadow-xs dark:border-amber-900/40 dark:from-slate-900 dark:to-amber-950/20">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-xs">
                    <BookmarkCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <h4 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                      {t(lang, '3. المفروض تكون حافظ إيه؟', '3. What You Should Memorize')}
                    </h4>
                    <p className="text-xs text-amber-800 dark:text-amber-300">
                      {t(lang, 'اخفِ النص واختبر ذاكرتك ثم اضغط "سمّع الآن"', 'Hide text to self-test, then recite')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddMemForm((s) => !s)}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-white/90 px-2.5 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-100 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t(lang, 'أضف نقطة للحفظ', 'Add Item')}</span>
                </button>
              </div>

              {showAddMemForm && (
                <form
                  onSubmit={handleAddCustomMemorizeItem}
                  className="mb-3 space-y-2 rounded-xl border border-amber-300 bg-white/95 p-3 dark:border-slate-700 dark:bg-slate-900"
                >
                  <input
                    type="text"
                    value={newMemTitle}
                    onChange={(e) => setNewMemTitle(e.target.value)}
                    placeholder={t(lang, 'عنوان التعريف أو القانون...', 'Term or law title...')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <textarea
                    rows={2}
                    value={newMemText}
                    onChange={(e) => setNewMemText(e.target.value)}
                    placeholder={t(lang, 'اكتب النص الصحيح المرجعي لتسمّع عليه...', 'Model text to recite against...')}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                  >
                    {t(lang, 'إضافة لقائمة الحفظ والتسميع', 'Add to Memorize List')}
                  </button>
                </form>
              )}

              <ul className="space-y-3">
                {blueprint.whatToMemorize.map((item) => {
                  const isHidden = Boolean(hiddenItemIds[item.id]);
                  const isRecited = recitedSet.has(item.id);
                  return (
                    <li
                      key={item.id}
                      className={`rounded-xl border p-3.5 ${
                        isRecited
                          ? 'border-emerald-300 bg-emerald-50/85 dark:border-emerald-800 dark:bg-emerald-950/30'
                          : 'border-amber-200/90 bg-white/85 dark:border-slate-700 dark:bg-slate-900/80'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
                            {item.kind === 'law' ? t(lang, 'قانون', 'Law') : t(lang, 'تعريف', 'Definition')}
                          </span>
                          <h5 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                            {item.title}
                          </h5>
                          {isRecited && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {t(lang, 'تم تسميعه', 'Recited')}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setHiddenItemIds((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-900 hover:bg-amber-100 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-200"
                          >
                            {isHidden ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                            <span>{isHidden ? t(lang, 'إظهار', 'Show') : t(lang, 'إخفاء للتسميع', 'Hide')}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setReciteTargetId(item.id);
                              setReciteAnswer('');
                              setLatestEval(null);
                              reciteSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                            }}
                            className="rounded-lg bg-gradient-to-r from-amber-600 to-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:brightness-110"
                          >
                            {t(lang, 'سمّع الآن', 'Recite')}
                          </button>
                        </div>
                      </div>

                      {!isHidden ? (
                        <div className="mt-2 space-y-1.5">
                          {item.formula && (
                            <p
                              dir="ltr"
                              className="rounded-lg bg-slate-900/95 px-3 py-1.5 font-mono text-xs font-semibold text-amber-300"
                            >
                              {item.formula}
                            </p>
                          )}
                          <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">{item.content}</p>
                        </div>
                      ) : (
                        <p className="mt-2 rounded-lg bg-amber-100/70 px-3 py-2 text-xs font-semibold text-amber-900 dark:bg-slate-800 dark:text-amber-200">
                          {t(lang, 'النص مخفي — حاول استرجاعه من ذاكرتك ثم اضغط "سمّع الآن"!', 'Hidden — recall from memory and click Recite!')}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>

            {/* Pillar 4: المفروض تكون بتعرف تعمل إيه */}
            <section className="rounded-2xl border border-violet-200/90 bg-gradient-to-br from-violet-50/95 via-purple-50/70 to-fuchsia-50/60 p-5 shadow-xs dark:border-violet-900/40 dark:from-slate-900 dark:to-violet-950/20">
              <div className="mb-3 flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-indigo-600 text-white shadow-xs">
                  <Wrench className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                    {t(lang, '4. المفروض تكون بتعرف تعمل إيه؟', '4. What You Should Be Able to Do')}
                  </h4>
                  <p className="text-xs text-violet-800 dark:text-violet-300">
                    {t(lang, 'مهارات الحل والتطبيق العملي في الامتحان', 'Problem-solving & exam application skills')}
                  </p>
                </div>
              </div>
              <ul className="space-y-2.5">
                {blueprint.whatToDoSkills.map((skill) => {
                  const done = checkedSet.has(skill.id);
                  const expanded = Boolean(expandedSkillIds[skill.id]);
                  return (
                    <li
                      key={skill.id}
                      className={`rounded-xl border p-3 ${
                        done
                          ? 'border-emerald-300 bg-emerald-50/90 dark:border-emerald-800 dark:bg-emerald-950/30'
                          : 'border-violet-200/80 bg-white/85 dark:border-slate-700 dark:bg-slate-900/80'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleCheck(skill.id)}
                          className="flex flex-1 items-start gap-2.5 text-start"
                        >
                          {done ? (
                            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Circle className="mt-0.5 h-5 w-5 shrink-0 text-violet-500" />
                          )}
                          <span className={`text-sm font-bold ${done ? 'line-through text-slate-500' : 'text-slate-900 dark:text-white'}`}>
                            {skill.label}
                          </span>
                        </button>
                        {skill.exampleNote && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedSkillIds((prev) => ({ ...prev, [skill.id]: !prev[skill.id] }))
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2 py-1 text-[11px] font-bold text-violet-800 dark:border-slate-700 dark:bg-slate-800 dark:text-violet-300"
                          >
                            <span>{expanded ? t(lang, 'إخفاء المثال', 'Hide') : t(lang, 'مثال/حل', 'Example')}</span>
                            {expanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                          </button>
                        )}
                      </div>
                      {expanded && skill.exampleNote && (
                        <p className="mt-2 rounded-lg bg-violet-50/80 p-2.5 text-xs leading-relaxed text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {skill.exampleNote}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>

          {/* Interactive Recitation Studio ("سمّع للمنصة الآن") */}
          <section
            ref={reciteSectionRef}
            className="space-y-4 rounded-3xl border border-rose-200/90 bg-gradient-to-br from-rose-50/90 via-amber-50/85 to-sky-50/85 p-6 shadow-sm dark:border-rose-900/40 dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-sm">
                  <Award className="h-6 w-6" />
                </div>
                <div>
                  <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                    {t(lang, 'ركن التسميع التفاعلي (سمّع اللي حفظته للمنصة)', 'Interactive Recitation Check')}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {t(
                      lang,
                      'اختر التعريف أو القانون ثم اكتبه من ذاكرتك (أو أمليه بالمايك) ليتم تصحيحه فورًا وحفظ درجتك.',
                      'Select any rule, write or dictate it from memory, and get instant grading.'
                    )}
                  </p>
                </div>
              </div>

              {activeReciteItem && (
                <button
                  type="button"
                  onClick={() => setShowModelAnswer((s) => !s)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-white/90 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-50 dark:border-slate-700 dark:bg-slate-800 dark:text-amber-300"
                >
                  {showModelAnswer ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  <span>{showModelAnswer ? t(lang, 'إخفاء الإجابة النموذجية', 'Hide Model Answer') : t(lang, 'مراجعة سريعة للنص', 'Peek at Answer')}</span>
                </button>
              )}
            </div>

            {blueprint.whatToMemorize.length > 0 && activeReciteItem ? (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-7">
                  <div>
                    <label htmlFor="recite-target" className="mb-1 block text-xs font-bold text-slate-700 dark:text-slate-300">
                      {t(lang, 'العنصر الذي تسمّعه الآن', 'Recitation Target')}
                    </label>
                    <select
                      id="recite-target"
                      value={activeReciteItem.id}
                      onChange={(e) => {
                        setReciteTargetId(e.target.value);
                        setLatestEval(null);
                      }}
                      className="w-full rounded-xl border border-rose-200 bg-white/95 px-3 py-2.5 text-sm font-bold text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      {blueprint.whatToMemorize.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.kind === 'law' ? 'قانون: ' : 'تعريف: '}
                          {item.title}
                        </option>
                      ))}
                    </select>
                  </div>

                  {showModelAnswer && (
                    <div className="rounded-xl border border-amber-300 bg-white/95 p-3.5 text-xs dark:border-slate-700 dark:bg-slate-900">
                      <p className="font-bold text-amber-800 dark:text-amber-300">{activeReciteItem.title}</p>
                      {activeReciteItem.formula && (
                        <p dir="ltr" className="mt-1 rounded bg-slate-900 px-2.5 py-1 font-mono text-amber-300">
                          {activeReciteItem.formula}
                        </p>
                      )}
                      <p className="mt-1.5 leading-relaxed text-slate-700 dark:text-slate-300">{activeReciteItem.content}</p>
                    </div>
                  )}

                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <label htmlFor="recite-textarea" className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {t(lang, `سمّع "${activeReciteItem.title}" بأسلوبك من الذاكرة:`, `Recite "${activeReciteItem.title}" from memory:`)}
                      </label>
                      {speechSupported && (
                        <button
                          type="button"
                          onClick={toggleSpeechInput}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${
                            isListening
                              ? 'bg-rose-600 text-white'
                              : 'border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 dark:border-slate-700 dark:bg-slate-800 dark:text-rose-300'
                          }`}
                        >
                          {isListening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                          <span>{isListening ? t(lang, 'إيقاف المايك', 'Stop Mic') : t(lang, 'تسميع بالصوت', 'Speak')}</span>
                        </button>
                      )}
                    </div>
                    <textarea
                      id="recite-textarea"
                      rows={4}
                      value={reciteAnswer}
                      onChange={(e) => setReciteAnswer(e.target.value)}
                      placeholder={t(
                        lang,
                        'اكتب التعريف أو نص القانون والمعادلة هنا بدون النظر...',
                        'Write the definition, law, or equation from memory...'
                      )}
                      className="w-full rounded-2xl border border-rose-200 bg-white/95 p-3.5 text-sm leading-relaxed text-slate-900 focus:border-rose-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    />
                  </div>

                  {reciteError && (
                    <div role="alert" className="rounded-xl border border-rose-300 bg-rose-100/80 px-3.5 py-2 text-xs font-bold text-rose-800 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-200">
                      {reciteError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={submittingRecite || submittingAiRecite}
                      onClick={() => handleReciteSubmit(false)}
                      className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 px-5 py-2.5 text-xs font-extrabold text-white shadow-sm hover:brightness-110 disabled:opacity-60"
                    >
                      <Send className="h-4 w-4" />
                      <span>
                        {submittingRecite ? t(lang, 'جاري التصحيح...', 'Grading...') : t(lang, 'سمّع وصحح لي فورًا', 'Grade My Recitation')}
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={submittingRecite || submittingAiRecite}
                      onClick={() => handleReciteSubmit(true)}
                      className="flex items-center gap-1.5 rounded-xl border border-indigo-300 bg-white/90 px-4 py-2.5 text-xs font-bold text-indigo-800 hover:bg-indigo-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-sky-300"
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>
                        {submittingAiRecite ? t(lang, 'جاري تقييم AI...', 'AI Checking...') : t(lang, 'تقييم متقدم بالذكاء الاصطناعي', 'AI Semantic Check')}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Evaluation Result & Saved History */}
                <div className="space-y-3 lg:col-span-5">
                  {latestEval ? (
                    <div
                      className={`rounded-2xl border p-4 shadow-xs ${
                        latestEval.passed
                          ? 'border-emerald-300 bg-emerald-50/95 dark:border-emerald-800 dark:bg-emerald-950/40'
                          : 'border-amber-300 bg-amber-50/95 dark:border-amber-800 dark:bg-amber-950/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-base font-extrabold text-slate-900 dark:text-white">
                          {latestEval.feedbackTitle}
                        </h4>
                        <span
                          className={`rounded-xl px-3 py-1 font-display text-base font-extrabold tabular-nums text-white ${
                            latestEval.passed ? 'bg-emerald-600' : 'bg-amber-600'
                          }`}
                        >
                          {latestEval.score}%
                        </span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                        {latestEval.feedbackNote}
                      </p>
                      {latestEval.matchedKeywords.length > 0 && (
                        <p className="mt-2 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300">
                          {t(lang, 'ذكرت بنجاح:', 'Matched:')} {latestEval.matchedKeywords.slice(0, 6).join(' · ')}
                        </p>
                      )}
                      {latestEval.missedKeywords.length > 0 && (
                        <p className="mt-1 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                          {t(lang, 'نقاط لتكميلها:', 'To add:')} {latestEval.missedKeywords.slice(0, 5).join(' · ')}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-sky-200 bg-white/80 p-4 text-xs leading-relaxed text-slate-600 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300">
                      <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                        {t(lang, 'نتيجة التسميع والتصحيح ستظهر هنا', 'Recitation Feedback Panel')}
                      </p>
                      <p className="mt-1">
                        {t(
                          lang,
                          'تظهر هنا نسبتك المئوية، الكلمات العلمية التي أصبت فيها، والنقاط الناقصة التي تحتاج مراجعة سريعة.',
                          'See your score %, matched scientific keywords, and any missing concepts to reinforce.'
                        )}
                      </p>
                    </div>
                  )}

                  {attempts.length > 0 && (
                    <div className="rounded-2xl border border-slate-200/80 bg-white/85 p-4 dark:border-slate-700 dark:bg-slate-900/80">
                      <h5 className="mb-2 font-display text-xs font-bold text-slate-700 dark:text-slate-300">
                        {t(lang, 'سجل التسميع المحفوظ لهذا الدرس', 'Saved Recitation Log')}
                      </h5>
                      <ul className="max-h-40 space-y-1.5 overflow-y-auto text-xs">
                        {attempts.slice(0, 5).map((a) => (
                          <li
                            key={a.id}
                            className="flex items-center justify-between gap-2 rounded-lg bg-slate-50/90 px-2.5 py-1.5 dark:bg-slate-800/60"
                          >
                            <span className="truncate font-semibold text-slate-800 dark:text-slate-200">
                              {a.targetTitle}
                            </span>
                            <span
                              className={`shrink-0 font-bold tabular-nums ${
                                a.passed ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'
                              }`}
                            >
                              {a.score}%
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {t(lang, 'أضف تعريفًا أو قانونًا من الأعلى لتتمكن من تسميعه هنا.', 'Add a rule above to practice reciting it.')}
              </p>
            )}
          </section>
        </>
      )}
    </div>
  );
};
