import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLessonGoalsFromDetail,
  calculateGoalsCompletionPct,
  evaluateRecitation,
  extractRecitationKeywords,
} from './studyGoalsEngine';
import type { LessonDetail } from '../types';

const sampleLesson: LessonDetail = {
  id: 'les_phys_ohm',
  subjectId: 'subj_eg12_phys',
  unitTitleAr: 'الفصل الأول: التيار الكهربي',
  unitTitleEn: 'Chapter 1: Electric Current',
  titleAr: 'قانون أوم للدوائر المغلقة',
  titleEn: 'Ohm Law for Closed Circuits',
  sourceBook: 'كتاب الفيزياء - الصف الثالث الثانوي',
  curriculumYear: '2025-2026',
  pageRange: 'ص 12 - 28',
  difficulty: 'متوسط',
  objectives: ['حساب شدة التيار الكلي في دائرة مغلقة', 'تفسير الهبوط في الجهد داخل البطارية'],
  keyConcepts: ['القوة الدافعة الكهربية', 'المقاومة الداخلية'],
  definitions: [
    {
      term: 'القوة الدافعة الكهربية VB',
      definition: 'الشغل الكلي المبذول لنقل كمية كهربية مقدارها 1 كولوم داخل وخارج المصدر الكهربي',
      page: 14,
    },
  ],
  laws: [
    {
      title: 'قانون أوم للدائرة المغلقة',
      formula: 'I = VB / (R + r)',
      explanation: 'تتناسب شدة التيار الكلي طرديًا مع القوة الدافعة الكهربية وعكسيًا مع مجموع المقاومتين الخارجية والداخلية.',
      page: 15,
    },
  ],
  examples: [
    {
      title: 'حساب التيار وفرق الجهد',
      problem: 'بطارية VB=12V ومقاومة داخلية 1 أوم متصلة بمقاومة 5 أوم.',
      solution: 'I = 12 / (5 + 1) = 2A',
    },
  ],
  sections: [
    {
      id: 'sec1',
      heading: 'مفهوم الدائرة المغلقة',
      content: 'فرق الجهد بين طرفي البطارية يساوي VB - I*r عند مرور تيار.',
      pageNumber: 14,
    },
  ],
};

test('extractRecitationKeywords strips Arabic stop words and normalizes forms', () => {
  const words = extractRecitationKeywords('الشُّغْلُ الكلي المبذول في نقل كمية كهربية إلى المصدر');
  assert.ok(words.includes('الشغل'));
  assert.ok(words.includes('الكلي'));
  assert.ok(!words.includes('في'));
  assert.ok(!words.includes('إلى'));
});

test('evaluateRecitation passes strong recall and identifies missed keywords on partial answers', () => {
  const strong = evaluateRecitation({
    studentAnswer: 'هو الشغل الكلي المبذول لنقل 1 كولوم داخل وخارج المصدر الكهربي',
    expectedText: sampleLesson.definitions[0].definition,
  });
  assert.equal(strong.passed, true);
  assert.ok(strong.score >= 70);

  const weak = evaluateRecitation({
    studentAnswer: 'هو الشغل فقط',
    expectedText: sampleLesson.definitions[0].definition,
  });
  assert.equal(weak.passed, false);
  assert.ok(weak.missedKeywords.length > 0);
});

test('evaluateRecitation credits formula tokens when reciting a physical law', () => {
  const lawCheck = evaluateRecitation({
    studentAnswer: 'شدة التيار الكلي تساوي القوة الدافعة على مجموع المقاومة الخارجية والداخلية I = VB / (R + r)',
    expectedText: sampleLesson.laws[0].explanation,
    expectedFormula: sampleLesson.laws[0].formula,
  });
  assert.equal(lawCheck.passed, true);
  assert.ok(lawCheck.score >= 60);
});

test('buildLessonGoalsFromDetail populates all 4 study goal pillars and computes mastery %', () => {
  const blueprint = buildLessonGoalsFromDetail(sampleLesson, 'الفيزياء');
  assert.equal(blueprint.whatToDo.length, 4);
  assert.ok(blueprint.whatToKnow.length >= 2);
  assert.equal(blueprint.whatToMemorize.length, 2);
  assert.ok(blueprint.whatToDoSkills.length >= 2);

  const pct = calculateGoalsCompletionPct({
    checkedCount: 3,
    totalChecklist: 6,
    recitedCount: 1,
    totalRecitable: 2,
  });
  assert.equal(pct, 50);
});
