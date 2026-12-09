import { describe, expect, it } from "vitest";
import { browserNet, browserNetSpec } from "./net.ts";

describe.each([
	["main thread", browserNet],
	["worker", browserNetSpec],
] as const)("terminal networking on the %s", (_, network) => {
	it.each([
		{ label: "unset", servers: null },
		{ label: "empty", servers: [] },
	])("does not create a network when the Wisp server list is $label", ({ servers }) => {
		expect(network({ enabled: true, servers })).toBeUndefined();
	});

	it("keeps an explicitly disabled network off even with a Wisp endpoint", () => {
		expect(network({ enabled: false, servers: ["wss://wisp.example/"] })).toBeUndefined();
	});
});
