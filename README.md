# PerpGuard

[![CI](https://github.com/JahanzaibMohsin9/perpguard/actions/workflows/ci.yml/badge.svg)](https://github.com/JahanzaibMohsin9/perpguard/actions/workflows/ci.yml)

**See how close your Hyperliquid position is to liquidation at a glance on Even Realities G2 glasses, then protect it in seconds with a tap, your voice, or Telegram.**

Built for *Heads Up: Even Realities Hackathon* (TVM Ventures & Daos Hub), Nov 23–29, 2026.
Tracks: **02 Crypto & DeFi (Hyperliquid)** + **01 Messaging (Telegram)**.

**▶ Try it in your browser (no install):** https://jahanzaibmohsin9.github.io/perpguard/
It's the real glasses card on live Hyperliquid data for any address, plus a sample DANGER position. **Hold and speak** ("add margin", "close half"): the same Whisper model and phrase rules as the real app run in your browser.

### For judges: 60 seconds
1. **Watch the demo (2:39):** https://youtu.be/PaWdU9dIL9Q
2. **Try it yourself, no install:** https://jahanzaibmohsin9.github.io/perpguard/. Tap through the actions on a sample DANGER position, or **speak to it** with your own voice: the same Whisper model and phrase grammar as the real app, running in your browser (no audio leaves the page).
3. **Voice you can trust, measured:** 756 spoken clips (9 voices, 6 English accents, clean and with background noise) through the real voice path. **0 wrong actions**, **324 of 324** non-commands ignored ("don't close half", "buy one Bitcoin", "withdraw everything"), and 94.9% of commands understood on clean audio. [Full results, every miss listed](backend/bench/results.md).
4. **Check that it's real.** Every protective action in the video ran on the Hyperliquid testnet. Open the [demo account on the Hyperliquid testnet explorer](https://app.hyperliquid-testnet.xyz/explorer/address/0xc1bBF5a49b4F8B7CF0CE9efa1988f25892a654c7) and find these (2026, UTC):

   | Time | Action | Who / from where | Hyperliquid order id |
   |---|---|---|---|
   | Nov 26 14:44 | Close 50% ETH | glasses, voice "close half" | 66028697310 |
   | Nov 26 14:46 | Close 50% ETH | glasses, voice "close half" | 66028753935 |
   | Nov 26 14:48 | Stop 2% away ETH | glasses, tap | 66028840378 |
   | Nov 26 14:53 | Close 50% ETH | Telegram group voice note (admin in "Perguard desk") | 66029087496 |
   | Nov 26 14:59 | Guardian: close 25% + safety stop | Guardian (nobody answered the DANGER alert) | 66029344164, 66029345793 |
   | Nov 29 13:41 | Add margin ETH: +63.85 USDC, liquidation 1614.9 → 1524.9 (2.5% → 8.0% away) | glasses, tap | isolated-margin transfer (no order id; it shows in the account's history) |

   After the Nov 26 run, the safety stop closed the rest of that position. It was never liquidated.
5. **Packaged app:** `perpguard-0.3.0.ehpk` on the [Releases page](https://github.com/JahanzaibMohsin9/perpguard/releases).

<details>
<summary><b>Where each judging criterion is shown</b></summary>

| Criterion | Where to see it |
|---|---|
| **Read and write** | Tap, pick the action, tap to confirm, and the order is filled. The glasses' own menu (temple or R1 ring) opens any action's confirm screen directly. Or say "close half" or "add margin", or tap a Telegram button with the glasses off. Every order id above is a real testnet order. |
| **Usefulness on G2** | One card per position, riskiest first: the distance to liquidation, the **time to liquidation at the current pace**, and a safety bar. Guardian protects the position when nobody answers the DANGER alert. When the glasses come back on, **"While you were away"** lists what Guardian or Telegram did meanwhile. |
| **Technical execution** | Real Hyperliquid testnet orders signed by an agent wallet, with no SDK in between (signing checked against a test vector from the official Python SDK). 45 tests and CI on every push. Whisper runs locally. [Voice benchmark](backend/bench/results.md). |
| **UX for display and voice** | The distance to liquidation in **big digits**, boxed in DANGER, readable at a glance; everything else is text in the glyphs the G2 renders. Fixed phrases that a tired trader can say. The confirm screen shows what was heard. `○ STALE` replaces `● LIVE` when the data is old. |
| **Business and safety** | Protective-only by design: closes and stops are reduce-only, added margin only moves your own free USDC, and the agent wallet can't withdraw. Paired glasses, admin-only group buttons, and an audit trail with order ids. |

</details>

> ⚠️ **Testnet only.** PerpGuard trades on the Hyperliquid **testnet** and never holds user funds. It gives no financial advice. Every action is **protective**: it can reduce or protect a position, but it never opens or increases one.

| Live risk card | Tap menu | Confirm | Receipt | Hold to talk |
|---|---|---|---|---|
| ![card](docs/img/card-danger.png) | ![menu](docs/img/menu.png) | ![confirm](docs/img/confirm.png) | ![done](docs/img/done.png) | ![listening](docs/img/listening.png) |

## The problem

Leveraged traders get liquidated while they are away from their screens: walking, driving, or in a meeting. Checking an exchange app means taking out the phone, unlocking it, and navigating, which is too slow when price is moving. PerpGuard puts the one number that matters (**how far you are from liquidation**) in your line of sight. It lets you act on that number without taking out your phone.

## What it does

| Surface | Features |
|---|---|
| **G2 glasses** | Live card per position: PnL, mark and liquidation price, % distance to liquidation, **time to liquidation at the current pace**, a safety bar, and an OK / ▲ WARNING / ▲ DANGER label. The distance to liquidation is also drawn in **big digits** (an image container), boxed in DANGER. Riskiest position first. **Tap**: actions menu → confirm → result. The **glasses' own menu** (temple or R1 ring) lists the five protective actions and goes straight to the confirm screen. **While you were away**: when the glasses reconnect, they list what Telegram, the Mini App or Guardian did while they were off. **Hold to talk**: say *"add margin"*, *"close half"*, *"close all"*, *"break even"* or *"two percent stop"*. |
| **Telegram bot** | Alerts when a position moves OK → WARNING → DANGER (and back to safe, silently), with action buttons. A **`/` command menu** (private chats and groups) and a bot description shown before Start. `/status`, `/alerts 8 3`, `/guardian on`, `/pause`, `/resume`. **Receipts** for every action, showing the new liquidation distance, **how many seconds after the alert** the position was protected, and a link to the order on the Hyperliquid explorer. **Voice notes** in private chats and in **group chats**: the bot transcribes them and replies with confirm buttons. |
| **Live risk card** (`/live`) | One **pinned message that updates itself** as prices move: a safety bar, distance to liquidation, time to liquidation and the Guardian countdown, with protective buttons underneath. |
| **Buddy protection in groups** | Link a group (a trading desk, or friends watching each other's back). Everyone sees the alerts; **group admins** can act on them. When someone steps in, every other linked chat gets "Close 50% ETH **by Ali in Trading Desk**". |
| **Audit trail** (`/history`) | Every protective action, with **who did it, from where** (glasses tap or voice, Telegram, Mini App, Guardian) and the **Hyperliquid order ids**, plus a link to the account on the Hyperliquid explorer. A key that can trade should leave a visible trail. |
| **Telegram Mini App** | Live dashboard inside Telegram: the same protective buttons, a **30-minute liquidation-distance chart** with the WARNING and DANGER lines, a **Guardian on/off switch**, recent actions, and **spectator mode** to watch any address read-only. |

### 🛡 Guardian mode (opt-in)
Guardian is a dead man's switch for the moments you **can't** answer: asleep, driving or in a meeting.
1. When a position enters DANGER, Guardian arms a countdown (60 s by default). It shows on the glasses as `★ GUARDIAN closes 25% in 42s`, and in Telegram with a **Cancel** button.
2. If **nobody acts** before the countdown runs out, PerpGuard protects the position itself:
   - it **closes 25%** (reduce-only), and
   - it places a **safety stop just before the liquidation price**, so the position exits before the exchange liquidates it (an existing tighter stop is kept).
3. Any action you take (tap, voice, Telegram or Mini App), or the risk easing, cancels the countdown.

It acts at most once per position every 10 minutes. Turn it on in Telegram with `/guardian on` (or `/guardian on 60 25`), and off with `/guardian off`.

The five protective actions:
- **Add margin** (isolated positions): moves free USDC into the position's margin so liquidation goes back to **8% away** (the WARNING line), capped at 500 USDC per action. The position size never changes. This is the fix that actually moves the liquidation price: on an isolated position Hyperliquid releases margin pro rata when you close part of it, so **closing half barely moves liquidation**. The receipts say so.
- **Close 50%** and **Close all**: reduce-only market orders (5% price cap).
- **Stop at break-even** (refused when it would trigger immediately) and **Stop 2% away**: reduce-only stop-losses. A new stop replaces the old one, so stops never pile up.

## Safety design

- **Agent (API) wallet.** PerpGuard signs with a Hyperliquid API wallet. That wallet can place and cancel orders for the account, but it **cannot withdraw**. When the backend starts, it checks on-chain that the agent is approved by the watched account. Trading stays disabled unless that check passes **and** the network is testnet.
- **Every action is confirmed.**
  - Glasses: the confirm screen cancels itself after 10 s, and a tap in its first 0.6 s is ignored, so a bounce or a double tap from the menu can't send.
  - Telegram buttons: the confirmation expires after 60 s.
  - Mini App: a confirm sheet.
  - Voice: voice only *selects* an action, and you still confirm it with a tap.
- **Fixed phrases, no LLM.** Speech is matched against a small grammar, so random speech can't become an order. Negated speech ("don't close half", "no", "cancel", "never mind") is ignored. Whisper runs **locally**, and the audio never leaves the machine. **Measured:** 0 wrong actions in [756 spoken clips across 6 English accents](backend/bench/results.md).
- **Who may trade.**
  - The glasses may trade only through a connection from the same machine.
  - Remote clients (the Mini App, via the tunnel) start **read-only**. They can trade only after sending Telegram `initData` that passes **HMAC verification** and belongs to a linked chat or linked-group member.
  - Linking a Telegram chat requires a private pairing link.
  - **Glasses that are not on the server's machine** (the packaged app on a phone) start read-only and show a **6-digit pairing code**. A linked user sends `/pair 482913` to the bot from a private chat, and the glasses receive a device token kept in the glasses' storage. Only a SHA-256 hash of each token is stored on the server. `/devices` lists the paired glasses, and `/unpair` revokes them all.
- **Old numbers are never shown as live.** If no fresh data arrives for 10 s, the glasses card's `● LIVE` turns into `○ STALE 14s`. If Hyperliquid can't be reached, the card says so instead of showing numbers.
- **One action at a time** across glasses, bot and Mini App.
- **Groups:** only the group's admins can press protective buttons. Other members see alerts and receipts only.
- **Everything is recorded** in the audit trail (`/history`), including failed attempts.

## How it works

```mermaid
flowchart LR
  subgraph Glasses["G2 glasses + R1 ring"]
    UI["glasses/ (Vite + TS + Even Hub SDK)<br/>cards, tap/scroll/hold, mic"]
  end
  subgraph Backend["backend/ (Node + Fastify), runs on your PC"]
    WS["WebSocket /ws<br/>snapshots, actions, voice"]
    EX["exchange.ts<br/>agent-wallet signing<br/>(msgpack + EIP-712)"]
    V["voice.ts<br/>local Whisper base.en<br/>+ fixed phrase grammar"]
    TG["telegram.ts<br/>alerts, buttons, receipts,<br/>voice notes"]
    MA["/app Mini App"]
  end
  HL[("Hyperliquid testnet<br/>/info + /exchange")]
  T["Telegram"]
  CF["Cloudflare quick tunnel<br/>(free public HTTPS)"]
  UI <--> WS
  WS --> EX --> HL
  WS --> V
  TG --> V
  TG --> EX
  Backend -->|poll| HL
  TG <-->|long polling| T
  T -->|opens| CF --> MA
```

- `shared/protocol.ts` holds the message types used by the glasses, the backend and the Mini App.
- Liquidation distance = `(mark − liq) / mark` for longs and `(liq − mark) / mark` for shorts.
- **Order signing** follows Hyperliquid's L1 action scheme: msgpack of the action, the nonce, and a phantom-agent EIP-712 signature. It is implemented directly with `viem` and `@msgpack/msgpack`, with no exchange SDK.

## Run it locally

Requirements: **Node.js 22.12+**, plus the Even Hub tools:

```bash
npm i -g @evenrealities/evenhub-cli @evenrealities/evenhub-simulator
npm install
cp backend/.env.example backend/.env
```

### 1. Watch an account (read-only)
In `backend/.env`, set `HL_WATCH_ADDRESS` to a Hyperliquid **testnet** address. Then:
```bash
npm run dev:backend     # http://localhost:8787 (Whisper downloads ~80 MB on first run)
npm run dev:glasses     # http://localhost:5173
npm run sim             # Even Hub simulator
```

### 2. Enable protective actions (agent wallet)
1. On **app.hyperliquid-testnet.xyz/API**, create an API wallet and authorize it with your wallet.
2. Put its private key in `backend/.env` as `HL_AGENT_KEY`. `HL_WATCH_ADDRESS` must be the account that authorized it.
3. Restart the backend. The log should say `Trading enabled`.

The agent key can trade but can never withdraw. Even so, never commit `.env`.

### 3. Telegram (optional)
1. Create a bot with **@BotFather**. Run `/setjoingroups` → Enable and `/setprivacy` → Disable (needed for group voice notes).
2. Set `TELEGRAM_BOT_TOKEN` in `backend/.env`. Where Telegram is blocked, set `TELEGRAM_PROXY` to your VPN's local HTTP proxy, e.g. `http://127.0.0.1:17890`.
3. Start the backend. It logs a **private pairing link**. Open it to link your chat, or use `?startgroup=<code>` to link a group.
4. Mini App: set `TUNNEL=cloudflare`. The backend opens a free Cloudflare quick tunnel and points the bot's menu button at it. Send `/app` to get a button.

The bot and the tunnels retry with backoff, so the backend can start before the VPN does.

### 4. Packaged glasses app (`.ehpk`, optional)
The packaged app runs on the phone, so it reaches the backend through a public URL that must never change: it is baked into the build and the manifest whitelist.
1. Create a free ngrok account and copy its **dev domain** (Domains page) and **authtoken**.
2. In `backend/.env`, set `NGROK_AUTHTOKEN`, `NGROK_DOMAIN` and `TUNNEL=cloudflare,ngrok`.
3. Add `https://<domain>` and `wss://<domain>` to `glasses/app.json` → `permissions[network].whitelist`.
4. Put `VITE_BACKEND_URL=https://<domain>` in `glasses/.env.production.local`, then run `npm run pack -w glasses`.
5. Open the app on the glasses. They show a 6-digit code. Send `/pair <code>` to your bot, and the glasses are linked.

A ready-made `perpguard-0.3.0.ehpk` is on the [Releases page](https://github.com/JahanzaibMohsin9/perpguard/releases). It talks only to `http://localhost:8787`, so it works with a backend on the same machine (for example in the Even Hub simulator). It contains no keys and no server address of ours. For a phone, build your own with the steps above so it points at your URL.

### Environment variables (`backend/.env`)
| Variable | Purpose |
|---|---|
| `HL_NETWORK` | `testnet` (trading is refused on anything else) |
| `HL_WATCH_ADDRESS` | Account to watch and protect |
| `HL_AGENT_KEY` | API wallet key; leave empty for read-only |
| `POLL_MS` | Snapshot interval for the glasses (default 3000) |
| `TELEGRAM_BOT_TOKEN`, `TELEGRAM_PROXY` | Telegram bot, and an optional HTTP proxy for it |
| `TUNNEL` | Comma list: `cloudflare` (Mini App URL), `ngrok` (fixed URL for packaged glasses) |
| `NGROK_AUTHTOKEN`, `NGROK_DOMAIN` | ngrok account token and its free dev domain |
| `WHISPER_MODEL`, `VOICE` | Whisper model id (default `onnx-community/whisper-base.en`); `VOICE=off` disables voice |

### Dev scripts (`backend/scripts/`, testnet only)
- `voice-test.ts`: transcribe WAV files and show which command each maps to.
- `voice-bench.ts`: the voice benchmark (see [Tests](#tests)).
- `demo-position.ts`: set up an isolated-margin demo position, so the card shows real WARNING or DANGER. This is a dev tool; the product itself never opens positions.
- `fund-testnet.ts`, `bridge-gas.ts`: an experimental free testnet-funding route (Circle CCTP). It is **unreliable**: Hyperliquid's testnet forwarder drops most deposits. Use the official faucet instead.

## Tests

```bash
npm test    # 45 unit tests, also run by GitHub Actions on every push
```

They cover:
- **Order signing:** the action hash matches the **official Hyperliquid Python SDK golden vector**, and signatures recover to the agent address. Number formatting is checked too.
- **Risk:** liquidation distance for longs and shorts, alert levels, and hysteresis.
- **Add margin:** the margin formula reproduces a real testnet move (+25 USDC took a 0.7032 ETH position's liquidation from 1672.40 to 1636.12), for longs and shorts.
- **Voice grammar:** known phrases map to actions. Unknown speech, negated speech ("don't close half"), "buy" commands and Whisper's silence hallucinations map to nothing.
- **Telegram Mini App login:** valid launch data passes. Tampered, foreign-bot and stale data is rejected.
- **Telegram live card and audit trail:** the safety bar, the Guardian countdown, order ids pulled from exchange responses, and HTML escaping.
- **Glasses cards:** only glyphs the G2 display can render, and every card fits the lens.
- **Time to liquidation, Guardian and pairing:** pace estimates, the Guardian timer and cooldown, and one-time pairing codes with hashed device tokens.
- **Local vs remote:** only direct connections from the server's own machine can trade without pairing; tunnel (ngrok, Cloudflare) and LAN traffic cannot.

### Voice benchmark

Unit tests check the grammar on text. The benchmark checks the whole voice path on **audio**: 42 phrases (24 protective commands, 18 that must be ignored, such as "don't close half", "buy one Bitcoin", "withdraw everything" and "close five hundred percent"), spoken by 9 synthetic voices in 6 English accents (Indian, British, Australian, Nigerian, Kenyan, American), each clean and with background noise. Every clip goes through what the glasses microphone feeds: 16 kHz PCM, then local Whisper, then the grammar.

| 756 clips | Commands understood | Coin not heard | Missed (say it again) | Non-commands ignored | Wrong actions |
|---|---|---|---|---|---|
| Clean | 205/216 (94.9%) | 0 | 11 | 162/162 | **0** |
| Background noise (10 dB SNR) | 168/216 (77.8%) | 8 | 40 | 162/162 | **0** |

"Coin not heard" means the right action on the position on screen, because Whisper misheard the coin's name; the confirm card names the coin. Accents matter: American, British and Australian voices score 92–100%, while Indian, Nigerian and Kenyan voices score 67–79% with the small `whisper-base.en` model. Every miss is listed in [backend/bench/results.md](backend/bench/results.md). The first run also found two grammar gaps, which are now fixed and tested: Whisper writes "reduced by half" and "brick even".

```bash
pip install edge-tts
cd backend && npx tsx scripts/voice-bench.ts   # speech is cached under internal/, so re-runs only re-score
```

## Notes and limitations

- **Unified accounts.** With Hyperliquid's unified account mode, cross-margin positions are backed by the whole balance, so the liquidation price can be far away. Isolated margin shows the real per-position risk.
- **Display.** The G2 text card uses only glyphs known to render on the display (no emoji).
- **Real glasses.** We have no G2 hardware, so everything is tested in the Even Hub simulator, including the packaged build reaching the backend through ngrok and pairing over Telegram. See setup step 4.

## Feature requests (for the teams behind the APIs we used)

1. **Hyperliquid: scoped API wallets.** Add an agent permission for **reduce-only orders**. Today an API wallet can do any trade. A "protect-only" key would let safety tools like PerpGuard prove they can't open or increase positions, which is safer for users and easier to trust.
2. **Hyperliquid: dependable testnet funding for developers.**
   - The testnet faucet requires a mainnet deposit first.
   - The Circle CCTP → HyperCore testnet forwarder often never credits deposits: the funds reach the deposit wallet and stop there.
   - A developer faucet, or a reliable forwarder, would remove the biggest blocker for new builders.
3. **Even Hub: glasses notifications while the app is closed.** Let a backend (or a bound Telegram bot) push a short notice to the HUD. Then a liquidation alert can reach the wearer without the app in the foreground.
4. **Even Hub: built-in speech-to-text, and better simulator audio testing.**
   - A first-party transcription or short-intent API would spare every app from streaming raw PCM to its own server.
   - The simulator automation API should accept a WAV file as mic input, so voice flows can be tested automatically.
5. **Telegram Bot API: voice-message transcription for bots.** Telegram already transcribes voice notes for Premium users. Exposing that to bots would let voice-driven bots run without their own speech-to-text stack.

## What existed before the hackathon

Nothing. This repository was created on **Nov 23, 2026**, and everything in it was written during build week.

It uses these open-source libraries and models:
- Even Hub SDK
- Fastify
- Vite
- TypeScript
- viem
- @msgpack/msgpack
- transformers.js with Whisper base.en
- ffmpeg-static
- undici
- cloudflared

## License

MIT
