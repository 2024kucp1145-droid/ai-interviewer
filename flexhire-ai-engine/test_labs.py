from test_formats import question, publish, post
from engine import formats

def test_fallback(monkeypatch):
    monkeypatch.setenv('STUDIO_SUPPORTED_MODES','voice,written')
    assert publish(question('whiteboard')).status_code==422
    room=publish(question('whiteboard',fallback=True)).json()['candidateRoom']
    session=post('candidate/start',room=room).json()['session']
    assert post('candidate/ready',session=session,turn=0).json()['question']['mode']=='written'
    assert post('candidate/recover',session=session,turn=0).json()['turn']==0


def test_no_silent_change():
    room=publish(question('whiteboard')).json()['candidateRoom']
    session=post('candidate/start',room=room).json()['session']
    assert post('candidate/ready',session=session,turn=0,backup=True).status_code==409


def test_hint(monkeypatch):
    monkeypatch.setattr(formats,'provider',lambda:'AI')
    monkeypatch.setattr(formats,'generate',lambda *args:dict(category='paste solution'))
    assert post('workspaces/hint',mode='repo',text='test',step=0).json()['tip']==formats.HINTS['repo'][0]
