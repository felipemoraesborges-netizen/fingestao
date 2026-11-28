import { serveLearning } from './learningCore.ts';
import type { LearningEnv, LearningRequest } from './learningCore.ts';
import { LearningError } from './learningEngine.ts';

export function learningProxy(request: LearningRequest, env: LearningEnv) {
  return serveLearning(request, async (token, action) => {
    const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
    const publicKey = env.VITE_SUPABASE_ANON_KEY;
    const projectUrl = url && /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url) ? new URL(url) : null;
    if (!projectUrl || !publicKey) throw new LearningError('O servidor do Aprender ainda precisa ser configurado.', 503);

    try {
      const upstream = await fetch(new URL('/functions/v1/aprendizado', projectUrl), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          apikey: publicKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(action),
        redirect: 'error',
        signal: AbortSignal.timeout(20000),
      });
      if (upstream.status < 500 && upstream.status !== 404 && upstream.headers.get('content-type')?.includes('application/json')) {
        return new Response(await upstream.text(), {
          status: upstream.status,
          headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
        });
      }
      await upstream.body?.cancel();
      console.error('Resposta indisponível da função Aprender.', upstream.status);
    } catch {
      throw new LearningError('O Aprender está indisponível no momento. Tente novamente.', 503);
    }
    throw new LearningError('O Aprender está indisponível no momento. Tente novamente.', 503);
  });
}
