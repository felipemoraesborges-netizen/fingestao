import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { LearningError, makeSnapshot, planStudy, studyCalendar } from './learningEngine.ts';
import type { PracticeData, StudyData } from './learningEngine.ts';
import { petCommand } from '../src/learning/petContracts.ts';
import type { PetContext } from '../src/learning/petContracts.ts';
import { petSnapshot, petStudyBonus, planPet } from './petEngine.ts';

export const maxBody = 8192;
const code = z.string().regex(/^[a-z0-9-]{1,96}$/);
const attempt = { lessonId: code, sessionId: z.uuid() };
const checkpoint = { ...attempt, cursor: z.number().int().min(0).max(200) };
const answer = z.union([code, z.boolean(), z.number().finite(), z.array(code).max(16), z.record(code, code)]);
const plot = { row: z.number().int().min(0).max(7), col: z.number().int().min(0).max(7), request: z.uuid() };
const playCommand = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('state') }),
  z.strictObject({ type: z.literal('reminded') }),
  z.strictObject({ type: z.literal('profile'), ranking: z.boolean().optional(), alias: z.string().trim().max(32).refine(value => !value || value.length >= 3).optional(),
    reminder: z.boolean().optional(), time: z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/).optional() }),
  z.strictObject({ type: z.literal('invite'), code: z.uuid() }),
  z.strictObject({ type: z.literal('friend'), id: z.uuid(), decision: z.enum(['accept', 'decline', 'remove']) }),
  z.strictObject({ type: z.literal('buy'), item: code, request: z.uuid() }),
  z.strictObject({ type: z.literal('equip'), item: code }),
  z.strictObject({ type: z.literal('build'), item: code, ...plot }),
  z.strictObject({ type: z.literal('move'), id: z.uuid(), ...plot }),
  z.strictObject({ type: z.literal('upgrade'), id: z.uuid(), tier: z.number().int().min(2).max(3), request: z.uuid() }),
]);
const requestAction = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('state'), lessonId: code.optional(), worldId: code.optional() }),
  z.strictObject({ action: z.literal('start'), lessonId: code, mode: z.enum(['normal', 'treinar', 'revisar']) }),
  z.strictObject({ action: z.literal('answer'), ...checkpoint, answer }),
  z.strictObject({ action: z.literal('next'), ...checkpoint }),
  z.strictObject({ action: z.literal('train'), ...attempt }),
  z.strictObject({ action: z.literal('acknowledge'), ids: z.array(z.uuid()).min(1).max(100), worldId: code.optional() }),
  z.strictObject({ action: z.literal('expense') }),
  z.strictObject({ action: z.literal('play'), command: playCommand }),
  z.strictObject({ action: z.literal('pet'), command: petCommand }),
]);

export type LearningRequest = {
  method?: string;
  contentType?: string | null;
  authorization?: string | null;
  readBody: () => Promise<string>;
};

export type LearningEnv = Record<string, string | undefined>;
type Action = z.infer<typeof requestAction>;

function json(status: number, body: unknown) {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
}

export async function serveLearning(request: LearningRequest, handle: (token: string, action: Action) => Promise<Response>) {
  try {
    if (request.method !== 'POST') {
      const response = json(405, { error: 'Método indisponível.' });
      response.headers.set('Allow', 'POST');
      return response;
    }
    if (!request.contentType?.match(/^application\/json(?:\s*;|$)/i)) throw new LearningError('Envie os dados em JSON.', 415);
    const token = /^Bearer ([\w.-]+)$/i.exec(request.authorization ?? '')?.[1];
    if (!token) throw new LearningError('Entre na sua conta para estudar.', 401);
    const raw = await request.readBody();
    let action: Action;
    try {
      action = requestAction.parse(JSON.parse(raw));
    } catch {
      throw new LearningError('Solicitação inválida.', 400);
    }
    return await handle(token, action);
  } catch (error) {
    if (error instanceof LearningError) return json(error.status, { error: error.message });
    console.error('Falha ao processar solicitação do Aprender.', error instanceof Error ? error.name : 'Erro desconhecido');
    return json(500, { error: 'Não foi possível abrir o Aprender. Tente novamente.' });
  }
}

function storageError(error: { code: string }) {
  if (['PGRST202', '42883', '42703', '42P01'].includes(error.code)) {
    return new LearningError('A configuração do Aprender no Supabase ainda está incompleta.', 503);
  }
  console.error('Falha ao acessar o progresso do Aprender.', error.code);
  return new LearningError('O Aprender está indisponível no momento. Tente novamente.', 503);
}

export function learningCore(request: LearningRequest, env: LearningEnv) {
  return serveLearning(request, async (token, action) => {
    const url = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
    const secret = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !secret) throw new LearningError('O servidor do Aprender ainda precisa ser configurado.', 503);
    const database = createClient(url, secret, { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } });
    const { data: auth, error: authError } = await database.auth.getUser(token);
    if (authError && (!authError.status || authError.status >= 500)) throw new LearningError('A autenticação está indisponível no momento.', 503);
    const user = auth.user;
    if (!user) throw new LearningError('Sua sessão expirou. Entre novamente para estudar.', 401);
    const userId = user.id;
    const now = new Date();

    async function petState(requestId: string | null, summary = false) {
      const { data, error } = await database.rpc('fin_pet_ler', { p_usuario: userId, p_pedido: requestId, p_resumo: summary });
      if (error?.code === 'PGRST202' && summary) return null;
      if (error?.code === 'PGRST202') throw new LearningError('A migração do Pet Life ainda precisa ser aplicada ao Supabase.', 503);
      if (error) throw storageError(error);
      return data as PetContext;
    }

    if (action.action === 'pet') {
      const command = action.command;
      const requestId = command.type === 'state' ? null : command.request;
      for (let attempt = 0; attempt < 4; attempt++) {
        const context = await petState(requestId);
        if (!context?.active) throw new LearningError('Ative o Modo Jogo para usar o Pet Life.', 403);
        if (command.type === 'state' || context.acknowledged) return json(200, petSnapshot(context, now.valueOf()));
        const mutation = planPet(context, command, now);
        const { data: saved, error } = await database.rpc('fin_pet_salvar', {
          p_usuario: userId, p_anterior: context.revision, p_nova: randomUUID(), p_pedido: command.request,
          p_acao: command.type, p_referencia: mutation.reference, p_custo: mutation.cost, p_credito: mutation.credit,
          p_xp: mutation.xp, p_xp_jogador: mutation.playerXp, p_estado: mutation.state, p_detalhes: mutation.details,
        });
        if (error?.code === 'P0001') throw new LearningError(error.message, 409);
        if (error) throw storageError(error);
        if (saved) {
          const updated = await petState(requestId);
          if (!updated) throw new LearningError('O Pet Life está indisponível.', 503);
          return json(200, petSnapshot(updated, now.valueOf()));
        }
      }
      throw new LearningError('O Pet Life mudou em outra tela. Tente novamente.', 409);
    }

    if (action.action === 'play') {
      const { type, ...fields } = action.command;
      const { data, error } = await database.rpc('fin_play_operar', { p_usuario: userId, p_acao: type, p_dados: fields });
      if (error) {
        if (error.code === 'P0001' && error.message) throw new LearningError(error.message, 409);
        throw storageError(error);
      }
      if (!data) throw new LearningError('O perfil do FinGestão Play está indisponível.', 503);
      return json(200, data);
    }

    const { day, week } = studyCalendar(now);
    const withPractice = ['state', 'expense', 'acknowledge'].includes(action.action);
    async function load() {
      const { data, error } = await database.rpc('fin_aprendizado_ler', { p_usuario: userId, p_dia: day, p_semana: week });
      if (error) throw storageError(error);
      if (!data?.perfil?.jogo_ativo) throw new LearningError('Ative o Modo Jogo nas configurações para estudar.', 403);
      const study = data as StudyData;
      if (withPractice) {
        const { data: practice, error: practiceError } = await database.rpc('fin_pratica_estado', { p_usuario: userId, p_dia: day });
        if (practiceError && practiceError.code !== 'PGRST202') throw storageError(practiceError);
        if (practice) study.pratica = practice as PracticeData;
      }
      return study;
    }

    let current = await load();
    const lessonId = 'lessonId' in action ? action.lessonId : undefined;
    const worldId = 'worldId' in action ? action.worldId : undefined;
    if (action.action === 'acknowledge') {
      const { error } = await database.from('eventos_jogo').update({ exibido_em: now.toISOString() })
        .eq('user_id', userId).is('exibido_em', null).in('id', action.ids);
      if (error) throw storageError(error);
      current = await load();
    } else {
      for (let retry = 0; retry < 4; retry++) {
        const batch = planStudy(current, action, now);
        if (!batch) break;
        const pet = batch.eventos.some(event => event.moedas_ganhas > 0 || event.tipo === 'etapa') ? await petState(null, true) : null;
        const bonus = pet?.state?.chosen ? petStudyBonus(pet, batch, now.valueOf()) : null;
        const common = { p_usuario: userId, p_anterior: current.perfil.aprendizado_revisao, p_nova: randomUUID(), p_lote: batch };
        const { data: saved, error } = bonus ? await database.rpc('fin_pet_aprendizado_salvar', {
          ...common, p_pet_anterior: pet?.revision, p_pet_nova: randomUUID(), p_pet_estado: bonus.state, p_rastro: bonus.trace,
        }) : await database.rpc('fin_aprendizado_salvar', common);
        if (error) throw storageError(error);
        current = await load();
        if (saved) break;
        if (retry === 3) throw new LearningError('O progresso mudou em outra tela. Tente novamente.', 409);
      }
    }
    return json(200, action.action === 'expense' ? { ok: true } : makeSnapshot(current, lessonId, now, worldId));
  });
}
