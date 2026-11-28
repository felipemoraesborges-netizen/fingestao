import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Heart, Package, Search, ShoppingBag, X } from 'lucide-react';
import { baseMultipliers, bySpecies, evolution, petRules, rarities, shop } from '../../learning/petCatalog';
import type { ShopItem } from '../../learning/petCatalog';
import { calculateBoost, maxPetXp, petStage } from '../../learning/petMath';
import type { PetSnapshot } from '../../learning/petContracts';
import type { RunPet } from '../../hooks/usePetLife';
import { trailButton, trailSecondary } from '../trail/TrailDialog';
import { card, cents, field, Journal, minor, n, PetInventory, Rarity, Scene, Title, useName } from './PetParts';

const allCategories = [...new Set(shop.map(item => item.category))];
const limit = 12;
const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const names = new Map(shop.map(item => [item.id, fold(item.name + ' ' + item.description + ' ' + item.category)]));
type Tab = 'products' | 'inventory' | 'history';

function owned(snapshot: PetSnapshot, item: ShopItem) {
  return item.speciesId ? Number(Boolean(snapshot.state.pets[item.speciesId])) : snapshot.state.inventory[item.id] ?? 0;
}

function ShopDialog({ item, snapshot, busy, run, close }: {
  item: ShopItem; snapshot: PetSnapshot; busy: boolean; run: RunPet; close: () => void;
}) {
  const [stage, setStage] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const [base, setBase] = useState(5);
  const primary = snapshot.state.pets[snapshot.state.team[0]];
  const pet = item.speciesId ? bySpecies.get(item.speciesId) : undefined;
  const permanent = !['food', 'tonic', 'hygiene', 'ascension'].includes(item.use);
  const count = owned(snapshot, item);
  const disabled = permanent && count > 0 || snapshot.balance < item.price || snapshot.level < item.level ||
    Boolean(pet && !snapshot.state.chosen);
  useEffect(() => {
    dialog.current?.showModal();
    const element = dialog.current;
    return () => element?.close();
  }, []);
  const planned = structuredClone(snapshot.state);
  if (pet && primary && pet.id !== primary.id) {
    planned.pets[pet.id] = { ...primary, id: pet.id, xp: stage === 5 ? maxPetXp : 0, ascended: stage === 5,
      activeBonus: undefined, equipment: {} };
    planned.team = [pet.id, ...planned.team.slice(1).filter(id => id !== pet.id)];
  } else if (item.slot && primary) planned.pets[primary.id].equipment[item.slot] = item.id;
  else if (primary && item.xp && item.use !== 'ascension') planned.pets[primary.id].xp = Math.min(maxPetXp, primary.xp + item.xp);
  const estimate = pet && stage > 0 ? Math.min(petRules.maxMultiplier, pet.multiplier * evolution[stage].factor) :
    calculateBoost(planned, Date.now()).total;
  const improvement = Math.max(0, estimate - snapshot.boost.total);
  const repetitions = improvement ? Math.ceil(item.price / (improvement * base)) : undefined;
  return <dialog ref={dialog} onCancel={event => { event.preventDefault(); close(); }}
    className="fixed inset-0 m-auto max-h-[90dvh] w-[min(94vw,52rem)] overflow-auto rounded-3xl bg-white p-4 text-slate-900 shadow-2xl backdrop:bg-black/60 dark:bg-slate-900 dark:text-white sm:p-6"
    aria-labelledby="finshop-product">
    <div className="mb-3 flex items-start justify-between gap-3">
      <div><Rarity rank={item.rarity} /><h2 id="finshop-product" className="mt-1 text-2xl font-black">{item.name}</h2></div>
      <button type="button" onClick={close} className={trailSecondary} aria-label="Fechar prévia"><X size={20} /></button>
    </div>
    <div className="grid gap-4 md:grid-cols-2">
      <div className="space-y-3">
        {pet && <label className="grid gap-1 text-sm">Evolução na prévia<select className={field} value={stage} onChange={event => setStage(Number(event.target.value))}>
          {evolution.map((entry, index) => <option key={entry.name} value={index}>{entry.name}</option>)}</select></label>}
        <Suspense fallback={<p role="status">Preparando o modelo 3D…</p>}>
          <Scene item={item} species={pet} stage={stage} quality={snapshot.state.quality} />
        </Suspense>
      </div>
      <div className="space-y-3">
        <p>{item.description}</p>
        <dl className="grid grid-cols-2 gap-1 text-sm">
          <dt>Preço</dt><dd className="font-bold">{n(item.price)} FinCoins</dd>
          <dt>Desbloqueio</dt><dd>Nível {item.level} no Play</dd>
          <dt>Uso</dt><dd>{useName[item.use]}</dd>
          {item.xp > 0 && <><dt>XP do pet ao usar</dt><dd>{n(item.xp)}</dd></>}
          {pet && <><dt>Multiplicador inicial</dt><dd>{n(pet.multiplier)}×</dd>
            <dt>Máximo da espécie</dt><dd>{n(Math.min(30, pet.multiplier * 3))}×</dd></>}
          {item.slot === 'patas' && <><dt>Compatibilidade</dt><dd>Pets terrestres e voadores</dd></>}
        </dl>
        {(pet || item.slot || item.xp > 0) && <div className="space-y-1.5 rounded-xl bg-violet-50 p-3 text-violet-950 dark:bg-violet-950 dark:text-violet-100">
          <h3 className="font-black">Comparar o investimento</h3>
          <p className="text-sm">Multiplicador atual {n(snapshot.boost.total)}× · estimativa {n(estimate)}×</p>
          <label className="flex flex-wrap items-center gap-2 text-sm">FinCoins por atividade antes do bônus
            <input type="number" min="1" max="100" value={base} onChange={event => setBase(Math.min(100, Math.max(1, Number(event.target.value) || 1)))}
              className="w-16 rounded-md border bg-white px-2 py-1 text-violet-950" /></label>
          <p className="text-sm">{repetitions ? 'Cerca de ' + n(repetitions) + ' atividades elegíveis para recuperar o custo virtual.' :
            'Este cenário não aumenta o ganho por atividade.'}</p>
        </div>}
        <div className="space-y-2">
          <button type="button" className={trailButton} disabled={disabled || busy} onClick={() => void run({ type: 'buy', item: item.id }).then(result => {
            if (result) close();
          })}>Confirmar compra · {n(item.price)} FinCoins</button>
          {disabled && <p className={minor}>{permanent && count ? 'Já está na sua coleção.' : pet && !snapshot.state.chosen ?
            'Escolha primeiro um pet gratuito no Pet Life.' : snapshot.level < item.level ? 'Suba de nível para desbloquear.' : 'Saldo insuficiente.'}</p>}
        </div>
      </div>
    </div>
  </dialog>;
}

export default function FinShop({ snapshot, busy, run, openPets, initialCategory }: {
  snapshot: PetSnapshot; busy: boolean; run: RunPet; openPets: () => void; initialCategory?: string;
}) {
  const [tab, setTab] = useState<Tab>('products');
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState(initialCategory ?? '');
  const [rarity, setRarity] = useState('');
  const [sort, setSort] = useState('name');
  const [favorite, setFavorite] = useState(false);
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<ShopItem>();
  const products = useMemo(() => {
    const keyword = fold(query);
    const fav = new Set(snapshot.state.favorites);
    const stage = (item: ShopItem) => {
      const pet = snapshot.state.pets[item.speciesId ?? ''];
      return pet ? petStage(pet) : -1;
    };
    return shop.filter(item => (!category || item.category === category) && (!rarity || item.rarity === Number(rarity)) &&
      (!favorite || fav.has(item.id)) && (!keyword || names.get(item.id)?.includes(keyword)))
      .sort((a, b) => (sort === 'price' ? a.price - b.price : sort === 'rare' ? b.rarity - a.rarity :
        sort === 'boost' ? (b.speciesId ? baseMultipliers[b.rarity] : 0) - (a.speciesId ? baseMultipliers[a.rarity] : 0) :
          sort === 'stage' ? stage(b) - stage(a) : 0) || a.name.localeCompare(b.name, 'pt-BR'));
  }, [query, category, rarity, favorite, sort, snapshot.state.favorites, snapshot.state.pets]);
  const pages = Math.max(1, Math.ceil(products.length / limit));
  const current = Math.min(page, pages - 1);
  const tabs: [Tab, string][] = [['products', 'Produtos'], ['inventory', 'Inventário'], ['history', 'Compras']];
  const main = snapshot.state.pets[snapshot.state.team[0]];
  return <div className="space-y-4">
    <Title shop amount={cents(snapshot)} />
    <nav aria-label="Seções da FinShop" className="flex flex-wrap gap-2">
      {tabs.map(([key, title]) => <button type="button" key={key} aria-pressed={tab === key}
        className={tab === key ? trailButton : trailSecondary} onClick={() => setTab(key)}>{title}</button>)}
      <button type="button" className={trailSecondary} onClick={openPets}><Package size={16} /> Abrir Pet Life</button>
    </nav>
    {tab === 'products' && <>
      <div className={card + ' grid gap-3 md:grid-cols-4'}>
        <label className="grid gap-1 text-sm"><span className="inline-flex items-center gap-1"><Search size={15} /> Procurar</span>
          <input type="search" placeholder="Nome ou categoria" className={field} value={query}
            onChange={event => { setQuery(event.target.value); setPage(0); }} /></label>
        <label className="grid gap-1 text-sm">Categoria<select className={field} value={category}
          onChange={event => { setCategory(event.target.value); setPage(0); }}>
          <option value="">Todas as categorias</option>{allCategories.map(value => <option key={value}>{value}</option>)}</select></label>
        <label className="grid gap-1 text-sm">Raridade<select className={field} value={rarity}
          onChange={event => { setRarity(event.target.value); setPage(0); }}>
          <option value="">Todas</option>{rarities.map((value, index) => <option key={value} value={index}>{value}</option>)}</select></label>
        <label className="grid gap-1 text-sm">Ordenar<select className={field} value={sort}
          onChange={event => { setSort(event.target.value); setPage(0); }}>
          <option value="name">Nome</option><option value="price">Menor preço</option><option value="rare">Maior raridade</option>
          <option value="boost">Maior multiplicador</option><option value="stage">Maior evolução possuída</option></select></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={favorite} onChange={event => {
          setFavorite(event.target.checked); setPage(0);
        }} /> Exibir favoritos</label>
      </div>
      <p role="status" className={minor}>{n(products.length)} {products.length === 1 ? 'produto' : 'produtos'}</p>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {products.slice(current * limit, (current + 1) * limit).map(item => {
          const fav = snapshot.state.favorites.includes(item.id);
          const count = owned(snapshot, item);
          return <li key={item.id} className={card + ' relative grid content-start gap-2'}>
            <img alt="" loading="lazy" className="aspect-[4/3] w-full rounded-xl object-cover" src={'/finshop/' + item.id + '.webp'} />
            <button type="button" disabled={busy} aria-label={'Favoritar ' + item.name} aria-pressed={fav}
              onClick={() => void run({ type: 'favorite', item: item.id })}
              className="absolute right-6 top-6 rounded-full bg-white p-2 text-rose-700 shadow"><Heart size={18} fill={fav ? 'currentColor' : 'none'} /></button>
            <div><Rarity rank={item.rarity} /><h2 className="mt-1 font-black">{item.name}</h2></div>
            <p className={minor}>{n(item.price)} FinCoins{item.speciesId ? ' · ' + n(item.power) + '×' : ''}
              {count > 0 && ' · ' + count + ' na coleção'}</p>
            <button type="button" className={trailSecondary + ' justify-center'} onClick={() => setSelected(item)}>
              <ShoppingBag size={16} /> Ver produto</button>
          </li>;
        })}
      </ul>
      {products.length === 0 && <p className={card}>Nenhum produto corresponde aos filtros.</p>}
      {pages > 1 && <nav aria-label="Páginas de produtos" className="flex items-center justify-center gap-3">
        <button type="button" className={trailSecondary} disabled={current === 0} onClick={() => setPage(current - 1)}><ArrowLeft size={16} /> Anterior</button>
        <span className={minor}>{current + 1} de {pages}</span>
        <button type="button" className={trailSecondary} disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}>Próxima <ArrowRight size={16} /></button>
      </nav>}
    </>}
    {tab === 'inventory' && <PetInventory snapshot={snapshot} pet={main} busy={busy} run={run} />}
    {tab === 'history' && <Journal snapshot={snapshot} onlyPurchases />}
    {selected && <ShopDialog key={selected.id} item={selected} snapshot={snapshot} busy={busy} run={run} close={() => setSelected(undefined)} />}
  </div>;
}
