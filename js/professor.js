// Professor Gilsomar, de Química (08/12, pedido do Maicon): de dia ele dá voltas pela calçada da quadra do
// Colégio Euclides (Napoleão Laureano, Borges de Medeiros, Alfredo Chaves e Av. Paraná). Se o jogador
// conversa com ele (T), ele para, olha e conta uma história dos alunos — todas inventadas, sem nome de aluno
// de verdade (alunos jogam). Modelo: Meshy → Blender 30 mil tri → Mixamo (ia/pessoas/gilsomar).
import * as THREE from 'three';
import { clone as clonarEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { scene } from './cena.js';
import { ruas } from './cidade.js';
import { horaJogo } from './ceu.js';
import { papoUI } from './moradores.js';

const NOME='Professor Gilsomar', QUEM='Química · Colégio Euclides';
// eixos das ruas em volta da quadra (OSM): NO, NE, SE, SO — Borges, Alfredo Chaves, Av. Paraná, Napoleão Laureano
const CANTOS=[[-785,79],[-666,89],[-676,207],[-797,196]];
const LADOS=['Borges de Medeiros','Alfredo Chaves','Paraná','Napoleão Laureano'];
const VEL=1.15, HORA=[6.6,19.2], RAIO_ANIMA=80, RAIO_PAPO=6;
const CHAVE='matelandia3d.professor';

const HISTORIAS=[
  'Teve um aluno do 1º ano que montou o vulcão de bicarbonato com vinagre pra feira de ciências. Só que ele achou que "mais é melhor" e botou o pacote inteiro. A espuma desceu a mesa, atravessou o corredor e parou no sapato da diretora. Ela olhou pra mim e disse: "Professor, isso é reação exotérmica?" Não era, mas a minha foi!',
  'Uma vez uma aluna decorou a tabela periódica inteira em forma de funk. "Hidrogênio, Hélio, Lítio, vem…" Tirou 10 na prova. O problema é que até hoje, quando eu vejo a tabela, escuto o batidão na cabeça.',
  'Na prova eu perguntei "o que é um mol?". Um aluno respondeu: "é um bichinho que cava buraco no jardim". Dei meio ponto pela criatividade e escrevi do lado: "esse é a toupeira, em inglês. O nosso tem 6 vezes 10 elevado a 23 coisas".',
  'Fizemos indicador de pH com repolho roxo. Uma aluna levou o repolho de casa e a mãe achou que ela ia fazer salada no colégio. No outro dia a mãe mandou um bilhete: "Professor, o repolho ficou rosa no vinagre. É normal?" É sim, mãe! É química!',
  'Teve a feira em que a turma do 2º ano acendeu um LED com pilha de batata. Ficou lindo. Aí bateu o sinal do recreio e, quando eu voltei, metade das batatas tinha sumido. A pilha virou lanche. Energia química se transformando em energia de adolescente.',
  'Um aluno me perguntou se dava pra fazer ouro no laboratório. Eu falei do Lavoisier: "na natureza nada se cria, nada se perde, tudo se transforma". Ele pensou um pouco e disse: "então o meu boletim também vai se transformar, professor?" Só se ele estudar!',
  'No teste de chama, cada sal dá uma cor: sódio amarelo, cobre verde, estrôncio vermelho. A turma ficou tão empolgada que pediu pra repetir, e repetir… Quando vi, tinha gente da outra sala na porta achando que era festa junina.',
  'Teve um aluno que dormiu na aula de cinética química. Acordou com a turma inteira olhando. Eu só falei: "taí o exemplo de reação lenta, pessoal. Precisa de catalisador!" Ele riu, e nunca mais dormiu na minha aula. Café é catalisador, né?',
  'Uma aluna escreveu na prova que a água é "H2O, mas a de Matelândia é H2O com saudade". Não sei de onde ela tirou isso, mas guardei a prova. Tá na minha gaveta até hoje.',
  'Ano passado um ex-aluno apareceu aqui no portão. Formado em Farmácia! Disse que escolheu a profissão por causa das aulas de química. Eu fiquei todo bobo… E ele ainda lembrou da vez que eu derrubei a proveta no primeiro dia de aula. Essa parte eu queria que ele tivesse esquecido.',
  'Regra número um do laboratório: nunca, nunca provar nada! Um aluno achou um pote escrito NaCl e ficou com cara de quem ia experimentar. Eu tirei da mão dele na hora. Era sal de cozinha mesmo… mas no laboratório a gente não prova nem sal. Lição pra vida!',
  'Uma turma inteira combinou de vir de jaleco branco no dia da prova, pra "entrar no clima". Pareciam um congresso de cientistas. A média da sala foi a maior do ano. Não sei se foi o jaleco ou o estudo, mas eu adotei: dia de prova agora é dia de jaleco.',
  'Teve um aluno que chamava o sódio de "Na-da". "Professor, quanto de Na-da vai nessa fórmula?" Eu respondia: "Na-da, não! Na é sódio!" Virou piada da turma. No fim do ano ele acertou todas as fórmulas. Nada como uma boa piada pra fixar a matéria.',
  'Uma vez faltou luz no meio da aula prática. Escuridão total. Aí alguém lembrou que a gente tinha preparado uma reação que brilha no escuro — quimiluminescência. A sala inteira gritou "uaaau". Foi a melhor falta de luz da história do Euclides.',
];
const FALAS_ANDANDO=['Bom dia! Já fez a lição?','Olha o portão, pessoal!','Cuidado ao atravessar!','Química tá em tudo, até no pão de queijo!','Quem esqueceu o jaleco de novo?','Estudou pra prova de sexta?'];
const FALAS_TCHAU=['Até mais! Estuda, hein!','Tchau! Vai com cuidado.','Volta depois que eu lembro de outra!'];

const sorteia=l=>l[(Math.random()*l.length)|0];
const toque=()=>matchMedia('(pointer:coarse)').matches;
let falar=()=>{}, P=null, rota=null;
let lidas=[]; try{ lidas=JSON.parse(localStorage.getItem(CHAVE)||'[]').filter(n=>Number.isInteger(n)&&n<HISTORIAS.length); }catch(e){}

// contorno da quadra pela calçada: cada rua afastada para dentro (meia largura + 1,3 m) e cruzada com a próxima
function montarRota(){
  const larg=n=>{ const r=ruas.find(r=>!r.pe&&r.nome&&r.nome.includes(n)); return r?.w||8; };
  const cx=CANTOS.reduce((s,c)=>s+c[0],0)/4, cz=CANTOS.reduce((s,c)=>s+c[1],0)/4;
  const linhas=CANTOS.map((a,i)=>{ const b=CANTOS[(i+1)%4], dx=b[0]-a[0], dz=b[1]-a[1], L=Math.hypot(dx,dz);
    let nx=-dz/L, nz=dx/L; if((cx-a[0])*nx+(cz-a[1])*nz<0){ nx=-nx; nz=-nz; }                 // normal para dentro da quadra
    const o=larg(LADOS[i])/2+1.3; return { x:a[0]+nx*o, z:a[1]+nz*o, dx:dx/L, dz:dz/L }; });
  const pts=linhas.map((l,i)=>{ const m=linhas[(i+3)%4], den=l.dx*m.dz-l.dz*m.dx;               // canto i = linha anterior × linha i
    const t=((m.x-l.x)*m.dz-(m.z-l.z)*m.dx)/den; return [l.x+l.dx*t, l.z+l.dz*t]; });
  return pts;
}

export async function iniciarProfessor(fala, carregarModelo){
  falar=fala;
  const m=await carregarModelo('gilsomar'); if(!m) return;
  rota=montarRota();
  const obj=clonarEsqueleto(m.cena), e=1.75/m.altura;
  obj.scale.multiplyScalar(e); obj.traverse(o=>{ if(o.isMesh) o.frustumCulled=false; });
  const corpo=new THREE.Group(); corpo.add(obj); obj.position.y=-m.base*e; scene.add(corpo);
  const mixer=new THREE.AnimationMixer(obj), acoes={};
  for(const [n,c] of Object.entries(m.anims)) acoes[n]=mixer.clipAction(c);
  P={ prof:true, nome:NOME, obj:corpo, mixer, acoes, atual:null, x:rota[0][0], z:rota[0][1], i:1, modo:'andar', t:0, parar:20+Math.random()*25, fala:8, aberto:false, y:0 };
  animar('andar'); mixer.update(0);
}

function animar(nome, uma=false){
  const a=P.acoes[nome]||P.acoes.parado; if(!a||P.atual===a) return;
  a.reset(); a.setLoop(uma?THREE.LoopOnce:THREE.LoopRepeat); a.clampWhenFinished=uma; a.play();
  if(P.atual) P.atual.crossFadeTo(a,0.3,false); P.atual=a; P.animUma=uma?a.getClip().duration:0;
}
const presente=()=>{ const h=horaJogo(); return h>=HORA[0]&&h<HORA[1]; };

export function atualizarProfessor(dt, jog){
  if(!P) return;
  const vis=presente(), d=Math.hypot(P.x-jog.x,P.z-jog.z);
  P.obj.visible=vis&&d<350;
  if(!vis){ if(P.aberto) papoUI.fechar(); return; }
  if(P.aberto){                                                                // conversa: parado, de frente pro jogador
    if(!papoUI.aberto()||d>RAIO_PAPO){ P.aberto=false; if(papoUI.aberto()) papoUI.fechar(); P.modo='parado'; P.t=1.5; falar(P,sorteia(FALAS_TCHAU),2.5); }
    else { P.obj.rotation.y=Math.atan2(jog.x-P.x,jog.z-P.z); if(P.animUma&&(P.animUma-=dt)<=0) animar('parado'); }
  } else if(P.modo==='parado'){
    P.t-=dt; if(P.t<=0){ P.modo='andar'; animar('andar'); }
  } else {
    const alvo=rota[P.i], ax=alvo[0]-P.x, az=alvo[1]-P.z, L=Math.hypot(ax,az);
    if(L<0.5) P.i=(P.i+1)%rota.length;
    else { const p=Math.min(L,VEL*dt); P.x+=ax/L*p; P.z+=az/L*p; P.obj.rotation.y=Math.atan2(ax,az); }
    P.parar-=dt; if(P.parar<=0){ P.parar=25+Math.random()*35; P.modo='parado'; P.t=4+Math.random()*5; animar('parado'); }
    P.fala-=dt; if(P.fala<=0){ P.fala=14+Math.random()*16; if(d<16) falar(P,sorteia(FALAS_ANDANDO),3); }
  }
  P.obj.position.set(P.x,0,P.z);
  if(d<RAIO_ANIMA) P.mixer.update(dt);
}

// pedestres.js: o professor entra na lista de "quem está perto" (dica T/G/H/X e as ações)
export function professorPerto(x,z,r){ return P&&presente()&&Math.hypot(P.x-x,P.z-z)<r?P:null; }

function proxima(){
  let livres=HISTORIAS.map((_,i)=>i).filter(i=>!lidas.includes(i));
  if(!livres.length){ lidas=[]; livres=HISTORIAS.map((_,i)=>i); }
  const n=sorteia(livres); lidas.push(n); try{ localStorage.setItem(CHAVE,JSON.stringify(lidas)); }catch(e){}
  return n;
}
function contar(primeira){
  const n=proxima(), total=HISTORIAS.length, conhecidas=new Set(lidas).size;
  const intro=primeira?sorteia(['Ah, quer ouvir uma história? Senta que lá vem…','Opa! Deixa eu te contar uma dos meus alunos…','Você tem um minuto? Lembrei de uma boa!'])+'\n\n':'';
  animar('mexer',true);
  papoUI.mostrar(NOME, QUEM, `📖 ${conhecidas}/${total}`, intro+HISTORIAS[n],
    [['Conta outra, professor!', ()=>contar(false)], ['Hahaha, essa foi boa!', ()=>{ falar(P,'Hahaha! Bons tempos.',2.5); contar(false); }], ['Valeu! Até mais, professor.', ()=>{ papoUI.fechar(); }]],
    toque()?'':'Responda com o número · Esc fecha');
}

// T/G/H/X perto dele (chamado pelo interagir do pedestres.js)
export function interagirProfessor(acao){
  if(!P) return;
  if(acao==='conversar'){ P.aberto=true; P.modo='parado'; animar('parado'); falar(P,'Oi! Tudo bem?',2.5); contar(true); }
  else if(acao==='cumprimentar'){ P.modo='parado'; P.t=3; animar('acenar',true); falar(P,sorteia(['Bom dia! Tudo certo?','Opa, tudo bem?','E aí, estudando bastante?']),2.5); }
  else if(acao==='seguir'){ P.modo='parado'; P.t=2; falar(P,'Agora não dá, tô de olho no portão!',3); }
  else if(acao==='assustar'){ P.modo='parado'; P.t=2.5; falar(P,'Ô! Quase derrubei os tubos de ensaio!',2.5); }
}
export const _testeProfessor={ get P(){ return P; }, rota:()=>rota, HISTORIAS, interagirProfessor };
