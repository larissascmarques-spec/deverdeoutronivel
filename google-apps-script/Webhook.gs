/** Apps Script não expõe cabeçalhos de doPost. Autenticação por chave secreta na URL. */
function doPost(e){try{
  const p=props_(),expected=p.getProperty('WEBHOOK_KEY'),received=e&&e.parameter&&e.parameter.chave,product=p.getProperty('HOTMART_PRODUCT_ID');
  if(!expected||!received||!equal_(hash_(expected),hash_(received))||!product)return json_({ok:false,error:'Não autorizado ou não configurado.'});
  const raw=e.postData&&e.postData.contents;if(!raw||raw.length>250000)return json_({ok:false,error:'Evento inválido.'});const event=JSON.parse(raw),states={PURCHASE_APPROVED:'active',PURCHASE_COMPLETE:'active',PURCHASE_REFUNDED:'revoked',PURCHASE_CHARGEBACK:'revoked'},status=states[event.event];
  if(!status||String(event.data&&event.data.product&&event.data.product.id)!==product)return json_({ok:true,ignored:true});
  const email=email_(event.data.buyer.email),id=text_(event.data.purchase.transaction,1,160,'a transação'),when=Number(event.creation_date);if(!Number.isFinite(when)||when<946684800000||when>Date.now()+300000)return json_({ok:false,error:'Data inválida.'});
  lock_(()=>{const old=rows_('private','Transacoes').find(t=>t.id===id);if(old&&(old.email!==email||old.produto!==product))throw Error('Transação divergente.');if(!old)write_('private','Transacoes',{id,email,produto:product,status,data_evento:iso_(when)});else if(status==='revoked'||old.status!=='revoked'&&new Date(old.data_evento).getTime()<when)write_('private','Transacoes',Object.assign({},old,{status,data_evento:iso_(Math.max(when,new Date(old.data_evento).getTime()))}),old._row);
    if(status==='active'&&access_(email)&&!rows_('private','Envios').some(x=>x.id===id))write_('private','Envios',{id,email,status:'PENDING',erro:'',atualizado_em:iso_()});});
  return json_({ok:true});
 }catch(_){return json_({ok:false,error:'O evento não pôde ser registrado. Consulte a gestão privada.'});}}
function json_(value){return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);}
function configureHotmart(token,product){const a=session_(token);if(a.role!=='ADMIN')throw Error('Somente a administradora pode configurar a compra.');product=String(product||'').trim();if(!/^\d+$/.test(product))throw Error('Informe o ID numérico do produto.');props_().setProperty('HOTMART_PRODUCT_ID',product);const url=ScriptApp.getService().getUrl();if(!url)throw Error('Publique o aplicativo da Web.');return {url:url+'?chave='+props_().getProperty('WEBHOOK_KEY'),product};}
function processMail_(){
  if(MailApp.getRemainingDailyQuota()<1)return;
  const mail=lock_(()=>{const rows=rows_('private','Envios');rows.filter(x=>x.status==='SENDING'&&new Date(x.atualizado_em).getTime()<Date.now()-10*60000).forEach(x=>write_('private','Envios',Object.assign({},x,{status:'PENDING'}),x._row));const next=rows.find(x=>x.status==='PENDING');if(!next)return null;const claim=Object.assign({},next,{status:'SENDING',atualizado_em:iso_()});write_('private','Envios',claim,next._row);return claim;});
  if(!mail)return;
  try{if(!access_(mail.email)){write_('private','Envios',Object.assign({},mail,{status:'CANCELED',atualizado_em:iso_()}),mail._row);return;}
    const url=ScriptApp.getService().getUrl();if(!url)throw Error('Publique o aplicativo.');
    const ticket=lock_(()=>mint_(mail.email,'LOGIN',DN.loginMinutes));
    MailApp.sendEmail({to:mail.email,subject:'Seu acesso ao Dever de Outro Nível',body:'Sua compra foi confirmada. Abra seu acesso: '+url+'#acesso='+ticket+'\nLink individual, válido por 20 minutos e uma entrada.'});
    write_('private','Envios',Object.assign({},mail,{status:'SENT',erro:'',atualizado_em:iso_()}),mail._row);
  }catch(_){write_('private','Envios',Object.assign({},mail,{status:'PENDING',erro:'Envio pendente. Verifique cotas e permissões do Google.',atualizado_em:iso_()}),mail._row);}
}
