// Contract test for the `od deploy` CLI surface. Verifies that the subcommand
// is registered in SUBCOMMAND_MAP, that flags are parsed correctly, and that
// exactly the right HTTP body is sent to POST /api/projects/:id/deploy.
//
// Mirrors the stub-server + runCli pattern from cli-templates.test.ts so the
// harness is familiar to reviewers and consistent with the repo standard.
//
// ASSUMPTION (Cloudflare flags): The CLI is expected to accept three flags to
// populate the `cloudflarePages` body field (matching CloudflarePagesDeploySelection
// from packages/contracts):
//   --cf-zone-id <id>        → cloudflarePages.zoneId
//   --cf-zone-name <name>    → cloudflarePages.zoneName
//   --cf-domain-prefix <p>   → cloudflarePages.domainPrefix
// The implementer should honor this assumption; if the flag names change, update
// the case 7 assertions accordingly.

import http from 'node:http';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve as pathResolve } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const execFileP = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));
const DAEMON_ROOT = pathResolve(__dirname, '..');
const REPO_ROOT = pathResolve(__dirname, '../../..');
const CLI_SRC = pathResolve(__dirname, '../src/cli.ts');
const TSX_CLI = pathResolve(REPO_ROOT, 'node_modules/tsx/dist/cli.mjs');

interface CapturedRequest {
  method: string;
  url: string;
  body: string;
}

interface StubServer {
  baseUrl: string;
  requests: CapturedRequest[];
  setResponder: (
    fn: (req: CapturedRequest) => { status: number; body: unknown } | null,
  ) => void;
  close: () => Promise<void>;
}

async function startStubServer(): Promise<StubServer> {
  const requests: CapturedRequest[] = [];
  let responder:
    | ((req: CapturedRequest) => { status: number; body: unknown } | null)
    | null = null;

  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      const captured: CapturedRequest = {
        method: req.method ?? '',
        url: req.url ?? '',
        body: raw,
      };
      requests.push(captured);
      const response = responder?.(captured) ?? { status: 200, body: { ok: true } };
      res.statusCode = response.status;
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify(response.body));
    });
  });

  await new Promise<void>((resolveListen) => server.listen(0, '127.0.0.1', resolveListen));
  const addr = server.address();
  if (!addr || typeof addr === 'string') throw new Error('stub server has no address');
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    baseUrl,
    requests,
    setResponder: (fn) => {
      responder = fn;
    },
    close: () =>
      new Promise<void>((resolveClose, rejectClose) => {
        server.close((err) => (err ? rejectClose(err) : resolveClose()));
      }),
  };
}

async function runCli(
  args: string[],
  options: { env?: NodeJS.ProcessEnv } = {},
): Promise<{ stdout: string; stderr: string; code: number | null }> {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    ...options.env,
  };
  delete env.NODE_OPTIONS;
  try {
    const { stdout, stderr } = await execFileP(
      process.execPath,
      [TSX_CLI, CLI_SRC, ...args],
      {
        cwd: DAEMON_ROOT,
        env,
        timeout: 15_000,
        maxBuffer: 4 * 1024 * 1024,
      },
    );
    return { stdout, stderr, code: 0 };
  } catch (err) {
    const failed = err as { stdout?: string; stderr?: string; code?: number | null };
    return {
      stdout: failed.stdout ?? '',
      stderr: failed.stderr ?? '',
      code: failed.code ?? 1,
    };
  }
}

// A minimal DeploymentInfo response that the stub returns for success cases.
// Fields match DeploymentInfo + DeployProjectFileResponse from packages/contracts.
const STUB_DEPLOYMENT = {
  id: 'deploy-abc',
  projectId: 'proj-1',
  fileName: 'index.html',
  providerId: 'vercel-self',
  url: 'https://example.vercel.app',
  deploymentCount: 1,
  target: 'production' as const,
  status: 'ready' as const,
  createdAt: 1_700_000_000_000,
  updatedAt: 1_700_000_000_001,
};

describe('od deploy CLI', () => {
  let stub: StubServer;

  beforeAll(async () => {
    stub = await startStubServer();
  });

  afterAll(async () => {
    await stub.close();
  });

  beforeEach(() => {
    stub.requests.length = 0;
    stub.setResponder(() => ({ status: 200, body: STUB_DEPLOYMENT }));
  });

  afterEach(() => {
    stub.setResponder(() => ({ status: 200, body: STUB_DEPLOYMENT }));
  });

  // Case 1: --target preview → body.target === 'preview', exit 0
  it('POSTs to /api/projects/:id/deploy with target=preview when --target preview is given', async () => {
    const result = await runCli([
      'deploy',
      'proj-1',
      '--file',
      'index.html',
      '--target',
      'preview',
      '--daemon-url',
      stub.baseUrl,
    ]);

    expect(result.code).toBe(0);
    expect(stub.requests).toHaveLength(1);
    const req = stub.requests[0]!;
    expect(req.method).toBe('POST');
    expect(req.url).toBe('/api/projects/proj-1/deploy');
    const body = JSON.parse(req.body);
    expect(body.target).toBe('preview');
    expect(body.fileName).toBe('index.html');
  });

  // Case 2: --target production → body.target === 'production', exit 0
  it('POSTs with target=production when --target production is given', async () => {
    const result = await runCli([
      'deploy',
      'proj-1',
      '--file',
      'index.html',
      '--target',
      'production',
      '--daemon-url',
      stub.baseUrl,
    ]);

    expect(result.code).toBe(0);
    expect(stub.requests).toHaveLength(1);
    const body = JSON.parse(stub.requests[0]!.body);
    expect(body.target).toBe('production');
  });

  // Case 3: omitted --target → body must NOT contain a `target` key at all
  // (so the endpoint applies its own production default server-side)
  it('omits the target key entirely from the POST body when --target is not supplied', async () => {
    const result = await runCli([
      'deploy',
      'proj-1',
      '--file',
      'index.html',
      '--daemon-url',
      stub.baseUrl,
    ]);

    expect(result.code).toBe(0);
    expect(stub.requests).toHaveLength(1);
    const body = JSON.parse(stub.requests[0]!.body);
    expect('target' in body).toBe(false);
    expect(body.fileName).toBe('index.html');
  });

  // Case 4: invalid --target value → CLI rejects locally (no HTTP request made)
  it('rejects --target staging locally and makes no HTTP request', async () => {
    const result = await runCli([
      'deploy',
      'proj-1',
      '--file',
      'index.html',
      '--target',
      'staging',
      '--daemon-url',
      stub.baseUrl,
    ]);

    expect(result.code).not.toBe(0);
    expect(stub.requests).toHaveLength(0);
    // stderr should mention the invalid value so the user understands what went wrong
    expect(result.stderr).toMatch(/staging/);
  });

  // Case 5: --json → stdout is the raw parseable JSON from the daemon
  it('outputs the raw daemon JSON response to stdout under --json', async () => {
    const stubResponse = { ...STUB_DEPLOYMENT, url: 'https://example-json.vercel.app' };
    stub.setResponder(() => ({ status: 200, body: stubResponse }));

    const result = await runCli([
      'deploy',
      'proj-1',
      '--file',
      'index.html',
      '--json',
      '--daemon-url',
      stub.baseUrl,
    ]);

    expect(result.code).toBe(0);
    expect(stub.requests).toHaveLength(1);
    const parsed = JSON.parse(result.stdout);
    expect(parsed).toMatchObject({
      id: stubResponse.id,
      url: stubResponse.url,
      target: stubResponse.target,
      status: stubResponse.status,
    });
  });

  // Case 6a: daemon returns 400 → CLI exits non-zero and surfaces the error message
  it('exits non-zero and surfaces the error message when the daemon returns 400', async () => {
    stub.setResponder(() => ({
      status: 400,
      body: { error: 'fileName required' },
    }));

    const result = await runCli([
      'deploy',
      'proj-1',
      '--file',
      'index.html',
      '--daemon-url',
      stub.baseUrl,
    ]);

    expect(result.code).not.toBe(0);
    expect(result.stderr).toMatch(/fileName required/);
  });

  // Case 6b: daemon returns 500 → CLI exits non-zero
  it('exits non-zero when the daemon returns 500', async () => {
    stub.setResponder(() => ({
      status: 500,
      body: { error: 'internal error' },
    }));

    const result = await runCli([
      'deploy',
      'proj-1',
      '--file',
      'index.html',
      '--daemon-url',
      stub.baseUrl,
    ]);

    expect(result.code).not.toBe(0);
  });

  // Case 7: --provider cloudflare-pages with CF flags → body includes providerId and cloudflarePages
  // ASSUMPTION: Cloudflare-specific flags are --cf-zone-id, --cf-zone-name, --cf-domain-prefix
  // matching CloudflarePagesDeploySelection { zoneId, zoneName, domainPrefix }
  it('sends providerId=cloudflare-pages and cloudflarePages object when --provider cloudflare-pages is given with CF flags', async () => {
    stub.setResponder(() => ({
      status: 200,
      body: { ...STUB_DEPLOYMENT, providerId: 'cloudflare-pages' },
    }));

    const result = await runCli([
      'deploy',
      'proj-1',
      '--file',
      'index.html',
      '--provider',
      'cloudflare-pages',
      '--cf-zone-id',
      'zone-abc',
      '--cf-zone-name',
      'example.com',
      '--cf-domain-prefix',
      'my-project',
      '--daemon-url',
      stub.baseUrl,
    ]);

    expect(result.code).toBe(0);
    expect(stub.requests).toHaveLength(1);
    const body = JSON.parse(stub.requests[0]!.body);
    expect(body.providerId).toBe('cloudflare-pages');
    expect(body.cloudflarePages).toMatchObject({
      zoneId: 'zone-abc',
      zoneName: 'example.com',
      domainPrefix: 'my-project',
    });
  });

  // Default provider is vercel-self when --provider is omitted
  it('defaults to providerId=vercel-self when --provider is not given', async () => {
    const result = await runCli([
      'deploy',
      'proj-1',
      '--file',
      'index.html',
      '--daemon-url',
      stub.baseUrl,
    ]);

    expect(result.code).toBe(0);
    const body = JSON.parse(stub.requests[0]!.body);
    expect(body.providerId).toBe('vercel-self');
  });

  // Missing required --file flag → CLI should reject locally without HTTP
  it('exits non-zero and emits no HTTP request when --file is missing', async () => {
    const result = await runCli([
      'deploy',
      'proj-1',
      '--daemon-url',
      stub.baseUrl,
    ]);

    expect(result.code).not.toBe(0);
    expect(stub.requests).toHaveLength(0);
    expect(result.stderr).toMatch(/--file/i);
  });

  // Missing positional projectId → CLI should reject locally without HTTP
  it('exits non-zero and emits no HTTP request when projectId is missing', async () => {
    const result = await runCli([
      'deploy',
      '--file',
      'index.html',
      '--daemon-url',
      stub.baseUrl,
    ]);

    expect(result.code).not.toBe(0);
    expect(stub.requests).toHaveLength(0);
  });
});

// KnowDesign ipfs-kubo provider (phase htmx-prototypes-and-ipfs-deploy, IPFS-1).
describe('od deploy CLI · ipfs-kubo', () => {
  let stub: StubServer;

  beforeAll(async () => {
    stub = await startStubServer();
  });

  afterAll(async () => {
    await stub.close();
  });

  beforeEach(() => {
    stub.requests.length = 0;
    stub.setResponder(() => null);
  });

  it('sends ipns=true with --ipns and prints the CID and IPNS link', async () => {
    stub.setResponder(() => ({
      status: 200,
      body: {
        ...STUB_DEPLOYMENT,
        providerId: 'ipfs-kubo',
        url: 'https://gw.example/ipfs/bafyroot/',
        ipfs: { cid: 'bafyroot', gatewayUrl: 'https://gw.example/ipfs/bafyroot/', ipnsUrl: 'https://gw.example/ipns/k51x/' },
      },
    }));
    const result = await runCli([
      'deploy', 'proj-1', '--file', 'index.html', '--provider', 'ipfs-kubo', '--ipns', '--daemon-url', stub.baseUrl,
    ]);
    expect(result.code).toBe(0);
    expect(JSON.parse(stub.requests[0]!.body)).toEqual({ fileName: 'index.html', providerId: 'ipfs-kubo', ipns: true });
    expect(result.stdout).toContain('cid bafyroot');
    expect(result.stdout).toContain('ipns https://gw.example/ipns/k51x/');
  });

  it('sends openGraph=true with --opengraph and prints the preview image link', async () => {
    stub.setResponder(() => ({
      status: 200,
      body: {
        ...STUB_DEPLOYMENT,
        providerId: 'ipfs-kubo',
        url: 'https://gw.example/ipfs/bafyroot/',
        ipfs: { cid: 'bafyroot', gatewayUrl: 'https://gw.example/ipfs/bafyroot/', ogImageUrl: 'https://gw.example/ipfs/bafyimg/og-image.png' },
      },
    }));
    const result = await runCli([
      'deploy', 'proj-1', '--file', 'index.html', '--provider', 'ipfs-kubo', '--opengraph', '--daemon-url', stub.baseUrl,
    ]);
    expect(result.code).toBe(0);
    expect(JSON.parse(stub.requests[0]!.body)).toEqual({ fileName: 'index.html', providerId: 'ipfs-kubo', openGraph: true });
    expect(result.stdout).toContain('og:image https://gw.example/ipfs/bafyimg/og-image.png');
  });

  it('warns and reports ogImageError under --json when the preview image failed, exiting 0', async () => {
    stub.setResponder(() => ({
      status: 200,
      body: {
        ...STUB_DEPLOYMENT,
        providerId: 'ipfs-kubo',
        url: 'https://gw.example/ipfs/bafyroot/',
        ipfs: { cid: 'bafyroot', gatewayUrl: 'https://gw.example/ipfs/bafyroot/', ogImageError: 'needs the desktop app' },
      },
    }));
    const human = await runCli(['deploy', 'proj-1', '--file', 'index.html', '--provider', 'ipfs-kubo', '--opengraph', '--daemon-url', stub.baseUrl]);
    expect(human.code).toBe(0);
    expect(human.stderr).toContain('[deploy] warning: needs the desktop app');
    const json = await runCli(['deploy', 'proj-1', '--file', 'index.html', '--provider', 'ipfs-kubo', '--opengraph', '--json', '--daemon-url', stub.baseUrl]);
    expect(json.code).toBe(0);
    expect(JSON.parse(json.stdout.trim().split('\n').pop()!)).toMatchObject({ ogImageError: 'needs the desktop app' });
  });

  it('sends ipns=false with --no-ipns', async () => {
    const result = await runCli([
      'deploy', 'proj-1', '--file', 'index.html', '--provider', 'ipfs-kubo', '--no-ipns', '--daemon-url', stub.baseUrl,
    ]);
    expect(result.code).toBe(0);
    expect(JSON.parse(stub.requests[0]!.body)).toMatchObject({ ipns: false });
  });

  it('config --from-env posts to the import-env endpoint', async () => {
    stub.setResponder(() => ({
      status: 200,
      body: { source: 'login-shell', imported: ['IPFS_RPC_USER', 'IPFS_RPC_PASSWORD'], config: { providerId: 'ipfs-kubo', configured: true, rpcUrl: 'https://rpc.example/api/v0', username: 'u' } },
    }));
    const result = await runCli(['deploy', 'config', '--provider', 'ipfs-kubo', '--from-env', '--daemon-url', stub.baseUrl]);
    expect(result.code).toBe(0);
    expect(stub.requests[0]).toMatchObject({ method: 'POST', url: '/api/deploy/config/import-env' });
    expect(JSON.parse(stub.requests[0]!.body)).toEqual({ providerId: 'ipfs-kubo' });
    expect(result.stdout).toContain('configured (imported from your login shell)');
  });

  it('config with settings flags PUTs them without a password', async () => {
    const result = await runCli([
      'deploy', 'config', '--provider', 'ipfs-kubo',
      '--rpc-url', 'https://rpc.example/api/v0', '--username', 'u', '--gateway-url', 'https://gw.example', '--ipns',
      '--daemon-url', stub.baseUrl,
    ]);
    expect(result.code).toBe(0);
    expect(stub.requests[0]).toMatchObject({ method: 'PUT', url: '/api/deploy/config' });
    expect(JSON.parse(stub.requests[0]!.body)).toEqual({
      providerId: 'ipfs-kubo', rpcUrl: 'https://rpc.example/api/v0', username: 'u', gatewayUrl: 'https://gw.example', ipnsDefault: true,
    });
  });

  it('config without settings flags GETs the masked settings', async () => {
    const result = await runCli(['deploy', 'config', '--provider', 'ipfs-kubo', '--json', '--daemon-url', stub.baseUrl]);
    expect(result.code).toBe(0);
    expect(stub.requests[0]).toMatchObject({ method: 'GET', url: '/api/deploy/config?providerId=ipfs-kubo' });
  });

  // ---- ipfs-deploy-ui-and-d008-gate: CLI-1, ERR-2/ERR-3 (CLI part), D008-1, URL-1

  function lastJsonLine(text: string): unknown {
    const lines = text.split('\n').map((line) => line.trim()).filter((line) => line.startsWith('{'));
    return JSON.parse(lines[lines.length - 1] ?? '{}');
  }

  it.each([
    ['IPFS_UNREACHABLE', 502, 'Could not reach the IPFS node at rpc.example.'],
    ['IPFS_PIN_FAILED', 502, 'IPFS RPC add on rpc.example failed with HTTP 500: boom'],
    ['IPFS_AUTH_FAILED', 400, 'The IPFS RPC endpoint rejected the saved credentials.'],
  ])('prints %s in human mode and exits non-zero', async (code, status, message) => {
    stub.setResponder(() => ({ status, body: { error: { code, message } } }));
    const result = await runCli(['deploy', 'proj-1', '--file', 'index.html', '--provider', 'ipfs-kubo', '--daemon-url', stub.baseUrl]);
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain(`[deploy] ${code}: ${message}`);
    expect(lastJsonLine(result.stderr)).toMatchObject({ error: { code } });
  });

  it('keeps the code in the structured error under --json', async () => {
    stub.setResponder(() => ({ status: 502, body: { error: { code: 'IPFS_PIN_FAILED', message: 'pin failed' } } }));
    const result = await runCli(['deploy', 'proj-1', '--file', 'index.html', '--provider', 'ipfs-kubo', '--json', '--daemon-url', stub.baseUrl]);
    expect(result.code).not.toBe(0);
    expect(result.stdout).toBe('');
    expect(result.stderr).not.toContain('[deploy] IPFS_PIN_FAILED');
    expect(lastJsonLine(result.stderr)).toMatchObject({ error: { code: 'IPFS_PIN_FAILED', message: 'pin failed' } });
  });

  it('exits non-zero with IPFS_DEPLOY_SIGN_IN_REQUIRED from a hosted daemon (D008-1)', async () => {
    stub.setResponder(() => ({
      status: 403,
      body: { error: { code: 'IPFS_DEPLOY_SIGN_IN_REQUIRED', message: 'Sign in to deploy to IPFS.' } },
    }));
    const human = await runCli(['deploy', 'proj-1', '--file', 'index.html', '--provider', 'ipfs-kubo', '--daemon-url', stub.baseUrl]);
    expect(human.code).not.toBe(0);
    expect(human.stderr).toContain('IPFS_DEPLOY_SIGN_IN_REQUIRED');
    const json = await runCli(['deploy', 'proj-1', '--file', 'index.html', '--provider', 'ipfs-kubo', '--json', '--daemon-url', stub.baseUrl]);
    expect(json.code).not.toBe(0);
    expect(lastJsonLine(json.stderr)).toMatchObject({ error: { code: 'IPFS_DEPLOY_SIGN_IN_REQUIRED' } });
  });

  const IPNS_FAILED_DEPLOYMENT = {
    ...STUB_DEPLOYMENT,
    providerId: 'ipfs-kubo',
    url: 'https://gw.example/ipfs/bafyroot/',
    statusMessage: 'Pinned on your IPFS node. IPNS publish failed: routing not ready',
    ipfs: { cid: 'bafyroot', gatewayUrl: 'https://gw.example/ipfs/bafyroot/', ipnsKey: 'kd-proj-1', ipnsError: 'routing not ready' },
  };

  it('prints an IPNS warning on success with ipnsError and exits 0 (ERR-3)', async () => {
    stub.setResponder(() => ({ status: 200, body: IPNS_FAILED_DEPLOYMENT }));
    const result = await runCli(['deploy', 'proj-1', '--file', 'index.html', '--provider', 'ipfs-kubo', '--ipns', '--daemon-url', stub.baseUrl]);
    expect(result.code).toBe(0);
    expect(result.stdout).toContain('cid bafyroot');
    expect(result.stderr).toContain('[deploy] warning: the IPNS name could not be updated (routing not ready)');
  });

  it('includes ipnsError in --json output (ERR-3)', async () => {
    stub.setResponder(() => ({ status: 200, body: IPNS_FAILED_DEPLOYMENT }));
    const result = await runCli(['deploy', 'proj-1', '--file', 'index.html', '--provider', 'ipfs-kubo', '--ipns', '--json', '--daemon-url', stub.baseUrl]);
    expect(result.code).toBe(0);
    const parsed = JSON.parse(result.stdout);
    expect(parsed.ipnsError).toBe('routing not ready');
    expect(parsed.ipfs.ipnsError).toBe('routing not ready');
  });

  it('omits ipnsError from --json output when IPNS succeeded', async () => {
    stub.setResponder(() => ({
      status: 200,
      body: { ...STUB_DEPLOYMENT, providerId: 'ipfs-kubo', ipfs: { cid: 'bafyroot', gatewayUrl: 'https://gw.example/ipfs/bafyroot/' } },
    }));
    const result = await runCli(['deploy', 'proj-1', '--file', 'index.html', '--provider', 'ipfs-kubo', '--json', '--daemon-url', stub.baseUrl]);
    expect(result.code).toBe(0);
    expect('ipnsError' in JSON.parse(result.stdout)).toBe(false);
  });

  it('sets the RPC URL through PUT /api/deploy/config (URL-1)', async () => {
    stub.setResponder(() => ({
      status: 200,
      body: { providerId: 'ipfs-kubo', configured: true, rpcUrl: 'https://rpc.prometheusags.ai', username: 'u', passwordMask: 'saved-ipfs-password' },
    }));
    const result = await runCli(['deploy', 'config', '--provider', 'ipfs-kubo', '--rpc-url', 'https://rpc.prometheusags.ai', '--daemon-url', stub.baseUrl]);
    expect(result.code).toBe(0);
    expect(stub.requests[0]).toMatchObject({ method: 'PUT', url: '/api/deploy/config' });
    expect(JSON.parse(stub.requests[0]!.body)).toEqual({ providerId: 'ipfs-kubo', rpcUrl: 'https://rpc.prometheusags.ai' });
    expect(result.stdout).toContain('rpc https://rpc.prometheusags.ai as u');
  });

  it('reads the RPC URL back without a password (URL-1, SEC-1)', async () => {
    stub.setResponder(() => ({
      status: 200,
      body: { providerId: 'ipfs-kubo', configured: true, rpcUrl: 'https://node.example/custom/api/v0', username: 'u', passwordMask: 'saved-ipfs-password' },
    }));
    const result = await runCli(['deploy', 'config', '--provider', 'ipfs-kubo', '--daemon-url', stub.baseUrl]);
    expect(result.code).toBe(0);
    expect(stub.requests[0]).toMatchObject({ method: 'GET', url: '/api/deploy/config?providerId=ipfs-kubo', body: '' });
    expect(result.stdout).toContain('rpc https://node.example/custom/api/v0 as u');
    expect(result.stdout).toContain('password saved');
    expect(result.stdout).not.toContain('saved-ipfs-password');
  });

  it('prints the code when the daemon rejects the RPC URL (URL-1 negative)', async () => {
    stub.setResponder(() => ({
      status: 400,
      body: { error: { code: 'IPFS_RPC_URL_INVALID', message: 'The IPFS RPC URL must use https (http is allowed only for localhost).' } },
    }));
    const result = await runCli(['deploy', 'config', '--provider', 'ipfs-kubo', '--rpc-url', 'http://rpc.example.com', '--daemon-url', stub.baseUrl]);
    expect(result.code).not.toBe(0);
    expect(result.stderr).toContain('[deploy] IPFS_RPC_URL_INVALID');
  });
});
