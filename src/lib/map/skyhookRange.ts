/** Jump ranges the Intel panel's skyhook list offers. */
export const SKYHOOK_RANGES = [5, 10, 15] as const;

export const DEFAULT_SKYHOOK_RANGE = 5;

export const MAX_SKYHOOK_RANGE = Math.max(...SKYHOOK_RANGES);
