from pathlib import Path
import subprocess, os, socket, time, urllib.request, urllib.error, webbrowser, sys
from run_tests import candidate_nodes, check_node
ROOT=Path(__file__).resolve().parent
def main():
    node=next((x for x in candidate_nodes() if check_node(x)),None)
    if not node: raise RuntimeError("Установите Node.js LTS: https://nodejs.org/en/download/")
    with socket.socket() as sock:
        try:sock.bind(("127.0.0.1",3000))
        except OSError:sock.bind(("127.0.0.1",0))
        port=sock.getsockname()[1]
    url=f"http://127.0.0.1:{port}"
    proc=subprocess.Popen([str(node),str(ROOT/"server.js")],cwd=ROOT,env=dict(os.environ,PORT=str(port)))
    try:
        for i in range(80):
            if proc.poll() is not None:raise RuntimeError("Сервер завершился")
            try:
                with urllib.request.urlopen(url+"/api/health",timeout=.4) as r:
                    if r.status==200:break
            except (OSError,urllib.error.URLError):time.sleep(.1)
        else:raise RuntimeError("Сервер не ответил")
        print("Сайт:",url,flush=True)
        print("Ручные запросы:",url+"/api-demo",flush=True)
        if "--no-browser" not in sys.argv:webbrowser.open(url+("/api-demo" if "--api-demo" in sys.argv else ""))
        proc.wait()
    finally:
        if proc.poll() is None:proc.terminate()
if __name__=="__main__":
    try:main()
    except Exception as e:print(e);sys.exit(1)
