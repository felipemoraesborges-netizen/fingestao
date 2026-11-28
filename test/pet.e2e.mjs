import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { createFixture, knownUsers } from './dbFixture.mjs';
import { startBrowserFixture } from './browserFixture.mjs';
import { xpToAdvance } from '../src/learning/petMath.ts';

test('Pet Life 3D, dinheiro virtual, FinShop e casa no Chrome móvel', async t => {
  const db = await createFixture();
  t.after(() => db.close());
  const player = knownUsers.player;
  await db.query("INSERT INTO public.categories(id,user_id,name,type) VALUES ($1,$2,'Mercado','expense')", [randomUUID(), player]);
  await db.query(`INSERT INTO public.progresso_usuario (user_id,moedas,modo_escolhido_em) VALUES ($1,160,now())
    ON CONFLICT (user_id) DO UPDATE SET moedas=160,modo_escolhido_em=now()`, [player]);
  const fixture = await startBrowserFixture(db);
  t.after(fixture.close);
  Object.assign(process.env, { SUPABASE_URL: fixture.endpoint, SUPABASE_SECRET_KEY: fixture.serverKey,
    VITE_SUPABASE_URL: fixture.endpoint, VITE_SUPABASE_ANON_KEY: 'chave-publica-do-teste', FINGESTAO_SUPABASE_EDGE: '0' });
  const vite = await createServer({ server: { host: '127.0.0.1', port: 0 } });
  await vite.listen();
  t.after(() => vite.close());
  const app = 'http://127.0.0.1:' + vite.httpServer.address().port;
  const browser = await chromium.launch({ executablePath: process.env.FINGESTAO_CHROME_PATH,
    headless: true, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--enable-webgl'] });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  page.setDefaultTimeout(20_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => [app, fixture.endpoint].some(host => route.request().url().startsWith(host + '/')) ? route.continue() : route.abort());
  await page.addInitScript(({ session, endpoint }) => {
    localStorage.setItem('fingestao_supabase_url', endpoint);
    localStorage.setItem('fingestao_supabase_anon_key', 'chave-publica-do-teste');
    localStorage.setItem('sb-127-auth-token', JSON.stringify(session));
  }, { session: fixture.session, endpoint: fixture.endpoint });
  const button = name => page.getByRole('button', { name, exact: true });
  const click = name => button(name).click();
  const heading = name => page.getByRole('heading', { name, exact: true }).waitFor();
  const account = async () => (await db.query('SELECT public.fin_pet_ler($1) as value', [player])).rows[0].value;

  const unsigned = await fetch(app + '/api/aprendizado', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'pet', command: { type: 'state' } }) });
  assert.equal(unsigned.status, 401);
  await page.goto(app + '/jogo/pet-life');
  try { await heading('Adote seu primeiro companheiro'); }
  catch (error) {
    throw new Error('Pet Life não carregou em ' + page.url() + '\n' + (await page.locator('body').innerText()).slice(0, 1600) +
      '\n' + JSON.stringify({ errors, fixture: fixture.exceptions }), { cause: error });
  }
  await click('Cachorro');
  const canvas = page.locator('canvas');
  await canvas.waitFor();
  await page.waitForFunction(() => document.querySelector('canvas')?.getContext('webgl2')?.drawingBufferWidth > 200);
  await click('Girar à direita');
  await click('Aproximar câmera');
  await page.getByLabel('Visualizar evolução').selectOption('5');
  const exportReady = page.waitForEvent('download');
  await click('Baixar modelo GLB');
  assert.equal((await exportReady).suggestedFilename(), 'cachorro-6.glb');
  await page.getByLabel('Visualizar evolução').selectOption('0');
  await page.getByLabel('Nome do pet').fill('Luma');
  await click('Adotar gratuitamente');
  await heading('Interagir com Luma');
  await click('Acariciar');
  await page.getByText('Cuidado registrado.', { exact: true }).waitFor();
  assert.equal((await account()).state.pets.cachorro.xp, 5);

  await click('Aprender');
  await heading('Introdução ao dinheiro');
  await click('Começar');
  await click('Continuar');
  await page.getByRole('radio', { name: 'Comparar o valor de compras', exact: true }).check();
  await click('Verificar resposta');
  await page.getByText('1 base × 1 · +1 FinCoins', { exact: true }).waitFor();
  assert.equal((await account()).balance, 161);

  const buy = async (name, cost) => {
    await page.getByRole('searchbox', { name: 'Procurar' }).fill(name);
    const tile = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name, exact: true }) });
    await tile.getByRole('button', { name: 'Ver produto' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Confirmar compra · ' + cost + ' FinCoins' }).click();
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
  };
  await click('FinShop');
  await heading('FinShop');
  await buy('Ração crocante de Ipê', 3);
  const purchased = await account();
  assert.equal(purchased.state.inventory['racao-1'], 1);
  const beforeEvolution = structuredClone(purchased.state);
  beforeEvolution.pets.cachorro.xp = Array.from({ length: 9 }, (_, index) => xpToAdvance(index + 1)).reduce((sum, value) => sum + value, 0) - 1;
  await db.query('update public.pet_life_estado set dados=$2 where user_id=$1', [player, JSON.stringify(beforeEvolution)]);
  await click('Pet Life');
  await heading('Interagir com Luma');
  await page.getByLabel('Item do inventário').selectOption('racao-1');
  await click('Alimentar');
  await page.getByText('Luma evoluiu para Jovem!', { exact: true }).waitFor();
  assert.equal((await account()).state.inventory['racao-1'], undefined);
  await page.getByText('Nível 10 · Jovem · 1,1×', { exact: true }).waitFor();

  await click('FinShop');
  await buy('Coleira de Ipê', 11);
  await buy('Cama de ninho de Ipê', 12);
  await click('Pet Life');
  await click('Casa');
  await page.getByLabel('Item do inventário').selectOption('colar-1');
  await click('Equipar');
  await page.getByText('Equipados em Luma: Coleira de Ipê', { exact: true }).waitFor();
  await page.getByLabel('Item do inventário').selectOption('cama-1');
  await page.getByLabel('Lugar no terreno').selectOption('5');
  await click('Posicionar');
  await button('Guardar objeto').waitFor();
  assert.deepEqual((await account()).state.home.objects['cama-1'], { row: 1, col: 1 });
  await click('Cidade dos pets');
  await page.getByRole('button', { name: /Parque de diversões/ }).click();
  await page.getByText('Passeio por Parque de diversões registrado.', { exact: true }).waitFor();
  await page.reload();
  await heading('Interagir com Luma');
  assert.equal((await account()).state.pets.cachorro.equipment.pescoco, 'colar-1');
  await click('Profissional');
  await page.waitForURL('**/classico/**');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
  assert.deepEqual(errors, []);
  assert.deepEqual(fixture.exceptions, []);
});
