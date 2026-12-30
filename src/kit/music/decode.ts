let device: AudioContext | null = null;

/**
 * Samples of a whole file. A context decodes to its own rate, so one made for `rate` keeps a recording as small as it was stored.
 * The program without a browser (`native/`) has no offline context and decodes at the rate of the device.
 */
export function decodeRecording(file: ArrayBuffer, rate: number): Promise<AudioBuffer> {
  const context = typeof OfflineAudioContext === 'undefined' ? (device ??= new AudioContext()) : new OfflineAudioContext(1, 1, rate);
  return context.decodeAudioData(file);
}
