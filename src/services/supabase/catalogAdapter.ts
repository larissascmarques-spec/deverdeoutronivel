import {bankCall,type BankTopic} from '../bank'
import {SUBJECT_LABELS,type SchoolYear,type SubjectId,type Difficulty,type TopicSuggestion} from '../../types/contracts'
import type {CatalogService} from '../interfaces'
function normalize(s:string){return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()}
export const catalogAdapter:CatalogService={
 async listYears(){return [1,2,3,4,5]},
 async listSubjects(){return Object.entries(SUBJECT_LABELS).map(([id,name])=>({id:id as SubjectId,name}))},
 async searchTopics({year,subjectId,query}){
  const result=await bankCall<{topics:BankTopic[]}>({action:'catalog'})
  const words=normalize(query).split(/\s+/).filter(Boolean),groups=new Map<string,TopicSuggestion>()
  for(const row of result.topics){
   if(row.year!==year||row.subject_id!==subjectId||!words.every(w=>normalize(row.label).includes(w)))continue
   const topic:TopicSuggestion=groups.get(row.id)||{id:row.id,year:year as SchoolYear,subjectId,label:row.label,availableByDifficulty:{}}
   topic.availableByDifficulty??={}
   topic.availableByDifficulty[row.difficulty as Difficulty]=Number(row.count)
   groups.set(row.id,topic)
  }
  return [...groups.values()]
 }
}
