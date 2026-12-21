// KnowDesign: pure view rules for the IPFS deploy flow (SPEC BR-2..BR-7).
// Kept free of React so the share action, the deploy flow and their tests read
// the same decisions.

import { DEFAULT_IPFS_RPC_URL } from '@open-design/contracts';
import type { DeployConfigResponse, IpfsDeploymentInfo } from '@open-design/contracts';
import type { Dict } from '../../i18n/types';

export const IPFS_KUBO_PROVIDER = 'ipfs-kubo';

/** BR-2: credentials count as saved only when both the user name and the password mask are present. */
export function hasIpfsCredentials(config: DeployConfigResponse | null | undefined): boolean {
  if (!config || config.providerId !== IPFS_KUBO_PROVIDER) return false;
  return Boolean(config.username?.trim()) && Boolean(config.passwordMask?.trim());
}

/** Host shown in progress and error copy. Never includes credentials or a path. */
export function ipfsRpcHost(rpcUrl: string | null | undefined): string {
  const raw = rpcUrl?.trim() || DEFAULT_IPFS_RPC_URL;
  try {
    return new URL(raw).host || raw;
  } catch {
    return raw;
  }
}

/**
 * BR-4: an IPNS publish failure is still a successful deploy. The daemon
 * reports it as `ipfs.ipnsError`. As a defensive fallback for deployments
 * stored before that field existed, a key without a name also counts: the
 * daemon keeps `ipnsKey` when it attempted the publish and only sets
 * `ipnsName` on success.
 */
export function ipnsPublishFailed(info: IpfsDeploymentInfo | null | undefined): boolean {
  if (!info) return false;
  if (typeof info.ipnsError === 'string' && info.ipnsError.length > 0) return true;
  return Boolean(info.ipnsKey) && !info.ipnsName;
}

export type IpfsErrorAction = 'edit-settings' | 'retry' | null;

export interface IpfsErrorView {
  messageKey: keyof Dict;
  vars?: Record<string, string>;
  action: IpfsErrorAction;
}

/** BR-5..BR-7, BR-10: daemon error code -> localized message and the one recovery action it offers. */
export function describeIpfsDeployError(code: string | null | undefined, host: string): IpfsErrorView | null {
  switch (code) {
    case 'IPFS_AUTH_FAILED':
      return { messageKey: 'fileViewer.ipfsErrorAuth', action: 'edit-settings' };
    case 'IPFS_UNREACHABLE':
      return { messageKey: 'fileViewer.ipfsErrorUnreachable', vars: { host }, action: 'retry' };
    case 'IPFS_PIN_FAILED':
      return { messageKey: 'fileViewer.ipfsErrorPin', action: 'retry' };
    case 'IPFS_RPC_URL_INVALID':
      return { messageKey: 'fileViewer.ipfsErrorUrlInvalid', action: 'edit-settings' };
    case 'IPFS_DEPLOY_SIGN_IN_REQUIRED':
      return { messageKey: 'fileViewer.ipfsSignInRequired', action: null };
    default:
      return null;
  }
}

/** Reads the structured `code` a registry call attaches to its Error. */
export function errorCodeOf(err: unknown): string | null {
  const code = (err as { code?: unknown } | null | undefined)?.code;
  return typeof code === 'string' && code.length > 0 ? code : null;
}
