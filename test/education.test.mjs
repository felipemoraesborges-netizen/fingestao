import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { legacyWorlds, library, worlds } from '../src/learning/content/curriculum.ts';
import { parseStudyNumber } from '../src/learning/contracts.ts';
import { budget, business, cashFlow, creditCard, equivalentRates, fixedIncome, goals, householdSharing, incomeGap, inflation,
  installments, insurance, interest, portfolio, recurringSavings, reserve, unitPrice } from '../src/learning/content/caseModels.ts';
import { makeSnapshot, planStudy, studyCalendar } from '../server/learningEngine.ts';
import { createFixture, knownUsers, play, saveStudy, study } from './dbFixture.mjs';

const stagesOf = world => [...world.lessons, world.exam];
const questionsOf = stage => stage.steps.filter(step => step.kind !== 'note');
const clean = value => value.normalize('NFD').replace(/\p{Mark}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const days = 86_400_000;

test('20 mundos na ordem pedagógica, 200 fases, enunciados distintos e explicações completas', () => {
  assert.deepEqual(worlds.map(world => world.title), [
    'Introdução ao dinheiro', 'Receitas e despesas', 'Organização financeira', 'Orçamento', 'Consumo consciente', 'Economia',
    'Cartões de crédito', 'Juros', 'Dívidas', 'Negociação', 'Reserva de emergência', 'Metas', 'Inflação', 'Renda fixa',
    'Renda variável', 'Diversificação e riscos', 'Empreendedorismo', 'Planejamento familiar', 'Aposentadoria', 'Mestre das finanças',
  ]);
  const stages = worlds.flatMap(world => {
    assert.equal(world.lessons.length, 9, world.id);
    return stagesOf(world);
  });
  assert.equal(stages.length, 200);
  assert.equal(new Set(stages.map(stage => stage.id)).size, 200);
  const questions = stages.flatMap(stage => {
    assert.ok(stage.minutes >= 3 && stage.minutes <= 5, stage.id);
    assert.ok(stage.sessionSize >= 5 && stage.sessionSize <= 8, stage.id);
    assert.ok(questionsOf(stage).length >= 10, stage.id);
    return questionsOf(stage);
  });
  assert.equal(questions.length, 2229);
  assert.equal(new Set(questions.map(question => clean(question.prompt))).size, questions.length);
  const statements = questions.filter(question => question.id.endsWith('-afirmacao'))
    .map(question => clean(question.prompt.split('Avalie a afirmação: ')[1]));
  assert.equal(statements.length, 200);
  assert.equal(new Set(statements).size, statements.length);
  const calculations = questions.filter(question => question.kind === 'calculation')
    .map(question => clean(question.prompt.split('Dados da simulação: ')[1]));
  assert.equal(calculations.length, 1200);
  assert.equal(new Set(calculations).size, calculations.length);
  const kinds = new Set(questions.map(question => question.kind));
  for (const kind of ['choice', 'boolean', 'calculation', 'pairs', 'scenario', 'order', 'simulation']) assert.ok(kinds.has(kind), kind);
  for (const question of questions) {
    assert.ok(question.explanation.trim().length > 15, question.id);
    assert.ok(question.correct !== undefined, question.id);
    const options = 'options' in question ? question.options : question.kind === 'pairs' ? question.right : [];
    assert.equal(new Set(options.map(option => clean(option.text))).size, options.length, question.id);
    if (question.kind === 'calculation') assert.ok(Number.isSafeInteger(question.correct), question.id);
  }
  const bank = new Map(questions.map(question => [question.id, question]));
  for (const previous of legacyWorlds.flatMap(stagesOf).flatMap(questionsOf)) assert.deepEqual(bank.get(previous.id), previous);
  assert.doesNotMatch(JSON.stringify(library), /"correct"|"options"|"tags"/);
});

test('gabaritos das 17 famílias de exercícios com resultados calculados independentemente', () => {
  const cases = [
    [cashFlow, [24, 85, 37, 16], [109, 72, 53, 56, 43.53, 37]],
    [installments, [100, 28, 4, 8], [112, 8, 120, 20, 84, 23]],
    [reserve, [100, 160, 75, 5], [500, 340, 1, 310, 5, 550]],
    [interest, [1000, 10, 2, 5], [100, 200, 1205, 1210, 10, 215]],
    [inflation, [500, 10, 1500, 5], [550, 50, 1575, -4.55, 1650, 1100]],
    [portfolio, [100, 300, 20, -10], [25, 20, 270, -10, 390, -2.5]],
    [business, [10, 4, 90, 120], [6, 900, 360, 420, 20, 30]],
    [incomeGap, [100, 40, 30, 2], [70, 30, 200, 60, 70, 60]],
    [budget, [1000, 600, 250, 100], [850, 150, 50, 300, 60, 25]],
    [recurringSavings, [100, 70, 80, 4], [30, 400, 360, 40, 3, 120]],
    [goals, [1000, 220, 110, 6], [780, 880, -120, 130, 8, 22]],
    [creditCard, [1000, 800, 250, 170], [200, 370, 880, 120, 80, 50]],
    [fixedIncome, [1000, 10, 2, 15], [1210, 210, 1195, 195, 19.5, 1180]],
    [unitPrice, [18, 1.5, 28, 2], [12, 14, 2, 64, 3.5, 21]],
    [insurance, [1000, 150, 600, 80], [850, 600, 400, 480, 60, 850]],
    [householdSharing, [3000, 2000, 1800, 300], [900, 60, 1080, 120, 2100, 1050]],
    [equivalentRates, [1000, 0, 21, 6], [0, 1.6, 1000, 1210, 1100, -210]],
  ];
  for (const [model, numbers, expected] of cases) {
    const values = model.figures(numbers).map(([, value]) => Number(value.toFixed(2)));
    assert.deepEqual(values, expected, model.measures[0]);
  }
  assert.equal(parseStudyNumber(' -4,55 '), -4.55);
  assert.equal(parseStudyNumber('109.00'), 109);
  for (const invalid of ['', '1e3', '1.250,00', '4%','100,001', '−5']) assert.equal(parseStudyNumber(invalid), undefined, invalid);
});

test('revisão vence, corrige, avança intervalos e usa a mesma carteira da Loja', async t => {
  const db = await createFixture();
  t.after(() => db.close());
  const player = knownUsers.player;
  const pilot = worlds[0].lessons.find(lesson => lesson.id === 'dinheiro-pix');
  await db.query('insert into public.aprendizado_progresso(id,user_id,licao_id,estrelas,concluida_em) values ($1,$2,$3,2,now())',
    [randomUUID(), player, 'pp-primeira-meta']);

  let now = new Date('2026-11-28T14:00:00Z');
  let snapshot;
  const load = () => { const period = studyCalendar(now); return study(db, player, period.day, period.week); };
  async function act(action) {
    now = new Date(now.valueOf() + 1000);
    const data = await load();
    const batch = planStudy(data, { ...action, lessonId: pilot.id }, now);
    if (batch) assert.equal(await saveStudy(db, player, data, batch), true);
    snapshot = makeSnapshot(await load(), pilot.id, now);
  }
  const cursor = () => ({ sessionId: snapshot.active.sessionId, cursor: snapshot.active.cursor });
  const next = () => act({ action: 'next', ...cursor() });
  const submit = answer => act({ action: 'answer', answer, ...cursor() });
  const current = () => pilot.steps.find(step => step.id === snapshot.active.step.id);
  const submitCorrect = () => {
    const step = current();
    return submit(step.kind === 'calculation' ? step.correct / 100 : step.correct);
  };

  await act({ action: 'start', mode: 'normal' });
  await next();
  await submitCorrect();
  await next();
  const numericQuestion = snapshot.active.step.id;
  assert.equal(snapshot.active.step.kind, 'calculation');
  assert.equal('correct' in snapshot.active.step, false);
  await submit(110);
  assert.equal(snapshot.active.feedback.correct, false);
  assert.match(snapshot.active.feedback.correctAnswer, /109,00/);
  assert.equal(snapshot.active.length, 7);
  await next();
  while (!snapshot.active.done) {
    await submitCorrect();
    await next();
  }
  assert.equal(snapshot.active.score, 80);
  const balance = await play(db, player, 'state');
  assert.equal(balance.moedas, 17);
  assert.equal(makeSnapshot(await load(), undefined, now).curriculum.done, 2);

  now = new Date(now.valueOf() + days);
  assert.equal(makeSnapshot(await load(), undefined, now).reviews.find(item => item.lessonId === pilot.id).due, 1);
  await act({ action: 'start', mode: 'revisar' });
  assert.equal(snapshot.active.length, 1);
  assert.equal(snapshot.active.step.id, numericQuestion);
  await submitCorrect();
  const scheduled = async () => (await load()).respostas.find(point => point.pergunta_id === numericQuestion);
  assert.equal(Date.parse((await scheduled()).revisar_em), now.valueOf() + 3 * days);
  assert.equal(snapshot.reviews.find(item => item.lessonId === pilot.id).resumable, true);
  const finish = { action: 'next', ...cursor() };
  await act(finish);
  assert.equal((await play(db, player, 'state')).moedas, balance.moedas + 7);
  await act(finish);
  assert.equal((await play(db, player, 'state')).moedas, balance.moedas + 7);

  now = new Date(Date.parse((await scheduled()).revisar_em) + 1000);
  await act({ action: 'start', mode: 'revisar' });
  while (snapshot.active.step.id !== numericQuestion) {
    await submitCorrect();
    await next();
  }
  await submitCorrect();
  assert.equal(Date.parse((await scheduled()).revisar_em), now.valueOf() + 7 * days);
});

test('sessões antigas mantêm as perguntas e o acesso à trilha anterior', async t => {
  const db = await createFixture();
  t.after(() => db.close());
  const user = knownUsers.player;
  const now = new Date('2026-11-28T14:00:00Z');
  const { day, week } = studyCalendar(now);
  const lesson = legacyWorlds[4].lessons.find(item => item.id === 'div-cartao');
  const question = questionsOf(lesson)[0];
  const id = randomUUID();
  const oldSession = { id, mode: 'normal', queue: [question.id], index: 0, first: {}, feedback: null, done: false, passed: false, stars: 0, score: 0 };
  await db.query('insert into public.aprendizado_progresso(id,user_id,licao_id,tentativas,sessao) values ($1,$2,$3,1,$4::jsonb)',
    [randomUUID(), user, lesson.id, JSON.stringify(oldSession)]);
  await db.query(`INSERT INTO public.progresso_usuario(user_id,ultimo_mundo_id) VALUES ($1,'dividas-e-credito')
    ON CONFLICT (user_id) DO UPDATE SET ultimo_mundo_id=excluded.ultimo_mundo_id`, [user]);
  const data = await study(db, user, day, week);
  assert.equal(makeSnapshot(data, undefined, now).world.id, 'cartoes');
  assert.equal(makeSnapshot(data, undefined, now, 'dividas-e-credito').world.id, 'dividas-e-credito');
  const snapshot = makeSnapshot(data, lesson.id, now);
  assert.equal(snapshot.world.id, 'cartoes');
  assert.equal(snapshot.active.sessionId, id);
  assert.equal(snapshot.active.step.id, question.id);
  assert.equal(planStudy(data, { action: 'start', mode: 'normal', lessonId: lesson.id }, now), null);
  const batch = planStudy(data, { action: 'answer', lessonId: lesson.id, sessionId: id, cursor: 0, answer: question.correct }, now);
  assert.equal(batch.resposta.acertou, true);
  assert.equal(await saveStudy(db, user, data, batch), true);
  assert.throws(() => planStudy(data, { action: 'start', mode: 'normal', lessonId: worlds[19].lessons[3].id }, now), /anteriores/);
});
