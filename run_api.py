from pathlib import Path
import os, subprocess, datetime, json, sys, webbrowser
from run_tests import setup
ROOT=Path(__file__).resolve().parent
def main():
    node,env,cli=setup()
    run=ROOT/"api-report"/datetime.datetime.now().strftime("%Y-%m-%d_%H-%M-%S_%f")
    env["TPO_LIVE_REPORT"]=str(run)
    result=subprocess.run([str(node),str(ROOT/"api-runner.js")],cwd=ROOT,env=env)
    report=run/"index.html"
    if report.exists() and "--no-browser" not in sys.argv:webbrowser.open(report.as_uri())
    return result.returncode
if __name__=="__main__":
    try:sys.exit(main())
    except Exception as e:print("Ошибка запуска API-тестов:",e);sys.exit(1)
