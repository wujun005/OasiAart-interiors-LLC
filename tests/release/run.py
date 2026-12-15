#!/usr/bin/env python3
"""HourX pre-release regression. Standard library only, Python 3.9+ on macOS/Linux."""
import argparse
import collections
import datetime
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import shlex
import shutil
import signal
import subprocess
import sys
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor
import xml.etree.ElementTree as ET

HERE = Path(__file__).resolve().parent
WEB = HERE.parents[1]
REPOS = {
    "web": WEB,
    "api": Path(os.getenv("HOURX_API_DIR", WEB.parent / "oasis-interiors-llc")),
    "client": Path(os.getenv("HOURX_CLIENT_DIR", WEB.parent / "hourx-app")),
    "supplier": Path(os.getenv("HOURX_SUPPLIER_DIR", WEB.parent / "hourx-supplier-app")),
}
LABELS = {"web": "运营后台 / Web / H5", "api": "服务端", "client": "客户端 App", "supplier": "供应商 / 员工 App"}
OUT = WEB / "output" / "release-regression"


def cases_from(markdown):
    rows = {}
    for line in markdown.splitlines():
        if not line.startswith("|"):
            continue
        cells = [col.strip() for col in line.strip("| ").split("|")]
        code = cells[0]
        if code == "编号" or re.fullmatch(r":?-+:?", code):
            continue
        if (len(cells) != 8 or not all(cells) or not re.fullmatch(r"[A-Z]+-\d{2}", code)
                or cells[1] not in ("P0", "P1", "P2") or code in rows):
            raise ValueError("用例格式错误或编号重复 " + line)
        refs = shlex.split(cells[-1])
        if any(ref.partition(":")[0] not in REPOS or not ref.partition(":")[2] for ref in refs):
            raise ValueError("无法识别用例锚点 " + line)
        rows[code] = dict(zip(("id", "priority", "title", "role", "given", "steps", "expect"), cells))
        rows[code]["refs"] = refs
    if not rows:
        raise ValueError("用例目录为空")
    return list(rows.values())


def run_command(cmd, cwd, log, timeout, env):
    # A time limit must terminate forked JVMs, Flutter testers and Node workers too.
    with log.open("w") as stream:
        proc = subprocess.Popen(cmd, cwd=cwd, env=env, start_new_session=True,
                                stdout=stream, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL)
        try:
            return proc.wait(timeout=timeout)
        except (subprocess.TimeoutExpired, KeyboardInterrupt) as error:
            if proc.poll() is None:
                os.killpg(proc.pid, signal.SIGKILL)
            proc.wait()
            if isinstance(error, KeyboardInterrupt):
                raise
            raise RuntimeError(f"{cmd[0]} 运行超过 {timeout} 秒，详见 {log.name}")


def event_lines(log):
    with log.open(errors="replace") as lines:
        for line in lines:
            if line.startswith("{"):
                yield json.loads(line)


def parse_app(log):
    suites, tests, details, finished = {}, {}, {}, set()
    complete = False
    for event in event_lines(log):
        kind = event.get("type")
        tid = event.get("testID")
        if kind == "suite":
            suite = event["suite"]
            suites[suite["id"]] = Path(suite["path"]).name.removesuffix("_test.dart")
        elif kind == "testStart":
            test = event["test"]
            tests[test["id"]] = test
        elif kind in ("error", "print"):
            msg = event.get("message") or (event.get("error", "") + "\n" + event.get("stackTrace", ""))
            if kind == "error" or "EXCEPTION CAUGHT" in msg:
                details[tid] = (details.get(tid, "") + msg)[:1800]
        elif kind == "testDone":
            test = tests[tid]
            finished.add(tid)
            status = "skip" if event.get("skipped") else "pass" if event["result"] == "success" else "fail"
            if event.get("hidden") and status == "pass":
                continue  # Flutter's loading, setUpAll and tearDownAll events
            yield dict(file=suites[test["suiteID"]], name=test["name"], status=status, error=details.get(tid, ""))
        elif kind == "done":
            complete = event.get("success") is True
    if not complete or tests.keys() != finished:
        raise RuntimeError("Flutter 测试失败或结束事件缺失")


def parse_maven(repo):
    for report in sorted(repo.glob("llc-*/target/surefire-reports/TEST-*.xml")):
        for item in ET.parse(report).iter("testcase"):
            problem = item.find("failure")
            if problem is None:
                problem = item.find("error")
            status = "fail" if problem is not None else "skip" if item.find("skipped") is not None else "pass"
            yield dict(file=item.attrib["classname"].split(".")[-1].split("$")[0], name=item.attrib["name"],
                       status=status, module=report.relative_to(repo).parts[0],
                       error=(problem.text or problem.get("message", ""))[:1800] if problem is not None else "")


def snapshot(src, dest, paths):
    for path in paths:
        source, target = src / path, dest / path
        target.parent.mkdir(parents=True, exist_ok=True)
        if source.is_dir():
            shutil.copytree(source, target)
        else:
            shutil.copy2(source, target)


def fingerprint(root, paths):
    """A Git commit alone cannot identify uncommitted release candidates."""
    digest = hashlib.sha256()
    for path in sorted(paths):
        source = root / path
        files = sorted(source.rglob("*")) if source.is_dir() else [source]
        for file in files:
            if file.is_file() and "__pycache__" not in file.parts and file.name != ".DS_Store":
                digest.update(str(file.relative_to(root)).encode() + b"\0")
                digest.update(hashlib.sha256(file.read_bytes()).digest())
    return digest.hexdigest()


def revision(repo):
    def git(*args):
        return subprocess.check_output(["git", *args], cwd=repo, stderr=subprocess.DEVNULL, text=True, timeout=12).strip()
    try:
        return git("rev-parse", "--short", "HEAD") + (" + 本地改动" if git("status", "--porcelain") else "")
    except (OSError, subprocess.SubprocessError):
        return "无 Git 版本信息"


def run_suite(key, target):
    start = time.monotonic()
    source = REPOS[key].expanduser().resolve()
    tests, issues = [], []
    log = target / (key + ".log")
    result = dict(label=LABELS[key], revision=revision(source), issues=issues, tests=tests, log=log.name)
    print(f"开始  {LABELS[key]}  {result['revision']}", flush=True)
    try:
        if not source.is_dir():
            raise RuntimeError("找不到目录 " + str(source))
        with tempfile.TemporaryDirectory(prefix="hourx-" + key + "-") as temp:
            work = Path(temp)
            env = dict(os.environ, CI="true", FLUTTER_SUPPRESS_ANALYTICS="true", DART_SUPPRESS_ANALYTICS="true")
            if key == "web":
                inputs = ["src", "tests", "public", "package.json", "package-lock.json", "pnpm-lock.yaml"]
                result["sha256"] = fingerprint(source, inputs)
                paths = sorted(source.glob("tests/*.test.mjs"))
                if not paths:
                    raise RuntimeError("找不到 Web 测试")
                expected = {p.name.removesuffix(".test.mjs") for p in paths}
                rc = run_command(["node", "--test", "--test-concurrency=4", "--test-timeout=30000",
                                  "--test-reporter=./tests/release/node-reporter.mjs",
                                  *[str(p.relative_to(source)) for p in paths]], source, log, 240, env)
                tests.extend(event_lines(log))
            elif key == "api":
                modules = sorted(p.parent.name for p in source.glob("llc-*/pom.xml"))
                inputs = ["pom.xml"] + [f"{m}/{p}" for m in modules for p in ("pom.xml", "src")]
                snapshot(source, work, inputs)
                result["sha256"] = fingerprint(work, inputs)
                expected = {(p.relative_to(work).parts[0], p.stem) for p in work.glob("llc-*/src/test/java/**/*Test.java")}
                tmp = work / "tmp"
                tmp.mkdir()
                env.update(TMPDIR=str(tmp), SPRING_PROFILES_ACTIVE="test")
                rc = run_command(["mvn", "-o", "-B", "-ntp", "-Ptest", "-fae", f"-Djava.io.tmpdir={tmp}", "test"],
                                 work, log, 480, env)
                tests.extend(parse_maven(work))
            else:
                inputs = ["pubspec.yaml", "pubspec.lock", "analysis_options.yaml", "lib", "assets", "test"]
                snapshot(source, work, inputs)
                result["sha256"] = fingerprint(work, inputs)
                expected = {p.name.removesuffix("_test.dart") for p in work.glob("test/**/*_test.dart")}
                pub = target / (key + "-pub.log")
                if run_command(["flutter", "pub", "get", "--offline", "--enforce-lockfile"], work, pub, 120, env):
                    result["log"] = pub.name
                    raise RuntimeError("Flutter 离线依赖未就绪或与锁文件不符")
                rc = run_command(["flutter", "test", "--no-pub", "--machine", "--concurrency=3"], work, log, 420, env)
                tests.extend(parse_app(log))
            if rc:
                issues.append(f"进程退出码 {rc}")
            if result["sha256"] != fingerprint(source, inputs):
                issues.append("测试期间源文件有变化，请在改动完成后重新执行")
            seen = {(t["module"], t["file"]) if key == "api" else t["file"] for t in tests}
            for missing in sorted(expected - seen):
                issues.append(f"未收到测试结果 {missing}")
    except Exception as error:
        issues.append(str(error))
    if not tests:
        issues.append("没有任何测试结果")
    counts = collections.Counter(t["status"] for t in tests)
    result.update(seconds=round(time.monotonic() - start, 1), counts=counts,
                  ok=not issues and bool(tests) and counts["pass"] == len(tests))
    print(f"{'通过' if result['ok'] else '阻断'}  {LABELS[key]}  通过 {counts['pass']} / 失败 {counts['fail']} / "
          f"跳过 {counts['skip']}  {result['seconds']}s", flush=True)
    if issues and not (target / result["log"]).is_file():
        log.write_text("\n".join(issues))
        result["log"] = log.name
    if issues:
        print("      " + "，".join(issues[:4]), flush=True)
    for test in [t for t in tests if t["status"] != "pass"][:8]:
        print(f"      {test['file']}  {test['name']}", flush=True)
    return result


def match_cases(cases, suites):
    index = collections.defaultdict(list)
    for key, suite in suites.items():
        for test in suite["tests"]:
            ref = key + ":" + test["file"]
            index[ref].append(test)
            index[ref + "#" + test["name"]].append(test)
    for case in cases:
        refs = case["refs"]
        case["missing"] = [ref for ref in refs if not index[ref]]
        case["failed"] = [ref for ref in refs if any(t["status"] != "pass" for t in index[ref])]
        case["ok"] = not (case["missing"] or case["failed"])
    return cases


def publish(target, data):
    payload = json.dumps(data, ensure_ascii=False, indent=1)
    # Local, shareable report. A test name / assertion can contain HTML.
    html = (HERE / "report.html").read_text().replace("__REPORT__", payload.replace("<", "\\u003c"))
    (target / "results.json").write_text(payload + "\n")
    (target / "index.html").write_text(html)


def main():
    parser = argparse.ArgumentParser(description="HourX 上线前离线回归")
    parser.add_argument("--suite", choices=REPOS, help="只排查一个项目，结果与完整回归分开保存")
    args = parser.parse_args()
    keys = [args.suite] if args.suite else list(REPOS)
    target = OUT / (args.suite or "latest")
    target.mkdir(parents=True, exist_ok=True)
    with (target / ".lock").open("w") as lock:
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            print("已有同类检查在运行，请等它完成。", file=sys.stderr)
            return 2
        started = datetime.datetime.now().astimezone().isoformat(timespec="seconds")
        before = time.monotonic()
        # Never leave a previous green report in place during a failed or interrupted run.
        (target / "index.html").write_text('<meta charset="utf-8">HourX 本次检查尚未完成，不能作为放行依据。' + started)
        (target / "results.json").write_text(json.dumps(dict(ok=False, started=started, complete=False)))
        for filename in ["web", "api", "client", "supplier", "client-pub", "supplier-pub"]:
            (target / (filename + ".log")).unlink(missing_ok=True)
        catalog = cases_from((HERE / "cases.md").read_text())
        # Run Maven alongside the other suites. Serialize the two Flutter SDK users.
        suites = {}
        with ThreadPoolExecutor(max_workers=1) as pool:
            api = pool.submit(run_suite, "api", target) if "api" in keys else None
            for key in keys:
                if key != "api":
                    suites[key] = run_suite(key, target)
            if api:
                suites["api"] = api.result()
        suites = {key: suites[key] for key in keys}
        cases = [] if args.suite else match_cases(catalog, suites)
        ok = all(s["ok"] for s in suites.values()) and all(c["ok"] for c in cases)
        elapsed = round(time.monotonic() - before, 1)
        publish(target, dict(started=started, seconds=elapsed, suites=suites, cases=cases,
                             partial=bool(args.suite), complete=True, ok=ok))
        for case in cases:
            if case["missing"]:
                print("缺少用例", case["id"], *case["missing"])
        scope = "单项目排查" if args.suite else f"完整离线回归，{len(cases)} 个业务场景"
        print(f"{scope}，共 {sum(len(s['tests']) for s in suites.values())} 项，耗时 {elapsed}s，{'通过' if ok else '未通过'}")
        print("报告", target / "index.html")
        return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
