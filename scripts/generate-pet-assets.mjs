import { mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression } from '@gltf-transform/extensions';
import draco from 'draco3dgltf';
import { species, shop } from '../src/learning/petCatalog.ts';

const assets = new URL('../public/finshop/', import.meta.url);
const models = new URL('../public/pet-modelos/', import.meta.url);
const io = new NodeIO().registerExtensions([KHRDracoMeshCompression])
  .registerDependencies({ 'draco3d.encoder': await draco.createEncoderModule() });
const server = await createServer({
  configFile: false,
  cacheDir: 'node_modules/.vite-pet-assets',
  optimizeDeps: { entries: ['scripts/render-pet-assets.ts'], include: ['three', 'three/addons/exporters/GLTFExporter.js'] },
  server: { host: '127.0.0.1', port: 0 },
  plugins: [{
    name: 'finshop-assets',
    configureServer(vite) {
      vite.middlewares.use('/_recursos-pet', (_request, response) => {
        response.setHeader('Content-Type', 'text/html; charset=utf-8');
        response.end('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><body><script type="module" src="/scripts/render-pet-assets.ts"></script>');
      });
    },
  }],
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    executablePath: process.env.FINGESTAO_CHROME_PATH,
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--enable-webgl'],
  });
  const page = await browser.newPage({ viewport: { width: 420, height: 380 } });
  page.on('pageerror', error => console.error(error.message));
  await page.goto('http://127.0.0.1:' + server.httpServer.address().port + '/_recursos-pet');
  await page.waitForFunction(() => Boolean(window.finshopAssets));
  await Promise.all([mkdir(assets, { recursive: true }), mkdir(models, { recursive: true })]);
  for (let start = 0; start < shop.length; start += 20) {
    const ids = shop.slice(start, start + 20).map(item => item.id);
    const images = await page.evaluate(ids => ids.map(id => window.finshopAssets.image(id)), ids);
    for (const [index, image] of images.entries()) {
      await writeFile(new URL(ids[index] + '.webp', assets), Buffer.from(image, 'base64'));
    }
  }
  for (const item of species) {
    const results = await page.evaluate(id => window.finshopAssets.evolutions(id), item.id);
    for (const [index, image] of results.entries()) {
      await writeFile(new URL('pet-' + item.id + '-e' + (index + 1) + '.webp', assets), Buffer.from(image, 'base64'));
    }
    const binary = await page.evaluate(id => window.finshopAssets.glb(id), item.id);
    const model = await io.readBinary(Buffer.from(binary, 'base64'));
    model.createExtension(KHRDracoMeshCompression).setRequired(true);
    await writeFile(new URL(item.id + '.glb', models), await io.writeBinary(model));
  }
  console.log(shop.length + ' imagens de produtos, ' + (species.length * 5) + ' imagens evolutivas e ' + species.length + ' modelos GLB.');
} finally {
  await browser?.close();
  await server.close();
}
