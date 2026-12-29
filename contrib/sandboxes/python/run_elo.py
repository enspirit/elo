"""Python resource sandbox for compiled Elo.

Compile with Elo (`node bin/eloc -e '<expr>' -t python`), then run the emitted
lambda here, in a child process bounded by CPU, address-space, and wall-clock
limits. The input is fed as JSON on stdin, which keeps it plain data by
construction.

    from run_elo import run_elo
    run_elo("(lambda _: _ * 2)", 21)                     # -> 42
    run_elo("(lambda _: _.upper())", "hi")               # -> "HI"

These are starting points; tune the limits and run as a low-privilege user.
"""
import json
import os
import resource
import subprocess
import sys

_CHILD = r"""
import sys, json
{prelude}
_fn = {src}
_answer = json.dumps(_fn(json.load(sys.stdin)))
if len(_answer) > {max_answer}: sys.exit("the answer is longer than {max_answer} characters")
print(_answer)
"""


def run_elo(src, data, *, cpu_s=1, mem_mb=512, wall_s=2, prelude="", max_answer=10_000_000):
    """Evaluate a compiled Elo lambda `src` against `data`.

    cpu_s  : hard CPU-seconds ceiling (RLIMIT_CPU).
    mem_mb : address-space ceiling (RLIMIT_AS). Must leave room for the Python
             interpreter itself — keep it generous (hundreds of MB), it bounds
             runaway growth, not the interpreter's baseline.
    wall_s : wall-clock timeout; the child is killed when it elapses.
    max_answer: how many characters the answer may be as JSON. The caller reads all
             of it, outside the limits above.
    prelude: extra lines injected before the lambda (e.g. Elo's --prelude).
    """
    code = _CHILD.format(prelude=prelude, src=src, max_answer=int(max_answer))

    def _limits():
        # Best-effort: RLIMIT_AS is a Linux lever; macOS rejects it. The
        # wall-clock timeout below is the cross-platform backstop, so a platform
        # that can't enforce a limit still runs (just without that ceiling).
        mem = mem_mb * 1024 * 1024
        for res, soft_hard in ((resource.RLIMIT_CPU, (cpu_s, cpu_s)),
                               (resource.RLIMIT_AS, (mem, mem))):
            try:
                resource.setrlimit(res, soft_hard)
            except (ValueError, OSError):
                pass

    try:
        proc = subprocess.run(
            # -I: no module is taken from the current directory or PYTHONPATH.
            [sys.executable, "-I", "-c", code],
            # The host's environment holds its secrets, and no program needs it.
            # The time zone stays, or TODAY would be another day than the host's.
            env={k: os.environ[k] for k in ("LD_LIBRARY_PATH", "TZ") if k in os.environ},
            input=json.dumps(data),
            capture_output=True,
            text=True,
            timeout=wall_s,
            preexec_fn=_limits,
        )
    except subprocess.TimeoutExpired:
        raise RuntimeError("Elo: evaluation timed out after %ss" % wall_s)

    if proc.returncode != 0:
        detail = proc.stderr.strip() or ("killed (signal/limit), exit %s" % proc.returncode)
        raise RuntimeError("Elo: evaluation failed: " + detail)
    return json.loads(proc.stdout)


if __name__ == "__main__":
    # Explicit checks rather than `assert`, so the self-test still runs under
    # `python -O` (which strips assertions).
    def _check(got, want):
        if got != want:
            raise SystemExit("python sandbox FAILED: expected %r, got %r" % (want, got))

    _check(run_elo("(lambda _: _ * 2)", 21), 42)
    _check(run_elo("(lambda _: _.upper())", "hi"), "HI")
    # A CPU-bound runaway is contained — by RLIMIT_CPU where supported, and by
    # the wall-clock timeout everywhere.
    try:
        run_elo("(lambda _: sum(range(10**9)))", 0, cpu_s=1, wall_s=2)
        raise SystemExit("python sandbox FAILED: runaway not contained")
    except RuntimeError:
        pass
    # A small answer that is large once written out is refused.
    try:
        run_elo("(lambda _: ['a' * 10**6] * 100)", 0)
        raise SystemExit("python sandbox FAILED: large answer not refused")
    except RuntimeError as e:
        if "answer is longer" not in str(e):
            raise SystemExit("python sandbox FAILED: large answer: %s" % str(e)[-200:])
    # The secrets of the host's environment are not the program's.
    os.environ["ELO_SANDBOX_SECRET"] = "x"
    _check(run_elo("(lambda _: __import__('os').environ.get('ELO_SANDBOX_SECRET'))", 0), None)
    print("python sandbox: OK")
