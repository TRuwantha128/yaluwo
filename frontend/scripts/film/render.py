import sys,base64,time,http.server,threading,functools,subprocess,os
from playwright.sync_api import sync_playwright
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory='.')); threading.Thread(target=s.serve_forever,daemon=True).start()
q,out,a,b=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); tmp=out.replace('.mp4','.part.mp4')
f=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-crf','14','-preset','veryfast','-pix_fmt','yuv420p',tmp],stdin=subprocess.PIPE)
with sync_playwright() as p:
    br=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=br.new_page(); g.goto(f'http://127.0.0.1:{s.server_port}/film.html?{q}'); g.wait_for_function('window.ok',timeout=90000); t0=time.time()
    for i in range(a,b):
        f.stdin.write(base64.b64decode(g.evaluate(f'shot({i/30})')))
        if i%60==0: print(i,round(time.time()-t0),flush=True)
f.stdin.close(); assert f.wait()==0; os.rename(tmp,out); print('done',out,flush=True)
