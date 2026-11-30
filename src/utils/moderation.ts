export interface ValidationResult {
  valid: boolean;
  error?: string;
}

const PROFANITY_AND_SLURS: readonly string[] = [
  // English profanity, sexual/explicit & slurs
  'fuck', 'fucker', 'fucking', 'fuk', 'fck', 'shit', 'shitty', 'bullshit',
  'bitch', 'bitches', 'asshole', 'arsehole', 'bastard', 'dick', 'dickhead',
  'cock', 'cunt', 'pussy', 'whore', 'slut', 'skank', 'twat', 'wanker',
  'bollocks', 'motherfucker', 'mofo', 'jackass', 'dumbass', 'dipshit',
  'blowjob', 'handjob', 'porn', 'porno', 'pornography', 'hentai', 'nsfw',
  'nude', 'nudes', 'boobs', 'tits', 'titties', 'penis', 'vagina', 'dildo',
  'masturbate', 'orgasm', 'cumshot', 'jizz', 'horny', 'sextoy', 'erotic',
  'nigger', 'nigga', 'faggot', 'fag', 'dyke', 'tranny', 'retard', 'retarded',
  'spastic', 'chink', 'gook', 'kike', 'wetback', 'beaner', 'coon', 'raghead',
  'towelhead', 'cracker', 'honky', 'pedo', 'pedophile', 'rapist', 'rape',
  'molest', 'incest', 'bestiality', 'zoophilia', 'suckmy', 'killurself', 'kys',
  // Indian / Hinglish profanity, slurs & explicit terms
  'madarchod', 'mc', 'bhenchod', 'bhosdike', 'bsdk', 'bhosdi', 'chutiya',
  'chutiye', 'chutiyapa', 'chut', 'lund', 'lauda', 'lavda', 'loda', 'gaand',
  'gandu', 'gand', 'randi', 'randwa', 'harami', 'haramzada', 'haramkhor',
  'kamina', 'kamine', 'kutta', 'kutti', 'kutiya', 'saala', 'saale', 'suar',
  'tatti', 'jhant', 'jhaant', 'bhadwa', 'bhadwe', 'chakke', 'hijra',
  'muth', 'muthal', 'chinal', 'raand', 'behenchod', 'betichod', 'baapchod',
  'chodu', 'chod', 'chodna', 'pataka', 'lundfakir', 'choot', 'bhosda',
  'maakichut', 'terimaaki', 'teri_maa', 'ullukapattha', 'bakchod', 'bakchodi'
];

// Short/ambiguous terms that should match on token/word boundaries rather than arbitrary substrings
const BOUNDARY_PROFANITY: readonly string[] = ['mc', 'bc', 'fag', 'cum', 'tit', 'ass', 'sex'];

const RESERVED_SUBSTRING_TERMS: readonly string[] = [
  'admin',
  'administrator',
  'moderator',
  'pixelminds',
  'pixelmind',
  'support',
  'staff',
  'official',
  'system',
  'owner',
  'founder',
  'helpdesk',
  'security'
];

const RESERVED_BOUNDARY_TERMS: readonly string[] = ['mod', 'root', 'pixel_minds'];

const LEET_MAP_I: Record<string, string> = {
  '0': 'o',
  '1': 'i',
  '3': 'e',
  '4': 'a',
  '5': 's',
  '7': 't',
  '8': 'b',
  '@': 'a',
  '$': 's',
  '!': 'i'
};

const LEET_MAP_L: Record<string, string> = {
  ...LEET_MAP_I,
  '1': 'l'
};

const applyLeetMap = (str: string, map: Record<string, string>): string =>
  str.replace(/[0134578@$!]/g, (ch) => map[ch] || ch);

const collapseRepeats = (str: string): string => str.replace(/(.)\1+/g, '$1');

const buildNormalizedVariants = (text: string): string[] => {
  const lower = text.toLowerCase();
  const stripped = lower.replace(/[_\-.\s]+/g, '').replace(/[^a-z0-9@$!]/g, '');

  const variants = new Set<string>();
  for (const map of [LEET_MAP_I, LEET_MAP_L]) {
    const mapped = applyLeetMap(stripped, map);
    variants.add(mapped);
    variants.add(collapseRepeats(mapped));
  }
  return Array.from(variants);
};

const buildTokenVariants = (text: string): string[] => {
  const rawTokens = text
    .toLowerCase()
    .split(/[^a-z0-9@$!]+/)
    .filter(Boolean);

  const tokens = new Set<string>();
  for (const tok of rawTokens) {
    for (const map of [LEET_MAP_I, LEET_MAP_L]) {
      const mapped = applyLeetMap(tok, map);
      tokens.add(mapped);
      tokens.add(collapseRepeats(mapped));
    }
  }
  return Array.from(tokens);
};

/**
 * Returns true if the input contains profanity, slurs, or explicit terms
 * (including leetspeak, separator-obfuscated, or repeated-character variants).
 */
export const containsProfanity = (text: string): boolean => {
  if (!text || !text.trim()) return false;

  const variants = buildNormalizedVariants(text);
  const tokens = buildTokenVariants(text);

  for (const term of PROFANITY_AND_SLURS) {
    if (BOUNDARY_PROFANITY.includes(term)) continue;
    const collapsedTerm = collapseRepeats(term);
    if (variants.some((v) => v.includes(term) || v.includes(collapsedTerm))) {
      return true;
    }
  }

  for (const term of BOUNDARY_PROFANITY) {
    const collapsedTerm = collapseRepeats(term);
    if (tokens.some((t) => t === term || t === collapsedTerm)) {
      return true;
    }
  }

  return false;
};

/**
 * Returns true if the input contains reserved / impersonation terms.
 */
export const containsReservedTerm = (text: string): boolean => {
  if (!text || !text.trim()) return false;

  const variants = buildNormalizedVariants(text);
  const tokens = buildTokenVariants(text);

  for (const term of RESERVED_SUBSTRING_TERMS) {
    const cleanTerm = term.replace(/_/g, '');
    const collapsedTerm = collapseRepeats(cleanTerm);
    if (variants.some((v) => v.includes(cleanTerm) || v.includes(collapsedTerm))) {
      return true;
    }
  }

  for (const term of RESERVED_BOUNDARY_TERMS) {
    const cleanTerm = term.replace(/_/g, '');
    if (
      tokens.some((t) => t === term || t === cleanTerm) ||
      variants.some((v) => v === cleanTerm)
    ) {
      return true;
    }
  }

  return false;
};

/**
 * Validate username format, profanity, and reserved impersonation terms.
 */
export const validateUsername = (username: string): ValidationResult => {
  const trimmed = (username || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Username is required.' };
  }

  if (trimmed !== trimmed.toLowerCase()) {
    return { valid: false, error: 'Username must be lowercase.' };
  }

  if (trimmed.length < 3 || trimmed.length > 20) {
    return { valid: false, error: 'Username must be between 3 and 20 characters.' };
  }

  if (!/^[a-z0-9_]{3,20}$/.test(trimmed)) {
    return { valid: false, error: 'Username can only contain lowercase letters, numbers, and underscores.' };
  }

  if (trimmed.startsWith('_') || trimmed.endsWith('_')) {
    return { valid: false, error: 'Username cannot start or end with an underscore.' };
  }

  if (trimmed.includes('__')) {
    return { valid: false, error: 'Username cannot contain consecutive underscores.' };
  }

  if (containsReservedTerm(trimmed)) {
    return { valid: false, error: 'This username uses a reserved or impersonation term.' };
  }

  if (containsProfanity(trimmed)) {
    return { valid: false, error: 'Username contains inappropriate or prohibited language.' };
  }

  return { valid: true };
};

/**
 * Validate full name format, profanity, and reserved impersonation terms.
 */
export const validateFullName = (fullName: string): ValidationResult => {
  const trimmed = (fullName || '').trim();
  if (!trimmed) {
    return { valid: false, error: 'Full name is required.' };
  }

  if (trimmed.length < 2 || trimmed.length > 50) {
    return { valid: false, error: 'Full name must be between 2 and 50 characters.' };
  }

  if (!/^[a-zA-Z\u00C0-\u024F\s.'-]+$/.test(trimmed)) {
    return { valid: false, error: 'Full name can only contain letters, spaces, periods, hyphens, and apostrophes.' };
  }

  if (containsReservedTerm(trimmed)) {
    return { valid: false, error: 'Full name cannot contain reserved or impersonation terms.' };
  }

  if (containsProfanity(trimmed)) {
    return { valid: false, error: 'Full name contains inappropriate or prohibited language.' };
  }

  return { valid: true };
};
