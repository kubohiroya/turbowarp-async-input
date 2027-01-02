# Changelog

Notable changes to this project are recorded here. This project follows Semantic Versioning.

## [0.16.3] - 2027-01-02

### Added

- Added 13 blocks for physical key presses and releases, chords, hold times and per-sprite or per-clone event delivery. The host supplies the key source. To roll back, remove the new blocks and pin `0.16.2`.

## [0.16.2] - 2027-01-02

### Added

- The composition API now exposes `createStageKeys` for a host-provided physical key source. It tracks key presses, releases and hold times. UI controls and editing shortcuts no longer trigger registered stage input. To roll back, pin `@kubohiroya/turbowarp-async-input@0.16.1`.

## [0.16.1] - 2026-12-30

### Added

- Publish `dist/extension-package.json` and `dist/extension-manifest.json`, which an editor checks before it moves a project to another version. `dist/async-input.js` now starts with its version, package and repository. The API and runtime behaviour are unchanged. To roll back, pin `@kubohiroya/turbowarp-async-input@0.16.0`.

## [0.16.0] - 2026-12-15

### Changed

- Update the family dependencies to their latest published releases. The API and runtime behaviour are unchanged. To roll back, pin `@kubohiroya/turbowarp-async-input@0.15.1`.

## [0.15.1] - 2026-12-14

### Changed

- Support Node.js 22.18.0 and later: `engines.node` is now `^22.18.0 || >=24`, and CI also runs on Node.js 22.18.0. The API and runtime behaviour are unchanged. To roll back, pin `@kubohiroya/turbowarp-async-input@0.15.0`.

## [0.10.1] - 2026-10-28

### Added

- Serve a runnable wait-for-space demo from the samples on Pages. The runtime API, extension ID, peer ranges and defaults are unchanged.

## [0.9.0] - 2026-10-26

### Changed

- Update optional QR and PaSoRi peers to jsqr 0.5.0 and webusb-pasori 0.4.0.
- Build with vite-plugin-turbowarp-extension 0.8.0.

### Compatibility

- Standalone blocks, composition contracts, and default feature flags are unchanged.
- Consumers can roll back by pinning 0.8.1 with its previous optional peer versions.

## [0.8.0] - 2026-10-22

### Changed

- Run repository validation and README generation scripts as typed TypeScript sources.
- Require Node.js 22.18.0 or later for native TypeScript execution.
- Retain the current 0.7.3 runtime, composition types, plugin 0.6.1, and pinned optional peers.

### Compatibility

- Extension IDs, opcodes, feature flags, and Composition API contracts are unchanged.
- The increased Node.js minimum is a compatibility change; pin 0.7.3 to keep the previous minimum.

## [0.6.0] - 2026-08-25

### Changed

- Standalone pose input now resolves TurboWarp TM through extension ID `kubohiroyatm`.
- Accumulated pose input now listens for `TM_ACCUMULATED_POSE_CHANGED`.
- Documentation, package metadata, and maintainer commands now use the Node 22 / pnpm baseline.

### Compatibility

- Async Input's own extension ID, opcodes, feature flags, and Composition API contracts are unchanged.
- Consumers can roll back by pinning `@kubohiroya/turbowarp-async-input@0.5.0`.

## [0.5.0] - 2026-08-25

### Added

- Optional Composition API source contracts for `@kubohiroya/turbowarp-jsqr` and
  `@kubohiroya/turbowarp-webusb-pasori`.
- `waitForQrCandidate()` and `waitForNfcCandidate()` with AbortSignal support and latest-wins
  cancellation ownership.
- `cameraId` forwarding for QR waits and `readerId` forwarding for NFC waits, enabling separate
  camera roles and multiple named PaSoRi readers.

### Compatibility

- Standalone blocks and existing composition methods are unchanged.
- Consumers can roll back by pinning `@kubohiroya/turbowarp-async-input@0.4.0`.

## [0.4.0] - 2026-08-14

### Added

- Self-contained SVG block icon for identifying Async Input blocks in TurboWarp.

### Compatibility

- Block opcodes, feature flags, and runtime behavior are unchanged.
- Consumers can roll back by pinning `@kubohiroya/turbowarp-async-input@0.3.0`.

## [0.3.0] - 2026-08-06

### Added

- Side-effect-free Composition API for accumulated-pose candidate waits.
- Key and topmost actor-touch candidate waits with latest-wins cancellation.
- Self-contained type declarations and a typed consumer verification fixture.

### Fixed

- Distribution verification now works in npm package staging directories without Git metadata.

### Compatibility

- Standalone blocks and opcodes are unchanged.
- The optional `poseInput` feature flag remains OFF by default.
- Consumers can roll back by pinning `@kubohiroya/turbowarp-async-input@0.2.0`.

## [0.2.0] - 2026-08-03

### Added

- Bilingual GitHub Pages user guide.
- Versioned npm and CDN installation guidance.

[0.10.1]: https://github.com/kubohiroya/turbowarp-async-input/releases/tag/v0.10.1
[0.6.0]: https://github.com/kubohiroya/turbowarp-async-input/releases/tag/v0.6.0
[0.5.0]: https://github.com/kubohiroya/turbowarp-async-input/releases/tag/v0.5.0
[0.4.0]: https://github.com/kubohiroya/turbowarp-async-input/releases/tag/v0.4.0
[0.3.0]: https://github.com/kubohiroya/turbowarp-async-input/releases/tag/v0.3.0
[0.2.0]: https://github.com/kubohiroya/turbowarp-async-input/releases/tag/v0.2.0
