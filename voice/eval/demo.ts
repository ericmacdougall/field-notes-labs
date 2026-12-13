import {compare,fitRisk,grade,fitJudge,advance,cases} from './release.ts'
const c=cases.find(c=>c.id==='09-phone')!
console.log('Illustration only. Synthetic scores, labels, routing credits and accounts.')
console.log('Ask at risk score',fitRisk(),'or above. The score is not a probability.')
for(const fence of [false,true]){
  const {rows,...report}=compare(fence)
  console.log({fence,...report})
  console.log(c.heard,rows.find(r=>r.id===c.id))
}
for(const t of [fitJudge(),90]) console.log('Judge cut',t,grade(t))
console.log('After independent toy recheck, pilot on four of eighty slots')
for(const fault of ['clean','missing'] as const)console.log(fault,advance(true,fault))

