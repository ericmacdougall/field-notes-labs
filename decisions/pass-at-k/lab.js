'use strict'
// Only small integers are allowed, keeping all combination counts exact.
function choose(n,k) {
  if(k>n) return 0
  let ways=1
  for(let i=1;i<=k;i++) ways=ways*(n-i+1)/i
  return ways
}
function score(n,c,k) {
  if(![n,c,k].every(Number.isInteger) || n<1 || n>20 || c<0 || c>n || k<1 || k>n)
    throw new RangeError('Use 1 to 20 samples, 0 to n successes, 1 to n tries')
  const total=choose(n,k), misses=choose(n-c,k)
  return {total,misses,estimate:1-misses/total,shortcut:1-(1-c/n)**k}
}
function expected(n,k,p) {
  if(!Number.isFinite(p) || p<0 || p>1) throw new RangeError('Invalid success rate')
  score(n,0,k)
  let counting=0, shortcut=0
  for(let c=0;c<=n;c++){
    // Binomial probability of exactly c successes across n independent attempts.
    const mass=choose(n,c)*p**c*(1-p)**(n-c)
    const result=score(n,c,k)
    counting+=mass*result.estimate
    shortcut+=mass*result.shortcut
  }
  return {truth:1-(1-p)**k,counting,shortcut}
}
if(typeof module !== 'undefined') module.exports={score,expected}
