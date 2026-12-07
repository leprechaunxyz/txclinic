# TxClinic

Evidence-first, read-only Gno transaction diagnostics. No wallet connection, signing, broadcasting, retry, private-key input, or user accounts.

## Cloudflare preview

The preview is deployed as a Cloudflare Worker with the UI and read-only RPC proxy in one Worker. The deployable source is `worker.js`. It exposes only `GET /` and `POST /api/rpc` (`status` and exact-hash `tx` methods); transaction broadcast methods are rejected. The original Vercel `api/rpc.js` remains for the Vercel target.

## Run locally

Requires Node.js 20+.

```sh
npm test
npx vercel dev
```

Open the local Vercel dev URL. The `/api/rpc` function proxies only `status` and exact-hash `tx` JSON-RPC methods to the selected public endpoint. Broadcast methods are rejected.

## Networks

- Onyx testnet: `onyx-1`, `https://rpc.onyx.testnets.gno.land:443`
- Gno mainnet: `gnoland-1`, `https://rpc.gno.land:443`

Network endpoints should be rechecked against the official [Gno network reference](https://docs.gno.land/resources/gnoland-networks/).

## Diagnosis policy

The classifier is deterministic and conservative. It only matches the curated error fingerprints in `index.html` and `gno/txclinic/catalogue.gno`. Not-found is unresolved, never failed. A nested vesting-locked cause takes precedence over a superficial storage-deposit phrase. Unknown errors produce a support packet without a guessed repair.

## Gno-native component

`gno/txclinic/catalogue.gno` contains the curated, versioned diagnosis records and read-only `Get`, `List`, `Version`, and `Render` functions. The intended realm path is `gno.land/r/txclinic/catalogue`. **Deployment is not yet completed or verified.** Until then the web app uses a local v0.1.0 mirror and explicitly labels it as such.

Before deployment, verify syntax and tests with the current Gno toolchain, then deploy to the current Onyx network (`onyx-1`) and record the actual realm path/transaction. Do not claim deployment until confirmed on-chain. The contract is read-only in this first cut; catalogue changes require a reviewed source update and redeployment/versioned migration.

## Fixtures and limitations

The in-app examples are controlled fixtures, not live transactions. The historical transaction below is mainnet-only and should never be presented as Onyx data:

- `117A620DEBDB1E8B2F9182F69ED6D417D6231BB987916D27576808EEC74C938C`
- Mainnet `gnoland-1`, block 1,734,812, index 0
- Explorer reports included failure, gas wanted 192,210,712, gas used 174,647,080, fee 192,211 ugnot
- Nested cause: transfer failed because source coins were vesting-locked during storage-deposit processing.

Live Onyx RPC health/status and a real Onyx transaction have not been independently verified from the build environment. If RPC is unavailable, the app says so; it does not silently substitute fixtures.

## Security

- Server proxy permits only `status` and exact-hash `tx` methods.
- No transaction broadcast endpoints are exposed.
- No wallet connection, signing, seed phrase, private key, database, account, or stored search history.
- No generated/AI diagnosis. Unknown errors remain unknown.
- Fee conclusions are limited to evidence returned by the transaction result and documented network semantics.
