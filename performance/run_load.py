import argparse,csv,datetime,json,math,os,platform,shutil,socket,statistics,subprocess,sys,time,urllib.request,webbrowser
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT))
from run_tests import candidate_nodes,check_node

def percentile(values,p):
    x=sorted(values)
    if not x:return None
    i=(len(x)-1)*p; lo=int(i); hi=math.ceil(i)
    return round(x[lo]+(x[hi]-x[lo])*(i-lo),3)
def stats(x):
    return {'avg':round(statistics.mean(x),3),'p95':percentile(x,.95),'p99':percentile(x,.99)} if x else {'avg':None,'p95':None,'p99':None}
def locate_k6():
    for k in [ROOT/'tools'/'k6.exe',shutil.which('k6'),Path(os.environ.get('ProgramFiles','C:/Program Files'))/'k6'/'k6.exe']:
        if k and Path(k).is_file():return str(k)
    raise RuntimeError('k6 is missing. Install: winget install k6 --source winget; or double-click Install k6.cmd.')
def free_port():
    with socket.socket() as s:s.bind(('127.0.0.1',0));return s.getsockname()[1]
def aggregate(path,mode):
    # CSV points emitted by k6. Timestamp is Unix seconds, so stage windows are approximate.
    rows=[]; first=None
    with path.open(encoding='utf-8-sig',newline='') as f:
        for r in csv.DictReader(f):
            m=r['metric_name']
            if m not in ('http_req_duration','http_req_failed','http_reqs','vus','dropped_iterations'):continue
            t=float(r['timestamp']); v=float(r['metric_value'])
            if first is None or t<first:first=t
            rows.append((m,t,v,r.get('scenario','')))
    phases={'load':[(0,15,0,50),(15,195,50,50),(195,210,50,0)],'stress':[(0,15,0,50),(15,35,50,50),(35,50,50,100),(50,70,100,100),(70,85,100,200),(85,115,200,200),(115,125,200,0)],'smoke':[(0,2,0,5),(2,7,5,5),(7,9,5,0)]}[mode]
    def segment(a,b):
        sel=[r for r in rows if a<=r[1]-first<b]; d=[r[2] for r in sel if r[0]=='http_req_duration']; e=[r[2] for r in sel if r[0]=='http_req_failed']
        count=sum(r[2] for r in sel if r[0]=='http_reqs')
        return {'start':a,'end':b,'requests':int(count),'rps':round(count/(b-a),2),'error_pct':round(100*sum(e)/len(e),4) if e else None,'dropped':int(sum(r[2] for r in sel if r[0]=='dropped_iterations')),**stats(d)}
    windows=[segment(i,min(i+5,phases[-1][1])) for i in range(0,phases[-1][1],5)]
    # Trim 2 s from edges of plateau to avoid approximate time-boundary contamination.
    plateaus=[{**segment(a+2,b-2),'target':x} for a,b,x,y in phases if x==y and b-a>4]
    by_scenario={name:stats([r[2] for r in rows if r[0]=='http_req_duration' and r[3]==name]) for name in ['rooms','booking']}
    return {'windows':windows,'plateaus':plateaus,'by_scenario':by_scenario}
def run(mode,out,node,k6):
    out.mkdir(parents=True,exist_ok=True)
    port=free_port(); base=f'http://127.0.0.1:{port}'
    proc=subprocess.Popen([str(node),str(ROOT/'server.js')],cwd=ROOT,env={**os.environ,'PORT':str(port)})
    try:
        for i in range(100):
            if proc.poll() is not None:raise RuntimeError('Server exited')
            try:
                with urllib.request.urlopen(base+'/api/health',timeout=.4) as r:
                    if r.status==200:break
            except OSError:time.sleep(.1)
        else:raise RuntimeError('Server did not start')
        start=datetime.datetime.now(datetime.timezone.utc).isoformat()
        env={**os.environ,'PROFILE':mode,'BASE_URL':base,'SUMMARY_PATH':str(out/'summary.json'),'K6_NO_USAGE_REPORT':'true','K6_CSV_TIME_FORMAT':'unix'}
        print(f'Running {mode}: {base}',flush=True)
        result=subprocess.run([k6,'run','--out',f'csv={out/"metrics.csv"}',str(ROOT/'performance'/'load.js')],env=env,cwd=ROOT)
        summary=json.loads((out/'summary.json').read_text(encoding='utf-8'))
        metrics=summary['metrics']
        keys=['http_req_duration','http_req_failed','http_reqs','checks','vus','vus_max','iterations','dropped_iterations','http_req_duration{scenario:rooms}','http_req_duration{scenario:booking}']
        data={'profile':mode,'url':base,'start_utc':start,'end_utc':datetime.datetime.now(datetime.timezone.utc).isoformat(),
            'environment':{'os':platform.platform(),'cpu':platform.processor(),'logical_cpus':os.cpu_count(),'node':check_node(node),'k6':subprocess.check_output([k6,'version'],text=True).strip(),'runner':os.getenv('RUNNER_NAME','local')},
            'exit_code':result.returncode,'duration_s':summary.get('state',{}).get('testRunDurationMs',0)/1000,
            'metrics':{k:metrics[k] for k in keys if k in metrics},**aggregate(out/'metrics.csv',mode)}
        (out/'result.json').write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8')
        print('LR5_RESULT_JSON '+json.dumps(data,ensure_ascii=True,separators=(',',':')),flush=True)
        return data
    finally:
        proc.terminate()
        try:proc.wait(timeout=5)
        except subprocess.TimeoutExpired:proc.kill();proc.wait()
def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--profile',choices=['load','stress','both','smoke'],default='both')
    parser.add_argument('--out',type=Path)
    parser.add_argument('--no-browser',action='store_true')
    args=parser.parse_args()
    node=next((x for x in candidate_nodes() if check_node(x)),None)
    if not node:raise RuntimeError('Node.js LTS is missing')
    k6=locate_k6()
    out=(args.out or ROOT/'performance-results'/datetime.datetime.now().strftime('%Y-%m-%d_%H-%M-%S')).resolve()
    data=[]
    for mode in (['load','stress'] if args.profile=='both' else [args.profile]):data.append(run(mode,out/mode,node,k6))
    from report import render
    render(data,out/'index.html')
    print('Report: '+str(out/'index.html'),flush=True)
    if not args.no_browser:webbrowser.open((out/'index.html').as_uri())
    return int(any(d['exit_code']!=0 for d in data))
if __name__=='__main__':
    try:sys.exit(main())
    except Exception as e:print('ERROR:',e,flush=True);sys.exit(1)
