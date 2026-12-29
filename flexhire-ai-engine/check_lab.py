from playwright.sync_api import sync_playwright
import os
base=os.getenv('LAB_URL','http://127.0.0.1:8177')
with sync_playwright() as api:
 b=api.chromium.launch(channel='chrome',headless=True,args=['--disable-gpu'])
 p=b.new_page(reduced_motion='reduce')
 p.set_default_timeout(8500)
 p.on("pageerror",lambda e:print(str(e)[:190]))
 p.on("console",lambda m:print(m.text[:180]) if m.type=="error" else None)
 p.goto(base)
 def click(label):p.get_by_role("button",name=label,exact=True).first.click()
 for text,mode in [('Design a scalable chat app','whiteboard'),('Analyze the dataset','notebook'),('Fix across multiple files','repo')]:
    assert p.evaluate('s=>predictMode(s).m',text)==mode
 qs=[dict(text='Task '+m,id=m,kind='repo' if m=='repo' else 'voice',mode=m,difficulty='medium',minutes=4,fallback=True) for m in ['whiteboard','repo','notebook','sql']]
 qs[1].update(repo='https://github.com/demo/test/blob/'+'a'*40+'/a.js',files={'a.js':'const a = 1','b.js':'let b = 2'})
 qs[3].update(tables={'t':[{'n':1}]})
 result=p.request.post(base+'/api/approve',data=dict(role='Data',items=qs,count=4)).json()
 p.goto(base+'/candidate.html#'+result['candidateRoom'])
 click('Start interview')
 click('+ Server')
 click('+ Database')
 click('Arrow')
 p.locator('.paper g').first.click()
 assert p.locator('.paper line').count()==1
 p.reload()
 p.locator('.paper line').wait_for(state='attached')
 click('Submit answer')
 p.fill('.ide textarea','const a = 8')
 click('b.js')
 p.fill('.ide textarea','let b = 5')
 click('a.js')
 assert p.input_value('.ide textarea')=='const a = 8'
 click('Submit answer')
 p.fill('.cells textarea >> nth=0','print(len(rows))')
 p.fill('.cells textarea >> nth=1','chart(["A","B"],[3,5])')
 click('Run all')
 p.locator("#labBody .boardTools button:last-child:enabled").wait_for(timeout=30000)
 print(p.inner_text('.kernelStatus'),p.locator('.output').all_inner_texts())
 assert p.locator('meter').count()==2
 click('Submit answer')
 p.once('dialog',lambda d:d.accept())
 click('Use written backup')
 p.get_by_text('Written alternative:',exact=False).wait_for()
 p.fill('#answer','Example')
 click('Submit answer')
 p.get_by_text("Thank you").wait_for()
 print('Labs passed')
 b.close()