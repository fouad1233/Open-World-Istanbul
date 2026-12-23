/** All window pictures on one sheet. */
import { paintWindows } from '../paint/themes.ts';

const { width, height, layers, data } = paintWindows(1), columns = 6, canvas = document.querySelector('canvas')!, c = canvas.getContext('2d')!;
canvas.width = width * columns;
canvas.height = height * Math.ceil(layers / columns);
for (let i = 0; i < layers; i++) {
  const bitmap = await createImageBitmap(new ImageData(new Uint8ClampedArray(data.buffer, i * width * height * 4, width * height * 4), width, height));
  c.drawImage(bitmap, (i % columns) * width, Math.floor(i / columns) * height);
}
(window as never as { __shot: object }).__shot = { done: true, report: { layers } };
