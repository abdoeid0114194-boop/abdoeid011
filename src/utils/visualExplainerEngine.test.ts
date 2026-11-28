import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildVisualExplanationSpec,
  detectFormulaInText,
  detectVisualTopicDomain,
  extractVisualHighlights,
} from './visualExplainerEngine';

test('detectVisualTopicDomain identifies chemistry, physics, biology, math, and coaching accurately', () => {
  assert.equal(
    detectVisualTopicDomain({ text: 'اشرح قاعدة لوشاتيليه في الاتزان الكيميائي' }),
    'chemistry'
  );
  assert.equal(
    detectVisualTopicDomain({ text: 'احسب شدة التيار من قانون أوم للدوائر المغلقة' }),
    'physics'
  );
  assert.equal(
    detectVisualTopicDomain({ text: 'ما الفرق بين الدعامة الفسيولوجية والدعامة التركيبية في النبات؟' }),
    'biology'
  );
  assert.equal(
    detectVisualTopicDomain({ text: 'كيف نحسب المشتقة الأولى وميل المماس للمنحنى في التفاضل؟' }),
    'math'
  );
  assert.equal(
    detectVisualTopicDomain({ text: 'عندي تشتت ومش عارف أبدأ مذاكرة', isCoaching: true }),
    'coaching'
  );
});

test('buildVisualExplanationSpec produces matching illustration asset, diagram type, formula, and highlights', () => {
  const chemSpec = buildVisualExplanationSpec({
    query: 'الاتزان الكيميائي',
    subjectName: 'الكيمياء',
    lessonTitle: 'الاتزان الكيميائي وقاعدة لوشاتيليه',
    text: '1. التفاعل الانعكاسي يصل إلى حالة اتزان ديناميكي.\n2. العلاقة Kc = [Products]/[Reactants] عند ثبوت درجة الحرارة.',
  });

  assert.equal(chemSpec.diagramType, 'equilibrium_scales');
  assert.match(chemSpec.imageSrc, /chem_equilibrium_visual/);
  assert.ok(chemSpec.highlights.length >= 2);
  assert.ok(chemSpec.formula?.includes('Kc ='));

  const physSpec = buildVisualExplanationSpec({
    query: 'قانون أوم',
    subjectName: 'الفيزياء',
    text: 'القوة الدافعة الكهربائية تساوي V_B = I * (R + r) في الدائرة المغلقة.',
  });
  assert.equal(physSpec.diagramType, 'electric_circuit');
  assert.match(physSpec.imageSrc, /physics_circuit_visual/);
  assert.ok(physSpec.formula?.includes('V_B ='));
});

test('extractVisualHighlights and detectFormulaInText handle unstructured Arabic paragraphs cleanly', () => {
  const highlights = extractVisualHighlights(
    'الخاصية الاسموزية تنقل الماء إلى الفجوة العصارية. يؤدي امتلاء الفجوة إلى ضغط على الجدار الخلوي. السليلوز واللجنين يكسبان النبات صلابة دائمة.',
    3
  );
  assert.equal(highlights.length, 3);
  assert.equal(detectFormulaInText('باستخدام العلاقة I = V / R نحصل على التيار'), 'I = V / R');
});
