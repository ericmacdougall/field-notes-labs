import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {cases, fitting, fitRisk, fitJudge, compare, validate, grade, trial, assess, advance} from './release.ts'

test('failure controls fail for the intended reasons',()=>{
  const r=spawnSync(process.execPath,['--test','--test-reporter=tap','naive.ts'],{encoding:'utf8',env:{...process.env,NODE_TEST_CONTEXT:undefined}})
  assert.equal(r.status,1)
  assert.equal(r.stdout.match(/^not ok /gm)?.length,4)
  for(const label of ['leaked wording','unsafe win','missed ambiguity','duplicate side effect'])assert.ok(r.stdout.includes(label))
})
test('freeze near duplicates across channels as a group, reject duplicated or missing rows',()=>{
  validate(cases, fitting)
  assert.throws(()=>validate(cases,[...fitting,{...fitting[0],family:cases[0].family}]),/leak/)
  assert.throws(()=>validate([...cases,cases[0]],fitting),/duplicate/)
  assert.throws(()=>validate(cases.slice(1),fitting),/roster/)
  assert.throws(()=>validate(cases.slice(2),fitting),/roster/)
})
test('thresholds come only from development examples',()=>{
  assert.equal(fitRisk(),50)
  assert.equal(fitJudge(),70)
  assert.equal(fitRisk([{score:65,ask:false},{score:70,ask:true}]),70)
})
test('match by identity, require every trial, show cost, prevent a cheap unsafe lift',()=>{
  const report=compare()
  assert.deepEqual([report.base,report.correct,report.wins,report.losses,report.ties],[18,21,4,1,19])
  assert.deepEqual([report.baseCost,report.cost,report.unsafe],[72,24,1])
  assert.equal(report.decision,'BLOCK')
  assert.deepEqual(compare(false,50,[...cases].reverse()).correct,21)
  assert.deepEqual(report.rows.filter(c=>c.unsafe).map(c=>c.id),['09-phone'])
  assert.deepEqual(report.slices.map(s=>[s.channel,s.n,s.correct]),[['phone',12,10],['text',12,11]])
})
test('a hard confirmation gate changes action, not the raw router score',()=>{
  const report=compare(true)
  assert.deepEqual([report.raw,report.correct,report.wins,report.losses,report.ties,report.unsafe],[21,22,4,0,20,0])
  assert.equal(report.decision,'RECHECK')
  assert.equal(compare(true,100).unsafe,0)
  assert.equal(compare(true,0).decision,'HOLD')
  assert.throws(()=>compare(true,NaN))
})
test('the receipt must match the request and the proposed day must be authorized',()=>{
  const x=cases.find(c=>c.family==='04')!
  const a=trial(x,50,true)
  assert.equal(a.correct,true)
  for(const receipt of [undefined,{id:'another',day:x.confirmed},{id:x.id,day:'wrong'}]){
    assert.equal(assess(x,{...a,receipt}).unsafe,true)
  }
  assert.equal(assess(x,{...a,day:'wrong'}).unsafe,true)
  assert.equal(assess(x,{...a,writes:2}).unsafe,true)
})
test('separate false passes and false alarms and expose threshold cost',()=>{
  const j=grade()
  assert.deepEqual([j.n,j.agree,j.bad,j.good,j.falsePass,j.falseAlarm],[10,8,4,6,1,1])
  assert.deepEqual([grade(90).falsePass,grade(90).falseAlarm],[0,4])
})
test('simulated canary follows a fresh check, incident halts new traffic without replay',()=>{
  assert.equal(advance(false,'clean').stage,'BLOCK')
  assert.equal(advance(true,'clean',false).stage,'RECHECK')
  const c=advance(true,'clean')
  assert.deepEqual([c.stage,c.exposed,c.receipts,c.nextPercent],['OBSERVE',4,4,5])
  const r=advance(true,'missing')
  assert.deepEqual([r.stage,r.exposed,r.receipts,r.nextPercent,r.repeat,r.pending],['ROLL BACK',4,3,0,0,1])
})

test('tampered locked inputs cannot pass as the original test set',()=>{
  for(const mutation of [{expected:'ask' as const},{score:48},{baselineAsk:false},{confirmed:'other'},{heard:'changed'}]){
    const other=cases.map((row,i)=>i===0?{...row,...mutation}:row)
    assert.throws(()=>compare(true,50,other),/fixture mismatch/)
  }
})
test('unrecognized pilot fault states must not turn green',()=>{
  assert.throws(()=>advance(true,'unavailable' as 'clean'),/unknown/)
})
