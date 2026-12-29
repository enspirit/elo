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
 */
export class Work {
  private visits = 0;
  private readonly seen = new WeakSet<object>();
  private distinct = 0;

  constructor(private readonly stage: string) {}

  /** Counts one visit of `node`, and refuses when the stage reads its nodes too often. */
  visit(node: object): void {
    this.visits++;
    if (!this.seen.has(node)) {
      this.seen.add(node);
      this.distinct++;
    }
    if (this.visits > WORK_ALLOWANCE + WORK_PER_NODE * this.distinct) {
      throw new Error(
        `This program takes too much work to compile: ${this.stage} read its ${this.distinct} ` +
        `parts ${this.visits} times. Nesting that makes each level read the one inside it ` +
        `more than once is refused.`
      );
    }
  }
}

/** Visits a stage may make of each distinct node, on average. */
// The whole test corpus stays under two; a shape that reads a node once per
// level of its nesting passes any constant at a depth of a few.
export const WORK_PER_NODE = 16;

/** Visits a stage may make whatever its size, so that a small program is not measured. */
export const WORK_ALLOWANCE = 1000;
