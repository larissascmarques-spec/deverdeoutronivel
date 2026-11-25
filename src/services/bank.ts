import {authenticatedClient} from './supabase/activityRepository'
import type {BankContent} from '../../supabase/functions/don-bank/model'
export type {BankContent}
export type BankImage={id:string;title:string;mime:string;byte_size:number;url?:string;width:number;height:number}
export type BankExercise={id?:string;image_id:string;year:number;subject_id:string;skill_code:string;topic_label:string;difficulty:string;content:BankContent;approved:boolean}
export type BankTopic={id:string;year:number;subject_id:string;label:string;difficulty:string;count:number}
export type BankState={images:BankImage[];exercises:BankExercise[];skills:{code:string;description:string}[];usage:{images:number;bytes:number;exercises:number;approved:number}}
export async function bankCall<T=unknown>(body:object):Promise<T>{
 const client=await authenticatedClient(),{data,error}=await client.functions.invoke('don-bank',{body})
 if(error){let message='Não foi possível abrir o banco. Tente novamente.';try{message=(await error.context.json()).error||message}catch{/* no response */}throw Error(message)}
 return data as T
}
export async function uploadBankImage(file:File,onStage:(stage:string)=>void){
 const mime=file.type||(/\.jpe?g$/i.test(file.name)?'image/jpeg':/\.png$/i.test(file.name)?'image/png':'')
 if(!['image/png','image/jpeg'].includes(mime)||file.size>25*1024*1024)throw Error('Use PNG ou JPG de até 25 MB por imagem.')
 onStage('Conferindo arquivo')
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))).map(x=>x.toString(16).padStart(2,'0')).join('')
 const prepared=await bankCall<{existing:boolean;image:BankImage;path:string;token:string}>({action:'prepare_image',title:file.name.slice(0,160),digest,byte_size:file.size,mime})
 if(prepared.existing)return 'Já estava no banco'
 onStage('Enviando')
 const client=await authenticatedClient(),uploaded=await client.storage.from('dever-bank').uploadToSignedUrl(prepared.path,prepared.token,file,{contentType:mime})
 if(uploaded.error)throw Error('Falha no envio. Confira a conexão e o espaço disponível e tente novamente.')
 onStage('Validando imagem')
 await bankCall({action:'finalize_image',id:prepared.image.id})
 return 'Concluído'
}
