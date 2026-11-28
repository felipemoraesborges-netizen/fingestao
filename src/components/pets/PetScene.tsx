import { Component, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { Group, Vector3 } from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { Camera, Maximize, Minus, Plus, RotateCcw, RotateCw } from 'lucide-react';
import { bySpecies, shopById, stations } from '../../learning/petCatalog';
import type { PetSpecies, ShopItem } from '../../learning/petCatalog';
import type { PetRecord, PetSnapshot, Quality } from '../../learning/petContracts';
import { petStage } from '../../learning/petMath';
import { trailSecondary } from '../trail/TrailDialog';
import { animations, lowerDetail, makePet, petClips, posePet, productModel } from './models';
import type { PetMotion } from './models';

type Stage = 'preview' | 'home' | 'city';
type View = 'Isométrica' | 'Livre' | 'Acompanhar' | 'Personalizar' | 'Evolução' | 'Fotografia';
interface SceneProps {
  species?: PetSpecies; pet?: PetRecord; stage?: number; item?: ShopItem; area?: Stage; quality: Quality;
  snapshot?: PetSnapshot; motion?: PetMotion; reduced?: boolean; onTap?: (part: 'head' | 'body') => void;
  onStation?: (station: string) => void;
}
const cameraViews: View[] = ['Isométrica', 'Livre', 'Acompanhar', 'Personalizar', 'Evolução', 'Fotografia'];
const frameRate: Record<Quality, number> = { Baixa: 24, Média: 36, Alta: 60, Ultra: 60 };
const resolutions: Record<Quality, number> = { Baixa: .85, Média: 1, Alta: 1.45, Ultra: 2 };
const cell = 1.48;
const courtyard = { row: 0, col: 0 };
type Tile = typeof courtyard;
const cityWidth = 6;
const cityTile = (index: number) => ({ row: Math.floor(index / 4) * 2, col: [0, 2, 4, 5][index % 4] });
const cityEntrance = (index: number) => ({ ...cityTile(index), row: cityTile(index).row + 1 });

function tiling(tiles: Tile[], width: number) {
  const occupied = new Set(tiles.map(({ row, col }) => row * width + col));
  const start = occupied.has(0) ? cityEntrance(0) : courtyard;
  const queue = [start];
  const visited = new Set([start.row * width + start.col]);
  for (let index = 0; index < queue.length; index++) {
    const { row, col } = queue[index];
    for (const [dr, dc] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
      const r = row + dr, c = col + dc, id = r * width + c;
      if (r < 0 || c < 0 || r >= width || c >= width || occupied.has(id) || visited.has(id)) continue;
      visited.add(id);
      queue.push({ row: r, col: c });
    }
  }
  return { occupied, visited };
}

function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

class GraphicsBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() { return { error: true }; }
  render() { return this.state.error ? this.props.fallback : this.props.children; }
}

function canRender() {
  try {
    const context = document.createElement('canvas').getContext('webgl2');
    context?.getExtension('WEBGL_lose_context')?.loseContext();
    return Boolean(context);
  } catch { return false; }
}

function Controls({ view, size, rotation, zoom, photo, actor, quality, reduced }: {
  view: View; size: number; rotation: number; zoom: number; photo: number; actor: React.RefObject<Group | null>; quality: Quality; reduced?: boolean;
}) {
  const { camera, gl, scene, setFrameloop, invalidate } = useThree();
  const tracked = useRef(new Vector3());
  useEffect(() => {
    const visibility = () => { setFrameloop(document.hidden ? 'never' : 'demand'); if (!document.hidden) invalidate(); };
    document.addEventListener('visibilitychange', visibility);
    visibility();
    const timer = reduced ? undefined : window.setInterval(() => { if (!document.hidden) invalidate(); }, 1000 / frameRate[quality]);
    return () => { document.removeEventListener('visibilitychange', visibility); window.clearInterval(timer); };
  }, [invalidate, quality, reduced, setFrameloop]);

  useEffect(() => {
    const angle = Math.PI * .22 + rotation * Math.PI / 6;
    const scale = size * (view === 'Personalizar' ? .66 : view === 'Evolução' ? 1.05 : 1);
    const height = view === 'Isométrica' ? scale * 1.12 : view === 'Livre' ? scale * .77 : scale * .54;
    const centerY = size <= 3 ? .68 : 0;
    camera.position.set(Math.sin(angle) * scale, height + centerY, Math.cos(angle) * scale);
    camera.zoom = zoom;
    camera.lookAt(0, centerY, 0);
    camera.updateProjectionMatrix();
    tracked.current.set(0, centerY, 0);
    invalidate();
  }, [camera, invalidate, rotation, size, view, zoom]);

  useFrame(() => {
    if (view !== 'Acompanhar' || !actor.current) return;
    const target = actor.current.position;
    camera.position.x += (target.x - tracked.current.x) * .08;
    camera.position.z += (target.z - tracked.current.z) * .08;
    tracked.current.x += (target.x - tracked.current.x) * .08;
    tracked.current.z += (target.z - tracked.current.z) * .08;
    camera.lookAt(tracked.current);
  });

  useEffect(() => {
    if (!photo) return;
    gl.render(scene, camera);
    gl.domElement.toBlob(blob => { if (blob) saveFile(blob, 'fingestao-pet.webp'); }, 'image/webp', .9);
  }, [camera, gl, photo, scene]);

  return view === 'Acompanhar' ? null : <OrbitControls key={view + ':' + rotation + ':' + zoom} enableDamping makeDefault
    target={[0, size <= 3 ? .68 : 0, 0]} minDistance={1.5} maxDistance={36} maxPolarAngle={Math.PI * .48} minZoom={.45} maxZoom={3.5} />;
}

function Piece({ item, position, scale = 1, select }: {
  item: Pick<ShopItem, 'model' | 'variant' | 'color'> & { id?: string }; position?: [number, number, number]; scale?: number; select?: () => void;
}) {
  const { id, model, variant, color } = item;
  const result = useMemo(() => productModel({ id, model, variant, color }), [id, model, variant, color]);
  return <primitive object={result} position={position} scale={scale} onClick={select ? (event: { stopPropagation: () => void }) => {
    event.stopPropagation();
    select();
  } : undefined} />;
}

function Environment({ area, snapshot, onStation }: Pick<SceneProps, 'snapshot' | 'onStation'> & { area: Stage }) {
  const size = area === 'home' ? snapshot?.state.home.size ?? 4 : cityWidth;
  const placement = Object.entries(snapshot?.state.home.objects ?? {});
  const scene = snapshot?.state.home.scene ? shopById.get(snapshot.state.home.scene) : undefined;
  const vehicle = snapshot?.state.home.vehicle ? shopById.get(snapshot.state.home.vehicle) : undefined;
  if (area === 'preview') return <group>
    <mesh position={[0, -.13, 0]} receiveShadow><cylinderGeometry args={[1.46, 1.6, .27, 48]} /><meshStandardMaterial color="#d4c9f2" roughness={.8} /></mesh>
    <mesh position={[0, -.28, 0]}><cylinderGeometry args={[1.57, 1.57, .08, 48]} /><meshStandardMaterial color="#ad9bd6" /></mesh>
  </group>;
  const corner = (size - 1) * cell / 2;
  const coordinate = (row: number, col: number): [number, number, number] => [col * cell - corner, 0, row * cell - corner];
  return <group>
    <mesh position={[0, -.21, 0]} receiveShadow>
      <boxGeometry args={[size * cell + .6, .38, size * cell + .6]} />
      <meshStandardMaterial color={area === 'city' ? '#4e8765' : '#b2a9c9'} />
    </mesh>
    {Array.from({ length: size * size }, (_, index) => {
      const row = Math.floor(index / size), col = index % size;
      return <mesh key={index} position={coordinate(row, col)} receiveShadow>
        <boxGeometry args={[cell - .025, .048, cell - .025]} />
        <meshStandardMaterial color={area === 'city' ? (row % 2 ? '#c7c7c9' : '#b9db99') :
          scene ? scene.color : index % 2 ? '#ede7f6' : '#ded5ed'} />
      </mesh>;
    })}
    {area === 'home' ? <>
      <mesh position={[0, .50, -corner - .85]} castShadow><boxGeometry args={[size * cell + .43, 1.0, .20]} />
        <meshStandardMaterial color={scene?.color ?? '#dbcae8'} /></mesh>
      <mesh position={[-corner - .85, .50, 0]} castShadow><boxGeometry args={[.20, 1.0, size * cell + .43]} />
        <meshStandardMaterial color={scene?.color ?? '#d3bfdc'} /></mesh>
      {placement.map(([id, { row, col }]) => {
        const item = shopById.get(id);
        return item ? <Piece item={item} position={coordinate(row, col)} key={id} scale={.78} /> : null;
      })}
      <Piece item={{ model: 'house', variant: (snapshot?.state.home.tier ?? 1) - 1, color: 0x8ebdae }}
        position={[-corner - .83, 0, corner + .1]} scale={.73} />
    </> : <>
      {stations.map((station, index) => {
        const { row, col } = cityTile(index);
        return <Piece key={station.id} item={{ ...station, variant: index % 3 }} position={coordinate(row, col)} scale={.73}
          select={snapshot && snapshot.level >= station.level ? () => onStation?.(station.id) : undefined} />;
      })}
      {vehicle && <Piece item={vehicle} position={coordinate(5, 5)} scale={.65} />}
    </>}
  </group>;
}

function Actor({ pet, species, stage, motion, area, snapshot, actor, quality, reduced, onTap }: SceneProps & {
  species: PetSpecies; stage: number; area: Stage; actor: React.RefObject<Group | null>;
}) {
  const equipment = pet?.equipment;
  const color = pet?.color;
  const rig = useMemo(() => {
    const rig = makePet(species, stage, color, Object.values(equipment ?? {}).flatMap(id => {
      const item = shopById.get(id);
      return item ? [item] : [];
    }));
    if (quality === 'Baixa') lowerDetail(rig.object);
    return rig;
  }, [color, equipment, quality, species, stage]);
  const width = area === 'home' ? snapshot?.state.home.size ?? 4 : cityWidth;
  const objects = snapshot?.state.home.objects;
  const route = useMemo(() => tiling(area === 'home' ? Object.values(objects ?? {}) :
    area === 'city' ? [...stations.map((_, index) => cityTile(index)), { row: 5, col: 5 }] : [], width), [area, objects, width]);
  const tick = useRef(0);
  const path = useRef({ here: courtyard, next: courtyard, progress: 1, step: 0 });
  const clock = useRef(0);
  const corner = (width - 1) * cell / 2;
  const mood = pet && pet.needs.energia < 38 ? 'rest' : pet && pet.needs.alimentacao < 38 ? 'curious' : 'breathe';
  useEffect(() => {
    const start = area === 'city' ? cityEntrance(0) : courtyard;
    path.current = { here: start, next: start, progress: 1, step: 0 };
    if (actor.current) {
      const tile = path.current.here;
      actor.current.position.set(area === 'preview' ? 0 : tile.col * cell - corner,
        0, area === 'preview' ? 0 : tile.row * cell - corner);
    }
  }, [actor, area, corner, route, species]);
  useFrame((_, dt) => {
    if (reduced || !actor.current) { posePet(rig, 'idle', 0); return; }
    clock.current += dt;
    const elapsed = clock.current;
    if (elapsed - tick.current < 1 / frameRate[quality]) return;
    const delta = Math.min(.1, elapsed - tick.current);
    tick.current = elapsed;
    if (area !== 'preview' && (!motion || motion === 'walk') && mood !== 'rest') {
      const step = path.current;
      if (step.progress >= 1) {
        step.here = step.next;
        const choices = [[0, 1], [1, 0], [0, -1], [-1, 0]].flatMap(([dr, dc]) => {
          const row = step.here.row + dr, col = step.here.col + dc, id = row * width + col;
          const reachable = route.visited.has(id);
          return row >= 0 && col >= 0 && row < width && col < width && reachable ? [{ row, col }] : [];
        });
        const goalIndex = area === 'city' && motion === 'walk' ? stations.findIndex(item => item.id === snapshot?.state.station) : -1;
        const target = goalIndex >= 0 ? cityEntrance(goalIndex) : null;
        const distance = (tile: Tile) => target ? Math.abs(target.row - tile.row) + Math.abs(target.col - tile.col) : 0;
        step.next = target && distance(step.here) === 0 ? step.here : target ?
          choices.sort((a, b) => distance(a) - distance(b))[0] ?? step.here : choices[step.step++ % choices.length] ?? step.here;
        step.progress = 0;
      }
      step.progress = Math.min(1, step.progress + delta * .48);
      const { here, next, progress } = step;
      actor.current.position.set((here.col + (next.col - here.col) * progress) * cell - corner, 0,
        (here.row + (next.row - here.row) * progress) * cell - corner);
      if (here !== next) actor.current.rotation.y = Math.atan2(next.col - here.col, next.row - here.row);
      posePet(rig, here === next ? mood : 'walk', elapsed);
    } else {
      posePet(rig, motion ?? mood, elapsed);
    }
  });
  return <group ref={actor}>
    <primitive object={rig.object} onClick={onTap ? (event: { stopPropagation: () => void; point: { y: number } }) => {
      event.stopPropagation();
      onTap(event.point.y >= .9 ? 'head' : 'body');
    } : undefined} />
  </group>;
}

export default function PetScene(props: SceneProps) {
  const { pet, item, quality, snapshot, reduced } = props;
  const [webgl] = useState(canRender);
  const [view, setView] = useState<View>('Isométrica');
  const [rotation, setRotation] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [photo, setPhoto] = useState(0);
  const [motion, setMotion] = useState<PetMotion>();
  const [exportError, setExportError] = useState('');
  const actor = useRef<Group>(null);
  const area = props.area ?? 'preview';
  const species = props.species ?? bySpecies.get(pet?.id ?? item?.speciesId ?? '');
  const stage = props.stage ?? (pet ? pet.skin ?? petStage(pet) : 0);
  const size = area === 'preview' ? 2.92 : (area === 'home' ? snapshot?.state.home.size ?? 4 : cityWidth) * cell * .83;
  const fallback = <div className="flex h-full flex-col items-center justify-center gap-1 bg-[#ebedf4] p-4 text-slate-800">
    <img alt={species?.name ?? item?.name ?? ''} className="h-40 w-40 object-contain"
      src={'/finshop/' + (species ? 'pet-' + species.id + (stage ? '-e' + stage : '') : item?.id ?? 'casa-1') + '.webp'} />
    <p className="text-sm">Vista alternativa sem WebGL</p>
  </div>;

  async function exportModel() {
    if (!species) return;
    setExportError('');
    try {
      const rig = makePet(species, stage, pet?.color);
      const result = await new GLTFExporter().parseAsync(rig.object, { binary: true, animations: petClips(rig) });
      if (result instanceof ArrayBuffer) saveFile(new Blob([result], { type: 'model/gltf-binary' }), species.id + '-' + (stage + 1) + '.glb');
    } catch {
      setExportError('Não foi possível exportar este modelo neste navegador.');
    }
  }

  return <div className="space-y-2">
    <div className={'overflow-hidden rounded-2xl bg-[#e5eff0] ' + (area === 'preview' ? 'h-60 md:h-72' : 'h-72 md:h-[25rem]')}>
      <GraphicsBoundary fallback={fallback}>
        {webgl ? <Canvas aria-label={species ? 'Modelo 3D de ' + species.name : 'Prévia tridimensional'}
          dpr={Math.min(resolutions[quality], (navigator as Navigator & { deviceMemory?: number }).deviceMemory &&
            ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8) <= 4 ? 1 : window.devicePixelRatio || 1)} shadows={quality === 'Alta' || quality === 'Ultra'}
          frameloop="demand" gl={{ powerPreference: quality === 'Ultra' ? 'high-performance' : 'low-power', antialias: quality !== 'Baixa' }} camera={{ fov: 49 }}>
          <color attach="background" args={[area === 'city' ? '#d8edf5' : '#e5eef0']} />
          <hemisphereLight args={['#fff9e9', '#a9a2cf', 2.15]} />
          <directionalLight position={[4, 8, 5]} intensity={2.4} castShadow shadow-mapSize={quality === 'Ultra' ? 1536 : 768} />
          <Environment area={area} snapshot={snapshot} onStation={props.onStation} />
          {species ? <Actor {...props} area={area} actor={actor} species={species} stage={stage} motion={props.motion ?? motion} reduced={reduced} /> :
            item ? <Piece item={item} /> : null}
          <Controls view={props.motion === 'evolve' ? 'Evolução' : view} size={size} rotation={rotation} zoom={zoom}
            photo={photo} actor={actor} quality={quality} reduced={reduced} />
        </Canvas> : fallback}
      </GraphicsBoundary>
    </div>
    {webgl && <div className="flex flex-wrap items-center gap-2">
      <label className="text-sm">Câmera <select className="rounded-lg border bg-white p-2 dark:bg-slate-900" value={view}
        onChange={event => { setView(event.target.value as View); if (event.target.value === 'Evolução') setMotion('evolve'); }}>
        {cameraViews.map(value => <option key={value}>{value}</option>)}</select></label>
      <button className={trailSecondary} aria-label="Girar à esquerda" onClick={() => setRotation(value => value - 1)}><RotateCcw size={17} /></button>
      <button className={trailSecondary} aria-label="Girar à direita" onClick={() => setRotation(value => value + 1)}><RotateCw size={17} /></button>
      <button className={trailSecondary} aria-label="Afastar câmera" onClick={() => setZoom(value => Math.max(.55, value - .15))}><Minus size={17} /></button>
      <button className={trailSecondary} aria-label="Aproximar câmera" onClick={() => setZoom(value => Math.min(2.6, value + .15))}><Plus size={17} /></button>
      <button className={trailSecondary} aria-label="Centralizar câmera" onClick={() => { setZoom(1); setRotation(value => Math.floor(value / 12) * 12 + 12); }}><Maximize size={17} /></button>
      {view === 'Fotografia' && <button className={trailSecondary} onClick={() => setPhoto(value => value + 1)}><Camera size={16} /> Tirar foto</button>}
    </div>}
    {species && area === 'preview' && <div className="flex flex-wrap items-center gap-2">
      <label className="text-sm">Animação <select className="rounded-lg border bg-white p-2 dark:bg-slate-900" value={motion ?? 'breathe'}
        onChange={event => setMotion(event.target.value as PetMotion)}>
        {animations.filter(([id]) => id !== 'fly' || ['dragon', 'bird'].includes(species.form) || species.id === 'grifo')
          .filter(([id]) => id !== 'swim' || ['aqua', 'shell'].includes(species.form) || species.id === 'pinguim')
          .map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
      <button className={trailSecondary} onClick={() => void exportModel()}>Baixar modelo GLB</button>
      {exportError && <p role="alert" className="text-sm">{exportError}</p>}
    </div>}
  </div>;
}
