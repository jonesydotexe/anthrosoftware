"""Optional development dependency: jsonschema 4.x."""
from pathlib import Path
import sys,json,runpy,subprocess
from jsonschema import Draft202012Validator
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
from tools.session import Session
folder=root/'core/session'
schema=json.loads((folder/'v1.json').read_text())
assert schema==runpy.run_path(str(folder/'schema.py'))['schema']
Draft202012Validator.check_schema(schema)
def validator(key):
    return Draft202012Validator({'$defs':schema['$defs'],'$ref':'#/$defs/'+key})
request,reply,state,errors,event=map(validator,['request','reply','state','error_log','event'])
s=Session()
for line in subprocess.check_output([sys.executable,str(root/'tests/portfolio.py'),'--examples'],cwd=root).splitlines():
    x=json.loads(line)
    app,op=x['command'].split()
    request.validate(dict(version=1,app=app,operation=op,record=x['input']))
    reply.validate(s.execute(app,op,x['input']))
state.validate(s.state())
s=Session()
for line in (folder/'demo.jsonl').read_text().splitlines():
    req=json.loads(line)
    request.validate(req)
    req.pop('version')
    reply.validate(s.execute(**req))
state.validate(s.state())
errors.validate(s.errors())
assert [e['kind'] for e in s.errors()]==['rejected','recovered']
bad=s.events()[0]
for k,v in [('source','tools.think.move'),('code','retry_ok'),('notes','private')]:
    assert not event.is_valid({**bad,k:v})
print('PASS schema consistency, 125 requests and replies, state, error log and invalid event checks')
