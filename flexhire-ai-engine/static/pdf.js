async function readPDF(f, active = () => true) {
  let task;
  try {
    if (!/\.pdf$/i.test(f.name) || f.size > 5242880 || !f.size)
      throw Error('Choose a non-empty PDF up to 5 MB.');
    const data = new Uint8Array(await f.arrayBuffer());
    if (!new TextDecoder().decode(data.slice(0, 1024)).includes('%PDF-'))
      throw Error('The file is not a valid PDF.');

    const pdf = await import('/pdfjs/pdf.mjs');
    pdf.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.mjs';
    task = pdf.getDocument({
      data,
      isEvalSupported: false,
      disableFontFace: true,
      stopAtErrors: true,
    });
    const doc = await task.promise;
    if (!doc.numPages || doc.numPages > 15) throw Error('Choose a PDF with 1 to 15 pages.');
    const pages = [];
    for (let n = 1; n <= doc.numPages; n++) {
      if (!active()) return;
      const page = await doc.getPage(n);
      const { items } = await page.getTextContent();
      let text = '',
        last = null;
      for (const item of items) {
        if (!item.str) continue;
        if (last) {
          const same = Math.abs(item.transform[5] - last.transform[5]) < 3;
          const gap = item.transform[4] - last.transform[4] - last.width;
          text += last.hasEOL || !same ? '\n' : gap > 1.5 ? ' ' : '';
        }
        text += item.str;
        last = item;
      }
      page.cleanup();
      pages.push(
        text
          .replace(/\S+@\S+/g, '')
          .replace(/\+?\d[\d -]{8,}\d/g, '')
          .replace(/[ \t]+/g, ' ')
          .trim(),
      );
      if (pages.join('\n').length > 60000)
        throw Error('Choose a document under 60,000 characters.');
    }
    if (!pages.join('').trim()) throw Error('No readable text. Scanned PDFs need OCR.');
    return pages;
  } finally {
    if (task) await task.destroy();
  }
}
