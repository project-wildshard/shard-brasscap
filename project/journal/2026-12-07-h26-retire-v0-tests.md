# WASM-HOST H26: retire the v0 and v1 parity tests

> Written by: Claude (opus-wasm-core), 2026-12-07.

sdk 0.9.22 compiles ABI v2 only: `compileScript` refuses `abi: 1` and builds no ABI v0 prelude, and
`@wildshard/sdk/directorAbi` and `@wildshard/sdk/test/compileDualScriptV2` are deleted. The tests that compiled the old
builds to compare them with their v2 ports go now, on the current pin, so the sdk can drop those exports (SHARD-COMPAT
ST19a: an export a shard uses is never deleted under it). The v2 checks stay: each module is the declared v2 one, and
the recorded outcomes (Brasscap's `V0_RECORDED`, Pine's director beats) still hold.
