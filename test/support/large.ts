import type { Limits } from '../../src/limits';

/**
 * Limits for a test that compiles a program far larger than a person writes,
 * to measure the compiler on it: what the defaults were before they became
 * conservative. A test of a limit gives that limit itself.
 */
export const LARGE: Partial<Limits> = {
  maxSourceLength: 10_000_000,
  maxAstValues: 10_000_000,
  maxOutputLength: 10_000_000,
  maxModules: 200,
  maxImportDepth: 32,
  maxTypeSize: 1_000_000_000_000,
  maxLetDepth: 1_000,
  maxLiteralDepth: 1_000,
  maxLambdaDepth: 1_000,
  maxCallDepth: 1_000,
  maxGuardDepth: 1_000,
  maxTypeDepth: 1_000,
  maxUnionMembers: 1_000_000,
  maxInferredUnionMembers: 1_000_000,
};
