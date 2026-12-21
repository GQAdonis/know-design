import http from 'node:http';
import { mkdtemp, readFile, rm, stat, writeFile, mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { DeployError } from '../src/deploy.js';
import {
  DEFAULT_IPFS_RPC_URL,
  IPFS_ADD_TOTAL_TIMEOUT_MS,
  IPFS_KUBO_PROVIDER_ID,
  IPFS_RPC_RESPONSE_TIMEOUT_MS,
  SAVED_IPFS_PASSWORD_MASK,
  deployToIpfs,
  ipfsConfigPath,
  ipnsKeyNameForProject,
  readIpfsConfig,
  type IpfsDeployConfig,
} from '../src/deploy/ipfs.js';
import { ensureProject } from '../src/projects.js';
import { startServer } from '../src/server.js';

// Scenarios IPFS-1 and IPFS-2 (phase htmx-prototypes-and-ipfs-deploy), and
// URL-1, ERR-2, ERR-3 and SEC-1 (phase ipfs-deploy-ui-and-d008-gate).

const USER = 'kd-test-user';
const PASSWORD = 'SENTINEL-ipfs-password-7f3a';
const ROOT_CID = 'bafybeigdyrztktestrootcidforsite000000000000000000000000000';
const IPNS_ID = 'k51qzi5uqu5dtestipnskeyid';

interface RecordedPart { filename: string; type: string; body: string }
interface RecordedRequest { method: string; path: string; query: URLSearchParams; authorization: string; parts: RecordedPart[] }

/** Failure modes a test can switch on after the fake starts. */
interface FakeKuboBehavior {
  /** HTTP status for `add`; non-2xx answers with `addBody`. */
  addStatus?: number;
  addBody?: string;
  /** Answer `add` with 200 but without the `site` root entry. */
  omitRoot?: boolean;
  /** HTTP status for `name/publish`; non-2xx answers with `publishBody`. */
  publishStatus?: number;
  publishBody?: string;
}

/** Minimal Kubo RPC + path gateway double that records what it receives. */
function startFakeKubo() {
  const requests: RecordedRequest[] = [];
  const behavior: FakeKuboBehavior = {};
  const keys = new Map<string, string>();
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://fake');
    if (url.pathname.startsWith('/ipfs/') || url.pathname.startsWith('/ipns/')) {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end(req.method === 'HEAD' ? undefined : '<!doctype html>');
      return;
    }
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const raw = Buffer.concat(chunks);
    const parts: RecordedPart[] = [];
    const contentType = req.headers['content-type'] ?? '';
    if (contentType.startsWith('multipart/form-data')) {
      const form = await new Response(raw, { headers: { 'content-type': contentType } }).formData();
      for (const value of form.getAll('file')) {
        const file = value as File;
        parts.push({ filename: file.name, type: file.type, body: await file.text() });
      }
    }
    const authorization = String(req.headers.authorization ?? '');
    requests.push({ method: req.method ?? '', path: url.pathname, query: url.searchParams, authorization, parts });
    const expected = `Basic ${Buffer.from(`${USER}:${PASSWORD}`).toString('base64')}`;
    if (authorization !== expected) {
      res.writeHead(401, { 'content-type': 'text/plain' });
      res.end('unauthorized');
      return;
    }
    res.statusCode = 200;
    res.setHeader('content-type', 'application/json');
    switch (url.pathname) {
      case '/api/v0/add':
        if (behavior.addStatus && behavior.addStatus >= 300) {
          res.statusCode = behavior.addStatus;
          res.end(behavior.addBody ?? 'add failed');
          return;
        }
        if (behavior.omitRoot) {
          res.end(`${JSON.stringify({ Name: 'site/index.html', Hash: 'bafkonlyfile', Size: '1' })}\n`);
          return;
        }
        res.end(parts
          .map((part) => JSON.stringify({ Name: part.filename, Hash: part.filename === 'site' ? ROOT_CID : `bafkfile${part.filename.length}`, Size: '1' }))
          .join('\n') + '\n');
        return;
      case '/api/v0/key/list':
        res.end(JSON.stringify({ Keys: [...keys].map(([Name, Id]) => ({ Name, Id })) }));
        return;
      case '/api/v0/key/gen': {
        const name = url.searchParams.get('arg') ?? '';
        keys.set(name, IPNS_ID);
        res.end(JSON.stringify({ Name: name, Id: IPNS_ID }));
        return;
      }
      case '/api/v0/name/publish':
        if (behavior.publishStatus && behavior.publishStatus >= 300) {
          res.statusCode = behavior.publishStatus;
          res.end(behavior.publishBody ?? 'publish failed');
          return;
        }
        res.end(JSON.stringify({ Name: IPNS_ID, Value: url.searchParams.get('arg') }));
        return;
      default:
        res.end('{}');
    }
  });
  return new Promise<{ url: string; requests: RecordedRequest[]; behavior: FakeKuboBehavior; close: () => Promise<void> }>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const address = server.address() as { port: number };
      resolve({
        url: `http://127.0.0.1:${address.port}`,
        requests,
        behavior,
        close: () => new Promise((done) => server.close(() => done())),
      });
    });
  });
}

describe('ipfs-kubo deploy provider', () => {
  let daemon: http.Server;
  let baseUrl: string;
  let kubo: Awaited<ReturnType<typeof startFakeKubo>>;
  let stateRoot: string;
  let priorStateRoot: string | undefined;
  let logged: string[];

  beforeAll(async () => {
    const started = await startServer({ port: 0, returnServer: true }) as { url: string; server: http.Server };
    baseUrl = started.url;
    daemon = started.server;
  });

  afterAll(() => new Promise<void>((resolve) => daemon.close(() => resolve())));

  beforeEach(async () => {
    kubo = await startFakeKubo();
    stateRoot = await mkdtemp(path.join(os.tmpdir(), 'od-ipfs-deploy-'));
    priorStateRoot = process.env.OD_USER_STATE_DIR;
    process.env.OD_USER_STATE_DIR = stateRoot;
    logged = [];
    for (const level of ['log', 'info', 'warn', 'error', 'debug'] as const) {
      vi.spyOn(console, level).mockImplementation((...args: unknown[]) => {
        logged.push(args.map((arg) => (typeof arg === 'string' ? arg : JSON.stringify(arg))).join(' '));
      });
    }
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await kubo.close();
    if (priorStateRoot === undefined) delete process.env.OD_USER_STATE_DIR;
    else process.env.OD_USER_STATE_DIR = priorStateRoot;
    await rm(stateRoot, { recursive: true, force: true });
  });

  async function saveConfig(password = PASSWORD, rpcUrl = `${kubo.url}/api/v0`) {
    const resp = await fetch(`${baseUrl}/api/deploy/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        providerId: IPFS_KUBO_PROVIDER_ID,
        rpcUrl,
        username: USER,
        password,
        gatewayUrl: kubo.url,
      }),
    });
    return { status: resp.status, text: await resp.text() };
  }

  async function createProject(extraFiles: Record<string, string> = {}) {
    const dataDir = process.env.OD_DATA_DIR;
    if (!dataDir) throw new Error('OD_DATA_DIR is required for daemon route tests');
    const projectId = `ipfs-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
    const dir = await ensureProject(path.join(dataDir, 'projects'), projectId);
    await mkdir(path.join(dir, 'assets'), { recursive: true });
    await mkdir(path.join(dir, 'vendor'), { recursive: true });
    await writeFile(
      path.join(dir, 'index.html'),
      '<!doctype html><link rel="stylesheet" href="/assets/app.css"><script src="vendor/htmx.min.js"></script><h1>Proto</h1>',
    );
    await writeFile(path.join(dir, 'assets', 'app.css'), 'h1{color:red}');
    await writeFile(path.join(dir, 'vendor', 'htmx.min.js'), '/* htmx */');
    for (const [name, body] of Object.entries(extraFiles)) await writeFile(path.join(dir, name), body);
    const created = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: projectId, name: 'IPFS test', skillId: null, designSystemId: null }),
    });
    expect(created.status).toBe(200);
    return projectId;
  }

  async function deploy(projectId: string, body: Record<string, unknown> = {}) {
    const resp = await fetch(`${baseUrl}/api/projects/${projectId}/deploy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName: 'index.html', providerId: IPFS_KUBO_PROVIDER_ID, ...body }),
    });
    return { status: resp.status, text: await resp.text() };
  }

  it('saves config with the password masked and stored only in the 0600 file', async () => {
    const saved = await saveConfig();
    expect(saved.status).toBe(200);
    expect(JSON.parse(saved.text)).toMatchObject({
      providerId: IPFS_KUBO_PROVIDER_ID,
      configured: true,
      username: USER,
      passwordMask: SAVED_IPFS_PASSWORD_MASK,
    });
    const read = await fetch(`${baseUrl}/api/deploy/config?providerId=${IPFS_KUBO_PROVIDER_ID}`);
    const readText = await read.text();
    expect(readText).not.toContain(PASSWORD);
    expect(JSON.parse(readText)).toMatchObject({ configured: true, passwordMask: SAVED_IPFS_PASSWORD_MASK });

    // Sending the mask back keeps the stored password.
    const remasked = await fetch(`${baseUrl}/api/deploy/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ providerId: IPFS_KUBO_PROVIDER_ID, password: SAVED_IPFS_PASSWORD_MASK, ipnsDefault: true }),
    });
    expect(await remasked.text()).not.toContain(PASSWORD);
    const file = JSON.parse(await readFile(ipfsConfigPath(), 'utf8'));
    expect(file).toMatchObject({ username: USER, password: PASSWORD, ipnsDefault: true });
    expect((await stat(ipfsConfigPath())).mode & 0o777).toBe(0o600);
  });

  it('rejects plain-http RPC endpoints that are not loopback', async () => {
    const resp = await fetch(`${baseUrl}/api/deploy/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ providerId: IPFS_KUBO_PROVIDER_ID, rpcUrl: 'http://rpc.example.com/api/v0' }),
    });
    expect(resp.status).toBe(400);
    expect(JSON.parse(await resp.text())).toMatchObject({ error: { code: 'IPFS_RPC_URL_INVALID' } });
  });

  it('pins the site as one directory and publishes a reusable IPNS key (IPFS-1)', async () => {
    await saveConfig();
    const projectId = await createProject();

    const first = await deploy(projectId, { ipns: true });
    expect(first.status).toBe(200);
    const body = JSON.parse(first.text);
    expect(body).toMatchObject({
      providerId: IPFS_KUBO_PROVIDER_ID,
      url: `${kubo.url}/ipfs/${ROOT_CID}/`,
      status: 'ready',
      ipfs: {
        cid: ROOT_CID,
        gatewayUrl: `${kubo.url}/ipfs/${ROOT_CID}/`,
        ipnsKey: ipnsKeyNameForProject(projectId),
        ipnsName: IPNS_ID,
        ipnsUrl: `${kubo.url}/ipns/${IPNS_ID}/`,
      },
    });
    expect(body.providerMetadata).toBeUndefined();

    const add = kubo.requests.find((r) => r.path === '/api/v0/add')!;
    expect(add.query.get('pin')).toBe('true');
    expect(add.query.get('cid-version')).toBe('1');
    expect(add.query.get('raw-leaves')).toBe('true');
    const names = add.parts.map((part) => part.filename);
    expect(names.slice(0, 3)).toEqual(['site', 'site/assets', 'site/vendor']);
    expect(names).toEqual(expect.arrayContaining(['site/index.html', 'site/assets/app.css', 'site/vendor/htmx.min.js']));
    expect(add.parts.filter((p) => p.type === 'application/x-directory').map((p) => p.filename))
      .toEqual(['site', 'site/assets', 'site/vendor']);
    // Root-absolute asset URLs are rewritten so the site works under /ipfs/<cid>/.
    const index = add.parts.find((p) => p.filename === 'site/index.html')!;
    expect(index.body).not.toContain('href="/assets/app.css"');
    expect(index.body).toContain('assets/app.css');

    const publish = kubo.requests.find((r) => r.path === '/api/v0/name/publish')!;
    expect(publish.query.get('arg')).toBe(`/ipfs/${ROOT_CID}`);
    expect(publish.query.get('key')).toBe(ipnsKeyNameForProject(projectId));

    const second = await deploy(projectId, { ipns: true });
    expect(second.status).toBe(200);
    expect(kubo.requests.filter((r) => r.path === '/api/v0/key/gen')).toHaveLength(1);
    expect(kubo.requests.filter((r) => r.path === '/api/v0/name/publish')).toHaveLength(2);
    expect(JSON.parse(second.text)).toMatchObject({ deploymentCount: 2 });
  });

  it('skips IPNS when not requested and the saved default is off', async () => {
    await saveConfig();
    const projectId = await createProject();
    const result = await deploy(projectId);
    expect(result.status).toBe(200);
    expect(JSON.parse(result.text).ipfs.ipnsName).toBeUndefined();
    expect(kubo.requests.some((r) => r.path.startsWith('/api/v0/key/'))).toBe(false);
  });

  it('reports rejected credentials with IPFS_AUTH_FAILED and records no deployment (IPFS-1 negative)', async () => {
    await saveConfig('wrong-password');
    const projectId = await createProject();
    const result = await deploy(projectId, { ipns: true });
    expect(result.status).toBe(400);
    expect(JSON.parse(result.text)).toMatchObject({ error: { code: 'IPFS_AUTH_FAILED' } });
    const listed = await fetch(`${baseUrl}/api/projects/${projectId}/deployments`);
    expect(JSON.parse(await listed.text()).deployments).toEqual([]);
  });

  it('keeps the password out of responses, logs, uploads and the deployments list (IPFS-2)', async () => {
    const surfaces: Record<string, string> = {};
    surfaces.configPut = (await saveConfig()).text;
    surfaces.configGet = await (await fetch(`${baseUrl}/api/deploy/config?providerId=${IPFS_KUBO_PROVIDER_ID}`)).text();
    const projectId = await createProject();
    surfaces.deploy = (await deploy(projectId, { ipns: true })).text;
    surfaces.deployments = await (await fetch(`${baseUrl}/api/projects/${projectId}/deployments`)).text();
    surfaces.failedDeployLog = '';
    await saveConfig('wrong-password');
    surfaces.failedDeploy = (await deploy(projectId)).text;
    surfaces.logs = logged.join('\n');
    surfaces.uploads = kubo.requests.flatMap((r) => r.parts.map((p) => p.body)).join('\n');
    for (const [name, text] of Object.entries(surfaces)) {
      expect(text.includes(PASSWORD), `${name} must not contain the password`).toBe(false);
    }
  });

  it('negative control: the upload scan does find the sentinel when a project file contains it', async () => {
    await saveConfig();
    const projectId = await createProject({ 'leak.txt': `oops ${PASSWORD}` });
    expect((await deploy(projectId)).status).toBe(200);
    const uploads = kubo.requests.flatMap((r) => r.parts.map((p) => p.body)).join('\n');
    expect(uploads.includes(PASSWORD)).toBe(true);
  });

  // ---- URL-1: configurable RPC URL with a bare-host default -----------------

  it('defaults a fresh config to the bare operator host (URL-1)', async () => {
    expect(DEFAULT_IPFS_RPC_URL).toBe('https://rpc.prometheusags.ai');
    expect((await readIpfsConfig()).rpcUrl).toBe('https://rpc.prometheusags.ai');
    const read = await fetch(`${baseUrl}/api/deploy/config?providerId=${IPFS_KUBO_PROVIDER_ID}`);
    expect(JSON.parse(await read.text())).toMatchObject({ rpcUrl: 'https://rpc.prometheusags.ai', passwordMask: '' });
  });

  it.each([
    ['a bare host', ''],
    ['a bare host with a trailing slash', '/'],
  ])('derives /api/v0 for %s (URL-1)', async (_label, suffix) => {
    const saved = await saveConfig(PASSWORD, `${kubo.url}${suffix}`);
    expect(saved.status).toBe(200);
    const projectId = await createProject();
    const result = await deploy(projectId);
    expect(result.status).toBe(200);
    expect(kubo.requests.map((r) => r.path)).toContain('/api/v0/add');
  });

  it('keeps a legacy saved .../api/v0 URL working unchanged (URL-1)', async () => {
    const saved = await saveConfig(PASSWORD, `${kubo.url}/api/v0`);
    expect(JSON.parse(saved.text).rpcUrl).toBe(`${kubo.url}/api/v0`);
    const projectId = await createProject();
    expect((await deploy(projectId)).status).toBe(200);
    expect(kubo.requests.map((r) => r.path)).toContain('/api/v0/add');
    expect(kubo.requests.some((r) => r.path.startsWith('/api/v0/api/v0'))).toBe(false);
  });

  it('rejects an RPC URL that embeds credentials, without echoing them (URL-1 negative)', async () => {
    const resp = await fetch(`${baseUrl}/api/deploy/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ providerId: IPFS_KUBO_PROVIDER_ID, rpcUrl: `https://${USER}:${PASSWORD}@rpc.example.com` }),
    });
    const text = await resp.text();
    expect(resp.status).toBe(400);
    expect(JSON.parse(text)).toMatchObject({ error: { code: 'IPFS_RPC_URL_INVALID' } });
    expect(text).not.toContain(PASSWORD);
  });

  // ---- ERR-3: pin failure is an error, IPNS failure is not ------------------

  it('maps a non-2xx add to IPFS_PIN_FAILED (502) and records no deployment (ERR-3)', async () => {
    await saveConfig();
    kubo.behavior.addStatus = 500;
    kubo.behavior.addBody = 'pin: datastore full';
    const projectId = await createProject();
    const result = await deploy(projectId, { ipns: true });
    expect(result.status).toBe(502);
    const body = JSON.parse(result.text);
    expect(body).toMatchObject({ error: { code: 'IPFS_PIN_FAILED' } });
    expect(body.error.message).toContain('datastore full');
    expect(kubo.requests.some((r) => r.path.startsWith('/api/v0/key/') || r.path === '/api/v0/name/publish')).toBe(false);
    const listed = await fetch(`${baseUrl}/api/projects/${projectId}/deployments`);
    expect(JSON.parse(await listed.text()).deployments).toEqual([]);
  });

  it('maps an add response without a root CID to IPFS_PIN_FAILED (ERR-3)', async () => {
    await saveConfig();
    kubo.behavior.omitRoot = true;
    const projectId = await createProject();
    const result = await deploy(projectId);
    expect(result.status).toBe(502);
    expect(JSON.parse(result.text)).toMatchObject({ error: { code: 'IPFS_PIN_FAILED' } });
    const listed = await fetch(`${baseUrl}/api/projects/${projectId}/deployments`);
    expect(JSON.parse(await listed.text()).deployments).toEqual([]);
  });

  it('keeps a failed name/publish a success with ipnsError (ERR-3)', async () => {
    await saveConfig();
    kubo.behavior.publishStatus = 500;
    kubo.behavior.publishBody = 'routing: not ready';
    const projectId = await createProject();
    const result = await deploy(projectId, { ipns: true });
    expect(result.status).toBe(200);
    const body = JSON.parse(result.text);
    expect(body.ipfs).toMatchObject({ cid: ROOT_CID, gatewayUrl: `${kubo.url}/ipfs/${ROOT_CID}/` });
    expect(body.ipfs.ipnsError).toEqual(expect.stringContaining('routing: not ready'));
    expect(body.ipfs.ipnsUrl).toBeUndefined();
    expect(body.statusMessage).toContain('IPNS publish failed');
    const listed = JSON.parse(await (await fetch(`${baseUrl}/api/projects/${projectId}/deployments`)).text());
    expect(listed.deployments).toHaveLength(1);
  });

  // ---- ERR-2 via the route: unreachable node ---------------------------------

  it('maps an unreachable node to IPFS_UNREACHABLE (502) naming the host (ERR-2)', async () => {
    const closedPort = await unusedLoopbackPort();
    await saveConfig(PASSWORD, `http://127.0.0.1:${closedPort}`);
    const projectId = await createProject();
    const result = await deploy(projectId);
    expect(result.status).toBe(502);
    const body = JSON.parse(result.text);
    expect(body).toMatchObject({ error: { code: 'IPFS_UNREACHABLE' } });
    expect(body.error.message).toContain(`127.0.0.1:${closedPort}`);
  });

  // ---- SEC-1: no password in any new error path ------------------------------

  it('keeps the password out of every error body, ipnsError and log (SEC-1)', async () => {
    const basic = Buffer.from(`${USER}:${PASSWORD}`).toString('base64');
    const echo = `echo Authorization: Basic ${basic} user=${USER}:${PASSWORD} pw=${PASSWORD}`;
    const surfaces: Record<string, string> = {};
    await saveConfig();

    kubo.behavior.addStatus = 500;
    kubo.behavior.addBody = echo;
    const pinProject = await createProject();
    surfaces.pinFailed = (await deploy(pinProject)).text;

    delete kubo.behavior.addStatus;
    kubo.behavior.publishStatus = 500;
    kubo.behavior.publishBody = echo;
    surfaces.ipnsFailed = (await deploy(pinProject, { ipns: true })).text;
    surfaces.deployments = await (await fetch(`${baseUrl}/api/projects/${pinProject}/deployments`)).text();

    await saveConfig(PASSWORD, `http://127.0.0.1:${await unusedLoopbackPort()}`);
    surfaces.unreachable = (await deploy(pinProject)).text;
    surfaces.logs = logged.join('\n');

    expect(JSON.parse(surfaces.pinFailed).error.message).toContain('[redacted]');
    expect(JSON.parse(surfaces.ipnsFailed).ipfs.ipnsError).toContain('[redacted]');
    for (const [name, text] of Object.entries(surfaces)) {
      expect(text.includes(PASSWORD), `${name} must not contain the password`).toBe(false);
      expect(text.includes(basic), `${name} must not contain the Basic credentials`).toBe(false);
    }
  });

  it('negative control: the SEC-1 echo really carries the sentinel before redaction', () => {
    const basic = Buffer.from(`${USER}:${PASSWORD}`).toString('base64');
    const echo = `echo Authorization: Basic ${basic} pw=${PASSWORD}`;
    expect(echo.includes(PASSWORD)).toBe(true);
    expect(echo.includes(basic)).toBe(true);
  });
});

// ---- Direct provider tests: URL derivation and bounded timeouts --------------

/** A loopback port nothing listens on (bound, then released). */
async function unusedLoopbackPort(): Promise<number> {
  const probe = http.createServer();
  await new Promise<void>((resolve) => probe.listen(0, '127.0.0.1', () => resolve()));
  const { port } = probe.address() as { port: number };
  await new Promise<void>((resolve) => probe.close(() => resolve()));
  return port;
}

/** Accepts connections and reads requests but never answers. */
async function startSilentServer() {
  const sockets = new Set<import('node:net').Socket>();
  const server = http.createServer(() => {
    // Intentionally never respond.
  });
  server.on('connection', (socket) => {
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as { port: number };
  return {
    url: `http://127.0.0.1:${port}`,
    close: () => new Promise<void>((resolve) => {
      for (const socket of sockets) socket.destroy();
      server.close(() => resolve());
    }),
  };
}

function directConfig(rpcUrl: string, gatewayUrl: string): IpfsDeployConfig {
  return { rpcUrl, username: USER, password: PASSWORD, gatewayUrl, ipnsDefault: false };
}

const SITE_FILES = [{ file: 'index.html', data: '<!doctype html><h1>x</h1>', contentType: 'text/html' }];

describe('ipfs-kubo provider · RPC URL derivation (URL-1)', () => {
  let gateway: http.Server;
  let gatewayUrl: string;

  beforeAll(async () => {
    gateway = http.createServer((_req, res) => {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end('<!doctype html>');
    });
    await new Promise<void>((resolve) => gateway.listen(0, '127.0.0.1', () => resolve()));
    gatewayUrl = `http://127.0.0.1:${(gateway.address() as { port: number }).port}`;
  });

  afterAll(() => new Promise<void>((resolve) => gateway.close(() => resolve())));

  function capturingFetch(seen: string[]): typeof fetch {
    return (async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      seen.push(url);
      return new Response(`${JSON.stringify({ Name: 'site', Hash: ROOT_CID })}\n`, { status: 200 });
    }) as typeof fetch;
  }

  it.each([
    [DEFAULT_IPFS_RPC_URL, 'https://rpc.prometheusags.ai/api/v0/add'],
    ['https://node.example/', 'https://node.example/api/v0/add'],
    ['https://node.example/custom/api/v0', 'https://node.example/custom/api/v0/add'],
    ['https://rpc.prometheusags.ai/api/v0', 'https://rpc.prometheusags.ai/api/v0/add'],
  ])('%s → %s', async (rpcUrl, expectedAdd) => {
    const seen: string[] = [];
    const result = await deployToIpfs({
      config: directConfig(rpcUrl, gatewayUrl),
      files: SITE_FILES,
      projectId: 'p-url',
      ipns: false,
      fetchImpl: capturingFetch(seen),
    });
    expect(result.deploymentId).toBe(ROOT_CID);
    expect(seen[0]?.split('?')[0]).toBe(expectedAdd);
  });

  it('rejects plain http for a non-loopback host with IPFS_RPC_URL_INVALID (URL-1 negative)', async () => {
    const error = await deployToIpfs({
      config: directConfig('http://rpc.example.com', gatewayUrl),
      files: SITE_FILES,
      projectId: 'p-url',
      fetchImpl: capturingFetch([]),
    }).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(DeployError);
    expect((error as DeployError).code).toBe('IPFS_RPC_URL_INVALID');
  });
});

describe('ipfs-kubo provider · bounded timeouts (ERR-2)', () => {
  it('uses 30 s until response headers and a 10 min cap for add', () => {
    expect(IPFS_RPC_RESPONSE_TIMEOUT_MS).toBe(30_000);
    expect(IPFS_ADD_TOTAL_TIMEOUT_MS).toBe(600_000);
  });

  it('maps a node that never responds to IPFS_UNREACHABLE without credentials', async () => {
    const silent = await startSilentServer();
    try {
      const startedAt = Date.now();
      const error = await deployToIpfs({
        config: directConfig(silent.url, silent.url),
        files: SITE_FILES,
        projectId: 'p-timeout',
        ipns: false,
        timeouts: { responseMs: 150, addTotalMs: 2_000, callTotalMs: 2_000 },
      }).catch((err: unknown) => err);
      expect(Date.now() - startedAt).toBeLessThan(5_000);
      expect(error).toBeInstanceOf(DeployError);
      const deployError = error as DeployError;
      expect(deployError.code).toBe('IPFS_UNREACHABLE');
      expect(deployError.status).toBe(502);
      expect(deployError.message).toContain(new URL(silent.url).host);
      expect(deployError.message).not.toContain(PASSWORD);
      expect(deployError.message).not.toContain(Buffer.from(`${USER}:${PASSWORD}`).toString('base64'));
    } finally {
      await silent.close();
    }
  });

  it('maps a refused connection to IPFS_UNREACHABLE', async () => {
    const port = await unusedLoopbackPort();
    const error = await deployToIpfs({
      config: directConfig(`http://127.0.0.1:${port}`, `http://127.0.0.1:${port}`),
      files: SITE_FILES,
      projectId: 'p-refused',
      ipns: false,
    }).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(DeployError);
    expect((error as DeployError).code).toBe('IPFS_UNREACHABLE');
    expect((error as DeployError).message).toContain(`127.0.0.1:${port}`);
  });

  it('keeps IPFS_AUTH_FAILED at HTTP 400', async () => {
    const error = await deployToIpfs({
      config: directConfig('https://node.example', 'https://node.example'),
      files: SITE_FILES,
      projectId: 'p-auth',
      fetchImpl: (async () => new Response('nope', { status: 401 })) as typeof fetch,
    }).catch((err: unknown) => err);
    expect((error as DeployError).code).toBe('IPFS_AUTH_FAILED');
    expect((error as DeployError).status).toBe(400);
  });
});
