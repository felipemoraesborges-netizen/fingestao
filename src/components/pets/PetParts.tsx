import { lazy, Suspense, useState } from 'react';
import { ChevronRight, Coins, Heart, PawPrint, Sparkles } from 'lucide-react';
import { bySpecies, evolution, rarities, shopById } from '../../learning/petCatalog';
import type { ShopItem } from '../../learning/petCatalog';
import { equipmentSlots, petImage } from '../../learning/petContracts';
import type { PetRecord, PetSnapshot } from '../../learning/petContracts';
import { petStage } from '../../learning/petMath';
import type { RunPet } from '../../hooks/usePetLife';
import { trailButton, trailSecondary } from '../trail/TrailDialog';

export const Scene = lazy(() => import('./PetScene'));
export const card = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900';
export const field = 'min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 dark:border-slate-600 dark:bg-slate-950';
export const minor = 'text-sm text-slate-600 dark:text-slate-300';
const format = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 4 });
export const n = (value: number) => format.format(value);
export const cents = (snapshot: PetSnapshot) => snapshot.balance + snapshot.state.fraction / 10_000;
export const useName: Record<ShopItem['use'], string> = {
  food: 'Alimentar', hygiene: 'Higienizar', tonic: 'Consumir', ascension: 'Ascender', equip: 'Equipar',
  place: 'Posicionar', vehicle: 'Usar no passeio', scene: 'Aplicar cenário', adopt: 'Adotar',
};

const rarityColors = [
  'bg-slate-100 text-slate-700', 'bg-emerald-100 text-emerald-900', 'bg-sky-100 text-sky-900',
  'bg-violet-100 text-violet-900', 'bg-amber-100 text-amber-950', 'bg-rose-100 text-rose-900', 'bg-fuchsia-100 text-fuchsia-900',
];

export function Rarity({ rank }: { rank: number }) {
  return <span className={'inline-flex rounded-full px-2.5 py-1 text-xs font-bold ' + rarityColors[rank]}>{rarities[rank]}</span>;
}

export function Title({ shop, amount }: { shop?: boolean; amount: number }) {
  return <header className="overflow-hidden rounded-3xl bg-[#292041] px-5 py-5 text-[#f9f5f1] sm:px-7">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-3">
        <span className="rounded-2xl bg-[#dabefa] p-2.5 text-[#392451]" aria-hidden="true">{shop ? <Sparkles /> : <PawPrint />}</span>
        <div>
          <h1 className="text-2xl font-black sm:text-3xl">{shop ? 'FinShop' : 'Pet Life'}</h1>
          <p className="text-sm text-[#ebe0fa]">{shop ? 'Itens, cuidados e companheiros para sua jornada.' : 'Cuide, treine e explore a cidade com seus companheiros.'}</p>
        </div>
      </div>
      <span className="inline-flex items-center gap-2 rounded-full bg-[#f5df9f] px-3 py-2 font-bold text-[#4d3614]">
        <Coins size={17} aria-hidden="true" />{n(amount)} FinCoins
      </span>
    </div>
  </header>;
}

export function BoostCard({ snapshot }: { snapshot: PetSnapshot }) {
  const { boost } = snapshot;
  return <section className={card} aria-label="Multiplicador de FinCoins">
    <div className="flex items-center justify-between gap-2"><h2 className="font-black">Multiplicador de FinCoins</h2>
      <strong className="rounded-full bg-violet-100 px-3 py-1 text-xl text-violet-950">{n(boost.total)}×</strong>
    </div>
    <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
      <dt>Raridade do principal</dt><dd className="text-right font-bold">{n(boost.basePet)}×</dd>
      <dt>Estágio evolutivo</dt><dd className="text-right font-bold">{n(boost.evolution)}×</dd>
      <dt>Pets secundários</dt><dd className="text-right font-bold">+{n(boost.secondary)}×</dd>
      <dt>Equipamentos</dt><dd className="text-right font-bold">+{n(boost.equipment * 100)}%</dd>
      <dt>Temporário e coleções</dt><dd className="text-right font-bold">+{n((boost.temporary + boost.collection) * 100)}%</dd>
    </dl>
    <p className={'mt-3 ' + minor}>(Principal × estágio + secundários) × (1 + bônus). O limite é de 30×.</p>
  </section>;
}

export function PetPortrait({ pet }: { pet: PetRecord }) {
  const stage = pet.skin ?? petStage(pet);
  const url = stage ? '/finshop/pet-' + pet.id + '-e' + stage + '.webp' : petImage(pet.id);
  return <img src={url} loading="lazy" alt="" className="aspect-square w-full rounded-xl bg-violet-100 object-cover" />;
}

export function PetPicker({ snapshot, selection, choose, busy, run }: {
  snapshot: PetSnapshot; selection: string; choose: (id: string) => void; busy: boolean; run: RunPet;
}) {
  const pet = snapshot.state.pets[selection];
  const team = snapshot.state.team;
  if (!pet) return null;
  return <section className={card} aria-labelledby="pet-equipe">
    <h2 id="pet-equipe" className="font-black">Equipe · {team.length} de {snapshot.slots}</h2>
    <label className="mt-2 grid gap-1 text-sm">Selecionar companheiro
      <select className={field} value={selection} onChange={event => choose(event.target.value)}>
        {Object.values(snapshot.state.pets).map(item => <option key={item.id} value={item.id}>
          {item.name} · {bySpecies.get(item.id)?.name}{team[0] === item.id ? ' · principal' : team.includes(item.id) ? ' · apoio' : ''}
        </option>)}</select>
    </label>
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" className={trailSecondary} disabled={busy || team[0] === pet.id} onClick={() => {
        void run({ type: 'team', pets: [pet.id, ...team.filter(id => id !== pet.id)].slice(0, snapshot.slots) });
      }}>Tornar principal</button>
      {team[0] !== pet.id && <button type="button" className={trailSecondary} disabled={busy || !team.includes(pet.id) && team.length >= snapshot.slots}
        onClick={() => void run({ type: 'team', pets: team.includes(pet.id) ? team.filter(id => id !== pet.id) : [...team, pet.id] })}>
        {team.includes(pet.id) ? 'Tirar da equipe' : 'Adicionar como apoio'}</button>}
    </div>
  </section>;
}

export function Starter({ snapshot, busy, run }: { snapshot: PetSnapshot; busy: boolean; run: RunPet }) {
  const starters = [...bySpecies.values()].filter(item => item.starter);
  const [id, setId] = useState(starters[0].id);
  const [name, setName] = useState('');
  const [stage, setStage] = useState(0);
  const species = bySpecies.get(id) ?? starters[0];
  return <section className="grid gap-4 lg:grid-cols-[1fr_1.15fr]">
    <div className={card + ' space-y-4'}>
      <div><h2 className="text-xl font-black">Adote seu primeiro companheiro</h2>
        <p className={minor}>O primeiro pet é gratuito e começa com multiplicador de 1×.</p></div>
      <div className="grid grid-cols-3 gap-2">{starters.map(item => <button type="button" key={item.id}
        aria-pressed={id === item.id} className={'rounded-xl border p-1.5 text-sm font-bold ' + (id === item.id ? 'border-violet-600 ring-2 ring-violet-300' : 'border-slate-200 dark:border-slate-700')}
        onClick={() => { setId(item.id); setName(''); setStage(0); }}>
        <img className="mb-1 aspect-square w-full rounded-lg object-cover" src={petImage(item.id)} alt="" />{item.name}
      </button>)}</div>
      <form className="space-y-3" onSubmit={event => {
        event.preventDefault();
        void run({ type: 'starter', item: id, name: name.trim() || species.name });
      }}>
        <label className="grid gap-1 text-sm">Nome do pet<input className={field} value={name} placeholder={species.name}
          maxLength={28} onChange={event => setName(event.target.value)} /></label>
        <button className={trailButton} disabled={busy}><Heart size={17} /> Adotar gratuitamente</button>
      </form>
    </div>
    <div className={card + ' space-y-3'}>
      <div className="flex justify-between gap-1"><div><h2 className="font-black">{species.name}</h2>
        <p className={minor}>{species.personality} · {species.ability}</p></div><Rarity rank={species.rarity} /></div>
      <label className="grid gap-1 text-sm">Visualizar evolução<select className={field} value={stage} onChange={event => setStage(Number(event.target.value))}>
        {evolution.map((item, index) => <option key={item.name} value={index}>{item.name} · {item.factor}×</option>)}</select></label>
      <Suspense fallback={<p role="status">Carregando prévia 3D…</p>}><Scene key={id} species={species} stage={stage} quality={snapshot.state.quality} /></Suspense>
    </div>
  </section>;
}

export function PetInventory({ snapshot, pet, busy, run }: { snapshot: PetSnapshot; pet?: PetRecord; busy: boolean; run: RunPet }) {
  const items = Object.entries(snapshot.state.inventory).flatMap(([id, amount]) => {
    const item = shopById.get(id);
    return item && amount > 0 ? [{ item, amount }] : [];
  });
  const [id, setId] = useState('');
  const [coordinate, setCoordinate] = useState('');
  const [type, setType] = useState('all');
  const visible = items.filter(({ item }) => type === 'all' || item.use === type);
  const chosen = visible.find(({ item }) => item.id === id);
  const selected = chosen?.item;
  const slots = snapshot.state.home.size;
  const occupied = new Set(Object.entries(snapshot.state.home.objects).filter(([key]) => key !== id)
    .map(([, { row, col }]) => row * slots + col));
  const options = Array.from({ length: slots * slots - 1 }, (_, index) => index + 1).filter(value => !occupied.has(value));
  const position = snapshot.state.home.objects[id];
  const canAscend = selected?.use === 'ascension' && pet && petStage(pet) === 4 && pet.bond >= 85 && pet.trained >= 12 && snapshot.worlds >= 6;
  const used = selected?.slot && pet?.equipment[selected.slot] === selected.id;
  async function apply() {
    if (!selected) return;
    if (selected.use === 'place' && coordinate !== '') {
      await run({ type: 'place', item: id, row: Math.floor(Number(coordinate) / slots), col: Number(coordinate) % slots });
    } else if (selected.use === 'scene' || selected.use === 'vehicle') {
      await run({ type: 'style', item: id, area: selected.use });
    } else if (pet && selected.use === 'equip' && selected.slot) {
      await run({ type: 'equip', item: id, pet: pet.id, slot: selected.slot });
    } else if (pet && selected.use === 'ascension') {
      await run({ type: 'ascend', item: id, pet: pet.id });
    } else if (pet) await run({ type: 'use', item: id, pet: pet.id });
  }
  return <section className={card + ' space-y-3'}>
    <h2 className="font-black">Inventário </h2>
    {items.length === 0 ? <p className={minor}>Compras e recompensas aparecem aqui.</p> : <>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">Finalidade<select value={type} className={field} onChange={event => { setType(event.target.value); setId(''); }}>
          <option value="all">Todos os itens</option>
          {[...new Set(items.map(({ item }) => item.use))].map(value => <option key={value} value={value}>{useName[value]}</option>)}
        </select></label>
        <label className="grid gap-1 text-sm">Item do inventário<select value={id} className={field} onChange={event => { setId(event.target.value); setCoordinate(''); }}>
          <option value="">Selecione um item</option>{visible.map(({ item, amount }) => <option key={item.id} value={item.id}>{item.name} ({amount})</option>)}
        </select></label>
      </div>
      {selected && <>
        <div className="flex gap-3">
          <img className="h-16 w-20 rounded-lg object-cover" alt="" src={'/finshop/' + selected.id + '.webp'} />
          <div><p className="font-bold">{selected.name}</p><p className={minor}>{selected.description}</p></div>
        </div>
        {selected.use === 'place' && <label className="grid gap-1 text-sm">Lugar no terreno
          <select value={coordinate} className={field} onChange={event => setCoordinate(event.target.value)}>
            <option value="">Escolha uma posição</option>{options.map(index => <option key={index} value={index}>
              Linha {Math.floor(index / slots) + 1}, coluna {index % slots + 1}</option>)}</select></label>}
        {selected.use === 'ascension' && <p className={minor}>Requisitos: nível 100, vínculo 85, 12 treinos, seis mundos e 400 FinCoins.</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy || Boolean(used) || selected.use === 'place' && coordinate === '' ||
            selected.use === 'ascension' && !canAscend || !pet && ['food', 'tonic', 'hygiene', 'equip'].includes(selected.use)}
            className={trailButton} onClick={() => void apply()}>{useName[selected.use]}</button>
          {position && <button type="button" className={trailSecondary} disabled={busy} onClick={() => void run({ type: 'remove', item: id })}>Guardar objeto</button>}
          {position && pet && <button type="button" className={trailSecondary} disabled={busy}
            onClick={() => void run({ type: 'interact', item: id, pet: pet.id })}>Interagir com o objeto</button>}
          {used && pet && selected.slot && <button type="button" className={trailSecondary} disabled={busy}
            onClick={() => { const slot = selected.slot; if (slot) void run({ type: 'equip', item: null, pet: pet.id, slot }); }}>Desequipar</button>}
          {(selected.use === 'scene' && snapshot.state.home.scene === id || selected.use === 'vehicle' && snapshot.state.home.vehicle === id) &&
            <button type="button" className={trailSecondary} disabled={busy} onClick={() => {
              if (selected.use === 'scene' || selected.use === 'vehicle') void run({ type: 'style', item: null, area: selected.use });
            }}>Desativar</button>}
        </div>
      </>}
    </>}
    {pet && equipmentSlots.some(slot => pet.equipment[slot]) && <p className={minor}>
      Equipados em {pet.name}: {equipmentSlots.flatMap(slot => {
        const item = shopById.get(pet.equipment[slot] ?? '');
        return item ? [item.name] : [];
      }).join(', ')}
    </p>}
  </section>;
}

const titles: Record<string, string> = {
  buy: 'Compra', use: 'Consumo', starter: 'Adoção inicial', ascend: 'Ascensão', finish: 'Treino concluído', train: 'Início do treino',
  aprendizado: 'Aprendizado', claim: 'Missão resgatada', collection: 'Coleção concluída', expand: 'Ampliação',
  improve: 'Melhoria', visit: 'Passeio', care: 'Cuidado', equip: 'Equipamento', interact: 'Interação com objeto', place: 'Posicionamento',
};
export function Journal({ snapshot, onlyPurchases = false }: { snapshot: PetSnapshot; onlyPurchases?: boolean }) {
  const entries = onlyPurchases ? snapshot.purchases : snapshot.journal.filter(item => Object.hasOwn(titles, item.acao));
  return <section className={card + ' space-y-3'}>
    <h2 className="font-black">{onlyPurchases ? 'Compras recentes na FinShop' : 'Histórico do Pet Life'}</h2>
    {entries.length === 0 ? <p className={minor}>Nenhum registro ainda.</p> :
      <ul className="max-h-96 divide-y divide-slate-200 overflow-y-auto dark:divide-slate-700">
        {entries.map((item, index) => {
          const details = item.detalhes && typeof item.detalhes === 'object' ? item.detalhes as Record<string, unknown> : undefined;
          const boost = details?.boost as { total?: number } | undefined;
          return <li key={item.criado_em + ':' + index} className="py-2">
            <p className="flex flex-wrap items-center gap-1.5 font-semibold">{titles[item.acao]} <ChevronRight size={14} aria-hidden="true" />
              {shopById.get(item.referencia)?.name ?? bySpecies.get(item.referencia)?.name ?? item.referencia}</p>
            <p className={minor}>{new Date(item.criado_em).toLocaleString('pt-BR')}
              {item.custo > 0 && ' · −' + n(item.custo) + ' FinCoins'}{item.credito > 0 && ' · +' + n(item.credito) + ' FinCoins'}
              {item.xp > 0 && ' · +' + item.xp + ' XP do pet'}</p>
            {typeof details?.base === 'number' && typeof boost?.total === 'number' && <p className={minor}>
              Base de {n(details.base)} × {n(boost.total)} · {n(item.credito)} creditadas
              {typeof details.fraction === 'number' && details.fraction > 0 && ' · fração de ' + n(details.fraction / 10_000) + ' preservada'}
            </p>}
          </li>;
        })}
      </ul>}
  </section>;
}
