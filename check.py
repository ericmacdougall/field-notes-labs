"""Run passing suites and verify that deliberately broken versions fail as expected."""

import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
NODE_LABS = (
    "edi/lab",
    "edi/events",
    "edi/order-trace",
    "voice/lab",
    "voice/control",
    "voice/eval",
    "voice/playout",
)
NODE_RED = (
    ("edi/lab", "before", 2, 5),
    ("edi/events", "red", 0, 5),
    ("voice/lab", "before", 1, 5),
    ("voice/control", "before", 1, 5),
    ("voice/eval", "red", 0, 4),
)


def run(folder, *command):
    print(f"\n{folder}  {' '.join(command)}", flush=True)
    return subprocess.run(
        command, cwd=ROOT / folder, text=True, stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT, check=False, timeout=120,
    )


def require(result, status, *patterns):
    if result.returncode != status or any(
        re.search(pattern, result.stdout, re.MULTILINE) is None for pattern in patterns
    ):
        print(result.stdout, end="")
        raise SystemExit(f"Unexpected exit status {result.returncode} or output")
    print(f"Verified exit {status}")


def main():
    for lab in (
        "decisions/replay",
        "decisions/mutations",
        "decisions/webhooks",
        "decisions/verifier",
        "decisions/groups",
        "decisions/pilot",
        "decisions/pass-at-k",
    ):
        require(run(lab, "node", "--test", "--test-reporter=tap", "lab.test.cjs"), 0,
                r"^# pass [1-9]\d*$", r"^# fail 0$")

    for folder in NODE_LABS:
        require(run(folder, "npm", "test"), 0, r"^# pass [1-9]\d*$", r"^# fail 0$")
    for folder, target, passed, failed in NODE_RED:
        require(
            run(folder, "npm", "run", target), 1,
            rf"^# pass {passed}$", rf"^# fail {failed}$", r"\bAssertionError\b",
        )

    netbench = "transfer/netbench"
    require(run(netbench, sys.executable, "-m", "unittest", "test_bench"), 0, r"^OK$")
    require(
        run(netbench, sys.executable, "-m", "unittest", "fail"), 1,
        r"^FAIL: test_reconcile\b", r"AssertionError: 262144 != 0", r"failures=1",
    )
    medians = run(netbench, sys.executable, "analyze.py")
    require(medians, 0)
    expected = json.loads((ROOT / netbench / "medians.json").read_text())
    if json.loads(medians.stdout) != expected:
        raise SystemExit("The 45-trial summary differs from medians.json")
    print("\nAll lab checks passed.")


if __name__ == "__main__":
    main()
