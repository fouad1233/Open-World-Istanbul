/** Smallest key first. Grows as needed and is used again, so searching makes no garbage. */
export class Heap {
  #keys = new Float64Array(1024);
  #values = new Int32Array(1024);
  size = 0;

  clear(): void {
    this.size = 0;
  }

  /** Key of the next value. */
  get key(): number {
    return this.#keys[0];
  }

  push(key: number, value: number): void {
    if (this.size === this.#keys.length) {
      const keys = new Float64Array(this.size * 2), values = new Int32Array(this.size * 2);
      keys.set(this.#keys);
      values.set(this.#values);
      this.#keys = keys, this.#values = values;
    }
    const K = this.#keys, V = this.#values;
    let i = this.size++;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (K[up] <= key) break;
      K[i] = K[up], V[i] = V[up];
      i = up;
    }
    K[i] = key, V[i] = value;
  }

  pop(): number {
    const K = this.#keys, V = this.#values, top = V[0], n = --this.size, key = K[n], value = V[n];
    let i = 0;
    for (;;) {
      let c = i * 2 + 1;
      if (c >= n) break;
      if (c + 1 < n && K[c + 1] < K[c]) c++;
      if (K[c] >= key) break;
      K[i] = K[c], V[i] = V[c];
      i = c;
    }
    K[i] = key, V[i] = value;
    return top;
  }
}
