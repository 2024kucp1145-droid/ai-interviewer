"""Run against a Vite build with synthetic media and an isolated mock interview."""
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright
import os

root = Path(os.getenv('INTEGRITY_BUILD', 'frontend/public')).resolve()
origin = 'http://127.0.0.1:5173'
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--disable-gpu'])
    for width in (390,1280):
        seen=[]
        errors=[]
        page=browser.new_page(viewport={'width':width,'height':900})
        page.set_default_timeout(7000)
        page.on('pageerror',lambda e:errors.append(str(e)))
        def handle(route):
            url=urlsplit(route.request.url)
            if not route.request.url.startswith(origin+'/'):
                return route.abort()
            if url.path.startswith('/interview/'):
                return route.fulfill(path=root/'index.html')
            if url.path.startswith('/assets/'):
                return route.fulfill(path=root/url.path[1:])
            if url.path.endswith('/integrity'):
                seen.append(route.request.post_data_json)
                return route.fulfill(json={'logged':True})
            if url.path.startswith('/i/'):
                return route.fulfill(json={'state':'in_progress','consentAccepted':True,'turns':[],'question_mode':'prompt_studio','job_title':'Engineer','max_minutes':20})
            return route.fulfill(json={})
        page.route('**/*',handle)
        page.add_init_script("""window.FaceDetector=class {async detect(){return window.group?[{},{}]:[{boundingBox:{x:100,width:80}}]}};
        const get=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        window.tracks=[];
        navigator.mediaDevices.getDisplayMedia=async ()=>{
            const share=await get({video:true}); window.display=share.getVideoTracks()[0];return share;
        };
        navigator.mediaDevices.getUserMedia=async opts=>{
          if(!window.permitted)throw new DOMException('Denied','NotAllowedError');
          const stream=await get(opts);window.tracks.push(...stream.getTracks());return stream;
        };""")
        page.goto(origin+'/interview/qa-integrity')
        panel=page.locator('.fh-integrity')
        try:
            panel.wait_for()
            assert panel.get_by_text('Enable checks').is_disabled() and not seen
            panel.get_by_role('checkbox').check()
            panel.get_by_text('Enable checks').click()
            panel.get_by_text('Access denied',exact=False).wait_for()
            assert not seen
            page.evaluate('window.permitted=true')
            panel.get_by_role('checkbox').check()
            panel.get_by_text('Retry checks').click()
            panel.get_by_text('One face in frame').wait_for()
            assert panel.evaluate('(el)=>el.scrollWidth<=el.clientWidth+1')
            assert seen[0]['type']=='start'
            if os.getenv('INTEGRITY_SCREEN'):
                panel.screenshot(path=str(root/f'panel-{width}.png'))
            if width==1280:
                with page.expect_response('**/integrity'):
                    panel.get_by_text('Share screen').click()
                assert seen[-1]['type']=='screen_start'
                with page.expect_response('**/integrity'):
                    panel.get_by_text('Stop sharing').click()
                assert seen[-1]['type']=='screen_end' and page.evaluate('window.display.readyState==="ended"')
                page.get_by_text('Begin in fullscreen').click()
                panel.get_by_text('Details').click()
                with page.expect_response('**/integrity'):
                    page.evaluate('window.group=true')
                assert seen[-1]['type']=='multiple_faces'
                assert all(set(event)=={'type','eventId','session'} for event in seen)
            with page.expect_response('**/integrity'):
                panel.get_by_text('Stop checks').click()
            page.wait_for_function('window.tracks.length===2 && window.tracks.every(t=>t.readyState==="ended")')
            assert seen[-1]['type']=='stop' and not errors,(seen,errors)
            print('OK',width,'consent, denial, retry, preview, fit, stop, tracks released')
        except Exception:
            print(errors,page.locator('body').inner_text()[:500],seen)
            raise
        page.close()
    browser.close()
