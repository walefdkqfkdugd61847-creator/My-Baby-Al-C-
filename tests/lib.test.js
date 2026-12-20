import test from 'node:test';
import assert from 'node:assert/strict';
import { extractEvents, dueFollowUps, dayKey } from '../src/lib/events.js';
import { classifyEmotion, makeSmoother } from '../src/lib/emotion.js';
import { pickVoice, cleanForSpeech, chunkSentences } from '../src/lib/voice.js';
import { tickStreak, EMPTY_STATS, ACHIEVEMENTS } from '../src/lib/progress.js';
import { pickClip, normClipName } from '../src/lib/clipMap.js';

const NOW = new Date(2026, 11, 20, 10, 0); // Sun 20 Dec 2026

test('events: English plan tomorrow', () => {
  const [e] = extractEvents('I have an exam tomorrow', NOW);
  assert.equal(e.due, '2026-12-21');
});
test('events: Arabic plan', () => {
  const [e] = extractEvents('عندي امتحان بكرة', NOW);
  assert.equal(e.due, '2026-12-21');
});
test('events: ignores chit-chat and plans without a date', () => {
  assert.equal(extractEvents('what is an exam?', NOW).length, 0);
  assert.equal(extractEvents('I have an exam', NOW).length, 0);
});
test('events: weekday resolves to the next one', () => {
  const [e] = extractEvents('my interview is on friday', NOW);
  assert.equal(e.due, '2026-12-25');
});
test('events: follow-up only when due and not asked', () => {
  const ev = [{ id: 'a', due: '2026-12-20', asked: false }, { id: 'b', due: '2026-12-22', asked: false }, { id: 'c', due: '2026-12-19', asked: true }];
  assert.deepEqual(dueFollowUps(ev, NOW).map((e) => e.id), ['a']);
});

test('emotion: smile is happy, frown is sad, nothing is neutral', () => {
  const c = (o) => Object.entries(o).map(([categoryName, score]) => ({ categoryName, score }));
  assert.equal(classifyEmotion(c({ mouthSmileLeft: 0.8, mouthSmileRight: 0.7 })).emotion, 'happy');
  assert.equal(classifyEmotion(c({ mouthFrownLeft: 0.6, mouthFrownRight: 0.6, browInnerUp: 0.4 })).emotion, 'sad');
  assert.equal(classifyEmotion(c({ jawOpen: 0.7, eyeWideLeft: 0.6, eyeWideRight: 0.6 })).emotion, 'surprised');
  assert.equal(classifyEmotion(c({ mouthSmileLeft: 0.05 })).emotion, 'neutral');
  assert.equal(classifyEmotion([]).emotion, 'neutral');
});
test('emotion: smoother needs a stable majority', () => {
  const s = makeSmoother(5);
  assert.equal(s('sad'), null);
  s('sad');
  assert.equal(s('sad'), 'sad');
  assert.notEqual(s('happy'), 'happy');
});

test('voice: prefers natural voices and the right language', () => {
  const V = [{ name: 'Microsoft David', lang: 'en-US', localService: true }, { name: 'Microsoft Aria Online (Natural)', lang: 'en-US', localService: false }, { name: 'Microsoft Salma Online (Natural)', lang: 'ar-EG', localService: false }];
  assert.match(pickVoice(V, 'en').name, /Aria/);
  assert.match(pickVoice(V, 'ar').name, /Salma/);
  assert.equal(pickVoice(V, 'fr'), null);
});
test('voice: text cleanup and chunking', () => {
  assert.equal(cleanForSpeech('*hugs* Hi 💜 https://a.b'), 'Hi');
  assert.deepEqual(chunkSentences('Hi! How are you?'), ['Hi!', 'How are you?']);
});

test('progress: streak continues, resets and ignores same day', () => {
  const d1 = new Date(2026, 11, 19, 9), d2 = new Date(2026, 11, 20, 9), d4 = new Date(2026, 11, 23, 9);
  let s = tickStreak(EMPTY_STATS, d1);
  assert.equal(s.streak, 1);
  assert.equal(tickStreak(s, d1), s);
  s = tickStreak(s, d2); assert.equal(s.streak, 2);
  s = tickStreak(s, d4); assert.equal(s.streak, 1); assert.equal(s.best, 2);
  assert.ok(ACHIEVEMENTS.every((a) => typeof a.test === 'function'));
});

test('clips: maps names, case/underscore-insensitive', () => {
  const list = ['Idle', 'Kick_Spin', 'Greeting'].map((n) => ({ norm: normClipName(n), clip: { name: n } }));
  assert.equal(pickClip(list, 'idle').name, 'Idle');
  assert.equal(pickClip(list, 'greet').name, 'Greeting');
  assert.equal(pickClip(list, 'dance').name, 'Kick_Spin');
  assert.equal(pickClip(list, 'pray'), null);
});
