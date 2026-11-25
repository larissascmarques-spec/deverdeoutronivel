export type BankContent={title:string;intro:string;questions:{text:string;answer:string;explanation:string;lines:number;openEnded:boolean;criteria:string}[];guide:{objective:string;materials:string;duration:string;howToHelp:string;commonMistakes:string}}
export const SUBJECTS:Record<string,string>={'lingua-portuguesa':'Língua Portuguesa',matematica:'Matemática',ciencias:'Ciências',historia:'História',geografia:'Geografia'}
export function validateContent(c:any):asserts c is BankContent{
 const text=(v:unknown,min:number,max:number)=>typeof v==='string'&&v.trim().length>=min&&v.length<=max
 if(!c||!text(c.title,3,90)||!text(c.intro,3,600)||!Array.isArray(c.questions)||c.questions.length<1||c.questions.length>6)throw Error('Informe título, enunciado e de uma a seis perguntas.')
 for(const q of c.questions)if(!text(q.text,3,350)||!text(q.answer,1,1000)||!text(q.explanation,3,1500)||!Number.isInteger(q.lines)||q.lines<1||q.lines>5||typeof q.openEnded!=='boolean'||typeof q.criteria!=='string'||q.criteria.length>1000||q.openEnded&&!q.criteria.trim())throw Error('Confira os enunciados, respostas comentadas, critérios e espaços de resposta.')
 for(const k of ['objective','materials','duration','howToHelp','commonMistakes'])if(!text(c.guide?.[k],1,1500))throw Error('Complete todos os campos do guia da mãe.')
}
export function validateExercise(e:any,skills:any[]){
 validateContent(e?.content)
 const part:Record<string,string>={'lingua-portuguesa':'LP',matematica:'MA',ciencias:'CI',historia:'HI',geografia:'GE'}
 const skill=skills.find(s=>s.code===e.skill_code)
 if(![1,2,3,4,5].includes(e.year)||!SUBJECTS[e.subject_id]||!['essencial','intermediario','desafiador'].includes(e.difficulty)||typeof e.topic_label!=='string'||e.topic_label.trim().length<3||e.topic_label.length>120||!skill||skill.code.slice(4,6)!==part[e.subject_id]||!['0'+e.year,'15',e.year<=2?'12':'35'].includes(skill.code.slice(2,4)))throw Error('Confira o ano, a matéria, o assunto e a habilidade BNCC.')
}
export function cleanText(s:string){return s.normalize('NFC').replace(/[\u0000-\u0008\u000b-\u001f]/g,' ').replace(/[−–—]/g,'-').replace(/[“”]/g,'"').replace(/[‘’]/g,"'").replace(/[→⇒]/g,' > ').replace(/[^\x20-\x7e\xa0-\xff\n]/g,' ')}
