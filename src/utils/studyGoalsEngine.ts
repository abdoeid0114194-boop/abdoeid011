import { normalizeArabicText } from './studyMath';
import type { LessonDetail } from '../types';

export interface StudyGoalStep {
  id: string;
  label: string;
  hint: string;
}

export interface StudyGoalConcept {
  id: string;
  title: string;
  detail: string;
}

export interface StudyGoalMemorizeItem {
  id: string;
  kind: 'definition' | 'law';
  title: string;
  formula?: string;
  content: string;
  page?: number;
}

export interface StudyGoalSkill {
  id: string;
  label: string;
  exampleNote?: string;
}

export interface LessonGoalsBlueprint {
  lessonKey: string;
  lessonTitle: string;
  subjectName: string;
  isCustom: boolean;
  whatToDo: StudyGoalStep[];
  whatToKnow: StudyGoalConcept[];
  whatToMemorize: StudyGoalMemorizeItem[];
  whatToDoSkills: StudyGoalSkill[];
}

export interface RecitationEvaluation {
  score: number;
  passed: boolean;
  matchedKeywords: string[];
  missedKeywords: string[];
  feedbackTitle: string;
  feedbackNote: string;
}

const AR_STOP_WORDS = new Set([
  'في',
  'من',
  'على',
  'إلى',
  'الى',
  'عن',
  'مع',
  'بين',
  'عند',
  'التي',
  'الذي',
  'الذين',
  'هو',
  'هي',
  'هم',
  'أن',
  'ان',
  'أو',
  'او',
  'ثم',
  'لا',
  'ما',
  'لم',
  'لن',
  'كل',
  'هذا',
  'هذه',
  'ذلك',
  'تلك',
  'كان',
  'تكون',
  'يكون',
  'حيث',
  'كما',
  'فقط',
  'دون',
  'أي',
  'اي',
  'قد',
  'به',
  'بها',
  'له',
  'لها',
  'فيه',
  'فيها',
  'وهو',
  'وهي',
  'the',
  'and',
  'or',
  'of',
  'to',
  'in',
  'is',
  'are',
  'for',
  'with',
]);

export function extractRecitationKeywords(text: string): string[] {
  const normalized = normalizeArabicText(text)
    .replace(/[^\p{L}\p{N}\s=+\-*/().]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) return [];

  const tokens = normalized
    .split(' ')
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !AR_STOP_WORDS.has(w));

  return Array.from(new Set(tokens));
}

export function evaluateRecitation(params: {
  studentAnswer: string;
  expectedText: string;
  expectedFormula?: string;
}): RecitationEvaluation {
  const answerNorm = normalizeArabicText(params.studentAnswer || '');
  if (answerNorm.length < 3) {
    return {
      score: 0,
      passed: false,
      matchedKeywords: [],
      missedKeywords: extractRecitationKeywords(params.expectedText).slice(0, 6),
      feedbackTitle: 'اكتب إجابتك أولًا للتسميع',
      feedbackNote: 'لم يتم كتابة نص كافٍ للتقييم. اكتب التعريف أو القانون بأسلوبك ثم اضغط تصحيح.',
    };
  }

  const expectedKeywords = extractRecitationKeywords(params.expectedText);
  if (expectedKeywords.length === 0) {
    const ok = answerNorm.length >= 6;
    return {
      score: ok ? 85 : 30,
      passed: ok,
      matchedKeywords: [],
      missedKeywords: [],
      feedbackTitle: ok ? 'ممتاز! تسميع جيد' : 'حاول إضافة تفاصيل أكثر',
      feedbackNote: ok ? 'تم قبول تسميعك بنجاح.' : 'اكتب القاعدة بشكل أوضح.',
    };
  }

  const answerTokens = new Set(extractRecitationKeywords(params.studentAnswer));
  const matchedKeywords: string[] = [];
  const missedKeywords: string[] = [];

  for (const kw of expectedKeywords) {
    const found =
      answerTokens.has(kw) ||
      answerNorm.includes(kw) ||
      Array.from(answerTokens).some((tok) => tok.length >= 4 && kw.length >= 4 && (tok.includes(kw) || kw.includes(tok)));
    if (found) {
      matchedKeywords.push(kw);
    } else {
      missedKeywords.push(kw);
    }
  }

  let baseRatio = matchedKeywords.length / expectedKeywords.length;

  // Formula boost/check if expectedFormula exists
  if (params.expectedFormula) {
    const cleanFormula = params.expectedFormula.replace(/\s+/g, '').toLowerCase();
    const cleanAnswer = params.studentAnswer.replace(/\s+/g, '').toLowerCase();
    const formulaTokens = cleanFormula.split(/[=+\-*/·()]/).filter((t) => t.length >= 1);
    const matchedFormulaTokens = formulaTokens.filter((ft) => cleanAnswer.includes(ft));
    if (formulaTokens.length > 0 && matchedFormulaTokens.length >= Math.ceil(formulaTokens.length * 0.6)) {
      baseRatio = Math.min(1, baseRatio * 0.75 + 0.25);
    }
  }

  const score = Math.max(0, Math.min(100, Math.round(baseRatio * 100)));
  const passed = score >= 60;

  let feedbackTitle = 'ممتاز! تسميع متقن';
  let feedbackNote = 'أحسنت! استرجعت العناصر الأساسية بدقة عالية.';
  if (score >= 85) {
    feedbackTitle = 'ممتاز جدًا! حفظ متقن';
    feedbackNote = 'ذكرت تقريبًا كل الكلمات والمفاهيم الأساسية للقاعدة.';
  } else if (score >= 60) {
    feedbackTitle = 'جيد جدًا — تم اجتياز التسميع';
    feedbackNote =
      missedKeywords.length > 0
        ? `وصلت للفكرة الأساسية بنجاح. لتثبيت الدرجة النهائية راجع الكلمات الناقصة: ${missedKeywords.slice(0, 4).join('، ')}.`
        : 'أحسنت في استرجاع القاعدة الأساسية.';
  } else if (score >= 30) {
    feedbackTitle = 'بداية قريبة — راجع ثم أعد التسميع';
    feedbackNote = `أكمل النقاط الأساسية التالية: ${missedKeywords.slice(0, 5).join('، ')}.`;
  } else {
    feedbackTitle = 'تحتاج لمراجعة هذه الفقرة قبل التسميع';
    feedbackNote = 'ألقِ نظرة سريعة على الإجابة النموذجية، ثم أخفِها وحاول كتابتها مرة أخرى.';
  }

  return {
    score,
    passed,
    matchedKeywords,
    missedKeywords: missedKeywords.slice(0, 8),
    feedbackTitle,
    feedbackNote,
  };
}

export function buildLessonGoalsFromDetail(
  lesson: LessonDetail,
  subjectName: string
): LessonGoalsBlueprint {
  const whatToDo: StudyGoalStep[] = [
    {
      id: `step_scan_${lesson.id}`,
      label: `تصفح عناوين الدرس وأقسامه (${lesson.sections.length} أقسام) في 3 دقائق قبل الحفظ`,
      hint: `النطاق المرجعي: ${lesson.sourceBook} (${lesson.pageRange})`,
    },
    {
      id: `step_understand_${lesson.id}`,
      label: `افهم الأفكار المحورية (${lesson.keyConcepts.slice(0, 3).join(' · ') || lesson.titleAr})`,
      hint: 'تأكد من فهم سبب كل علاقة قبل الانتقال لحفظ الصيغة.',
    },
    {
      id: `step_memorize_${lesson.id}`,
      label: `احفظ ${lesson.definitions.length} تعريفًا و${lesson.laws.length} قانونًا/معادلة أساسية ثم سمّعها`,
      hint: 'استخدم زر الإخفاء للتأكد أنك تسترجعها من ذاكرتك بدون النظر.',
    },
    {
      id: `step_apply_${lesson.id}`,
      label: `طبّق بيدك على ${Math.max(1, lesson.examples.length)} مثال محلول واكتب خطوات الحل`,
      hint: 'الحل باليد يثبّت القانون ويكشف أخطاء الوحدات والإشارات.',
    },
  ];

  const whatToKnow: StudyGoalConcept[] = [
    ...lesson.objectives.map((obj, idx) => ({
      id: `know_obj_${idx}`,
      title: `هدف فهم ${idx + 1}`,
      detail: obj,
    })),
    ...lesson.keyConcepts.map((kc, idx) => ({
      id: `know_kc_${idx}`,
      title: kc,
      detail:
        lesson.sections[idx]?.content.slice(0, 140) ||
        `مفهوم محوري ضمن ${lesson.unitTitleAr} يجب ربطه ببقية الدرس.`,
    })),
  ];

  const whatToMemorize: StudyGoalMemorizeItem[] = [
    ...lesson.definitions.map((d, idx) => ({
      id: `mem_def_${lesson.id}_${idx}`,
      kind: 'definition' as const,
      title: d.term,
      content: d.definition,
      page: d.page,
    })),
    ...lesson.laws.map((l, idx) => ({
      id: `mem_law_${lesson.id}_${idx}`,
      kind: 'law' as const,
      title: l.title,
      formula: l.formula,
      content: l.explanation,
      page: l.page,
    })),
  ];

  const whatToDoSkills: StudyGoalSkill[] = [
    ...lesson.laws.map((l, idx) => ({
      id: `skill_law_${lesson.id}_${idx}`,
      label: `التطبيق العددي واستنتاج العلاقات باستخدام ${l.title} (${l.formula})`,
      exampleNote: l.explanation,
    })),
    ...lesson.examples.map((ex, idx) => ({
      id: `skill_ex_${lesson.id}_${idx}`,
      label: `حل نمط مسألة: ${ex.title}`,
      exampleNote: `${ex.problem} ← ${ex.solution}`,
    })),
  ];

  if (whatToDoSkills.length === 0) {
    whatToDoSkills.push({
      id: `skill_general_${lesson.id}`,
      label: `شرح مفاهيم ${lesson.titleAr} بأسلوبك وحل أسئلة الفهم والتطبيق`,
    });
  }

  return {
    lessonKey: lesson.id,
    lessonTitle: lesson.titleAr,
    subjectName,
    isCustom: false,
    whatToDo,
    whatToKnow,
    whatToMemorize,
    whatToDoSkills,
  };
}

export function calculateGoalsCompletionPct(params: {
  checkedCount: number;
  totalChecklist: number;
  recitedCount: number;
  totalRecitable: number;
}): number {
  const checklistWeight = params.totalChecklist > 0 ? Math.min(1, params.checkedCount / params.totalChecklist) : 1;
  const reciteWeight = params.totalRecitable > 0 ? Math.min(1, params.recitedCount / params.totalRecitable) : 0;
  return Math.round((checklistWeight * 0.5 + reciteWeight * 0.5) * 100);
}
