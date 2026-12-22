from pathlib import Path
import datetime, json, os, shutil, socket, subprocess, sys, time, urllib.error, urllib.request, webbrowser

ROOT=Path(__file__).resolve().parent
CODEX_NODE=Path(r"C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime.v26-1218-836-0_26.1218.836.0_x64__3k8sg7r9htsxt\dependencies\node\bin\node.exe")
def say(text):print(text,flush=True)
def candidate_nodes():
    names=[shutil.which("node"), Path(os.environ.get("ProgramFiles",r"C:\Program Files"))/"nodejs"/"node.exe",CODEX_NODE]
    try:names.extend(sorted(Path(r"C:\Program Files\WindowsApps").glob("OpenAI.CodexPrimaryRuntime*/dependencies/node/bin/node.exe"),reverse=True))
    except OSError:pass
    seen=set()
    for name in names:
        if name and str(name).lower() not in seen:
            seen.add(str(name).lower());yield Path(name)
def check_node(p):
    try:
        version=subprocess.check_output([str(p),"--version"],stderr=subprocess.STDOUT,text=True,timeout=10).strip()
        return version
    except (OSError,subprocess.SubprocessError):return None
def resolve_playwright(node,env):
    try:
        package=subprocess.check_output([str(node),"-p","require.resolve('playwright/package.json')"],cwd=ROOT,env=env,stderr=subprocess.DEVNULL,text=True,timeout=10).strip()
        return Path(package).parent/"cli.js"
    except (OSError,subprocess.SubprocessError):return None
def setup():
    found=[]
    for node in candidate_nodes():
        version=check_node(node)
        if not version:continue
        env=os.environ.copy()
        env["PATH"]=str(node.parent)+os.pathsep+env.get("PATH","")
        bundled=node.parent.parent/"node_modules"
        if bundled.is_dir():env["NODE_PATH"]=str(bundled)+os.pathsep+env.get("NODE_PATH","")
        cli=resolve_playwright(node,env)
        if cli:
            say("Node.js "+version+" — Playwright найден.")
            return node,env,cli
        found.append((node,env,version))
    if not found:raise RuntimeError("Node.js недоступен. Установите Node.js LTS (Windows x64 .msi) с https://nodejs.org/en/download/ и снова запустите файл.")
    for node,env,version in found:
        npm=node.parent/"npm.cmd"
        if not npm.is_file():
            n=shutil.which("npm.cmd",path=env["PATH"])
            if not n:continue
            npm=Path(n)
        say("Node.js "+version+". Первый запуск: установка зависимостей Playwright в папку проекта.")
        subprocess.run(["cmd.exe","/d","/c",str(npm),"install","--no-audit","--no-fund"],cwd=ROOT,env=env,check=True)
        cli=resolve_playwright(node,env)
        if cli:return node,env,cli
    raise RuntimeError("Playwright недоступен. Установите Node.js LTS с npm и повторите запуск.")
def select_browser(node,cli,env):
    # Already installed Chromium-compatible browser. No download is needed on this PC.
    candidates=[env.get("BROWSER_PATH"),Path(r"C:\Program Files\Yandex\YandexBrowser\Application\browser.exe"),Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe"),Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")]
    for item in candidates:
        if item and Path(item).is_file():
            env["BROWSER_PATH"]=str(item);say("Браузер: "+str(item));return
    say("Chromium не найден. Playwright устанавливает браузер для тестирования.")
    subprocess.run([str(node),str(cli),"install","chromium"],cwd=ROOT,env=env,check=True)
    env.pop("BROWSER_PATH",None)
def read_report(path):
    try:return json.loads(path.read_text(encoding="utf-8"))
    except (OSError,ValueError):return {}
def main():
    if not (ROOT/"server.js").exists() or not (ROOT/"tests"/"booking.spec.js").exists():raise RuntimeError("Распакуйте эти файлы в папку TPO-Booking рядом с server.js и tests.")
    node,env,cli=setup()
    select_browser(node,cli,env)
    with socket.socket() as sock:sock.bind(("127.0.0.1",0));port=sock.getsockname()[1]
    run=ROOT/"live-report"/datetime.datetime.now().strftime("%Y-%m-%d_%H-%M-%S_%f")
    run.mkdir(parents=True)
    env.update(PORT=str(port),TEST_PORT=str(port),TPO_LIVE_REPORT=str(run))
    say("Запуск отдельного сервера для тестов...")
    server=subprocess.Popen([str(node),str(ROOT/"server.js")],cwd=ROOT,env=env)
    proc=None
    try:
        for i in range(100):
            if server.poll() is not None:raise RuntimeError("Сервер остановился до запуска тестов.")
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/health",timeout=.4) as res:
                    if res.status==200:break
            except (OSError,urllib.error.URLError):time.sleep(.1)
        else:raise RuntimeError("Тестовый сервер не ответил.")
        say("Запуск 14 реальных UI-тестов Playwright...")
        args=[str(node),str(cli),"test","--config",str(ROOT/"playwright.live.config.js")]
        if "--headed" in sys.argv:args+=["--headed"]
        proc=subprocess.Popen(args,cwd=ROOT,env=env)
        deadline=time.monotonic()+240
        all_finished=None
        while proc.poll() is None and time.monotonic()<deadline:
            data=read_report(run/"results.json")
            if data.get("total",0)>0 and len(data.get("tests",[]))==data["total"]:
                if all_finished is None:all_finished=time.monotonic()
                if time.monotonic()-all_finished>20:break
            time.sleep(.5)
        if proc.poll() is None:
            say("Процесс Playwright не завершился в ожидаемое время. Сохранены только фактические результаты.")
            proc.terminate()
            proc.wait(timeout=10)
        data=read_report(run/"results.json")
        total=data.get("total",0);rows=data.get("tests",[]);passed=sum(r.get("status")=="passed" for r in rows)
        say(f"Результаты сценариев: {passed} Passed из {total}; завершено {len(rows)}.")
        report=run/"index.html"
        say("Отчёт: "+str(report))
        if report.exists() and "--no-browser" not in sys.argv:webbrowser.open(report.as_uri())
        return 0 if total>0 and passed==total and len(rows)==total else 1
    finally:
        if proc and proc.poll() is None:proc.terminate()
        if server.poll() is None:
            server.terminate()
            try:server.wait(timeout=5)
            except subprocess.TimeoutExpired:server.kill()
if __name__=="__main__":
    try:sys.exit(main())
    except (RuntimeError,OSError,subprocess.SubprocessError) as e:
        say("Не удалось запустить тесты: "+str(e));sys.exit(1)
