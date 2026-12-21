import http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { deployToIpfs, type IpfsDeployConfig, type IpfsDeployFile } from '../src/deploy/ipfs.js';
import { extractPageMeta, injectOpenGraph, OG_IMAGE_FILE } from '../src/deploy/ipfs-opengraph.js';

// IPNS publish timeout (owner-authorized B5, 2026-12-18) and the OpenGraph
// link-preview option (owner request, 2026-12-18).

const USER = 'kd-og-user';
const PASSWORD = 'SENTINEL-og-password-91c2';
const IPNS_ID = 'k51qzi5uqu5dogtestipnsid';
const IMAGE_DIR_CID = 'bafybeiogimagedirectorycid';
const SITE_CID = 'bafybeiogsitedirectorycid';
/** Minimal PNG header (signature + IHDR) declaring `width` x `height`. */
function pngHeader(width: number, height: number): Buffer {
  const png = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(png, 0);
  png.writeUInt32BE(13, 8);
  png.write('IHDR', 12, 'ascii');
  png.writeUInt32BE(width, 16);
  png.writeUInt32BE(height, 20);
  return png;
}
// A Retina capture of the 1200x630 viewport.
const PNG = pngHeader(2400, 1260);

const PAGE = [
  '<!doctype html><html><head>',
  '<title>Clinic &amp; Co — intake</title>',
  '<meta name="description" content="Book a visit in two steps.">',
  '<meta property="og:image" content="https://old.example/stale.png">',
  '<meta name="viewport" content="width=device-width">',
  '</head><body><h1>Intake</h1><p>Body text.</p></body></html>',
].join('\n');

interface AddCall { files: Array<{ name: string; text: string }> }

interface FakeNode {
  fetchImpl: typeof fetch;
  adds: AddCall[];
  calls: string[];
}

/** Kubo RPC double over `fetchImpl`; `publishDelayMs` holds name/publish headers back. */
function fakeNode({ publishDelayMs = 0 }: { publishDelayMs?: number } = {}): FakeNode {
  const adds: AddCall[] = [];
  const calls: string[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = new URL(String(input));
    const op = url.pathname.replace(/^\/api\/v0\//, '');
    calls.push(op);
    if (op === 'add') {
      const form = init?.body as FormData;
      const files: AddCall['files'] = [];
      for (const value of form.getAll('file')) {
        const file = value as File;
        files.push({ name: file.name, text: await file.text() });
      }
      adds.push({ files });
      const root = adds.length === 1 && files.some((f) => f.name === `site/${OG_IMAGE_FILE}`) ? IMAGE_DIR_CID : SITE_CID;
      return new Response(files.map((f) => JSON.stringify({ Name: f.name, Hash: f.name === 'site' ? root : 'bafkleaf' })).join('\n'));
    }
    if (op === 'key/list') return Response.json({ Keys: [{ Name: 'kd-p-og', Id: IPNS_ID }] });
    if (op === 'name/publish') {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, publishDelayMs);
        init?.signal?.addEventListener('abort', () => {
          clearTimeout(timer);
          reject(new DOMException('aborted', 'AbortError'));
        });
      });
      return Response.json({ Name: IPNS_ID, Value: `/ipfs/${SITE_CID}` });
    }
    return new Response('unexpected', { status: 500 });
  }) as typeof fetch;
  return { fetchImpl, adds, calls };
}

let gateway: http.Server;
let gatewayUrl: string;

beforeAll(async () => {
  gateway = http.createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/html' });
    res.end('<!doctype html>');
  });
  await new Promise<void>((resolve) => gateway.listen(0, '127.0.0.1', () => resolve()));
  const address = gateway.address();
  gatewayUrl = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => gateway.close(() => resolve()));
});

function config(): IpfsDeployConfig {
  return { rpcUrl: 'https://node.example', username: USER, password: PASSWORD, gatewayUrl, ipnsDefault: false };
}

function siteFiles(): IpfsDeployFile[] {
  return [
    { file: 'index.html', data: PAGE, contentType: 'text/html' },
    { file: 'app.css', data: 'body{color:red}', contentType: 'text/css' },
  ];
}

describe('ipfs-kubo · IPNS publish waits for the call budget, not the 30 s header window', () => {
  it('publishes IPNS when the node answers name/publish after the header window', async () => {
    const node = fakeNode({ publishDelayMs: 300 });
    const result = await deployToIpfs({
      config: config(), files: siteFiles(), projectId: 'p-og', ipns: true, fetchImpl: node.fetchImpl,
      timeouts: { responseMs: 50, addTotalMs: 5_000, callTotalMs: 3_000 },
    });
    expect(result.providerMetadata.ipnsError).toBeUndefined();
    expect(result.providerMetadata.ipnsName).toBe(IPNS_ID);
    expect(result.providerMetadata.ipnsUrl).toBe(`${gatewayUrl}/ipns/${IPNS_ID}/`);
  });

  it('negative control: a publish slower than the call budget is reported as ipnsError, site kept', async () => {
    const node = fakeNode({ publishDelayMs: 2_000 });
    const result = await deployToIpfs({
      config: config(), files: siteFiles(), projectId: 'p-og', ipns: true, fetchImpl: node.fetchImpl,
      timeouts: { responseMs: 50, addTotalMs: 5_000, callTotalMs: 400 },
    });
    expect(result.providerMetadata.cid).toBe(SITE_CID);
    expect(result.providerMetadata.ipnsError).toContain('400 ms');
    expect(result.providerMetadata.ipnsName).toBeUndefined();
  });
});

describe('ipfs-kubo · OpenGraph link preview', () => {
  it('uploads the preview image first, then the site whose root page links it', async () => {
    const node = fakeNode();
    const rendered: string[] = [];
    const result = await deployToIpfs({
      config: config(), files: siteFiles(), projectId: 'p-og', ipns: true, openGraph: true, fetchImpl: node.fetchImpl,
      renderOgImage: async (html, files) => {
        rendered.push(html);
        expect(files.map((f) => f.file)).toContain('app.css');
        return PNG;
      },
    });
    // The capture saw the page as authored, before any tag was rewritten.
    expect(rendered).toEqual([PAGE]);
    expect(node.calls).toEqual(['key/list', 'add', 'add', 'name/publish']);
    const [imageAdd, siteAdd] = node.adds;
    expect(imageAdd!.files.map((f) => f.name)).toEqual(['site', `site/${OG_IMAGE_FILE}`]);
    const imageUrl = `${gatewayUrl}/ipfs/${IMAGE_DIR_CID}/${OG_IMAGE_FILE}`;
    expect(result.providerMetadata.ogImageUrl).toBe(imageUrl);
    expect(result.providerMetadata.ogImageError).toBeUndefined();
    const index = siteAdd!.files.find((f) => f.name === 'site/index.html')!.text;
    expect(index).toContain(`<meta property="og:image" content="${imageUrl}">`);
    expect(index).toContain(`<meta property="og:url" content="${gatewayUrl}/ipns/${IPNS_ID}/">`);
    expect(index).toContain('<meta property="og:title" content="Clinic &amp; Co — intake">');
    expect(index).toContain('<meta property="og:description" content="Book a visit in two steps.">');
    expect(index).toContain('<meta name="twitter:card" content="summary_large_image">');
    // The declared size is the uploaded image's real size, not the viewport.
    expect(index).toContain('<meta property="og:image:width" content="2400">');
    expect(index).toContain('<meta property="og:image:height" content="1260">');
    expect(index).not.toContain('old.example/stale.png');
    expect(index).toContain('<meta name="viewport" content="width=device-width">');
    // Other files are uploaded byte-identical.
    expect(siteAdd!.files.find((f) => f.name === 'site/app.css')!.text).toBe('body{color:red}');
    expect(result.providerMetadata.cid).toBe(SITE_CID);
    expect(JSON.stringify(node.adds)).not.toContain(PASSWORD);
  });

  it('without a renderer (hosted web) publishes text tags only and says why', async () => {
    const node = fakeNode();
    const result = await deployToIpfs({
      config: config(), files: siteFiles(), projectId: 'p-og', ipns: false, openGraph: true,
      renderOgImage: null, fetchImpl: node.fetchImpl,
    });
    expect(node.calls).toEqual(['add']);
    const index = node.adds[0]!.files.find((f) => f.name === 'site/index.html')!.text;
    expect(index).toContain('<meta property="og:title" content="Clinic &amp; Co — intake">');
    expect(index).not.toContain('og:image');
    expect(index).toContain('<meta name="twitter:card" content="summary">');
    expect(result.providerMetadata.ogImageUrl).toBeUndefined();
    expect(result.providerMetadata.ogImageError).toContain('desktop app');
  });

  it('a failed capture keeps the deploy and reports ogImageError', async () => {
    const node = fakeNode();
    const result = await deployToIpfs({
      config: config(), files: siteFiles(), projectId: 'p-og', ipns: false, openGraph: true, fetchImpl: node.fetchImpl,
      renderOgImage: async () => { throw new Error('render_timeout'); },
    });
    expect(result.providerMetadata.cid).toBe(SITE_CID);
    expect(result.providerMetadata.ogImageError).toContain('render_timeout');
    expect(node.adds).toHaveLength(1);
  });

  it('a renderer result that is not a PNG is reported, and no image is uploaded', async () => {
    const node = fakeNode();
    const result = await deployToIpfs({
      config: config(), files: siteFiles(), projectId: 'p-og', ipns: false, openGraph: true, fetchImpl: node.fetchImpl,
      renderOgImage: async () => Buffer.from('<html>not an image</html>'),
    });
    expect(node.adds).toHaveLength(1);
    expect(result.providerMetadata.ogImageUrl).toBeUndefined();
    expect(result.providerMetadata.ogImageError).toContain('did not return a PNG');
    expect(node.adds[0]!.files.find((f) => f.name === 'site/index.html')!.text).not.toContain('og:image');
  });

  it('negative control: with the option off the page is uploaded unchanged and nothing is rendered', async () => {
    const node = fakeNode();
    let renders = 0;
    const result = await deployToIpfs({
      config: config(), files: siteFiles(), projectId: 'p-og', ipns: false, fetchImpl: node.fetchImpl,
      renderOgImage: async () => { renders += 1; return PNG; },
    });
    expect(renders).toBe(0);
    expect(node.adds).toHaveLength(1);
    expect(node.adds[0]!.files.find((f) => f.name === 'site/index.html')!.text).toBe(PAGE);
    expect(result.providerMetadata.ogImageUrl).toBeUndefined();
    expect(result.providerMetadata.ogImageError).toBeUndefined();
  });
});

describe('ipfs-kubo · OpenGraph tag writing', () => {
  it('prefers author og:title, then <title>, then <h1>', () => {
    expect(extractPageMeta('<meta property="og:title" content="Own"><title>T</title>').title).toBe('Own');
    expect(extractPageMeta('<title> A &amp; B </title><h1>H</h1>').title).toBe('A & B');
    expect(extractPageMeta('<body><h1>Only <em>heading</em></h1></body>').title).toBe('Only heading');
    expect(extractPageMeta('<body></body>').title).toBe('KnowDesign prototype');
  });

  it('escapes attribute values and does not duplicate managed tags', () => {
    const once = injectOpenGraph('<html><head></head><body></body></html>', {
      title: 'Say "hi" <now>', imageUrl: 'https://gw.example/ipfs/bafy/og-image.png',
    });
    expect(once).toContain('content="Say &quot;hi&quot; &lt;now&gt;"');
    const twice = injectOpenGraph(once, { title: 'Second', imageUrl: 'https://gw.example/ipfs/bafy2/og-image.png' });
    expect(twice.match(/property="og:image"/g)).toHaveLength(1);
    expect(twice.match(/property="og:title"/g)).toHaveLength(1);
    expect(twice).toContain('bafy2');
  });

  it('creates a head when the page has none', () => {
    expect(injectOpenGraph('<p>bare</p>', { title: 'Bare' })).toMatch(/^<head>\n {2}<meta property="og:type"/);
    expect(injectOpenGraph('<html><body></body></html>', { title: 'X' })).toMatch(/<html>\n<head>\n/);
  });
});
