// D-008 (option A): deployment surface × principal → capabilities.
//
// A deliberately small slice of the planned capability matrix. It carries one
// capability today; later capabilities extend `Capability` and the
// per-surface rules below instead of replacing this function. Pure
// TypeScript: the daemon decides the surface and the principal, this module
// only maps them.

/** Where the daemon is serving: the packaged/local desktop app or a hosted web deployment. */
export type DeploymentSurface = 'desktop' | 'web';

export const DEPLOYMENT_SURFACES: readonly DeploymentSurface[] = ['desktop', 'web'];

/**
 * Who is asking. `local` is the desktop user, `member` a user verified by the
 * hosted ingress gate, and `anonymous` anyone else.
 */
export type Principal =
  | { kind: 'local' }
  | { kind: 'member'; userId: string }
  | { kind: 'anonymous' };

export type PrincipalKind = Principal['kind'];

export type Capability = 'deploy.ipfs';

export const CAPABILITIES: readonly Capability[] = ['deploy.ipfs'];

const NO_CAPABILITIES: ReadonlySet<Capability> = new Set<Capability>();
const ALL_CAPABILITIES: ReadonlySet<Capability> = new Set<Capability>(CAPABILITIES);
const MEMBER_WEB_CAPABILITIES: ReadonlySet<Capability> = new Set<Capability>(['deploy.ipfs']);

/**
 * Capabilities granted to `principal` on `surface`.
 *
 * - desktop: every principal is the machine's own user, so all capabilities.
 * - web: only a gate-verified member may deploy to IPFS; local and anonymous
 *   principals get nothing (fail closed).
 */
export function resolveCapabilities(
  surface: DeploymentSurface,
  principal: Principal,
): ReadonlySet<Capability> {
  if (surface === 'desktop') return ALL_CAPABILITIES;
  if (principal.kind === 'member' && principal.userId.trim() !== '') return MEMBER_WEB_CAPABILITIES;
  return NO_CAPABILITIES;
}

/**
 * Parses `OD_DEPLOYMENT_SURFACE`. Unset or empty means `desktop` (the packaged
 * app and tools-dev leave it unset). Any other unknown value returns `null`
 * so the caller can refuse to start instead of guessing a surface.
 */
export function parseDeploymentSurface(raw: string | undefined): DeploymentSurface | null {
  if (raw === undefined) return 'desktop';
  const value = raw.trim().toLowerCase();
  if (value === '') return 'desktop';
  return (DEPLOYMENT_SURFACES as readonly string[]).includes(value) ? value as DeploymentSurface : null;
}
