const $ = (id) => document.getElementById(id),
  menu = $('menu'),
  main = document.querySelector('main'),
  frames = new Map();
const draft = { ...structuredClone(examples[14]), minutes: 10, marks: 10, approved: false };
for (const [name, items] of [
  ['Practice tasks', examples.slice(0, 8)],
  ['Recruiter studio', examples.slice(8, 10)],
  ['Interview rooms', examples.slice(10)],
]) {
  const group = document.createElement('optgroup');
  group.label = name;
  items.forEach((v) => group.append(new Option(v.title)));
  menu.append(group);
}
let mobile = innerWidth < 620;
const slug = (v) => v.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const selectedRoom = new URLSearchParams(location.search).get('room') || location.hash.slice(1);
let index = Math.max(
  0,
  examples.findIndex((v) => selectedRoom === slug(v)),
);
function forget(i) {
  frames.get(i)?.remove();
  frames.delete(i);
}
window.gallery = {
  task(i) {
    return structuredClone(i === 9 ? draft : examples[i]);
  },
  edit() {
    index = 8;
    show();
  },
  save(question) {
    Object.assign(draft, question, { approved: false });
    forget(9);
  },
  preview() {
    index = 9;
    show();
  },
  approve() {
    draft.approved = true;
    frames.get(8)?.contentWindow.displayApproval?.();
  },
  draft() {
    return structuredClone(draft);
  },
};
const loading = document.createElement('div');
loading.className = 'roomLoader';
loading.setAttribute('role', 'status');
main.before(loading);
let waiting;
function show() {
  menu.selectedIndex = index;
  const task = examples[index];
  for (const [i, f] of frames) {
    if (i !== index && !f.hidden) f.contentWindow.pausePractice?.();
    f.hidden = i !== index;
  }
  if (!frames.has(index)) {
    const f = document.createElement('iframe');
    f.title = task.title;
    f.dataset.index = index;
    f.srcdoc =
      '<!doctype html><html lang="en"><head>' +
      $('task').innerHTML +
      '</head><body class="candidate"></body></html>';
    main.append(f);
    frames.set(index, f);
  }
  const current = frames.get(index);
  current.hidden = false;
  clearTimeout(waiting);
  const ready = () => current.contentDocument?.querySelector('.wbPreviewContent');
  loading.hidden = Boolean(ready());
  if (!loading.hidden) {
    loading.textContent = 'Loading ' + task.title + '…';
    const retry = () => {
      if (current !== frames.get(index) || ready()) return;
      const button = document.createElement('button');
      button.textContent = 'Retry';
      button.onclick = () => {
        forget(index);
        show();
      };
      loading.replaceChildren('Room is taking longer than expected. ', button);
    };
    waiting = setTimeout(retry, 10000);
    current.onload = () => {
      if (current !== frames.get(index)) return;
      clearTimeout(waiting);
      if (ready()) loading.hidden = true;
      else retry();
    };
  }
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.hash = '';
    if (index) url.searchParams.set('room', slug(task));
    else url.searchParams.delete('room');
    history.replaceState(null, '', url);
  }
  main.className = mobile ? 'mobile' : 'desktop';
  $('desk').setAttribute('aria-pressed', !mobile);
  $('mob').setAttribute('aria-pressed', mobile);
  $('position').textContent = index + 1 + ' / ' + examples.length;
}
function move(step) {
  index = (index + step + examples.length) % examples.length;
  show();
}
menu.onchange = () => {
  index = menu.selectedIndex;
  show();
};
$('desk').onclick = () => {
  mobile = false;
  show();
};
$('mob').onclick = () => {
  mobile = true;
  show();
};
$('prev').onclick = () => move(-1);
$('next').onclick = () => move(1);
function zoom(active) {
  document.body.classList.toggle('zoom', active);
  $('restore').hidden = !active;
  if (!active) $('wide').focus();
}
$('wide').onclick = async () => {
  zoom(true);
  try {
    await document.documentElement.requestFullscreen();
  } catch {}
};
$('restore').onclick = () => {
  if (document.fullscreenElement) document.exitFullscreen();
  zoom(false);
};
document.addEventListener('fullscreenchange', () => zoom(!!document.fullscreenElement));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') zoom(false);
  if (e.target !== menu && e.key === 'ArrowRight') move(1);
  if (e.target !== menu && e.key === 'ArrowLeft') move(-1);
});
show();
