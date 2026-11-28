import {
  Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, PerspectiveCamera, Scene, CylinderGeometry, WebGLRenderer,
} from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { bySpecies, shopById } from '../src/learning/petCatalog.ts';
import { makePet, petClips, productModel } from '../src/components/pets/models.ts';

const renderer = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
renderer.setSize(220, 182);
renderer.setPixelRatio(1);
const scene = new Scene();
const camera = new PerspectiveCamera(43, 220 / 182, .1, 30);
camera.position.set(2.4, 1.92, 3.63);
camera.lookAt(0, .7, 0);
scene.add(new HemisphereLight(0xfff2da, 0xa79bc9, 2.2));
const key = new DirectionalLight(0xfff9ed, 2.2);
key.position.set(3, 6, 5);
scene.add(key);
const base = new Mesh(new CylinderGeometry(1.30, 1.37, .16, 36), new MeshStandardMaterial({ color: '#d2bee8' }));
base.position.y = -.16;
scene.add(base);

function picture(id: string, stage = 0) {
  const item = shopById.get(id);
  if (!item) throw new Error('Item sem recurso: ' + id);
  const pet = item.speciesId ? bySpecies.get(item.speciesId) : undefined;
  const object = pet ? makePet(pet, stage).object : productModel(item);
  const ink = [...id].reduce((sum, char) => Math.imul(sum ^ char.charCodeAt(0), 16777619), 2166136261);
  scene.background = new Color(item.color).lerp(new Color(0xf6f3fb), .88)
    .lerp(new Color(ink & 0xffffff), .1);
  if (!pet) object.position.y = .03;
  scene.add(object);
  renderer.render(scene, camera);
  const result = renderer.domElement.toDataURL('image/webp', .85).split(',')[1];
  scene.remove(object);
  return result;
}

Object.assign(window, { finshopAssets: {
  image: picture,
  evolutions: (id: string) => Array.from({ length: 5 }, (_, index) => picture('pet-' + id, index + 1)),
  async glb(id: string) {
    const pet = bySpecies.get(id);
    if (!pet) throw new Error('Espécie sem modelo: ' + id);
    const rig = makePet(pet, 0);
    const result = await new GLTFExporter().parseAsync(rig.object, { binary: true, animations: petClips(rig) });
    if (!(result instanceof ArrayBuffer)) throw new Error('Exportação GLB inválida.');
    const data = new Uint8Array(result);
    let bytes = '';
    for (let index = 0; index < data.length; index += 8192) bytes += String.fromCharCode(...data.subarray(index, index + 8192));
    return btoa(bytes);
  },
} });
