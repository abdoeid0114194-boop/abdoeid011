import type { LessonSummary } from '../types';

export type MemoryGameMode = 'match' | 'blitz' | 'cloze';
export type StudyCoachProblemId =
  | 'cant_start'
  | 'forget_fast'
  | 'backlog'
  | 'distracted'
  | 'exam_fear'
  | 'hard_subject';

export interface MemoryPairItem {
  id: string;
  subjectId: string;
  subjectName: string;
  term: string;
  meaning: string;
  hint: string;
  clozeSentence: string;
  clozeAnswer: string;
}

export interface FlipCard {
  uid: string;
  pairId: string;
  side: 'term' | 'meaning';
  label: string;
  matched: boolean;
}

export interface BlitzQuestion {
  id: string;
  pairId: string;
  prompt: string;
  hint: string;
  correctAnswer: string;
  options: string[];
}

export interface ClozeChallenge {
  id: string;
  beforeBlank: string;
  afterBlank: string;
  correctAnswer: string;
  choices: string[];
  hint: string;
}

export interface StudyCoachStep {
  title: string;
  durationMinutes: number;
  technique: string;
  tip: string;
}

export interface StudyCoachPlaybook {
  problemId: StudyCoachProblemId;
  headline: string;
  empathyNote: string;
  steps: StudyCoachStep[];
}

const SUBJECT_MEMORY_BANK: MemoryPairItem[] = [
  // الكيمياء - ثالثة ثانوي
  {
    id: 'chem_eq_1',
    subjectId: 'subj_eg12_chem',
    subjectName: 'الكيمياء',
    term: 'الاتزان الكيميائي',
    meaning: 'تساوي معدل التفاعل الطردي والعكسي مع ثبات التركيزات',
    hint: 'نظام ديناميكي مستمر داخل إناء مغلق',
    clozeSentence: 'يحدث الاتزان الكيميائي عندما يتساوى معدل التفاعل الطردي مع معدل التفاعل ____ وتثبت التركيزات.',
    clozeAnswer: 'العكسي',
  },
  {
    id: 'chem_eq_2',
    subjectId: 'subj_eg12_chem',
    subjectName: 'الكيمياء',
    term: 'قاعدة لوشاتيليه',
    meaning: 'ينزاح النظام المتزن في الاتجاه الذي يقلل أثر التغير المؤثر عليه',
    hint: 'تتنبأ بأثر التركيز والضغط والحرارة',
    clozeSentence: 'وفق قاعدة ____ ينزاح التفاعل في الاتجاه الذي يقلل أو يلغي أثر التغير في الحرارة أو الضغط.',
    clozeAnswer: 'لوشاتيليه',
  },
  {
    id: 'chem_eq_3',
    subjectId: 'subj_eg12_chem',
    subjectName: 'الكيمياء',
    term: 'المتغير المؤثر على Kc',
    meaning: 'درجة الحرارة فقط هي التي تغير القيمة العددية لثابت الاتزان',
    hint: 'الضغط والتركيز والحفاز لا يغيرون Kc',
    clozeSentence: 'العامل الوحيد الذي يغير القيمة العددية لثابت الاتزان Kc هو ____.',
    clozeAnswer: 'درجة الحرارة',
  },
  {
    id: 'chem_eq_4',
    subjectId: 'subj_eg12_chem',
    subjectName: 'الكيمياء',
    term: 'دور العامل الحفاز',
    meaning: 'يزيد سرعة الطردي والعكسي بنفس المقدار للوصول للاتزان أسرع',
    hint: 'يقلل طاقة التنشيط ولا يزيح موضع الاتزان',
    clozeSentence: 'العامل الحفاز يقلل ____ التنشيط ويزيد سرعة التفاعلين الطردي والعكسي بنفس المقدار.',
    clozeAnswer: 'طاقة',
  },
  {
    id: 'chem_eq_5',
    subjectId: 'subj_eg12_chem',
    subjectName: 'الكيمياء',
    term: 'التفاعل التام',
    meaning: 'يسير في اتجاه واحد لخروج غاز أو تكون راسب صعب الذوبان',
    hint: 'مثل تفاعل NaCl مع AgNO3',
    clozeSentence: 'يكون التفاعل تامًا إذا خرج أحد النواتج في صورة ____ أو تكوّن راسب.',
    clozeAnswer: 'غاز',
  },
  {
    id: 'chem_eq_6',
    subjectId: 'subj_eg12_chem',
    subjectName: 'الكيمياء',
    term: 'قانون فعل الكتلة',
    meaning: 'تتناسب سرعة التفاعل طرديًا مع حاصل ضرب تركيزات المتفاعلات',
    hint: 'كل تركيز مرفوع لأس يساوي عدد المولات',
    clozeSentence: 'عند ثبوت الحرارة تتناسب سرعة التفاعل طرديًا مع حاصل ضرب ____ المواد المتفاعلة.',
    clozeAnswer: 'تركيزات',
  },

  // الفيزياء - ثالثة ثانوي
  {
    id: 'phys_ohm_1',
    subjectId: 'subj_eg12_phys',
    subjectName: 'الفيزياء',
    term: 'قانون أوم للدائرة المغلقة',
    meaning: 'I = VB / (R_eq + r) لحساب شدة التيار الكلي',
    hint: 'يجمع المقاومة الخارجية والداخلية معًا',
    clozeSentence: 'في قانون أوم للدائرة المغلقة، تساوي شدة التيار الكلي VB مقسومة على مجموع R_eq و ____.',
    clozeAnswer: 'المقاومة الداخلية',
  },
  {
    id: 'phys_ohm_2',
    subjectId: 'subj_eg12_phys',
    subjectName: 'الفيزياء',
    term: 'فرق الجهد بين قطبي البطارية',
    meaning: 'V = VB - I · r ويزداد عندما تقل شدة التيار الكلي',
    hint: 'الهبوط في الجهد هو المقدار I · r',
    clozeSentence: 'عند زيادة المقاومة المتغيرة يقل التيار وتزداد قراءة الفولتميتر وفق العلاقة V = VB - ____.',
    clozeAnswer: 'I·r',
  },
  {
    id: 'phys_ohm_3',
    subjectId: 'subj_eg12_phys',
    subjectName: 'الفيزياء',
    term: 'التوصيل على التوالي',
    meaning: 'يثبت شدة التيار ويتجزأ فرق الجهد وتزداد المقاومة المكافئة',
    hint: 'R_eq = R1 + R2 + ...',
    clozeSentence: 'في التوصيل على ____ يمر نفس التيار في جميع المقاومات ويتجزأ الجهد.',
    clozeAnswer: 'التوالي',
  },
  {
    id: 'phys_ohm_4',
    subjectId: 'subj_eg12_phys',
    subjectName: 'الفيزياء',
    term: 'التوصيل على التوازي',
    meaning: 'يثبت فرق الجهد ويتجزأ التيار وتكون المكافئة أصغر من أصغر مقاومة',
    hint: '1/R_eq = 1/R1 + 1/R2',
    clozeSentence: 'في التوصيل على ____ يثبت فرق الجهد بين أطراف جميع المقاومات.',
    clozeAnswer: 'التوازي',
  },
  {
    id: 'phys_ohm_5',
    subjectId: 'subj_eg12_phys',
    subjectName: 'الفيزياء',
    term: 'القوة الدافعة الكهربية VB',
    meaning: 'الشغل الكلي لنقل 1 كولوم داخل وخارج المصدر الكهربي',
    hint: 'تساوي V فقط عندما تكون الدائرة مفتوحة (I = 0)',
    clozeSentence: 'تتساوى قراءة الفولتميتر مع VB عندما تكون الدائرة ____ أو r = 0.',
    clozeAnswer: 'مفتوحة',
  },
  {
    id: 'phys_ohm_6',
    subjectId: 'subj_eg12_phys',
    subjectName: 'الفيزياء',
    term: 'المقاومة النوعية ρe',
    meaning: 'خاصية مميزة للمادة تتوقف على نوع المادة ودرجة الحرارة فقط',
    hint: 'لا تتغير بتغير الطول أو مساحة المقطع',
    clozeSentence: 'تتوقف المقاومة النوعية للموصل على نوع المادة و ____ فقط.',
    clozeAnswer: 'درجة الحرارة',
  },

  // الأحياء - ثالثة ثانوي
  {
    id: 'bio_sup_1',
    subjectId: 'subj_eg12_bio',
    subjectName: 'الأحياء',
    term: 'الدعامة الفسيولوجية',
    meaning: 'دعامة مؤقتة تعتمد على دخول الماء للفجوة العصارية بالأسموزية',
    hint: 'تتناول الخلية نفسها ككل',
    clozeSentence: 'الدعامة ____ هي دعامة مؤقتة تنشأ عن امتلاء الفجوة العصارية بالماء.',
    clozeAnswer: 'الفسيولوجية',
  },
  {
    id: 'bio_sup_2',
    subjectId: 'subj_eg12_bio',
    subjectName: 'الأحياء',
    term: 'الدعامة التركيبية',
    meaning: 'دعامة دائمة بترسيب السليلوز واللجنين والكيوتين في الجدر',
    hint: 'تمنح الخلايا صلابة وقوة دائمة',
    clozeSentence: 'الدعامة ____ دعامة دائمة تعتمد على ترسيب مواد صلبة في جدر الخلايا.',
    clozeAnswer: 'التركيبية',
  },
  {
    id: 'bio_sup_3',
    subjectId: 'subj_eg12_bio',
    subjectName: 'الأحياء',
    term: 'مادة الكيوتين',
    meaning: 'مادة غير منفذة للماء تترسب على خلايا البشرة لمنع فقد الماء',
    hint: 'تحافظ على الدعامة الفسيولوجية وتمنع التبخر',
    clozeSentence: 'يرسب النبات مادة ____ غير المنفذة للماء على جدر خلايا البشرة لتقليل النتح.',
    clozeAnswer: 'الكيوتين',
  },
  {
    id: 'bio_sup_4',
    subjectId: 'subj_eg12_bio',
    subjectName: 'الأحياء',
    term: 'مادة اللجنين',
    meaning: 'تغلظ جدر الخلايا الإسكلرنشيمية فتكسبها قوة وصلابة فائقة',
    hint: 'موجودة في الألياف والخلايا الحجرية',
    clozeSentence: 'تترسب مادة السليلوز و ____ في جدر الخلايا الإسكلرنشيمية فتكسبها صلابة عالية.',
    clozeAnswer: 'اللجنين',
  },
  {
    id: 'bio_sup_5',
    subjectId: 'subj_eg12_bio',
    subjectName: 'الأحياء',
    term: 'الخاصية الأسموزية',
    meaning: 'انتقال الماء من الوسط الأقل تركيزًا للأملاح إلى الأعلى تركيزًا',
    hint: 'محرك انتفاخ الفجوة العصارية',
    clozeSentence: 'يدخل الماء إلى الفجوة العصارية للخلية النباتية عبر الغشاء البلازمي بالخاصية ____.',
    clozeAnswer: 'الأسموزية',
  },
  {
    id: 'bio_sup_6',
    subjectId: 'subj_eg12_bio',
    subjectName: 'الأحياء',
    term: 'السيوبرين',
    meaning: 'مادة غير منفذة للماء تحيط بالخلايا الفلينية لحماية الأنسجة الداخلية',
    hint: 'تجمع بين العزل المائي والدعامة التركيبية',
    clozeSentence: 'يحيط النبات نفسه بطبقة من خلايا فلينية مرسب عليها مادة ____ لمنع فقد الماء.',
    clozeAnswer: 'السيوبرين',
  },

  // الرياضيات - ثالثة ثانوي
  {
    id: 'math_der_1',
    subjectId: 'subj_eg12_math',
    subjectName: 'الرياضيات البحتة والتطبيقية',
    term: 'مشتقة sin(x)',
    meaning: 'تساوي cos(x) وعند وجود زاوية مركبة نضرب في مشتقتها',
    hint: 'مشتقة الجيب هي جيب التمام',
    clozeSentence: 'المشتقة الأولى للدالة y = sin(x) بالنسبة إلى x تساوي ____.',
    clozeAnswer: 'cos(x)',
  },
  {
    id: 'math_der_2',
    subjectId: 'subj_eg12_math',
    subjectName: 'الرياضيات البحتة والتطبيقية',
    term: 'مشتقة cos(x)',
    meaning: 'تساوي سالب sin(x) أي -sin(x)',
    hint: 'أي دالة تبدأ بحرف c مشتقتها سالبة',
    clozeSentence: 'المشتقة الأولى للدالة y = cos(x) بالنسبة إلى x تساوي ____.',
    clozeAnswer: '-sin(x)',
  },
  {
    id: 'math_der_3',
    subjectId: 'subj_eg12_math',
    subjectName: 'الرياضيات البحتة والتطبيقية',
    term: 'مشتقة tan(x)',
    meaning: 'تساوي sec²(x) أي مربع قاطع الزاوية',
    hint: 'قا²(س)',
    clozeSentence: 'المشتقة الأولى للدالة y = tan(x) تساوي ____.',
    clozeAnswer: 'sec²(x)',
  },
  {
    id: 'math_der_4',
    subjectId: 'subj_eg12_math',
    subjectName: 'الرياضيات البحتة والتطبيقية',
    term: 'ميل المماس للمنحنى',
    meaning: 'قيمة المشتقة الأولى dy/dx عند نقطة التماس (x1, y1)',
    hint: 'يساوي ظل زاوية ميل المماس مع محور السينات الموجب',
    clozeSentence: 'ميل المماس للمنحنى عند نقطة عليه يساوي قيمة ____ الأولى عند هذه النقطة.',
    clozeAnswer: 'المشتقة',
  },
  {
    id: 'math_der_5',
    subjectId: 'subj_eg12_math',
    subjectName: 'الرياضيات البحتة والتطبيقية',
    term: 'معادلة المماس',
    meaning: 'تُكتب بالصورة y - y1 = m(x - x1) حيث m هو الميل',
    hint: 'وميل العمودي يساوي -1/m',
    clozeSentence: 'إذا كان ميل المماس m فإن ميل العمودي على المنحنى عند نفس النقطة يساوي ____.',
    clozeAnswer: '-1/m',
  },
  {
    id: 'math_der_6',
    subjectId: 'subj_eg12_math',
    subjectName: 'الرياضيات البحتة والتطبيقية',
    term: 'المماس الأفقي',
    meaning: 'يوازي محور السينات وتكون قيمة المشتقة الأولى عنده صفرًا',
    hint: 'dy/dx = 0',
    clozeSentence: 'يكون المماس للمنحنى موازيًا لمحور السينات عندما تساوي المشتقة الأولى ____.',
    clozeAnswer: 'صفرًا',
  },

  // الفيزياء - ثانية ثانوي
  {
    id: 'phys11_1',
    subjectId: 'subj_eg11_phys',
    subjectName: 'الفيزياء - ثانية ثانوي',
    term: 'قانون نيوتن الثاني',
    meaning: 'القوة المحصلة تساوي المعدل الزمني للتغير في كمية التحرك F = m·a',
    hint: 'وحدة قياس القوة هي النيوتن',
    clozeSentence: 'وفق قانون نيوتن الثاني، القوة المحصلة F تساوي حاصل ضرب الكتلة في ____.',
    clozeAnswer: 'العجلة',
  },
  {
    id: 'phys11_2',
    subjectId: 'subj_eg11_phys',
    subjectName: 'الفيزياء - ثانية ثانوي',
    term: 'كمية التحرك الخطي p',
    meaning: 'حاصل ضرب كتلة الجسم في سرعته المتجهة p = m · v',
    hint: 'كمية متجهة تقاس بـ kg·m/s',
    clozeSentence: 'كمية التحرك الخطي للجسم تساوي حاصل ضرب الكتلة في ____.',
    clozeAnswer: 'السرعة',
  },
  {
    id: 'phys11_3',
    subjectId: 'subj_eg11_phys',
    subjectName: 'الفيزياء - ثانية ثانوي',
    term: 'القصور الذاتي',
    meaning: 'ميل الجسم للحفاظ على حالته من السكون أو الحركة المنتظمة',
    hint: 'يزداد كلما زادت كتلة الجسم',
    clozeSentence: 'يعتمد مقدار القصور الذاتي للجسم الساكن أو المتحرك بشكل مباشر على ____.',
    clozeAnswer: 'كتلته',
  },
  {
    id: 'phys11_4',
    subjectId: 'subj_eg11_phys',
    subjectName: 'الفيزياء - ثانية ثانوي',
    term: 'العلاقة بين القوة والعجلة',
    meaning: 'طردية عند ثبوت الكتلة، وعكسية بين العجلة والكتلة عند ثبوت القوة',
    hint: 'a = F / m',
    clozeSentence: 'إذا تضاعفت القوة المؤثرة على جسم ثابت الكتلة فإن عجلته ____.',
    clozeAnswer: 'تتضاعف',
  },

  // الكيمياء - أولى ثانوي
  {
    id: 'chem10_1',
    subjectId: 'subj_eg10_chem',
    subjectName: 'الكيمياء - أولى ثانوي',
    term: 'المول (Mol)',
    meaning: 'كمية المادة التي تحتوي على عدد أفوجادرو من الجسيمات (6.02×10²³)',
    hint: 'وحدة قياس كمية المادة في النظام الدولي',
    clozeSentence: 'يحتوي المول الواحد من أي مادة على عدد ____ من الجسيمات (6.02×10²³).',
    clozeAnswer: 'أفوجادرو',
  },
  {
    id: 'chem10_2',
    subjectId: 'subj_eg10_chem',
    subjectName: 'الكيمياء - أولى ثانوي',
    term: 'المعادلة الأيونية الموزونة',
    meaning: 'تُظهر الأيونات المتفاعلة فعليًا وتستبعد الأيونات المتفرجة',
    hint: 'يجب تساوي الشحنات والذرات في الطرفين',
    clozeSentence: 'في المعادلة الأيونية الصافية لتفاعل التعادل يتحد أيون H⁺ مع OH⁻ لتكوين ____.',
    clozeAnswer: 'الماء',
  },
  {
    id: 'chem10_3',
    subjectId: 'subj_eg10_chem',
    subjectName: 'الكيمياء - أولى ثانوي',
    term: 'الكتلة المولية',
    meaning: 'مجموع الكتل الذرية للعناصر المكونة للصيغة الكيميائية بالجرام/مول',
    hint: 'عدد المولات = الكتلة / الكتلة المولية',
    clozeSentence: 'لحساب عدد المولات نقسم كتلة المادة بالجرام على ____.',
    clozeAnswer: 'الكتلة المولية',
  },
  {
    id: 'chem10_4',
    subjectId: 'subj_eg10_chem',
    subjectName: 'الكيمياء - أولى ثانوي',
    term: 'المادة المحددة للتفاعل',
    meaning: 'المتفاعل الذي يستهلك تمامًا أولًا ويحدد كمية الناتج الفعلي',
    hint: 'تعطي أقل عدد مولات من النواتج',
    clozeSentence: 'المادة التي تُستهلك تمامًا أثناء التفاعل وتوقف استمراره تسمى المادة ____ للتفاعل.',
    clozeAnswer: 'المحددة',
  },
];

export function seededShuffle<T>(items: T[], seed?: number): T[] {
  const arr = [...items];
  let s = seed ?? Date.now();
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    const j = Math.abs(s) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getSubjectMemoryDeck(
  subjectId: string,
  subjectName = 'مادة عامة',
  lessons: LessonSummary[] = []
): MemoryPairItem[] {
  const direct = SUBJECT_MEMORY_BANK.filter((item) => item.subjectId === subjectId);
  if (direct.length > 0) {
    return direct;
  }

  const normalizedName = subjectName.toLowerCase();
  const byName = SUBJECT_MEMORY_BANK.filter((item) =>
    item.subjectName.toLowerCase().includes(normalizedName) || normalizedName.includes(item.subjectName.toLowerCase())
  );
  if (byName.length > 0) {
    return byName;
  }

  // Fallback builder from custom curriculum lessons added for this subject
  const subjLessons = lessons.filter((l) => l.subjectId === subjectId);
  if (subjLessons.length > 0) {
    return subjLessons.flatMap((l, idx) => [
      {
        id: `dyn_${l.id}_title_${idx}`,
        subjectId,
        subjectName,
        term: l.titleAr,
        meaning: `${l.unitTitleAr} — المرجع: ${l.sourceBook}`,
        hint: `مستوى الدرس: ${l.difficulty} (${l.pageRange})`,
        clozeSentence: `يتبع درس "${l.titleAr}" وحدة ____ في المنهج.`,
        clozeAnswer: l.unitTitleAr,
      },
    ]);
  }

  return SUBJECT_MEMORY_BANK.slice(0, 6);
}

export function buildFlipCards(items: MemoryPairItem[], maxPairs = 6, seed?: number): FlipCard[] {
  const chosen = seededShuffle(items, seed).slice(0, Math.min(maxPairs, items.length));
  const cards: FlipCard[] = [];
  for (const item of chosen) {
    cards.push({
      uid: `${item.id}_term`,
      pairId: item.id,
      side: 'term',
      label: item.term,
      matched: false,
    });
    cards.push({
      uid: `${item.id}_meaning`,
      pairId: item.id,
      side: 'meaning',
      label: item.meaning,
      matched: false,
    });
  }
  return seededShuffle(cards, (seed ?? Date.now()) + 17);
}

export function evaluateMatch(cardA: FlipCard, cardB: FlipCard): boolean {
  return cardA.uid !== cardB.uid && cardA.pairId === cardB.pairId && cardA.side !== cardB.side;
}

export function buildBlitzQuestions(items: MemoryPairItem[], seed?: number): BlitzQuestion[] {
  const ordered = seededShuffle(items, seed);
  return ordered.map((item, idx) => {
    const distractors = seededShuffle(
      items.filter((other) => other.id !== item.id).map((other) => other.meaning),
      (seed ?? 42) + idx * 13
    ).slice(0, 3);
    const options = seededShuffle([item.meaning, ...distractors], (seed ?? 99) + idx * 7);
    return {
      id: `blitz_${item.id}`,
      pairId: item.id,
      prompt: item.term,
      hint: item.hint,
      correctAnswer: item.meaning,
      options,
    };
  });
}

export function buildClozeChallenge(
  item: MemoryPairItem,
  allItems: MemoryPairItem[],
  seed?: number
): ClozeChallenge {
  const parts = item.clozeSentence.split('____');
  const beforeBlank = parts[0] ?? item.clozeSentence;
  const afterBlank = parts.slice(1).join('____');
  const otherAnswers = Array.from(
    new Set(
      allItems
        .filter((other) => other.id !== item.id && other.clozeAnswer !== item.clozeAnswer)
        .map((other) => other.clozeAnswer)
    )
  );
  const distractors = seededShuffle(otherAnswers, seed).slice(0, 3);
  const choices = seededShuffle([item.clozeAnswer, ...distractors], (seed ?? 71) + 5);
  return {
    id: item.id,
    beforeBlank,
    afterBlank,
    correctAnswer: item.clozeAnswer,
    choices,
    hint: item.hint,
  };
}

export function calculateGameStars(accuracyPct: number, bestStreak: number): 1 | 2 | 3 {
  if (accuracyPct >= 85 && bestStreak >= 3) return 3;
  if (accuracyPct >= 60) return 2;
  return 1;
}

export function buildStudyCoachPlaybook(
  problemId: StudyCoachProblemId,
  minutesAvailable: number,
  subjectName: string
): StudyCoachPlaybook {
  const safeMinutes = Math.max(20, Math.min(240, Math.round(minutesAvailable || 45)));
  const block1 = Math.max(10, Math.round(safeMinutes * 0.35));
  const block2 = Math.max(10, Math.round(safeMinutes * 0.4));
  const block3 = Math.max(10, safeMinutes - block1 - block2);

  switch (problemId) {
    case 'cant_start':
      return {
        problemId,
        headline: `خطة كسر الحاجز والبدء في ${subjectName}`,
        empathyNote: 'البداية هي أصعب خطوة لأن العقل يرهب حجم الدرس الكامل. سنبدأ بـ 10 دقائق خفيفة جدًا بدون ضغط.',
        steps: [
          {
            title: `تصفح عناوين ${subjectName} فقط وكتابة 3 أسئلة`,
            durationMinutes: Math.min(15, block1),
            technique: 'قاعدة الدقائق العشر',
            tip: 'لا تطلب من نفسك إنهاء الدرس؛ اطلب فتح الكتاب وتحديد أهم 3 عناوين فقط.',
          },
          {
            title: `فهم فكرة واحدة أساسية في ${subjectName} بالخريطة الذهنية`,
            durationMinutes: block2,
            technique: 'التلخيص البصري',
            tip: 'ارسم المفهوم الرئيسي وتفرعاته في صفحة واحدة.',
          },
          {
            title: `حل 3 أسئلة سريعة أو جولة من ألعاب الحفظ (${subjectName})`,
            durationMinutes: block3,
            technique: 'الاسترجاع النشط',
            tip: 'النجاح السريع في 3 أسئلة يعطي دفعة دافعية لإكمال المذاكرة.',
          },
        ],
      };

    case 'forget_fast':
      return {
        problemId,
        headline: `خطة تثبيت الحفظ ومنع النسيان في ${subjectName}`,
        empathyNote: 'النسيان يحدث عندما نكتفي بالقراءة السلبية دون استرجاع. الحل هو اختبار نفسك فورًا ثم التباعد.',
        steps: [
          {
            title: `قراءة مركزة لمقطع واحد من ${subjectName} ثم إغلاق الكتاب`,
            durationMinutes: block1,
            technique: 'تسميع الورقة البيضاء (Blurting)',
            tip: 'اكتب كل ما تتذكره في ورقة بيضاء ثم صحّح لنفسك بلون مختلف.',
          },
          {
            title: `لعب جولة "تطابق المفاهيم" أو "أكمل القانون" في ${subjectName}`,
            durationMinutes: block2,
            technique: 'التعلم التفاعلي النشط',
            tip: 'اربط كل قانون أو تعريف بمثال أو صورة ذهنية.',
          },
          {
            title: `إضافة 4 بطاقات مراجعة متباعدة لدرس ${subjectName}`,
            durationMinutes: block3,
            technique: 'التكرار المتباعد',
            tip: 'راجعها بعد 24 ساعة ثم بعد 3 أيام لضمان بقائها في الذاكرة طويلة المدى.',
          },
        ],
      };

    case 'backlog':
      return {
        problemId,
        headline: `خطة إنقاذ التراكمات وتقسيم ${subjectName}`,
        empathyNote: 'تراكم الدروس لا يُحل بمحاولة مذاكرة كل شيء في ليلة واحدة، بل بفرز الأولويات وتصفية جزء واحد يوميًا.',
        steps: [
          {
            title: `حصر الدروس المتراكمة في ${subjectName} واختيار الأهم للامتحان`,
            durationMinutes: Math.min(15, block1),
            technique: 'قاعدة 80/20 للأولويات',
            tip: 'ابدأ بالدرس الذي يرتبط به باقي الدروس أو الأعلى درجات.',
          },
          {
            title: `سماع ملخص الفصل الصوتي أو شرح المعلم الذكي لدرس واحد`,
            durationMinutes: block2,
            technique: 'الفهم السريع الموجّه',
            tip: 'افهم الصورة الكبيرة للدرس أولًا قبل الدخول في التفاصيل.',
          },
          {
            title: `حل امتحان قصير على نفس الدرس وتحديد نقاط الضعف`,
            durationMinutes: block3,
            technique: 'التثبيت بالتطبيق',
            tip: 'انتهيت من درس واحد بالكامل اليوم — هذا إنجاز حقيقي.',
          },
        ],
      };

    case 'distracted':
      return {
        problemId,
        headline: `خطة استعادة التركيز العميق مع ${subjectName}`,
        empathyNote: 'التشتت يعني أن بيئة المذاكرة مليئة بالمقاطعات أو أن جلسة المذاكرة طويلة بلا فواصل.',
        steps: [
          {
            title: `إبعاد الهاتف وبدء مؤقت بومودورو لـ ${subjectName}`,
            durationMinutes: Math.min(25, block1),
            technique: 'بومودورو 25/5',
            tip: 'ضع ورقة جانبية لتسجيل أي فكرة تشتتك بدل فتح المتصفح أو الهاتف.',
          },
          {
            title: `تطبيق عملي بالورقة والقلم على مسائل ${subjectName}`,
            durationMinutes: block2,
            technique: 'إشراك اليد والعين',
            tip: 'المذاكرة الصامتة بالعين فقط تزيد التشتت؛ اكتب ولخّص بيدك.',
          },
          {
            title: `تقييم تركيزك ومكافأة نفسك باستراحة 5 دقائق`,
            durationMinutes: block3,
            technique: 'مكافأة الإنجاز',
            tip: 'تحرك قليلًا واشرب ماءً دون تصفح السوشيال ميديا.',
          },
        ],
      };

    case 'exam_fear':
      return {
        problemId,
        headline: `خطة تحويل قلق الامتحان إلى ثقة في ${subjectName}`,
        empathyNote: 'القلق غالبًا سببه الخوف من المجهول. عندما تحاكي شكل الامتحان بهدوء وتفهم أخطاءك يختفي التوتر.',
        steps: [
          {
            title: `تنفس هادئ (4 ثوانٍ شهيق / 6 زفير) ومراجعة قوانين ${subjectName}`,
            durationMinutes: block1,
            technique: 'تهدئة الجهاز العصبي',
            tip: 'الذاكرة تعمل بكفاءة مضاعفة عندما يهدأ التوتر.',
          },
          {
            title: `أداء اختبار تدريبي في ${subjectName} وقراءة تفسير كل خطأ`,
            durationMinutes: block2,
            technique: 'المحاكاة الآمنة',
            tip: 'الخطأ في التدريب هدية تكشف لك فجوة قبل يوم الامتحان.',
          },
          {
            title: `جولة سريعة من "سباق الحفظ" لرفع الثقة في ${subjectName}`,
            durationMinutes: block3,
            technique: 'تعزيز الثقة',
            tip: 'تذكّر أن التدرّب المستمر أهم من الكمال اللحظي.',
          },
        ],
      };

    case 'hard_subject':
    default:
      return {
        problemId: 'hard_subject',
        headline: `خطة تبسيط المادة الصعبة (${subjectName}) بطريقة فاينمان`,
        empathyNote: 'المادة تبدو صعبة فقط لأن حلقة أساسية في البداية لم تتضح بعد. سنفككها باللهجة البسيطة والمثال الواقعي.',
        steps: [
          {
            title: `طلب شرح ${subjectName} بأسلوب "مبسط للمبتدئين" من المعلم الذكي`,
            durationMinutes: block1,
            technique: 'طريقة فاينمان',
            tip: 'اسأل: "لماذا يحدث هذا؟" حتى تفهمه وكأنك تشرحه لطالب أصغر.',
          },
          {
            title: `رسم خريطة ذهنية تربط تعريفات وقوانين ${subjectName}`,
            durationMinutes: block2,
            technique: 'ربط المفاهيم',
            tip: 'اكتشف العلاقة بين كل قانون والمثال التطبيقي عليه.',
          },
          {
            title: `تدريب متدرج من السهل للصعب في ${subjectName}`,
            durationMinutes: block3,
            technique: 'التدرج الذكي',
            tip: 'حل مثالين محلولين بنفسك قبل الانتقال لمسألة جديدة.',
          },
        ],
      };
  }
}
