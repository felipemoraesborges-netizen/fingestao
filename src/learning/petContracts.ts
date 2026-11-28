import { z } from 'zod';
import type { EquipmentSlot } from './petCatalog.ts';

export const needs = ['alimentacao', 'felicidade', 'higiene', 'energia', 'carinho'] as const;
export const careActions = ['feed', 'water', 'play', 'ball', 'bath', 'brush', 'pet', 'rest', 'walk', 'call', 'ability'] as const;
export type CareAction = typeof careActions[number];
export const personalities = ['Personalidade da espécie', 'Curioso', 'Tranquilo', 'Aventureiro', 'Afetuoso', 'Brincalhão'] as const;
export const qualities = ['Baixa', 'Média', 'Alta', 'Ultra'] as const;
export const equipmentSlots = ['cabeca', 'pescoco', 'corpo', 'costas', 'patas', 'aura'] as const;

const id = z.string().regex(/^[a-z0-9-]{1,95}$/);
const request = z.uuid();
const name = z.string().trim().min(1).max(28).regex(/^[\p{L}\p{M}\p{N} .'-]+$/u);
const tile = z.number().int().min(0).max(7);
export const petCommand = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('state') }),
  z.strictObject({ type: z.literal('starter'), item: id, name, request }),
  z.strictObject({ type: z.literal('buy'), item: id, request }),
  z.strictObject({ type: z.literal('favorite'), item: id, request }),
  z.strictObject({ type: z.literal('care'), pet: id, action: z.enum(careActions), request }),
  z.strictObject({ type: z.literal('use'), pet: id, item: id, request }),
  z.strictObject({ type: z.literal('equip'), pet: id, item: id.nullable(), slot: z.enum(equipmentSlots), request }),
  z.strictObject({ type: z.literal('customize'), pet: id, name, color: z.string().regex(/^#[\da-fA-F]{6}$/),
    personality: z.enum(personalities), skin: z.number().int().min(0).max(5).nullable(), request }),
  z.strictObject({ type: z.literal('team'), pets: z.array(id).min(1).max(6), request }),
  z.strictObject({ type: z.literal('vacation'), value: z.boolean(), request }),
  z.strictObject({ type: z.literal('place'), item: id, row: tile, col: tile, request }),
  z.strictObject({ type: z.literal('remove'), item: id, request }),
  z.strictObject({ type: z.literal('interact'), pet: id, item: id, request }),
  z.strictObject({ type: z.literal('style'), item: id.nullable(), area: z.enum(['scene', 'vehicle']), request }),
  z.strictObject({ type: z.literal('expand'), request }),
  z.strictObject({ type: z.literal('improve'), area: z.enum(['home', 'gym']), request }),
  z.strictObject({ type: z.literal('quality'), value: z.enum(qualities), request }),
  z.strictObject({ type: z.literal('visit'), pet: id, station: id, request }),
  z.strictObject({ type: z.literal('train'), pet: id, course: id, request }),
  z.strictObject({ type: z.literal('finish'), pet: id, request }),
  z.strictObject({ type: z.literal('ascend'), pet: id, item: id, request }),
  z.strictObject({ type: z.literal('claim'), mission: id, request }),
  z.strictObject({ type: z.literal('collection'), group: z.number().int().min(0).max(8), request }),
]);
export type PetCommand = z.infer<typeof petCommand>;
export type PetAction = Exclude<PetCommand, { type: 'state' }>;
export type PetNeeds = Record<typeof needs[number], number>;
export type Quality = typeof qualities[number];

export interface PetRecord {
  id: string; name: string; xp: number; bond: number; color: string; skin: number | null;
  personality: typeof personalities[number]; ascended: boolean; needs: PetNeeds; updatedAt: number; lastCare: number;
  equipment: Partial<Record<EquipmentSlot, string>>; activeBonus?: { power: number; until: number };
  training?: { course: string; ready: number; xp: number };
  walks: number; trained: number; invested: number; care: { day: string; xp: number };
  freeTraining: { day: string; count: number };
  history: { stage: number; at: number }[];
}
export interface PetData {
  version: 1; chosen: boolean; vacation: boolean; pets: Record<string, PetRecord>; team: string[];
  inventory: Record<string, number>; paidInventory: Record<string, number>; favorites: string[]; claims: string[]; trophies: number[];
  fraction: number; quality: Quality; station: string;
  home: { tier: number; gym: number; size: number; scene: string | null; vehicle: string | null;
    objects: Record<string, { row: number; col: number }> };
}
export interface Boost {
  basePet: number; evolution: number; principal: number; secondary: number;
  equipment: number; temporary: number; collection: number; total: number;
}
export interface PetJournal {
  acao: string; referencia: string; custo: number; credito: number; xp: number; criado_em: string; detalhes: unknown;
}
export interface PetContext {
  active: boolean; revision: string | null; balance: number; level: number; worlds: number; lessons: number;
  budget: boolean; goal: boolean; reserve: boolean; legacy: string[]; legacyActive: string | null;
  state: PetData | null; journal: PetJournal[]; purchases: PetJournal[]; skills: string[]; acknowledged: boolean;
}
export interface PetSnapshot {
  state: PetData; balance: number; level: number; slots: number; boost: Boost; journal: PetJournal[]; purchases: PetJournal[];
  missions: { id: string; title: string; description: string; coins: number; xp: number; ready: boolean; claimed: boolean }[];
  worlds: number;
}

export function petImage(id: string) {
  return '/finshop/pet-' + id + '.webp';
}
