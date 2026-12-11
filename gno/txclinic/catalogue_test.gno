package txclinic

import (
	"strings"
	"testing"
)

func TestFindJSONMinimumFee(t *testing.T) {
	got := FindJSON("insufficient fees; got: 1 required: 2", false)
	if !strings.Contains(got, "\"id\":\"min-gas-fee\"") {
		t.Fatalf("expected minimum-fee diagnosis, got %s", got)
	}
}

func TestFindJSONSimulationGas(t *testing.T) {
	got := FindJSON("out of gas in simulation", false)
	if !strings.Contains(got, "\"id\":\"simulation-oog\"") {
		t.Fatalf("expected simulation diagnosis, got %s", got)
	}
}

func TestFindJSONIncludedGasRequiresInclusion(t *testing.T) {
	if got := FindJSON("out of gas", false); got != "{}" {
		t.Fatalf("unconfirmed text must not be classified as included OOG: %s", got)
	}
	got := FindJSON("out of gas", true)
	if !strings.Contains(got, "\"id\":\"included-oog\"") {
		t.Fatalf("expected included OOG diagnosis, got %s", got)
	}
	includedSimulationText := FindJSON("out of gas in simulation", true)
	if !strings.Contains(includedSimulationText, "\"id\":\"included-oog\"") {
		t.Fatalf("included execution evidence must take precedence over simulation wording: %s", includedSimulationText)
	}
}

func TestFindJSONVestingCauseTakesPrecedence(t *testing.T) {
	got := FindJSON("storage deposit: not enough deposit because source coins are vesting-locked", true)
	if got != "{}" {
		t.Fatalf("must not apply generic storage diagnosis to vesting-locked cause: %s", got)
	}
}

func TestFindJSONPoolCodeIsCaseInsensitive(t *testing.T) {
	got := FindJSON("execution reverted: [gnoswap-pool-014]", false)
	if !strings.Contains(got, "\"id\":\"gnoswap-pool-014\"") {
		t.Fatalf("expected pool lock diagnosis, got %s", got)
	}
}

func TestFindJSONUnknownStaysUnknown(t *testing.T) {
	if got := FindJSON("unrecognized realm error", true); got != "{}" {
		t.Fatalf("unknown errors must remain unknown: %s", got)
	}
}
