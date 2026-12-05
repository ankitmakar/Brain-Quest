import { GENERATOR_REGISTRY } from '../src/engine/generators';

const SEEDS_PER_GENERATOR = 10_000;

function fuzzAll(): void {
  for (const gen of GENERATOR_REGISTRY) {
    for (let s = 1; s <= SEEDS_PER_GENERATOR; s++) {
      const tier = ((s - 1) % 10) + 1;
      const item = gen.generate(s, tier);
      if (!item.id || !item.prompt || !item.explanation) {
        throw new Error(`Generator ${gen.id} produced incomplete item at seed ${s}`);
      }
      if (item.options) {
        const texts = new Set(item.options.map((o) => o.text));
        if (texts.size !== item.options.length) {
          throw new Error(`Generator ${gen.id} produced duplicate options at seed ${s}`);
        }
      }
    }
  }
  console.log(
    `[content:fuzz] OK — ${GENERATOR_REGISTRY.length} generators × ${SEEDS_PER_GENERATOR} seeds passed.`,
  );
}

fuzzAll();
