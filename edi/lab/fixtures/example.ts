import { readFileSync } from 'node:fs';
import type { Context, Permission, Scope, Version } from '../src/guides.ts';
import { GuideRegistry } from '../src/guides.ts';

export const north: Scope = { tenantId: 'north', partnerId: 'buyer-amber' };
export const south: Scope = { tenantId: 'south', partnerId: 'buyer-amber' };
export const otherBuyer: Scope = { tenantId: 'north', partnerId: 'buyer-mint' };

export const fixture = (name: string): string => readFileSync(new URL(name, import.meta.url), 'utf8');

export function context(scope: Scope, actorId: string, permission: Permission, target: string, version: Version): Context {
  return { actorId, now: 10, grant: { ...scope, actorId, permission, target, version, expiresAt: 20 } };
}

export function train(registry: GuideRegistry, scope: Scope, version: Version, previous: Version | null) {
  const input = fixture(`guide-${version}.txt`);
  const proposal = registry.stage(context(scope, 'writer', 'stage-guide', 'purchase-order', version), scope, input);
  registry.approve(context(scope, 'reviewer', 'approve-guide', 'purchase-order', version), scope, version, proposal.source.sha256);
  return registry.activate(context(scope, 'release-owner', 'activate-guide', 'purchase-order', version),
    scope, version, proposal.source.sha256, previous);
}
