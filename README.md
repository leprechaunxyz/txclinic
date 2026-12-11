# TxClinic

**Evidence-first, read-only Gno transaction diagnostics.**

TxClinic checks a Gno transaction hash against public RPC evidence, classifies known failure fingerprints conservatively, explains fee and execution status, and creates a support packet that a user can share with a realm maintainer.

## Product boundaries

- Not a block explorer: it diagnoses a narrow class of Gno failures and explains what the evidence does and does not prove.
- Not a wallet: no wallet connection, signing, seed phrase, or private key.
- Not an automated repair bot: it never retries, changes slippage, broadcasts, or guesses at unknown errors.
- Not-found is unresolved, never labelled a failed transaction.
- Pre-execution rejections and included execution failures are treated separately.
- Controlled examples are visibly marked as fixtures, never live chain evidence.

## Stack

- React 19 + Next.js App Router + TypeScript
- Cloudflare Pages static export
- Cloudflare Pages Function at `/api/rpc` for read-only Gno RPC proxying
- Gno-native versioned diagnosis catalogue in `gno/txclinic/catalogue.gno`

## Local development

Requires Node.js 22.

```bash
npm install
npm run dev
```

Open http://localhost:3000.

## Verification

```bash
npm run lint
npm run typecheck
npm test
npm run build
node --check functions/api/rpc.js
```

The production build exports static assets to `out/`. The Pages Function is deployed alongside those assets and serves the same-origin RPC endpoint.

## Cloudflare Pages

- Build command: `npm run build`
- Build output directory: `out`
- Root directory: repository root
- Production branch: `txclinic-release`

The Pages Function allows only `status`, exact-hash `tx`, and a narrowly validated read-only `vm/qeval` call to `FindJSON` on the TxClinic catalogue realm. Transaction broadcasting and arbitrary qeval expressions are rejected.

## Gno networks

- Onyx testnet: `onyx-1`, `https://rpc.onyx.testnets.gno.land:443`
- Gno mainnet: `gnoland-1`, `https://rpc.gno.land:443`

## Gno-native component

`gno/txclinic/catalogue.gno` contains curated, versioned diagnosis records and a read-only `FindJSON` fingerprint lookup. The intended Onyx realm path is `gno.land/r/<public-g1-address>/txclinic`. **Realm deployment is not yet completed or verified.** Until then, the preview uses a local mirror and clearly labels controlled fixtures.

## Security

- RPC proxy permits only public status and exact-hash transaction queries.
- No broadcast methods are exposed.
- No wallet connection, signing, seed phrase, private key, account data, or stored search history.
- Unknown errors remain unknown; no AI-generated fixes.
- Fee conclusions are limited to returned transaction evidence.

## Sources

- [Gno network reference](https://docs.gno.land/resources/gnoland-networks/)
- [Gno gas fees](https://docs.gno.land/resources/gas-fees/)
- [Gno storage deposits](https://docs.gno.land/resources/storage-deposits/)
- [GnoSwap pool errors](https://gno.land/r/gnoswap/pool/v1$source&file=errors.gno)
