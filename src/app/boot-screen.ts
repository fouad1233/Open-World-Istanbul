import type { Kernel } from '@core';

/** The very first picture, already in index.html: progress while the modules start, a clear message when they cannot. */
export function bootScreen(kernel: Kernel): { close(): void; fail(error: unknown): void } {
  const root = document.getElementById('boot')!;
  const bar = root.querySelector('progress')!, line = root.querySelector('p')!;
  const language = kernel.settings.get('language');
  const stop = kernel.events.on('kernel:progress', ({ label, ratio }) => {
    bar.value = ratio;
    line.textContent = label[language];
  });
  return {
    close: () => {
      stop();
      root.style.opacity = '0';
      setTimeout(() => root.remove(), 700);
    },
    fail: (error) => {
      stop();
      const reason = error instanceof Error ? error.message : String(error);
      line.textContent = language === 'tr' ? `Oyun başlatılamadı: ${reason}` : `The game could not start: ${reason}`;
    },
  };
}
