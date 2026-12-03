// Takes the picture of a source for source cover (ADR-0050): a local file, an image URL, or the og:image (else twitter:image) of the page at the url of the source.
// This is the only place the CLI reaches the network for data. The edit itself (setCover) only writes what this returns

import fs from 'node:fs';
import path from 'node:path';
import { COVER_TYPES } from '../operations/sources';
import { fail } from '../runtime/errors';

const MAX = 10 * 1024 * 1024; // Larger pictures are refused; a thumbnail is made from it when building anyway
const HEADERS = { 'user-agent': 'Mozilla/5.0 (compatible; chiken)', accept: 'text/html,application/xhtml+xml,image/*;q=0.9,*/*;q=0.5' };
const EXT_OF_NAME: Record<string, string> = { jpg: 'jpg', jpeg: 'jpg', png: 'png', webp: 'webp', gif: 'gif', avif: 'avif' };

export interface CoverImage { data: Uint8Array; ext: string; from: string }

const extOfName = (name: string) => EXT_OF_NAME[path.extname(new URL(name, 'file:///').pathname).slice(1).toLowerCase()];

// The og:image (else twitter:image) of an HTML page, resolved against the page URL. The attributes can come in either order
export function metaImage(html: string, pageUrl: string): string | undefined {
  for (const key of ['og:image', 'og:image:url', 'twitter:image', 'twitter:image:src']) {
    for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
      const attr = (n: string) => new RegExp(`\\b${n}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i').exec(tag)?.slice(1).find((x) => x !== undefined);
      if ((attr('property') ?? attr('name'))?.toLowerCase() !== key) continue;
      const content = attr('content')?.trim().replace(/&amp;/g, '&');
      if (content) return new URL(content, pageUrl).href;
    }
  }
  return undefined;
}

async function get(url: string): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(url, { headers: HEADERS, redirect: 'follow', signal: AbortSignal.timeout(20_000) });
  } catch (err) {
    return fail(`could not reach ${url}: ${(err as Error).message}`);
  }
  if (!res.ok) fail(`${url} answered ${res.status}`);
  return res;
}

async function download(url: string): Promise<CoverImage> {
  const res = await get(url);
  const type = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  const ext = COVER_TYPES[type] ?? (type === '' || type === 'application/octet-stream' ? extOfName(url) : undefined);
  if (!ext) fail(`not a picture chiken keeps (${type || 'no content type'}): ${url}`);
  const data = new Uint8Array(await res.arrayBuffer());
  if (data.length > MAX) fail(`the picture is larger than ${MAX / 1024 / 1024} MB: ${url}`);
  return { data, ext, from: url };
}

// image: a file path or an image URL. Without it, the og:image of pageUrl
export async function takeCover(image: string | undefined, pageUrl: string | undefined): Promise<CoverImage> {
  if (image && !/^https?:\/\//i.test(image)) {
    const file = path.resolve(image);
    if (!fs.existsSync(file)) fail(`no such file: ${image}`);
    const ext = extOfName(file);
    if (!ext) fail(`a picture is one of ${Object.values(COVER_TYPES).join(', ')}: ${image}`);
    const data = new Uint8Array(fs.readFileSync(file));
    if (data.length > MAX) fail(`the picture is larger than ${MAX / 1024 / 1024} MB: ${image}`);
    return { data, ext, from: file };
  }
  if (image) return download(image);
  if (!pageUrl) return fail('the source has no url; pass the picture with --image <file or URL>');
  const res = await get(pageUrl);
  const type = res.headers.get('content-type') ?? '';
  if (/^image\//i.test(type)) return download(pageUrl);
  const found = metaImage(await res.text(), res.url || pageUrl);
  if (!found) return fail(`no og:image or twitter:image on ${pageUrl}; pass the picture with --image <file or URL>`);
  return download(found);
}
