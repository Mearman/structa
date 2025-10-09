#!/usr/bin/env -S npx tsx
// examples/builder-helper.ts
import { s } from "../index";
import type { T as PipelineT } from "./composed-pipeline";

export function buildSnapshot(out: PipelineT) {
	return s<PipelineT>("T", out).build();
}
