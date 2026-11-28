// Recorta as 4 rodas de um carro feito por IA (malha única) para elas girarem no jogo (28/11, pedido do Maicon).
// Mesma ideia das motos (que já vêm com rodaD/rodaT): a roda vira uma peça separada que gira no eixo dela.
//  - acha o eixo da frente e o de trás: onde há mais vértices baixos, de lado, dentro de um círculo de raio r;
//  - um triângulo é da roda quando está do lado de fora do carro (|x| ≥ face interna do pneu) e dentro do círculo;
//  - triângulo que atravessa a borda é DIVIDIDO exatamente no círculo (sem dente serrilhado no corte);
//  - grava: corpo + rodaFE, rodaFD, rodaTE, rodaTD (F = frente, -Z; T = trás; E = esquerda, -X; D = direita),
//    todas na posição original (o jogo cria um pivô no centro de cada roda), e em extras.rodas o centro e o raio.
// Só serve para os modelos com roda bem definida (avaliação em tools/teste/rodas-avaliar.*):
//   suv, picape, caminhonete-policia, viatura-suv. Nos de 5 mil triângulos (hatch, sedan…) a roda sai pela metade.
// Uso (dentro de matelandia-3d/):  node tools/rodas-carro.mjs <entrada.glb> <saida.glb> [--r=0.38] [--zf=-1.5] [--zt=1.3]
// As bibliotecas vêm de tools/node_modules (junção, fora do git).
import { statSync } from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dequantize, prune, quantize, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const [entrada, destino] = process.argv.slice(2);
const opc = Object.fromEntries(process.argv.slice(4).map(a => a.replace(/^--/, '').split('=')));
if (!entrada || !destino) { console.error('uso: node tools/rodas-carro.mjs entrada.glb saida.glb [--r=] [--zf=] [--zt=]'); process.exit(1); }

await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions([...ALL_EXTENSIONS]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(entrada);
await doc.transform(dequantize());
const no = doc.getRoot().listNodes().find(n => n.getMesh());
const prims = no.getMesh().listPrimitives(); if (prims.length !== 1) throw new Error(`esperava 1 primitiva, achei ${prims.length}`);
const prim = prims[0], M = no.getWorldMatrix(), extrasCena = doc.getRoot().listScenes()[0]?.getExtras() || {};

// atributos no espaço do mundo (o nó tem escala e translação; a saída fica sem transformação)
const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), U = prim.getAttribute('TEXCOORD_0'), nV = P.getCount();
const pos = new Float32Array(nV * 3), nor = N ? new Float32Array(nV * 3) : null, uv = U ? new Float32Array(nV * 2) : null, t3 = [0, 0, 0], t2 = [0, 0];
for (let i = 0; i < nV; i++) {
  P.getElement(i, t3); const [x, y, z] = t3;
  pos[i*3] = M[0]*x + M[4]*y + M[8]*z + M[12]; pos[i*3+1] = M[1]*x + M[5]*y + M[9]*z + M[13]; pos[i*3+2] = M[2]*x + M[6]*y + M[10]*z + M[14];
  if (nor) { N.getElement(i, t3); const [a, b, c] = t3, u = M[0]*a + M[4]*b + M[8]*c, v = M[1]*a + M[5]*b + M[9]*c, w = M[2]*a + M[6]*b + M[10]*c, l = Math.hypot(u, v, w) || 1;
    nor[i*3] = u/l; nor[i*3+1] = v/l; nor[i*3+2] = w/l; }
  if (uv) { U.getElement(i, t2); uv[i*2] = t2[0]; uv[i*2+1] = t2[1]; }
}
const idx = prim.getIndices() ? Array.from(prim.getIndices().getArray()) : Array.from({ length: nV }, (_, i) => i), nT = idx.length / 3;
const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
for (let i = 0; i < nV; i++) for (let k = 0; k < 3; k++) { mn[k] = Math.min(mn[k], pos[i*3+k]); mx[k] = Math.max(mx[k], pos[i*3+k]); }
const hx = Math.max(-mn[0], mx[0]), y0 = mn[1], alt = mx[1] - mn[1];
const r = Number(opc.r ?? Math.min(0.62, Math.max(0.28, 0.21 * alt)));
const xin = hx - Math.max(0.22, r * 0.7) - 0.06, cy = y0 + r;

// eixo: o z (na metade da frente ou de trás) com mais vértices de lado dentro do círculo
function achaEixo(frente) {
  let best = null;
  for (let zc = frente ? mn[2] + r : 0; frente ? zc < 0 : zc < mx[2] - r; zc += 0.01) { let n = 0;
    for (let i = 0; i < nV; i++) if (Math.abs(pos[i*3]) >= xin && Math.hypot(pos[i*3+1] - cy, pos[i*3+2] - zc) < r) n++;
    if (!best || n > best.n) best = { zc, n }; }
  return best.zc;
}
const zf = Number(opc.zf ?? achaEixo(true)), zt = Number(opc.zt ?? achaEixo(false));
const RODAS = [['rodaFE', zf, -1], ['rodaFD', zf, 1], ['rodaTE', zt, -1], ['rodaTD', zt, 1]];

// a que peça pertence um ponto: índice da roda ou -1 (corpo)
const R2 = (r * 0.985) ** 2;
const peca = (x, y, z) => { if (Math.abs(x) < xin) return -1;
  for (let k = 0; k < 4; k++) { const [, zc, sx] = RODAS[k]; if (Math.sign(x) === sx && (y - cy) ** 2 + (z - zc) ** 2 < R2) return k; }
  return -1; };

// vértices de saída por peça (corpo = 0, rodas = 1..4)
const partes = Array.from({ length: 5 }, () => ({ pos: [], nor: [], uv: [], idx: [] }));
const lerp = (a, b, t, arr, n) => Array.from({ length: n }, (_, k) => arr[a*n+k] + (arr[b*n+k] - arr[a*n+k]) * t);
// ponto "virtual" = {p:[x,y,z], n:[..], u:[..]}
const vert = i => ({ p: [pos[i*3], pos[i*3+1], pos[i*3+2]], n: nor ? [nor[i*3], nor[i*3+1], nor[i*3+2]] : null, u: uv ? [uv[i*2], uv[i*2+1]] : null });
const mistura = (a, b, t) => ({ p: a.p.map((v, k) => v + (b.p[k] - v) * t), n: a.n && a.n.map((v, k) => v + (b.n[k] - v) * t), u: a.u && a.u.map((v, k) => v + (b.u[k] - v) * t) });
const pecaDe = v => peca(v.p[0], v.p[1], v.p[2]);
function emite(k, poli) {             // polígono convexo (em leque) na peça k
  if (poli.length < 3) return; const pt = partes[k + 1], base = pt.pos.length / 3;
  for (const v of poli) { pt.pos.push(...v.p); if (v.n) { const l = Math.hypot(...v.n) || 1; pt.nor.push(v.n[0]/l, v.n[1]/l, v.n[2]/l); } if (v.u) pt.uv.push(...v.u); }
  for (let i = 1; i < poli.length - 1; i++) pt.idx.push(base, base + i, base + i + 1);
}
// ponto da aresta a→b onde a peça muda (bisseção: vale para a borda do círculo e para a face interna do pneu)
function corte(a, b) { let lo = 0, hi = 1; const ka = pecaDe(a);
  for (let it = 0; it < 24; it++) { const m = (lo + hi) / 2; if (pecaDe(mistura(a, b, m)) === ka) lo = m; else hi = m; }
  return mistura(a, b, (lo + hi) / 2); }
let divididos = 0;
for (let t = 0; t < nT; t++) {
  const vs = [vert(idx[3*t]), vert(idx[3*t+1]), vert(idx[3*t+2])], ks = vs.map(pecaDe);
  if (ks[0] === ks[1] && ks[1] === ks[2]) { emite(ks[0], vs); continue; }
  divididos++;
  // recorta o triângulo para cada peça que ele toca (Sutherland-Hodgman com a "borda" da peça)
  for (const k of new Set(ks)) {
    const poli = [];
    for (let i = 0; i < 3; i++) { const a = vs[i], b = vs[(i + 1) % 3], ia = ks[i] === k, ib = ks[(i + 1) % 3] === k;
      if (ia) poli.push(a);
      if (ia !== ib) poli.push(corte(ia ? a : b, ia ? b : a)); }
    emite(k, poli);
  }
}

// documento novo: mesma textura e material, 5 malhas
const out = new Document(); const buf = out.createBuffer();
const acc = (tipo, arr) => out.createAccessor().setType(tipo).setArray(arr).setBuffer(buf);
const matOrig = prim.getMaterial(), texOrig = matOrig?.getBaseColorTexture();
const mat = out.createMaterial('carroceria').setMetallicFactor(matOrig?.getMetallicFactor() ?? 0).setRoughnessFactor(matOrig?.getRoughnessFactor() ?? 0.75);
if (texOrig) mat.setBaseColorTexture(out.createTexture('cor').setImage(texOrig.getImage()).setMimeType(texOrig.getMimeType()));
const cena = out.createScene('veiculo');
const nomes = ['corpo', ...RODAS.map(r => r[0])];
partes.forEach((pt, k) => {
  if (!pt.idx.length) { console.warn('sem triângulos:', nomes[k]); return; }
  const p = out.createPrimitive().setIndices(acc('SCALAR', new Uint32Array(pt.idx))).setMaterial(mat);
  p.setAttribute('POSITION', acc('VEC3', new Float32Array(pt.pos)));
  if (pt.nor.length) p.setAttribute('NORMAL', acc('VEC3', new Float32Array(pt.nor)));
  if (pt.uv.length) p.setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(pt.uv)));
  cena.addChild(out.createNode(nomes[k]).setMesh(out.createMesh(nomes[k]).addPrimitive(p)));
});
const rnd = v => +v.toFixed(3);
cena.setExtras({ ...extrasCena, rodas: RODAS.map(([nome, zc, sx]) => ({ nome, z: rnd(zc), y: rnd(cy), r: rnd(r), lado: sx, frente: nome[4] === 'F' })) });
const usadas = (doc.getRoot().listExtensionsUsed?.() || []).map(e => e.extensionName);
if (texOrig?.getMimeType() === 'image/webp' || usadas.includes('EXT_texture_webp')) out.createExtension(EXTTextureWebP).setRequired(true);
out.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await out.transform(weld(), prune(), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
await new NodeIO().registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }).write(destino, out);
const kb = f => Math.round(statSync(f).size / 1024);
console.log(`${entrada} (${kb(entrada)} KB) → ${destino} (${kb(destino)} KB) · r=${r.toFixed(2)} eixos z=${zf.toFixed(2)} / ${zt.toFixed(2)} · ` +
  `${nT} triângulos, ${divididos} divididos na borda · roda: ${partes.slice(1).map(p => p.idx.length / 3).join('/')} · corpo ${partes[0].idx.length / 3}`);
