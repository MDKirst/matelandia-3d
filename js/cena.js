// Renderizador, cena, câmera e luzes
import * as THREE from 'three';
import { LEVE, Q } from './config.js';
import './canvastex.js';   // celular: reduz texturas dos modelos ao carregar (precisa vir antes de qualquer GLTFLoader)

export const $ = id=>document.getElementById(id);
export const cv = $('c');
export const renderer = new THREE.WebGLRenderer({canvas:cv, antialias:!LEVE, powerPreference:'high-performance'});
// celular: tela de 3x desenhava 9x os pixels. 13/12 (auditoria): no PC o teto era 2 (tela 2x = 4x os pixels); agora 1,5
const PR_MAX = LEVE?Math.min(devicePixelRatio,1.25):Math.min(devicePixelRatio,1.5), PR_MIN = Math.min(PR_MAX, LEVE?0.6:0.75);
renderer.setPixelRatio(PR_MAX);
renderer.outputColorSpace = THREE.SRGBColorSpace;

export const scene = new THREE.Scene();
const CEU = 0xbfd9ee;
scene.background = new THREE.Color(CEU);
scene.fog = LEVE?new THREE.Fog(CEU, 170, 720):new THREE.Fog(CEU, 260, 1300);   // leve: neblina mais perto (e a câmera não desenha além dela)

export const camera = new THREE.PerspectiveCamera(60, 1, 0.3, LEVE?800:4000);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f7a, 1.6));
const sol = new THREE.DirectionalLight(0xfff2dd, 1.8); sol.position.set(-0.5,1,0.35); scene.add(sol);

function resize(){ renderer.setSize(innerWidth,innerHeight,false); camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize',resize); resize();

// Camadas planas não usam depth: zero "z-fighting". A ordem de desenho vem do renderOrder.
export const flat = o=>Object.assign(o,{depthTest:false,depthWrite:false});

// Chão base (aparece enquanto o satélite carrega); segue o avatar
export const base = new THREE.Mesh(new THREE.PlaneGeometry(9000,9000).rotateX(-Math.PI/2), new THREE.MeshBasicMaterial(flat({color:0x6f8f5a})));
base.renderOrder = -30; scene.add(base);

// Resolução que se ajusta sozinha (13/12, auditoria): a cada 2 s olha a média do quadro. Acima de ~22 ms (menos de
// ~45 fps) desenha com menos pixels; abaixo de ~14 ms, e se tinha baixado, volta aos poucos. ?adapta=0 desliga.
const ADAPTA = Q.get('adapta')!=='0';
let soma=0, n=0;
export function ajustarResolucao(dt){
  if(!ADAPTA||document.hidden) return;
  soma+=dt; n++; if(soma<2) return;
  const ms=soma/n*1000; soma=0; n=0;
  const pr=renderer.getPixelRatio();
  let novo=pr;
  if(ms>22) novo=Math.max(PR_MIN, pr-0.15);
  else if(ms<14) novo=Math.min(PR_MAX, pr+0.15);
  if(Math.abs(novo-pr)>0.01) renderer.setPixelRatio(novo);
}
