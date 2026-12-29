from playwright.sync_api import sync_playwright
import time,os
with sync_playwright() as api:
 b=api.chromium.launch(channel='chrome',headless=True,args=['--disable-gpu'])
 p=b.new_page(reduced_motion="reduce")
 p.set_default_timeout(9000)
 errs=[]
 p.on("pageerror",lambda e:errs.append(str(e)))
 p.goto(os.getenv("CLOCK_URL","http://127.0.0.1:8177"))
 def click(action):p.locator('[data-action="'+action+'"]:visible').first.click()
 def send(text):
    p.fill('#input',text)
    p.press('#input','Enter')
    p.locator('#input:enabled').wait_for()
 send('Backend Developer')
 click('chooseManual')
 send('one')
 click('manual')
 p.fill('#question','Explain database transactions.')
 p.fill('#minutes','1')
 p.fill('#sectionName','Databases')
 click('saveItem')
 click('review')
 p.select_option('#pace','strict')
 p.fill('#closingSec','48')
 with p.expect_popup() as tab:
    click('approve')
    p.click('#lastSession a')
 t=tab.value
 t.on('pageerror',lambda e:errs.append(str(e)))
 t.click('#begin')
 t.fill('#answer','Server confirmed text')
 t.get_by_text('Saved on server').wait_for()
 t.get_by_text('Please wrap up.',exact=False).wait_for()
 t.reload()
 t.locator('#answer').wait_for()
 assert t.input_value('#answer')=='Server confirmed text'
 assert int(t.inner_text('#slotLeft').split(':')[-1])<=10
 t.context.set_offline(True)
 t.fill('#answer','Unsynced change')
 t.get_by_text('Unsynced',exact=False).wait_for()
 time.sleep(11)
 t.context.set_offline(False)
 t.get_by_text('Thank you').wait_for(timeout=10000)
 click('resumeResults')
 p.locator('dialog summary').first.click()
 report=p.inner_text('dialog')
 assert 'Server confirmed text' in report and 'Unsynced change' not in report and 'Databases' in report and 'Auto-submitted' in report,report
 assert not errs,errs
 print('Browser countdown, warning, reload, offline freeze, reconnect and analytics passed')
 b.close()