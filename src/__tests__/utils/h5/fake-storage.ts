import { vi } from 'vitest';

type TRange = { start: number; end: number };

export const ASSET_URL = 'https://entitycore.test/circuit/1/assets/2/download?asset_path=nodes.h5';
export const TOKEN = 'Bearer token';

const CHUNK_BYTES = 64 * 1024;

function rangeOf(header: string | null | undefined, size: number): TRange | null {
  const range = /^bytes=(\d+)-(\d*)$/.exec(header ?? '');
  if (!range) return null;
  return { start: Number(range[1]), end: range[2] ? Number(range[2]) + 1 : size };
}

function streamOf(
  bytes: Uint8Array,
  signal?: AbortSignal | null,
  chunkEveryMs = 0
): ReadableStream<Uint8Array> {
  let at = 0;
  return new ReadableStream<Uint8Array>({
    start(controller) {
      signal?.addEventListener('abort', () => {
        try {
          controller.error(signal.reason);
        } catch {
          at = bytes.byteLength;
        }
      });
    },
    async pull(controller) {
      if (at >= bytes.byteLength) {
        controller.close();
        return;
      }
      if (chunkEveryMs) await new Promise((resolve) => setTimeout(resolve, chunkEveryMs));
      if (signal?.aborted) return;
      controller.enqueue(bytes.slice(at, at + CHUNK_BYTES));
      at += CHUNK_BYTES;
    },
  });
}

export class FakeStorage {
  readonly bytes: Uint8Array;
  readonly parts: TRange[] = [];
  readonly partsNow: TRange[] = [];
  readonly limitsNow: number[] = [];
  openings = 0;
  downloads = 0;
  links = 0;
  takesRanges = true;
  tellsLength = true;
  cutAfter = Number.POSITIVE_INFINITY;
  chunkEveryMs = 0;
  linksEnded = 0;
  fail: (range: TRange) => number | null = () => null;
  gate: Promise<void> = Promise.resolve();

  constructor(bytes: Uint8Array) {
    this.bytes = bytes;
    const storage = this;
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) =>
      this.fetch(String(input), init)
    );
    vi.stubGlobal(
      'XMLHttpRequest',
      class {
        status = 0;
        response: ArrayBuffer | null = null;
        responseType = '';
        timeout = 0;
        private url = '';
        private headers = new Headers();

        open(_method: string, url: string, async: boolean) {
          if (async) throw new Error('only synchronous requests are expected');
          this.url = url;
        }

        setRequestHeader(name: string, value: string) {
          this.headers.set(name, value);
        }

        send() {
          const range = rangeOf(this.headers.get('range'), storage.bytes.byteLength);
          if (!range || !storage.takesRanges) throw new DOMException('failed', 'NetworkError');
          storage.partsNow.push(range);
          storage.limitsNow.push(this.timeout);
          this.status = storage.statusOf(this.url, range);
          this.response = this.status === 206 ? storage.slice(range).buffer : new ArrayBuffer(0);
        }
      }
    );
  }

  get request() {
    return { url: ASSET_URL, headers: { Authorization: TOKEN } };
  }

  get requests(): number {
    return this.links + this.parts.length + this.partsNow.length;
  }

  slice({ start, end }: TRange): Uint8Array<ArrayBuffer> {
    return this.bytes.slice(start, Math.min(end, this.bytes.byteLength));
  }

  private statusOf(url: string, range: TRange): number {
    if (Number(new URL(url).searchParams.get('signature')) <= this.linksEnded) return 403;
    return this.fail(range) ?? 206;
  }

  private async fetch(url: string, init?: RequestInit): Promise<Response> {
    init?.signal?.throwIfAborted();
    const headers = new Headers(init?.headers);
    const range = rangeOf(headers.get('range'), this.bytes.byteLength);
    if (url === ASSET_URL) {
      if (headers.get('authorization') !== TOKEN) return new Response('', { status: 401 });
      if (range && !this.takesRanges) throw new TypeError('Failed to fetch');
      this.links += 1;
      if (!range) this.downloads += 1;
      const body = range ? this.slice(range) : this.bytes;
      const response = new Response(streamOf(body, init?.signal, this.chunkEveryMs), {
        status: range ? 206 : 200,
        headers: { 'content-length': String(body.byteLength) },
      });
      return Object.defineProperties(response, {
        url: { value: `https://storage.test/nodes.h5?signature=${this.links}` },
        redirected: { value: true },
      });
    }
    if (!range || !this.takesRanges) throw new TypeError('Failed to fetch');
    if (range.end === 1) {
      this.openings += 1;
      return new Response(this.slice(range), { status: 206 });
    }
    this.parts.push(range);
    await this.gate;
    init?.signal?.throwIfAborted();
    const status = this.statusOf(url, range);
    if (status !== 206) return new Response('', { status });
    const asked = this.slice(range);
    const sent = asked.subarray(0, this.cutAfter);
    return new Response(streamOf(sent, init?.signal, this.chunkEveryMs), {
      status,
      headers: this.tellsLength ? { 'content-length': String(asked.byteLength) } : {},
    });
  }
}
