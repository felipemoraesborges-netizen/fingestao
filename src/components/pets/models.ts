import {
  AnimationClip, Bone, BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DataTexture, DoubleSide,
  Group, Mesh, MeshStandardMaterial, OctahedronGeometry, QuaternionKeyframeTrack, RGBAFormat, SphereGeometry,
  SRGBColorSpace, TorusGeometry, VectorKeyframeTrack,
} from 'three';
import type { Material, Texture } from 'three';
import type { PetSpecies, ShopItem } from '../../learning/petCatalog.ts';

const sphere = new SphereGeometry(1, 20, 14);
const box = new BoxGeometry(1, 1, 1);
const cylinder = new CylinderGeometry(1, 1, 1, 20);
const cone = new ConeGeometry(1, 1, 18);
const gem = new OctahedronGeometry(1);
const ring = new TorusGeometry(1, .12, 10, 24);
const materials = new Map<string, MeshStandardMaterial>();
const textures = new Map<string, Texture>();

function pigment(color: number, metal = 0, texture?: Texture) {
  const key = [color, metal, texture?.name].join('/');
  let result = materials.get(key);
  if (!result) {
    result = new MeshStandardMaterial({ color, metalness: metal, roughness: .74 - metal * .3, map: texture ?? null, side: DoubleSide });
    if (materials.size < 350) materials.set(key, result);
  }
  return result;
}

function fur(species: PetSpecies) {
  const previous = textures.get(species.id);
  if (previous) return previous;
  const data = new Uint8Array(16 * 16 * 4);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const offset = (y * 16 + x) * 4;
    const light = species.id === 'zebra' ? Math.sin(x * 1.8 + y * .3) < 0 ? 49 : 246 :
      221 + 15 * Math.sin(x * .83 + y * .44 + species.index) + 18 * Math.cos(y * .71 - x * .36);
    data.set([light, light, Math.min(255, light + species.index % 7), 255], offset);
  }
  const texture = new DataTexture(data, 16, 16, RGBAFormat);
  texture.name = species.id + '-pelagem';
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  textures.set(species.id, texture);
  return texture;
}

function piece(parent: Group | Bone, shape: BufferGeometry, material: Material,
  position: [number, number, number], scale: [number, number, number]) {
  const mesh = new Mesh(shape, material);
  mesh.position.set(...position);
  mesh.scale.set(...scale);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function joint(parent: Group | Bone, name: string, x = 0, y = 0, z = 0) {
  const bone = new Bone();
  bone.name = name;
  bone.position.set(x, y, z);
  parent.add(bone);
  return bone;
}

export function productModel(item: Pick<ShopItem, 'model' | 'variant' | 'color'> & { id?: string }) {
  const object = new Group();
  const { model, variant } = item;
  const signature = item.id ? [...item.id].reduce((hash, char) => Math.imul(hash ^ char.charCodeAt(0), 16777619), 2166136261) >>> 0 : 0;
  const color = item.id ? new Color(item.color).lerp(new Color(signature & 0xffffff), .24).getHex() : item.color;
  const main = pigment(color, .12);
  const tint = pigment(new Color(color).lerp(new Color(0xffffff), .35).getHex());
  const dark = pigment(0x273451, .2);
  const leaf = pigment(0x559065);
  const pale = pigment(0xfff1cf);
  const wide = .72 + (variant % 3) * .16;
  switch (model) {
    case 'house': {
      const height = .75 + variant % 3 * .33;
      piece(object, box, main, [0, height / 2, 0], [wide * 1.55, height, 1.16]);
      piece(object, box, pale, [0, height + .09, 0], [wide * 1.68, .18, 1.31]);
      piece(object, box, leaf, [0, height + .2, -.26], [wide * 1.3, .10, .50]);
      piece(object, box, dark, [.10, height + .25, .31], [.85, .08, .42]).rotation.x = -.13;
      for (const side of [-1, 1]) {
        piece(object, box, tint, [side * .37, height * .63, .589], [.29, .36, .055]);
        piece(object, box, pale, [side * .37, height * .39, .629], [.34, .06, .12]);
      }
      piece(object, box, dark, [0, .29, .6], [.24, .56, .09]);
      break;
    }
    case 'garden': {
      piece(object, cylinder, tint, [0, .15, 0], [wide * .76, .29, wide * .76]);
      for (let i = 0; i < 5 + (variant % 3); i++) {
        const angle = i * 2.4;
        const x = Math.cos(angle) * .43, z = Math.sin(angle) * .43, y = .35 + (i % 3) * .12;
        piece(object, sphere, i % 3 === 0 ? main : leaf, [x, y, z], [.22, .25, .22]);
      }
      break;
    }
    case 'pool':
      piece(object, box, tint, [0, .13, 0], [wide * 1.8, .26, 1.3]);
      piece(object, box, pigment(0x63bbd1, .35), [0, .26, 0], [wide * 1.55, .05, 1.07]);
      piece(object, cylinder, main, [-.5, .48, -.27], [.12, .49, .12]);
      break;
    case 'furniture':
    case 'bed':
      piece(object, box, main, [0, .27, 0], [wide * 1.65, .23, 1.06]);
      for (const x of [-.53, .53]) for (const z of [-.41, .41]) {
        piece(object, cylinder, dark, [x, .12, z], [.08, .24, .08]);
      }
      if (model === 'bed') {
        piece(object, sphere, tint, [0, .41, .02], [wide * .69, .16, .47]);
        piece(object, box, main, [0, .56, -.5], [wide * 1.59, .52, .11]);
      } else if (variant === 2) {
        piece(object, box, tint, [0, .73, -.39], [1.13, .78, .13]);
        piece(object, box, main, [0, .86, -.20], [1.20, .1, .43]);
      }
      break;
    case 'car':
    case 'bike':
      piece(object, box, main, [0, .33, 0], [model === 'bike' ? .37 : .86, .34, 1.5]);
      piece(object, box, tint, [0, .58, -.16], [model === 'bike' ? .38 : .67, .25, .58]);
      for (const x of model === 'bike' ? [0] : [-.43, .43]) for (const z of [-.54, .51]) {
        piece(object, cylinder, dark, [x, .23, z], [.22, .16, .22]).rotation.z = Math.PI / 2;
      }
      break;
    case 'heli':
    case 'plane':
    case 'boat': {
      piece(object, sphere, main, [0, .38, 0], [model === 'boat' ? .47 : .35, .26, .84]);
      piece(object, sphere, tint, [0, .56, .16], [.34, .25, .43]);
      if (model === 'plane') {
        piece(object, box, main, [0, .34, -.06], [1.9, .08, .37]);
        piece(object, box, tint, [0, .58, -.69], [.57, .12, .24]);
      } else if (model === 'heli') {
        piece(object, box, dark, [0, .88, 0], [1.7, .04, .14]);
        piece(object, cylinder, dark, [0, .76, 0], [.05, .24, .05]);
      } else {
        piece(object, cone, tint, [0, .94, -.08], [.36, .85, .14]);
      }
      break;
    }
    case 'fruit':
      piece(object, sphere, main, [0, .41, 0], [wide * .61, .40 + variant * .07, .43]);
      piece(object, sphere, leaf, [.14, .79, -.05], [.24, .045, .1]).rotation.z = .52;
      break;
    case 'bowl':
      piece(object, cylinder, main, [0, .17, 0], [.58, .34, .58]);
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4;
        piece(object, sphere, i % 2 ? tint : pale, [Math.cos(a) * .37, .36, Math.sin(a) * .37], [.115, .10, .115]);
      }
      break;
    case 'potion':
      piece(object, sphere, main, [0, .32, 0], [.41, .31, .41]);
      piece(object, cylinder, tint, [0, .62, 0], [.18, .42, .18]);
      piece(object, cylinder, dark, [0, .83, 0], [.22, .12, .22]);
      piece(object, gem, pale, [0, .36, .38], [.13, .15, .09]);
      break;
    case 'hat':
      piece(object, cylinder, main, [0, .29, 0], [.45, .52, .40]);
      piece(object, cylinder, tint, [0, .10, 0], [.63, .09, .57]);
      if (variant === 1) for (let i = 0; i < 5; i++) {
        const angle = i * Math.PI * .4;
        piece(object, cone, tint, [Math.cos(angle) * .36, .63, Math.sin(angle) * .33], [.14, .32, .14]);
      }
      break;
    case 'ring':
      piece(object, ring, main, [0, .5, 0], [.48, .42, .55]).rotation.x = Math.PI / 2.25;
      piece(object, gem, tint, [0, .43, .52], [.15, .16, .1]);
      break;
    case 'wing':
      for (const x of [-1, 1]) piece(object, sphere, main, [x * .37, .44, 0], [.5, .21, .20]).rotation.z = x * .42;
      piece(object, box, tint, [0, .39, 0], [.31, .53, .38]);
      break;
    case 'boot':
      for (const x of [-.23, .23]) {
        piece(object, box, main, [x, .25, -.09], [.33, .50, .4]);
        piece(object, sphere, tint, [x, .12, .18], [.21, .12, .37]);
      }
      break;
    case 'shirt':
    case 'shield':
      piece(object, sphere, main, [0, .55, 0], [.46, .52, .24]);
      piece(object, gem, tint, [0, .57, .23], [.17, .2, .09]);
      break;
    case 'toy':
      piece(object, variant % 2 ? cylinder : sphere, main, [0, .38, 0], [.41, .39, .41]);
      piece(object, ring, tint, [0, .38, 0], [.41, .41, .41]).rotation.x = Math.PI / 2;
      break;
    default:
      piece(object, gem, main, [0, .55, 0], [.42, .62 + variant % 3 * .12, .36]);
      piece(object, gem, tint, [-.30, .30, .18], [.20, .32, .18]);
      piece(object, cylinder, dark, [0, .07, 0], [.56, .14, .56]);
  }
  if (item.id) {
    const seal = pigment((signature & 0xffffff) ^ 0x508ca2, .12);
    const height = .055 + (signature % 7) * .012;
    piece(object, gem, seal, [.20 + (signature % 9) * .037, height + .05, .63], [.07, height, .055]).rotation.y = signature % 6;
  }
  return object;
}

const sphereLow = new SphereGeometry(1, 10, 7);
export function lowerDetail(object: Group) {
  object.traverse(part => {
    if (part instanceof Mesh && part.geometry === sphere) part.geometry = sphereLow;
  });
  return object;
}

export type PetRig = ReturnType<typeof makePet>;
export function makePet(species: PetSpecies, stage: number, color?: string, equipment: ShopItem[] = []) {
  const object = new Group();
  object.name = species.id;
  const coat = pigment(color ? new Color(color).getHex() : species.colors[0], 0, fur(species));
  const pale = pigment(species.colors[1]);
  const accentColor = new Color(species.colors[2]).lerp(new Color(0xffe5a2), stage * .11);
  const accent = pigment(accentColor.getHex(), species.rarity * .03);
  const dark = pigment(0x242238);
  const eyeWhite = pigment(0xfff8ec);
  const root = joint(object, 'Pelvis');
  const spine = joint(root, 'Coluna', 0, .63, 0);
  const head = joint(spine, 'Cabeca', 0, .40, .64);
  const tail = joint(spine, 'Cauda', 0, 0, -.60);
  const wingLeft = joint(spine, 'AsaEsquerda', -.43, .02, .02);
  const wingRight = joint(spine, 'AsaDireita', .43, .02, .02);
  const eyes = joint(head, 'Olhos', 0, .04, .41);
  const form = species.form;
  const flight = form === 'bird' || form === 'dragon' || species.id === 'grifo';
  const swim = form === 'aqua' || form === 'shell' || species.id === 'pinguim';
  const long = ['long', 'hoof', 'dragon', 'aqua'].includes(form);
  const size = 1 + [.0, .07, .15, .22, .30, .37][stage];
  object.scale.setScalar(size);
  piece(spine, sphere, coat, [0, 0, 0], [form === 'round' ? .58 : .47, .47, long ? .81 : .60]);
  piece(spine, sphere, pale, [0, -.14, .29], [.39, .29, long ? .49 : .39]);
  piece(head, sphere, coat, [0, .03, 0], [.44 + (species.index % 4) * .012, .37, .42]);

  const muzzle = species.id === 'porquinho' ? .25 : form === 'aqua' || species.id === 'finny' ? .28 : .21;
  if (form === 'bird') {
    const beak = piece(head, cone, accent, [0, -.06, .48], [.19, species.id === 'tucano' ? .62 : .36, .17]);
    beak.rotation.x = Math.PI / 2;
  } else if (species.id === 'elefante') {
    piece(head, sphere, coat, [0, -.31, .47], [.125, .42, .17]).rotation.x = .19;
  } else {
    piece(head, sphere, pale, [0, -.12, .38], [muzzle, muzzle * .62, .20]);
    piece(head, species.id === 'porquinho' ? cylinder : sphere, accent, [0, -.08, .54], [.13, .075, .065]);
  }
  for (const side of [-1, 1]) {
    piece(eyes, sphere, eyeWhite, [side * .191, .02, -.015], [.112, .135, .059]);
    piece(eyes, sphere, dark, [side * .183, .025, .038], [.068, .089, .025]);
    piece(eyes, sphere, eyeWhite, [side * .183 - .015, .053, .06], [.022, .024, .01]);
    if (form !== 'aqua' && form !== 'bird') {
      const tall = species.id === 'coelho' ? .51 : ['gato', 'raposa', 'cometa'].includes(species.id) ? .28 : .18;
      piece(head, tall === .28 ? cone : sphere, coat, [side * .32, .31 + tall * .45, -.08],
        [species.id === 'elefante' ? .32 : .15, tall, .105]).rotation.z = -.29 * side;
      piece(head, sphere, pale, [side * .34, .32 + tall * .45, -.017], [.086, tall * .7, .054]).rotation.z = -.27 * side;
    }
  }
  if (species.id === 'leao' || species.id === 'mico') {
    for (let i = 0; i < 9; i++) {
      const angle = i * Math.PI * 2 / 9;
      piece(head, sphere, accent, [Math.cos(angle) * .44, Math.sin(angle) * .38, -.18], [.17, .19, .19]);
    }
  }
  if (species.id === 'unicornio' || form === 'dragon' || species.id === 'kirin') {
    for (const side of species.id === 'unicornio' ? [0] : [-1, 1]) {
      piece(head, cone, accent, [side * .23, .45 + stage * .028, .22], [.10, .36 + stage * .06, .10]).rotation.z = side * -.24;
    }
  }
  if (form === 'shell') piece(spine, sphere, accent, [0, .30, -.14], [.57, .37, .63]);
  if (species.id === 'axolote') {
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      piece(head, sphere, accent, [side * (.44 + i * .035), -.07 + i * .12, -.09], [.23, .05, .055]).rotation.z = side * (.3 + i * .22);
    }
  }
  const legs = [-1, 1].flatMap(x => [-1, 1].map(z => {
    const bone = joint(spine, 'Pata' + x + 'x' + z, x * .31, -.29, z * .37);
    const height = form === 'hoof' ? .34 : .24;
    if (form !== 'aqua' && (form !== 'bird' || z === 1)) {
      piece(bone, sphere, coat, [0, -.08, 0], [.126, height, .13]);
      piece(bone, sphere, accent, [0, -.27, .04], [.139, .105, .16]);
    }
    return bone;
  }));
  if (flight || swim || stage >= 4) for (const [side, wing] of [[-1, wingLeft], [1, wingRight]] as const) {
    const width = flight ? .45 + stage * .065 : .27 + stage * .04;
    piece(wing, form === 'dragon' ? gem : sphere, accent, [side * width, 0, -.11], [width, .105, .39]).rotation.z = side * .24;
    if (stage >= 2 || flight) piece(wing, sphere, pale, [side * width * .87, .073, -.14], [width * .7, .033, .26]);
  }
  piece(tail, sphere, coat, [0, .02, long ? -.29 : -.19], [.13, .14, long ? .46 : .26]);
  piece(tail, form === 'dragon' || swim ? gem : sphere, accent, [0, .04, long ? -.62 : -.34], [swim ? .33 : .15, .11, .24]);
  if (stage >= 1) {
    for (let i = 0; i < stage + 1; i++) {
      piece(spine, gem, accent, [0, .42, -.55 + i * .18], [.077, .10 + stage * .021, .085]);
    }
  }
  if (stage >= 3) piece(spine, sphere, accent, [0, -.025, .40], [.43, .29, .16]);
  if (stage >= 4) piece(head, gem, accent, [0, .38, .30], [.14, .19, .095]);
  if (stage === 5) {
    piece(root, ring, pigment(0xfbcf71, .32), [0, .04, 0], [1.1, 1.1, 1.1]).rotation.x = Math.PI / 2;
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * .4;
      piece(root, gem, accent, [Math.cos(angle) * 1.1, .12 + i * .045, Math.sin(angle) * 1.1], [.057, .10, .057]);
    }
  }

  const anchors = {
    cabeca: joint(head, 'EncaixeCabeca', 0, .31, -.12), pescoco: joint(spine, 'EncaixePescoco', 0, .27, .61),
    corpo: joint(spine, 'EncaixeCorpo', 0, -.06, .49), costas: joint(spine, 'EncaixeCostas', 0, .30, -.19),
    patas: joint(root, 'EncaixePatas', 0, 0, .34), aura: joint(root, 'EncaixeAura', 0, .34, -.84),
  };
  for (const item of equipment) {
    if (!item.slot) continue;
    const view = productModel(item);
    view.scale.setScalar(item.slot === 'corpo' ? .8 : item.slot === 'pescoco' ? .81 : .53);
    if (item.slot === 'costas') view.rotation.x = -.28;
    if (item.slot === 'patas') view.scale.setScalar(.3);
    anchors[item.slot].add(view);
  }
  return { object, root, spine, head, tail, wingLeft, wingRight, eyes, legs, flight, swim };
}

export const animations = [
  ['idle', 'Parado'], ['breathe', 'Respirar'], ['blink', 'Piscar'], ['walk', 'Andar'], ['run', 'Correr'], ['jump', 'Pular'],
  ['sit', 'Sentar'], ['lie', 'Deitar'], ['rest', 'Dormir'], ['wake', 'Acordar'], ['feed', 'Comer'], ['water', 'Beber água'],
  ['play', 'Brincar'], ['pet', 'Receber carinho'], ['bath', 'Tomar banho'], ['celebrate', 'Comemorar'], ['curious', 'Curiosidade'],
  ['dance', 'Dançar'], ['train', 'Treinar'], ['evolve', 'Evoluir'], ['ball', 'Jogar bola'], ['ability', 'Habilidade'],
  ['fly', 'Voar'], ['swim', 'Nadar'], ['social', 'Interagir com outros pets'], ['brush', 'Escovar'], ['call', 'Responder ao chamado'],
] as const;
export type PetMotion = typeof animations[number][0];
const motion: Record<PetMotion, [speed: number, bounce: number, head: number, tilt: number, steps: number, wings: number]> = {
  idle: [1, .008, .03, 0, 0, .06], breathe: [2, .018, .04, 0, 0, .08], blink: [3, .006, .03, 0, 0, .04],
  walk: [5, .038, .07, .025, .36, .10], run: [10, .095, .15, .1, .69, .31], jump: [4, .54, -.09, -.16, .36, .43],
  sit: [2, .012, .14, -.34, 0, .07], lie: [2, .015, -.13, .35, 0, .04], rest: [1.7, .014, -.23, .29, 0, .015],
  wake: [3, .12, -.16, .20, .13, .19], feed: [8, .023, .24, .10, 0, .04], water: [6, .022, .36, .08, 0, .04],
  play: [7, .22, .15, -.11, .52, .38], pet: [3, .026, -.14, -.05, 0, .09], bath: [10, .078, .13, .16, .33, .28],
  celebrate: [7, .34, -.14, -.15, .55, .49], curious: [3, .04, .20, .1, 0, .11], dance: [7, .24, .20, .16, .51, .55],
  train: [9, .14, .17, .13, .73, .64], evolve: [4, .48, -.09, -.15, .24, .59], ball: [7, .25, .15, .14, .81, .41],
  ability: [6, .29, -.20, -.22, .34, .77], fly: [8, .12, .12, -.06, .12, .95], swim: [6, .10, .09, .11, .26, .40],
  social: [2.8, .056, .16, .12, .21, .14], brush: [4.4, .024, -.08, .075, .13, .12], call: [4, .13, .18, -.12, .27, .30],
};
export function posePet(rig: PetRig, animation: PetMotion, time: number) {
  const variant = animation === 'fly' && !rig.flight || animation === 'swim' && !rig.swim ? 'curious' : animation;
  const [speed, bounce, head, tilt, steps, wings] = motion[variant];
  const wave = Math.sin(time * speed);
  rig.root.position.y = Math.abs(wave) * bounce + (variant === 'fly' ? .28 : 0) - (variant === 'lie' || variant === 'rest' ? .23 : variant === 'sit' ? .10 : 0);
  rig.root.rotation.z = variant === 'dance' || variant === 'bath' || variant === 'swim' ? wave * .24 : 0;
  rig.spine.rotation.x = tilt * (variant === 'rest' || variant === 'sit' || variant === 'lie' ? 1 : wave);
  rig.spine.scale.y = 1 + wave * (variant === 'breathe' ? .041 : .019);
  rig.head.rotation.x = variant === 'feed' || variant === 'water' ? .23 + wave * head : wave * head;
  rig.head.rotation.z = variant === 'curious' || variant === 'social' || variant === 'pet' ? wave * .25 : wave * .045;
  rig.tail.rotation.y = wave * (variant === 'swim' || variant === 'play' ? .59 : .30);
  rig.wingLeft.rotation.z = wave * wings;
  rig.wingRight.rotation.z = -wave * wings;
  rig.eyes.scale.y = variant === 'rest' ? .09 : (variant === 'blink' ? Math.abs(wave) < .28 : time % 4.5 > 4.35) ? .16 : 1;
  rig.legs.forEach((leg, index) => { leg.rotation.x = wave * steps * (index === 0 || index === 3 ? 1 : -1); });
}

export function petClips(rig: PetRig) {
  return animations.map(([id, name]) => {
    const duration = 2;
    const times = Array.from({ length: 13 }, (_, index) => duration * index / 12);
    const tracks = [
      [rig.root, 'position'], [rig.root, 'quaternion'], [rig.spine, 'quaternion'], [rig.spine, 'scale'],
      [rig.head, 'quaternion'], [rig.tail, 'quaternion'], [rig.wingLeft, 'quaternion'],
      [rig.wingRight, 'quaternion'], [rig.eyes, 'scale'],
      ...rig.legs.map(leg => [leg, 'quaternion'] as const),
    ] as const;
    const frames = tracks.map(() => [] as number[]);
    for (const time of times) {
      posePet(rig, id, time);
      tracks.forEach(([bone, prop], index) => frames[index].push(...bone[prop].toArray()));
    }
    posePet(rig, 'idle', 0);
    return new AnimationClip(name, duration, tracks.map(([bone, prop], index) => prop === 'quaternion' ?
      new QuaternionKeyframeTrack(bone.name + '.quaternion', times, frames[index]) :
      new VectorKeyframeTrack(bone.name + '.' + prop, times, frames[index])));
  });
}
