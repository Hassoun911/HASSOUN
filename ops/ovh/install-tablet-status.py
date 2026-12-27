"""Update only the Hassoun OVH display handlers. No database migrations."""
import json,os,re,shutil,stat,subprocess,tempfile,time
from pathlib import Path

NAME="hassoun-final-writable"
MARK="/* tablet-resume-v1 */"
def check(ok,msg):
    if not ok: raise RuntimeError(msg)

def patch(src):
    reg="SELECT device_secret,settings_json,revision FROM masjid_displays WHERE device_id=?"
    dev="SELECT device_secret,name,settings_json,revision,pair_code FROM masjid_displays WHERE device_id=?"
    for target in [reg,dev,'"/masjid-displays/register"']:
        check(src.count(target)==1,"Unexpected handler: "+target[:35])
    start=src.index(reg)
    check(0<start-src.index('"/masjid-displays/register"')<1200,"Wrong registration block")
    guard=re.search(r'if\s*\(existing && existing\.device_secret !== data\.deviceSecret\)\s*return (json\d*)\(\{\s*error: "Display secret mismatch"\s*\}, 403\);',src[start:start+650])
    check(guard,"Expected ownership check missing")
    pos=start+guard.end()
    snippet=MARK+"""
    if (existing && data.settings?.displayMode === "native-tablet-grand" &&
        Object.keys(data.settings).every(key => key === "displayMode" || key === "displayMarker")) {
      return """+guard.group(1)+"""({ok:true, deviceId:data.deviceId, pairCode:existing.pair_code, name:existing.name, revision:existing.revision});
    }
"""
    src=src[:pos]+snippet+src[pos:]
    src=src.replace(reg,reg.replace("SELECT ","SELECT name,pair_code,"))
    pos=src.index(dev)
    end=src.find(";",pos)
    check(0<end-pos<500,"Unexpected device query")
    part=src[pos:pos+1700]
    match=re.search(r'pairCode:\s*(\w+)\.pair_code\b',part)
    check(match and "Display not found" in part[:match.start()] and "device_secret" in part[end-pos:match.start()],"Unexpected tablet response")
    var=match.group(1)
    check(re.search(r'const '+re.escape(var)+r' = await [\w.]+\.prepare\("$',src[pos-150:pos]),"Unknown query variable")
    src=src[:pos+match.start()]+"paired: Boolean("+var+".tablet_paired), "+src[pos+match.start():]
    return src.replace(dev,dev.replace(" FROM masjid_displays",",EXISTS(SELECT 1 FROM masjid_display_controllers c WHERE c.device_id=masjid_displays.device_id) AS tablet_paired FROM masjid_displays"))

def docker(*args,stdin=None):
    return subprocess.check_output(["docker",*args],input=stdin,timeout=60)
def healthy():
    try:
        return all(json.loads(subprocess.check_output(["curl","-q","--fail","-s","--max-time","6","-H","Cache-Control: no-cache","https://"+host+"/health"]))["ok"] is True for host in ("api.hassoun.app","wopt-prayer-push.wopt-windsor.workers.dev"))
    except Exception:return False
def restart():
    docker("restart","-t","15",NAME)
    for _ in range(12):
        time.sleep(2)
        if healthy():return
    raise RuntimeError("API health failed")

def main():
    check(os.geteuid()==0 and os.uname().nodename=="vps-470017d8","Host mismatch")
    d=json.loads(docker("inspect",NAME))[0]
    check(d["State"]["Running"] and d["Name"]=="/"+NAME,"API not running")
    mounts={m["Destination"]:Path(m["Source"]) for m in d["Mounts"] if m["Type"]=="bind"}
    check(mounts["/config.json"].is_file() and mounts["/origin.key"].is_file() and mounts["/state"].is_dir(),"Missing mount")
    p=mounts["/app"]/"worker.compiled.mjs"
    check(p.resolve()==p and p.parent==Path("/home/ubuntu/hassoun-web-rehearsal/api-verified-cb6bea4/app"),"Unexpected app path")
    old=p.read_bytes()
    check(docker("exec",NAME,"cat","/app/worker.compiled.mjs")==old and healthy(),"Baseline failed")
    if MARK.encode() in old:
        print("TABLET_STATUS_ALREADY_INSTALLED")
        return
    new=patch(old.decode()).encode()
    docker("exec","-i",NAME,"node","--input-type=module","--check",stdin=new)
    b=Path(tempfile.mkdtemp(prefix="hassoun-tablet-api-",dir="/var/backups"))
    shutil.copy2(p,b/p.name)
    print("BACKUP",b,flush=True)
    meta=p.stat()
    def put(data):
        fd,t=tempfile.mkstemp(dir=p.parent)
        try:
            with os.fdopen(fd,"wb") as f:
                f.write(data)
                f.flush()
                os.fchown(fd,meta.st_uid,meta.st_gid)
                os.fchmod(fd,stat.S_IMODE(meta.st_mode))
                os.fsync(fd)
            os.replace(t,p)
        finally:
            Path(t).unlink(missing_ok=True)
    check(p.read_bytes()==old==(b/p.name).read_bytes(),"Concurrent edit")
    try:
        put(new)
        restart()
        check(docker("exec",NAME,"cat","/app/worker.compiled.mjs")==new,"Deployment mismatch")
    except BaseException:
        if p.read_bytes()==new:
            put(old)
            restart()
            print("API_ROLLED_BACK")
        raise
    print("TABLET_STATUS_INSTALLED BOTH_APIS_HEALTHY")
if __name__=="__main__":main()

