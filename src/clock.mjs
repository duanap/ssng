// One process-local elapsed-time clock for game deadlines and connection leases.
// Anchored to epoch milliseconds at startup; wall-clock adjustments do not
// rewind the match, expire rooms early or reset request-rate windows.
import {performance} from 'node:perf_hooks';
export const monotonicNow=()=>Math.floor(performance.timeOrigin+performance.now());
