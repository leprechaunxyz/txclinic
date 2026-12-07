# TxClinic

Evidence-first, read-only Gno transaction diagnostics, built with **React 19 + Next.js App Router + TypeScript**.

## Stack
- Next.js App Router and React client components
- TypeScript
- Next.js Route Handler for the read-only Gno RPC proxy
- Cloudflare Workers via the OpenNext Cloudflare adapter
- Gno-native versioned diagnosis catalogue in `gno/txclinic/catalogue.gno`

## Local development
Requires Node.js 20.9+.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Checks and production build
```bash
npm run lint
npm run typecheck
npm test
npm run build
```

## Cloudflare Workers preview
This app is configured for Cloudflare Workers using OpenNext.

```bash
npm run cf:build
npm run cf:preview
```

Deploy with `npm run cf:deploy` after a successful preview. Cloudflare serves the Next.js app and Route Handler; there is no standalone HTML implementation.

## Gno networks
- Onyx testnet: `onyx-1`, `https://rpc.onyx.testnets.gno.land:443`
- Gno mainnet: `gnoland-1`, `https://rpc.gno.land:443`

## Diagnosis policy
The classifier is deterministic and conservative. Not-found is unresolved, never failed. A nested vesting-locked cause takes precedence over a superficial storage-deposit phrase. Unknown errors produce a support packet without a guessed repair. Controlled examples are fixtures, never live transaction evidence.

## Gno-native component
`gno/txclinic/catalogue.gno` contains curated, versioned diagnosis records and read-only accessors. The intended realm path is `gno.land/r/txclinic/catalogue`. **Realm deployment is not yet completed or verified.** Until then the app uses a local catalogue mirror and labels fixtures accordingly.

## Security
- RPC proxy allows only `status` and exact-hash `tx` methods.
- Transaction broadcast methods are rejected.
- No wallet connection, signing, seed phrase, private key, user account, or stored search history.
- Unknown errors remain unknown; no AI-generated fixes.
- Fee conclusions are limited to returned transaction evidence.
