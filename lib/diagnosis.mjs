export function isValidHash(value) {
  return /^(0x)?[0-9a-fA-F]{64}$/.test(String(value).trim());
}

export function classifyError(raw, included = true) {
  const text = String(raw ?? "");
  if (/vesting[ .-]?locked/i.test(text)) return null;
  if (/insufficient fees; got:.*required:/i.test(text)) return "fee";
  if (!included && /out of gas.*simulation/i.test(text)) return "sim";
  if (included && /out of gas/i.test(text)) return "oog";
  if (text.includes("[GNOSWAP-POOL-014]")) return "pool014";
  if (text.includes("[GNOSWAP-POOL-015]")) return "pool015";
  if (text.includes("[GNOSWAP-POOL-027]")) return "pool027";
  if (/storage deposit.*not enough deposit|not enough deposit.*storage/i.test(text)) return "storage";
  return null;
}
