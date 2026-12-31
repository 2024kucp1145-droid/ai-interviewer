export type Signals = {
  camera: string;
  mic: string;
  face: string;
  level: number;
  screen: string;
  sync: string;
};
export function monitor(
  video: HTMLVideoElement,
  send: (data: { session: string; type: string; eventId: string }) => Promise<unknown>,
  update: (patch: Partial<Signals>) => void,
  live: () => boolean,
): {
  start: () => Promise<boolean>;
  stop: () => void;
  share: () => Promise<void>;
  unshare: () => void;
};
