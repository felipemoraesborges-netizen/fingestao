import { bySpecies, evolution, petRules, shopById, slotLevels } from './petCatalog.ts';
import type { Boost, PetData, PetRecord } from './petContracts.ts';

export const xpToAdvance = (level: number) => Math.round(petRules.xpCoefficient * level ** petRules.xpExponent);
const thresholds = [0];
for (let level = 1; level < 100; level++) thresholds.push(thresholds[level - 1] + xpToAdvance(level));
export const maxPetXp = thresholds[99];
export const petLevel = (xp: number) => Math.max(1, thresholds.findLastIndex(value => value <= xp) + 1);
export function xpProgress(xp: number) {
  const level = petLevel(xp);
  return { level, current: xp - thresholds[level - 1], next: level === 100 ? 0 : xpToAdvance(level) };
}
export const petStage = (pet: Pick<PetRecord, 'xp' | 'ascended'>) =>
  pet.ascended ? 5 : evolution.slice(0, 5).findLastIndex(stage => petLevel(pet.xp) >= stage.level);
export const teamSlots = (playerLevel: number) => slotLevels.filter(level => playerLevel >= level).length;
export function petMultiplier(pet: PetRecord) {
  return (bySpecies.get(pet.id)?.multiplier ?? 1) * evolution[petStage(pet)].factor;
}

export function calculateBoost(state: PetData, now: number): Boost {
  const primary = state.pets[state.team[0]];
  const basePet = primary ? bySpecies.get(primary.id)?.multiplier ?? 1 : 1;
  const factor = primary ? evolution[petStage(primary)].factor : 1;
  const principal = basePet * factor;
  const secondary = state.team.slice(1).reduce((sum, id) => {
    const pet = state.pets[id];
    return sum + (pet ? Math.max(0, petMultiplier(pet) - 1) * petRules.secondaryShare : 0);
  }, 0);
  const equipment = primary ? Math.min(.45, Object.values(primary.equipment).reduce((sum, id) => sum + (shopById.get(id)?.power ?? 0) / 100, 0)) : 0;
  const temporary = primary?.activeBonus && primary.activeBonus.until > now ? primary.activeBonus.power / 100 : 0;
  const collection = Math.min(.12, state.trophies.length * .02);
  const total = Math.round(Math.min(petRules.maxMultiplier, (principal + secondary) * (1 + equipment + temporary + collection)) *
    petRules.fractionalScale) / petRules.fractionalScale;
  return { basePet, evolution: factor, principal, secondary, equipment, temporary, collection, total };
}

export function virtualReward(base: number, total: number, fraction: number) {
  const units = base * Math.round(total * petRules.fractionalScale) + fraction;
  return { credit: Math.floor(units / petRules.fractionalScale), fraction: units % petRules.fractionalScale };
}
export const homeProjectCost = (size: number) => (size - 2) * 45;
export const tierCost = (tier: number) => tier * 75;
