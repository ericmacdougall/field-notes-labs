"""Run only against this process's disposable loopback fixture. Python 3.9+ on macOS or Linux."""
import hashlib,http.client,http.server,concurrent.futures,threading,os,time,random,tempfile,resource,sys,json,subprocess,math,statistics
from pathlib import Path
CHUNK=256*1024
N=32
data=random.Random(43).randbytes(N*CHUNK)
sha=lambda b:hashlib.sha256(b).hexdigest()
digest=sha(data)
now=time.perf_counter
def measure(workers,mode):
    assert workers in [1,4,8] and mode in ['clean','queue','probe']
    receipts={};sent=[];lost=[];waits=[];probes=[]
    disk=threading.Lock()
    lane=threading.Lock()
    with tempfile.TemporaryDirectory() as tmp:
        path=Path(tmp)/'target'
        class Handler(http.server.BaseHTTPRequestHandler):
            def log_message(self,*a):pass
            def send(self,body):
                # This delay stands for serialized application replies, never TCP ACKs.
                with lane:
                    time.sleep(.001 if mode=='clean' else .009)
                    self.send_response(200)
                    self.send_header('Content-Length',str(len(body)))
                    self.end_headers()
                    self.wfile.write(body)
            def do_GET(self):
                if self.path=='/ping':return self.send(b'ok')
                i=int(self.path[1:])
                with disk:body=receipts.get(i,'').encode()
                self.send(body)
            def do_PUT(self):
                i=int(self.path[1:])
                buf=self.rfile.read(CHUNK)
                if not (0<=i<N and len(buf)==CHUNK and sha(buf)==self.headers['Digest']):return self.send_error(400)
                with disk:
                    if mode!='clean' and i%8==2:time.sleep(.019)
                    with path.open('r+b') as f:
                        f.seek(CHUNK*i);f.write(buf);f.flush();os.fsync(f.fileno())
                    receipts[i]=sha(buf)
                    if i==7 and not lost:
                        lost.append(i)
                        self.close_connection=True
                        return
                self.send(receipts[i].encode())
        class Server(http.server.ThreadingHTTPServer):request_queue_size=32
        srv=Server(('127.0.0.1',0),Handler)
        def req(method,k,body=None):
            con=http.client.HTTPConnection(*srv.server_address,timeout=10)
            try:
                con.request(method,'/'+str(k),body,{'Digest':sha(body)} if body else {})
                r=con.getresponse()
                if r.status!=200:raise RuntimeError(r.status)
                return r.read()
            finally:con.close()
        def part(i):
            start=now()
            b=data[i*CHUNK:i*CHUNK+CHUNK];want=sha(b).encode()
            def put():
                sent.append(len(b));return req('PUT',i,b)
            try:result=put()
            except http.client.RemoteDisconnected:
                result=req('GET',i) if mode=='probe' else put()
            if result!=want:raise RuntimeError('no matching receipt')
            waits.append(now()-start)
        stop=threading.Event()
        def observer():
            while not stop.is_set():
                s=now()
                if req('GET','ping')!=b'ok':raise RuntimeError('probe failed')
                probes.append(now()-s)
                stop.wait(max(0,.020-(now()-s)))
        path.touch()
        thread=threading.Thread(target=srv.serve_forever,args=(.02,));thread.start()
        try:
            start=now()
            with concurrent.futures.ThreadPoolExecutor(workers+1) as pool:
                observer_task=pool.submit(observer)
                try:
                    list(pool.map(part,range(N)))
                    commit=now()
                    actual=sha(path.read_bytes());end=now()
                finally:stop.set()
                observer_task.result()
        finally:srv.shutdown();srv.server_close();thread.join()
        if actual!=digest or lost!=[7] or len(receipts)!=N:raise RuntimeError('incomplete')
        ms=lambda secs:round(secs*1000,2)
        p95=lambda v:ms(sorted(v)[math.ceil(.95*len(v))-1])
        return dict(mode=mode,workers=workers,digest=actual,ready=ms(end-start),readback=ms(end-commit),repeated=sum(sent)-len(data),probeCount=len(probes),probe95=p95(probes),part95=p95(waits),peakMiB=round(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss/(1048576 if sys.platform=='darwin' else 1024),1))
if __name__=='__main__':
    if len(sys.argv)==3:print(json.dumps(measure(int(sys.argv[1]),sys.argv[2])))
    else:
        tasks=[(w,m) for w in [1,4,8] for m in ['clean','queue','probe']]*5
        random.Random(7).shuffle(tasks)
        for w,m in tasks:
            print(subprocess.check_output([sys.executable,__file__,str(w),m],text=True).strip(),flush=True)
