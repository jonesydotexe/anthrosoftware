"""Exercise the opt-in wrapper against the actual portfolio examples."""
import io
import json
from pathlib import Path
import subprocess
import sys
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from tools.session import COMMANDS, DOMAINS, Session, serve

def cli(*args, data=b''):
    return subprocess.run([sys.executable, "-B", *args], cwd=ROOT, input=data,
                          capture_output=True, check=True, timeout=20).stdout

examples = [json.loads(x) for x in cli("tests/portfolio.py","--examples").splitlines()]
assert len(examples) == len(DOMAINS) == 125
assert {tuple(x["command"].split()) for x in examples} == DOMAINS.keys()
assert len(COMMANDS) == 25 and len(set(DOMAINS.values())) == 5
stream = b""
for x in examples:
    app, op = x["command"].split()
    stream += (json.dumps(dict(version=1,app=app,operation=op,record=x["input"]))+"\n").encode()
replies = cli("-m","tools.session",data=stream).splitlines()
assert len(replies)==125
for i,(x,line) in enumerate(zip(examples,replies),1):
    app,op = x["command"].split()
    r=json.loads(line)
    assert r["result"]==json.loads(cli("anthro",app,op,data=(json.dumps(x["input"])+"\n").encode()))
    e=r["event"]
    assert e["source"]==f"{DOMAINS[app,op]}.{app}.{op}" and e["step"]==e["revision"]==i
    assert e["kind"]=="outcome"
print("PASS 125/125 session outputs equal launcher outputs")
s=Session(retention=512)
for app,op in DOMAINS:
    failure=s.execute(app,op,{})
    assert failure["event"]["kind"]=="rejected" and failure["result"] is None
    row=next(x for x in examples if x["command"]==app+" "+op)["input"]
    with patch.dict(COMMANDS,{app:lambda *_: 1/0}):
        fault=s.execute(app,op,row)
    assert fault["event"]["kind"]=="fault"
    retry=s.execute(app,op,row,retry_of=fault["event"]["step"])
    assert retry["event"]["kind"] in ("recovered","outcome")
assert s.state()["revision"]==125
print("PASS all 125 rejection, injected fault and retry paths")
t=Session()
def go(app,op,record,**opts):
    return t.execute(app,op,record,**opts)["event"]
a=t.execute('create','build',{'brief':'PRIVATE','constraints':{'count':3}})
a['result'].clear()
a['event'].clear()
bind={'world_specification':{'from':'create.build','step':1,'field':'world_specification'}}
assert go('explore','navigate',{'target':'p3'},bindings=bind)['kind']=='outcome'
assert go('explore','navigate',{},expected_revision=0)['code']=='stale_revision'
assert go('create','build',{'brief':'B'})['revision']==3
assert go('explore','navigate',{'target':'p3'},bindings=bind)['code']=='invalid_binding'
assert go('learn','practise',{'criteria':{'prompt':'PRIVATE','answer':'private'},
        'attempt':{'date':'2026-01-01','response':'SECRET'}})['code']=='practice_miss'
assert go('assess','evaluate',{'observations':[7],'criteria':{'max':6}})['code']=='limit_missed'
assert go('verify','validate',{'claim':'A','evidence':{},'criteria':{'required':['x']}})['code']=='missing_evidence'
assert go('plan','schedule',{'tasks':{'a':{'minutes':3}},'constraints':{'deadline':2}})['code']=='schedule_conflict'
assert len(t.errors())==2
assert all(x not in json.dumps(t.events()) for x in ['PRIVATE','SECRET','private'])
bad=go('think','reason',{})['step']
assert go('think','question',{'question':'x'},retry_of=bad)['code']=='invalid_retry'
assert go('think','reason',{'question':'x'},retry_of=bad)['kind']=='recovered'
assert go('think','reason',{'question':'x'},retry_of=bad)['code']=='invalid_retry'
t.state()['latest'].clear()
t.events()[0].clear()
assert t.state()['latest'] and t.events()[0]
assert Session().state()['latest']=={}
u=Session(1)
for i in range(2): u.execute('think','reason',{})
assert len(u.errors())==1 and u.errors()[0]['step']==2
out=io.StringIO()
serve(io.BytesIO(b'{}\n{"version":1,"version":1}\n{"version":1,"app":"x","operation":"y","record":{}}\n'
    b'{"version":1,"app":"assess","operation":"evaluate","record":{"observations":[10000000000000000.1],"criteria":{"max":10000000000000000}}}\n'),out)
lines=list(map(json.loads,out.getvalue().splitlines()))
assert len(lines)==4 and all(r['error']=='invalid_envelope' for r in lines[:3])
assert lines[3]['event']['code']=='limit_missed'
print('PASS bindings, stale references, version checks, retention, private outcomes, snapshot isolation and decimals')
