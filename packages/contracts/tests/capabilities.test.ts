import { describe, expect, it } from 'vitest';

import {
  CAPABILITIES,
  DEPLOYMENT_SURFACES,
  parseDeploymentSurface,
  resolveCapabilities,
  type Capability,
  type DeploymentSurface,
  type Principal,
} from '../src/capabilities';

// Scenario D008-1 (phase ipfs-deploy-ui-and-d008-gate, option A).

const PRINCIPALS: Record<string, Principal> = {
  local: { kind: 'local' },
  member: { kind: 'member', userId: 'user-42' },
  anonymous: { kind: 'anonymous' },
};

const EXPECTED: Record<DeploymentSurface, Record<string, readonly Capability[]>> = {
  desktop: { local: ['deploy.ipfs'], member: ['deploy.ipfs'], anonymous: ['deploy.ipfs'] },
  web: { local: [], member: ['deploy.ipfs'], anonymous: [] },
};

describe('resolveCapabilities (D-008 slice)', () => {
  const cells = DEPLOYMENT_SURFACES.flatMap((surface) =>
    Object.keys(PRINCIPALS).map((principal) => [surface, principal] as const));

  it('covers every surface × principal cell of the table', () => {
    expect(cells).toHaveLength(6);
  });

  it.each(cells)('%s + %s', (surface, principalName) => {
    const granted = resolveCapabilities(surface, PRINCIPALS[principalName]!);
    expect([...granted].sort()).toEqual([...EXPECTED[surface][principalName]!].sort());
    for (const capability of CAPABILITIES) {
      expect(granted.has(capability)).toBe(EXPECTED[surface][principalName]!.includes(capability));
    }
  });

  it('denies a web member whose user id is blank (fail closed)', () => {
    expect(resolveCapabilities('web', { kind: 'member', userId: '  ' }).has('deploy.ipfs')).toBe(false);
  });

  it('returns sets callers cannot widen for other requests', () => {
    const first = resolveCapabilities('web', PRINCIPALS.anonymous!);
    expect(first.size).toBe(0);
    expect(resolveCapabilities('web', PRINCIPALS.anonymous!).size).toBe(0);
  });
});

describe('parseDeploymentSurface', () => {
  it.each([
    [undefined, 'desktop'],
    ['', 'desktop'],
    ['   ', 'desktop'],
    ['desktop', 'desktop'],
    ['web', 'web'],
    ['WEB', 'web'],
    [' web ', 'web'],
  ] as const)('parses %j as %j', (raw, expected) => {
    expect(parseDeploymentSurface(raw)).toBe(expected);
  });

  it.each(['hosted', 'cloud', 'webapp', 'desktop,web', 'null'])('returns null for unknown value %j', (raw) => {
    expect(parseDeploymentSurface(raw)).toBeNull();
  });
});
