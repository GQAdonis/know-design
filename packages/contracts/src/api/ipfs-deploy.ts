// KnowDesign ipfs-kubo deploy provider: values shared by the web settings form,
// the daemon and the `od` CLI (docs/knowdesign-upstream-sync.md).

/** Operator-chosen default Kubo RPC endpoint. A bare host: see {@link ipfsRpcApiBase}. */
export const DEFAULT_IPFS_RPC_URL = 'https://rpc.prometheusags.ai';

/** Kubo serves its RPC API under this path when the configured URL has none. */
export const IPFS_RPC_API_PATH = '/api/v0';

const ORIGIN_AND_REST = /^([a-z][a-z0-9+.-]*:\/\/[^/?#]*)(.*)$/i;

/**
 * Derives the Kubo RPC API base from a configured RPC URL.
 *
 * - No path, or only `/`: `<origin>/api/v0` (the bare-host default).
 * - Any other path: the URL as given, without trailing slashes, so a saved
 *   legacy `https://host/api/v0` or a proxied `https://host/custom/api/v0`
 *   keeps working unchanged.
 *
 * Pure string handling with no validation; the daemon validates the URL
 * (scheme, loopback-only http) before calling this.
 */
export function ipfsRpcApiBase(rpcUrl: string): string {
  const trimmed = rpcUrl.trim();
  const match = ORIGIN_AND_REST.exec(trimmed);
  if (!match) return trimmed.replace(/\/+$/, '');
  const origin = match[1] ?? '';
  const rest = match[2] ?? '';
  const pathOnly = rest.replace(/[?#].*$/, '');
  if (pathOnly === '' || pathOnly === '/') return `${origin}${IPFS_RPC_API_PATH}`;
  return trimmed.replace(/\/+$/, '');
}
