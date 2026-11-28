// Glasses card text: only glyphs the G2 display renders, and it fits the 576x288 lens.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  awayCard,
  confirmCard,
  emptyCard,
  listeningCard,
  menuCard,
  notUnderstoodCard,
  pairingCard,
  positionCard,
  resultCard,
  safetyBar,
} from '../../glasses/src/card.ts';
import { bigNumberFor } from '../../glasses/src/bignum.ts';
import type { HistoryEntry, PositionView, Snapshot } from '../../shared/protocol.ts';

const ALLOWED_NON_ASCII = new Set([...'●○▲▼▶◀★━─█╭╮╰╯']);
const p: PositionView = {
  coin: 'ETH', side: 'LONG', size: 0.9654, leverage: 25, entryPx: 1681.2,
  markPx: 1678, liqPx: 1636, liqDistancePct: 2.5, unrealizedPnl: -6.83, minutesToLiq: 14.2,
};
const snap: Snapshot = {
  type: 'snapshot', network: 'testnet', address: '0xc1bBF5a49b4F8B7CF0CE9efa1988f25892a654c7',
  accountValue: 958.3, positions: [p], canTrade: true, ts: 0,
};

const now = new Date(2026, 10, 28, 15, 0);
const away: HistoryEntry[] = [
  { ts: +now - 60_000, coin: 'ETH', action: 'guardian', source: 'Guardian', ok: true, message: 'Closed 25%: ETH filled 0.2414 @ 1665.42; existing stop kept', orderIds: [1] },
  { ts: +now - 120_000, coin: 'ETH', action: 'close50', source: 'Telegram (Ali Raza Khan, admin)', ok: true, message: 'Closed 50%', orderIds: [2] },
  { ts: +now - 180_000, coin: 'BTC', action: 'stop2pct', source: 'Mini App (Ali)', ok: false, message: 'rejected', orderIds: [] },
  { ts: +now - 240_000, coin: 'BTC', action: 'closeAll', source: 'Telegram (Ali)', ok: true, message: 'Closed', orderIds: [3] },
];

const cards: Record<string, string> = {
  position: positionCard(snap, p, 0),
  stale: positionCard({ ...snap, positions: [p, p] }, p, 1, 23.4),
  empty: emptyCard({ ...snap, positions: [] }),
  menu: menuCard(p, 2),
  confirm: confirmCard(p, 'close50', 'close half'),
  listening: listeningCard(2.5),
  notUnderstood: notUnderstoodCard('Those 500%'),
  result: resultCard(true, 'Closed 50%: ETH filled 0.4827 @ 1678.2'),
  guardian: resultCard(true, 'Closed 25%: ETH filled 0.2414 @ 1665.42; existing stop kept; liq now 1.8% away; protected 61.2 s after the alert', 'GUARDIAN ACTED'),
  pairing: pairingCard('482913', 'PerpGuard2Bot', 4.2),
  away: awayCard(away, now),
};

test('cards use only glyphs the G2 can render (no emoji)', () => {
  for (const [name, text] of Object.entries(cards)) {
    for (const ch of text) {
      const ok = ch === '\n' || (ch >= ' ' && ch <= '~') || ALLOWED_NON_ASCII.has(ch);
      assert.ok(ok, `${name} card has unsupported glyph ${JSON.stringify(ch)}`);
    }
  }
});

test('cards fit the lens: at most 9 lines', () => {
  for (const [name, text] of Object.entries(cards)) {
    const lines = text.split('\n').length;
    assert.ok(lines <= 9, `${name} card has ${lines} lines`);
  }
});

test('old data is never shown as live', () => {
  assert.match(positionCard(snap, p, 0, 9), /● LIVE {2}testnet/);
  assert.equal(cards.stale.split('\n')[0], 'PERPGUARD  ○ STALE 23s  2/2');
  assert.doesNotMatch(cards.stale, /LIVE/);
  assert.match(positionCard(snap, p, 0, 4000), /○ STALE 10m\+/);
});

test('the big number copies the card: liquidation distance, boxed in DANGER, marked when stale', () => {
  assert.deepEqual(bigNumberFor(p, 0, 10), { value: '2.5%', label: 'TO LIQUIDATION', frame: true, dim: false });
  assert.deepEqual(bigNumberFor({ ...p, liqDistancePct: 6.04 }, 0, 10), { value: '6.0%', label: 'TO LIQUIDATION', frame: false, dim: false });
  assert.deepEqual(bigNumberFor(p, 12, 10), { value: '2.5%', label: 'STALE DATA', frame: false, dim: true });
  assert.equal(bigNumberFor({ ...p, liqDistancePct: 140 }, 0, 10)?.value, '>99%');
  assert.equal(bigNumberFor({ ...p, liqDistancePct: null }, 0, 10), null);
});

test('while-away card: newest three, what Guardian did, and a pointer to the rest', () => {
  const lines = cards.away!.split('\n');
  assert.equal(lines[2], '14:59 Guardian acted ETH');
  assert.equal(lines[3], '   Closed 25%: ETH filled 0.2414');
  assert.equal(lines[4], '14:58 Close 50% ETH');
  assert.ok(lines[5]!.startsWith('   by Telegram (Ali'));
  assert.equal(lines[6], '14:57 FAILED Stop 2% away BTC');
  assert.equal(lines[8], '> tap back   +1 more in /history');
});

test('position card shows the risk label and safety bar', () => {
  assert.match(cards.position, /LIQ 2\.5% away {2}▲ DANGER/);
  assert.match(cards.position, /~14 min to liq/);
  assert.equal(safetyBar(2.5), '█' + '─'.repeat(9));
  assert.equal(safetyBar(25), '█'.repeat(10));
});
