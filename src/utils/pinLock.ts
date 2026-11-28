const PIN_STORAGE_KEY = 'kitchen_manual_pin_hash';
const PIN_SALT = 'fichas-cocina-pin-v1:';

function fallbackHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 'fb:' + (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}

export async function hashPin(pin: string): Promise<string> {
  const payload = `${PIN_SALT}${pin}`;
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    try {
      const encoded = new TextEncoder().encode(payload);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      const bytes = Array.from(new Uint8Array(digest));
      return 'sha256:' + bytes.map((b) => b.toString(16).padStart(2, '0')).join('');
    } catch {
      return fallbackHash(payload);
    }
  }
  return fallbackHash(payload);
}

export function isValidPinFormat(pin: string): boolean {
  return /^\d{4,6}$/.test(pin);
}

export function hasPinConfigured(): boolean {
  try {
    return Boolean(localStorage.getItem(PIN_STORAGE_KEY));
  } catch {
    return false;
  }
}

export async function savePin(pin: string): Promise<void> {
  if (!isValidPinFormat(pin)) {
    throw new Error('El PIN debe tener entre 4 y 6 dígitos numéricos.');
  }
  const hashed = await hashPin(pin);
  localStorage.setItem(PIN_STORAGE_KEY, hashed);
}

export async function verifyPin(pin: string): Promise<boolean> {
  try {
    const stored = localStorage.getItem(PIN_STORAGE_KEY);
    if (!stored) return true;
    const hashed = await hashPin(pin);
    return stored === hashed;
  } catch {
    return false;
  }
}

export function clearPin(): void {
  try {
    localStorage.removeItem(PIN_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
