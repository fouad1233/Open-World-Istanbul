import type { ServiceMap, ServiceName, ServiceRegistry } from '@contracts';

/** Name -> implementation. Modules meet here instead of importing each other. */
export class Services implements ServiceRegistry {
  readonly #services = new Map<ServiceName, unknown>();

  provide<K extends ServiceName>(name: K, service: ServiceMap[K]): void {
    if (this.#services.has(name)) throw new Error(`Service "${name}" is already provided`);
    this.#services.set(name, service);
  }

  get<K extends ServiceName>(name: K): ServiceMap[K] {
    const service = this.#services.get(name);
    if (service === undefined) {
      throw new Error(`Service "${name}" is missing. Add it to "requires" in manifest.json, or use tryGet.`);
    }
    return service as ServiceMap[K];
  }

  tryGet<K extends ServiceName>(name: K): ServiceMap[K] | undefined {
    return this.#services.get(name) as ServiceMap[K] | undefined;
  }

  has(name: ServiceName): boolean {
    return this.#services.has(name);
  }

  names(): ServiceName[] {
    return [...this.#services.keys()];
  }

  clear(): void {
    this.#services.clear();
  }
}
