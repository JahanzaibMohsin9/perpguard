import {
  AudioInputSource,
  OsEventTypeList,
  CreateStartUpPageContainer,
  ImageContainerProperty,
  ImageRawDataUpdate,
  ImageRawDataUpdateResult,
  MenuContainerProperty,
  MenuItemProperty,
  RebuildPageContainer,
  StartUpPageCreateResult,
  TextContainerProperty,
  TextContainerUpgrade,
  waitForEvenAppBridge,
  type EvenAppBridge,
  type EvenHubEvent,
} from '@evenrealities/even_hub_sdk';
import { ACTION_LABELS, type ActionKind, type ClientMessage, type HistoryEntry, type PositionView, type ServerMessage, type Snapshot } from '../../shared/protocol.ts';
import {
  awayCard,
  pairingCard,
  confirmCard,
  emptyCard,
  listeningCard,
  MENU,
  menuCard,
  notUnderstoodCard,
  positionCard,
  resultCard,
  STALE_AFTER_SEC,
  statusCard,
  thinkingCard,
  workingCard,
} from './card.ts';
import { BIG, bigKey, bigNumberFor, bigNumberPng, type BigNumber } from './bignum.ts';

const BACKEND_URL: string = import.meta.env.VITE_BACKEND_URL ?? 'http://localhost:8787';
const WS_URL = BACKEND_URL.replace(/^http/, 'ws') + '/ws';

const CARD = { id: 1, name: 'card' };

let bridge: EvenAppBridge | null = null;
let glassesReady = false;
let ws: WebSocket | null = null;
let reconnectMs = 1000;
let lastSnapshot: Snapshot | null = null;
let lastSnapshotAt = 0; // local receive time: the phone clock may differ from the server's
let positionIndex = 0;

// UI state machine: card -> menu -> confirm -> working -> result -> card
type Mode =
  | { kind: 'card' }
  | { kind: 'menu'; coin: string; selected: number }
  | { kind: 'confirm'; coin: string; action: ActionKind; expires: number; heard?: string }
  | { kind: 'listening'; started: number }
  | { kind: 'thinking'; requestId: string }
  | { kind: 'notUnderstood'; transcript: string }
  | { kind: 'pairing'; code: string; botUsername: string | null; expires: number }
  | { kind: 'working'; coin: string; action: ActionKind; requestId: string }
  | { kind: 'result'; ok: boolean; message: string; title?: string }
  | { kind: 'away'; text: string };
let mode: Mode = { kind: 'card' };
const CONFIRM_TIMEOUT_MS = 10_000; // a stale confirm screen must never fire later
// A tap this soon after the confirm screen appears is a bounce or a double tap from the screen before:
// it must not send. The wearer has to see the confirm screen first.
const CONFIRM_TAP_LOCK_MS = 600;
let confirmTimer: ReturnType<typeof setTimeout> | undefined;

// Push-to-talk audio buffer (16 kHz mono s16le chunks from the glasses mic).
const MAX_LISTEN_MS = 8_000;
let audioChunks: Uint8Array[] = [];
let listenTicker: ReturnType<typeof setInterval> | undefined;

const mirror = document.getElementById('mirror')!;

// ---------- rendering ----------

// Two page layouts: the position card (text + the big liquidation number as an image) and text only
// for every other screen, so an image can never cover a menu or confirm line. Switching layout is a
// rebuild; anything else is an in-place update. Only the newest screen is drawn (no backlog over BLE).
type Layout = 'text' | 'card';
let layout: Layout = 'text';
let imagesBroken = false; // an image update failed once: stay text-only (the text has the same number)
let lastImageKey = '';
let pending: { text: string; big: BigNumber | null } | null = null;
let drawing = false;

// The glasses' own contextual menu (temple or R1 ring): each protective action opens its confirm
// screen directly. Every layout carries it, because a rebuild without a menu clears it.
const CONTEXT_ACTIONS: ActionKind[] = ['addMargin', 'close50', 'closeAll', 'stopBreakEven', 'stop2pct'];
const contextMenu = () =>
  new MenuContainerProperty({
    menuItems: CONTEXT_ACTIONS.map((a, i) => new MenuItemProperty({ itemName: ACTION_LABELS[a], itemID: i + 1 })),
  });

function pageFor(want: Layout, text: string) {
  const textObject = [
    new TextContainerProperty({
      xPosition: 8, yPosition: 8, width: 560, height: 272,
      containerID: CARD.id, containerName: CARD.name, content: text, isEventCapture: 1,
      ...(want === 'card' ? { zOrderIndex: 1 } : {}),
    }),
  ];
  if (want === 'text') return { containerTotalNum: 1, textObject, menuObject: contextMenu() };
  const imageObject = [
    new ImageContainerProperty({
      xPosition: BIG.x, yPosition: BIG.y, width: BIG.width, height: BIG.height,
      containerID: BIG.id, containerName: BIG.name, zOrderIndex: 2,
    }),
  ];
  return { containerTotalNum: 2, textObject, imageObject, menuObject: contextMenu() };
}

async function draw(job: { text: string; big: BigNumber | null }) {
  const b = bridge!;
  const want: Layout = job.big && !imagesBroken ? 'card' : 'text';
  if (want !== layout) {
    const ok = await b.rebuildPageContainer(new RebuildPageContainer(pageFor(want, job.text))).catch(() => false);
    if (!ok) {
      if (want === 'card') imagesBroken = true; // keep the text-only page that still works
      await b.textContainerUpgrade(new TextContainerUpgrade({ containerID: CARD.id, containerName: CARD.name, content: job.text }));
      return;
    }
    layout = want;
    lastImageKey = '';
  } else {
    await b.textContainerUpgrade(new TextContainerUpgrade({ containerID: CARD.id, containerName: CARD.name, content: job.text }));
  }
  if (layout === 'card' && job.big && bigKey(job.big) !== lastImageKey) {
    const res = await b.updateImageRawData(
      new ImageRawDataUpdate({ containerID: BIG.id, containerName: BIG.name, imageData: await bigNumberPng(job.big) }),
    );
    if (res === ImageRawDataUpdateResult.success) lastImageKey = bigKey(job.big);
    else {
      console.warn('[perpguard] big number image failed:', res, '- text only from now on');
      imagesBroken = true;
    }
  }
}

async function show(text: string, big: BigNumber | null = null) {
  mirror.textContent = text;
  if (!bridge || !glassesReady) return;
  pending = { text, big };
  if (drawing) return;
  drawing = true;
  try {
    while (pending) {
      const job = pending;
      pending = null;
      await draw(job).catch((err) => console.warn('[perpguard] draw failed', err));
    }
  } finally {
    drawing = false;
  }
}

function currentPosition(): PositionView | null {
  const snap = lastSnapshot;
  if (!snap || snap.positions.length === 0) return null;
  positionIndex = Math.min(positionIndex, snap.positions.length - 1);
  return snap.positions[positionIndex]!;
}

function positionFor(coin: string): PositionView | null {
  return lastSnapshot?.positions.find((p) => p.coin === coin) ?? null;
}

function setMode(next: Mode) {
  clearTimeout(confirmTimer);
  mode = next;
  if (next.kind === 'confirm') {
    confirmTimer = setTimeout(() => {
      if (mode === next) setMode({ kind: 'card' });
    }, CONFIRM_TIMEOUT_MS);
  } else if (next.kind === 'thinking') {
    confirmTimer = setTimeout(() => {
      if (mode === next) setMode({ kind: 'notUnderstood', transcript: '' });
    }, 20_000);
  } else if (next.kind === 'working') {
    confirmTimer = setTimeout(() => {
      if (mode === next) setMode({ kind: 'result', ok: false, message: 'No reply in 20s. Check the position before retrying.' });
    }, 20_000);
  }
  render();
}

function render() {
  const snap = lastSnapshot;
  switch (mode.kind) {
    case 'card': {
      if (!snap) return;
      const p = currentPosition();
      return void (p
        ? show(positionCard(snap, p, positionIndex, staleSec()), bigNumberFor(p, staleSec(), STALE_AFTER_SEC))
        : show(emptyCard(snap)));
    }
    case 'menu': {
      const p = positionFor(mode.coin);
      return void (p ? show(menuCard(p, mode.selected)) : setMode({ kind: 'card' }));
    }
    case 'confirm': {
      const p = positionFor(mode.coin);
      return void (p ? show(confirmCard(p, mode.action, mode.heard)) : setMode({ kind: 'card' }));
    }
    case 'working':
      return void show(workingCard(mode.action, mode.coin));
    case 'result':
      return void show(resultCard(mode.ok, mode.message, mode.title));
    case 'away':
      return void show(mode.text);
    case 'listening':
      return void show(listeningCard((Date.now() - mode.started) / 1000));
    case 'thinking':
      return void show(thinkingCard());
    case 'notUnderstood':
      return void show(notUnderstoodCard(mode.transcript));
    case 'pairing':
      return void show(pairingCard(mode.code, mode.botUsername, (mode.expires - Date.now()) / 60_000));
  }
}

// ---------- pairing (glasses that reach the server remotely, e.g. the packaged app) ----------

const TOKEN_KEY = 'perpguard_device_token';
const SEEN_KEY = 'perpguard_history_seen'; // newest history timestamp these glasses have shown
let historyChecked = false; // only the first history message after (re)connecting can be "while away"

async function loadSeen(): Promise<number> {
  try {
    return Number((bridge ? await bridge.getLocalStorage(SEEN_KEY) : localStorage.getItem(SEEN_KEY)) ?? 0) || 0;
  } catch {
    return 0;
  }
}
async function saveSeen(ts: number) {
  try {
    if (bridge) await bridge.setLocalStorage(SEEN_KEY, String(ts));
    else localStorage.setItem(SEEN_KEY, String(ts));
  } catch {
    // shown again next time: harmless
  }
}

/** On reconnect: what Telegram, the Mini App or Guardian did while these glasses were off. */
async function onHistory(entries: HistoryEntry[]) {
  const newest = entries[0]?.ts ?? 0;
  const first = !historyChecked;
  historyChecked = true;
  const seen = await loadSeen();
  if (newest > seen) await saveSeen(newest);
  if (!first || !seen) return; // first run ever: nothing to catch up on
  const missed = entries.filter((e) => e.ts > seen && !e.source.startsWith('glasses'));
  if (missed.length && mode.kind === 'card') setMode({ kind: 'away', text: awayCard(missed) });
}
let deviceToken = '';
let tokenTried = false;

async function loadToken(): Promise<string> {
  try {
    if (bridge) return (await bridge.getLocalStorage(TOKEN_KEY)) ?? '';
    return localStorage.getItem(TOKEN_KEY) ?? '';
  } catch {
    return '';
  }
}

async function saveToken(token: string) {
  deviceToken = token;
  try {
    if (bridge) await bridge.setLocalStorage(TOKEN_KEY, token);
    else localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // the device can pair again next time
  }
}

// ---------- voice (push-to-talk) ----------

function toBytes(pcm: unknown): Uint8Array {
  if (pcm instanceof Uint8Array) return pcm;
  if (Array.isArray(pcm)) return Uint8Array.from(pcm as number[]);
  if (typeof pcm === 'string') return Uint8Array.from(atob(pcm), (c) => c.charCodeAt(0));
  return new Uint8Array(0);
}

function base64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

async function startListening() {
  if (!bridge || ws?.readyState !== WebSocket.OPEN || !lastSnapshot?.canTrade) return;
  audioChunks = [];
  const ok = await bridge.audioControl(true, AudioInputSource.Glasses).catch(() => false);
  if (!ok) return setMode({ kind: 'result', ok: false, message: 'Microphone unavailable.' });
  setMode({ kind: 'listening', started: Date.now() });
  clearInterval(listenTicker);
  listenTicker = setInterval(() => {
    if (mode.kind !== 'listening') return clearInterval(listenTicker);
    if (Date.now() - mode.started > MAX_LISTEN_MS) void stopListening();
    else render();
  }, 500);
}

async function stopListening() {
  if (mode.kind !== 'listening') return;
  clearInterval(listenTicker);
  await bridge?.audioControl(false).catch(() => false);
  const total = audioChunks.reduce((n, c) => n + c.length, 0);
  const pcm = new Uint8Array(total);
  let off = 0;
  for (const c of audioChunks) (pcm.set(c, off), (off += c.length));
  audioChunks = [];
  const requestId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  setMode({ kind: 'thinking', requestId });
  sendToServer({
    type: 'voice',
    requestId,
    pcm: base64(pcm),
    screenCoin: currentPosition()?.coin ?? null,
    coins: lastSnapshot?.positions.map((p) => p.coin) ?? [],
  });
}

function staleSec(): number {
  return lastSnapshotAt ? (Date.now() - lastSnapshotAt) / 1000 : 0;
}

// If snapshots stop arriving (Hyperliquid unreachable, a half-dead socket), the card switches from
// "● LIVE" to "○ STALE 14s" instead of showing old numbers as live. Redraws every 5 s while stale.
let staleShown = -1;
let statusShown = false; // the server already said what is wrong ("Hyperliquid unreachable"): keep that on screen
setInterval(() => {
  if (ws?.readyState !== WebSocket.OPEN || statusShown) return; // "Server offline" / status cards stay up
  const age = staleSec();
  const bucket = age >= STALE_AFTER_SEC ? Math.floor(age / 5) : -1;
  if (bucket === staleShown) return;
  staleShown = bucket;
  if (mode.kind === 'card') render();
}, 1000);

const renderSnapshot = () => {
  // Live price updates only redraw the screens that show live data.
  if (mode.kind === 'card' || mode.kind === 'menu') render();
};

// ---------- backend connection ----------

function sendToServer(msg: ClientMessage) {
  if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
}

function connect() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
  void show(statusCard('Connecting to PerpGuard server...'));
  ws = new WebSocket(WS_URL);

  ws.onopen = () => {
    reconnectMs = 1000;
  };
  ws.onmessage = (ev) => {
    const msg = JSON.parse(String(ev.data)) as ServerMessage;
    if (msg.type === 'session') {
      if (msg.authed) {
        if (mode.kind === 'pairing') setMode({ kind: 'card' });
      } else if (deviceToken && !tokenTried) {
        tokenTried = true;
        sendToServer({ type: 'auth', deviceToken });
      } else {
        if (tokenTried && deviceToken) void saveToken(''); // revoked or unknown: pair again
        sendToServer({ type: 'pairRequest' });
      }
    } else if (msg.type === 'pairCode') {
      setMode({ kind: 'pairing', code: msg.code, botUsername: msg.botUsername, expires: Date.now() + msg.expiresInSec * 1000 });
    } else if (msg.type === 'paired') {
      void saveToken(msg.token);
      tokenTried = true;
      setMode({ kind: 'result', ok: true, title: 'PAIRED', message: `Paired by ${msg.pairedBy}. These glasses can now protect your positions.` });
    } else if (msg.type === 'snapshot') {
      lastSnapshot = msg;
      lastSnapshotAt = Date.now();
      staleShown = -1;
      statusShown = false;
      renderSnapshot();
    } else if (msg.type === 'history') {
      void onHistory(msg.entries);
    } else if (msg.type === 'notice') {
      // Guardian acted on its own: show it unless the wearer is in the middle of something.
      if (mode.kind === 'card' || mode.kind === 'result' || mode.kind === 'notUnderstood' || mode.kind === 'away') {
        setMode({ kind: 'result', ok: msg.ok, message: msg.message, title: msg.title });
      }
    } else if (msg.type === 'voiceResult') {
      if (mode.kind === 'thinking' && mode.requestId === msg.requestId) {
        const cmd = msg.command;
        if (cmd && positionFor(cmd.coin)) {
          setMode({ kind: 'confirm', coin: cmd.coin, action: cmd.action, expires: Date.now() + CONFIRM_TIMEOUT_MS, heard: msg.transcript });
        } else setMode({ kind: 'notUnderstood', transcript: msg.transcript });
      }
    } else if (msg.type === 'actionResult') {
      if (mode.kind === 'working' && mode.requestId === msg.requestId) {
        setMode({ kind: 'result', ok: msg.ok, message: msg.message });
      }
    } else if (msg.type === 'status' && mode.kind === 'card') {
      statusShown = true;
      void show(statusCard(msg.message));
    }
  };
  ws.onclose = () => {
    ws = null;
    tokenTried = false;
    historyChecked = false;
    if (mode.kind === 'listening') {
      clearInterval(listenTicker);
      void bridge?.audioControl(false).catch(() => false);
    }
    if (mode.kind === 'working') mode = { kind: 'result', ok: false, message: 'Connection lost. Check the position before retrying.' };
    else mode = { kind: 'card' };
    void show(statusCard('Server offline. Reconnecting...'));
    setTimeout(connect, reconnectMs);
    reconnectMs = Math.min(reconnectMs * 2, 15000);
  };
}

// ---------- input ----------

function eventTypeOf(event: EvenHubEvent): { type: OsEventTypeList | undefined; isInput: boolean } {
  const src = event.textEvent ?? event.listEvent ?? event.sysEvent;
  return { type: src?.eventType, isInput: Boolean(src) };
}

async function onEvent(event: EvenHubEvent) {
  if (event.audioEvent) {
    if (mode.kind === 'listening') audioChunks.push(toBytes(event.audioEvent.audioPcm));
    return;
  }
  if (event.menuItemClickEvent) {
    const action = CONTEXT_ACTIONS[(event.menuItemClickEvent.itemID ?? 0) - 1];
    const idle = mode.kind === 'card' || mode.kind === 'menu' || mode.kind === 'confirm' || mode.kind === 'result' || mode.kind === 'notUnderstood' || mode.kind === 'away';
    const coin = mode.kind === 'menu' || mode.kind === 'confirm' ? mode.coin : currentPosition()?.coin;
    if (!action || !idle) return;
    if (!lastSnapshot?.canTrade) return setMode({ kind: 'result', ok: false, message: 'This account is watch-only here. Nothing was sent.' });
    if (!coin) return setMode({ kind: 'result', ok: false, message: 'No open position to protect.' });
    setMode({ kind: 'confirm', coin, action, expires: Date.now() + CONFIRM_TIMEOUT_MS }); // still needs a tap
    return;
  }
  const { type, isInput } = eventTypeOf(event);
  if (!isInput) return;

  const isClick = type === undefined || type === OsEventTypeList.CLICK_EVENT; // CLICK can arrive as undefined
  const scroll =
    type === OsEventTypeList.SCROLL_BOTTOM_EVENT ? 1 : type === OsEventTypeList.SCROLL_TOP_EVENT ? -1 : 0;

  if (type === OsEventTypeList.DOUBLE_CLICK_EVENT) {
    // Even Hub review rule: double tap on the root page opens the system exit dialog.
    // Inside sub-screens it acts as "back" instead.
    if (mode.kind === 'card' || mode.kind === 'pairing') await bridge?.shutDownPageContainer(1);
    else if (mode.kind === 'listening') {
      clearInterval(listenTicker);
      audioChunks = [];
      await bridge?.audioControl(false).catch(() => false); // cancel: never leave the mic open
      setMode({ kind: 'card' });
    } else if (mode.kind !== 'working') setMode({ kind: 'card' });
    return;
  }
  if (type === OsEventTypeList.LONG_PRESS_EVENT) {
    if (mode.kind === 'card' || mode.kind === 'menu' || mode.kind === 'notUnderstood' || mode.kind === 'result' || mode.kind === 'away') await startListening();
    return;
  }
  if (type === OsEventTypeList.LONG_PRESS_RELEASE_EVENT) {
    await stopListening();
    return;
  }
  if (type === OsEventTypeList.FOREGROUND_ENTER_EVENT) {
    connect(); // Android may have suspended the WebView and dropped the socket
    return;
  }

  switch (mode.kind) {
    case 'card': {
      const n = lastSnapshot?.positions.length ?? 0;
      if (scroll && n > 1) {
        positionIndex = (positionIndex + scroll + n) % n;
        render();
      } else if (isClick) {
        const p = currentPosition();
        if (p && lastSnapshot?.canTrade) setMode({ kind: 'menu', coin: p.coin, selected: 0 });
        else sendToServer({ type: 'refresh' });
      }
      break;
    }
    case 'menu':
      if (scroll) setMode({ ...mode, selected: (mode.selected + scroll + MENU.length) % MENU.length });
      else if (isClick) {
        const action = MENU[mode.selected];
        if (!action) setMode({ kind: 'card' });
        else setMode({ kind: 'confirm', coin: mode.coin, action, expires: Date.now() + CONFIRM_TIMEOUT_MS });
      }
      break;
    case 'confirm':
      if (scroll) setMode({ kind: 'menu', coin: mode.coin, selected: 0 }); // scroll = cancel
      else if (isClick && Date.now() < mode.expires && Date.now() >= mode.expires - CONFIRM_TIMEOUT_MS + CONFIRM_TAP_LOCK_MS) {
        if (ws?.readyState !== WebSocket.OPEN) {
          setMode({ kind: 'result', ok: false, message: 'Server offline. Nothing was sent.' });
          break;
        }
        const requestId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
        const { coin, action, heard } = mode; // read before setMode replaces the confirm state
        setMode({ kind: 'working', coin, action, requestId });
        sendToServer({ type: 'action', requestId, action, coin, heard });
      }
      break;
    case 'listening':
      if (isClick) await stopListening(); // fallback if the release event never arrives
      break;
    case 'working':
    case 'thinking':
      break; // ignore input while busy
    case 'result':
    case 'notUnderstood':
    case 'away':
      if (isClick) setMode({ kind: 'card' });
      break;
    case 'pairing':
      if (isClick) sendToServer({ type: 'pairRequest' }); // fresh code
      break;
  }
}

// ---------- startup ----------

async function startGlasses(): Promise<void> {
  // Outside the Even App (plain browser) the bridge never appears: fall back to the mirror only.
  const found = await Promise.race([
    waitForEvenAppBridge().then((b) => b),
    new Promise<null>((r) => setTimeout(() => r(null), 3000)),
  ]);
  if (!found) {
    console.info('[perpguard] No Even App bridge: browser preview mode.');
    return;
  }
  bridge = found;

  const page = () => pageFor('text', statusCard('Starting...'));
  const result = await bridge.createStartUpPageContainer(new CreateStartUpPageContainer(page()));
  glassesReady = result === StartUpPageCreateResult.success;
  if (!glassesReady) {
    // The WebView reloaded while our page still exists on the glasses: rebuild it instead.
    console.warn('[perpguard] createStartUpPageContainer returned', result, '- rebuilding page');
    glassesReady = await bridge.rebuildPageContainer(new RebuildPageContainer(page())).catch(() => false);
    if (!glassesReady) console.error('[perpguard] rebuildPageContainer failed: glasses display unavailable');
  }

  bridge.onEvenHubEvent((e) => void onEvent(e));
}

await startGlasses();
deviceToken = await loadToken();
connect();
