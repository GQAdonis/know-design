import http from 'node:http';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { IPFS_KUBO_PROVIDER_ID } from '../src/deploy/ipfs.js';
import {
  createDeploySurfaceGate,
  resolveDaemonDeploymentSurface,
  type RequestHeaders,
} from '../src/deploy/surface-gate.js';
import { ensureProject } from '../src/projects.js';
import { startServer } from '../src/server.js';

// Scenario D008-1 (phase ipfs-deploy-ui-and-d008-gate, option A): on the
// hosted web surface only a gate-verified member may deploy to IPFS or change
// its settings; the desktop surface needs no sign-in.

const GATE_SECRET = 'gate-secret-for-tests-5d1e';
const ROOT_CID = 'bafybeigdyrztktestrootcidforgatetest0000000000000000000000000';

const MEMBER_HEADERS: RequestHeaders = { 'x-flint-user-id': 'user-7', 'x-flint-gate-secret': GATE_SECRET };

describe('surface gate helper', () => {
  it.each([
    [undefined, 'desktop'],
    ['', 'desktop'],
    ['desktop', 'desktop'],
    ['web', 'web'],
  ] as const)('OD_DEPLOYMENT_SURFACE=%j resolves to %s', (raw, expected) => {
    const env: NodeJS.ProcessEnv = raw === undefined ? {} : { OD_DEPLOYMENT_SURFACE: raw };
    expect(resolveDaemonDeploymentSurface(env)).toBe(expected);
  });

  it('refuses an unknown surface (fail closed)', () => {
    expect(() => resolveDaemonDeploymentSurface({ OD_DEPLOYMENT_SURFACE: 'hosted' })).toThrow(/OD_DEPLOYMENT_SURFACE/);
  });

  const cells: Array<[string, 'desktop' | 'web', string | undefined, RequestHeaders, boolean]> = [
    ['desktop, no headers', 'desktop', undefined, {}, true],
    ['desktop, secret configured, no headers', 'desktop', GATE_SECRET, {}, true],
    ['web, anonymous', 'web', GATE_SECRET, {}, false],
    ['web, raw X-Flint-User-Id without secret', 'web', GATE_SECRET, { 'x-flint-user-id': 'user-7' }, false],
    ['web, wrong secret of equal length', 'web', GATE_SECRET, { 'x-flint-user-id': 'user-7', 'x-flint-gate-secret': GATE_SECRET.replace(/.$/, 'x') }, false],
    ['web, wrong secret of other length', 'web', GATE_SECRET, { 'x-flint-user-id': 'user-7', 'x-flint-gate-secret': 'short' }, false],
    ['web, secret but blank user id', 'web', GATE_SECRET, { 'x-flint-user-id': '  ', 'x-flint-gate-secret': GATE_SECRET }, false],
    ['web, duplicated user id header', 'web', GATE_SECRET, { 'x-flint-user-id': ['a', 'b'], 'x-flint-gate-secret': GATE_SECRET }, false],
    ['web, member headers but no secret configured', 'web', undefined, MEMBER_HEADERS, false],
    ['web, member headers but empty secret configured', 'web', '', MEMBER_HEADERS, false],
    ['web, gate-verified member', 'web', GATE_SECRET, MEMBER_HEADERS, true],
  ];

  it.each(cells)('%s → allowed=%s', (_label, surface, secret, headers, allowed) => {
    const gate = createDeploySurfaceGate({ surface, gateSharedSecret: secret });
    expect(gate.allows(headers, 'deploy.ipfs')).toBe(allowed);
  });

  it('reports the member user id only for a verified member', () => {
    const gate = createDeploySurfaceGate({ surface: 'web', gateSharedSecret: GATE_SECRET });
    expect(gate.principalFor(MEMBER_HEADERS)).toEqual({ kind: 'member', userId: 'user-7' });
    expect(gate.principalFor({ 'x-flint-user-id': 'user-7' })).toEqual({ kind: 'anonymous' });
    expect(createDeploySurfaceGate({ surface: 'desktop', gateSharedSecret: undefined }).principalFor({})).toEqual({ kind: 'local' });
  });
});

/** Minimal Kubo RPC + gateway double: accepts any credentials, records every RPC call. */
async function startRecordingKubo() {
  const rpcCalls: string[] = [];
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://fake');
    req.resume();
    await new Promise<void>((resolve) => req.on('end', () => resolve()));
    if (url.pathname.startsWith('/ipfs/') || url.pathname.startsWith('/ipns/')) {
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end('<!doctype html>');
      return;
    }
    rpcCalls.push(url.pathname);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(url.pathname === '/api/v0/add' ? `${JSON.stringify({ Name: 'site', Hash: ROOT_CID })}\n` : '{}');
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const { port } = server.address() as { port: number };
  return {
    url: `http://127.0.0.1:${port}`,
    rpcCalls,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

describe('deploy routes on the hosted web surface (D008-1)', () => {
  const ENV_KEYS = ['OD_DEPLOYMENT_SURFACE', 'OD_GATE_SHARED_SECRET', 'OD_USER_STATE_DIR', 'IPFS_RPC_USER', 'IPFS_RPC_PASSWORD'] as const;
  const priorEnv: Partial<Record<(typeof ENV_KEYS)[number], string | undefined>> = {};
  let daemon: http.Server;
  let baseUrl: string;
  let kubo: Awaited<ReturnType<typeof startRecordingKubo>>;
  let stateRoot: string;
  let projectId: string;

  beforeAll(async () => {
    for (const key of ENV_KEYS) priorEnv[key] = process.env[key];
    stateRoot = await mkdtemp(path.join(os.tmpdir(), 'od-surface-gate-'));
    process.env.OD_DEPLOYMENT_SURFACE = 'web';
    process.env.OD_GATE_SHARED_SECRET = GATE_SECRET;
    process.env.OD_USER_STATE_DIR = stateRoot;
    process.env.IPFS_RPC_USER = 'env-user';
    process.env.IPFS_RPC_PASSWORD = 'env-password';
    kubo = await startRecordingKubo();
    const started = await startServer({ port: 0, returnServer: true }) as { url: string; server: http.Server };
    baseUrl = started.url;
    daemon = started.server;
    projectId = await createProject();
  });

  afterAll(async () => {
    await new Promise<void>((resolve) => daemon.close(() => resolve()));
    await kubo.close();
    for (const key of ENV_KEYS) {
      const value = priorEnv[key];
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await rm(stateRoot, { recursive: true, force: true });
  });

  async function createProject(): Promise<string> {
    const dataDir = process.env.OD_DATA_DIR;
    if (!dataDir) throw new Error('OD_DATA_DIR is required for daemon route tests');
    const id = `gate-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
    const dir = await ensureProject(path.join(dataDir, 'projects'), id);
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, 'index.html'), '<!doctype html><h1>Gate</h1>');
    const created = await fetch(`${baseUrl}/api/projects`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, name: 'Gate test', skillId: null, designSystemId: null }),
    });
    expect(created.status).toBe(200);
    return id;
  }

  function putIpfsConfig(headers: Record<string, string> = {}) {
    return fetch(`${baseUrl}/api/deploy/config`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({
        providerId: IPFS_KUBO_PROVIDER_ID,
        rpcUrl: kubo.url,
        username: 'kd-user',
        password: 'kd-password',
        gatewayUrl: kubo.url,
      }),
    });
  }

  function deployIpfs(headers: Record<string, string> = {}) {
    return fetch(`${baseUrl}/api/projects/${projectId}/deploy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify({ fileName: 'index.html', providerId: IPFS_KUBO_PROVIDER_ID }),
    });
  }

  async function expectSignInRequired(resp: Response) {
    expect(resp.status).toBe(403);
    expect(JSON.parse(await resp.text())).toMatchObject({ error: { code: 'IPFS_DEPLOY_SIGN_IN_REQUIRED' } });
  }

  it('denies IPFS config PUT and import-env to an anonymous request', async () => {
    await expectSignInRequired(await putIpfsConfig());
    await expectSignInRequired(await fetch(`${baseUrl}/api/deploy/config/import-env`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ providerId: IPFS_KUBO_PROVIDER_ID }),
    }));
  });

  it('lets a gate-verified member save the IPFS config', async () => {
    const resp = await putIpfsConfig(MEMBER_HEADERS as Record<string, string>);
    expect(resp.status).toBe(200);
  });

  it.each([
    ['anonymous', {}],
    ['raw X-Flint-User-Id without the secret', { 'x-flint-user-id': 'user-7' }],
    ['a wrong secret', { 'x-flint-user-id': 'user-7', 'x-flint-gate-secret': 'not-the-secret' }],
  ])('denies IPFS deploy for %s with no request to the node', async (_label, headers) => {
    const before = kubo.rpcCalls.length;
    await expectSignInRequired(await deployIpfs(headers as Record<string, string>));
    expect(kubo.rpcCalls.length).toBe(before);
  });

  it('allows IPFS deploy for a gate-verified member (negative control)', async () => {
    expect((await putIpfsConfig(MEMBER_HEADERS as Record<string, string>)).status).toBe(200);
    const before = kubo.rpcCalls.length;
    const resp = await deployIpfs(MEMBER_HEADERS as Record<string, string>);
    expect(resp.status).toBe(200);
    expect(JSON.parse(await resp.text()).ipfs).toMatchObject({ cid: ROOT_CID });
    expect(kubo.rpcCalls.slice(before)).toContain('/api/v0/add');
  });

  it('does not gate Vercel or Cloudflare Pages', async () => {
    for (const providerId of ['vercel-self', 'cloudflare-pages']) {
      const resp = await fetch(`${baseUrl}/api/projects/${projectId}/deploy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName: 'index.html', providerId }),
      });
      const text = await resp.text();
      expect(text).not.toContain('IPFS_DEPLOY_SIGN_IN_REQUIRED');
    }
  });

  it('refuses the IPFS config read to an anonymous caller', async () => {
    const resp = await fetch(`${baseUrl}/api/deploy/config?providerId=${IPFS_KUBO_PROVIDER_ID}`);
    expect(resp.status).toBe(403);
    expect(await resp.text()).toContain('IPFS_DEPLOY_SIGN_IN_REQUIRED');
  });

  it('serves the masked IPFS config to a gate-verified member', async () => {
    const resp = await fetch(`${baseUrl}/api/deploy/config?providerId=${IPFS_KUBO_PROVIDER_ID}`, {
      headers: MEMBER_HEADERS as Record<string, string>,
    });
    expect(resp.status).toBe(200);
    expect(await resp.text()).not.toContain('kd-password');
  });
});

describe('daemon startup with an unknown surface (D008-1)', () => {
  it('refuses to start', async () => {
    const prior = process.env.OD_DEPLOYMENT_SURFACE;
    process.env.OD_DEPLOYMENT_SURFACE = 'cloud';
    try {
      await expect(startServer({ port: 0, returnServer: true })).rejects.toThrow(/OD_DEPLOYMENT_SURFACE/);
    } finally {
      if (prior === undefined) delete process.env.OD_DEPLOYMENT_SURFACE;
      else process.env.OD_DEPLOYMENT_SURFACE = prior;
    }
  });
});
