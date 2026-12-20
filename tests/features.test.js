import test from 'node:test';
import assert from 'node:assert/strict';
import { parseReminder, dueReminders, greetingFor } from '../src/lib/events.js';
import { rpsOutcome, guessOutcome, pickWyr, randomRps } from '../src/lib/games.js';
import { ROOMS, ACHIEVEMENTS } from '../src/lib/progress.js';

const NOW = new Date(2026, 11, 20, 10, 0, 0);

test('reminders: relative English', () => {
  const r = parseReminder('remind me to call mom in 10 minutes', NOW);
  assert.equal(r.at - NOW.getTime(), 10 * 60_000);
  assert.match(r.text, /call mom/);
});
test('reminders: hours and Arabic', () => {
  assert.equal(parseReminder('remind me to stretch in 2 hours', NOW).at - NOW.getTime(), 2 * 3_600_000);
  assert.equal(parseReminder('ذكرني اشرب مياه بعد ساعة', NOW).at - NOW.getTime(), 3_600_000);
  assert.equal(parseReminder('فكرني بعد نص ساعة', NOW).at - NOW.getTime(), 30 * 60_000);
  assert.equal(parseReminder('ذكرني بعد ١٥ دقيقة', NOW).at - NOW.getTime(), 15 * 60_000);
});
test('reminders: clock time rolls to tomorrow when already passed', () => {
  const later = parseReminder('remind me at 5pm to eat', NOW);
  assert.equal(new Date(later.at).getHours(), 17);
  assert.equal(new Date(later.at).getDate(), 20);
  const next = parseReminder('remind me at 9am to eat', NOW);
  assert.equal(new Date(next.at).getDate(), 21);
});
test('reminders: ignores normal chat and absurd times', () => {
  assert.equal(parseReminder('hello there', NOW), null);
  assert.equal(parseReminder('remind me in 500 hours', NOW), null);
  assert.equal(parseReminder('remind me later', NOW), null);
});
test('reminders: due filter', () => {
  const list = [{ id: 'a', at: 100 }, { id: 'b', at: 999 }];
  assert.deepEqual(dueReminders(list, 500).map((r) => r.id), ['a']);
});
test('greeting depends on hour and streak', () => {
  assert.match(greetingFor(8, { name: 'M', lang: 'en', streak: 1 }), /Good morning/);
  assert.match(greetingFor(20, { name: 'M', lang: 'en', streak: 4 }), /4 days/);
  assert.match(greetingFor(8, { name: 'M', lang: 'ar', streak: 0 }), /صباح/);
});

test('games: rock paper scissors rules', () => {
  assert.equal(rpsOutcome('rock', 'scissors'), 'win');
  assert.equal(rpsOutcome('rock', 'paper'), 'lose');
  assert.equal(rpsOutcome('paper', 'paper'), 'draw');
  assert.ok(['rock', 'paper', 'scissors'].includes(randomRps()));
});
test('games: guess + would-you-rather data', () => {
  assert.equal(guessOutcome(5, 5), 'win');
  assert.equal(guessOutcome(3, 5), 'low');
  assert.equal(guessOutcome(9, 5), 'high');
  const q = pickWyr(); assert.equal(q.en.length, 2); assert.equal(q.ar.length, 2);
});
test('progress: rooms unlock in order and new achievements work', () => {
  assert.ok(ROOMS.every((r, i) => i === 0 || r.level > ROOMS[i - 1].level));
  const player = ACHIEVEMENTS.find((a) => a.id === 'player');
  assert.equal(player.test({ games: 5 }), true);
  assert.equal(player.test({ games: 4 }), false);
});
