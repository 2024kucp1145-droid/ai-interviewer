from playwright.sync_api import sync_playwright
with sync_playwright() as api:
 b=api.chromium.launch(channel="chrome",headless=True,args=["--disable-gpu"])
 p=b.new_page(reduced_motion="reduce")
 p.set_default_timeout(8000)
 errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto("http://127.0.0.1:8177")
 def click(a):p.locator('[data-action="'+a+'"]:visible').first.click()
 def send(t):
    p.fill('#input',t)
    p.press('#input','Enter')
    p.locator('#input:enabled').wait_for()
 send('Backend Developer')
 click('chooseManual')
 send('two')
 for text in ['Design a scalable queue','Analyze this dataset']:
    click('manual')
    p.fill('#question',text)
    p.check('#backup')
    if 'dataset' in text:
        p.set_input_files('#seedCSV',dict(name='a.csv',mimeType='text/csv',buffer=b'id,score\n1,3\n2,4'))
        p.get_by_text('Starter CSV',exact=False).wait_for()
    click('saveItem')
    p.locator('.draftRow').last.locator('[data-action=see]').click()
    p.locator('#labBody').wait_for()
    click('chat')
 click('review')
 with p.expect_download():click('approve')
 with p.expect_popup() as t:p.click('#lastSession a')
 c=t.value
 c.click('#begin')
 c.get_by_text('+ Client',exact=True).click()
 c.click('#sendAnswer')
 c.locator('.cells textarea').first.fill('print(rows)')
 c.click('#sendAnswer')
 c.get_by_text('Thank you').wait_for()
 click('resumeResults')
 p.locator('dialog summary').first.click()
 p.locator('.labReport svg').wait_for()
 assert 'print(rows)' in p.inner_text('dialog')
 assert not errors,errors
 print('Recruiter previews, uploaded CSV and reports passed')
 b.close()