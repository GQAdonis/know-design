// IPFS (Kubo RPC) deploy provider for KnowDesign.
//
// Kept in its own module so the upstream-owned deploy files only gain
// one-line dispatch branches (see docs/knowdesign-upstream-sync.md).
//
// Security invariants (scenario IPFS-2 in the phase contract):
//   - the RPC password is stored only in the provider config file (mode 0600);
//   - it is never logged, never returned to a client, and never written into
//     an uploaded file;
//   - basic auth is only sent over https, or http to a loopback host.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { DEFAULT_IPFS_RPC_URL, ipfsRpcApiBase } from '@open-design/contracts';
import { userStateDirName } from '../brand.js';
import { checkDeploymentUrl, DeployError } from '../deploy.js';
import { prepareOpenGraph } from './ipfs-opengraph.js';

export const IPFS_KUBO_PROVIDER_ID = 'ipfs-kubo';
export const SAVED_IPFS_PASSWORD_MASK = 'saved-ipfs-password';
/**
 * Bare host (BR-2b); the Kubo API base is derived with `ipfsRpcApiBase`, so a
 * legacy saved `…/api/v0` keeps working unchanged.
 */
export { DEFAULT_IPFS_RPC_URL };
export const DEFAULT_IPFS_GATEWAY_URL = 'https://ipfs.prometheusags.ai';
export const IPFS_ENV_USER = 'IPFS_RPC_USER';
export const IPFS_ENV_PASSWORD = 'IPFS_RPC_PASSWORD';

/** Root directory name of every upload; the site CID is this entry's hash. */
const SITE_ROOT = 'site';
/** Separates the probe output from anything a login profile prints. */
const SHELL_PROBE_SENTINEL = '__KD_IPFS_ENV__';
const SHELL_PROBE_SCRIPT =
  `printf '${SHELL_PROBE_SENTINEL}%s\\0%s\\0' "\${${IPFS_ENV_USER}-}" "\${${IPFS_ENV_PASSWORD}-}"`;
const ERROR_BODY_EXCERPT_CHARS = 300;
const REDACTED = '[redacted]';

/** Time allowed until the node sends response headers (connect + first byte). */
export const IPFS_RPC_RESPONSE_TIMEOUT_MS = 30_000;
/** Overall cap for an `add` call: upload, pin and reading the response. */
export const IPFS_ADD_TOTAL_TIMEOUT_MS = 10 * 60_000;
/**
 * Overall cap for the key/name RPC calls. Kubo answers `name/publish` only
 * once publishing has finished (often well past 30 s), so these calls wait
 * this long for their response instead of {@link IPFS_RPC_RESPONSE_TIMEOUT_MS}.
 */
export const IPFS_RPC_CALL_TOTAL_TIMEOUT_MS = 2 * 60_000;

export interface IpfsRpcTimeouts {
  /** Milliseconds until response headers arrive for an upload (`add`). */
  responseMs: number;
  /** Overall milliseconds for `add`. */
  addTotalMs: number;
  /** Overall milliseconds for every other RPC call. */
  callTotalMs: number;
}

export const DEFAULT_IPFS_RPC_TIMEOUTS: Readonly<IpfsRpcTimeouts> = Object.freeze({
  responseMs: IPFS_RPC_RESPONSE_TIMEOUT_MS,
  addTotalMs: IPFS_ADD_TOTAL_TIMEOUT_MS,
  callTotalMs: IPFS_RPC_CALL_TOTAL_TIMEOUT_MS,
});

export interface IpfsDeployConfig {
  rpcUrl: string;
  username: string;
  password: string;
  gatewayUrl: string;
  ipnsDefault: boolean;
}

export interface IpfsDeployConfigInput {
  rpcUrl?: unknown;
  username?: unknown;
  password?: unknown;
  gatewayUrl?: unknown;
  ipnsDefault?: unknown;
}

export interface IpfsDeployFile {
  file: string;
  data: Buffer | Uint8Array | string;
  contentType?: string | undefined;
}

export interface IpfsProviderMetadata {
  cid: string;
  gatewayUrl: string;
  ipnsKey?: string;
  ipnsName?: string;
  ipnsUrl?: string;
  ipnsError?: string;
  /** Absolute gateway URL of the uploaded OpenGraph preview image. */
  ogImageUrl?: string;
  /** Set when an OpenGraph preview was requested but its image could not be made. */
  ogImageError?: string;
}

/**
 * Renders the deployed root page (`index.html`, with the rest of the site
 * available for its assets) to a PNG for the OpenGraph preview.
 */
export type IpfsOgImageRenderer = (indexHtml: string, files: readonly IpfsDeployFile[]) => Promise<Buffer>;

export interface IpfsEnvCredentials {
  username: string;
  password: string;
}

type FetchImpl = typeof fetch;
type ShellReader = (env: NodeJS.ProcessEnv) => Promise<IpfsEnvCredentials | null>;

const EMPTY_CONFIG: IpfsDeployConfig = {
  rpcUrl: DEFAULT_IPFS_RPC_URL,
  username: '',
  password: '',
  gatewayUrl: DEFAULT_IPFS_GATEWAY_URL,
  ipnsDefault: false,
};

export function ipfsConfigPath(env: NodeJS.ProcessEnv = process.env): string {
  const base = env.OD_USER_STATE_DIR || path.join(os.homedir(), userStateDirName(env));
  return path.join(base, 'ipfs-kubo.json');
}

export async function readIpfsConfig(env: NodeJS.ProcessEnv = process.env): Promise<IpfsDeployConfig> {
  let raw: string;
  try {
    raw = await readFile(ipfsConfigPath(env), 'utf8');
  } catch (err) {
    if (err instanceof Error && 'code' in err && (err as NodeJS.ErrnoException).code === 'ENOENT') {
      return { ...EMPTY_CONFIG };
    }
    throw err;
  }
  const parsed = JSON.parse(raw) as Record<string, unknown>;
  return {
    rpcUrl: stringOr(parsed.rpcUrl, DEFAULT_IPFS_RPC_URL),
    username: stringOr(parsed.username, ''),
    password: stringOr(parsed.password, ''),
    gatewayUrl: stringOr(parsed.gatewayUrl, DEFAULT_IPFS_GATEWAY_URL),
    ipnsDefault: parsed.ipnsDefault === true,
  };
}

export async function writeIpfsConfig(
  input: IpfsDeployConfigInput = {},
  env: NodeJS.ProcessEnv = process.env,
) {
  const current = await readIpfsConfig(env);
  const passwordInput = typeof input.password === 'string' ? input.password : '';
  const next: IpfsDeployConfig = {
    rpcUrl: typeof input.rpcUrl === 'string' && input.rpcUrl.trim()
      ? normalizeEndpoint(input.rpcUrl, 'RPC URL', 'IPFS_RPC_URL_INVALID')
      : current.rpcUrl,
    username: typeof input.username === 'string' ? input.username.trim() : current.username,
    password: passwordInput && passwordInput !== SAVED_IPFS_PASSWORD_MASK ? passwordInput : current.password,
    gatewayUrl: typeof input.gatewayUrl === 'string' && input.gatewayUrl.trim()
      ? normalizeEndpoint(input.gatewayUrl, 'gateway URL', 'IPFS_GATEWAY_URL_INVALID')
      : current.gatewayUrl,
    ipnsDefault: typeof input.ipnsDefault === 'boolean' ? input.ipnsDefault : current.ipnsDefault,
  };
  await writeConfigFile(ipfsConfigPath(env), next);
  return publicIpfsConfig(next);
}

export function publicIpfsConfig(config: Partial<IpfsDeployConfig> = {}) {
  return {
    providerId: IPFS_KUBO_PROVIDER_ID,
    configured: isIpfsConfigured(config),
    tokenMask: '',
    teamId: '',
    teamSlug: '',
    rpcUrl: config.rpcUrl || DEFAULT_IPFS_RPC_URL,
    username: config.username || '',
    passwordMask: config.password ? SAVED_IPFS_PASSWORD_MASK : '',
    gatewayUrl: config.gatewayUrl || DEFAULT_IPFS_GATEWAY_URL,
    ipnsDefault: config.ipnsDefault === true,
    target: 'production' as const,
  };
}

export function isIpfsConfigured(config: Partial<IpfsDeployConfig>): boolean {
  return Boolean(config.rpcUrl && config.username && config.password);
}

/**
 * Import `IPFS_RPC_USER` / `IPFS_RPC_PASSWORD`. The daemon's own environment
 * wins; a Finder-launched desktop app has neither, so the values are then read
 * from a non-interactive login shell. Only those two names are read, and the
 * values never leave this function except into the 0600 config file.
 */
export async function importIpfsEnv(
  env: NodeJS.ProcessEnv = process.env,
  readShell: ShellReader = readLoginShellIpfsEnv,
) {
  const fromDaemon = credentialsFrom(env[IPFS_ENV_USER], env[IPFS_ENV_PASSWORD]);
  const found = fromDaemon ?? await readShell(env);
  if (!found) {
    throw new DeployError(
      `${IPFS_ENV_USER} and ${IPFS_ENV_PASSWORD} were not found in the app environment or your login shell profile.`,
      400,
      undefined,
      'IPFS_ENV_NOT_FOUND',
    );
  }
  const config = await writeIpfsConfig({ username: found.username, password: found.password }, env);
  return {
    config,
    source: fromDaemon ? 'daemon-env' as const : 'login-shell' as const,
    imported: [IPFS_ENV_USER, IPFS_ENV_PASSWORD],
  };
}

/**
 * Reads the two variables from `$SHELL -lc`, then `/bin/bash -lc` when the
 * user's shell is not bash (the operator keeps them in `~/.bash_profile`).
 * stdin is closed so a profile that waits for input ends instead of blocking.
 */
export async function readLoginShellIpfsEnv(env: NodeJS.ProcessEnv = process.env): Promise<IpfsEnvCredentials | null> {
  const shells = loginShellCandidates(env);
  for (const shell of shells) {
    const output = await runLoginShell(shell, env);
    const parsed = parseShellProbe(output);
    if (parsed) return parsed;
  }
  return null;
}

export function loginShellCandidates(env: NodeJS.ProcessEnv): string[] {
  const candidates: string[] = [];
  const userShell = env.SHELL;
  if (userShell && path.isAbsolute(userShell) && fs.existsSync(userShell)) candidates.push(userShell);
  if (!candidates.some((s) => path.basename(s) === 'bash') && fs.existsSync('/bin/bash')) candidates.push('/bin/bash');
  return candidates;
}

export function parseShellProbe(output: string): IpfsEnvCredentials | null {
  const at = output.lastIndexOf(SHELL_PROBE_SENTINEL);
  if (at < 0) return null;
  const [username, password] = output.slice(at + SHELL_PROBE_SENTINEL.length).split('\0');
  return credentialsFrom(username, password);
}

function runLoginShell(shell: string, env: NodeJS.ProcessEnv): Promise<string> {
  return new Promise((resolve) => {
    const child = spawn(shell, ['-lc', SHELL_PROBE_SCRIPT], {
      stdio: ['ignore', 'pipe', 'ignore'],
      env: {
        HOME: env.HOME || os.homedir(),
        USER: env.USER || '',
        LOGNAME: env.LOGNAME || env.USER || '',
        PATH: env.PATH || '/usr/bin:/bin',
        SHELL: shell,
        TERM: 'dumb',
      },
    });
    const chunks: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
    child.on('error', () => resolve(''));
    child.on('close', () => resolve(Buffer.concat(chunks).toString('utf8')));
  });
}

export function ipnsKeyNameForProject(projectId: string): string {
  const safe = projectId.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
  return `kd-${safe || 'project'}`;
}

export async function deployToIpfs({
  config,
  files,
  projectId,
  ipns,
  openGraph = false,
  renderOgImage = null,
  fetchImpl = fetch,
  timeouts,
}: {
  config: IpfsDeployConfig;
  files: IpfsDeployFile[];
  projectId: string;
  ipns?: boolean | undefined;
  /** Capture, upload and link an OpenGraph preview image before uploading the site. */
  openGraph?: boolean | undefined;
  /** Null where no renderer exists (hosted web); the page then gets text tags only. */
  renderOgImage?: IpfsOgImageRenderer | null | undefined;
  fetchImpl?: FetchImpl;
  /** Overrides for tests; production uses {@link DEFAULT_IPFS_RPC_TIMEOUTS}. */
  timeouts?: Partial<IpfsRpcTimeouts> | undefined;
}) {
  if (!isIpfsConfigured(config)) {
    throw new DeployError(
      'IPFS RPC URL, user name and password are required. Import them from your shell or enter them in deploy settings.',
      400,
      undefined,
      'IPFS_CONFIG_REQUIRED',
    );
  }
  const rpc = createKuboClient(config, fetchImpl, { ...DEFAULT_IPFS_RPC_TIMEOUTS, ...timeouts });
  const gatewayBase = config.gatewayUrl.replace(/\/+$/, '');
  const publishIpns = typeof ipns === 'boolean' ? ipns : config.ipnsDefault;

  const keyName = publishIpns ? ipnsKeyNameForProject(projectId) : undefined;
  let ipnsName: string | undefined;
  let ipnsError: string | undefined;
  let keyResolved = false;
  // Resolves the project's IPNS key once. A key failure is reported like a
  // publish failure: it must not cost the user the pinned site.
  const resolveKey = async () => {
    if (!keyName || keyResolved) return;
    keyResolved = true;
    try {
      ipnsName = await rpc.ensureKey(keyName);
    } catch (err) {
      ipnsError = err instanceof Error ? err.message : String(err);
    }
  };
  // A link preview carries the page's stable IPNS URL, so only then is the key
  // needed before the upload. Otherwise the key is touched only after a
  // successful pin, so a failed upload leaves the node's keys alone (ERR-3).
  if (openGraph) await resolveKey();

  let siteFiles = files;
  let ogImageUrl: string | undefined;
  let ogImageError: string | undefined;
  if (openGraph) {
    const prepared = await prepareOpenGraph({
      files,
      render: renderOgImage,
      uploadImage: (image) => rpc.addSite([image]),
      gatewayBase,
      pageUrl: ipnsName ? `${gatewayBase}/ipns/${ipnsName}/` : undefined,
    });
    siteFiles = prepared.files;
    ogImageUrl = prepared.imageUrl;
    ogImageError = prepared.error;
  }

  const cid = await rpc.addSite(siteFiles);
  const url = `${gatewayBase}/ipfs/${cid}/`;
  const metadata: IpfsProviderMetadata = { cid, gatewayUrl: url };
  if (keyName) metadata.ipnsKey = keyName;
  await resolveKey();
  if (keyName && ipnsName && !ipnsError) {
    try {
      await rpc.publishName(cid, keyName);
      metadata.ipnsName = ipnsName;
      metadata.ipnsUrl = `${gatewayBase}/ipns/${ipnsName}/`;
    } catch (err) {
      // The site is already pinned and reachable by CID; an IPNS failure must
      // not discard that result.
      ipnsError = err instanceof Error ? err.message : String(err);
    }
  }
  if (ipnsError) metadata.ipnsError = ipnsError;
  if (ogImageUrl) metadata.ogImageUrl = ogImageUrl;
  if (ogImageError) metadata.ogImageError = ogImageError;

  const link = await checkDeploymentUrl(url);
  const pinnedMessage = 'Pinned on your IPFS node.';
  return {
    providerId: IPFS_KUBO_PROVIDER_ID,
    url,
    deploymentId: cid,
    target: 'production' as const,
    status: link.reachable ? 'ready' as const : 'link-delayed' as const,
    statusMessage: metadata.ipnsError
      ? `${pinnedMessage} IPNS publish failed: ${metadata.ipnsError}`
      : link.reachable
        ? pinnedMessage
        : `${pinnedMessage} The gateway has not served it yet.`,
    reachableAt: link.reachable ? Date.now() : undefined,
    providerMetadata: metadata,
  };
}

/** Derives the public `ipfs` field of a deployment from stored provider metadata. */
export function publicIpfsDeploymentInfo(providerMetadata: unknown) {
  if (!providerMetadata || typeof providerMetadata !== 'object') return undefined;
  const meta = providerMetadata as Partial<IpfsProviderMetadata>;
  if (typeof meta.cid !== 'string' || typeof meta.gatewayUrl !== 'string') return undefined;
  return {
    cid: meta.cid,
    gatewayUrl: meta.gatewayUrl,
    ...(meta.ipnsKey ? { ipnsKey: meta.ipnsKey } : {}),
    ...(meta.ipnsName ? { ipnsName: meta.ipnsName } : {}),
    ...(meta.ipnsUrl ? { ipnsUrl: meta.ipnsUrl } : {}),
    ...(typeof meta.ipnsError === 'string' && meta.ipnsError ? { ipnsError: meta.ipnsError } : {}),
    ...(typeof meta.ogImageUrl === 'string' && meta.ogImageUrl ? { ogImageUrl: meta.ogImageUrl } : {}),
    ...(typeof meta.ogImageError === 'string' && meta.ogImageError ? { ogImageError: meta.ogImageError } : {}),
  };
}

// ---- Kubo RPC ---------------------------------------------------------------

function createKuboClient(config: IpfsDeployConfig, fetchImpl: FetchImpl, timeouts: IpfsRpcTimeouts) {
  const base = ipfsRpcApiBase(normalizeEndpoint(config.rpcUrl, 'RPC URL', 'IPFS_RPC_URL_INVALID'));
  const host = new URL(base).host;
  const credentials = Buffer.from(`${config.username}:${config.password}`).toString('base64');
  const authorization = `Basic ${credentials}`;
  // Anything echoed back (node error bodies, transport messages) passes
  // through this before it can reach an error message, a log or ipnsError.
  const redact = secretRedactor([config.password, credentials, `${config.username}:${config.password}`]);

  async function call(
    pathAndQuery: string,
    {
      body,
      totalMs,
      responseMs = totalMs,
      failureCode,
    }: {
      body?: FormData;
      totalMs: number;
      /**
       * How long to wait for response headers. Defaults to the whole call
       * budget: Kubo sends `name/publish` and `key/*` headers only once the
       * work is done, so a shorter header window would cut them off.
       */
      responseMs?: number;
      failureCode?: string;
    },
  ): Promise<string> {
    const controller = new AbortController();
    let timedOut: 'response' | 'total' | null = null;
    const responseTimer = setTimeout(() => {
      timedOut = 'response';
      controller.abort();
    }, responseMs);
    const totalTimer = setTimeout(() => {
      timedOut ??= 'total';
      controller.abort();
    }, totalMs);
    try {
      let response: Response;
      try {
        response = await fetchImpl(`${base}/${pathAndQuery}`, {
          method: 'POST',
          headers: { Authorization: authorization },
          signal: controller.signal,
          ...(body ? { body } : {}),
        });
      } catch (err) {
        throw unreachableError(host, timedOut, responseMs, totalMs, err);
      } finally {
        clearTimeout(responseTimer);
      }
      let text: string;
      try {
        text = await response.text();
      } catch (err) {
        throw unreachableError(host, timedOut, responseMs, totalMs, err);
      }
      if (response.status === 401 || response.status === 403) {
        throw new DeployError('The IPFS RPC endpoint rejected the saved credentials.', 400, undefined, 'IPFS_AUTH_FAILED');
      }
      if (!response.ok) {
        throw new DeployError(
          `IPFS RPC ${pathAndQuery.split('?')[0]} on ${host} failed with HTTP ${response.status}: ${redact(text).slice(0, ERROR_BODY_EXCERPT_CHARS)}`,
          502,
          undefined,
          failureCode,
        );
      }
      return text;
    } finally {
      clearTimeout(responseTimer);
      clearTimeout(totalTimer);
    }
  }

  return {
    async addSite(files: IpfsDeployFile[]): Promise<string> {
      const form = buildSiteForm(files);
      const out = await call('add?pin=true&cid-version=1&raw-leaves=true&quieter=false&progress=false', {
        body: form,
        totalMs: timeouts.addTotalMs,
        responseMs: timeouts.responseMs,
        failureCode: 'IPFS_PIN_FAILED',
      });
      const root = parseNdjson(out).find((entry) => entry.Name === SITE_ROOT);
      if (!root || typeof root.Hash !== 'string') {
        throw new DeployError(
          `The IPFS node at ${host} did not return a CID for the uploaded site.`,
          502,
          undefined,
          'IPFS_PIN_FAILED',
        );
      }
      return root.Hash;
    },
    async ensureKey(keyName: string): Promise<string> {
      const listed = parseJsonObject(await call('key/list?ipns-base=base36', { totalMs: timeouts.callTotalMs }));
      const keys = Array.isArray(listed.Keys) ? listed.Keys as Array<Record<string, unknown>> : [];
      const existing = keys.find((key) => key.Name === keyName);
      if (existing && typeof existing.Id === 'string') return existing.Id;
      const created = parseJsonObject(
        await call(`key/gen?arg=${encodeURIComponent(keyName)}&type=ed25519&ipns-base=base36`, { totalMs: timeouts.callTotalMs }),
      );
      if (typeof created.Id !== 'string') throw new Error('key/gen returned no key id');
      return created.Id;
    },
    async publishName(cid: string, keyName: string): Promise<void> {
      await call(
        `name/publish?arg=${encodeURIComponent(`/ipfs/${cid}`)}&key=${encodeURIComponent(keyName)}`
          + '&lifetime=8760h&ttl=1m&allow-offline=true&ipns-base=base36',
        { totalMs: timeouts.callTotalMs },
      );
    },
  };
}

/**
 * Kubo multipart directory upload: a root directory part, one part per parent
 * directory, then one part per file, all under `site/`. This is the layout the
 * operator's existing publish scripts use against the same node.
 */
export function buildSiteForm(files: IpfsDeployFile[]): FormData {
  const form = new FormData();
  const directories = new Set<string>();
  const entries = files.map((entry) => {
    const segments = entry.file.split('/');
    if (segments.some((segment) => !segment || segment === '.' || segment === '..')) {
      throw new DeployError(`Refusing to upload an unsafe path: ${entry.file}`, 400, undefined, 'INVALID_PATH');
    }
    for (let i = 1; i < segments.length; i += 1) directories.add(segments.slice(0, i).join('/'));
    return entry;
  });
  const directoryBlob = () => new Blob([], { type: 'application/x-directory' });
  form.append('file', directoryBlob(), SITE_ROOT);
  for (const dir of [...directories].sort()) form.append('file', directoryBlob(), `${SITE_ROOT}/${dir}`);
  for (const entry of entries) {
    const bytes = typeof entry.data === 'string' ? Buffer.from(entry.data, 'utf8') : Buffer.from(entry.data);
    form.append(
      'file',
      new Blob([bytes], { type: entry.contentType || 'application/octet-stream' }),
      `${SITE_ROOT}/${entry.file}`,
    );
  }
  return form;
}

// ---- helpers ----------------------------------------------------------------

function credentialsFrom(username: unknown, password: unknown): IpfsEnvCredentials | null {
  if (typeof username !== 'string' || typeof password !== 'string') return null;
  const user = username.trim();
  if (!user || !password) return null;
  return { username: user, password };
}

function normalizeEndpoint(raw: string, label: string, code: string): string {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new DeployError(`The IPFS ${label} is not a valid URL.`, 400, undefined, code);
  }
  if (url.username || url.password) {
    // Credentials belong in the user name / password fields; a URL is echoed
    // back by config GET and must never carry them.
    throw new DeployError(`The IPFS ${label} must not contain a user name or password.`, 400, undefined, code);
  }
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) {
    throw new DeployError(`The IPFS ${label} must use https (http is allowed only for localhost).`, 400, undefined, code);
  }
  return url.toString().replace(/\/+$/, '');
}

async function writeConfigFile(file: string, config: IpfsDeployConfig) {
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
  try {
    fs.chmodSync(file, 0o600);
  } catch {
    // Best effort on filesystems that do not support chmod.
  }
}

function parseNdjson(text: string): Array<Record<string, unknown>> {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line) as Record<string, unknown>;
      } catch {
        return {};
      }
    });
}

function parseJsonObject(text: string): Record<string, unknown> {
  try {
    const parsed = JSON.parse(text) as unknown;
    return parsed && typeof parsed === 'object' ? parsed as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

function stringOr(value: unknown, fallback: string): string {
  return typeof value === 'string' && value ? value : fallback;
}

/**
 * Transport failure or timeout → IPFS_UNREACHABLE (502). The message names the
 * host and, when present, the system error code (ENOTFOUND, ECONNREFUSED, …);
 * it never includes the request URL, headers or the raw error text.
 */
function unreachableError(
  host: string,
  timedOut: 'response' | 'total' | null,
  responseMs: number,
  totalMs: number,
  err: unknown,
): DeployError {
  const message = timedOut === 'response'
    ? `The IPFS node at ${host} did not respond within ${formatDuration(responseMs)}.`
    : timedOut === 'total'
      ? `The IPFS node at ${host} did not finish within ${formatDuration(totalMs)}.`
      : `Could not reach the IPFS node at ${host}${systemErrorCodeSuffix(err)}.`;
  return new DeployError(message, 502, undefined, 'IPFS_UNREACHABLE');
}

function systemErrorCodeSuffix(err: unknown): string {
  const cause = err instanceof Error ? (err as Error & { cause?: unknown }).cause : undefined;
  const code = cause && typeof cause === 'object' ? (cause as { code?: unknown }).code : undefined;
  return typeof code === 'string' && /^[A-Z][A-Z0-9_]{1,40}$/.test(code) ? ` (${code})` : '';
}

function formatDuration(ms: number): string {
  if (ms >= 60_000 && ms % 60_000 === 0) return `${ms / 60_000} min`;
  if (ms >= 1_000 && ms % 1_000 === 0) return `${ms / 1_000} s`;
  return `${ms} ms`;
}

/** Replaces every non-empty secret with a marker; longest first so substrings cannot leak. */
export function secretRedactor(secrets: readonly string[]): (text: string) => string {
  const needles = [...new Set(secrets.filter((secret) => secret.length > 0))].sort((a, b) => b.length - a.length);
  return (text: string) => needles.reduce((out, needle) => out.split(needle).join(REDACTED), text);
}
