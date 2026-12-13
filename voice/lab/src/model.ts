/** Deterministic public examples. All times are on a single synthetic clock in milliseconds. */
export type PacketState = 'played' | 'late' | 'missing';
export type AudioState = 'played' | 'late-stale' | 'flushed';
export type EffectPolicy = 'same-key' | 'new-key' | 'hold';
export type Fault = 'reply-lost' | 'request-lost' | 'none';

function integer(n: number, min: number, max: number, label: string) {
  if (!Number.isInteger(n) || n < min || n > max) throw new RangeError(label);
}

export function playout(bufferMs = 40, spikeMs = 39, dropThird = false) {
  integer(bufferMs,0,200,'buffer must be an integer between 0 and 200 ms');
  integer(spikeMs,0,120,'spike must be an integer between 0 and 120 ms');
  const arrivalTimes = [38,71,dropThird ? null : 82+spikeMs,117,143];
  const firstPlayoutMs = arrivalTimes[0]!+bufferMs;
  const packets = arrivalTimes.map((arrivalMs,i) => {
    const sentMs = i*20;
    const dueMs = firstPlayoutMs+sentMs;
    const state: PacketState = arrivalMs === null ? 'missing' : arrivalMs > dueMs ? 'late' : 'played';
    return { seq: i+1, timestamp: i*960, sentMs, arrivalMs, dueMs, state };
  });
  const ordered = packets.filter(p => p.arrivalMs !== null).sort((a,b) => a.arrivalMs!-b.arrivalMs! || a.seq-b.seq);
  let jitterMs = 0;
  for (let i = 1; i < ordered.length; i++) {
    const a = ordered[i-1], b = ordered[i];
    const d = (b.arrivalMs!-a.arrivalMs!) - (b.sentMs-a.sentMs);
    jitterMs += (Math.abs(d)-jitterMs)/16;
  }
  return {
    bufferMs, firstPlayoutMs, packets, arrivalOrder: ordered.map(p => p.seq), jitterMs,
    late: packets.filter(p => p.state === 'late').length,
    missing: packets.filter(p => p.state === 'missing').length,
    played: packets.filter(p => p.state === 'played').length,
  };
}

export function turnLatency(endpointMs = 240, modelMs = 170, speculate = false, partialMatches = true) {
  integer(endpointMs,100,600,'endpoint must be an integer between 100 and 600 ms');
  integer(modelMs,50,500,'model latency must be an integer between 50 and 500 ms');
  const partialMs = 80;
  const finalAsrMs = endpointMs+45;
  const acceptedStartMs = speculate && partialMatches ? partialMs : finalAsrMs;
  const firstTextMs = acceptedStartMs+modelMs;
  const firstAudioReadyMs = firstTextMs+75;
  const allowedToSendMs = Math.max(finalAsrMs,firstAudioReadyMs);
  const timeline = [
    { label: 'Wait for end of speech', startMs: 0, endMs: endpointMs, kind: 'endpoint' },
    { label: 'Finalize transcript', startMs: endpointMs, endMs: finalAsrMs, kind: 'asr' },
    { label: 'Generate useful text', startMs: acceptedStartMs, endMs: firstTextMs, kind: 'model' },
    { label: 'Synthesize first audio', startMs: firstTextMs, endMs: firstAudioReadyMs, kind: 'tts' },
    { label: 'Hold until transcript checks', startMs: firstAudioReadyMs, endMs: allowedToSendMs, kind: 'hold' },
    { label: 'Output and playout', startMs: allowedToSendMs, endMs: allowedToSendMs+50, kind: 'playout' },
  ];
  const discarded = speculate && !partialMatches
    ? { startMs: partialMs, endMs: finalAsrMs, firstTextBeforeCancel: partialMs+modelMs <= finalAsrMs }
    : null;
  return {
    partialMs, finalAsrMs, firstTextMs, firstAudioReadyMs, allowedToSendMs, audibleMs: allowedToSendMs+50,
    serialMs: finalAsrMs+modelMs+75+50, timeline, discarded,
  };
}

export function interruption(detectedMs = 145, fence = true) {
  integer(detectedMs,100,210,'interrupt detection must be 100–210 ms');
  const callerMs = detectedMs-15;
  const slots = [
    { id: 'A', generation: 1, arrivedMs: 55, startMs: 80, durationMs: 40 },
    { id: 'B', generation: 1, arrivedMs: 100, startMs: 120, durationMs: 40 },
    { id: 'C', generation: 1, arrivedMs: 150, startMs: 160, durationMs: 40 },
    { id: 'D', generation: 1, arrivedMs: 135, startMs: 200, durationMs: 40 },
    { id: 'E', generation: 2, arrivedMs: 220, startMs: 240, durationMs: 40 },
  ];
  const frames = slots.map(f => {
    let state: AudioState = 'played';
    if (fence && f.generation === 1 && f.startMs >= detectedMs) {
      state = f.arrivedMs >= detectedMs ? 'late-stale' : 'flushed';
    }
    return { ...f, endMs: f.startMs+f.durationMs, state };
  });
  const oldPlayed = frames.filter(f => f.generation === 1 && f.state === 'played');
  const lastOldMs = Math.max(0,...oldPlayed.map(f => f.endMs));
  return { callerMs, detectedMs, frames, lastOldMs, tailAfterDetectMs: Math.max(0,lastOldMs-detectedMs),
    tailAfterCallerMs: Math.max(0,lastOldMs-callerMs),
    staleDispatched: oldPlayed.filter(f => f.startMs >= detectedMs).length };
}

export function effectTrial(fault: Fault = 'reply-lost', policy: EffectPolicy = 'same-key') {
  if (!['reply-lost','request-lost','none'].includes(fault) || !['same-key','new-key','hold'].includes(policy)) {
    throw new Error('choose a known fault and recovery policy');
  }
  // Persisted by the destination in the model. The caller's memory may be replaced.
  const ledger = new Map<string,string>();
  const apply = (operationId: string) => {
    const prior = ledger.get(operationId);
    if (prior) return prior;
    const receipt = `receipt-${ledger.size+1}`;
    ledger.set(operationId,receipt);
    return receipt;
  };
  const events = [{ at: 40, actor: 'Caller', label: 'Send approved reservation', kind: 'send' }];
  if (fault !== 'request-lost') {
    apply('slot-12');
    events.push({ at: 120, actor: 'Destination', label: 'Commit reservation', kind: 'commit' });
  } else {
    events.push({ at: 90, actor: 'Path', label: 'Request lost before commit', kind: 'lost' });
  }
  let result: 'confirmed'|'unknown' = 'unknown';
  if (fault === 'none') {
    events.push({ at: 160, actor: 'Caller', label: 'Record receipt-1', kind: 'receipt' });
    result = 'confirmed';
  } else {
    if (fault === 'reply-lost') events.push({ at: 165, actor: 'Path', label: 'Reply lost after commit', kind: 'lost' });
    events.push({ at: 210, actor: 'Caller', label: 'Timeout: outcome unknown', kind: 'unknown' });
    if (policy === 'same-key') {
      const existing = ledger.get('slot-12');
      events.push({ at: 260, actor: 'Destination', label: existing ? 'Find receipt-1 by original ID' : 'Original ID absent in authoritative ledger', kind: 'query' });
      const receipt = apply('slot-12');
      events.push({ at: 300, actor: existing ? 'Caller' : 'Destination',
        label: existing ? `Record ${receipt}; no second write` : `Apply once and confirm ${receipt}`, kind: existing ? 'receipt' : 'commit' });
      result = 'confirmed';
    } else if (policy === 'new-key') {
      events.push({ at: 260, actor: 'Caller', label: 'Retry under a new operation ID', kind: 'send' });
      const receipt = apply('slot-13');
      events.push({ at: 300, actor: 'Destination', label: `Apply again as ${receipt}`, kind: 'commit' });
      result = 'confirmed';
    } else {
      events.push({ at: 260, actor: 'Caller', label: 'Hold for human reconciliation', kind: 'unknown' });
    }
  }
  return { events, effects: ledger.size, result, intended: 1, duplicateEffects: Math.max(0,ledger.size-1) };
}

export function admission(offered = 8, slots = 3, budgetMs = 4000, bounded = true, staggerMs = 0) {
  integer(offered,1,12,'compare 1–12 requests');
  integer(slots,1,6,'compare 1–6 workers');
  integer(budgetMs,0,10000,'budget must be 0–10000 ms');
  integer(staggerMs,0,1000,'stagger must be 0–1000 ms');
  const available = Array.from({length:slots},() => 0);
  const serviceMs = 3000;
  const requests = Array.from({length:offered},(_,i) => {
    const arrivalMs = i*staggerMs;
    const worker = available.indexOf(Math.min(...available));
    const startMs = Math.max(arrivalMs,available[worker]);
    const waitMs = startMs-arrivalMs;
    if (bounded && waitMs > budgetMs) {
      return { id:i+1, arrivalMs, startMs:null, endMs:null, worker:null, waitMs, state:'deflected' as const };
    }
    available[worker] = startMs+serviceMs;
    return { id:i+1, arrivalMs, startMs, endMs:available[worker], worker:worker+1, waitMs,
      state:waitMs>budgetMs ? 'miss' as const : 'in-budget' as const };
  });
  const served = requests.filter(r => r.startMs !== null);
  const waits = served.map(r=>r.waitMs).sort((a,b)=>a-b);
  return {
    requests, offered, slots, budgetMs, serviceMs, served:served.length, deflected:offered-served.length,
    misses:requests.filter(r=>r.state==='miss').length,
    inBudget:requests.filter(r=>r.state==='in-budget').length,
    p95ServedWaitMs: waits.length ? waits[Math.ceil(.95*waits.length)-1] : null,
  };
}
