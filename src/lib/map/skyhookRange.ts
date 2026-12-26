/** Jump ranges the Intel panel's skyhook list offers. */
export const SKYHOOK_RANGES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20] as const;

export const DEFAULT_SKYHOOK_RANGE = 5;

export const MAX_SKYHOOK_RANGE = Math.max(...SKYHOOK_RANGES);
