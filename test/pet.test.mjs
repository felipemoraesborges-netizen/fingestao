import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import draco from 'draco3dgltf';
import { bySpecies, evolution, petRules, shop, shopById, species } from '../src/learning/petCatalog.ts';
import { calculateBoost, maxPetXp, petLevel, petStage, teamSlots, virtualReward, xpToAdvance } from '../src/learning/petMath.ts';
import { petSnapshot, petStudyBonus, planPet } from '../server/petEngine.ts';
import { planStudy, studyCalendar } from '../server/learningEngine.ts';
import { createFixture, knownUsers, play, root, study } from './dbFixture.mjs';

const stamp = new Date('2026-11-28T17:00:00Z');
const player = knownUsers.player;
const hash = value => createHash('sha256').update(value).digest('hex');

async function load(db, user = player, request = null) {
  return (await db.query('select public.fin_pet_ler($1,$2,false) as value', [user, request])).rows[0].value;
}
async function save(db, original, command, batch) {
  return (await db.query('select public.fin_pet_salvar($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) as value',
    [player, original.revision, randomUUID(), command.request, command.type, batch.reference, batch.cost, batch.credit,
      batch.xp, batch.playerXp, JSON.stringify(batch.state), JSON.stringify(batch.details)])).rows[0].value;
}

test('FinShop tem recursos próprios, seis iniciais e evoluções com modelos navegáveis', async () => {
  assert.equal(species.length, 35);
  assert.equal(shop.length, 719);
  assert.equal(new Set(shop.map(item => item.id)).size, shop.length);
  assert.equal(new Set(shop.map(item => item.name)).size, shop.length);
  assert.ok(shop.filter(item => ['food','tonic','ascension'].includes(item.use)).length >= 50);
  assert.equal(species.filter(item => item.starter).length, 6);
  assert.ok(species.filter(item => item.starter).every(item => item.multiplier === 1));
  const cardHashes = await Promise.all(shop.map(async item => {
    const data = await readFile(new URL('public/finshop/' + item.id + '.webp', root));
    assert.equal(data.toString('ascii', 8, 12), 'WEBP', item.id);
    return hash(data);
  }));
  assert.equal(new Set(cardHashes).size, shop.length);
  for (const pet of species) {
    const file = await readFile(new URL('public/pet-modelos/' + pet.id + '.glb', root));
    assert.equal(file.toString('ascii', 0, 4), 'glTF');
    const json = JSON.parse(file.toString('utf8', 20, 20 + file.readUInt32LE(12)).trim());
    assert.ok(json.extensionsUsed.includes('KHR_draco_mesh_compression'), pet.id);
    assert.ok(json.animations.length >= 25, pet.id);
    assert.ok(json.nodes.filter(node => Number.isInteger(node.mesh)).length >= 10, pet.id);
    assert.ok(json.nodes.some(node => node.name === 'EncaixeCabeca'), pet.id);
    assert.ok(json.textures.length >= 1, pet.id);
    const stages = await Promise.all(Array.from({ length: 5 }, (_, index) =>
      readFile(new URL('public/finshop/pet-' + pet.id + '-e' + (index + 1) + '.webp', root))));
    assert.equal(new Set(stages.map(hash)).size, 5, pet.id);
  }
  const io = new NodeIO().registerExtensions([KHRDracoMeshCompression])
    .registerDependencies({ 'draco3d.decoder': await draco.createDecoderModule() });
  const decoded = await io.readBinary(await readFile(new URL('public/pet-modelos/finny.glb', root)));
  assert.ok(decoded.getRoot().listMeshes().every(mesh => mesh.listPrimitives().every(primitive =>
    primitive.getAttribute('POSITION').getCount() > 0)));
});

test('curva, faixas evolutivas, vagas, teto e saldo fracionário são determinísticos', () => {
  assert.equal(xpToAdvance(1), 50);
  assert.equal(xpToAdvance(10), 1119);
  assert.equal(petLevel(49), 1);
  assert.equal(petLevel(50), 2);
  const atLevel = level => Array.from({ length: level - 1 }, (_, index) => xpToAdvance(index + 1)).reduce((sum, entry) => sum + entry, 0);
  assert.deepEqual([1, 10, 25, 50, 100].map(level => petStage({ xp: atLevel(level), ascended: false })), [0, 1, 2, 3, 4]);
  assert.equal(petStage({ xp: maxPetXp, ascended: true }), 5);
  assert.deepEqual(evolution.map(stage => stage.factor), [1, 1.1, 1.25, 1.5, 2, 3]);
  assert.deepEqual([1, 14, 15, 30, 50, 75, 100].map(teamSlots), [1, 1, 2, 3, 4, 5, 6]);
  assert.deepEqual(virtualReward(1, 1.5, 0), { credit: 1, fraction: 5000 });
  assert.deepEqual(virtualReward(1, 1.5, 5000), { credit: 2, fraction: 0 });
  const state = { team: ['dragao-sol', 'kirin'], trophies: [0, 1, 2], pets: {
    'dragao-sol': { id: 'dragao-sol', xp: maxPetXp, ascended: true, equipment: { pescoco: 'colar-1' } },
    kirin: { id: 'kirin', xp: 0, ascended: false, equipment: {} },
  } };
  assert.equal(calculateBoost(state, stamp.valueOf()).total, 30);
  assert.ok(Math.abs(calculateBoost(state, stamp.valueOf()).secondary - .9) < .0001);
});

test('RLS, compra, consumo, treino, ascensão e estudo compartilham transações e saldo', async t => {
  const db = await createFixture();
  t.after(() => db.close());
  await db.query('insert into public.progresso_usuario(user_id,moedas) values ($1,700) on conflict (user_id) do update set moedas=700', [player]);
  const initial = await load(db);
  assert.equal(initial.balance, 700);
  assert.equal(initial.state, null);
  await db.exec('SET ROLE authenticated');
  await assert.rejects(load(db), { code: '42501' });
  await assert.rejects(db.query('SELECT * FROM public.pet_life_estado'), { code: '42501' });
  await db.exec('RESET ROLE; SET ROLE service_role');

  let date = stamp;
  async function act(input) {
    date = new Date(date.valueOf() + 10_000);
    const before = await load(db);
    const command = { ...input, request: randomUUID() };
    const plan = planPet(before, command, date);
    assert.equal(await save(db, before, command, plan), true, command.type);
    return { after: await load(db), before, command, plan };
  }

  let result = await act({ type: 'starter', item: 'cachorro', name: 'Luma' });
  assert.equal(petSnapshot(result.after, date.valueOf()).boost.total, 1);
  assert.equal(result.after.state.pets.cachorro.name, 'Luma');
  assert.equal(result.after.balance, 700);
  await assert.rejects(async () => planPet(result.after, { type: 'starter', item: 'gato', name: 'Yara', request: randomUUID() }, date), /uma vez/);

  result = await act({ type: 'buy', item: 'racao-1' });
  const bought = result.after;
  assert.equal(bought.state.pets.cachorro.xp, 0);
  assert.equal(bought.balance, 697);
  assert.equal((await play(db, player, 'state')).moedas, 697);
  assert.equal(await save(db, result.before, result.command, result.plan), true);
  assert.equal((await load(db)).balance, 697);
  assert.equal((await load(db, player, result.command.request)).acknowledged, true);
  const staleTry = { type: 'buy', item: 'racao-2', request: randomUUID() };
  assert.equal(await save(db, result.before, staleTry, planPet(result.before, staleTry, date)), false);
  assert.equal((await load(db)).state.inventory['racao-2'], undefined);

  result = await act({ type: 'use', pet: 'cachorro', item: 'racao-1' });
  assert.equal(result.after.state.inventory['racao-1'], undefined);
  assert.equal(result.after.state.pets.cachorro.xp, Math.round(shopById.get('racao-1').xp * 1.15));
  assert.equal(result.after.state.pets.cachorro.invested, 3);
  assert.equal(await save(db, result.before, result.command, result.plan), true);
  assert.equal((await load(db)).state.pets.cachorro.xp, result.after.state.pets.cachorro.xp);
  assert.throws(() => planPet(result.after, { type: 'use', pet: 'cachorro', item: 'racao-1', request: randomUUID() }, date), /inventário/);

  result = await act({ type: 'care', pet: 'cachorro', action: 'bath' });
  assert.equal(result.after.state.pets.cachorro.needs.higiene, 100);
  const sameMoment = () => planPet(result.after, { type: 'care', pet: 'cachorro', action: 'bath', request: randomUUID() }, date);
  assert.throws(sameMoment, /Aguarde/);
  await act({ type: 'vacation', value: true });
  const beforeVacation = await load(db);
  assert.deepEqual(petSnapshot(beforeVacation, date.valueOf() + 21 * 86_400_000).state.pets.cachorro.needs,
    beforeVacation.state.pets.cachorro.needs);
  await act({ type: 'vacation', value: false });

  result = await act({ type: 'train', pet: 'cachorro', course: 'basico' });
  assert.throws(() => planPet(result.after, { type: 'finish', pet: 'cachorro', request: randomUUID() }, date), /terminou/);
  date = new Date(date.valueOf() + 35_000);
  result = await act({ type: 'finish', pet: 'cachorro' });
  assert.equal(result.after.state.pets.cachorro.trained, 1);
  assert.ok(petLevel(result.after.state.pets.cachorro.xp) > 1);

  await act({ type: 'buy', item: 'colar-1' });
  result = await act({ type: 'equip', pet: 'cachorro', item: 'colar-1', slot: 'pescoco' });
  assert.ok(petSnapshot(result.after, date.valueOf()).boost.total > 1);
  await act({ type: 'buy', item: 'cama-1' });
  result = await act({ type: 'place', item: 'cama-1', row: 1, col: 2 });
  assert.deepEqual(result.after.state.home.objects['cama-1'], { row: 1, col: 2 });
  assert.throws(() => planPet(result.after, { type: 'place', item: 'cama-1', row: 0, col: 0, request: randomUUID() }, date), /espaço livre/);

  const learning = await load(db);
  const calendar = studyCalendar(date);
  const learningContext = await study(db, player, calendar.day, calendar.week);
  const batch = planStudy(learningContext, { action: 'start', lessonId: 'pp-dinheiro', mode: 'normal' }, date);
  batch.eventos.push({ id: randomUUID(), chave_evento: 'etapa:teste-boost', tipo: 'etapa', xp: 5, moedas_ganhas: 0, anuncia: false });
  const bonus = petStudyBonus(learning, batch, date.valueOf());
  assert.ok(bonus);
  assert.equal(bonus.trace[0].base, 1);
  assert.equal(bonus.trace[0].boost.total, 1.02);
  const args = [player, learningContext.perfil.aprendizado_revisao, randomUUID(), JSON.stringify(batch), learning.revision, randomUUID(),
    JSON.stringify(bonus.state), JSON.stringify(bonus.trace)];
  const apply = () => db.query('select public.fin_pet_aprendizado_salvar($1,$2,$3,$4,$5,$6,$7,$8) as value', args);
  assert.equal((await apply()).rows[0].value, true);
  assert.equal((await apply()).rows[0].value, false);
  const boosted = await load(db);
  assert.equal(boosted.balance, learning.balance + 1);
  assert.equal(boosted.state.fraction, 200);
  assert.equal(boosted.journal.filter(row => row.referencia === 'etapa:teste-boost').length, 1);

  const staged = boosted.state;
  staged.pets.cachorro.xp = maxPetXp;
  staged.pets.cachorro.bond = 85;
  staged.pets.cachorro.trained = 12;
  staged.inventory['ascensao-1'] = 1;
  await db.query('update public.pet_life_estado set dados=$2 where user_id=$1', [player, JSON.stringify(staged)]);
  for (let index = 0; index < petRules.ascensionWorlds; index++) {
    await db.query("insert into public.eventos_jogo(id,user_id,chave_evento,tipo) values ($1,$2,$3,'prova')", [randomUUID(), player, 'world-' + index]);
  }
  result = await act({ type: 'ascend', pet: 'cachorro', item: 'ascensao-1' });
  assert.equal(result.after.state.pets.cachorro.ascended, true);
  assert.equal(result.after.state.pets.cachorro.xp, maxPetXp);
  assert.equal(result.after.balance, boosted.balance - petRules.ascensionCost);
  assert.equal(result.after.state.inventory['ascensao-1'], undefined);
  assert.equal(petSnapshot(result.after, date.valueOf()).boost.total, 3.06);
  assert.equal(bySpecies.get(result.after.state.team[0]).name, 'Cachorro');
  const neighbor = await load(db, knownUsers.neighbor);
  assert.equal(neighbor.state, null);
  assert.notEqual(neighbor.balance, result.after.balance);
});
