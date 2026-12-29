"""Run pure JS functions in a fresh, bounded interpreter for each example."""
import json, math
import quickjs

def parse(raw):
    def check(value):
        if isinstance(value, float) and not math.isfinite(value): raise ValueError()
        if isinstance(value, int) and abs(value)>9007199254740991: raise ValueError()
        if isinstance(value,list):
            for item in value: check(item)
        if isinstance(value,dict):
            for item in value.values(): check(item)
    data=json.loads(raw)
    check(data)
    return data

def canonical(value):
    return json.dumps(value, sort_keys=True, separators=(',',':'))

def run(code,tests):
    results=[]
    for case in tests:
        try:
            arg=parse(case.input)
            target=parse(case.expected)
            ctx=quickjs.Context()
            ctx.set_memory_limit(12*1024*1024)
            ctx.set_max_stack_size(256*1024)
            ctx.set_time_limit(.2)
            ctx.eval('"use strict";\n'+code)
            raw=ctx.eval('JSON.stringify(solve(JSON.parse('+json.dumps(json.dumps(arg))+')))')
            if not isinstance(raw,str) or len(raw)>8192:
                raise ValueError('Return one JSON value under 8 KB.')
            value=parse(raw)
            results.append(dict(ok=canonical(value)==canonical(target),actual=raw))
        except Exception as e:
            results.append(dict(ok=False,error=str(e)[:240] or 'Invalid input, output or resource limit'))
    return results

if __name__=='__main__':
    import sys
    from types import SimpleNamespace
    req=json.load(sys.stdin)
    print(json.dumps(run(req['code'],[SimpleNamespace(**t) for t in req['tests']])))
