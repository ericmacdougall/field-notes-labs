'use strict'
// Four possible forms of one synthetic answer. Their meanings are known by construction.
const forms = {
  T:{text:'<answer>168</answer>', number:true,  tags:true},
  S:{text:'The sum is 168.',     number:true,  tags:false},
  W:{text:'<answer>158</answer>', number:false, tags:true},
  X:{text:'The sum is 158.',     number:false, tags:false}
}
const presets = {
  format: ['T','T','T','S','S','S','S','S'],
  sums:   ['T','T','T','W','W','W','W','W'],
  flat:   Array(8).fill('T'),
  miss:   Array(8).fill('W')
}
function group(attempts, metric) {
  if (!Array.isArray(attempts) || attempts.length<2 ||
      Array.from(attempts).some(v=>!Object.hasOwn(forms,v)) ||
      !['number','strict','tags'].includes(metric)) throw new RangeError('Invalid group or metric')
  const rows = attempts.map(v=>forms[v])
  const rewards = rows.map(r=>Number(metric==='strict' ? r.number && r.tags : r[metric]))
  const mean = rewards.reduce((sum,n)=>sum+n,0)/rewards.length
  const centered = rewards.map(n=>n-mean)
  return {
    rewards,mean,centered,flat:centered.every(v=>v===0),
    numbers:rows.filter(r=>r.number).length, tags:rows.filter(r=>r.tags).length,
    strict:rows.filter(r=>r.number&&r.tags).length
  }
}
if(typeof module !== 'undefined') module.exports={forms,presets,group}
