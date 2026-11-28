import type { IncomingMessage, ServerResponse } from 'node:http';
import { learningCore, maxBody } from './learningCore.ts';
import type { LearningEnv } from './learningCore.ts';
import { LearningError } from './learningEngine.ts';
import { learningProxy } from './learningProxy.ts';

type Request = IncomingMessage & { body?: unknown };

async function readBody(request: Request) {
  if (Number(request.headers['content-length']) > maxBody) throw new LearningError('Solicitação muito longa.', 413);
  if (request.body !== undefined) {
    const raw = typeof request.body === 'string' ? request.body : JSON.stringify(request.body);
    if (Buffer.byteLength(raw) > maxBody) throw new LearningError('Solicitação muito longa.', 413);
    return raw;
  }

  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    const part = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as string);
    size += part.length;
    if (size > maxBody) throw new LearningError('Solicitação muito longa.', 413);
    chunks.push(part);
  }
  return Buffer.concat(chunks).toString('utf8');
}

export async function learningHttp(request: Request, response: ServerResponse, env: LearningEnv) {
  const input = {
    method: request.method,
    contentType: request.headers['content-type'],
    authorization: request.headers.authorization,
    readBody: () => readBody(request),
  };
  const handler = env.FINGESTAO_SUPABASE_EDGE === '1' ? learningProxy : learningCore;
  const result = await handler(input, env);
  response.statusCode = result.status;
  result.headers.forEach((value, name) => response.setHeader(name, value));
  response.end(await result.text());
}
