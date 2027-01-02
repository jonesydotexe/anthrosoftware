"""Regenerate JSON Schema from the active operation registry, without dependencies."""
import json
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]))
from tools.session import DOMAINS, CODES

def obj(**properties):
    return dict(type='object',properties=properties,required=list(properties),additionalProperties=False)

def ref(name):
    return {'$ref':'#/$defs/'+name}

def union(*choices):
    return {'oneOf':list(choices)}

version={'const':1}
step=dict(type='integer',minimum=1)
revision=dict(type='integer',minimum=0)
run=dict(type='string',pattern='^[0-9a-f]{32}$')
sources=sorted(f'{d}.{a}.{o}' for (a,o),d in DOMAINS.items())
keys=sorted(f'{a}.{o}' for a,o in DOMAINS)
event=obj(version=version,run=run,step=step,revision=revision,source=dict(enum=sources),
          kind=dict(enum=list(CODES)),code=dict(type='string'),retry_of=union(step,dict(type='null')))
event['oneOf']=[dict(properties={'kind':{'const':kind},'code':dict(enum=sorted(codes))})
                for kind,codes in CODES.items()]
event['allOf']=[{'if':{'properties':{'kind':{'const':'recovered'}}},'then':{'properties':{'retry_of':step}}}]
binding=obj(**{'from':dict(enum=keys),'field':dict(type='string'),'step':step})
request=obj(version=version,app=dict(type='string'),operation=dict(type='string'),record=dict(type='object'))
request['properties'].update(expected_revision=revision,retry_of=step,bindings=dict(type='object',additionalProperties=binding))
request['oneOf']=[dict(properties={'app':{'const':a},'operation':{'enum':sorted(o for x,o in DOMAINS if x==a)}})
                  for a in sorted({x for x,_ in DOMAINS})]
state=obj(version=version,run=run,revision=revision,step=revision,
          latest=dict(type='object',propertyNames=dict(enum=keys),
                      additionalProperties=obj(step=step,result=dict(type='object'))))
error={'allOf':[ref('event'),dict(properties={'kind':dict(enum=['fault','rejected','recovered'])})]}
reply=union(obj(event=ref('event'),result=dict(type=['object','null'])),
            obj(version=version,error={'const':'invalid_envelope'}))
schema={'$schema':'https://json-schema.org/draft/2020-12/schema',
        '$defs':dict(event=event,state=state,error=error,request=request,reply=reply,
                     error_log=dict(type='array',items=ref('error'))),
        'oneOf':[ref(k) for k in ('request','reply','state','event','error_log')]}
if __name__=='__main__':
    print(json.dumps(schema,indent=2))
