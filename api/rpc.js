const NETWORKS = {
  onyx: { chainId: 'onyx-1', url: 'https://rpc.onyx.testnets.gno.land:443' },
  mainnet: { chainId: 'gnoland-1', url: 'https://rpc.gno.land:443' },
};

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { network, method, params = [] } = req.body || {};
  const config = NETWORKS[network];
  if (!config) return res.status(400).json({ error: 'Unsupported network' });
  if (!['status', 'tx'].includes(method)) return res.status(400).json({ error: 'Only status and tx are permitted. Broadcasting is disabled.' });
  if (method === 'tx') {
    if (!Array.isArray(params) || typeof params[0] !== 'string' || !/^0x[0-9a-fA-F]{64}$/.test(params[0])) {
      return res.status(400).json({ error: 'tx requires a 0x-prefixed 32-byte hexadecimal hash' });
    }
    params[1] = true;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  try {
    const upstream = await fetch(config.url, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }), signal: controller.signal,
    });
    const body = await upstream.json();
    if (!upstream.ok) return res.status(502).json({ error: `Upstream RPC HTTP ${upstream.status}` });
    if (body.error) return res.status(200).json({ error: body.error });
    return res.status(200).json({ result: body.result, chainId: config.chainId });
  } catch (error) {
    const message = error.name === 'AbortError' ? 'Upstream RPC timed out' : 'Upstream RPC unavailable';
    return res.status(502).json({ error: message });
  } finally { clearTimeout(timer); }
};
