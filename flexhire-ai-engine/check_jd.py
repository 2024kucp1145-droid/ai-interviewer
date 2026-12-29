"""Synthetic PDF flow. Use --live only for the free-plan Groq smoke check."""
import json,sys
from playwright.sync_api import sync_playwright

live="--live" in sys.argv
with sync_playwright() as api:
    b=api.chromium.launch(channel="chrome",headless=True,args=["--disable-gpu"])
    p=b.new_page(reduced_motion="reduce")
    p.set_default_timeout(90000 if live else 9000)
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    def pdf(html):
        p.set_content(html)
        return p.pdf()
    invalid=pdf("<h1>Invoice</h1><p>Your outstanding amount is due in seven days. Please send the payment.</p>")
    valid=pdf("<h1>Frontend Developer</h1><p>Build accessible dashboards.</p><p>Required skills: React, TypeScript</p><div style='break-before:page'>Preferred: SQL</div>")
    p.goto("http://127.0.0.1:"+("8176" if live else "8177"))
    def click(action):
        p.locator('[data-action="'+action+'"]:visible').first.click()
    def file(data):
        return dict(name="jd.pdf",mimeType="application/pdf",buffer=data)
    p.set_viewport_size(dict(width=390,height=844))
    with p.expect_file_chooser() as picker:
        click("attachPDF")
    picker.value.set_files(file(b"invalid"))
    p.locator("#pdfStatus").filter(has_text="not a valid PDF").wait_for()
    assert p.locator('[data-action="useBrief"]').is_disabled()
    p.locator('#jdFile').set_input_files(file(invalid))
    p.locator("#pdfStatus").filter(has_text="different document").wait_for()
    assert p.locator('[data-action="useBrief"]').is_disabled()
    p.locator('#jdFile').set_input_files(file(valid))
    p.locator("#pdfStatus").filter(has_text="Review").wait_for()
    assert p.locator(".jdSkill").count()==3
    assert "Page 2" in p.locator(".jdSkill").last.inner_text()
    assert p.locator(".jdSkill input:checked").count()==2
    assert p.locator("dialog").evaluate("(d)=>d.scrollWidth<=d.clientWidth+1")
    click("useBrief")
    p.set_viewport_size(dict(width=1280,height=850))
    click("chooseAI" if live else "chooseManual")
    p.locator('[data-action="count"][data-index="3"]').click()
    if not live:click("jdSkills")
    click("saveTimes")
    p.locator(".draftRow").nth(2).wait_for()
    assert len(set(p.locator(".draftRow summary").all_inner_texts()))==3
    click("coverage")
    assert "Q1" in p.locator("dialog").inner_text()
    click("close")
    click("review")
    with p.expect_download() as dl: click("approve")
    plan=json.loads(dl.value.path().read_text(encoding="utf8"))
    print([(q["source"] if "source" in q else "",q["skillId"],q["text"][:99]) for q in plan["items"]])
    assert len(plan["jd"]["skills"])==3 and all(q["expectedPoints"] and q["rubric"] for q in plan["items"])
    click("delete")
    assert "Missing required skills" in p.locator("#draftStatus").inner_text()
    assert p.locator("#finish").is_disabled()
    assert not errors,errors
    b.close()
    print("Attachment, invalid files, two pages, skill links, coverage and export passed")
