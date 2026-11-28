import { normalizeArabicText } from './studyMath';
import type {
  GroundedCitation,
  VisualAidSpec,
  VisualDiagramType,
  VisualPaletteTheme,
} from '../types';

export type VisualTopicDomain =
  | 'chemistry'
  | 'physics'
  | 'biology'
  | 'math'
  | 'coaching'
  | 'general';

export interface BuildVisualSpecInput {
  text: string;
  query?: string;
  subjectName?: string;
  lessonTitle?: string;
  citations?: GroundedCitation[];
  isCoaching?: boolean;
  formula?: string;
}

const DOMAIN_IMAGES: Record<VisualTopicDomain, { src: string; altAr: string }> = {
  chemistry: {
    src: '/src/assets/images/chem_equilibrium_visual_1795885518992.jpg',
    altAr: 'رسم توضيحي مبهج للتفاعلات والاتزان الكيميائي بميزان ذهبي وقوارير ملونة',
  },
  physics: {
    src: '/src/assets/images/physics_circuit_visual_1795885518960.jpg',
    altAr: 'رسم توضيحي مبهج للدائرة الكهربائية والمصباح المضيء والمجال المغناطيسي',
  },
  biology: {
    src: '/src/assets/images/biology_botany_visual_1795885519932.jpg',
    altAr: 'رسم توضيحي مبهج للخلية النباتية ودخول الماء إلى الفجوة العصارية',
  },
  math: {
    src: '/src/assets/images/smart_tutor_welcome_art_1795884755965.jpg',
    altAr: 'مشهد تعليمي مبهج للأدوات الهندسية والمنحنيات الرياضية',
  },
  coaching: {
    src: '/src/assets/images/study_coach_illustration_1795883855466.jpg',
    altAr: 'مشهد تشجيعي لمكتب مذاكرة منظم ومصباح دافئ وساعة رملية للتركيز',
  },
  general: {
    src: '/src/assets/images/study_goals_hero_banner_1795884756674.jpg',
    altAr: 'لوحة تعليمية مبهجة لأهداف الدرس والمفاهيم الأساسية',
  },
};

export function detectVisualTopicDomain(input: {
  text: string;
  query?: string;
  subjectName?: string;
  lessonTitle?: string;
  isCoaching?: boolean;
}): VisualTopicDomain {
  if (input.isCoaching) return 'coaching';

  const combined = normalizeArabicText(
    [input.subjectName, input.lessonTitle, input.query, input.text]
      .filter(Boolean)
      .join(' ')
  ).toLowerCase();

  const coachSignals = [
    'تسويف', 'تشتت', 'موبايل', 'مش عارف ابدا', 'بنسى', 'توتر', 'بومودورو',
    'خطة مذاكرة', 'مساعد المذاكرة', 'تنظيم الوقت', 'مراكم', 'تركيز', 'pomodoro',
  ];
  const chemSignals = [
    'كيمياء', 'اتزان', 'تفاعل', 'تركيز', 'متفاعلات', 'نواتج', 'لوشاتيليه',
    'انحلال', 'تاين', 'مول', 'محلول', 'حامض', 'حمض', 'قلوي', 'kc', 'kp', 'equilibrium', 'chemistry',
  ];
  const physSignals = [
    'فيزياء', 'اوم', 'كهرب', 'تيار', 'مقاومه', 'جهد', 'دائره', 'دوائر', 'كيرشوف',
    'بطاريه', 'مغناطيس', 'حركه', 'قوه', 'نيوتن', 'موجه', 'v =', 'ohm', 'circuit', 'physics',
  ];
  const bioSignals = [
    'احياء', 'دعامه', 'نبات', 'خليه', 'فسيولوج', 'تركيب', 'اسموز', 'فجوه',
    'سليلوز', 'لجنين', 'تكاثر', 'وراثه', 'dna', 'تغذيه', 'هضم', 'biology', 'plant', 'cell',
  ];
  const mathSignals = [
    'رياضيات', 'تفاضل', 'تكامل', 'مشتقه', 'نهايه', 'منحنى', 'معادله', 'جبر',
    'هندسه', 'مصفوفه', 'مثلثات', 'calculus', 'derivative', 'slope', 'math',
  ];

  const scoreMatches = (keywords: string[]) =>
    keywords.reduce((acc, kw) => (combined.includes(kw) ? acc + 1 : acc), 0);

  const scores: Array<[VisualTopicDomain, number]> = [
    ['chemistry', scoreMatches(chemSignals)],
    ['physics', scoreMatches(physSignals)],
    ['biology', scoreMatches(bioSignals)],
    ['math', scoreMatches(mathSignals)],
    ['coaching', scoreMatches(coachSignals)],
  ];

  scores.sort((a, b) => b[1] - a[1]);
  if (scores[0][1] > 0) {
    return scores[0][0];
  }
  return 'general';
}

export function extractVisualHighlights(text: string, maxItems = 4): string[] {
  const cleaned = (text || '')
    .replace(/\r/g, '\n')
    .replace(/```[\s\S]*?```/g, ' ')
    .trim();

  if (!cleaned) return [];

  const rawLines = cleaned
    .split(/\n+/)
    .map((line) => line.replace(/^[\s•\-*\d.)\]]+/, '').trim())
    .filter((line) => line.length >= 12 && line.length <= 160);

  const unique: string[] = [];
  for (const line of rawLines) {
    const condensed = line.replace(/\s+/g, ' ');
    if (!unique.some((u) => u === condensed)) {
      unique.push(condensed);
    }
    if (unique.length >= maxItems) break;
  }

  if (unique.length >= 2) {
    return unique;
  }

  // Sentence split fallback for single-paragraph answers
  const sentences = cleaned
    .split(/[.!؟؛\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 14 && s.length <= 140);

  for (const s of sentences) {
    if (!unique.includes(s)) unique.push(s);
    if (unique.length >= maxItems) break;
  }

  return unique.slice(0, maxItems);
}

export function detectFormulaInText(text: string): string | undefined {
  const match = text.match(/\b([A-Za-z][A-Za-z0-9_()\s]{0,18}=[A-Za-z0-9_+\-*/×·()[\]\s.^]{2,36})/);
  if (match && match[1]) {
    return match[1].trim();
  }
  const arrowMatch = text.match(/([A-Za-z0-9₂₃₄+\s]+[⇌→←⟶]+[A-Za-z0-9₂₃₄+\s]+)/);
  if (arrowMatch && arrowMatch[1]) {
    return arrowMatch[1].trim();
  }
  return undefined;
}

export function buildVisualExplanationSpec(input: BuildVisualSpecInput): VisualAidSpec {
  const domain = detectVisualTopicDomain(input);
  const imageMeta = DOMAIN_IMAGES[domain];
  const combinedText = [input.text, ...(input.citations || []).map((c) => c.snippet)].join('\n');
  const highlights = extractVisualHighlights(combinedText, 3);
  const formula = input.formula || detectFormulaInText(combinedText);

  const metaByDomain: Record<
    VisualTopicDomain,
    {
      diagramType: VisualDiagramType;
      palette: VisualPaletteTheme;
      badgeLabel: string;
      defaultTitle: string;
      defaultSubtitle: string;
    }
  > = {
    chemistry: {
      diagramType: 'equilibrium_scales',
      palette: 'amber',
      badgeLabel: 'رسم توضيحي · كيمياء وتفاعلات',
      defaultTitle: 'لوحة الفهم البصري: التوازن والتفاعل الكيميائي',
      defaultSubtitle: 'توازن معدل التفاعل الطردي والعكسي وثبات التركيزات بصريًا',
    },
    physics: {
      diagramType: 'electric_circuit',
      palette: 'sky',
      badgeLabel: 'رسم توضيحي · فيزياء وكهرباء',
      defaultTitle: 'لوحة الفهم البصري: الدوائر والطاقة الكهربائية',
      defaultSubtitle: 'تدفق التيار والجهد والمقاومة داخل الدائرة المغلقة',
    },
    biology: {
      diagramType: 'plant_turgor',
      palette: 'emerald',
      badgeLabel: 'رسم توضيحي · أحياء وتركيب الخلية',
      defaultTitle: 'لوحة الفهم البصري: الخلية والدعامة الحيوية',
      defaultSubtitle: 'امتصاص الماء بالخاصية الاسموزية وتمدد الجدار الخلوي',
    },
    math: {
      diagramType: 'calculus_slope',
      palette: 'violet',
      badgeLabel: 'رسم توضيحي · رياضيات ومنحنيات',
      defaultTitle: 'لوحة الفهم البصري: الدالة ومعدل التغير',
      defaultSubtitle: 'قراءة المنحنى والمماس وتغيّر الإشارة خطوة بخطوة',
    },
    coaching: {
      diagramType: 'study_roadmap',
      palette: 'rose',
      badgeLabel: 'خارطة تركيز وإنجاز مبهجة',
      defaultTitle: 'خطة الانطلاق السريع في 3 خطوات',
      defaultSubtitle: 'ابدأ بخطوة صغيرة ← تسميع نشط ← مراجعة سريعة',
    },
    general: {
      diagramType: 'concept_spark',
      palette: 'sky',
      badgeLabel: 'بطاقة شرح مصوّرة ومبهجة',
      defaultTitle: 'خريطة الفكرة الأساسية للدرس',
      defaultSubtitle: 'ربط المفاهيم الرئيسية لتسهيل الفهم والحفظ السريع',
    },
  };

  const meta = metaByDomain[domain];
  const title = input.lessonTitle
    ? `${input.lessonTitle} — ${meta.badgeLabel.split('·')[0].trim()}`
    : meta.defaultTitle;

  const subtitle = input.subjectName
    ? `${input.subjectName} · ${meta.defaultSubtitle}`
    : meta.defaultSubtitle;

  return {
    diagramType: meta.diagramType,
    palette: meta.palette,
    imageSrc: imageMeta.src,
    imageAlt: imageMeta.altAr,
    badgeLabel: meta.badgeLabel,
    title,
    subtitle,
    highlights:
      highlights.length > 0
        ? highlights
        : [
            'اقرأ الفكرة الأساسية واربطها بالمثال التطبيقي',
            'تأكد من حفظ التعريف أو العلاقة الرياضية قبل الحل',
          ],
    formula,
  };
}
