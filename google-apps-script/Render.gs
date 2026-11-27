/** PDFs nativos do Google Docs. Nenhum serviço externo de geração. */
function inImageFolder_(file){const parents=file.getParents(),id=props_().getProperty('IMAGES_ID');while(parents.hasNext())if(parents.next().getId()===id)return true;return false;}
function doc_(title,staged){const d=DocumentApp.create(title);staged.push(d.getId());DriveApp.getFileById(d.getId()).moveTo(DriveApp.getFolderById(props_().getProperty('TEMP_ID')));const b=d.getBody();b.setPageWidth(595.28).setPageHeight(841.89).setMarginTop(28).setMarginBottom(28).setMarginLeft(30).setMarginRight(30);b.setAttributes({[DocumentApp.Attribute.FONT_FAMILY]:'Arial',[DocumentApp.Attribute.FONT_SIZE]:11});return d;}
function para_(body,text,size,bold,color){const p=body.appendParagraph(String(text));p.setSpacingAfter(6).setSpacingBefore(0);p.editAsText().setFontSize(size||11).setBold(Boolean(bold)).setForegroundColor(color||'#172c42');return p;}
function band_(body,text){const t=body.appendTable([[text]]);const cell=t.getCell(0,0);cell.setBackgroundColor('#0e3560');cell.editAsText().setForegroundColor('#ffffff').setBold(true).setFontSize(11);t.setBorderWidth(0);}
function exportDoc_(d,job,kind,staged){d.saveAndClose();const blob=DriveApp.getFileById(d.getId()).getAs(MimeType.PDF).setName(DN.title+' - '+kind+' - '+job.id.slice(0,8)+'.pdf');if(blob.getBytes().length>12*1024*1024)throw Error('PDF muito grande. Use imagens mais leves.');const f=DriveApp.getFolderById(props_().getProperty('OUTPUT_ID')).createFile(blob);staged.push(f.getId());return {pedido_id:job.id,tipo:kind,drive_id:f.getId(),nome:f.getName()};}
function renderDocuments_(job,items,staged){
  const request=JSON.parse(job.pedido_json);if(items.length!==Number(request.pageCount))throw Error('Quantidade de folhas incompleta.');
  const skills=rows_('bank','BNCC');items.forEach(e=>{if(!e.approved)throw Error('Exercício sem revisão.');validateExercise_(e,skills);const f=DriveApp.getFileById(e.image.id);if(f.isTrashed()||!inImageFolder_(f)||f.getLastUpdated().toISOString()!==e.image.version)throw Error('A ilustração mudou ou saiu da pasta do banco.');});
  const child=doc_('Atividades '+job.id,staged),answer=doc_('Gabarito '+job.id,staged),guide=doc_('Guia '+job.id,staged),math=request.subjectId==='matematica'?doc_('Cálculos '+job.id,staged):null;
  items.forEach((e,index)=>{
    const c=e.content,b=child.getBody();if(index)b.appendPageBreak();
    band_(b,e.year+'º ANO  |  '+DN.subjects[e.subject_id]);para_(b,'Nome: _____________________________________  Data: ____/____/______',9);
    para_(b,c.title,18,true,'#0e3560');para_(b,'BNCC '+e.skill_code+' | '+e.topic_label,9);para_(b,c.intro,11);
    const p=b.appendParagraph('');p.setAlignment(DocumentApp.HorizontalAlignment.CENTER).setSpacingAfter(8);const image=p.appendInlineImage(DriveApp.getFileById(e.image.id).getBlob()),width=image.getWidth(),height=image.getHeight(),scale=Math.min(490/width,155/height);image.setWidth(Math.max(1,Math.round(width*scale))).setHeight(Math.max(1,Math.round(height*scale)));
    c.questions.forEach((q,i)=>{para_(b,(i+1)+'. '+q.text,11,true);for(let n=0;n<q.lines;n++)para_(b,'____________________________________________________________________',10,false,'#b3bdc8');});
    const a=answer.getBody();if(index)a.appendPageBreak();band_(a,'GABARITO | FOLHA '+(index+1));para_(a,c.title,15,true);c.questions.forEach((q,i)=>{para_(a,'Questão '+(i+1)+': '+q.text,11,true);para_(a,'Resposta: '+q.answer);para_(a,q.explanation);if(q.openEnded)para_(a,'Critérios: '+q.criteria);});
    const g=guide.getBody();if(index)g.appendPageBreak();band_(g,'GUIA DA MÃE | FOLHA '+(index+1));para_(g,c.title,15,true);Object.entries({objective:'O que a criança aprende',materials:'Materiais',duration:'Tempo estimado',howToHelp:'Como ajudar sem dar a resposta',commonMistakes:'Dificuldades comuns'}).forEach(([key,label])=>{para_(g,label,11,true);para_(g,c.guide[key]);});
    if(math){const m=math.getBody();if(index)m.appendPageBreak();band_(m,'FOLHA DE CÁLCULO | '+(index+1));para_(m,c.title,15,true);para_(m,'Registre o número da questão antes de cada cálculo.');for(let n=0;n<24;n++)para_(m,'____________________________________________________________________',10,false,'#b3bdc8');}
  });
  const result=[exportDoc_(child,job,'atividade',staged),exportDoc_(answer,job,'gabarito',staged),exportDoc_(guide,job,'guia',staged)];if(math)result.push(exportDoc_(math,job,'calculos',staged));
  [child,answer,guide,math].filter(Boolean).forEach(d=>DriveApp.getFileById(d.getId()).setTrashed(true));return result;
}
