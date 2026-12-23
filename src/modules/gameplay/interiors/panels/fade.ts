import type { GameContext } from '@contracts';

let cover: HTMLElement | null = null;

/** Closes the picture to black or opens it again. Without a page (tests) it returns at once. */
export async function fade(ctx: GameContext, dark: boolean, seconds: number): Promise<void> {
  if (typeof document === 'undefined') return;
  if (!cover) {
    cover = document.createElement('div');
    cover.className = 'interior-fade';
    cover.style.cssText = 'position:fixed;inset:0;background:#050403;opacity:0;pointer-events:none';
    const ui = ctx.services.tryGet('ui');
    if (ui) ui.mount('loading', cover);
    else document.body.append(cover);
    // The first value must be painted before the transition starts.
    cover.getBoundingClientRect();
  }
  cover.style.transition = `opacity ${seconds}s ease-in-out`;
  cover.style.opacity = dark ? '1' : '0';
  await new Promise((done) => setTimeout(done, seconds * 1000));
}

export function removeFade(): void {
  cover?.remove();
  cover = null;
}
