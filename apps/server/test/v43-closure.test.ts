import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createServerApp } from '../src/app.js';

let srv: Awaited<ReturnType<typeof createServerApp>>;
let lot: string, station: string;
const root = '/api/flagships';
const session = (id: string) => root + '/sessions/' + id;
const post = (url: string, payload: object = {}) => srv.app.inject({ method: 'POST', url, payload });
const act = (id: string, payload: object, path = id === lot ? 'thirteenth-lot' : 'platform-four') =>
  post([root, path, id, 'action'].join('/'), payload);
beforeEach(async () => {
  srv = await createServerApp({ dbPath: ':memory:' });
  lot = (await post(root + '/module_thirteenth_lot/sessions')).json().sessionId;
  station = (await post(root + '/module_platform_four/sessions')).json().sessionId;
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await srv.app.close();
});

it('isolates both theaters and rejects invalid actions without advancing', async () => {
  expect((await act(lot, {}, 'platform-four')).statusCode).toBe(404);
  expect((await act(station, {}, 'thirteenth-lot')).statusCode).toBe(404);
  for (const input of [
    {type:'whisper',npcId:'clara',message:'x'.repeat(51200)},
    {type:'pawn_secret',secretText:'x'.repeat(51200)},
    {type:'bid',lotId:'bad',bid:1},
    ...[-1, 1.5, 6].map(bid => ({type:'bid',lotId:'lot_01',bid}))
  ]) expect((await act(lot,input)).statusCode).toBe(400);
  for (const input of [
    {type:'align_blueprint',overlayX:NaN}, {type:'adjust_exposure',delta:NaN},
    {type:'move',locationId:'bad'}, {type:'chat',message:'x'.repeat(51200)}
  ]) expect((await act(station,input)).statusCode).toBe(400);
  const locked = await act(station,{type:'move',locationId:'zero_pump_room'});
  expect(locked.json().detail.ok).toBe(false);
  expect(locked.json().state.currentLocation).toBe('train_car_04');
});

it('projects saved progress, forbids post-ending actions and 404s a second deletion', async () => {
  for (const id of [station, lot]) {
    const end = await act(id,{type:'trigger_ending',route:id===lot?'grey_escape':'eternal_tide'});
    expect(end.json().state.ending).toBeTruthy();
    expect((await act(id,{type:id===lot?'pawn_sanity':'investigate'})).statusCode).toBe(400);
    expect((await srv.app.inject(root)).json().sessions[0]).toMatchObject({sessionId:id,ended:true});
    for (const status of [200,404]) expect((await srv.app.inject({url:session(id),method:'DELETE'})).statusCode).toBe(status);
    expect((await srv.app.inject(session(id))).statusCode).toBe(404);
  }
});

it('withholds phonograph originals until lot 07, including reads from SQLite', async () => {
  await act(lot,{type:'pawn_skill',skillKey:'侦查'});
  const result = await act(lot,{type:'pawn_sanity'});
  expect(result.json().state.transcripts[0].isMutated).toBe(true);
  for (const response of [result,await srv.app.inject(session(lot))]) {
    expect(response.body.includes('十二副银质餐具')).toBe(false);
    expect(response.json().state.transcripts[0].originalText).toBeUndefined();
  }
  const unlocked = await act(lot,{type:'bid',lotId:'lot_07',bid:7});
  expect(unlocked.json().state.transcripts[0].originalText).toContain('十二副银质餐具');
});

it('does not expose redactions through logs, quotes, tape, prompt, details or resume', async () => {
  const chat = {type:'chat', message:'妹妹林小满到底去了哪里？'};
  await act(station,chat);
  const result = await act(station,{type:'redact_memory',memoryKey:'bond_sister_linxiaoman',benefit:'lower_tide'});
  await act(station,{type:'redact_memory',memoryKey:'bond_father_watch',benefit:'lower_tide'});
  await act(station,{type:'move',locationId:'signal_tower'});
  await act(station,{type:'adjust_exposure',absoluteValue:55});
  for (const r of [result,await act(station,chat),await act(station,{type:'play_echo_tape'}),await srv.app.inject(session(station))]) {
    expect(r.statusCode).toBe(200);
    expect(/林小满|妹妹/.test(r.body)).toBe(false);
    if (r !== result) expect(r.body).not.toContain('上海牌机械表');
    expect(r.json().state.player.memoryBonds[0].label).toBe('████████████');
  }
});

it('does not allow replaying evidence to farm fractures', async () => {
  await act(lot,{type:'bid',lotId:'lot_03',bid:5});
  for (let i=0;i<2;i++) {
    const r = await act(lot,{type:'slam_evidence',npcId:'clara',evidenceId:'lot_03'});
    expect(r.json().state.npcs.clara.maskIntegrity).toBe(2);
  }
});

it.each([401,403,429,500,'empty','disconnect','invalid','echo','timeout'])('offline fallback for %s', async kind => {
  const key = 'sk-private-test-901';
  const leak = 'Authorization: Bearer ' + key + ' https://user:pw@provider.invalid';
  srv.repo.saveSettings({...srv.repo.getSettings(),provider:'openai-compat',gmIntentProvider:'openai-compat',baseUrl:'https://provider.invalid/v1',apiKey:key,model:'local-test'});
  const fetchMock = vi.fn(async () => {
    if (typeof kind==='number') return new Response(leak,{status:kind});
    if (kind==='disconnect') throw new Error(leak);
    if (kind==='timeout') throw new DOMException(leak,'TimeoutError');
    const sse = 'data: '+JSON.stringify({choices:[{delta:{content:leak}}]})+'\n\ndata: [DONE]\n\n';
    return new Response(kind==='echo'?sse:kind==='invalid'?'{bad':'',{headers:{'content-type':'text/event-stream'}});
  });
  vi.stubGlobal('fetch',fetchMock);
  const r = await act(station,{type:'chat',message:'我看向窗外'});
  expect(fetchMock).toHaveBeenCalled();
  const whisper = await act(lot,{type:'whisper',npcId:'clara',message:'船票'});
  expect(whisper.statusCode).toBe(200);
  expect(whisper.body).not.toMatch(/Authorization|sk-private|user:pw/);
  expect(whisper.json().state.npcs.clara.panicLevel).toBeGreaterThanOrEqual(35);
  expect(r.statusCode).toBe(200);
  expect(r.body).not.toMatch(/Authorization|sk-private|user:pw/);
  expect(r.json().detail.reply.length).toBeGreaterThan(5);
});

it('falls back on non-numeric judge deltas instead of storing NaN as null', async () => {
  srv.repo.saveSettings({...srv.repo.getSettings(),provider:'openai-compat',gmIntentProvider:'openai-compat',
    baseUrl:'https://provider.invalid/v1',apiKey:'sk-fake-key',model:'local-test'});
  vi.stubGlobal('fetch', async () => {
    const content = JSON.stringify({panic_delta:{clara:'bad'}});
    const stream = 'data: '+JSON.stringify({choices:[{delta:{content}}]})+'\n\ndata: [DONE]\n\n';
    return new Response(stream,{headers:{'content-type':'text/event-stream'}});
  });
  const r = await act(lot,{type:'whisper',npcId:'clara',message:'船票'});
  expect(r.json().state.npcs.clara.panicLevel).toBeGreaterThanOrEqual(35);
});
