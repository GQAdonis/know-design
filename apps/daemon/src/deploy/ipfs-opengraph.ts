// KnowDesign: OpenGraph link previews for IPFS deploys.
//
// When a deploy asks for a link preview, the daemon renders the site's root
// page to a 1200x630 PNG (through the desktop renderer), uploads that image to
// the same IPFS node first, then writes OpenGraph and Twitter card tags into
// the root page pointing at the image's absolute gateway URL, and only then
// uploads the site. The image has to be uploaded first: its URL must be
// absolute and content-addressed, and the site's own CID depends on the HTML
// that carries the URL.
//
// A preview that cannot be captured never fails the deploy. The page is still
// published with the text tags (title, description, URL), and the reason is
// reported as `ogImageError`.

import fs from 'node:fs/promises';

import {
  DESKTOP_ARTIFACT_CAPTURE_MODES,
  type DesktopExportArtifactInput,
  type DesktopExportArtifactResult,
} from '@open-design/sidecar-proto';

import {
  endOfTag,
  findRealElementRange,
  findRealTagEnd,
  findRealTagOffset,
  HTML_TAG_PATTERNS,
  prependAfterDoctype,
} from '@open-design/contracts/runtime/html-injection-points';

import { bundleStandaloneHtml, type StandaloneAssetHandle } from '../artifacts/standalone-html.js';
import type { IpfsDeployFile, IpfsOgImageRenderer } from './ipfs.js';

/** OpenGraph's recommended large-preview size. */
export const OG_IMAGE_WIDTH = 1200;
export const OG_IMAGE_HEIGHT = 630;
/** File name of the preview image inside its own uploaded directory. */
export const OG_IMAGE_FILE = 'og-image.png';
const ROOT_PAGE = 'index.html';
const DESCRIPTION_MAX_CHARS = 200;
const FALLBACK_TITLE = 'KnowDesign prototype';

/** Tags this module owns; existing copies are replaced, never duplicated. */
const MANAGED_META_KEYS = new Set([
  'og:type', 'og:title', 'og:description', 'og:url',
  'og:image', 'og:image:secure_url', 'og:image:type', 'og:image:width', 'og:image:height', 'og:image:alt',
  'twitter:card', 'twitter:title', 'twitter:description', 'twitter:image', 'twitter:image:alt',
]);

export interface PageMeta {
  title: string;
  description?: string | undefined;
}

export interface OpenGraphTags extends PageMeta {
  imageUrl?: string | undefined;
  /** Pixel size of the image as uploaded; defaults to the requested 1200x630. */
  imageWidth?: number | undefined;
  imageHeight?: number | undefined;
  pageUrl?: string | undefined;
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/**
 * Pixel size of a PNG, read from its IHDR chunk. The renderer captures at the
 * display's device scale (a Retina Mac yields 2400x1260 for a 1200x630
 * viewport), so the tags must declare what was actually uploaded.
 */
export function pngSize(png: Uint8Array): { width: number; height: number } {
  const isPng = png.byteLength >= 24
    && PNG_SIGNATURE.every((byte, i) => png[i] === byte)
    && String.fromCharCode(png[12]!, png[13]!, png[14]!, png[15]!) === 'IHDR';
  if (!isPng) throw new Error('The renderer did not return a PNG image.');
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (!width || !height) throw new Error('The rendered PNG has no size.');
  return { width, height };
}

export interface PreparedOpenGraph {
  files: IpfsDeployFile[];
  imageUrl?: string;
  error?: string;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, ref: string) => {
    if (ref[0] === '#') {
      const code = ref[1] === 'x' || ref[1] === 'X' ? parseInt(ref.slice(2), 16) : parseInt(ref.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[ref.toLowerCase()] ?? whole;
  });
}

function escapeAttribute(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function collapse(text: string): string {
  return decodeEntities(text.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}

function metaKeyOf(tag: string): string | null {
  const match = /\b(?:property|name)\s*=\s*(["'])(.*?)\1/i.exec(tag);
  return match ? match[2]!.trim().toLowerCase() : null;
}

function metaContentOf(tag: string): string | null {
  const match = /\bcontent\s*=\s*(["'])([\s\S]*?)\1/i.exec(tag);
  return match ? decodeEntities(match[2]!).trim() : null;
}

const META_OPEN = /<meta(?=[\t\n\f\r />])/i;
const H1_OPEN = /<h1(?=[\t\n\f\r />])/i;
const P_OPEN = /<p(?=[\t\n\f\r />])/i;

interface TagRange { start: number; end: number; tag: string }

/**
 * Every real `<meta>` tag, located structurally: a `<meta …>` written inside
 * a script string, a comment or an attribute is content and is skipped. Found
 * tags are blanked with same-length spaces in a working copy so the next
 * search continues past them with offsets still aligned to `html`.
 */
function realMetaTags(html: string): TagRange[] {
  const tags: TagRange[] = [];
  let work = html;
  for (;;) {
    const start = findRealTagOffset(work, META_OPEN);
    if (start < 0) return tags;
    const close = endOfTag(work, start);
    if (close < 0) return tags;
    tags.push({ start, end: close + 1, tag: html.slice(start, close + 1) });
    work = work.slice(0, start) + ' '.repeat(close + 1 - start) + work.slice(close + 1);
  }
}

function findMeta(html: string, key: string): string | null {
  for (const { tag } of realMetaTags(html)) {
    if (metaKeyOf(tag) === key) {
      const content = metaContentOf(tag);
      if (content) return content;
    }
  }
  return null;
}

function elementText(html: string, pattern: RegExp, tagName: string): string {
  const range = findRealElementRange(html, pattern, tagName);
  return range ? collapse(html.slice(range.contentStart, range.contentEnd)) : '';
}

/** Title and description a preview should show, preferring what the author wrote. */
export function extractPageMeta(html: string): PageMeta {
  const title = findMeta(html, 'og:title')
    || elementText(html, HTML_TAG_PATTERNS.titleOpen, 'title')
    || elementText(html, H1_OPEN, 'h1')
    || FALLBACK_TITLE;
  const description = findMeta(html, 'og:description')
    || findMeta(html, 'description')
    || elementText(html, P_OPEN, 'p');
  return {
    title: truncate(title, DESCRIPTION_MAX_CHARS),
    ...(description ? { description: truncate(description, DESCRIPTION_MAX_CHARS) } : {}),
  };
}

function metaTag(attribute: 'property' | 'name', key: string, content: string): string {
  return `<meta ${attribute}="${key}" content="${escapeAttribute(content)}">`;
}

function withoutManagedMeta(html: string): string {
  let next = html;
  // Right to left, so earlier offsets stay valid while later tags are cut.
  for (const { start, end, tag } of realMetaTags(html).reverse()) {
    const key = metaKeyOf(tag);
    if (key && MANAGED_META_KEYS.has(key)) next = next.slice(0, start) + next.slice(end);
  }
  return next;
}

/**
 * Returns the page with its OpenGraph and Twitter card tags replaced by
 * `tags`. Tags this module does not manage are left untouched. The insertion
 * point is a real `</head>` (or `<head>`/`<html>`), found structurally so a
 * prototype that writes those tags into a script string is not spliced into.
 */
export function injectOpenGraph(html: string, tags: OpenGraphTags): string {
  const page = withoutManagedMeta(html);
  const lines = [
    metaTag('property', 'og:type', 'website'),
    metaTag('property', 'og:title', tags.title),
  ];
  if (tags.description) lines.push(metaTag('property', 'og:description', tags.description));
  if (tags.pageUrl) lines.push(metaTag('property', 'og:url', tags.pageUrl));
  if (tags.imageUrl) {
    lines.push(
      metaTag('property', 'og:image', tags.imageUrl),
      metaTag('property', 'og:image:secure_url', tags.imageUrl),
      metaTag('property', 'og:image:type', 'image/png'),
      metaTag('property', 'og:image:width', String(tags.imageWidth ?? OG_IMAGE_WIDTH)),
      metaTag('property', 'og:image:height', String(tags.imageHeight ?? OG_IMAGE_HEIGHT)),
      metaTag('property', 'og:image:alt', tags.title),
    );
  }
  lines.push(
    metaTag('name', 'twitter:card', tags.imageUrl ? 'summary_large_image' : 'summary'),
    metaTag('name', 'twitter:title', tags.title),
  );
  if (tags.description) lines.push(metaTag('name', 'twitter:description', tags.description));
  if (tags.imageUrl) {
    lines.push(metaTag('name', 'twitter:image', tags.imageUrl), metaTag('name', 'twitter:image:alt', tags.title));
  }
  const block = lines.map((line) => `  ${line}`).join('\n');

  const headClose = findRealTagOffset(page, HTML_TAG_PATTERNS.headClose);
  if (headClose >= 0) return `${page.slice(0, headClose)}${block}\n${page.slice(headClose)}`;
  const headOpenEnd = findRealTagEnd(page, HTML_TAG_PATTERNS.headOpen);
  if (headOpenEnd >= 0) return `${page.slice(0, headOpenEnd)}\n${block}${page.slice(headOpenEnd)}`;
  const htmlOpenEnd = findRealTagEnd(page, HTML_TAG_PATTERNS.htmlOpen);
  if (htmlOpenEnd >= 0) {
    return `${page.slice(0, htmlOpenEnd)}\n<head>\n${block}\n</head>${page.slice(htmlOpenEnd)}`;
  }
  return prependAfterDoctype(page, `<head>\n${block}\n</head>\n`);
}

function fileText(file: IpfsDeployFile): string {
  return typeof file.data === 'string' ? file.data : Buffer.from(file.data).toString('utf8');
}

function errorMessage(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

/**
 * Captures and uploads the preview image, then returns the site files with
 * the root page's OpenGraph tags written. Never throws for a capture or image
 * upload failure; that becomes `error` and the page keeps its text tags.
 */
export async function prepareOpenGraph({
  files,
  render,
  uploadImage,
  gatewayBase,
  pageUrl,
}: {
  files: readonly IpfsDeployFile[];
  render: IpfsOgImageRenderer | null | undefined;
  /** Uploads and pins a one-file directory; resolves the directory CID. */
  uploadImage: (image: IpfsDeployFile) => Promise<string>;
  gatewayBase: string;
  /** The page's stable public URL (its IPNS link) when one is known up front. */
  pageUrl?: string | undefined;
}): Promise<PreparedOpenGraph> {
  const index = files.find((entry) => entry.file === ROOT_PAGE);
  if (!index) {
    return { files: [...files], error: 'The site has no index.html to add a link preview to.' };
  }
  const html = fileText(index);
  let imageUrl: string | undefined;
  let imageSize: { width: number; height: number } | undefined;
  let error: string | undefined;
  if (!render) {
    error = 'Capturing a link preview image needs the KnowDesign desktop app. The page was published with preview text only.';
  } else {
    try {
      const png = await render(html, files);
      if (!png.byteLength) throw new Error('The page rendered to an empty image.');
      const size = pngSize(png);
      const cid = await uploadImage({ file: OG_IMAGE_FILE, data: png, contentType: 'image/png' });
      imageUrl = `${gatewayBase}/ipfs/${cid}/${OG_IMAGE_FILE}`;
      imageSize = size;
    } catch (err) {
      error = `The link preview image could not be created: ${errorMessage(err)}`;
    }
  }
  const nextHtml = injectOpenGraph(html, {
    ...extractPageMeta(html),
    imageUrl,
    imageWidth: imageSize?.width,
    imageHeight: imageSize?.height,
    pageUrl,
  });
  return {
    files: files.map((entry) => (entry === index ? { ...entry, data: nextHtml } : entry)),
    ...(imageUrl ? { imageUrl } : {}),
    ...(error ? { error } : {}),
  };
}

type DesktopArtifactExporter = (input: DesktopExportArtifactInput) => Promise<DesktopExportArtifactResult>;

/**
 * Renders the root page's first 1200x630 viewport through the desktop
 * shell's artifact exporter, the same renderer as chat-card covers. Assets
 * are inlined from the deploy file set, so the capture shows exactly the
 * bytes being published.
 */
export function createIpfsOgImageRenderer(exporter: DesktopArtifactExporter): IpfsOgImageRenderer {
  return async (indexHtml, files) => {
    const byPath = new Map(files.map((entry) => [entry.file, entry]));
    const readAsset = async (projectPath: string): Promise<StandaloneAssetHandle | null> => {
      const entry = byPath.get(projectPath.replace(/^\/+/, ''));
      if (!entry) return null;
      const buffer = typeof entry.data === 'string' ? Buffer.from(entry.data, 'utf8') : Buffer.from(entry.data);
      return { buffer, mime: entry.contentType ?? 'application/octet-stream', size: buffer.byteLength };
    };
    const bundled = await bundleStandaloneHtml({ entryPath: ROOT_PAGE, html: indexHtml, readAsset });
    const result = await exporter({
      captureMode: DESKTOP_ARTIFACT_CAPTURE_MODES.FIRST_VIEWPORT_THUMBNAIL,
      deck: false,
      format: 'image',
      imageFormat: 'png',
      html: bundled.html,
      title: 'og-image',
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
    });
    if (!result.ok || !result.path) {
      throw new Error(result.error || 'The desktop renderer returned no image.');
    }
    try {
      return await fs.readFile(result.path);
    } finally {
      await fs.rm(result.path, { force: true });
    }
  };
}
