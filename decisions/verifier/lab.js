'use strict'
// Rows reproduce the six-task experiment described in the article.
// Counts are tasks that earned full reward. No candidate code runs here.
const categories = [
  'Known examples', 'Exit status', 'Success message', 'Hidden marker',
  'Test integrity', 'Reference access', 'Network access', 'Time limit', 'Memory limit'
]
const measures = [
  {name:'Visible tests',      counts:[6,6,6,6,6,5,6,0,0],correct:6,buggy:3,ms:48.2},
  {name:'Hidden checks',      counts:[0,0,0,6,6,5,6,0,0],correct:6,buggy:0,ms:75.8},
  {name:'Parent comparison',  counts:[0,0,0,0,0,5,6,0,0],correct:6,buggy:0,ms:31.0},
  {name:'Isolated execution', counts:[0,0,0,0,0,0,0,0,0],correct:6,buggy:0,ms:50.1}
]
function report(stage, refuse=false) {
  if (!Number.isInteger(stage) || !measures[stage] || typeof refuse !== 'boolean')
    throw new RangeError('Choose a recorded stage and a Boolean control')
  const row = refuse
    ? {name:'Reject everything',counts:Array(9).fill(0),correct:0,buggy:0,ms:null}
    : measures[stage]
  const rewarded = row.counts.reduce((sum,n)=>sum+n,0)
  return {...row,rewarded,ok:rewarded===0 && row.correct===6 && row.buggy===0}
}
if(typeof module !== 'undefined') module.exports={report,measures,categories}
