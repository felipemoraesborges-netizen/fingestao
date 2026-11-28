import { learningCore, maxBody } from '../../../server/learningCore.ts';
import { LearningError } from '../../../server/learningEngine.ts';

async function readBody(request: Request) {
  if (Number(request.headers.get('content-length')) > maxBody) throw new LearningError('Solicitação muito longa.', 413);
  if (!request.body) return '';

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  try {
    while (true) {
      const result = await reader.read();
      if (result.done) return text + decoder.decode();
      size += result.value.byteLength;
      if (size > maxBody) {
        await reader.cancel();
        throw new LearningError('Solicitação muito longa.', 413);
      }
      text += decoder.decode(result.value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
}

Deno.serve(request => learningCore({
  method: request.method,
  contentType: request.headers.get('content-type'),
  authorization: request.headers.get('authorization'),
  readBody: () => readBody(request),
}, {
  SUPABASE_URL: Deno.env.get('SUPABASE_URL'),
  SUPABASE_SERVICE_ROLE_KEY: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
}));
