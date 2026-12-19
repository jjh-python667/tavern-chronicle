# TRPG Chronicle · 跑团编年史

**Run a mystery on your own, or host a table from one computer. Friends join by scanning a QR code.**

A pocket watch has gone missing. There are wet footprints on the floor, and the clocks just struck eight times at seven o’clock. What would you check first?

**[Try the short browser scene](https://jjh-python667.github.io/projects/tavern-chronicle.html#play)** · **[Windows x64](https://github.com/jjh-python667/tavern-chronicle/releases/download/v2.0.0/TRPG.Chronicle_2.0.0_x64-setup.exe)** · **[Mac with Apple silicon](https://github.com/jjh-python667/tavern-chronicle/releases/download/v2.0.0/TRPG.Chronicle_2.0.0_aarch64.dmg)**

[简体中文](README.md) · [All v2.0.0 downloads and checksums](https://github.com/jjh-python667/tavern-chronicle/releases/tag/v2.0.0) · [60-second gameplay video](https://jjh-python667.github.io/projects/tavern-chronicle.html#demo) · [MIT](LICENSE)

![Picking a mystery, making a check and following a clue in the desktop client](docs/screenshots/first-roll.gif)

The interface and bundled adventures are in Chinese. The browser scene uses a simplified roll and scripted narration. It does not require a key or transfer progress into the desktop app.

## Play your first session

1. **Start offline.** Install the desktop app. In the welcome hall (启程大厅), choose the pocket watch tutorial (失窃的星铜怀表). Investigate the shop floor and follow the prints into the storeroom (老旧储藏室). No model is required.
2. **Invite friends.** The host opens multiplayer (联机) and starts a LAN room. Players on the same Wi-Fi scan the QR code and join in a browser. Each seat gets its own view of the map and clues.
3. **Choose a narrator.** A human game master can run a session without model calls. For improvised AI narration, only the host configures a model under 模型. Cloud providers may charge for usage.
4. **Keep the roll or change your mind.** Rewriting narration keeps the dice and outcome. Forking creates a separate timeline where you can take another action. Export a session poster, a written recap or a portable `.trpgarchive`.

The release also includes a Windows MSI. There are no packaged builds for Intel Macs or Linux in v2.0.0.

## How the table works

The desktop host runs a local server. The rules engine resolves checks, damage and inventory changes for the supported CoC 7e and D&D 5e mechanics. AI can suggest intent and describe the result. Hidden notes, secret rolls and unrevealed map information are filtered by seat on the server.

The library contains 31 worlds, including the tutorial. Two standalone mystery theaters have separate saves. [See screenshots](README.md#实机预览).

## Run from source

Use Node.js 26 and pnpm 12.23.0 to match the documented development environment.

```sh
git clone https://github.com/jjh-python667/tavern-chronicle.git
cd tavern-chronicle
pnpm install --frozen-lockfile
pnpm verify
pnpm dev
```

Open the local URL printed by Vite. The default web and server ports are 5173 and 3456. Only run `pnpm host:lan` when you want to serve a table on a trusted local network.

[Architecture](docs/ARCHITECTURE.md) · [Ruleset SDK](docs/RULESET_SDK.md) · [Contributing](CONTRIBUTING.md) · [Report an issue](https://github.com/jjh-python667/tavern-chronicle/issues/new/choose) · [Security](SECURITY.md)
