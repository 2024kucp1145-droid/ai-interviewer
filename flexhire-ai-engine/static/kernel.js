function kernel() {
  self.onmessage = async (e) => {
    const { assets, cells, csv } = e.data;
    const blob = (name) =>
      URL.createObjectURL(new Blob([assets[name]], { type: 'text/javascript' }));
    const send = self.postMessage.bind(self);
    try {
      const scripts = importScripts.bind(self);
      self.importScripts = () => scripts(blob('pyodide.asm.js'));
      self.fetch = async (url) => {
        const name = String(url.url || url)
          .split('/')
          .pop();
        if (!Object.hasOwn(assets, name)) throw Error('Offline kernel');
        return new Response(assets[name], {
          headers: {
            'Content-Type': name.endsWith('wasm') ? 'application/wasm' : 'application/octet-stream',
          },
        });
      };
      scripts(blob('pyodide.js'));
      let lines = [];
      const out = (x) => {
        if (lines.length < 100) lines.push(String(x).slice(0, 500));
      };
      const py = await loadPyodide({
        indexURL: 'https://local.invalid/',
        stdout: out,
        stderr: out,
      });
      py.FS.writeFile('/data.csv', csv);
      py.runPython(
        "import csv, statistics, json\nwith open('/data.csv',encoding='utf-8-sig') as f: rows=list(csv.DictReader(f))\ndef chart(labels,values): print('CHART:'+json.dumps([list(labels)[:30],list(values)[:30]]))",
      );
      send({ ready: true });
      for (let i = 0; i < cells.length; i++) {
        lines = [];
        try {
          const v = py.runPython(cells[i]);
          if (v !== undefined) {
            out(v);
            v?.destroy?.();
          }
        } catch (err) {
          out(String(err).slice(-1500));
          send({ i, lines });
          break;
        }
        send({ i, lines });
      }
      send({ done: true });
    } catch (err) {
      send({ error: String(err).slice(-400) });
    }
  };
}
window.onmessage = (e) => {
  if (e.source !== parent) return;
  const worker = new Worker(
    URL.createObjectURL(new Blob(['(' + kernel.toString() + ')()'], { type: 'text/javascript' })),
  );
  const stop = () => worker.terminate();
  worker.onmessage = (event) => {
    parent.postMessage(event.data, '*');
    if (event.data.done || event.data.error) stop();
  };
  worker.onerror = () => {
    stop();
    parent.postMessage({ error: 'Python worker unavailable' }, '*');
  };
  worker.postMessage(e.data);
};
