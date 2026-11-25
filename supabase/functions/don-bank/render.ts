import {PDFDocument,StandardFonts,rgb,type PDFFont} from 'npm:pdf-lib@1.17.1'
import {type BankContent,SUBJECTS,cleanText,validateContent} from './model.ts'
import {textPDF} from './support.ts'
const W=595.28,H=841.89,NAVY='#0e3560',ORANGE='#e86b1f'
type Shape={kind:'text';x:number;y:number;text:string;size:number;bold?:boolean;color?:string}|{kind:'rect';x:number;y:number;width:number;height:number;color:string;stroke?:string}|{kind:'line';x:number;y:number;x2:number;color:string}|{kind:'image';x:number;y:number;width:number;height:number}
export type Snapshot={id:string;year:number;subject_id:string;skill_code:string;topic_label:string;content:BankContent;approved:boolean;review_id:string;image:{id:string;object_path:string;mime:string;digest:string;byte_size:number;width:number;height:number}}
function wrap(s:string,font:PDFFont,size:number,width:number){const result:string[]=[];for(const paragraph of cleanText(s).split('\n')){let line='';for(const word of paragraph.split(/\s+/).filter(Boolean)){if(font.widthOfTextAtSize(word,size)>width)throw Error('Há uma palavra ou endereço longo demais para a folha.');const next=line?line+' '+word:word;if(font.widthOfTextAtSize(next,size)>width&&line){result.push(line);line=word}else line=next}result.push(line)}return result}
function sheet(s:Snapshot,font:PDFFont,bold:PDFFont){
 validateContent(s.content);const c=s.content,shapes:Shape[]=[];let y=H-110
 shapes.push({kind:'rect',x:0,y:H-48,width:W,height:48,color:NAVY},{kind:'rect',x:0,y:H-53,width:W,height:5,color:ORANGE},{kind:'text',x:30,y:H-30,text:`${s.year}º ANO  |  ${SUBJECTS[s.subject_id]}`,size:12,bold:true,color:'#ffffff'},{kind:'text',x:30,y:H-72,text:'Nome: ____________________________________    Data: ____/____/______',size:10})
 for(const line of wrap(c.title,bold,19,535)){shapes.push({kind:'text',x:30,y,text:line,size:19,bold:true,color:NAVY});y-=23}y-=4
 for(const line of wrap(`BNCC ${s.skill_code}  |  ${s.topic_label}`,font,9,535)){shapes.push({kind:'text',x:30,y,text:line,size:9,color:NAVY});y-=12}y-=10
 for(const line of wrap(c.intro,font,11.5,535)){shapes.push({kind:'text',x:30,y,text:line,size:11.5});y-=16}y-=10
 const scale=Math.min(515/s.image.width,155/s.image.height),iw=s.image.width*scale,ih=s.image.height*scale
 shapes.push({kind:'image',x:(W-iw)/2,y:y-ih,width:iw,height:ih});y-=ih+26
 for(const [i,q] of c.questions.entries()){
  const lines=wrap(`${i+1}. ${q.text}`,font,11.5,515)
  const panelHeight=lines.length*16+q.lines*17+20
  if(y-panelHeight<48)throw Error('O texto e os espaços não cabem em uma folha A4. Reduza o enunciado, as perguntas ou as linhas de resposta.')
  shapes.push({kind:'rect',x:25,y:y-panelHeight+8,width:545,height:panelHeight,color:'#ffffff',stroke:'#d6dfe8'})
  for(const line of lines){shapes.push({kind:'text',x:37,y:y-8,text:line,size:11.5,color:NAVY});y-=16}
  y-=9;for(let n=0;n<q.lines;n++){shapes.push({kind:'line',x:38,y:y-5,x2:555,color:'#b3bdc8'});y-=17}y-=18
 }
 shapes.push({kind:'text',x:30,y:23,text:'Dever de Outro Nível | Leia com atenção e registre suas respostas.',size:8,color:NAVY})
 return shapes
}
function color(h:string){return rgb(parseInt(h.slice(1,3),16)/255,parseInt(h.slice(3,5),16)/255,parseInt(h.slice(5,7),16)/255)}
const esc=(s:string)=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;')
function base64(b:Uint8Array){let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s)}
export async function checkLayout(s:Snapshot){const d=await PDFDocument.create(),f=await d.embedFont(StandardFonts.Helvetica),b=await d.embedFont(StandardFonts.HelveticaBold);sheet(s,f,b)}
export async function assemble(snapshots:Snapshot[],images:Map<string,Uint8Array>){
 const d=await PDFDocument.create(),f=await d.embedFont(StandardFonts.Helvetica),bold=await d.embedFont(StandardFonts.HelveticaBold),previews:string[]=[]
 for(const s of snapshots){const bytes=images.get(s.image.id);if(!bytes)throw Error('Ilustração não encontrada.');const image=s.image.mime==='image/png'?await d.embedPng(bytes):await d.embedJpg(bytes),page=d.addPage([W,H]),svg:string[]=[]
  if(image.width!==s.image.width||image.height!==s.image.height)throw Error('A ilustração foi alterada. Revise o cadastro.')
  for(const shape of sheet(s,f,bold)){
   if(shape.kind==='text'){const font=shape.bold?bold:f,pageColor=shape.color||'#182b3a';page.drawText(shape.text,{x:shape.x,y:shape.y,size:shape.size,font,color:color(pageColor)});svg.push(`<text x="${shape.x}" y="${H-shape.y}" font-size="${shape.size}" font-weight="${shape.bold?'700':'400'}" fill="${pageColor}">${esc(shape.text)}</text>`)}
   else if(shape.kind==='image'){page.drawImage(image,shape);svg.push(`<image x="${shape.x}" y="${H-shape.y-shape.height}" width="${shape.width}" height="${shape.height}" href="data:${s.image.mime};base64,${base64(bytes)}"/>`)}
   else if(shape.kind==='line'){page.drawLine({start:{x:shape.x,y:shape.y},end:{x:shape.x2,y:shape.y},thickness:.5,color:color(shape.color)});svg.push(`<path d="M${shape.x} ${H-shape.y}H${shape.x2}" stroke="${shape.color}" stroke-width=".5"/>`)}
   else{page.drawRectangle({x:shape.x,y:shape.y,width:shape.width,height:shape.height,color:color(shape.color),borderColor:shape.stroke?color(shape.stroke):undefined,borderWidth:shape.stroke ? .6 : 0});svg.push(`<rect x="${shape.x}" y="${H-shape.y-shape.height}" width="${shape.width}" height="${shape.height}" fill="${shape.color}" stroke="${shape.stroke||'none'}"/>`)}
  }
  previews.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="794" height="1123" font-family="Helvetica,Arial,sans-serif"><rect width="100%" height="100%" fill="white"/>${svg.join('')}</svg>`)
 }
 const answers=snapshots.flatMap((s,p)=>s.content.questions.map((q,i)=>({questionId:`${p+1}-${i+1}`,questionLabel:`Folha ${p+1} | Questão ${i+1}`,answer:q.answer,explanation:q.explanation,openEnded:q.openEnded,steps:[],acceptanceCriteria:q.criteria})))
 const answerSections=snapshots.flatMap((s,p)=>s.content.questions.map((q,i)=>({title:`Folha ${p+1} | Questão ${i+1}`,text:`${q.text}\nResposta: ${q.answer}\n${q.explanation}${q.openEnded?'\nCritérios: '+q.criteria:''}`})))
 const guides=snapshots.map((s,p)=>({title:`Folha ${p+1} | ${s.content.title}`,text:`Objetivo: ${s.content.guide.objective}\nMateriais: ${s.content.guide.materials}\nTempo: ${s.content.guide.duration}\nComo ajudar: ${s.content.guide.howToHelp}\nDificuldades comuns: ${s.content.guide.commonMistakes}`}))
 const files=new Map<string,Uint8Array>();files.set('child_activity',await d.save());files.set('answer_key',await textPDF('Gabarito comentado',answerSections,'Respostas dos exercícios selecionados'));files.set('mother_guide',await textPDF('Guia da mãe',guides,'Orientações para acompanhar as atividades'))
 if(snapshots[0].subject_id==='matematica')files.set('calculation_sheet',await textPDF('Folha de cálculo',snapshots.map((s,p)=>({title:`Folha ${p+1} | ${s.content.title}`,text:'Nome: __________________________________\nRegistre o número da questão antes de cada cálculo.\n\n'+Array(21).fill('______________________________________________________').join('\n')})),'Espaço para resolver os cálculos'))
 return {files,previews,answers:{entries:answers}}
}
