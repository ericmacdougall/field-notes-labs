'use strict'
// Each pair uses the same seed on both models and one fixed set of 100 tickets.
// The two settings are alternatives for a sensitivity check, never pooled.
const runs = {
  steady:[[80,82],[82,85],[81,85],[83,86],[79,82]],
  noisy: [[80,75],[82,93],[81,84],[83,85],[79,83]]
}
const demo = {frame:true,build:true,mixed:3,run:'steady',scale:true,after:16}
const integer = (v,limit)=>Number.isInteger(v) && v>=0 && v<=limit

function pilot(pairs) {
  // Fixed at 5 pairs because the critical value below is specific to 4 degrees of freedom.
  if (!Array.isArray(pairs) || pairs.length!==5 ||
      Array.from(pairs).some(p=>!Array.isArray(p) || p.length!==2 || !integer(p[0],100) || !integer(p[1],100)))
    throw new RangeError('Expected five pairs of scores out of 100')
  const gains=pairs.map(([base,next])=>next-base)
  const mean=gains.reduce((a,b)=>a+b,0)/5
  const variance=gains.reduce((a,b)=>a+(b-mean)**2,0)/4
  const margin=2.776445105*Math.sqrt(variance/5)
  return {gains,mean,low:mean-margin,high:mean+margin}
}

function inspect({frame,build,mixed,run,scale,after}) {
  if([frame,build,scale].some(v=>typeof v!=='boolean') || !integer(mixed,8) ||
     !integer(after,20) || !Object.hasOwn(runs,run)) throw new RangeError('Invalid gate settings')
  const result=pilot(runs[run])
  const change=(after-19)*5 // percentage points on a separate set of 20
  const gates=[frame,build,mixed>0 && mixed<8,result.low>0,scale,change>=-5]
  return {gates, change, result, block:gates.indexOf(false)}
}
if(typeof module !== 'undefined') module.exports={pilot,inspect,runs,demo}
