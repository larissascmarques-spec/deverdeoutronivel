import {createClient} from 'npm:@supabase/supabase-js@2.80.0'
import {assemble,type Snapshot} from '../don-bank/render.ts'
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}})
const origins=['https://deverdeoutronivel.vercel.app','https://dever-outro-nivel-previa.larissa7288.chatgpt.site']
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
async function rpc(name:string,args:object){const r=await db.rpc(name,args);if(r.error)throw Error(r.error.message);return r.data as any}
async function work(id:string,user:string){
 const j=await rpc('don_bank_claim',{p_id:id,p_user_id:user});if(!j)return
 try{
  const selected=new Map((j.snapshots as Snapshot[]).map(s=>[s.image.id,s.image]))
  if([...selected.values()].reduce((n,i)=>n+i.byte_size,0)>16*1024*1024||[...selected.values()].reduce((n,i)=>n+i.width*i.height,0)>20000000)throw Error('As imagens deste conjunto estão muito grandes para o PDF. Escolha menos folhas ou use cópias otimizadas para impressão.')
  const images=new Map<string,Uint8Array>()
  for(const s of j.snapshots as Snapshot[])if(!images.has(s.image.id)){
   const r=await db.storage.from('dever-bank').download(s.image.object_path);if(r.error||!r.data)throw Error('Ilustração indisponível. Peça à colaboradora para conferir o arquivo.')
   const bytes=new Uint8Array(await r.data.arrayBuffer())
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(bytes).buffer))).map(x=>x.toString(16).padStart(2,'0')).join('')
   if(digest!==s.image.digest)throw Error('A ilustração foi alterada. Peça à colaboradora para revisar o cadastro.')
   images.set(s.image.id,bytes)
  }
  const result=await assemble(j.snapshots,images),files:object[]=[],pages:object[]=[],prefix=`${user}/${id}/${j.lease}/`
  const upload=async(path:string,bytes:Uint8Array,mime:string)=>{const r=await db.storage.from('dever-activities').upload(path,bytes,{contentType:mime,upsert:true});if(r.error)throw Error('Não foi possível salvar o PDF. Tente novamente.')}
  for(const [kind,bytes] of result.files){const path=prefix+kind+'.pdf';await upload(path,bytes,'application/pdf');files.push({kind,object_path:path})}
  for(const [i,svg] of result.previews.entries()){const path=prefix+`page-${i+1}.svg`;await upload(path,new TextEncoder().encode(svg),'image/svg+xml');pages.push({page_number:i+1,object_path:path})}
  await rpc('don_bank_finish',{p_id:id,p_user_id:user,p_lease:j.lease,p_result:{files,pages,answers:result.answers}})
 }catch(e){await rpc('don_bank_fail',{p_id:id,p_user_id:user,p_lease:j.lease,p_error:e instanceof Error?e.message:'Não foi possível montar o material.'})}
}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get('Origin')||origins[0],headers={'Access-Control-Allow-Origin':origins.includes(origin)?origin:origins[0],'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS','Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'}
 const reply=(s:number,data:unknown)=>new Response(JSON.stringify(data),{status:s,headers})
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});if(req.method!=='POST')return reply(405,{error:'Método não permitido.'})
 try{
  const auth=req.headers.get('Authorization')?.replace(/^Bearer /,'')||'',{data:{user},error}=await db.auth.getUser(auth)
  if(error||!user)return reply(401,{error:'Entre na sua conta.'})
  if(!await rpc('don_user_has_access',{p_user_id:user.id}))return reply(403,{error:'Seu acesso não está liberado.'})
  const raw=await req.text();if(raw.length>4096)return reply(413,{error:'Pedido muito grande.'});let b;try{b=JSON.parse(raw)}catch{return reply(400,{error:'Pedido inválido.'})}
  let id=b.id
  if(b.action==='create'){
   const r=b.request
   if(!r||![1,2,3,4,5].includes(r.year)||!['lingua-portuguesa','matematica','ciencias','historia','geografia'].includes(r.subjectId)||![1,3,5].includes(r.pageCount)||!['essencial','intermediario','desafiador'].includes(r.difficulty)||typeof r.topicId!=='string'||r.topicId.length>160||typeof r.topicLabel!=='string'||r.topicLabel.trim().length<3||r.topicLabel.length>120||r.extraContext||r.visualReferenceVersion!=='layout-aprovado-v1'||!UUID.test(b.clientRequestId))return reply(400,{error:'Escolha um assunto disponível no banco e confira os campos.'})
   id=await rpc('don_bank_begin',{p_user_id:user.id,p_request:r,p_client_id:b.clientRequestId})
  }else if(!['advance','retry'].includes(b.action)||typeof id!=='string'||!UUID.test(id))return reply(400,{error:'Pedido inválido.'})
  if(b.action==='retry'&&!await rpc('don_bank_retry',{p_id:id,p_user_id:user.id}))return reply(409,{error:'Este pedido não permite nova tentativa. Monte um novo pedido com os exercícios do banco.'})
  EdgeRuntime.waitUntil(work(id,user.id));return reply(202,{id})
 }catch(e){const m=e instanceof Error?e.message:'';return reply(400,{error:m.includes('BANK_INSUFFICIENT')?'Não há folhas revisadas suficientes para esse assunto e dificuldade. Escolha menos folhas ou outro assunto.':m.includes('ACTIVE_JOB')?'Você já tem um pedido em preparação. Consulte Minhas atividades.':'Não foi possível montar o pedido. Tente novamente.'})}
})
