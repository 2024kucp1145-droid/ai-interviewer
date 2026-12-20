import { env } from '@huggingface/transformers';
import { KokoroTTS } from 'kokoro-js';

async function prepare() {
  // Use the ONNX runtime bundled by Vite instead of fetching a second copy from a CDN.
  env.backends.onnx.wasm.wasmPaths = {};
  const model = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
    device: 'wasm',
    dtype: 'q8',
    progress_callback(info) {
      if (
        info.status === 'progress' &&
        info.file.endsWith('.onnx') &&
        Number.isFinite(info.progress)
      ) {
        self.postMessage({ progress: Math.round(info.progress) });
      }
    },
  });
  const preview = await model.generate('Hello. Can you hear me?', { voice: 'af_heart' });
  self.onmessage = async ({ data }: MessageEvent<{ text: string; id: number }>) => {
    try {
      const audio = await model.generate(data.text, { voice: 'af_heart', speed: 1 });
      self.postMessage({ id: data.id, blob: audio.toBlob() });
    } catch {
      self.postMessage({ error: true });
    }
  };
  self.postMessage({ ready: true, preview: preview.toBlob() });
}

void prepare().catch(() => self.postMessage({ error: true }));
