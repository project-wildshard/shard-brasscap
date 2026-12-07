// WASM-HOST H13: the gate and the sand ring run on ABI v2's numeric frame. Each is built as the build builds it
// (generators/scripts.ts), runs through the engine's own ScriptHost and makes exactly what its ABI v0 build made from the
// same calls: the gate's shared writes across a checkpoint and restore, the sand ring's particle ops. V0_RECORDED keeps
// what the v0 builds made, so the proof outlived the engine's ABI v0 host and, at WASM-HOST H26, the sdk's v0 compiler.
// oxlint-disable-next-line import/no-nodejs-modules -- node:test runs this beside the other sim tests.
import { test } from 'node:test';
// oxlint-disable-next-line import/no-nodejs-modules -- Plain assertions, no test framework dependency.
import assert from 'node:assert/strict';
// oxlint-disable-next-line import/no-nodejs-modules -- The test reads the authored sources and the built product.
import { existsSync, readFileSync } from 'node:fs';
// oxlint-disable-next-line import/no-nodejs-modules -- A run's record is its sha256.
import { createHash } from 'node:crypto';
import { compileNumericScriptV2 } from '@wildshard/sdk/numericScriptV2';
import { ScriptHost } from '@wildshard/sdk/internal/engine/script/host';
import { compileBrasscapScript, SCRIPTS } from '../src/generators/scripts.ts';

/** sha256 of what each ABI v0 build made from the drives below, recorded before the engine stopped running ABI v0. */
const V0_RECORDED = {
  gate: '4d96e64a286cb9a364269ee695a0cd25a9665375673f4b7238c450a61a23d13b',
  sand: 'f7131ec9949b3f1b1d8df07b6245276db618216c41dc0af4c798af43d47a54ba',
} as const;

const recorded = (value: unknown): string => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const source = (path: string): string => readFileSync(new URL(path, import.meta.url), 'utf8');
const v2 = (path: string): Promise<Uint8Array> => compileBrasscapScript({ compileNumericScript: compileNumericScriptV2 }, source(path));
const exportsOf = (bytes: Uint8Array): string[] => WebAssembly.Module.exports(new WebAssembly.Module(Uint8Array.from(bytes))).map(row => row.name);

interface Effect { op: number; a: number; b: number; c: number; d: number }
/** The host's world, reduced to what a numeric call asks of it: one callable entity, every effect committed as it is. */
function world() {
  return { callable: () => true, contentHandle: (handle: number) => handle, entity: () => undefined, freeze: () => undefined, actor: () => undefined,
    prepare: (_effects: readonly Effect[]) => ({ commit: () => undefined, spawns: 0, events: [] }) };
}
function host(query: (kind: number) => readonly number[] = () => []): ScriptHost {
  return new ScriptHost({ world: world() as unknown as ConstructorParameters<typeof ScriptHost>[0]['world'], query });
}
const plain = (effects: readonly Effect[]): number[][] => effects.map(row => [row.op, row.a, row.b, row.c, row.d]);

/** The gate on the server lane: 160 calls with the quest's 301 every 37th tick and the lever's 302 every 23rd, field 101
 *  fed back from its own writes, a checkpoint at 2, before either fires, and a restore at 110: the gate and the latch come back shut and fire again. */
function driveGate(bytes: Uint8Array): { open: number; side: number; writes: (number[] | string)[] } {
  const lane = host(), writes: (number[] | string)[] = [];
  lane.install('gate', bytes);
  let open = 0, side = 0, saved: ReturnType<ScriptHost['checkpoint']> | undefined, savedFields = [0, 0];
  for (let tick = 0; tick < 160; tick++) {
    lane.beginTick(tick);
    const events = [...(tick % 37 === 5 ? [301, 1, 0, 0, 0, 0] : []), ...(tick % 23 === 3 ? [302, 1, 0, 0, 0, 0] : [])];
    const call = lane.call('gate', 1, [tick, 1 / 30, 0, 1, 0, 0, 2, 0, open, side], events);
    if (!call.ok) throw new Error(`gate trapped at ${String(tick)}: ${call.reason ?? ''}`);
    for (const effect of call.effects) { if (effect.a === 101) open = effect.b; if (effect.a === 102) side = effect.b; }
    writes.push(...plain(call.effects));
    if (tick === 2) { saved = lane.checkpoint(); savedFields = [open, side]; writes.push('saved'); }
    // a restored room: the host's state and the world's fields both go back to the save
    if (tick === 110 && saved !== undefined) { lane.restoreState(saved); open = savedFields[0] ?? 0; side = savedFields[1] ?? 0; writes.push('restored'); }
  }
  return { open, side, writes };
}

/** The sand ring on the page's lane: three anchors (one, two and four emitters) over 120 steps, the tell field on for 10
 *  ticks of every 25, and a fourth whose read is not copied yet (readCount 0). */
function driveSand(bytes: Uint8Array): number[][][] {
  const anchors = [{ entity: 1, parameters: [1, 1, 1], reads: 1 }, { entity: 2, parameters: [2, 0.5, 3], reads: 1 }, { entity: 3, parameters: [4, 2, 5], reads: 1 },
    { entity: 4, parameters: [1, 1, 9], reads: 0 }];
  let asking = 1;
  const lane = host(kind => kind === 410 ? anchors.find(row => row.entity === asking)?.parameters ?? [] : []), out: number[][][] = [];
  lane.install('sand', bytes);
  for (let tick = 0; tick < 120; tick += 2) {
    lane.beginTick(tick);
    for (const anchor of anchors) {
      asking = anchor.entity;
      const tell = tick % 25 < 10 ? 1 : 0;
      const call = lane.call('sand', anchor.entity, [tick, 2 / 60, 0, anchor.entity, 2, 0.2, -96.6, anchor.reads, tell]);
      if (!call.ok) throw new Error(`sand ring trapped at ${String(tick)}: ${call.reason ?? ''}`);
      out.push(plain(call.effects));
    }
  }
  return out;
}

test('the gate and the sand ring build as ABI v2 numeric modules from their sources', async () => {
  for (const row of SCRIPTS) {
    const exported = exportsOf(await v2(`../src/${row.source}`));
    assert.ok(exported.includes('ws_step') && !exported.includes('on_tick'), `${row.id} is ABI v2`);
  }
});

test('the gate on ABI v2 writes what its ABI v0 build wrote, across a checkpoint and restore', async () => {
  const modern = driveGate(await v2('../src/sources/gate.as'));
  assert.deepEqual([modern.open, modern.side], [1, 1]);
  assert.ok(modern.writes.filter(row => Array.isArray(row) && row[1] === 102).length === 2, 'the side door latches once, and again after the restore');
  assert.equal(recorded(modern), V0_RECORDED.gate);
});

test('the sand ring on ABI v2 draws what its ABI v0 build drew', async () => {
  const modern = driveSand(await v2('../src/sources/sand.as'));
  assert.ok(modern.some(row => row.length === 4) && modern.some(row => row.length === 0));
  assert.equal(recorded(modern), V0_RECORDED.sand);
});

test('the built product ships the scripts the sources build, each declared in sim/modules', async () => {
  const built = new URL('../out/brasscap-mesa/sections/sim/modules.json', import.meta.url);
  if (!existsSync(built)) throw new Error('No built product: run pnpm check:shard first');
  const rows = JSON.parse(readFileSync(built, 'utf8')) as { id: string; module: string; abi: number; side: string; lane: string }[];
  const hashes = await Promise.all(SCRIPTS.map(async row => createHash('sha256').update(await v2(`../src/${row.source}`)).digest('hex')));
  assert.deepEqual(rows.map(row => [row.id, row.module, row.abi, row.side, row.lane]),
    SCRIPTS.map((row, i) => [row.id, `blobs/wasm/${hashes[i] ?? ''}.wasm`, 2, 'sim', 'sim']));
});
