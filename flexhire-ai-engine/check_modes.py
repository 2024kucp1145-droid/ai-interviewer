from playwright.sync_api import sync_playwright

with sync_playwright() as api:
    b = api.chromium.launch(channel="chrome",headless=True,args=["--disable-gpu"])
    p = b.new_page(reduced_motion="reduce")
    p.set_default_timeout(4000)
    turns = []
    def mock(route):
        turns.append(route.request.post_data_json)
        if len(turns)==3:
            return route.fulfill(status=422,json={"detail":"Groq limit reached. Retry in 20 seconds."})
        route.fulfill(json={"draft":{"role":"React Developer","items":[dict(id="a",text="How do hooks work?",kind="voice",minutes=5)],"count":1,"budget":5},"reply":"Added one question."})
    p.route("**/api/turn",mock)
    p.route("**/api/status",lambda r:r.fulfill(json={"provider":"Groq · GPT-OSS 120B"}))
    def click(a):
        p.locator("[data-action="+a+"]:visible").first.click()
    def send(text):
        p.locator("#input").fill(text)
        p.locator("#input").press("Enter")
        p.locator("#input:enabled").wait_for()
    p.goto("http://127.0.0.1:8176/")
    send("Web Developer")
    assert p.locator("[data-action=chooseAI]").is_visible() and not turns
    p.reload()
    click("chooseManual")
    send("two")
    click("manual")
    assert p.locator("#question").is_visible() and not turns
    click("close")
    click("reset")
    click("clear")
    send("React Developer, 1 question in 5 minutes")
    assert not turns
    click("chooseAI")
    p.locator(".draftRow").wait_for()
    assert p.locator(".timeRow").count()==1
    click("saveTimes")
    assert len(turns)==1 and turns[0]["count"]==1
    click("reset")
    click("clear")
    click("role")
    click("chooseAI")
    assert len(turns)==1
    send("one")
    p.locator(".draftRow").wait_for()
    assert p.locator(".timeRow").count()==1
    click("saveTimes")
    assert len(turns)==2
    print("Manual, reload, AI with and without count passed")
    click("reset")
    click("clear")
    send("React Developer, 1 question in 5 minutes")
    click("chooseAI")
    p.get_by_text("Groq limit reached. Retry in 20 seconds.",exact=False).first.wait_for()
    assert not p.locator(".draftRow").count()
    click("chooseAI")
    p.locator(".draftRow").wait_for()
    assert p.locator(".timeRow").count()==1
    click("saveTimes")
    assert turns[2]["role"]==turns[3]["role"] and turns[3]["count"]==1
    print("Retry after simulated quota error passed")
    b.close()
