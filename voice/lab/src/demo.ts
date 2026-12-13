import { admission, effectTrial, interruption, playout, turnLatency } from './model.ts';

console.log('PACKETS · one 20 ms frame per packet; receiver deadlines from first arrival');
for (const pad of [40,60]) {
  const x=playout(pad);
  console.log(`  ${pad} ms buffer: first playout ${x.firstPlayoutMs} ms, order ${x.arrivalOrder.join(',')}, ${x.played}/5 played, ${x.late} late; #3 arrives ${x.packets[2].arrivalMs}, due ${x.packets[2].dueMs}`);
}
console.log(`  RTP interarrival jitter estimator for this prefix: ${playout().jitterMs.toFixed(2)} ms; separate from buffer depth`);
console.log('TURN · elapsed time after last caller sample at the model input');
for (const [speculate,matches] of [[false,true],[true,true],[true,false]]) {
  const x=turnLatency(240,170,speculate,matches);
  console.log(`  speculate=${speculate}, match=${matches}: audible ${x.audibleMs} ms, output released ${x.allowedToSendMs}, discarded branch ${x.discarded ? 'yes' : 'no'}`);
}
console.log('INTERRUPTION · caller starts at 130 ms; local detection at 145 ms');
for (const fence of [false,true]) {
  const x=interruption(145,fence);
  console.log(`  fence=${fence}: stale frames sent after detection ${x.staleDispatched}, last old sample ${x.lastOldMs} ms, residual ${x.tailAfterDetectMs} ms`);
  console.log(`  ${x.frames.map(f=>f.id+':'+f.state).join(', ')}`);
}
console.log('REPLY LOST · an irreversible delivery-slot reservation');
for (const policy of ['new-key','same-key','hold'] as const) {
  const x=effectTrial('reply-lost',policy);
  console.log(`  ${policy}: ${x.effects} effects, result ${x.result}, ${x.duplicateEffects} duplicates`);
}
console.log('ADMISSION · 8 offered requests, 3 slots, 3 s service, 4 s queue start budget');
for (const bounded of [false,true]) {
  const x=admission(8,3,4000,bounded);
  console.log(`  bounded=${bounded}: ${x.inBudget}/${x.offered} started on time, ${x.deflected} deflected, ${x.misses} accepted late, served-only p95 wait ${x.p95ServedWaitMs} ms`);
}
