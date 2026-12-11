const NETWORKS = {
  onyx: { chainId: "onyx-1", url: "https://rpc.onyx.testnets.gno.land:443" },
  mainnet: { chainId: "gnoland-1", url: "https://rpc.gno.land:443" }
};

export async function onRequestPost({ request }) {
  try {
    const input = await request.json();
    const config = NETWORKS[input?.network];
    if (!config) return json({ error: "Unsupported network." }, 400);

    const method = input?.method;
    if (method !== "status" && method !== "tx") {
      return json({ error: "Only read-only status and exact-hash transaction lookups are permitted. Broadcasting is disabled." }, 403);
    }

    const params = Array.isArray(input?.params) ? [...input.params] : [];
    if (method === "tx") {
      if (typeof params[0] !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(params[0])) {
        return json({ error: "tx requires a 0x-prefixed 32-byte hexadecimal hash." }, 400);
      }
      params[1] = true;
    }
    if (JSON.stringify(input).length > 4000) return json({ error: "Request is too large." }, 413);

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const upstream = await fetch(config.url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: "txclinic", method, params }),
        signal: controller.signal
      });
      if (!upstream.ok) return json({ error: "Upstream RPC HTTP " + upstream.status }, 502);
      const body = await upstream.json();
      if (body.error) return json({ error: body.error }, 200);
      return json({ result: body.result, chainId: config.chainId }, 200);
    } finally {
      clearTimeout(timeout);
    }
  } catch (error) {
    return json({ error: error?.name === "AbortError" ? "Upstream RPC timed out." : "Upstream RPC unavailable." }, 502);
  }
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: { Allow: "POST, OPTIONS" } });
}

function json(value, status) {
  return new Response(JSON.stringify(value), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff"
    }
  });
}
