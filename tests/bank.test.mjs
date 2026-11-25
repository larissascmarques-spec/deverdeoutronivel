import assert from 'node:assert/strict'
import {readFile,mkdtemp,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {build} from 'esbuild'
import {PDFDocument} from 'pdf-lib'
const dir=await mkdtemp(join(tmpdir(),'bank-test-'))
try{
 await build({entryPoints:['supabase/functions/don-bank/render.ts'],bundle:true,platform:'node',format:'esm',outfile:join(dir,'render.mjs'),alias:{'npm:pdf-lib@1.17.1':'pdf-lib'}})
 await build({entryPoints:['supabase/functions/don-bank/model.ts'],bundle:true,platform:'node',format:'esm',outfile:join(dir,'model.mjs')})
 const {assemble,checkLayout}=await import(join(dir,'render.mjs')),{validateExercise,validateContent}=await import(join(dir,'model.mjs'))
 const png=await readFile('public/references/layout-aprovado.png'),d=await PDFDocument.create(),i=await d.embedPng(png)
 const content={title:'A feira de livros',intro:'Observe a ilustração e responda às perguntas. <script>texto</script>',questions:[{text:'Uma banca tem 12 livros e recebe mais 8. Quantos livros há agora?',answer:'RESPOSTA_SECRETA_20',explanation:'Somamos 12 com 8 e obtemos 20.',lines:2,openEnded:false,criteria:''}],guide:{objective:'Resolver uma situação de adição.',materials:'Lápis e papel.',duration:'15 minutos',howToHelp:'Pergunte o que mudou na quantidade.',commonMistakes:'Confundir receber com retirar.'}}
 const snapshot={id:'fixture',year:3,subject_id:'matematica',skill_code:'EF03MA06',topic_label:'Adição e subtração',difficulty:'essencial',approved:true,review_id:'fixture',content,image:{id:'fixture-image',object_path:'fixture.png',mime:'image/png',digest:'fixture',width:i.width,height:i.height}}
 validateExercise(snapshot,[{code:'EF03MA06'}]);assert.throws(()=>validateExercise({...snapshot,year:1},[{code:'EF03MA06'}]))
 assert.throws(()=>validateContent({...content,questions:[{...content.questions[0],answer:''}]}))
 assert.throws(()=>validateContent({...content,questions:[{...content.questions[0],openEnded:true,criteria:''}]}))
 await checkLayout(snapshot)
 await assert.rejects(()=>checkLayout({...snapshot,content:{...content,intro:'Muito texto '.repeat(300)}}))
 const result=await assemble([snapshot,snapshot,snapshot],new Map([['fixture-image',new Uint8Array(png)]]))
 assert.equal(result.previews.length,3);assert.equal(result.answers.entries.length,3);assert.equal(new Set(result.answers.entries.map(x=>x.questionId)).size,3)
 for(const svg of result.previews){assert.ok(svg.includes('Uma banca tem'));assert.ok(!svg.includes('RESPOSTA_SECRETA'));assert.ok(!svg.includes('<script>'));assert.ok(svg.includes('&lt;script&gt;'));assert.ok(svg.includes('data:image/png;base64,'))}
 await writeFile('/tmp/bank-layout-check.pdf',result.files.get('child_activity'));
 const child=await PDFDocument.load(result.files.get('child_activity'));assert.equal(child.getPageCount(),3)
 for(const page of child.getPages()){assert.ok(Math.abs(page.getWidth()-595.28)<.01);assert.ok(Math.abs(page.getHeight()-841.89)<.01)}
 for(const name of ['answer_key','mother_guide','calculation_sheet'])assert.ok((await PDFDocument.load(result.files.get(name))).getPageCount()>0)
 const nonmath=await assemble([{...snapshot,subject_id:'ciencias'}],new Map([['fixture-image',new Uint8Array(png)]]));assert.equal(nonmath.files.has('calculation_sheet'),false)
 await assert.rejects(()=>assemble([snapshot],new Map()))
 for(const name of ['don-generate','don-bank']){const code=await readFile('supabase/functions/'+name+'/index.ts','utf8');assert.ok(!code.includes('api.openai.com'))}
 console.log('PASS: reviewed content validation, year matching, overflow rejection, A4 PDF, shared preview, image embedding, answer isolation, escaping, support PDFs and no AI endpoint')
}finally{await rm(dir,{recursive:true,force:true})}
