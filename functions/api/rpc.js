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
    if (!["status", "tx", "abci_query"].includes(method)) {
      return json({ error: "Only public status, exact-hash transaction lookups, and the read-only TxClinic catalogue query are permitted. Broadcasting is disabled." }, 403);
    }

    let params = input?.params ?? [];
    if (method === "tx") {
      if (!Array.isArray(params) || typeof params[0] !== "string" || !/^0x[0-9a-fA-F]{64}$/.test(params[0])) {
        return json({ error: "tx requires a 0x-prefixed 32-byte hexadecimal hash." }, 400);
      }
      params = [...params];
      params[1] = true;
    }

    if (method === "abci_query") {
      if (!params || typeof params !== "object" || Array.isArray(params)) return json({ error: "Invalid catalogue query parameters." }, 400);
      const path = String(params.path || "").replaceAll('"', "");
      if (path !== "vm/qeval") return json({ error: "Only the TxClinic read-only catalogue query is permitted." }, 403);
      const encoded = String(params.data || "");
      if (encoded.length > 6000) return json({ error: "Catalogue query is too large." }, 413);
      let expression = "";
      try {
        const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
        expression = new TextDecoder().decode(bytes);
      } catch {
        return json({ error: "Catalogue query data is not valid base64." }, 400);
      }
      const allowed = /^gno\.land\/r\/g1[a-z0-9]{30,60}\/txclinic\.FindJSON\("(?:[^"\\]|\\.)*", (?:true|false)\)$/s;
      if (!allowed.test(expression)) return json({ error: "Only FindJSON on the TxClinic realm is permitted." }, 403);
    }

    if (JSON.stringify(input).length > 10000) return json({ error: "Request is too large." }, 413);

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
