"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { classifyError, isValidHash } from "../lib/diagnosis.mjs";

type Network = "onyx" | "mainnet";
type Report = {
  status: string; title: string; explanation: string; next: string; feeNote: string;
  network: string; chain: string; hash?: string; height?: string | number;
  index?: string | number; wanted?: string; used?: string; fee?: string;
  raw?: string; confidence?: string; kind?: string; evidence?: string; catalogueSource?: string;
};
const CATALOGUE_REALM = "gno.land/r/g1youraddress/txclinic";
const NETWORKS: Record<Network, { chain: string; label: string; explorer: string }> = {
  onyx: { chain: "onyx-1", label: "Onyx testnet", explorer: "https://www.gnoexplorer.com" },
  mainnet: { chain: "gnoland-1", label: "Gno mainnet", explorer: "https://www.gnoexplorer.com" },
};
const FIXTURES: Record<string, Report> = {
  fee: { status: "UNRESOLVED", title: "The offered network fee is too low", explanation: "The transaction was rejected during pre-execution checks because its offered fee was below the current minimum.", next: "Refresh current network fee guidance and review fee settings before submitting again.", feeNote: "Pre-execution rejection; not an included execution fee.", network: "Onyx testnet", chain: "onyx-1", raw: "insufficient fees; got: 1 required: 2", confidence: "Catalogue example", kind: "CONTROLLED FIXTURE · NOT LIVE CHAIN DATA" },
  sim: { status: "UNRESOLVED", title: "The simulation ran out of gas", explanation: "The gas limit was insufficient during pre-broadcast simulation.", next: "Review the operation and gas estimate before deciding whether to submit.", feeNote: "Simulation occurs before broadcast; no on-chain execution fee.", network: "Onyx testnet", chain: "onyx-1", raw: "out of gas in simulation", confidence: "Catalogue example", kind: "CONTROLLED FIXTURE · NOT LIVE CHAIN DATA" },
  storage: { status: "INCLUDED FAILURE", title: "The storage-deposit limit was insufficient", explanation: "The operation attempted to write persistent data beyond its supplied storage-deposit cap. Nested causes must be inspected.", next: "Check the realm operation and storage-deposit requirements; do not confuse this with gas.", feeNote: "Storage deposit and gas are separate cost concepts.", network: "Onyx testnet", chain: "onyx-1", raw: "storage deposit: not enough deposit", confidence: "Catalogue example", kind: "CONTROLLED FIXTURE · NOT LIVE CHAIN DATA", evidence: "https://docs.gno.land/resources/storage-deposits/" },
  oog: { status: "INCLUDED FAILURE", title: "The included transaction ran out of gas", explanation: "Execution exceeded the gas limit after inclusion.", next: "Do not blindly retry. Review the realm operation and returned gas and fee fields.", feeNote: "Included failures can consume gas; inspect the transaction result.", network: "Onyx testnet", chain: "onyx-1", raw: "out of gas", confidence: "Catalogue example", kind: "CONTROLLED FIXTURE · NOT LIVE CHAIN DATA" },
  pool: { status: "INCLUDED FAILURE", title: "This pool is currently locked", explanation: "The pool cannot be modified while its lock is active.", next: "Avoid repeated retries; check pool state or contact GnoSwap support.", feeNote: "Inspect returned transaction fee fields if included.", network: "Onyx testnet", chain: "onyx-1", raw: "[GNOSWAP-POOL-014] cannot modify pool while locked", confidence: "Catalogue example", kind: "CONTROLLED FIXTURE · NOT LIVE CHAIN DATA" },
  unknown: { status: "UNKNOWN", title: "The error has multiple nested causes", explanation: "A broad storage-deposit match would be unsafe. The nested cause indicates the source coins were vesting-locked.", next: "Do not apply a generic storage-deposit fix. Share the raw error with the realm maintainer.", feeNote: "No fee conclusion is established by this controlled example.", network: "Onyx testnet", chain: "onyx-1", raw: "storage-deposit processing failed because source coins are vesting-locked", confidence: "Catalogue example", kind: "CONTROLLED FIXTURE · NOT LIVE CHAIN DATA" },
};

export default function Home() {
  const [network, setNetwork] = useState<Network>("onyx");
  const [mode, setMode] = useState<"hash" | "error">("hash");
  const [hash, setHash] = useState("");
  const [rawError, setRawError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState<Report | null>(null);
  const [copied, setCopied] = useState(false);
  const net = NETWORKS[network];
  const packet = useMemo(() => report ? [
    "TxClinic support packet", "Network: " + report.network, "Chain: " + report.chain,
    "Status: " + report.status, "Hash: " + (report.hash ?? ""), "Block: " + (report.height ?? ""),
    "Gas wanted: " + (report.wanted ?? ""), "Gas used: " + (report.used ?? ""), "Fee: " + (report.fee ?? ""),
    "Diagnosis: " + report.title, "Explanation: " + report.explanation,
    "Next step: " + report.next, "Raw error: " + (report.raw ?? ""),
    "Evidence: " + (report.evidence ?? ""), "Catalogue source: " + (report.catalogueSource ?? "local preview"),
  ].join("\n") : "", [report]);

  function encodeBase64(value: string) { return btoa(unescape(encodeURIComponent(value))); }
  function decodeBase64(value: string) { return decodeURIComponent(escape(atob(value))); }
  async function rpc(method: "status" | "tx" | "abci_query", params: unknown = [], targetNetwork: Network = network) {
    const response = await fetch("/api/rpc", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ network: targetNetwork, method, params }) });
    const body = await response.json();
    if (!response.ok || body.error) throw new Error(body.error?.message ?? body.error ?? "RPC unavailable");
    return body.result;
  }
  async function queryCatalogue(raw: string, included: boolean) {
    if (CATALOGUE_REALM.includes("g1youraddress")) return null;
    const expression = CATALOGUE_REALM + ".FindJSON(" + JSON.stringify(raw) + ", " + (included ? "true" : "false") + ")";
    try {
      const result = await rpc("abci_query", { path: '"vm/qeval"', data: encodeBase64(expression) }, "onyx");
      const base = result?.response?.ResponseBase;
      if (!base || base.Error || !base.Data) return null;
      const wrapped = decodeBase64(base.Data);
      const match = wrapped.match(/^\(([\s\S]*) string\)$/);
      if (!match) return null;
      const jsonText = JSON.parse(match[1]);
      const record = JSON.parse(jsonText);
      return record?.id ? record : null;
    } catch {
      return null;
    }
  }
  async function diagnose() {
    const value = hash.trim();
    if (!isValidHash(value)) { setError("Enter a valid 64-character hexadecimal transaction hash."); return; }
    setBusy(true); setError(""); setReport(null);
    const normalized = value.replace(/^0x/i, "").toUpperCase();
    try {
      const status = await rpc("status");
      const node = status?.node_info?.network ?? status?.nodeInfo?.network;
      if (node && node !== net.chain) throw new Error("Selected " + net.chain + " but RPC reports " + node);
      const tx = await rpc("tx", ["0x" + normalized, true]);
      if (!tx) {
        setReport({ status: "UNRESOLVED", title: "Transaction not verified on this node", explanation: "The exact-hash lookup returned no transaction. It may be pending, rejected before inclusion, never submitted, or unavailable from this node.", next: "Verify the hash and network. Do not infer failure from not-found.", feeNote: "No fee conclusion is available without an included result.", network: net.label, chain: net.chain, hash: normalized });
        return;
      }
      const result = tx.tx_result ?? {};
      const code = Number(result.code ?? 0);
      const included = Number(tx.height ?? 0) > 0;
      const raw = String(result.log ?? result.data ?? result.error ?? "");
      const matchKey = code === 0 ? null : classifyError(raw, included);
      const localMatch = matchKey === "pool014" ? { title: "This pool is currently locked", explanation: "A documented GnoSwap pool error was returned.", next: "Review the pool state and quote. Do not automatically widen slippage.", feeNote: "Inspect returned transaction fee fields if included.", evidence: "https://gno.land/r/gnoswap/pool/v1$source&file=errors.gno" } : matchKey === "pool015" ? { title: "The requested swap price is outside the pool range", explanation: "A documented GnoSwap pool error was returned.", next: "Review the pool state and quote. Do not automatically widen slippage.", feeNote: "Inspect returned transaction fee fields if included.", evidence: "https://gno.land/r/gnoswap/pool/v1$source&file=errors.gno" } : matchKey === "pool027" ? { title: "The pool does not have enough balance", explanation: "A documented GnoSwap pool error was returned.", next: "Review the pool state and quote. Do not automatically widen slippage.", feeNote: "Inspect returned transaction fee fields if included.", evidence: "https://gno.land/r/gnoswap/pool/v1$source&file=errors.gno" } : matchKey ? FIXTURES[matchKey] : null;
      const onchainMatch = code === 0 ? null : await queryCatalogue(raw, included);
      const match = onchainMatch ? { title: onchainMatch.title, explanation: onchainMatch.explanation, next: onchainMatch.safeNext, feeNote: onchainMatch.feeNote, evidence: onchainMatch.evidence } : localMatch;
      setReport({
        status: !included ? "UNRESOLVED" : code === 0 ? "INCLUDED SUCCESS" : "INCLUDED FAILURE",
        title: !included ? "Transaction inclusion is not confirmed" : code === 0 ? "The transaction executed successfully" : match?.title ?? "Included failure; cause not verified",
        explanation: !included ? "The RPC response does not establish that this transaction was included. TxClinic will not infer success or failure." : code === 0 ? "The transaction was included and its execution result reports success." : match?.explanation ?? "The included transaction error does not match a verified catalogue entry. TxClinic will not guess.",
        next: match?.next ?? "Copy the support packet and ask the realm maintainer to inspect the raw error.",
        feeNote: match?.feeNote ?? "Review returned gas and fee fields; no more specific debit conclusion is established.",
        network: net.label, chain: net.chain, hash: normalized, height: tx.height, index: tx.index,
        wanted: result.gas_wanted, used: result.gas_used, fee: result.fee, raw,
        confidence: onchainMatch ? "On-chain catalogue v" + onchainMatch.version : match ? "Local catalogue mirror" : "Not classified", kind: "LIVE RPC RESULT", evidence: onchainMatch?.evidence ?? match?.evidence,
        catalogueSource: onchainMatch ? "On-chain Gno catalogue v" + onchainMatch.version : "Local catalogue mirror · on-chain realm unavailable",
      });
    } catch (cause) {
      setReport({ status: "UNRESOLVED", title: "The network lookup could not be completed", explanation: "TxClinic could not verify this transaction. This is not evidence that the transaction failed.", next: "Verify the network and hash, then try again or use the official explorer.", feeNote: "No fee conclusion is available without a verified included result.", network: net.label, chain: net.chain, hash: normalized, raw: cause instanceof Error ? cause.message : "Unknown RPC error" });
    } finally { setBusy(false); }
  }
  async function diagnoseRaw() {
    const value = rawError.trim();
    if (value.length < 8) { setError("Paste the complete error message so TxClinic can inspect its fingerprint."); return; }
    setBusy(true); setError("");
    const key = classifyError(value, false);
    const localMatch = key === "pool014" ? { title: "This pool is currently locked", explanation: "A documented GnoSwap pool error was returned.", next: "Avoid repeated retries; check pool state or contact GnoSwap support.", feeNote: "Text alone cannot establish whether an execution fee was charged.", evidence: "https://gno.land/r/gnoswap/pool/v1$source&file=errors.gno" }
      : key === "pool015" ? { title: "The requested swap price is outside the pool range", explanation: "A documented GnoSwap pool error was returned.", next: "Review the quote and pool state. Do not automatically widen slippage.", feeNote: "Text alone cannot establish whether an execution fee was charged.", evidence: "https://gno.land/r/gnoswap/pool/v1$source&file=errors.gno" }
      : key === "pool027" ? { title: "The pool does not have enough balance", explanation: "A documented GnoSwap pool error was returned.", next: "Review amount, quote, price impact and available routes.", feeNote: "Text alone cannot establish whether an execution fee was charged.", evidence: "https://gno.land/r/gnoswap/pool/v1$source&file=errors.gno" }
      : key ? FIXTURES[key] : null;
    const onchainMatch = await queryCatalogue(value, false);
    const match = onchainMatch ? { title: onchainMatch.title, explanation: onchainMatch.explanation, next: onchainMatch.safeNext, feeNote: onchainMatch.feeNote, evidence: onchainMatch.evidence } : localMatch;
    setReport({
      status: "TEXT ONLY · UNVERIFIED",
      title: match?.title ?? "No verified fingerprint match",
      explanation: match?.explanation ?? "This message does not match a verified TxClinic fingerprint. The tool will not guess at a cause or recommend a generic fix.",
      next: match?.next ?? "Keep the complete message and surrounding context. Share the support packet with the realm maintainer.",
      feeNote: "Pasted text alone cannot establish whether a transaction was included or whether a fee was charged.",
      network: net.label, chain: net.chain, raw: value,
      confidence: onchainMatch ? "On-chain catalogue v" + onchainMatch.version : match ? "Local catalogue mirror" : "Not classified",
      kind: "USER-SUPPLIED ERROR · NOT CHAIN VERIFIED",
      evidence: onchainMatch?.evidence ?? match?.evidence,
      catalogueSource: onchainMatch ? "On-chain Gno catalogue v" + onchainMatch.version : "Local catalogue mirror · on-chain realm unavailable"
    });
    setBusy(false);
  }
  async function copyPacket() {
    try { await navigator.clipboard.writeText(packet); setCopied(true); window.setTimeout(() => setCopied(false), 1800); } catch { setCopied(false); }
  }

  return <main className="shell">
    <header className="topbar"><Link className="wordmark" href="/">txclinic<span>/</span></Link><span className="top-meta">GNO TRANSACTION DIAGNOSTICS <i>·</i> READ ONLY</span></header>
    {report && (
      <section className="report-page">
        <div className="report-toolbar">
          <button className="secondary" onClick={() => { setReport(null); setHash(""); setRawError(""); setError(""); setCopied(false); }}>← New diagnosis</button>
          <span className="eyebrow">02 / DIAGNOSTIC REPORT</span>
        </div>
        <section className="report" aria-live="polite">
          <div className="report-head"><div><div className="eyebrow">TXCLINIC / EVIDENCE REPORT</div><h2>Your transaction, explained.</h2></div><span className={"status " + (report.status === "INCLUDED FAILURE" ? "danger" : report.status === "INCLUDED SUCCESS" ? "success" : "")}>{report.status}</span></div>
          <div className="diagnosis"><div className="eyebrow">{report.kind ?? "CHAIN EVIDENCE"}</div><h3>{report.title}</h3><p>{report.explanation}</p></div>
          {report.hash ? (
            <div className="metrics">{[["BLOCK", report.height ?? "—"], ["GAS WANTED", report.wanted ?? "—"], ["GAS USED", report.used ?? "—"], ["FEE RETURNED", report.fee ?? "Not returned"], ["TX INDEX", report.index ?? "—"], ["CONFIDENCE", report.confidence ?? "Evidence only"]].map(([label, value]) => <div className="metric" key={label}><span>{label}</span><b>{value}</b></div>)}</div>
          ) : (
            <div className="metrics"><div className="metric"><span>LOOKUP TYPE</span><b>{report.kind?.includes("FIXTURE") ? "Controlled example" : "Pasted error text"}</b></div><div className="metric"><span>CHAIN EVIDENCE</span><b>Not queried</b></div><div className="metric"><span>CONFIDENCE</span><b>{report.confidence ?? "Not classified"}</b></div></div>
          )}
          <div className="report-grid"><div className="report-block"><div className="eyebrow">SAFE NEXT STEP</div><p>{report.next}</p></div><div className="report-block"><div className="eyebrow">FEE INTERPRETATION</div><p>{report.feeNote}</p></div></div>
          {report.raw && <div className="raw-error"><div className="eyebrow">RAW ERROR</div><code>{report.raw}</code></div>}
          {report.evidence && <div className="report-evidence"><div className="eyebrow">SUPPORTING REFERENCE</div><a href={report.evidence} target="_blank" rel="noreferrer">{report.evidence} ↗</a></div>}
          {report.catalogueSource && <div className="report-source">{report.catalogueSource}</div>}
          <div className="report-actions"><button className="secondary" onClick={copyPacket}>Copy support packet ↗</button>{report.hash && <a className="text-link" href={net.explorer + "/tx/" + report.hash} target="_blank" rel="noreferrer">Open explorer ↗</a>}{copied && <span className="copied">Copied to clipboard</span>}</div>
        </section>
        <section className="report-bottom"><div className="eyebrow">WHAT THIS REPORT MEANS</div><p>TxClinic separates returned chain facts from interpretation. A not-found lookup is unresolved, pasted error text is not chain evidence, and an unknown cause stays unknown.</p></section>
      </section>
    )}
    {!report && (
      <>
        <section className="hero"><div className="eyebrow"><span className="pulse" /> ON-CHAIN SUPPORT, WITHOUT THE GUESSWORK</div><h1>Make sense of<br /><em>the failed transaction.</em></h1><p className="lede">Paste a Gno transaction hash or the exact wallet error. TxClinic checks public chain evidence when available, explains known errors in plain language, and gives you a safe next step.</p><div className="trust-row"><span>◈ No wallet connection</span><span>↗ No signing</span><span>⊘ No broadcasting</span></div></section>
        <section className="workspace">
          <div className="form-card"><div className="section-heading"><div><div className="eyebrow">01 / LOOK UP</div><h2>Diagnose a Gno error</h2></div><span className="read-badge">PUBLIC DATA</span></div>
            <p className="subcopy">Check an included transaction, or paste an error you saw before it was broadcast.</p>
            <div className="mode-tabs" role="tablist" aria-label="Diagnosis input type">
              <button type="button" className={mode === "hash" ? "active" : ""} onClick={() => { setMode("hash"); setError(""); }}>Transaction hash</button>
              <button type="button" className={mode === "error" ? "active" : ""} onClick={() => { setMode("error"); setError(""); }}>Paste error text</button>
            </div>
            <label htmlFor="network">NETWORK</label><select id="network" value={network} onChange={e => setNetwork(e.target.value as Network)}><option value="onyx">Onyx testnet · onyx-1</option><option value="mainnet">Gno mainnet · gnoland-1</option></select>
            {mode === "hash" ? (
              <>
                <label htmlFor="hash">TRANSACTION HASH</label><div className="input-wrap"><input id="hash" value={hash} onChange={e => setHash(e.target.value)} onKeyDown={e => e.key === "Enter" && diagnose()} placeholder="Paste 64-character transaction hash" spellCheck={false} autoComplete="off" /><button className="primary" onClick={diagnose} disabled={busy}>{busy ? "Checking…" : <>Diagnose <span>↗</span></>}</button></div>
              </>
            ) : (
              <>
                <label htmlFor="raw-error">EXACT ERROR MESSAGE</label><textarea id="raw-error" value={rawError} onChange={e => setRawError(e.target.value)} placeholder="Paste the complete error message from Adena, Gnoweb or a realm…" rows={5} />
                <button className="primary raw-submit" onClick={diagnoseRaw} disabled={busy}>{busy ? "Checking catalogue…" : <>Explain this error <span>↗</span></>}</button>
                <p className="text-only-note">Text-only diagnosis. TxClinic cannot confirm inclusion or fees without a transaction hash.</p>
              </>
            )}
            {error && <p className="inline-error" role="alert">{error}</p>}
            <div className="examples"><span>TRY A FIXTURE</span>{Object.entries({ fee: "Minimum fee", sim: "Simulation OOG", oog: "Included OOG", storage: "Storage deposit", pool: "Pool locked", unknown: "Unknown error" }).map(([key, label]) => <button key={key} onClick={() => setReport(FIXTURES[key])}>{label}</button>)}</div>
          </div>
          <aside className="side-note"><div className="shield">◇</div><div className="eyebrow">BUILT FOR SAFER DEBUGGING</div><h3>Evidence before advice.</h3><p>Every live diagnosis is tied to returned chain data. Pasted errors are clearly marked as unverified text. Unknown causes stay unknown.</p><div className="side-rule" /><p className="tiny">A not-found response is ambiguous. It is never labelled a failed transaction.</p></aside>
        </section>
        <section className="bottom-grid"><div className="bottom-card"><div className="eyebrow">03 / SAFETY BY DESIGN</div><h3>We never touch your wallet.</h3><p>No seed phrases, private keys, signatures, automatic retries, or transaction submissions. Your lookup is read-only.</p></div><div className="bottom-card"><div className="eyebrow">GNOLAND / CATALOGUE</div><h3>Curated, not hallucinated.</h3><p>The versioned Gno-native diagnosis catalogue is being prepared for Onyx deployment. Until then, this preview uses a local catalogue mirror.</p><a href="https://docs.gno.land/resources/gnoland-networks/" target="_blank" rel="noreferrer">Gno network reference ↗</a></div></section>
      </>
    )}
    <footer><Link className="wordmark" href="/">txclinic<span>/</span></Link><span>DIAGNOSE WITH EVIDENCE. ACT WITH CARE.</span></footer>
  </main>;
}
