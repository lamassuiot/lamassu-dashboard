// SPDX-License-Identifier: MIT
// Copyright (C) 2026 Pooya Parsa <pooya@pi0.io>
// The page's guest network: the SDK's NetStack over Wisp servers.
import { NetStack, wispBackend, type NetSpec } from "./sdk.ts";

/**
 * The page's network uses the configured Wisp servers, or stays offline
 * when networking is disabled or no server is configured.
 */
export function browserNet(opts: { enabled: boolean; servers: string[] | null; log?: (m: string) => void }): NetStack | undefined {
	if (!opts.enabled || !opts.servers?.length) return undefined;
	return new NetStack({ backend: wispBackend(opts.servers, { log: opts.log }), log: opts.log });
}

/** The same network as a spec, for worker mode (?worker=1): the worker builds the NetStack and opens the WebSocket. */
export function browserNetSpec(opts: { enabled: boolean; servers: string[] | null }): NetSpec | undefined {
	if (!opts.enabled || !opts.servers?.length) return undefined;
	return { kind: "net", backend: { kind: "wisp", servers: opts.servers } };
}
