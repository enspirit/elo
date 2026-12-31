/**
 * The work one stage of a compile does, counted.
 *
 * Elo promises that compiling finishes, and every time it did not, the cause
 * was one node read again and again: once per level of something around it,
 * so that a program of three hundred characters was read a million times.
 * Each such shape was found by someone and fixed where it was. This is the
 * rule they all broke, checked where it cannot be forgotten: a stage reads a
 * node a bounded number of times. A stage counts its visits and the distinct
 * nodes it visited, and is refused when the first passes a multiple of the
 * second. A shape nobody has thought of is then an Elo error and not a host
 * that hangs.
 *
 * Not all of the work is a visit. One visit of a node may join the members of
 * a union, compare the fields of two records, or write a type as text, and a
 * program chooses how wide those are. Each such loop spends a step per item
 * (`spend`), and a stage is refused as well when its steps pass a multiple of
 * its nodes: the work inside a node is counted like the work on nodes.
 */
import { DEFAULT_LIMITS, raise } from './limits';

export class Work {
  private visits = 0;
  private readonly seen = new WeakSet<object>();
  private distinct = 0;

  private readonly stepsBefore = steps;

  constructor(private readonly stage: string, private readonly perNode: number = DEFAULT_LIMITS.maxWorkPerNode) {}

  /** Counts one visit of `node`, and refuses when the stage reads its nodes too often. */
  visit(node: object): void {
    this.visits++;
    if (!this.seen.has(node)) {
      this.seen.add(node);
      this.distinct++;
    }
    if (this.visits > WORK_ALLOWANCE + this.perNode * this.distinct) {
      throw new Error(
        `This program takes too much work to compile: ${this.stage} read its ${this.distinct} ` +
        `parts ${this.visits} times. Nesting that makes each level read the one inside it ` +
        `more than once is refused. This is ${raise('maxWorkPerNode')}.`
      );
    }
    this.checkSteps(STEP_ALLOWANCE + STEPS_PER_VISIT * this.perNode * this.distinct);
  }

  /**
   * Counts one step of a walk that doubles inside one node, and refuses there:
   * by the next node, it would have run out of memory. The walk says how many
   * steps it may take whatever the program, and how many per visit allowed.
   */
  step(allowance: number, perVisit: number): void {
    steps++;
    this.checkSteps(allowance + perVisit * this.perNode * this.distinct);
  }

  private checkSteps(allowed: number): void {
    const spent = steps - this.stepsBefore;
    if (spent > allowed) {
      throw new Error(
        `This program takes too much work to compile: ${this.stage} took ${spent} steps on the ` +
        `types and records of its ${this.distinct} parts. This is ${raise('maxWorkPerNode')}.`
      );
    }
  }
}

/** Visits a stage may make whatever its size, so that a small program is not measured. */
export const WORK_ALLOWANCE = 1000;

/**
 * Steps a stage may spend inside its nodes, per visit it is allowed. A union
 * keeps few members (`maxInferredUnionMembers`), so a node that joins one, reads a field of each
 * member and describes it once is well within this; a node that does it once
 * per member is not.
 */
export const STEPS_PER_VISIT = 100;

/**
 * Steps a stage may spend whatever its size: a type is not a node, and two
 * wide unions, one in the other, are that many steps to define.
 */
export const STEP_ALLOWANCE = 1_000_000;

let steps = 0;

/** Counts work done inside a node: one step per item of a loop the program sizes. */
export function spend(count: number = 1): void {
  steps += count;
}

/** The steps spent so far, by every compile of this process: for a test to measure one. */
export function spent(): number {
  return steps;
}
