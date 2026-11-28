import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeArabicText,
  chunkDocumentPages,
  searchGroundedChunks,
  gradeExamSubmission,
  calculateNextReview,
  countMindMapNodes,
  flattenMindMapToOutline,
  validateMindMapLinks,
  filterCurriculumLessons,
  computeUnderstandingLevel,
} from './studyMath';
import type { ExamQuestion, LessonSummary, MindMapNodeData } from '../types';

test('normalizeArabicText strips diacritics and normalizes alef/teh marbuta', () => {
  const raw = 'الاتِّزَانُ الكِيمْيَائِيُّ وَقَاعِدَةُ لُوشَاتِيلِيه';
  const norm = normalizeArabicText(raw);
  assert.equal(norm.includes('الاتزان'), true);
  assert.equal(norm.includes('الكيميائي'), true);
  assert.equal(norm.includes('وقاعده'), true);
});

test('chunkDocumentPages splits long pages while preserving page numbers', () => {
  const longText = Array.from({ length: 40 }, (_, i) => `كلمة${i}`).join(' ');
  const chunks = chunkDocumentPages(
    [
      { pageNumber: 1, text: longText },
      { pageNumber: 2, text: 'محتوى الصفحة الثانية' },
    ],
    100
  );
  assert.ok(chunks.length >= 3);
  assert.equal(chunks[0].pageNumber, 1);
  assert.equal(chunks[chunks.length - 1].pageNumber, 2);
});

test('searchGroundedChunks ranks relevant curriculum chunks highest', () => {
  const results = searchGroundedChunks('قانون نيوتن الثاني والتسارع', [
    { id: 'c1', sourceTitle: 'الكيمياء - الاتزان الكيميائي', pageNumber: 12, text: 'تفاعل انعكاسي ومعدل التفاعل الطردي والعكسي' },
    { id: 'c2', sourceTitle: 'الفيزياء - قانون نيوتن الثاني', pageNumber: 45, text: 'القوة المحصلة تساوي الكتلة مضروبة في التسارع' },
  ]);
  assert.equal(results.length, 1);
  assert.equal(results[0].id, 'c2');
});

test('gradeExamSubmission computes exact score and detects weak topics', () => {
  const questions: ExamQuestion[] = [
    {
      id: 'q1',
      type: 'mcq',
      topic: 'قانون نيوتن الثاني',
      prompt: 'ما وحدة القوة؟',
      options: ['نيوتن', 'جول', 'واط'],
      correctAnswer: 'نيوتن',
      explanationRight: 'النيوتن وحدة قياس القوة.',
      explanationWrong: { جول: 'الجول للطاقة.', واط: 'الواط للقدرة.' },
    },
    {
      id: 'q2',
      type: 'true_false',
      topic: 'قاعدة لوشاتيليه',
      prompt: 'زيادة التركيز تدفع التفاعل في الاتجاه الطردي إذا أضيف متفاعل.',
      options: ['صح', 'خطأ'],
      correctAnswer: 'صح',
      explanationRight: 'وفق قاعدة لوشاتيليه يزاح الاتزان لتقليل الزيادة.',
      explanationWrong: { خطأ: 'العبارة صحيحة علميًا.' },
    },
  ];

  const graded = gradeExamSubmission(questions, { q1: 'نيوتن', q2: 'خطأ' });
  assert.equal(graded.score, 1);
  assert.equal(graded.total, 2);
  assert.equal(graded.percentage, 50);
  assert.deepEqual(graded.weakTopics, ['قاعدة لوشاتيليه']);
});

test('calculateNextReview resets interval on hard rating and grows on easy rating', () => {
  const fixedNow = new Date('2026-11-27T00:00:00.000Z');
  const reset = calculateNextReview({ intervalDays: 6, easeFactor: 2.5, repetitions: 3 }, 1, fixedNow);
  assert.equal(reset.intervalDays, 1);
  assert.equal(reset.repetitions, 0);

  const easy = calculateNextReview({ intervalDays: 4, easeFactor: 2.5, repetitions: 2 }, 4, fixedNow);
  assert.ok(easy.intervalDays >= 10);
  assert.equal(easy.repetitions, 3);
});

test('mind map helpers count nodes, flatten hierarchy, and validate cross-links', () => {
  const root: MindMapNodeData = {
    id: 'root',
    label: 'الاتزان الكيميائي',
    category: 'root',
    explanation: 'موضوع رئيسي',
    children: [
      {
        id: 'b1',
        label: 'العوامل المؤثرة',
        category: 'main',
        explanation: 'الحرارة والتركيز والضغط',
        children: [
          {
            id: 'b1a',
            label: 'درجة الحرارة',
            category: 'sub',
            explanation: 'تغير قيمة Kc',
            children: [],
          },
        ],
      },
    ],
  };

  assert.equal(countMindMapNodes(root), 3);
  const flat = flattenMindMapToOutline(root);
  assert.equal(flat.length, 3);
  assert.equal(flat[2].depth, 2);

  const valid = validateMindMapLinks(root, [
    { id: 'l1', fromId: 'b1', toId: 'b1a', label: 'يشمل' },
    { id: 'l2', fromId: 'b1', toId: 'b1', label: 'ذاتي غير مسموح' },
    { id: 'l3', fromId: 'b1', toId: 'missing', label: 'عقدة غير موجودة' },
    { id: 'l4', fromId: 'b1', toId: 'b1a', label: 'مكرر' },
  ]);
  assert.equal(valid.length, 1);
  assert.equal(valid[0].id, 'l1');
});

test('filterCurriculumLessons supports Arabic normalization search and semester filter', () => {
  const sample: LessonSummary[] = [
    {
      id: 'l1',
      subjectId: 's1',
      semester: 'الفصل الأول',
      unitTitleAr: 'الباب الثالث',
      unitTitleEn: 'Unit 3',
      titleAr: 'الاتزان الكيميائي وقاعدة لوشاتيليه',
      titleEn: 'Chemical Equilibrium',
      sourceBook: 'كتاب الكيمياء',
      curriculumYear: '2025/2026',
      pageRange: '1-10',
      difficulty: 'متوسط',
    },
    {
      id: 'l2',
      subjectId: 's2',
      semester: 'الفصل الثاني',
      unitTitleAr: 'الكهربية',
      unitTitleEn: 'Electricity',
      titleAr: 'قانون أوم',
      titleEn: 'Ohm Law',
      sourceBook: 'كتاب الفيزياء',
      curriculumYear: '2025/2026',
      pageRange: '11-20',
      difficulty: 'متقدم',
    },
  ];
  const bySearch = filterCurriculumLessons(sample, { query: 'لوشاتيليه' });
  assert.equal(bySearch.length, 1);
  assert.equal(bySearch[0].id, 'l1');

  const bySemester = filterCurriculumLessons(sample, { semester: 'الفصل الثاني' });
  assert.equal(bySemester.length, 1);
  assert.equal(bySemester[0].id, 'l2');
});

test('computeUnderstandingLevel reflects completed lessons and exam scores', () => {
  assert.equal(computeUnderstandingLevel({ completedLessonsCount: 0, examsTaken: 0, avgExamScore: 0 }), 'مبتدئ');
  assert.equal(computeUnderstandingLevel({ completedLessonsCount: 1, examsTaken: 0, avgExamScore: 0 }), 'متنامي');
  assert.equal(computeUnderstandingLevel({ completedLessonsCount: 2, examsTaken: 1, avgExamScore: 75 }), 'جيد');
  assert.equal(computeUnderstandingLevel({ completedLessonsCount: 3, examsTaken: 2, avgExamScore: 90 }), 'متقدم');
});
