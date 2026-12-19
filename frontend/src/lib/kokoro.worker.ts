import { KokoroTTS } from 'kokoro-js';

async function prepare() {
  const model = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
    device: 'wasm', dtype: 'q8',
  });
  // Load the voice and initialize the runtime before the first interview turn.
  await model.generate('Hello.', { voice: 'af_heart' });
  self.onmessage = async ({ data }: MessageEvent<{ text: string; id: number }>) => {
    try {
      const audio = await model.generate(data.text, { voice: 'af_heart', speed: 1 });
      self.postMessage({ id: data.id, blob: audio.toBlob() });
    } catch {
      self.postMessage({ error: true });
    }
  };
  self.postMessage({ ready: true });
}

void prepare().catch(() => self.postMessage({ error: true }));
