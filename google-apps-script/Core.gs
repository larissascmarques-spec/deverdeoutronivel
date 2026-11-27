/** Regras determinísticas. Nenhuma chamada de IA. */
const DN = Object.freeze({
  title:'Dever de Outro Nível',version:'google-1',owner:'larissasc.marques@gmail.com',editor:'talitafpublicitaria@gmail.com',
  subjects:{'lingua-portuguesa':'Língua Portuguesa',matematica:'Matemática',ciencias:'Ciências',historia:'História',geografia:'Geografia'},
  levels:['essencial','intermediario','desafiador'],loginMinutes:20,sessionDays:30,
  bank:{Imagens:['id','nome','mime','bytes','alterado_em','url'],Exercicios:['id','imagem_id','ano','materia','bncc','assunto','dificuldade','conteudo_json','status','revisao_hash','revisado_por','revisado_em'],BNCC:['codigo','descricao','objeto','fonte']},
  private:{Acessos:['email','perfil','ativo'],Sessoes:['hash','email','tipo','expira_em','usado_em'],Pedidos:['id','email','chave_cliente','status','pedido_json','criado_em','lease','lease_expira_em','erro'],Itens:['pedido_id','ordem','snapshot_json'],Arquivos:['pedido_id','tipo','drive_id','nome'],Transacoes:['id','email','produto','status','data_evento'],Envios:['id','email','status','erro','atualizado_em']}
});
function email_(value){const s=String(value||'').trim().toLowerCase();if(s.length>254||!/^\S+@\S+\.\S+$/.test(s))throw Error('Confira o e-mail informado.');return s;}
function text_(v,min,max,label){if(typeof v!=='string'||v.trim().length<min||v.length>max)throw Error('Confira '+label+'.');return v.trim();}
function validateExercise_(e,skills){
  if(!e||![1,2,3,4,5].includes(Number(e.year))||!DN.subjects[e.subject_id]||!DN.levels.includes(e.difficulty))throw Error('Confira o ano, a matéria e a dificuldade.');
  text_(e.topic_label,3,120,'o assunto');const c=e.content;
  if(!c)throw Error('Complete o exercício.');text_(c.title,3,90,'o título');text_(c.intro,3,500,'o enunciado');
  const part={'lingua-portuguesa':'LP',matematica:'MA',ciencias:'CI',historia:'HI',geografia:'GE'};
  if(!skills.some(s=>s.codigo===e.skill_code)||e.skill_code.slice(4,6)!==part[e.subject_id]||!['0'+e.year,'15',e.year<=2?'12':'35'].includes(e.skill_code.slice(2,4)))throw Error('A habilidade BNCC precisa corresponder ao ano e à matéria.');
  if(!Array.isArray(c.questions)||c.questions.length<1||c.questions.length>6)throw Error('Use de uma a seis questões.');
  let estimate=220+Math.ceil(c.intro.length/75)*15;
  c.questions.forEach(q=>{text_(q.text,3,300,'a pergunta');text_(q.answer,1,1000,'a resposta');text_(q.explanation,3,1200,'a explicação');if(!Number.isInteger(q.lines)||q.lines<1||q.lines>5)throw Error('Use de uma a cinco linhas para responder.');if(typeof q.openEnded!=='boolean')throw Error('Confira o tipo da resposta.');if(q.openEnded)text_(q.criteria,3,1000,'os critérios de correção');estimate+=Math.ceil(q.text.length/75)*15+q.lines*16+25;});
  if(estimate>650)throw Error('O exercício está comprido para uma folha A4. Reduza textos ou linhas de resposta.');
  ['objective','materials','duration','howToHelp','commonMistakes'].forEach(k=>text_(c.guide&&c.guide[k],1,1500,'o guia da mãe'));
  if(!e.image_id)throw Error('Escolha uma ilustração do banco.');return e;
}
function validateRequest_(r){if(!r||![1,2,3,4,5].includes(Number(r.year))||!DN.subjects[r.subjectId]||!DN.levels.includes(r.difficulty)||![1,3,5].includes(Number(r.pageCount)))throw Error('Confira ano, matéria, dificuldade e quantidade.');text_(r.topicId,3,160,'o assunto selecionado');return r;}
function selectExercises_(bank,r,history){
  validateRequest_(r);const count=Number(r.pageCount),used={};(history||[]).forEach(x=>used[x.id]=(used[x.id]||0)+1);
  const rows=bank.filter(e=>e.approved&&Number(e.year)===Number(r.year)&&e.subject_id===r.subjectId&&e.difficulty===r.difficulty&&e.skill_code+':'+e.topic_label===r.topicId);
  if(rows.length<count)throw Error('Ainda não há exercícios revisados suficientes. Escolha menos folhas ou outro assunto.');
  return rows.map(e=>({e,used:used[e.id]||0,tie:Math.random()})).sort((a,b)=>a.used-b.used||a.tie-b.tie).slice(0,count).map(x=>x.e);
}
function normalize_(s){return String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
function iso_(date){return new Date(date||Date.now()).toISOString();}
function equal_(a,b){a=String(a);b=String(b);let n=a.length^b.length;for(let i=0;i<Math.max(a.length,b.length);i++)n|=(a.charCodeAt(i)||0)^(b.charCodeAt(i)||0);return n===0;}
function safeCell_(v){return typeof v==='string'&&/^[=+@-]/.test(v)?"'"+v:v;}
