// Danças do Mixamo → assets/pessoas/dancas.glb (29/11), irmão do golpes.glb/chutes.glb: só o giro dos ossos mixamorig*,
// sem malha e sem andar do quadril (dança "no lugar"). Cada FBX vira o clipe "d:<nome>" (até 10 letras, porque o nome
// da animação vai pela rede no online). js/dancas.js empresta a todo personagem do Mixamo (balada, jogador, online).
// uso (em matelandia-3d/tools): npx tsx dancas-glb.mts <saida.glb> <nome=arquivo.fbx> [nome=arquivo.fbx…]
import { readFileSync, writeFileSync } from 'node:fs';
import * as THREE from 'three';
import { NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, resample } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

(globalThis as any).self = globalThis;
(globalThis as any).window = globalThis;
(globalThis as any).document = { createElementNS: () => ({ addEventListener() {}, removeEventListener() {}, setAttribute() {}, style: {} }) };
(globalThis as any).FileReader = class {
  result: unknown = null; onloadend: (() => void) | null = null;
  readAsArrayBuffer(b: Blob) { b.arrayBuffer().then((r) => ((this.result = r), this.onloadend?.())); }
};
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js');
const ler = (a: string) => { const b = readFileSync(a); return new FBXLoader().parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ''); };

const [saida, ...pares] = process.argv.slice(2);
let rig: THREE.Object3D | null = null;
const clips: THREE.AnimationClip[] = [];
// reamostra a 30 qps com TODAS as trilhas (osso com poucas chaves não pode sumir, senão vira pose T)
const reamostrar = (clip: THREE.AnimationClip, nome: string) => new THREE.AnimationClip(nome, clip.duration, clip.tracks.map((t) => {
  const it = t.createInterpolant(), n = Math.max(2, Math.round(clip.duration * 30) + 1), tempos: number[] = [], vals: number[] = [];
  for (let i = 0; i < n; i++) { const tt = Math.min(clip.duration, i / 30); tempos.push(tt); vals.push(...(it.evaluate(tt) as ArrayLike<number>)); }
  const T = t.constructor as any; return new T(t.name, tempos, vals);
}));
for (const par of pares) {
  const i = par.indexOf('='), nome = 'd:' + par.slice(0, i).slice(0, 8), arq = par.slice(i + 1);
  const o = ler(arq), clip = o.animations[0];
  clip.tracks = clip.tracks.filter((t) => t.name.endsWith('.quaternion') && t.name.startsWith('mixamorig'));
  clips.push(reamostrar(clip, nome));
  console.log(nome, clip.duration.toFixed(1) + ' s', '(' + arq.split(/[\\/]/).pop() + ')');
  if (!rig) { o.traverse((x) => { if ((x as THREE.Mesh).isMesh) x.visible = false; }); rig = o; }
}
const ossos = new THREE.Group(); ossos.add(rig!.getObjectByName('mixamorigHips')!);
const glb = (await new GLTFExporter().parseAsync(ossos, { binary: true, animations: clips })) as ArrayBuffer;
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = await io.readBinary(new Uint8Array(glb));
await doc.transform(resample(), dedup(), prune({ keepLeaves: true }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
writeFileSync(saida, await io.writeBinary(doc));
console.log('ok', saida, clips.length, 'danças');
