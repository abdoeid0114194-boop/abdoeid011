import crypto from 'node:crypto';
import { db } from './db';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function seedInitialData(): void {
  const now = new Date().toISOString();

  // Seed Egyptian Grades
  const grades = [
    {
      id: 'eg_g10',
      country: 'مصر',
      systemName: 'الثانوية العامة المصرية',
      stage: 'المرحلة الثانوية',
      nameAr: 'الصف الأول الثانوي',
      nameEn: 'Grade 10 (1st Secondary)',
    },
    {
      id: 'eg_g11',
      country: 'مصر',
      systemName: 'الثانوية العامة المصرية',
      stage: 'المرحلة الثانوية',
      nameAr: 'الصف الثاني الثانوي',
      nameEn: 'Grade 11 (2nd Secondary)',
    },
    {
      id: 'eg_g12',
      country: 'مصر',
      systemName: 'الثانوية العامة المصرية',
      stage: 'المرحلة الثانوية',
      nameAr: 'الصف الثالث الثانوي',
      nameEn: 'Grade 12 (3rd Secondary)',
    },
  ];

  const insertGrade = db.prepare(`
    INSERT OR IGNORE INTO grades (id, country, system_name, stage, name_ar, name_en)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const g of grades) {
    insertGrade.run(g.id, g.country, g.systemName, g.stage, g.nameAr, g.nameEn);
  }

  // Seed Subjects
  const subjects = [
    { id: 'subj_eg12_chem', gradeId: 'eg_g12', nameAr: 'الكيمياء', nameEn: 'Chemistry', code: 'CHEM-301' },
    { id: 'subj_eg12_phys', gradeId: 'eg_g12', nameAr: 'الفيزياء', nameEn: 'Physics', code: 'PHYS-301' },
    { id: 'subj_eg12_bio', gradeId: 'eg_g12', nameAr: 'الأحياء', nameEn: 'Biology', code: 'BIO-301' },
    { id: 'subj_eg12_math', gradeId: 'eg_g12', nameAr: 'الرياضيات البحتة والتطبيقية', nameEn: 'Calculus & Mechanics', code: 'MATH-301' },
    { id: 'subj_eg11_phys', gradeId: 'eg_g11', nameAr: 'الفيزياء - ثانية ثانوي', nameEn: 'Physics G11', code: 'PHYS-201' },
    { id: 'subj_eg10_chem', gradeId: 'eg_g10', nameAr: 'الكيمياء - أولى ثانوي', nameEn: 'Chemistry G10', code: 'CHEM-101' },
  ];

  const insertSubject = db.prepare(`
    INSERT OR IGNORE INTO subjects (id, grade_id, name_ar, name_en, code)
    VALUES (?, ?, ?, ?, ?)
  `);
  for (const s of subjects) {
    insertSubject.run(s.id, s.gradeId, s.nameAr, s.nameEn, s.code);
  }

  // Seed Grounded Egyptian Curriculum Lessons
  const lessons = [
    {
      id: 'les_chem_eq',
      subjectId: 'subj_eg12_chem',
      unitTitleAr: 'الباب الثالث: الاتزان الكيميائي',
      unitTitleEn: 'Unit 3: Chemical Equilibrium',
      titleAr: 'الاتزان الكيميائي وقاعدة لوشاتيليه',
      titleEn: 'Chemical Equilibrium & Le Chatelier Principle',
      sourceBook: 'كتاب الكيمياء — الصف الثالث الثانوي (وزارة التربية والتعليم المصرية)',
      curriculumYear: '2025/2026',
      pageRange: 'ص 54 – 68',
      difficulty: 'متوسط',
      objectives: [
        'التمييز بين التفاعل التام والتفاعل الانعكاسي.',
        'تفسير حالة الاتزان الديناميكي في التفاعلات الكيميائية.',
        'تطبيق قانون فعل الكتلة لحساب ثابت الاتزان Kc.',
        'التنبؤ بتأثير التركيز والحرارة والضغط وفق قاعدة لوشاتيليه.',
      ],
      keyConcepts: [
        'النظام المتزن',
        'التفاعل الانعكاسي',
        'معدل التفاعل الطردي والعكسي',
        'ثابت الاتزان Kc',
        'قاعدة لوشاتيليه',
      ],
      definitions: [
        {
          term: 'الاتزان الكيميائي',
          definition: 'نظام ديناميكي يحدث في التفاعلات الانعكاسية عندما يتساوى معدل التفاعل الطردي مع معدل التفاعل العكسي وتثبت تركيزات المتفاعلات والنواتج.',
          page: 56,
        },
        {
          term: 'قاعدة لوشاتيليه',
          definition: 'إذا حدث تغير في أحد العوامل المؤثرة على نظام في حالة اتزان (مثل التركيز أو الضغط أو درجة الحرارة)، فإن النظام ينشط في الاتجاه الذي يقلل أو يلغي تأثير هذا التغير.',
          page: 63,
        },
      ],
      laws: [
        {
          title: 'قانون فعل الكتلة (جولدبرج وفاج)',
          formula: 'Kc = [C]^c · [D]^d / ([A]^a · [B]^b)',
          explanation: 'عند ثبوت درجة الحرارة تتناسب سرعة التفاعل الكيميائي تناسبًا طرديًا مع حاصل ضرب التركيزات الجزيئية للمواد المتفاعلة، كل مرفوع لأس يساوي عدد المولات في المعادلة الموزونة.',
          page: 59,
        },
      ],
      examples: [
        {
          title: 'تحضير النشادر بطريقة هابر - بوش',
          problem: 'N₂(g) + 3H₂(g) ⇌ 2NH₃(g) + Heat — ما أثر زيادة الضغط وخفض درجة الحرارة على إنتاج النشادر؟',
          solution: 'زيادة الضغط تدفع التفاعل نحو عدد المولات الغازية الأقل (من 4 مول إلى 2 مول)، أي في الاتجاه الطردي. وبما أن التفاعل طارد للحرارة، فإن التبريد يدفع التفاعل أيضًا في الاتجاه الطردي ليزداد إنتاج النشادر.',
        },
      ],
      sections: [
        {
          id: 'sec_chem_1',
          heading: '1. التفاعلات التامة والانعكاسية',
          content: 'التفاعل التام يسير في اتجاه واحد غالبًا بسبب خروج أحد النواتج في صورة غاز أو راسب مثل تفاعل محلول كلوريد الصوديوم مع نترات الفضة. أما التفاعل الانعكاسي فيسير في كلا الاتجاهين الطردي والعكسي في إناء مغلق مثل تفاعل حمض الأسيتيك مع الكحول الإيثيلي.',
          pageNumber: 55,
        },
        {
          id: 'sec_chem_2',
          heading: '2. قانون فعل الكتلة وثابت الاتزان Kc',
          content: 'لا يكتب تركيز الماء النقي السائل أو المواد الصلبة النقية في معادلة ثابت الاتزان لأن تركيزها يظل ثابتًا تقريبًا مهما اختلفت كميتها. وإذا كانت قيمة Kc أكبر من الواحد الصحيح دل ذلك على أن التفاعل الطردي هو السائد وتركيز النواتج أكبر من المتفاعلات.',
          pageNumber: 60,
        },
        {
          id: 'sec_chem_3',
          heading: '3. تطبيق قاعدة لوشاتيليه (التركيز - الحرارة - الضغط)',
          content: 'درجة الحرارة هي العامل الوحيد الذي يغير القيمة العددية لثابت الاتزان Kc. أما تغيير التركيز أو الضغط أو إضافة عامل حفاز فلا يغير قيمة Kc عند ثبوت الحرارة؛ فالعامل الحفاز يزيد سرعة التفاعلين الطردي والعكسي بنفس المقدار ليصل النظام للاتزان أسرع.',
          pageNumber: 65,
        },
      ],
    },
    {
      id: 'les_phys_ohms',
      subjectId: 'subj_eg12_phys',
      unitTitleAr: 'الفصل الأول: التيار الكهربي وقانون أوم وقوانين كيرشوف',
      unitTitleEn: 'Chapter 1: Electric Current & Ohm Law',
      titleAr: 'قانون أوم للدوائر المغلقة وتوصيل المقاومات',
      titleEn: 'Ohm Law for Closed Circuits & Resistor Networks',
      sourceBook: 'كتاب الفيزياء — الصف الثالث الثانوي (وزارة التربية والتعليم المصرية)',
      curriculumYear: '2025/2026',
      pageRange: 'ص 12 – 28',
      difficulty: 'متقدم',
      objectives: [
        'حساب المقاومة المكافئة في التوصيل على التوالي والتوازي.',
        'تطبيق قانون أوم للدائرة المغلقة وحساب فرق الجهد بين قطبي البطارية.',
        'تحليل تغير قراءة الفولتميتر والأميتر عند تغيير المقاومة المتغيرة.',
      ],
      keyConcepts: [
        'شدة التيار الكهربي',
        'المقاومة النوعية',
        'المقاومة الداخلية للبطارية',
        'القوة الدافعة الكهربية VB',
      ],
      definitions: [
        {
          term: 'القوة الدافعة الكهربية (VB)',
          definition: 'الشغل الكلي المبذول لنقل كمية كهربية مقدارها واحد كولوم خارج وداخل المصدر الكهربي.',
          page: 18,
        },
      ],
      laws: [
        {
          title: 'قانون أوم للدائرة المغلقة',
          formula: 'I = VB / (R_eq + r)  |  V = VB - I·r',
          explanation: 'شدة التيار الكلي تساوي القوة الدافعة الكهربية مقسومة على مجموع المقاومة الخارجية المكافئة والمقاومة الداخلية للمصدر.',
          page: 19,
        },
      ],
      examples: [
        {
          title: 'حساب فرق الجهد عند غلق المفتاح',
          problem: 'بطارية قوتها الدافعة 12V ومقاومتها الداخلية 1Ω متصلة بمقاومة خارجية 5Ω. احسب شدة التيار وفرق الجهد بين طرفي البطارية.',
          solution: 'I = 12 / (5 + 1) = 2 A. وفرق الجهد بين طرفي البطارية V = 12 - (2 × 1) = 10 V.',
        },
      ],
      sections: [
        {
          id: 'sec_phys_1',
          heading: '1. التوصيل على التوالي والتوازي',
          content: 'في التوصيل على التوالي يظل التيار ثابتًا ويتجزأ الجهد وتكون المقاومة المكافئة أكبر من أكبر مقاومة. أما في التوصيل على التوازي فيثبت فرق الجهد ويتجزأ التيار وتكون المقاومة المكافئة أصغر من أصغر مقاومة.',
          pageNumber: 14,
        },
        {
          id: 'sec_phys_2',
          heading: '2. الهبوط في الجهد والمقاومة الداخلية',
          content: 'عند زيادة المقاومة المتغيرة في الدائرة تقل شدة التيار الكلي، وبالتالي يقل المقدار (I·r) مما يؤدي إلى زيادة قراءة الفولتميتر المتصل بين قطبي البطارية وفق العلاقة V = VB - I·r.',
          pageNumber: 21,
        },
      ],
    },
    {
      id: 'les_phys_newton2',
      subjectId: 'subj_eg11_phys',
      unitTitleAr: 'الحركة والقوة — الميكانيكا',
      unitTitleEn: 'Motion & Forces',
      titleAr: 'قانون نيوتن الثاني وكمية التحرك',
      titleEn: 'Newton Second Law & Momentum',
      sourceBook: 'كتاب الفيزياء — المرحلة الثانوية (وزارة التربية والتعليم المصرية)',
      curriculumYear: '2025/2026',
      pageRange: 'ص 34 – 46',
      difficulty: 'أساسي',
      objectives: [
        'تعريف كمية التحرك الخطي والعوامل المؤثرة عليها.',
        'استنتاج الصيغة الرياضية لقانون نيوتن الثاني F = m·a.',
        'التمييز بين الكتلة والوزن في المسائل التطبيقية.',
      ],
      keyConcepts: ['كمية التحرك p', 'القوة المحصلة F', 'العجلة (التسارع) a', 'القصور الذاتي'],
      definitions: [
        {
          term: 'قانون نيوتن الثاني',
          definition: 'القوة المحصلة المؤثرة على جسم تساوي المعدل الزمني للتغير في كمية تحركه، أو حاصل ضرب كتلته في عجلة حركته.',
          page: 37,
        },
      ],
      laws: [
        {
          title: 'الصيغة الرياضية لقانون نيوتن الثاني',
          formula: 'F = Δp / Δt = m · a',
          explanation: 'عند ثبوت الكتلة يتناسب التسارع طرديًا مع القوة المحصلة وعكسيًا مع الكتلة.',
          page: 38,
        },
      ],
      examples: [
        {
          title: 'مضاعفة القوة على جسم ثابت الكتلة',
          problem: 'جسم كتلته 4 kg أثرت عليه قوة 12 N فما عجلته؟ وماذا يحدث إذا تضاعفت القوة إلى 24 N؟',
          solution: 'في الحالة الأولى a = 12 / 4 = 3 m/s². وعند مضاعفة القوة مع ثبات الكتلة تتضاعف العجلة لتصبح 6 m/s².',
        },
      ],
      sections: [
        {
          id: 'sec_n2_1',
          heading: '1. مفهوم كمية التحرك والعجلة',
          content: 'كمية التحرك p = m·v كمية متجهة تتوقف على كتلة الجسم وسرعته. وعندما تؤثر قوة محصلة لا تساوي الصفر يحدث تغير في السرعة ينشأ عنه عجلة في نفس اتجاه القوة.',
          pageNumber: 36,
        },
      ],
    },
    {
      id: 'les_bio_support',
      subjectId: 'subj_eg12_bio',
      unitTitleAr: 'الفصل الأول: الدعامة والحركة في الكائنات الحية',
      unitTitleEn: 'Chapter 1: Support and Movement',
      titleAr: 'الدعامة في النبات والدعامة الفسيولوجية والتركيبية',
      titleEn: 'Support in Plants: Physiological & Structural',
      sourceBook: 'كتاب الأحياء — الصف الثالث الثانوي (وزارة التربية والتعليم المصرية)',
      curriculumYear: '2025/2026',
      pageRange: 'ص 6 – 14',
      difficulty: 'أساسي',
      objectives: [
        'المقارنة بين الدعامة الفسيولوجية والدعامة التركيبية في النبات.',
        'تفسير دور الخاصية الأسموزية في انتفاخ الفجوة العصارية.',
      ],
      keyConcepts: ['الخاصية الأسموزية', 'الفجوة العصارية', 'السليلوز واللجنين', 'الكيوتين والسيوبرين'],
      definitions: [
        {
          term: 'الدعامة الفسيولوجية',
          definition: 'دعامة مؤقتة تتناول الخلية نفسها ككل نتيجة دخول الماء إلى الفجوة العصارية بالخاصية الأسموزية مما يكسب الجدار توترًا.',
          page: 7,
        },
      ],
      laws: [],
      examples: [
        {
          title: 'ذبول النبات ثم استعادته للاستقامة',
          problem: 'لماذا تذبل سيقان النباتات العشبية عند جفاف التربة وتستقيم عند ريها؟',
          solution: 'بسبب فقد الماء من الفجوات العصارية فتفقد الدعامة الفسيولوجية المؤقتة، وعند الري يدخل الماء بالأسموزية فتستعيد الخلية توترها.',
        },
      ],
      sections: [
        {
          id: 'sec_bio_1',
          heading: '1. مقارنة الدعامة الفسيولوجية والتركيبية',
          content: 'الدعامة الفسيولوجية مؤقتة تعتمد على وجود الماء مثل انتفاخ ثمار الفاكهة المنكمشة عند وضعها في الماء. أما الدعامة التركيبية فدائمة وتعتمد على ترسيب مواد صلبة مثل السليلوز واللجنين والكيوتين في جدر الخلايا أو أجزاء منها.',
          pageNumber: 8,
        },
      ],
    },
    {
      id: 'les_math_limits',
      subjectId: 'subj_eg12_math',
      unitTitleAr: 'الوحدة الأولى: التفاضل والاشتقاق',
      unitTitleEn: 'Unit 1: Differentiation',
      titleAr: 'اشتقاق الدوال المثلثية وتطبيقات المماس',
      titleEn: 'Derivatives of Trigonometric Functions & Tangent Applications',
      sourceBook: 'كتاب التفاضل والتكامل — الصف الثالث الثانوي (وزارة التربية والتعليم المصرية)',
      curriculumYear: '2025/2026',
      pageRange: 'ص 8 – 22',
      difficulty: 'متقدم',
      objectives: [
        'إيجاد المشتقة الأولى للدوال المثلثية الأساسية ومقلوباتها.',
        'إيجاد معادلة المماس والعمودي للمنحنى عند نقطة معلومة.',
      ],
      keyConcepts: ['ميل المماس', 'قاعدة السلسلة', 'المشتقات العليا'],
      definitions: [
        {
          term: 'ميل المماس للمنحنى',
          definition: 'هو قيمة المشتقة الأولى للدالة dy/dx عند نقطة التماس (x₁, y₁).',
          page: 14,
        },
      ],
      laws: [
        {
          title: 'مشتقات الدوال المثلثية',
          formula: 'd/dx(sin x) = cos x  |  d/dx(cos x) = -sin x  |  d/dx(tan x) = sec²x',
          explanation: 'عند اشتقاق دالة مثلثية لزاوية مركبة u(x) نضرب في مشتقة الزاوية du/dx وفق قاعدة السلسلة.',
          page: 10,
        },
      ],
      examples: [
        {
          title: 'إيجاد ميل المماس',
          problem: 'أوجد ميل المماس للمنحنى y = sin(2x) عند x = 0.',
          solution: 'المشتقة الأولى dy/dx = 2·cos(2x). بالتعويض عن x = 0 نحصل على الميل = 2·cos(0) = 2.',
        },
      ],
      sections: [
        {
          id: 'sec_math_1',
          heading: '1. قاعدة السلسلة ومعادلة المماس',
          content: 'تُكتب معادلة المماس بالصورة y - y₁ = m(x - x₁) حيث m = dy/dx عند النقطة. وإذا كان المماس موازيًا لمحور السينات فإن الميل يساوي صفرًا.',
          pageNumber: 15,
        },
      ],
    },
  ];

  const insertLesson = db.prepare(`
    INSERT OR IGNORE INTO lessons (
      id, subject_id, semester, is_sample_reference, unit_title_ar, unit_title_en, title_ar, title_en,
      source_book, curriculum_year, page_range, difficulty,
      objectives_json, key_concepts_json, definitions_json, laws_json, examples_json,
      created_by, created_at
    ) VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertSection = db.prepare(`
    INSERT OR IGNORE INTO lesson_sections (id, lesson_id, heading, content, page_number, sort_order)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const l of lessons) {
    insertLesson.run(
      l.id,
      l.subjectId,
      'الفصل الدراسي الأول والثاني',
      l.unitTitleAr,
      l.unitTitleEn,
      l.titleAr,
      l.titleEn,
      l.sourceBook,
      l.curriculumYear,
      l.pageRange,
      l.difficulty,
      JSON.stringify(l.objectives),
      JSON.stringify(l.keyConcepts),
      JSON.stringify(l.definitions),
      JSON.stringify(l.laws),
      JSON.stringify(l.examples),
      'system',
      now
    );
    l.sections.forEach((sec, idx) => {
      insertSection.run(sec.id, l.id, sec.heading, sec.content, sec.pageNumber, idx);
    });
  }

  // Seed Demo Student User (deterministic account for demo/testing)
  const demoStudentId = 'usr_demo_student';
  const existingDemo = db.prepare('SELECT id FROM users WHERE id = ?').get(demoStudentId);
  if (!existingDemo) {
    db.prepare(`
      INSERT INTO users (
        id, name, email, password_hash, role, country, education_system,
        grade_id, grade_name, semester, preferred_subjects_json, daily_goal_minutes, plan_tier, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      demoStudentId,
      'يوسف أحمد',
      'student@nexus.edu.eg',
      hashPassword('NexusDemo2026!'),
      'student',
      'مصر',
      'الثانوية العامة المصرية',
      'eg_g12',
      'الصف الثالث الثانوي',
      'الفصل الدراسي الأول والثاني',
      JSON.stringify(['subj_eg12_chem', 'subj_eg12_phys', 'subj_eg12_bio', 'subj_eg12_math']),
      90,
      'pro',
      now
    );

    // Seed starter revision cards
    const cards = [
      {
        id: 'card_1',
        subjectName: 'الكيمياء',
        lessonTitle: 'الاتزان الكيميائي وقاعدة لوشاتيليه',
        front: 'ما العامل الوحيد الذي يغير القيمة العددية لثابت الاتزان Kc؟',
        back: 'درجة الحرارة فقط؛ أما التركيز والضغط والعامل الحفاز فلا تغير قيمة Kc عند ثبوت الحرارة.',
        cardType: 'law',
      },
      {
        id: 'card_2',
        subjectName: 'الفيزياء',
        lessonTitle: 'قانون أوم للدوائر المغلقة',
        front: 'ماذا يحدث لقراءة الفولتميتر بين قطبي بطارية لها مقاومة داخلية عند زيادة المقاومة الخارجية؟',
        back: 'تزداد قراءة الفولتميتر لأن شدة التيار الكلي I تقل وبالتالي يقل الهبوط في الجهد (I·r) وفق العلاقة V = VB - I·r.',
        cardType: 'concept',
      },
      {
        id: 'card_3',
        subjectName: 'الأحياء',
        lessonTitle: 'الدعامة في النبات',
        front: 'قارن بين الدعامة الفسيولوجية والدعامة التركيبية من حيث الاستمرارية.',
        back: 'الدعامة الفسيولوجية مؤقتة تعتمد على امتلاء الفجوة العصارية بالماء بالأسموزية، بينما الدعامة التركيبية دائمة تعتمد على ترسيب السليلوز واللجنين والكيوتين.',
        cardType: 'comparison',
      },
    ];
    const insertCard = db.prepare(`
      INSERT OR IGNORE INTO revision_cards (
        id, user_id, subject_name, lesson_title, front, back, card_type,
        interval_days, ease_factor, repetitions, next_review_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 2.5, 0, ?)
    `);
    for (const c of cards) {
      insertCard.run(c.id, demoStudentId, c.subjectName, c.lessonTitle, c.front, c.back, c.cardType, now);
    }

    // Seed starter study plan items
    const insertPlan = db.prepare(`
      INSERT OR IGNORE INTO study_plans (id, user_id, title, subject_name, scheduled_date, duration_minutes, completed, priority)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const today = now.slice(0, 10);
    insertPlan.run('plan_1', demoStudentId, 'مراجعة قاعدة لوشاتيليه وحل 10 مسائل Kc', 'الكيمياء', today, 45, 0, 'high');
    insertPlan.run('plan_2', demoStudentId, 'تطبيقات قانون أوم للدوائر المغلقة', 'الفيزياء', today, 40, 1, 'medium');
    insertPlan.run('plan_3', demoStudentId, 'مراجعة الدعامة في النبات بالخريطة الذهنية', 'الأحياء', today, 30, 0, 'normal');

    // Seed starter Mind Map
    const starterMap = {
      id: 'root_chem',
      label: 'الاتزان الكيميائي',
      category: 'root',
      explanation: 'حالة اتزان ديناميكي يتساوى فيها معدل التفاعل الطردي مع العكسي وتثبت التركيزات.',
      important: true,
      children: [
        {
          id: 'mm_types',
          label: 'أنواع التفاعلات',
          category: 'main',
          explanation: 'تنقسم التفاعلات الكيميائية حسب اتجاه السير إلى تفاعلات تامة وانعكاسية.',
          children: [
            {
              id: 'mm_complete',
              label: 'تفاعل تام',
              category: 'sub',
              explanation: 'يسير في اتجاه واحد لخروج غاز أو تكون راسب.',
              children: [],
            },
            {
              id: 'mm_rev',
              label: 'تفاعل انعكاسي',
              category: 'sub',
              explanation: 'يسير في الاتجاهين الطردي والعكسي داخل إناء مغلق.',
              children: [],
            },
          ],
        },
        {
          id: 'mm_kc',
          label: 'ثابت الاتزان Kc',
          category: 'law',
          explanation: 'Kc = [النواتج] / [المتفاعلات] ولا يكتب فيه الماء السائل أو المواد الصلبة.',
          important: true,
          children: [],
        },
        {
          id: 'mm_lech',
          label: 'قاعدة لوشاتيليه',
          category: 'main',
          explanation: 'ينزاح الاتزان في الاتجاه الذي يقلل أثر التغير في التركيز أو الضغط أو الحرارة.',
          important: true,
          children: [
            {
              id: 'mm_temp',
              label: 'درجة الحرارة',
              category: 'sub',
              explanation: 'العامل الوحيد الذي يغير قيمة Kc العددية.',
              children: [],
            },
            {
              id: 'mm_press',
              label: 'الضغط',
              category: 'sub',
              explanation: 'زيادة الضغط توجه التفاعل نحو عدد المولات الغازية الأقل.',
              children: [],
            },
          ],
        },
      ],
    };
    db.prepare(`
      INSERT OR IGNORE INTO mind_maps (id, user_id, title, source_type, source_id, root_json, updated_at)
      VALUES (?, ?, ?, 'lesson', 'les_chem_eq', ?, ?)
    `).run('map_demo_chem', demoStudentId, 'الاتزان الكيميائي وقاعدة لوشاتيليه', JSON.stringify(starterMap), now);

    // Seed welcome notification
    db.prepare(`
      INSERT OR IGNORE INTO notifications (id, user_id, title, body, is_read, created_at)
      VALUES (?, ?, ?, ?, 0, ?)
    `).run(
      'notif_1',
      demoStudentId,
      'أهلًا بك في NEXUS STUDY AI',
      'تم تجهيز منهج الصف الثالث الثانوي المصري وخطة مذاكرتك المبدئية.',
      now
    );
  }
}
