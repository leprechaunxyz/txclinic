package txclinic

import "strings"

// Diagnosis is a curated, versioned explanation for a deterministic error
// fingerprint. This realm intentionally exposes reads only in v0.1.
type Diagnosis struct {
    ID          string
    Fingerprint string
    Scope       string
    Title       string
    Explanation string
    SafeNext    string
    FeeNote     string
    Evidence    string
    Confidence  string
    Version     string
}

var catalogue = []Diagnosis{
    {"min-gas-fee", "insufficient fees; got:", "Gno core", "The offered network fee is too low", "The network rejected the transaction during pre-execution checks because the offered fee was below the current minimum.", "Refresh current network fee guidance and review fee settings before submitting again.", "Pre-execution rejection; not an included execution fee.", "https://docs.gno.land/resources/gas-fees/", "high", "0.1.0"},
    {"simulation-oog", "out of gas", "Gno core", "The simulation ran out of gas", "The simulation detected a gas limit that was too low before broadcast.", "Review the operation and estimate before deciding whether to submit.", "Pre-broadcast simulation; no on-chain execution fee.", "https://docs.gno.land/resources/gas-fees/", "high", "0.1.0"},
    {"included-oog", "out of gas", "Gno core", "The included transaction ran out of gas", "Execution exceeded the gas limit after inclusion.", "Do not blindly retry; review the realm operation and returned gas and fee fields.", "Included failures can consume gas; inspect the transaction result.", "https://docs.gno.land/resources/gas-fees/", "high", "0.1.0"},
    {"storage-deposit", "not enough deposit", "Gno core", "The storage-deposit limit was insufficient", "The operation attempted to write persistent data beyond its supplied storage-deposit cap. Nested causes must be inspected.", "Check the realm operation and storage-deposit requirements; do not confuse this with gas.", "Storage deposit and gas are separate cost concepts.", "https://docs.gno.land/resources/storage-deposits/", "medium", "0.1.0"},
    {"gnoswap-pool-014", "[GNOSWAP-POOL-014]", "GnoSwap pool", "This pool is currently locked", "The pool cannot be modified while its lock is active.", "Avoid repeated retries; check pool state or contact GnoSwap support.", "Inspect returned transaction fee fields if included.", "https://gno.land/r/gnoswap/pool/v1$source&file=errors.gno", "high", "0.1.0"},
    {"gnoswap-pool-015", "[GNOSWAP-POOL-015]", "GnoSwap pool", "The requested swap price is outside the pool range", "The requested price is outside the pool's permitted range.", "Review quote and pool state. Do not automatically widen slippage.", "Inspect returned transaction fee fields if included.", "https://gno.land/r/gnoswap/pool/v1$source&file=errors.gno", "high", "0.1.0"},
    {"gnoswap-pool-027", "[GNOSWAP-POOL-027]", "GnoSwap pool", "The pool does not have enough balance", "The selected pool lacks enough balance to satisfy the requested swap.", "Review amount, quote, price impact and available routes.", "Inspect returned transaction fee fields if included.", "https://gno.land/r/gnoswap/pool/v1$source&file=errors.gno", "high", "0.1.0"},
}

// Get returns a matching record by stable identifier, or the zero value.
func Get(id string) Diagnosis {
    for _, item := range catalogue {
        if item.ID == id {
            return item
        }
    }
    return Diagnosis{}
}

// List returns the curated catalogue. Callers receive values, not mutable state.
func List() []Diagnosis {
    out := make([]Diagnosis, len(catalogue))
    copy(out, catalogue)
    return out
}

// Version returns the catalogue schema/content version.
func Version() string { return "0.1.0" }

// FindJSON returns a compact JSON record for a matching fingerprint.
// included must be true only when the exact transaction is confirmed included.
// The function is read-only and returns {} when no safe match exists.
func FindJSON(raw string, included bool) string {
	lower := strings.ToLower(raw)
	if strings.Contains(lower, "vesting-locked") || strings.Contains(lower, "vesting locked") {
		return "{}"
	}
	for _, item := range catalogue {
		if item.ID == "included-oog" && !included {
			continue
		}
		if item.ID == "simulation-oog" && (included || !strings.Contains(lower, "simulation")) {
			continue
		}
		if strings.Contains(lower, strings.ToLower(item.Fingerprint)) {
			return "{\"id\":\"" + item.ID + "\",\"fingerprint\":\"" + item.Fingerprint + "\",\"scope\":\"" + item.Scope + "\",\"title\":\"" + item.Title + "\",\"explanation\":\"" + item.Explanation + "\",\"safeNext\":\"" + item.SafeNext + "\",\"feeNote\":\"" + item.FeeNote + "\",\"evidence\":\"" + item.Evidence + "\",\"confidence\":\"" + item.Confidence + "\",\"version\":\"" + item.Version + "\"}"
		}
	}
	return "{}"
}

func Render(path string) string {
	if path == "" || path == "/" {
		return "TxClinic diagnosis catalogue v" + Version() + " — read-only curated records."
	}
	return "Unknown catalogue path."
}
