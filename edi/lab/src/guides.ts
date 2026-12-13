import { createHash } from 'node:crypto';

export type Unit = 'EA' | 'CA';
export type Version = `v${number}`;
export type Scope = Readonly<{ tenantId: string; partnerId: string }>;
export type Permission = 'stage-guide' | 'approve-guide' | 'activate-guide' | 'evaluate-po';
export type Grant = Readonly<Scope & {
  actorId: string;
  permission: Permission;
  target: string;
  version: Version;
  expiresAt: number;
}>;
export type Context = Readonly<{ actorId: string; now: number; grant: Grant }>;
export type Guide = Readonly<{
  version: Version;
  allowedUnits: readonly Unit[];
  source: Readonly<{ line: 3; text: string; sha256: string }>;
}>;

type GuideRecord = {
  guide: Guide;
  stagedBy: string;
  approval?: Readonly<{ actorId: string; sha256: string }>;
};

const versionPattern = /^v[1-9][0-9]{0,5}$/;

export function digest(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

/**
 * Deliberately closed teaching grammar. Preserve original bytes of supported
 * ASCII guide text in the digest. No fuzzy extraction, last-clause wins, or
 * comment syntax that could hide additional instructions.
 */
export function parseGuide(text: string): Guide {
  const rows = text.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n');
  const version = /^Implementation guide version (v[1-9][0-9]{0,5})\.$/.exec(rows[0] ?? '')?.[1];
  if (rows.length !== 3 || !version || rows[1] !== 'Scope: purchase order lines.') {
    throw new Error('guide: wrong header, scope, or number of clauses');
  }
  const rule = /^Purchase order line units must be (EA|CA)(?: or (EA|CA))?\.$/.exec(rows[2]);
  if (!rule || rule[1] === rule[2]) {
    throw new Error('guide: unsupported or ambiguous unit clause at line 3');
  }
  const allowedUnits = Object.freeze(rule.slice(1).filter(Boolean) as Unit[]);
  return Object.freeze({
    version: version as Version,
    allowedUnits,
    source: Object.freeze({ line: 3 as const, text: rows[2], sha256: digest(text) }),
  });
}

/** Names are simple fixture identifiers. The tuple encoding preserves boundaries. */
export function scopeKey(scope: Scope): string {
  for (const id of [scope.tenantId, scope.partnerId]) {
    if (!/^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/.test(id)) throw new Error('scope: invalid fixture identifier');
  }
  return JSON.stringify([scope.tenantId, scope.partnerId]);
}

export function authorize(ctx: Context, scope: Scope, permission: Permission, target: string, version: Version) {
  const g = ctx.grant;
  if (!g || !Number.isSafeInteger(ctx.now) || !Number.isSafeInteger(g.expiresAt) ||
      !ctx.actorId || ctx.actorId !== g.actorId || ctx.now >= g.expiresAt ||
      g.tenantId !== scope.tenantId || g.partnerId !== scope.partnerId ||
      g.permission !== permission || g.target !== target || g.version !== version) {
    throw new Error('permission: no matching current grant');
  }
}

/** In-memory exercise. The caller supplies a trusted actor and clock here. */
export class GuideRegistry {
  #staged = new Map<string, GuideRecord>();
  #active = new Map<string, Guide>();

  #recordKey(scope: Scope, version: Version): string {
    if (!versionPattern.test(version)) throw new Error('guide: invalid version');
    return JSON.stringify([scopeKey(scope), version]);
  }

  stage(ctx: Context, scope: Scope, text: string): Guide {
    const guide = parseGuide(text);
    authorize(ctx, scope, 'stage-guide', 'purchase-order', guide.version);
    const key = this.#recordKey(scope, guide.version);
    const existing = this.#staged.get(key);
    if (existing) {
      if (existing.guide.source.sha256 !== guide.source.sha256) {
        throw new Error('guide: same scoped version already has different content');
      }
      return existing.guide;
    }
    this.#staged.set(key, { guide, stagedBy: ctx.actorId });
    return guide;
  }

  approve(ctx: Context, scope: Scope, version: Version, reviewedSha256: string) {
    authorize(ctx, scope, 'approve-guide', 'purchase-order', version);
    const record = this.#staged.get(this.#recordKey(scope, version));
    if (!record || record.guide.source.sha256 !== reviewedSha256) {
      throw new Error('guide: no staged content matching the reviewed digest');
    }
    if (ctx.actorId === record.stagedBy) throw new Error('guide: author cannot approve their own guide');
    if (!record.approval) record.approval = Object.freeze({ actorId: ctx.actorId, sha256: reviewedSha256 });
  }

  activate(ctx: Context, scope: Scope, version: Version, reviewedSha256: string, expectedActive: Version | null): Guide {
    authorize(ctx, scope, 'activate-guide', 'purchase-order', version);
    const record = this.#staged.get(this.#recordKey(scope, version));
    if (!record?.approval || record.approval.sha256 !== reviewedSha256) {
      throw new Error('guide: activation requires approval of the exact digest');
    }
    const key = scopeKey(scope);
    const active = this.#active.get(key);
    if (active?.version === version && active.source.sha256 === reviewedSha256) return active;
    if ((active?.version ?? null) !== expectedActive) {
      throw new Error('guide: active version changed during review');
    }
    if (active && Number(version.slice(1)) <= Number(active.version.slice(1))) {
      throw new Error('guide: activation must advance the version');
    }
    this.#active.set(key, record.guide);
    return record.guide;
  }

  active(scope: Scope): Guide {
    const guide = this.#active.get(scopeKey(scope));
    if (!guide) throw new Error('guide: no active rule for this scope');
    return guide;
  }
}
