// Arruma as rodas separadas das motos de IA (28/11, Maicon: "arruma o pneu da moto").
// As motos vêm com corpo + rodaD + rodaT (o jogo gira as rodas no eixo, moto.js prepararRodas). Dois defeitos
// só apareciam com a roda girando:
//  · a IA pintou parte da banda de rodagem com a textura clara da lataria → girando, uma faixa branca no pneu;
//  · triângulos esticados que passam do raio do pneu (pedaço de para-lama/escape) → espetos girando.
// Aqui: triângulo com vértice além de 1,15 × raio volta para o CORPO (não gira); a banda de rodagem (borda do
// pneu: do aro para fora, ~0,76 do raio) ganha material próprio "pneu": borracha escura, sem textura.
// Uso (dentro de matelandia-3d/): node tools/rodas-moto-arrumar.mjs <entrada.glb> <saida.glb>
import { statSync } from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization } from '@gltf-transform/extensions';
import { dequantize, prune, quantize, weld } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

const [entrada, destino] = process.argv.slice(2);
if (!entrada || !destino) { console.error('uso: node tools/rodas-moto-arrumar.mjs entrada.glb saida.glb'); process.exit(1); }
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions([...ALL_EXTENSIONS]).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
const doc = await io.read(entrada); await doc.transform(dequantize());
const cenaIn = doc.getRoot().listScenes()[0], ex = cenaIn.getExtras(), eixos = ex.eixos, ey = ex.eixoY, raios = [ex.raioD, ex.raioT];

// triângulos de uma peça em coordenadas do mundo: [{p:[9], n:[9], u:[6]}]
function tris(nome) {
  const no = doc.getRoot().listNodes().find(n => n.getName() === nome), M = no.getWorldMatrix(), prim = no.getMesh().listPrimitives()[0];
  const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL'), U = prim.getAttribute('TEXCOORD_0'), idx = prim.getIndices().getArray(), t = [0, 0, 0], t2 = [0, 0];
  const V = i => { P.getElement(i, t); const [x, y, z] = t, p = [M[0]*x+M[4]*y+M[8]*z+M[12], M[1]*x+M[5]*y+M[9]*z+M[13], M[2]*x+M[6]*y+M[10]*z+M[14]];
    let n = null; if (N) { N.getElement(i, t); const [a, b, c] = t, u = M[0]*a+M[4]*b+M[8]*c, v = M[1]*a+M[5]*b+M[9]*c, w = M[2]*a+M[6]*b+M[10]*c, l = Math.hypot(u, v, w) || 1; n = [u/l, v/l, w/l]; }
    let uv = null; if (U) { U.getElement(i, t2); uv = [t2[0], t2[1]]; }
    return { p, n, uv }; };
  const out = []; for (let k = 0; k < idx.length; k += 3) out.push([V(idx[k]), V(idx[k+1]), V(idx[k+2])]);
  return { out, mat: prim.getMaterial() };
}
// toro achatado em volta do eixo X: centro (xc,cy,cz), raio externo re, interno ri, meia largura w. Devolve triângulos.
function toro(xc, cy, cz, re, ri, w, nU = 56, nV = 14) {
  const rc = (re + ri) / 2, a = (re - ri) / 2, P = (i, j) => { const u = i / nU * 2 * Math.PI, v = j / nV * 2 * Math.PI;
    const rr = rc + a * Math.cos(v), x = xc + w * Math.sin(v);
    const n = [Math.sin(v) / w, Math.cos(v) * Math.sin(u) / a, Math.cos(v) * Math.cos(u) / a], l = Math.hypot(...n);
    return { p: [x, cy + rr * Math.sin(u), cz + rr * Math.cos(u)], n: n.map(q => q / l), uv: null }; };
  const out = [];
  for (let i = 0; i < nU; i++) for (let j = 0; j < nV; j++) { const a0 = P(i, j), a1 = P(i + 1, j), b0 = P(i, j + 1), b1 = P(i + 1, j + 1); out.push([a0, b0, a1], [a1, b0, b1]); }
  return out;
}
const corpo = tris('corpo'), pecas = { corpo: corpo.out, rodaD: [], rodaT: [] }, pneus = { rodaD: [], rodaT: [] }, conta = {};
['rodaD', 'rodaT'].forEach((nome, k) => {
  const r = raios[k], cy = ey[k], cz = eixos[k]; let devolvidos = 0, banda = 0;
  for (const T of tris(nome).out) {
    const d = T.map(v => Math.hypot(v.p[1] - cy, v.p[2] - cz) / r);
    if (Math.max(...d) > 1.15) { pecas.corpo.push(T); devolvidos++; continue; }
    // pneu: tudo do aro para fora (a banda de rodagem da IA é facetada; a normal sozinha não pega tudo)
    const c = [0, 1, 2].map(i => (T[0].p[i] + T[1].p[i] + T[2].p[i]) / 3), e1 = [0, 1, 2].map(i => T[1].p[i] - T[0].p[i]), e2 = [0, 1, 2].map(i => T[2].p[i] - T[0].p[i]);
    const fn = [e1[1]*e2[2]-e1[2]*e2[1], e1[2]*e2[0]-e1[0]*e2[2], e1[0]*e2[1]-e1[1]*e2[0]], fl = Math.hypot(...fn) || 1;
    const ry = c[1] - cy, rz = c[2] - cz, rl = Math.hypot(ry, rz) || 1, rad = Math.abs((fn[1]*ry + fn[2]*rz) / (fl * rl));
    if (Math.min(...d) > 0.72 || (Math.min(...d) > 0.68 && rad > 0.55)) { pneus[nome].push(T); banda++; } else pecas[nome].push(T);   // do aro para fora é borracha
  }
  // pneu novo: a borracha da IA vem achatada embaixo e com textura errada; girando, a roda "manca" e pisca branco.
  // Troca pela borracha gerada aqui: toro redondo (raio externo r, interno no aro) com a largura medida do pneu original.
  const xs = pneus[nome].flatMap(T => T.map(v => v.p[0])).sort((a, b) => a - b);
  if (xs.length > 30) {
    const xc = (xs[Math.floor(xs.length * 0.05)] + xs[Math.floor(xs.length * 0.95)]) / 2, larg = Math.max(0.06, (xs[Math.floor(xs.length * 0.95)] - xs[Math.floor(xs.length * 0.05)]) / 2);
    pneus[nome] = toro(xc, cy, cz, r * 0.995, r * 0.72, larg);
  }
  const arred = pneus[nome].length;
  conta[nome] = `${devolvidos} devolvidos ao corpo, ${banda} trocados por pneu novo (${arred} triângulos), ${pecas[nome].length} com textura`;
});

const out = new Document(); const buf = out.createBuffer();
const acc = (tipo, arr) => out.createAccessor().setType(tipo).setArray(arr).setBuffer(buf);
const mIn = corpo.mat, tex = mIn?.getBaseColorTexture();
const mat = out.createMaterial(mIn?.getName() || 'moto').setMetallicFactor(mIn?.getMetallicFactor() ?? 0).setRoughnessFactor(mIn?.getRoughnessFactor() ?? 0.75);
if (tex) mat.setBaseColorTexture(out.createTexture('cor').setImage(tex.getImage()).setMimeType(tex.getMimeType()));
const borracha = out.createMaterial('pneu').setBaseColorFactor([0.03, 0.03, 0.033, 1]).setMetallicFactor(0).setRoughnessFactor(0.95);
function prim(lista, material, comUV) {
  const pos = [], nor = [], uv = [], ind = [];
  for (const T of lista) for (const v of T) { ind.push(pos.length / 3); pos.push(...v.p); if (v.n) nor.push(...v.n); if (comUV && v.uv) uv.push(...v.uv); }
  const p = out.createPrimitive().setIndices(acc('SCALAR', new Uint32Array(ind))).setMaterial(material);
  p.setAttribute('POSITION', acc('VEC3', new Float32Array(pos)));
  if (nor.length === pos.length) p.setAttribute('NORMAL', acc('VEC3', new Float32Array(nor)));
  if (comUV && uv.length) p.setAttribute('TEXCOORD_0', acc('VEC2', new Float32Array(uv)));
  return p;
}
const cena = out.createScene('moto');
for (const nome of ['corpo', 'rodaD', 'rodaT']) {
  const m = out.createMesh(nome).addPrimitive(prim(pecas[nome], mat, true));
  if (pneus[nome]?.length) m.addPrimitive(prim(pneus[nome], borracha, false));
  cena.addChild(out.createNode(nome).setMesh(m));
}
cena.setExtras(ex);
if (tex?.getMimeType() === 'image/webp') out.createExtension(EXTTextureWebP).setRequired(true);
out.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await out.transform(weld(), prune(), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }));
await new NodeIO().registerExtensions([EXTMeshoptCompression, EXTTextureWebP, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder }).write(destino, out);
const kb = f => Math.round(statSync(f).size / 1024);
console.log(`${entrada.split('/').pop()} (${kb(entrada)} KB) → ${kb(destino)} KB · rodaD: ${conta.rodaD} · rodaT: ${conta.rodaT}`);
