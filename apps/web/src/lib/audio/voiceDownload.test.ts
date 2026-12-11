// @vitest-environment node
import 'fake-indexeddb/auto';
import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AudioPack } from '@bc/shared';
import { AppDb } from '../db';
import { installBundled, resetBundledStatus } from '../packs/bundled';
import { hasClip } from './clips';
import { downloadableVoice, downloadVoice, getVoiceState, resetVoiceDownload, subscribeVoice } from './voiceDownload';

const ID = 'audio.oraciones.prueba';
const packSintetico = (voz: string, label: string): AudioPack => ({
  format: 1,
  kind: 'audio',
  id: `audio.oraciones.${voz}`,
  version: '1',
  meta: {
    title: `Voz ${label}`, authority: 'devotional', language: 'es', voice: { id: voz, label, description: 'Voz de prueba' },
    forPack: 'prayers.es', generator: 'prueba',
    source: { name: 'Prueba', license: 'CC BY-SA 4.0', provenanceUrl: 'https://example.org', retrievedAt: '2026-01-01T00:00:00Z' },
  },
  clips: [
    { key: 'prayer:gloria', mime: 'audio/ogg', data: Buffer.from('OggS-falso').toString('base64'), seconds: 3.2, textSha256: 'abc' },
    { key: 'prayer:senal-de-la-cruz', mime: 'audio/ogg', data: Buffer.from('OggS-otro').toString('base64'), seconds: 4 },
  ],
});
const pack = packSintetico('prueba', 'Prueba');
const gz = gzipSync(Buffer.from(JSON.stringify(pack)));
const item = { id: ID, kind: 'audio', group: 'voice', title: 'Voz', version: '1', file: `${ID}.pack`, bytes: gz.length, sha256: createHash('sha256').update(gz).digest('hex'), keys: ['prayer:gloria'] };
const net = (data: Buffer = gz) => vi.fn(async (u: unknown) => new Response(String(u).endsWith('bundled.json') ? JSON.stringify({ format: 1, packs: [item] }) : new Uint8Array(data))) as unknown as typeof fetch;

let n = 0;
let db: AppDb;
beforeEach(() => {
  db = new AppDb(`test-voice-${n++}`);
  resetVoiceDownload();
  resetBundledStatus();
});

describe('voz bajo demanda', () => {
  it('en la web, abrir la app no descarga la voz; en Android sí se instala', async () => {
    const f = net();
    await installBundled({ db, fetcher: f, voiceOnDemand: true });
    expect(f).toHaveBeenCalledTimes(1); // solo el manifiesto
    expect(await hasClip(ID, 'prayer:gloria', db)).toBe(false);
    await installBundled({ db, fetcher: net(), voiceOnDemand: false });
    expect(await hasClip(ID, 'prayer:gloria', db)).toBe(true);
  });
  it('se ofrece con sus claves, se descarga con avance y deja de ofrecerse', async () => {
    const f = net();
    const v = await downloadableVoice(ID, db, f);
    expect(v?.keys).toEqual(['prayer:gloria']);
    const seen: number[] = [];
    const off = subscribeVoice(() => seen.push(getVoiceState().progress));
    expect(await downloadVoice(v!, db, f)).toBe(true);
    off();
    expect([...seen].sort((a, b) => a - b)).toEqual(seen);
    expect(await hasClip(ID, 'prayer:gloria', db)).toBe(true);
    expect(await downloadableVoice(ID, db, f)).toBeNull();
  });
  it('sin red o con un archivo alterado: error, nada instalado y se puede reintentar', async () => {
    expect(await downloadVoice(item, db, (async () => { throw new TypeError('sin red'); }) as typeof fetch)).toBe(false);
    expect(getVoiceState().phase).toBe('error');
    expect(await downloadVoice(item, db, net(Buffer.from('otra cosa')))).toBe(false);
    expect(await hasClip(ID, 'prayer:gloria', db)).toBe(false);
    expect(await downloadVoice(item, db, net())).toBe(true);
    expect(getVoiceState().phase).toBe('idle');
  });
  it('sin voz elegida o sin manifiesto no se ofrece nada', async () => {
    expect(await downloadableVoice(null, db, net())).toBeNull();
    expect(await downloadableVoice(ID, db, (async () => new Response('', { status: 404 })) as typeof fetch)).toBeNull();
  });
});
