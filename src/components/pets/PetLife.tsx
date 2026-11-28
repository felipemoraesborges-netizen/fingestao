import { Suspense, useEffect, useRef, useState } from 'react';
import { BookOpen, Coins, Dumbbell, Heart, Home, MapPin, PawPrint, ShoppingBag, Sparkles } from 'lucide-react';
import { bySpecies, collectionTitles, evolution, petRules, shopById, species, stations, training } from '../../learning/petCatalog';
import { personalities, qualities } from '../../learning/petContracts';
import type { CareAction, PetRecord, PetSnapshot, Quality } from '../../learning/petContracts';
import { homeProjectCost, petStage, petMultiplier, tierCost, xpProgress } from '../../learning/petMath';
import type { PetInput, RunPet } from '../../hooks/usePetLife';
import { trailButton, trailSecondary } from '../trail/TrailDialog';
import { BoostCard, card, cents, field, Journal, minor, n, PetInventory, PetPicker, PetPortrait, Rarity, Scene, Starter, Title } from './PetParts';
import type { PetMotion } from './models';

const tabs = ['Cuidados', 'Personalizar', 'Casa', 'Cidade dos pets', 'Academia', 'Missões', 'Coleções', 'Histórico'] as const;
type Tab = typeof tabs[number];
const needs = { alimentacao: 'Alimentação', felicidade: 'Felicidade', higiene: 'Higiene', energia: 'Energia', carinho: 'Carinho' } as const;
const activities: [CareAction, string][] = [
  ['feed', 'Alimentar com ração básica'], ['water', 'Oferecer água'], ['play', 'Brincar'], ['ball', 'Jogar bola'],
  ['bath', 'Dar banho'], ['brush', 'Escovar'], ['pet', 'Acariciar'], ['rest', 'Descansar'],
  ['walk', 'Passear'], ['call', 'Chamar pelo nome'], ['ability', 'Demonstrar habilidade'],
];
const delay = petRules.careDelay;

function Stats({ pet }: { pet: PetRecord }) {
  const xp = xpProgress(pet.xp);
  const stage = petStage(pet);
  const next = evolution[stage + 1];
  const specie = bySpecies.get(pet.id)!;
  return <section className={card + ' space-y-3'} aria-label="Cuidados e evolução">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div><h2 className="text-xl font-black">{pet.name}</h2><p className={minor}>{specie.name} · {pet.personality === 'Personalidade da espécie' ? specie.personality : pet.personality}</p></div>
      <Rarity rank={specie.rarity} />
    </div>
    <div className="rounded-2xl bg-violet-50 p-3 text-violet-950 dark:bg-violet-950 dark:text-violet-100">
      <p className="font-black">Nível {xp.level} · {evolution[stage].name} · {n(petMultiplier(pet))}×</p>
      {xp.next > 0 && <progress className="h-2 w-full accent-violet-700" aria-label="Experiência para o próximo nível" value={xp.current} max={xp.next} />}
      <p className="text-sm">{xp.next > 0 ? n(xp.current) + ' de ' + n(xp.next) + ' XP para subir' : 'Experiência máxima'}
        {next && stage < 4 ? ' · ' + next.name + ' no nível ' + next.level : next ? ' · Ascensão disponível ao cumprir os requisitos' : ''}</p>
    </div>
    <div className="grid gap-2 text-sm">
      {Object.entries(needs).map(([key, title]) => {
        const value = pet.needs[key as keyof typeof needs];
        return <label key={key} className="grid grid-cols-[7rem_1fr_2.4rem] items-center gap-2">
          {title}<progress className="h-2 w-full accent-emerald-600" max={100} value={value} /><span className="text-right">{value}</span>
        </label>;
      })}
      <label className="grid grid-cols-[7rem_1fr_2.4rem] items-center gap-2">Vínculo
        <progress className="h-2 w-full accent-rose-600" max={100} value={pet.bond} /><span className="text-right">{pet.bond}</span>
      </label>
    </div>
    <p className={minor}>{n(pet.xp)} XP acumulados · {n(pet.invested)} FinCoins investidas · {pet.trained} treinos</p>
    {pet.history.length > 1 && <details className={minor}><summary>Histórico de evolução</summary>
      <ol className="mt-2 space-y-1">{pet.history.map(event => <li key={event.stage}>
        {evolution[event.stage].name} · {new Date(event.at).toLocaleDateString('pt-BR')}</li>)}</ol>
    </details>}
  </section>;
}

function Customize({ pet, busy, run }: { pet: PetRecord; busy: boolean; run: RunPet }) {
  const [name, setName] = useState(pet.name);
  const [color, setColor] = useState(pet.color);
  const [personality, setPersonality] = useState(pet.personality);
  const [skin, setSkin] = useState(pet.skin);
  const available = petStage(pet);
  return <form className={card + ' space-y-4'} onSubmit={event => {
    event.preventDefault();
    void run({ type: 'customize', pet: pet.id, name: name.trim(), color, personality, skin });
  }}>
    <h2 className="font-black">Personalizar {pet.name}</h2>
    <label className="grid gap-1 text-sm">Nome<input className={field} value={name} maxLength={28} required onChange={event => setName(event.target.value)} /></label>
    <label className="flex items-center gap-3 text-sm">Cor da pelagem<input type="color" value={color}
      className="h-10 w-14 rounded-lg" onChange={event => setColor(event.target.value)} /></label>
    <label className="grid gap-1 text-sm">Personalidade<select className={field} value={personality}
      onChange={event => setPersonality(event.target.value as typeof personality)}>
      {personalities.map(item => <option key={item}>{item}</option>)}</select></label>
    <label className="grid gap-1 text-sm">Aparência<select className={field} value={skin ?? 'auto'}
      onChange={event => setSkin(event.target.value === 'auto' ? null : Number(event.target.value))}>
      <option value="auto">Evolução atual</option>{evolution.slice(0, available + 1).map((value, index) =>
        <option key={value.name} value={index}>{value.name}</option>)}</select></label>
    <button className={trailButton} disabled={busy || !name.trim()}>Salvar personalização</button>
  </form>;
}

function Academy({ pet, snapshot, busy, run, clock }: {
  pet: PetRecord; snapshot: PetSnapshot; busy: boolean; run: RunPet; clock: number;
}) {
  const remaining = pet.training ? Math.max(0, Math.ceil((pet.training.ready - clock) / 1000)) : 0;
  const gym = snapshot.state.home.gym;
  return <section className={card + ' space-y-3'}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="font-black">Academia de treinamento · nível {gym}</h2>
      <button className={trailSecondary} type="button" disabled={busy || gym >= 5 || snapshot.level < gym * 4 || snapshot.balance < tierCost(gym)}
        onClick={() => void run({ type: 'improve', area: 'gym' })}>Melhorar · {tierCost(gym)} FinCoins</button>
    </div>
    <p className={minor}>Melhorias da academia reduzem a duração dos treinos. O treino básico é gratuito até três vezes por dia por pet.</p>
    {pet.training && <div className="space-y-2 rounded-xl bg-violet-50 p-3 text-violet-950 dark:bg-violet-950 dark:text-violet-100">
      <p className="font-semibold">{training.find(item => item.id === pet.training?.course)?.name} · {remaining ? 'Faltam ' + remaining + ' s' : 'Pronto para concluir'}</p>
      <button type="button" className={trailButton} disabled={busy || remaining > 0} onClick={() => void run({ type: 'finish', pet: pet.id })}>Concluir treino</button>
    </div>}
    <ul className="grid gap-2 sm:grid-cols-2">{training.map(course => <li key={course.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
      <h3 className="font-bold">{course.name}</h3><p className={minor}>Pet nível {course.level} · {course.seconds} s · +{n(course.xp)} XP</p>
      <button type="button" className={'mt-2 ' + trailSecondary} disabled={busy || Boolean(pet.training) || xpProgress(pet.xp).level < course.level || snapshot.balance < course.price}
        onClick={() => void run({ type: 'train', pet: pet.id, course: course.id })}>{course.price ? course.price + ' FinCoins' : 'Treinar grátis'}</button>
    </li>)}</ul>
  </section>;
}

function Collections({ snapshot, busy, run }: { snapshot: PetSnapshot; busy: boolean; run: RunPet }) {
  return <section className="grid gap-3 md:grid-cols-2">{collectionTitles.map((title, group) => {
    const members = species.filter(item => item.group === group);
    const count = members.filter(item => snapshot.state.pets[item.id]).length;
    const earned = snapshot.state.trophies.includes(group);
    return <article key={title} className={card + ' space-y-2'}>
      <h2 className="font-black">{title}{earned ? ' · Troféu conquistado' : ''}</h2>
      <p className={minor}>{count} de {members.length} espécies · decoração, FinCoins e bônus de coleção</p>
      <ul className="flex flex-wrap gap-2">{members.map(item => <li key={item.id}
        className={'rounded-full px-2 py-1 text-sm ' + (snapshot.state.pets[item.id] ? 'bg-emerald-100 text-emerald-950' : 'bg-slate-100 text-slate-700')}>
        {item.name}{snapshot.state.pets[item.id] ? ' ✓' : ''}</li>)}</ul>
      <button type="button" className={trailButton} disabled={busy || earned || count < members.length}
        onClick={() => void run({ type: 'collection', group })}>Resgatar coleção</button>
    </article>;
  })}</section>;
}

export default function PetLife({ snapshot, busy, run, openShop, openStudy, initialCity, reduced }: {
  snapshot: PetSnapshot; busy: boolean; run: RunPet; openShop: (category?: string) => void; openStudy: () => void;
  initialCity?: boolean; reduced?: boolean;
}) {
  const [tab, setTab] = useState<Tab>(initialCity ? 'Cidade dos pets' : 'Cuidados');
  const [choice, setChoice] = useState('');
  const [animation, setAnimation] = useState<PetMotion>();
  const [message, setMessage] = useState('');
  const [clock, setClock] = useState(Date.now);
  const clear = useRef<number | undefined>(undefined);
  const data = snapshot.state;
  const selection = data.pets[choice] ? choice : data.team[0] ?? Object.keys(data.pets)[0];
  const pet = data.pets[selection];
  useEffect(() => {
    const timer = window.setInterval(() => { if (!document.hidden) setClock(Date.now()); }, 1000);
    return () => { window.clearInterval(timer); window.clearTimeout(clear.current); };
  }, []);
  const ready = pet && clock - pet.lastCare >= delay;
  const speciesInfo = pet ? bySpecies.get(pet.id) : undefined;

  const perform: RunPet = async (command: PetInput) => {
    const beforeStage = pet ? petStage(pet) : -1;
    const result = await run(command);
    if (!result) return undefined;
    setClock(Date.now());
    const after = pet ? result.state.pets[pet.id] : undefined;
    const stage = after ? petStage(after) : beforeStage;
    let next: PetMotion | undefined;
    if (stage > beforeStage) { next = 'evolve'; setMessage(pet?.name + ' evoluiu para ' + evolution[stage].name + '!'); }
    else if (command.type === 'care') {
      next = command.action === 'walk' ? 'walk' : command.action === 'ability' && speciesInfo?.form === 'aqua' ? 'swim' :
        command.action === 'ability' && ['dragon', 'bird'].includes(speciesInfo?.form ?? '') ? 'fly' : command.action;
      setMessage('Cuidado registrado.');
    } else if (command.type === 'use') {
      const item = shopById.get(command.item);
      next = item?.use === 'food' ? 'feed' : item?.use === 'hygiene' ? 'bath' : 'celebrate';
      setMessage('Item utilizado.');
    } else if (command.type === 'train' || command.type === 'finish') next = command.type === 'train' ? 'train' : 'celebrate';
    else if (command.type === 'visit') next = 'walk';
    else if (command.type === 'interact') next = 'play';
    else if (command.type === 'team') next = 'social';
    if (next) {
      window.clearTimeout(clear.current);
      setAnimation(next);
      clear.current = window.setTimeout(() => setAnimation(undefined), next === 'evolve' ? 6500 : 2800);
    }
    return result;
  };

  async function visit(id: string) {
    if (!pet) return;
    const station = stations.find(item => item.id === id);
    if (!station || !await perform({ type: 'visit', pet: pet.id, station: id })) return;
    switch (station.action) {
      case 'shop': openShop(); break;
      case 'tonics': openShop('Poções e elixires'); break;
      case 'train': setTab('Academia'); break;
      case 'evolution': setTab('Personalizar'); break;
      case 'collections': setTab('Coleções'); break;
      case 'ascend': setTab('Casa'); break;
      case 'vacation': setTab('Cuidados'); setMessage('No hotel, você pode ativar o modo férias gratuitamente.'); break;
      default: setMessage('Passeio por ' + station.name + ' registrado.');
    }
  }

  return <div className="space-y-4">
    <Title amount={cents(snapshot)} />
    {!data.chosen && <Starter snapshot={snapshot} busy={busy} run={run} />}
    {data.chosen && pet && <>
      <nav aria-label="Seções do Pet Life" className="flex flex-wrap gap-2">
        {tabs.map(value => <button key={value} type="button" aria-pressed={tab === value} className={tab === value ? trailButton : trailSecondary}
          onClick={() => setTab(value)}>{value}</button>)}
        <button type="button" className={trailSecondary} onClick={() => openShop()}><ShoppingBag size={16} /> Abrir FinShop</button>
      </nav>
      {message && <p className="rounded-xl bg-emerald-100 px-3 py-2 text-sm text-emerald-950" role="status">{message}</p>}
      {['Cuidados', 'Personalizar', 'Casa', 'Cidade dos pets'].includes(tab) && <div className="grid gap-4 xl:grid-cols-[1.6fr_1fr]">
        <div className={card + ' space-y-3'}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-black">{tab === 'Casa' ? <Home size={19} /> : tab === 'Cidade dos pets' ? <MapPin size={19} /> : <PawPrint size={19} />}
              {tab === 'Casa' ? 'Residência do pet' : tab === 'Cidade dos pets' ? 'Passear pelos bairros' : speciesInfo?.name}</h2>
            <label className="flex items-center gap-2 text-sm">Qualidade gráfica
              <select className="rounded-lg border bg-white p-2 dark:bg-slate-950" value={data.quality} disabled={busy}
                onChange={event => void run({ type: 'quality', value: event.target.value as Quality })}>
                {qualities.map(value => <option key={value}>{value}</option>)}</select></label>
          </div>
          <Suspense fallback={<p role="status">Carregando modelos 3D…</p>}>
            <Scene pet={pet} area={tab === 'Casa' ? 'home' : tab === 'Cidade dos pets' ? 'city' : 'preview'}
              stage={animation === 'evolve' ? petStage(pet) : undefined} quality={data.quality} snapshot={snapshot}
              motion={animation} reduced={reduced} onTap={() => {
                if (!busy && ready) void perform({ type: 'care', pet: pet.id, action: 'pet' });
              }} onStation={id => { if (!busy && ready) void visit(id); }} />
          </Suspense>
        </div>
        <div className="space-y-3"><PetPicker snapshot={snapshot} selection={selection} choose={setChoice} busy={busy} run={perform} />
          <Stats pet={pet} /><BoostCard snapshot={snapshot} /></div>
      </div>}
      {tab === 'Cuidados' && <section className={card + ' space-y-3'}>
        <h2 className="font-black">Interagir com {pet.name}</h2>
        <div className="flex flex-wrap gap-2">{activities.map(([id, title]) => <button key={id} type="button" className={trailSecondary}
          disabled={busy || !ready} onClick={() => void perform({ type: 'care', pet: pet.id, action: id })}>{title}</button>)}</div>
        <p className={minor}>Habilidade da espécie · {speciesInfo?.ability}</p>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={data.vacation} disabled={busy}
          onChange={event => void run({ type: 'vacation', value: event.target.checked })} /> Modo férias</label>
        <p className={minor}>Pausa a variação das necessidades. O pet mantém seus níveis e permanece na sua coleção.</p>
        <div className="grid max-w-lg grid-cols-4 gap-2">{data.team.filter(id => id !== pet.id).map(id =>
          <button key={id} type="button" className={trailSecondary + ' flex-col'} onClick={() => { setChoice(id); setAnimation('social'); }}>
            <PetPortrait pet={data.pets[id]} />{data.pets[id].name}</button>)}</div>
      </section>}
      {tab === 'Personalizar' && <Customize key={pet.id} pet={pet} busy={busy} run={perform} />}
      {tab === 'Casa' && <section className={card + ' space-y-3'}>
        <h2 className="font-black">Terreno {data.home.size} × {data.home.size} · casa nível {data.home.tier}</h2>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={trailSecondary} disabled={busy || data.home.size >= 8 || snapshot.level < data.home.size * 3 ||
            snapshot.balance < homeProjectCost(data.home.size)} onClick={() => void run({ type: 'expand' })}>
            Ampliar · {homeProjectCost(data.home.size)} FinCoins</button>
          <button type="button" className={trailSecondary} disabled={busy || data.home.tier >= 5 || snapshot.level < data.home.tier * 4 ||
            snapshot.balance < tierCost(data.home.tier)} onClick={() => void run({ type: 'improve', area: 'home' })}>
            Melhorar casa · {tierCost(data.home.tier)} FinCoins</button>
        </div>
        {data.home.size < 8 && <p className={minor}>Próxima ampliação no nível {data.home.size * 3} do Play.</p>}
      </section>}
      {tab === 'Cidade dos pets' && <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{stations.map(station =>
        <button key={station.id} type="button" className={card + ' flex items-center gap-2 text-left'} disabled={busy || !ready || snapshot.level < station.level}
          onClick={() => void visit(station.id)}><MapPin size={17} aria-hidden="true" /><span><strong>{station.name}</strong>
            <span className={'block ' + minor}>{data.station === station.id ? 'Última visita' : 'Nível ' + station.level}</span></span></button>)}</div>}
      {tab === 'Academia' && <Academy pet={pet} snapshot={snapshot} busy={busy} run={perform} clock={clock} />}
      {tab === 'Missões' && <section className={card + ' space-y-3'}>
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-black">Missões do companheiro</h2>
          <button className={trailSecondary} onClick={openStudy}><BookOpen size={16} /> Aprender</button></div>
        <ul className="grid gap-3 sm:grid-cols-2">{snapshot.missions.map(mission => <li key={mission.id} className="rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <h3 className="font-bold">{mission.title}</h3><p className={minor}>{mission.description}</p>
          <p className="mt-1 flex items-center gap-1 text-sm"><Coins size={15} /> +{mission.coins} FinCoins base · +{mission.xp} XP do pet</p>
          <button className={'mt-2 ' + trailButton} disabled={busy || !mission.ready || mission.claimed}
            onClick={() => void perform({ type: 'claim', mission: mission.id })}>{mission.claimed ? 'Resgatada' : mission.ready ? 'Resgatar' : 'Em andamento'}</button>
        </li>)}</ul>
      </section>}
      {tab === 'Coleções' && <Collections snapshot={snapshot} busy={busy} run={perform} />}
      {tab === 'Histórico' && <Journal snapshot={snapshot} />}
      {['Cuidados', 'Personalizar', 'Casa', 'Academia'].includes(tab) && <PetInventory snapshot={snapshot} pet={pet} busy={busy} run={perform} />}
      {tab === 'Academia' && <button className={trailSecondary} onClick={openStudy}><Dumbbell size={16} /> Ganhar experiência estudando</button>}
      {tab === 'Casa' && petStage(pet) === 4 && <section className={card + ' flex gap-2'}>
        <Sparkles size={20} aria-hidden="true" /><p>Ascensão no nível 100: vínculo 85, 12 treinos, seis mundos, um cristal e 400 FinCoins.</p>
      </section>}
      {tab === 'Cuidados' && <p className={minor}><Heart size={14} className="mr-1 inline" aria-hidden="true" /> Os cuidados essenciais são gratuitos.</p>}
    </>}
  </div>;
}
