// D-008 option A: who may deploy to IPFS on which deployment surface.
//
// The surface is resolved once at daemon startup from OD_DEPLOYMENT_SURFACE
// (unset → desktop; unknown → refuse to start). On the hosted `web` surface a
// request is a member only when the ingress gate vouched for it: a non-empty
// X-Flint-User-Id together with X-Flint-Gate-Secret equal to
// OD_GATE_SHARED_SECRET. Raw X-Flint-* headers without the secret are ignored,
// and with no secret configured nobody is a member (fail closed).
//
// Kept out of the route and provider modules so the deploy business logic
// only asks "does this request have deploy.ipfs?".

import { timingSafeEqual } from 'node:crypto';
import {
  parseDeploymentSurface,
  resolveCapabilities,
  type Capability,
  type DeploymentSurface,
  type Principal,
} from '@open-design/contracts';

export const DEPLOYMENT_SURFACE_ENV = 'OD_DEPLOYMENT_SURFACE';
export const GATE_SHARED_SECRET_ENV = 'OD_GATE_SHARED_SECRET';
export const GATE_USER_ID_HEADER = 'x-flint-user-id';
export const GATE_SECRET_HEADER = 'x-flint-gate-secret';
export const IPFS_DEPLOY_SIGN_IN_REQUIRED = 'IPFS_DEPLOY_SIGN_IN_REQUIRED';

type HeaderValue = string | string[] | undefined;
export type RequestHeaders = Readonly<Record<string, HeaderValue>>;

export interface DeploySurfaceGate {
  readonly surface: DeploymentSurface;
  /** The principal a request acts as on this surface. */
  principalFor(headers: RequestHeaders): Principal;
  /** Whether the request holds `capability` on this surface. */
  allows(headers: RequestHeaders, capability: Capability): boolean;
}

/**
 * Reads OD_DEPLOYMENT_SURFACE once. Throws (so the daemon refuses to start)
 * when the value is not a known surface; the error names the variable and the
 * accepted values but never echoes secrets.
 */
export function resolveDaemonDeploymentSurface(env: NodeJS.ProcessEnv = process.env): DeploymentSurface {
  const surface = parseDeploymentSurface(env[DEPLOYMENT_SURFACE_ENV]);
  if (surface === null) {
    throw new Error(
      `${DEPLOYMENT_SURFACE_ENV}=${JSON.stringify(String(env[DEPLOYMENT_SURFACE_ENV]).slice(0, 40))} is not a known deployment surface. `
        + `Use "desktop" (or leave it unset) for the local app, or "web" for a hosted deployment behind the ingress gate.`,
    );
  }
  return surface;
}

/** Builds the gate from the startup surface and the configured gate secret. */
export function createDeploySurfaceGate({
  surface,
  gateSharedSecret,
}: {
  surface: DeploymentSurface;
  gateSharedSecret: string | undefined;
}): DeploySurfaceGate {
  const secret = typeof gateSharedSecret === 'string' && gateSharedSecret.length > 0
    ? Buffer.from(gateSharedSecret, 'utf8')
    : null;

  function principalFor(headers: RequestHeaders): Principal {
    if (surface === 'desktop') return { kind: 'local' };
    if (!secret) return { kind: 'anonymous' };
    const userId = singleHeader(headers[GATE_USER_ID_HEADER]).trim();
    const presented = singleHeader(headers[GATE_SECRET_HEADER]);
    if (!userId || !presented) return { kind: 'anonymous' };
    return secretsMatch(Buffer.from(presented, 'utf8'), secret)
      ? { kind: 'member', userId }
      : { kind: 'anonymous' };
  }

  return {
    surface,
    principalFor,
    allows: (headers, capability) => resolveCapabilities(surface, principalFor(headers)).has(capability),
  };
}

/** Gate for the running daemon: surface and secret read from the environment once. */
export function createDeploySurfaceGateFromEnv(env: NodeJS.ProcessEnv = process.env): DeploySurfaceGate {
  return createDeploySurfaceGate({
    surface: resolveDaemonDeploymentSurface(env),
    gateSharedSecret: env[GATE_SHARED_SECRET_ENV],
  });
}

function singleHeader(value: HeaderValue): string {
  if (Array.isArray(value)) return value.length === 1 ? value[0] ?? '' : '';
  return typeof value === 'string' ? value : '';
}

/** Constant-time comparison; buffers of different length never match. */
function secretsMatch(presented: Buffer, expected: Buffer): boolean {
  if (presented.length !== expected.length) return false;
  return timingSafeEqual(presented, expected);
}
