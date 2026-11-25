import {createClient} from 'npm:@supabase/supabase-js@2.80.0'
import {PDFDocument} from 'npm:pdf-lib@1.17.1'
import {validateExercise} from './model.ts'
import {checkLayout} from './render.ts'
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}})
const origins=['https://deverdeoutronivel.vercel.app','https://dever-outro-nivel-previa.larissa7288.chatgpt.site']
async function rpc(name:string,args:object){const r=await db.rpc(name,args);if(r.error)throw Error(r.error.message);return r.data as any}
const hash=async(b:Uint8Array)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new Uint8Array(b).buffer))).map(x=>x.toString(16).padStart(2,'0')).join('')
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get('Origin')||origins[0],headers={'Access-Control-Allow-Origin':origins.includes(origin)?origin:origins[0],'Access-Control-Allow-Headers':'authorization,apikey,content-type,x-client-info','Access-Control-Allow-Methods':'POST,OPTIONS','Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'}
 const reply=(s:number,data:unknown)=>new Response(JSON.stringify(data),{status:s,headers})
 if(req.method==='OPTIONS')return new Response(null,{status:204,headers});if(req.method!=='POST')return reply(405,{error:'Método não permitido.'})
 try{
  const auth=req.headers.get('Authorization')?.replace(/^Bearer /,'')||''
  const {data:{user},error}=await db.auth.getUser(auth)
  if(error||!user)return reply(401,{error:'Entre na sua conta.'})
  if(!await rpc('don_user_has_access',{p_user_id:user.id}))return reply(403,{error:'Acesso não liberado.'})
  const raw=await req.text();if(raw.length>25000)return reply(413,{error:'Cadastro muito grande.'})
  let b;try{b=JSON.parse(raw)}catch{return reply(400,{error:'Pedido inválido.'})}
  const editor=await rpc('don_is_bank_editor',{p_user_id:user.id})
  if(b.action==='catalog')return reply(200,{isEditor:editor,topics:await rpc('don_bank_catalog',{})})
  if(!editor)return reply(403,{error:'Somente colaboradoras podem editar o banco.'})
  const manage=(action:string,data:object={})=>rpc('don_bank_manage',{p_user_id:user.id,p_action:action,p_data:data})
  if(b.action==='collaborator_link'){
   if(typeof b.email!=='string'||!await rpc('don_bank_collaborator',{p_owner:user.id,p_email:b.email}))return reply(403,{error:'Colaboradora não autorizada.'})
   const generated=await db.auth.admin.generateLink({type:'magiclink',email:b.email.trim().toLowerCase()})
   if(generated.error)return reply(503,{error:'Não foi possível preparar o acesso.'})
   const secret=new Uint8Array(32);crypto.getRandomValues(secret)
   let raw='';for(const n of secret)raw+=String.fromCharCode(n)
   const ticket=btoa(raw).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
   if(!await rpc('don_bank_collaborator',{p_owner:user.id,p_email:b.email,p_hash:await hash(new TextEncoder().encode(ticket))}))return reply(403,{error:'Acesso não autorizado.'})
   return reply(200,{url:origins[0]+'/banco#access_ticket='+ticket,expiresInMinutes:30})
  }
  if(b.action==='list'){
   const result=await manage('list',{offset:Number.isInteger(b.offset)?b.offset:0,query:typeof b.query==='string'?b.query.slice(0,120):''})
   for(const image of result.images){const signed=await db.storage.from('dever-bank').createSignedUrl(image.object_path,300);image.url=signed.data?.signedUrl||null}
   return reply(200,result)
  }
  if(b.action==='prepare_image'){
   if(typeof b.title!=='string'||!b.title.trim()||b.title.length>160||typeof b.digest!=='string'||!/^[a-f0-9]{64}$/.test(b.digest)||!Number.isInteger(b.byte_size)||b.byte_size<1||b.byte_size>26214400||!['image/png','image/jpeg'].includes(b.mime))return reply(400,{error:'Use imagens PNG ou JPG de até 25 MB por arquivo.'})
   const image=await manage('prepare_image',b)
   if(image.ready)return reply(200,{existing:true,image})
   const signed=await db.storage.from('dever-bank').createSignedUploadUrl(image.object_path,{upsert:true})
   if(signed.error||!signed.data)return reply(503,{error:'Não foi possível preparar o envio. Confira o espaço disponível no armazenamento.'})
   return reply(200,{existing:false,image,token:signed.data.token,path:image.object_path})
  }
  if(b.action==='finalize_image'){
   if(typeof b.id!=='string')return reply(400,{error:'Imagem inválida.'})
   const image=await manage('image',{id:b.id});if(!image)return reply(404,{error:'Imagem não encontrada.'});if(image.ready)return reply(200,{image})
   const downloaded=await db.storage.from('dever-bank').download(image.object_path)
   if(downloaded.error||!downloaded.data)return reply(400,{error:'O arquivo não chegou completo. Tente reenviar.'})
   const bytes=new Uint8Array(await downloaded.data.arrayBuffer())
   if(bytes.byteLength!==image.byte_size||await hash(bytes)!==image.digest)return reply(400,{error:'Arquivo diferente do envio original. Reenvie a imagem.'})
   if(image.mime==='image/png'&&bytes.byteLength>=24){const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);if(v.getUint32(16)*v.getUint32(20)>12000000)return reply(400,{error:'Imagem muito grande para impressão. Use até 12 milhões de pixels por arquivo.'})}
   const doc=await PDFDocument.create();let embedded;try{embedded=image.mime==='image/png'?await doc.embedPng(bytes):await doc.embedJpg(bytes)}catch{return reply(400,{error:'O arquivo não é uma imagem PNG ou JPG válida.'})}
   if(embedded.width>10000||embedded.height>10000||embedded.width*embedded.height>12000000)return reply(400,{error:'Imagem com dimensões muito grandes. Use até 12 milhões de pixels por arquivo.'})
   return reply(200,{image:await manage('finalize_image',{id:b.id,width:embedded.width,height:embedded.height})})
  }
  if(b.action==='save_exercise'){
   const state=await manage('list'),e=b.exercise;validateExercise(e,state.skills)
   const image=await manage('image',{id:e.image_id});if(!image?.ready)return reply(400,{error:'Escolha uma imagem já enviada.'})
   await checkLayout({...e,image})
   return reply(200,{exercise:await manage('save_exercise',e)})
  }
  return reply(400,{error:'Ação inválida.'})
 }catch(e){const m=e instanceof Error?e.message:'';return reply(400,{error:m==='FORBIDDEN'?'Acesso restrito às colaboradoras.':/^(Informe|Confira|Complete|O texto|Há uma|Escolha)/.test(m)?m:'Não foi possível salvar. Confira os campos e tente novamente.'})}
})
