import { bySpecies, collectionTitles, petRules, shopById, species, stations, training } from '../src/learning/petCatalog.ts';
import type { PetSpecies, ShopItem } from '../src/learning/petCatalog.ts';
import { needs } from '../src/learning/petContracts.ts';
import type { CareAction, PetAction, PetContext, PetData, PetNeeds, PetRecord, PetSnapshot } from '../src/learning/petContracts.ts';
import { calculateBoost, homeProjectCost, maxPetXp, petLevel, petStage, teamSlots, tierCost, virtualReward } from '../src/learning/petMath.ts';
import { LearningError, studyCalendar } from './learningEngine.ts';
import type { StudyBatch } from './learningEngine.ts';

const baseNeeds: PetNeeds = { alimentacao: 78, felicidade: 75, higiene: 82, energia: 80, carinho: 73 };
const careEffects: Record<CareAction, Partial<PetNeeds>> = {
  feed: { alimentacao: 22, carinho: 3 }, water: { energia: 9, alimentacao: 5 }, play: { felicidade: 24, energia: -8, higiene: -3 },
  ball: { felicidade: 25, energia: -9, higiene: -4 }, bath: { higiene: 31, felicidade: 4 }, brush: { higiene: 14, carinho: 7 },
  pet: { carinho: 22, felicidade: 8 }, rest: { energia: 36 }, walk: { felicidade: 20, energia: -10, higiene: -4 },
  call: { carinho: 8 }, ability: { felicidade: 16, energia: -4 },
};

function reject(message: string): never {
  throw new LearningError(message, 409);
}

function newPet(species: PetSpecies, now: number, name = species.name): PetRecord {
  return {
    id: species.id, name, xp: 0, color: '#' + species.colors[0].toString(16).padStart(6, '0'),
    bond: 0, skin: null, ascended: false, personality: 'Personalidade da espécie', needs: { ...baseNeeds }, updatedAt: now, lastCare: 0,
    equipment: {}, walks: 0, trained: 0, invested: 0, care: { day: '', xp: 0 }, freeTraining: { day: '', count: 0 },
    history: [{ stage: 0, at: now }],
  };
}

function resolvePet(pet: PetRecord, now: number, vacation: boolean) {
  const hours = Math.min(48, Math.max(0, (now - pet.updatedAt) / 3_600_000));
  const reduction = [1.6, .9, .7, 1, .45];
  return Object.fromEntries(needs.map((need, i) => [need, Math.max(25, Math.round(pet.needs[need] - (vacation ? 0 : hours * reduction[i])))])) as PetNeeds;
}

function prepared(context: PetContext, now: number): PetData {
  const state = context.state ? structuredClone(context.state) : {
    version: 1 as const, chosen: false, vacation: false, pets: {}, team: [], inventory: {}, paidInventory: {}, favorites: [], claims: [],
    trophies: [], fraction: 0, quality: 'Média' as const, station: 'residencia',
    home: { tier: 1, gym: 1, size: 4, scene: null, vehicle: null, objects: {} },
  };
  state.paidInventory ??= {};
  for (const id of context.legacy) {
    const item = bySpecies.get(id);
    if (item && !Object.hasOwn(state.pets, id)) state.pets[id] = newPet(item, now);
  }
  if (!state.team.length && context.legacyActive && state.pets[context.legacyActive]) state.team.push(context.legacyActive);
  return state;
}

const missionList = [
  { id: 'primeira-licao', title: 'Primeira lição', description: 'Conclua uma lição financeira.', coins: 5, xp: 125, item: 'racao-1' },
  { id: 'orcamento', title: 'Planejar um teto', description: 'Configure um limite para uma categoria de despesas.', coins: 4, xp: 150, item: 'decor-1' },
  { id: 'meta', title: 'Um objetivo registrado', description: 'Crie uma meta no Modo Profissional.', coins: 4, xp: 180, item: 'brinquedo-1' },
  { id: 'reserva', title: 'Plano de reserva', description: 'Conclua a lição sobre a função da reserva.', coins: 5, xp: 150, item: 'colar-1' },
  { id: 'primeiro-mundo', title: 'Mundo educativo concluído', description: 'Passe na prova de um mundo para adotar a Lontra.', coins: 7, xp: 290, pet: 'lontra' },
  { id: 'explorador', title: 'Exploração responsável', description: 'Complete três passeios e uma lição.', coins: 3, xp: 125, item: 'jardim-1' },
  { id: 'aprendiz-pet', title: 'Disciplina de treino', description: 'Conclua três treinos e passe na prova de um mundo.', coins: 4, xp: 200, item: 'vitamina-1' },
  { id: 'fluxo', title: 'Revisar receitas e despesas', description: 'Conclua a lição Fluxo de entradas e saídas.', coins: 3, xp: 90, item: 'horta-1' },
  { id: 'categorias', title: 'Organizar as categorias', description: 'Conclua a lição sobre categorias de gastos.', coins: 4, xp: 95, item: 'movel-1' },
  { id: 'dividas', title: 'Revisar dívidas', description: 'Conclua a lição Inventário de obrigações.', coins: 5, xp: 140, item: 'tech-1' },
  { id: 'economia', title: 'Economizar com planejamento', description: 'Conclua a prova do mundo Economia.', coins: 7, xp: 200, item: 'mochila-1' },
] as const;

function missions(state: PetData, context: PetContext) {
  const pet = state.pets[state.team[0]];
  const ready = [context.lessons > 0, context.budget, context.goal, context.reserve, context.worlds > 0,
    Boolean(pet && pet.walks >= 3 && context.lessons > 0), Boolean(pet && pet.trained >= 3 && context.worlds > 0),
    ...['pp-fluxo', 'ctl-categorias', 'div-inventario', 'economia-prova'].map(id => context.skills.includes(id))];
  return missionList.map((mission, index) => ({ ...mission, ready: ready[index], claimed: state.claims.includes(mission.id) }));
}

export function petSnapshot(context: PetContext, now: number): PetSnapshot {
  const state = prepared(context, now);
  for (const pet of Object.values(state.pets)) pet.needs = resolvePet(pet, now, state.vacation);
  return { state, balance: context.balance, level: context.level, slots: teamSlots(context.level), worlds: context.worlds,
    boost: calculateBoost(state, now), journal: context.journal, purchases: context.purchases, missions: missions(state, context) };
}

function applyXp(pet: PetRecord, xp: number, now: number) {
  const before = petStage(pet);
  pet.xp = Math.min(maxPetXp, pet.xp + xp);
  const after = petStage(pet);
  for (let stage = before + 1; stage <= after; stage++) pet.history.push({ stage, at: now });
}

function ownPet(state: PetData, id: string): PetRecord {
  if (!bySpecies.has(id) || !Object.hasOwn(state.pets, id)) return reject('Esse pet não está na sua coleção.');
  return state.pets[id];
}

function ownedItem(state: PetData, id: string): ShopItem {
  const item = shopById.get(id);
  if (!item || !(state.inventory[id] > 0)) return reject('Este item não está no seu inventário.');
  return item;
}

function addItem(state: PetData, id: string, consume: boolean) {
  state.inventory[id] = consume ? Math.min(999, (state.inventory[id] ?? 0) + 1) : 1;
}

function removeUnit(state: PetData, id: string) {
  const paid = (state.paidInventory[id] ?? 0) > 0;
  if (paid && --state.paidInventory[id] === 0) delete state.paidInventory[id];
  state.inventory[id]--;
  if (!state.inventory[id]) delete state.inventory[id];
  return paid;
}

function applyCare(state: PetData, pet: PetRecord, effect: Partial<PetNeeds>, now: number) {
  pet.needs = resolvePet(pet, now, state.vacation);
  for (const key of needs) pet.needs[key] = Math.max(25, Math.min(100, pet.needs[key] + (effect[key] ?? 0)));
  pet.updatedAt = now;
}

function care(state: PetData, pet: PetRecord, action: CareAction, now: number, day: string, extra = 0) {
  if (now - pet.lastCare < petRules.careDelay) reject('Aguarde alguns segundos para interagir novamente.');
  const effect = { ...careEffects[action] };
  if (action === 'ability') effect.felicidade = 14 + (bySpecies.get(pet.id)?.rarity ?? 0) * 2;
  if (action === 'walk') {
    pet.walks++;
    const vehicle = state.home.vehicle ? shopById.get(state.home.vehicle) : undefined;
    effect.felicidade = (effect.felicidade ?? 0) + (vehicle?.power ?? 0);
  }
  if (extra) effect.felicidade = (effect.felicidade ?? 0) + extra;
  applyCare(state, pet, effect, now);
  pet.lastCare = now;
  if (pet.care.day !== day) pet.care = { day, xp: 0 };
  const xp = Math.min(5, petRules.careDailyXp - pet.care.xp);
  pet.care.xp += xp;
  pet.bond = Math.min(100, pet.bond + (xp > 0 ? 1 : 0));
  applyXp(pet, xp, now);
  return xp;
}

export interface PetMutation {
  state: PetData; reference: string; cost: number; credit: number; playerXp: number; xp: number;
  details: Record<string, unknown>;
}

export function planPet(context: PetContext, action: PetAction, date: Date): PetMutation {
  if (!context.active) throw new LearningError('Ative o Modo Jogo para usar o Pet Life.', 403);
  const now = date.valueOf();
  const { day } = studyCalendar(date);
  const state = prepared(context, now);
  const result: PetMutation = { state, reference: '', cost: 0, credit: 0, playerXp: 0, xp: 0, details: {} };
  const spend = (value: number) => {
    if (context.balance < value) reject('Seu saldo de FinCoins é insuficiente.');
    result.cost = value;
  };
  const credit = (base: number) => {
    const boost = calculateBoost(state, now);
    const accrued = virtualReward(base, boost.total, state.fraction);
    state.fraction = accrued.fraction;
    result.credit = accrued.credit;
    result.details = { base, boost, earned: base * boost.total, fraction: accrued.fraction };
  };
  switch (action.type) {
    case 'starter': {
      const item = bySpecies.get(action.item);
      if (state.chosen || !item?.starter) return reject('A adoção inicial está disponível uma vez entre os seis pets comuns.');
      state.chosen = true;
      state.pets[item.id] ??= newPet(item, now, action.name);
      state.pets[item.id].name = action.name;
      state.team = [item.id];
      result.reference = item.id;
      break;
    }
    case 'buy': {
      const item = shopById.get(action.item);
      if (!item || item.level > context.level) return reject('Este produto ainda está bloqueado.');
      if (item.speciesId) {
        const pet = bySpecies.get(item.speciesId)!;
        if (!state.chosen) return reject('Escolha seu primeiro pet gratuito antes de adotar outros.');
        if (state.pets[pet.id]) return reject('Esta espécie já está na sua coleção.');
        state.pets[pet.id] = newPet(pet, now);
      } else {
        const consumable = ['food', 'hygiene', 'tonic', 'ascension'].includes(item.use);
        if ((state.inventory[item.id] ?? 0) >= (consumable ? 999 : 1)) return reject('Você já tem a quantidade máxima deste produto.');
        addItem(state, item.id, consumable);
        if (consumable) state.paidInventory[item.id] = (state.paidInventory[item.id] ?? 0) + 1;
      }
      spend(item.price);
      result.reference = item.id;
      break;
    }
    case 'favorite':
      if (!shopById.has(action.item)) return reject('Produto indisponível.');
      state.favorites = state.favorites.includes(action.item) ? state.favorites.filter(id => id !== action.item) : [...state.favorites, action.item];
      result.reference = action.item;
      break;
    case 'care': {
      const pet = ownPet(state, action.pet);
      result.xp = care(state, pet, action.action, now, day);
      result.reference = action.action;
      result.details = { pet: pet.id };
      break;
    }
    case 'use': {
      const pet = ownPet(state, action.pet);
      const item = ownedItem(state, action.item);
      if (!['food', 'hygiene', 'tonic'].includes(item.use)) return reject('Use o espaço ou a ação indicada para este produto.');
      const visible = resolvePet(pet, now, state.vacation);
      if (item.use === 'food' && visible.alimentacao >= 90) return reject('Seu pet está satisfeito. Experimente treinar ou brincar.');
      if (item.use === 'hygiene' && visible.higiene >= 95) return reject('Seu pet já está limpo.');
      const paid = removeUnit(state, item.id);
      const favorite = bySpecies.get(pet.id)?.favorite === item.collection;
      result.xp = favorite ? Math.round(item.xp * 1.15) : item.xp;
      if (item.use === 'food') applyCare(state, pet, { alimentacao: item.power, felicidade: 6 }, now);
      if (item.use === 'hygiene') applyCare(state, pet, { higiene: item.power }, now);
      if (item.use === 'tonic') {
        applyCare(state, pet, { energia: 8 }, now);
        const active = pet.activeBonus && pet.activeBonus.until > now ? pet.activeBonus.power : 0;
        pet.activeBonus = { power: Math.max(active, item.power), until: now + 30 * 60_000 };
      }
      applyXp(pet, result.xp, now);
      if (paid) pet.invested += item.price;
      pet.bond = Math.min(100, pet.bond + 2);
      result.reference = item.id;
      result.details = { pet: pet.id, favorite };
      break;
    }
    case 'equip': {
      const pet = ownPet(state, action.pet);
      if (!action.item) { delete pet.equipment[action.slot]; break; }
      const item = ownedItem(state, action.item);
      if (item.slot !== action.slot || item.use !== 'equip') return reject('Este item não cabe nesse espaço.');
      if (item.slot === 'patas' && bySpecies.get(pet.id)?.form === 'aqua') return reject('Este pet aquático não usa calçados.');
      if (Object.values(state.pets).some(other => other.id !== pet.id && Object.values(other.equipment).includes(item.id))) {
        return reject('Tire este item do outro pet antes de equipá-lo.');
      }
      pet.equipment[action.slot] = item.id;
      result.reference = item.id;
      break;
    }
    case 'customize': {
      const pet = ownPet(state, action.pet);
      if (action.skin !== null && action.skin > petStage(pet)) return reject('Essa aparência evolutiva ainda não foi desbloqueada.');
      pet.name = action.name;
      pet.color = action.color;
      pet.personality = action.personality;
      pet.skin = action.skin;
      result.reference = pet.id;
      break;
    }
    case 'team':
      if (new Set(action.pets).size !== action.pets.length || action.pets.length > teamSlots(context.level)) return reject('A equipe excede os espaços liberados.');
      action.pets.forEach(id => ownPet(state, id));
      state.team = action.pets;
      result.reference = action.pets[0];
      break;
    case 'vacation':
      for (const pet of Object.values(state.pets)) applyCare(state, pet, {}, now);
      state.vacation = action.value;
      break;
    case 'place': {
      const item = ownedItem(state, action.item);
      if (item.use !== 'place' || action.row >= state.home.size || action.col >= state.home.size ||
        (action.row === 0 && action.col === 0) || Object.entries(state.home.objects).some(([id, pos]) =>
          id !== item.id && pos.row === action.row && pos.col === action.col)) return reject('Escolha um espaço livre no terreno.');
      state.home.objects[item.id] = { row: action.row, col: action.col };
      result.reference = item.id;
      break;
    }
    case 'remove':
      if (!Object.hasOwn(state.home.objects, action.item)) return reject('O objeto não está no terreno.');
      delete state.home.objects[action.item];
      result.reference = action.item;
      break;
    case 'interact': {
      const pet = ownPet(state, action.pet);
      const item = ownedItem(state, action.item);
      if (!Object.hasOwn(state.home.objects, item.id)) return reject('Posicione o item na residência primeiro.');
      const behavior = item.collection === 'cama' ? 'rest' : ['piscina', 'jardim'].includes(item.collection) ? 'bath' :
        ['casa', 'mansao'].includes(item.collection) ? 'rest' : 'play';
      result.xp = care(state, pet, behavior, now, day, item.power);
      result.reference = item.id;
      result.details = { pet: pet.id, behavior };
      break;
    }
    case 'style':
      if (action.item && ownedItem(state, action.item).use !== action.area) return reject('O item não serve para esse espaço.');
      state.home[action.area] = action.item;
      result.reference = action.item ?? action.area;
      break;
    case 'expand':
      if (state.home.size >= 8 || context.level < state.home.size * 3) return reject('Alcance o nível necessário para ampliar o terreno.');
      spend(homeProjectCost(state.home.size));
      state.home.size++;
      break;
    case 'improve': {
      const tier = state.home[action.area === 'home' ? 'tier' : 'gym'];
      if (tier >= 5 || context.level < tier * 4) return reject('O próximo nível dessa construção está bloqueado.');
      spend(tierCost(tier));
      if (action.area === 'home') state.home.tier++;
      else state.home.gym++;
      result.reference = action.area;
      break;
    }
    case 'quality':
      state.quality = action.value;
      break;
    case 'visit': {
      const pet = ownPet(state, action.pet);
      const station = stations.find(item => item.id === action.station);
      if (!station || station.level > context.level) return reject('Esse local ainda está bloqueado.');
      const actionType = station.action;
      const behavior = actionType === 'bath' || actionType === 'play' || actionType === 'feed' || actionType === 'rest' ? actionType : 'walk';
      result.xp = care(state, pet, behavior, now, day);
      state.station = station.id;
      result.reference = station.id;
      result.details = { pet: pet.id, behavior };
      break;
    }
    case 'train': {
      const pet = ownPet(state, action.pet);
      const course = training.find(item => item.id === action.course);
      if (!course || petLevel(pet.xp) < course.level || pet.training) return reject('Verifique o nível necessário ou conclua o treino em andamento.');
      if (!course.price) {
        if (pet.freeTraining.day !== day) pet.freeTraining = { day, count: 0 };
        if (pet.freeTraining.count >= 3) return reject('Os três treinos básicos de hoje foram utilizados.');
        pet.freeTraining.count++;
      }
      spend(course.price);
      pet.invested += course.price;
      pet.training = { course: course.id, ready: now + Math.ceil(course.seconds * (1 - (state.home.gym - 1) * .08)) * 1000, xp: course.xp };
      result.reference = course.id;
      result.details = { pet: pet.id, ready: pet.training.ready };
      break;
    }
    case 'finish': {
      const pet = ownPet(state, action.pet);
      if (!pet.training || pet.training.ready > now) return reject('O treino ainda não terminou.');
      result.reference = pet.training.course;
      result.xp = pet.training.xp;
      result.details = { pet: pet.id };
      applyXp(pet, result.xp, now);
      pet.trained++;
      pet.bond = Math.min(100, pet.bond + 3);
      delete pet.training;
      applyCare(state, pet, { energia: -5, felicidade: 7 }, now);
      break;
    }
    case 'ascend': {
      const pet = ownPet(state, action.pet);
      const item = ownedItem(state, action.item);
      if (item.use !== 'ascension' || pet.ascended || petLevel(pet.xp) !== 100 || pet.bond < petRules.ascensionBond ||
        pet.trained < petRules.ascensionTraining || context.worlds < petRules.ascensionWorlds) return reject('Os requisitos de ascensão ainda não foram atingidos.');
      spend(petRules.ascensionCost);
      const paid = removeUnit(state, item.id);
      pet.invested += (paid ? item.price : 0) + petRules.ascensionCost;
      pet.ascended = true;
      pet.skin = null;
      pet.history.push({ stage: 5, at: now });
      addItem(state, 'magia-16', false);
      result.reference = pet.id;
      result.details = { title: 'Guardião Ascendido', item: 'magia-16' };
      break;
    }
    case 'claim': {
      const mission = missions(state, context).find(item => item.id === action.mission);
      if (!mission?.ready || mission.claimed) return reject('Essa missão ainda não pode ser resgatada.');
      const pet = state.pets[state.team[0]];
      if (!pet) return reject('Adote um pet antes de resgatar missões.');
      credit(mission.coins);
      state.claims.push(mission.id);
      result.playerXp = 15;
      result.xp = mission.xp;
      result.reference = mission.id;
      applyXp(pet, mission.xp, now);
      if ('item' in mission) addItem(state, mission.item, ['racao-1', 'vitamina-1', 'horta-1'].includes(mission.item));
      if ('pet' in mission) state.pets[mission.pet] ??= newPet(bySpecies.get(mission.pet)!, now);
      break;
    }
    case 'collection':
      if (state.trophies.includes(action.group) || !species.filter(item => item.group === action.group).every(item => state.pets[item.id])) {
        return reject('Conclua a coleção antes de resgatar o troféu.');
      }
      credit(8 + action.group * 2);
      state.trophies.push(action.group);
      addItem(state, 'decor-' + (action.group + 1), false);
      result.reference = collectionTitles[action.group];
      result.playerXp = 25;
      break;
  }
  return result;
}

const legacyFinancial = /^(?:missao:gasto-do-dia:|desafio:sete-dias$|mensal:quatro-semanas:)/;

export function petStudyBonus(context: PetContext, batch: StudyBatch, now: number) {
  const state = prepared(context, now);
  const pet = state.chosen ? state.pets[state.team[0]] : undefined;
  if (!pet) return null;
  const trace = [];
  for (const reward of batch.eventos) {
    if (legacyFinancial.test(reward.chave_evento) || (reward.moedas_ganhas === 0 && reward.tipo !== 'etapa')) continue;
    const base = reward.tipo === 'etapa' ? 1 : reward.moedas_ganhas;
    const boost = calculateBoost(state, now);
    const earned = virtualReward(base, boost.total, state.fraction);
    const xp = reward.tipo === 'etapa' ? 12 : reward.tipo === 'prova' ? 360 : reward.tipo === 'licao' ? 110 : 30;
    state.fraction = earned.fraction;
    reward.moedas_ganhas = earned.credit;
    if (reward.tipo === 'etapa' && batch.licao?.sessao.feedback) {
      batch.licao.sessao.feedback = { ...batch.licao.sessao.feedback,
        virtualReward: { base, multiplier: boost.total, credit: earned.credit } };
    }
    trace.push({ id: reward.id, key: reward.chave_evento, base, boost, gained: earned.credit,
      fraction: earned.fraction, xp, pet: pet.id });
    applyXp(pet, xp, now);
  }
  return trace.length ? { state, trace } : null;
}
