import { NextRequest, NextResponse } from "next/server";
export const runtime = "edge";
export const dynamic = "force-dynamic";
const NETWORKS = {
  onyx: { chainId: "onyx-1", url: "https://rpc.onyx.testnets.gno.land:443" },
  mainnet: { chainId: "gnoland-1", url: "https://rpc.gno.land:443" },
} as const;
export async function POST(request: NextRequest) {
  let input: { network?: string; method?: string; params?: unknown[] };
  try { input = await request.json(); } catch { return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 }); }
  const config = input.network && input.network in NETWORKS ? NETWORKS[input.network as keyof typeof NETWORKS] : null;
  if (!config) return NextResponse.json({ error: "Unsupported network" }, { status: 400 });
  if (input.method !== "status" && input.method !== "tx") return NextResponse.json({ error: "Only status and tx are permitted. Broadcasting is disabled." }, { status: 400 });
  const params = Array.isArray(input.params) ? [...input.params] : [];
  if (input.method === "tx") {
    if (typeof params[0] !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(params[0])) return NextResponse.json({ error: "tx requires a 0x-prefixed 32-byte hexadecimal hash" }, { status: 400 });
    params[1] = true;
  }
  try {
    const upstream = await fetch(config.url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: input.method, params }), signal: AbortSignal.timeout(10000), cache: "no-store" });
    if (!upstream.ok) return NextResponse.json({ error: "Upstream RPC HTTP " + upstream.status }, { status: 502 });
    const body = await upstream.json() as { result?: unknown; error?: { message?: string } };
    if (body.error) return NextResponse.json({ error: body.error }, { status: 200 });
    return NextResponse.json({ result: body.result, chainId: config.chainId }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const message = error instanceof Error && error.name === "TimeoutError" ? "Upstream RPC timed out" : "Upstream RPC unavailable";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
export async function OPTIONS() { return new NextResponse(null, { status: 204, headers: { Allow: "POST, OPTIONS" } }); }
