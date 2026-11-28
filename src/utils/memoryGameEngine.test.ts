import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBlitzQuestions,
  buildClozeChallenge,
  buildFlipCards,
  buildStudyCoachPlaybook,
  calculateGameStars,
  evaluateMatch,
  getSubjectMemoryDeck,
} from './memoryGameEngine';

test('getSubjectMemoryDeck returns non-empty curriculum cards for every core subject', () => {
  const subjectIds = [
    'subj_eg12_chem',
    'subj_eg12_phys',
    'subj_eg12_bio',
    'subj_eg12_math',
    'subj_eg11_phys',
    'subj_eg10_chem',
  ];
  for (const id of subjectIds) {
    const deck = getSubjectMemoryDeck(id);
    assert.ok(deck.length >= 4, `Expected at least 4 memory cards for ${id}`);
  }
});

test('buildFlipCards produces paired term/meaning cards and evaluateMatch validates true pairs only', () => {
  const deck = getSubjectMemoryDeck('subj_eg12_chem');
  const cards = buildFlipCards(deck, 4, 123);
  assert.equal(cards.length, 8);

  const firstTerm = cards.find((c) => c.side === 'term')!;
  const matchingMeaning = cards.find((c) => c.pairId === firstTerm.pairId && c.side === 'meaning')!;
  const wrongMeaning = cards.find((c) => c.pairId !== firstTerm.pairId && c.side === 'meaning')!;

  assert.equal(evaluateMatch(firstTerm, matchingMeaning), true);
  assert.equal(evaluateMatch(firstTerm, wrongMeaning), false);
  assert.equal(evaluateMatch(firstTerm, firstTerm), false);
});

test('buildBlitzQuestions and buildClozeChallenge include the correct answer among options', () => {
  const deck = getSubjectMemoryDeck('subj_eg12_phys');
  const questions = buildBlitzQuestions(deck, 77);
  assert.equal(questions.length, deck.length);
  for (const q of questions) {
    assert.ok(q.options.includes(q.correctAnswer));
    assert.ok(q.options.length >= 2);
  }

  const cloze = buildClozeChallenge(deck[0], deck, 55);
  assert.ok(cloze.choices.includes(cloze.correctAnswer));
  assert.ok(cloze.beforeBlank.length > 0);
});

test('calculateGameStars awards 3 stars for >=85% accuracy and >=3 streak', () => {
  assert.equal(calculateGameStars(90, 4), 3);
  assert.equal(calculateGameStars(75, 2), 2);
  assert.equal(calculateGameStars(40, 1), 1);
});

test('buildStudyCoachPlaybook returns 3 actionable blocks summing to available time', () => {
  const playbook = buildStudyCoachPlaybook('cant_start', 60, 'الكيمياء');
  assert.equal(playbook.steps.length, 3);
  const total = playbook.steps.reduce((acc, s) => acc + s.durationMinutes, 0);
  assert.ok(total >= 50 && total <= 65);
});
