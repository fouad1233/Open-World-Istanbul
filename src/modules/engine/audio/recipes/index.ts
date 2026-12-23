import { body } from './body.ts';
import { home } from './home.ts';
import { nature } from './nature.ts';
import { people } from './people.ts';
import type { RecipeBook } from './recipe.ts';
import { signals } from './signals.ts';
import { steps } from './steps.ts';
import { ui } from './ui.ts';
import { vehicle } from './vehicle.ts';
import { weapons } from './weapons.ts';

/** Every sound that is drawn into memory once and then played. */
export const recipes: RecipeBook = { ...steps, ...body, ...nature, ...people, ...vehicle, ...signals, ...weapons, ...ui, ...home };
