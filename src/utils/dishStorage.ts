import { Dish, DishCategory } from '../types';
import { INITIAL_DISHES } from '../data/initialDishes';

export const STORAGE_KEY = 'restaurant_kitchen_menu_v84';
export const THEME_KEY = 'kitchen_manual_theme';
export const LAST_BACKUP_KEY = 'kitchen_manual_last_backup';

function normalizeDishCategory(dish: Dish): Exclude<DishCategory, 'todos'> {
  let cat = dish.category;
  const idLower = dish.id.toLowerCase();
  const nameLower = dish.name.toLowerCase();

  if (idLower.startsWith('dish-sando') || nameLower.includes('sando')) {
    cat = 'entrantes';
  } else if (idLower.includes('okonomiyaki') || nameLower.includes('okonomiyaki')) {
    cat = 'okonomiyaki';
  } else if (idLower.includes('kare') || nameLower.includes('kare') || nameLower.includes('curry')) {
    cat = 'curry';
  } else if ((cat as string) === 'principales' || idLower.includes('donburi') || nameLower.includes('-don')) {
    cat = 'donburi';
  } else if (idLower.includes('yakisoba') || nameLower.includes('yakisoba')) {
    cat = 'yakisoba';
  } else if (idLower.includes('yakiniku') || nameLower.includes('yakiniku')) {
    cat = 'yakiniku';
  } else if (!cat || (cat as string) === 'sushi') {
    if (idLower.includes('hosomaki') || nameLower.includes('hosomaki')) {
      cat = 'hosomaki';
    } else if (idLower.includes('uramaki') || nameLower.includes('uramaki')) {
      cat = 'uramaki';
    } else if (idLower.includes('usuzuk') || nameLower.includes('usuzuk')) {
      cat = 'usuzukiri';
    } else if (idLower.includes('surtido') || nameLower.includes('surtido')) {
      cat = 'surtidos';
    } else {
      cat = 'nigiri';
    }
  }

  return cat;
}

export function loadStoredDishes(): Dish[] {
  let customFromPrev: Dish[] = [];
  const initialIds = new Set(INITIAL_DISHES.map((d) => d.id));

  try {
    const prevV83 = localStorage.getItem('restaurant_kitchen_menu_v83');
    if (prevV83 && !localStorage.getItem(STORAGE_KEY)) {
      const parsedPrev = JSON.parse(prevV83);
      if (Array.isArray(parsedPrev)) {
        customFromPrev = parsedPrev.filter((d: Dish) => !initialIds.has(d.id));
      }
    }
    for (let v = 55; v <= 83; v++) {
      localStorage.removeItem(`restaurant_kitchen_menu_v${v}`);
    }
  } catch {
    // Ignore storage cleanup errors
  }

  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const initialMap = new Map(INITIAL_DISHES.map((d) => [d.id, d]));
        const existingIds = new Set(parsed.map((d: Dish) => d.id));
        const missingInitial = INITIAL_DISHES.filter((d) => !existingIds.has(d.id));

        return [...parsed, ...missingInitial].map((d: Dish) => {
          const initial = initialMap.get(d.id);
          const hasCustomPhoto = Boolean(d.photoUrl?.startsWith('data:'));
          return {
            ...d,
            ...(initial && !hasCustomPhoto ? { photoUrl: initial.photoUrl } : {}),
            category: normalizeDishCategory(d),
          };
        });
      }
    }
  } catch {
    console.warn('Could not load dishes from localStorage');
  }

  return [...customFromPrev, ...INITIAL_DISHES];
}

export function saveStoredDishes(dishes: Dish[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dishes));
  } catch {
    console.warn('Could not save dishes to localStorage');
  }
}

export function loadInitialTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore storage access errors
  }
  return 'light';
}
