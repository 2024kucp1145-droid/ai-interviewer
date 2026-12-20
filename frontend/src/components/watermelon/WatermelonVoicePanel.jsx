import React, { useEffect, useState } from 'react';
import { TranscribeVoiceMessage } from '@/components/watermelon/voice-transcribe';

const DEFAULT_TRANSCRIPT =
  'Your hash map gives O(n) lookup. How would you solve this in O(1) auxiliary space if the input array were already sorted?';

export default function WatermelonVoicePanel() {
  const [transcript, setTranscript] = useState(DEFAULT_TRANSCRIPT);

  useEffect(() => {
    const onProbe = (ev) => {
      if (ev?.detail?.q) {
        setTranscript(ev.detail.q);
      }
    };
    window.addEventListener('roundone:voice-probe', onProbe);
    return () => window.removeEventListener('roundone:voice-probe', onProbe);
  }, []);

  return (
    <div className="tw-reset-scope mb-3 rounded-xl border border-[#3a1306]/12 bg-[#fdf4eb]/90 p-3 dark:border-[#ffe8d6]/12 dark:bg-[#1a0d07]/85">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] font-semibold tracking-wider text-[#c94410] dark:text-[#ff834f] uppercase">
          Interactive AI Voice Stream &amp; Live Transcript
        </span>
        <span className="font-mono text-[10px] text-[#7c5343] dark:text-[#a68476]">
          Watermelon Waveform
        </span>
      </div>
      <TranscribeVoiceMessage
        duration={8}
        transcription={transcript}
        defaultShowTranscription={true}
        inlineTranscription={true}
      />
    </div>
  );
}
