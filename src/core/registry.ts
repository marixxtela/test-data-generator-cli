import { FactoryNotFoundError } from './errors.js';
import { isFactory, type Factory } from './factory.js';

/**
 * In-process registry of factories. The CLI builds one of these per command
 * invocation by importing built-ins and any factories declared in the user
 * config. There is no global singleton on purpose: a registry that lives for
 * the duration of a command makes tests cheap and avoids surprising
 * cross-talk between concurrent calls in the same process.
 */
export class FactoryRegistry {
  private readonly factories = new Map<string, Factory<unknown>>();

  static fromArray(factories: ReadonlyArray<Factory<unknown>>): FactoryRegistry {
    const reg = new FactoryRegistry();
    for (const f of factories) reg.register(f);
    return reg;
  }

  register<T>(factory: Factory<T>): void {
    if (!isFactory(factory)) {
      throw new TypeError(
        `register() expected a Factory, received ${typeof factory}. Did you forget to call defineFactory()?`,
      );
    }
    if (this.factories.has(factory.name)) {
      throw new Error(`Factory "${factory.name}" is already registered.`);
    }
    this.factories.set(factory.name, factory as Factory<unknown>);
  }

  has(name: string): boolean {
    return this.factories.has(name);
  }

  get<T = unknown>(name: string): Factory<T> {
    const f = this.factories.get(name);
    if (!f) throw new FactoryNotFoundError(name, this.list());
    return f as Factory<T>;
  }

  tryGet<T = unknown>(name: string): Factory<T> | undefined {
    return this.factories.get(name) as Factory<T> | undefined;
  }

  list(): string[] {
    return [...this.factories.keys()].sort();
  }

  values(): IterableIterator<Factory<unknown>> {
    return this.factories.values();
  }

  size(): number {
    return this.factories.size;
  }
}
