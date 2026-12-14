// Historical evidence primitives, not a complete game or production ruleset.
import {REPLICA_EVIDENCE} from './replica-evidence.mjs';
const gateBlockers=REPLICA_EVIDENCE.gates.filter(g=>g.blocking).map(g=>g.id);
const ruleBlockers=REPLICA_EVIDENCE.rules.filter(r=>r.blocking).map(r=>r.id);
const releaseBlockers=Object.freeze([...gateBlockers,...ruleBlockers]);
export const EVIDENCE = Object.freeze({
  baseline: '2021-04-eight-room', maxPlayers: 10,
  actionMs: 480_000, eliminateCooldownMs: 60_000,
  sabotageCooldownMs: 90_000, bombDeadlineMs: 60_000, bombPoints: 2,
  productionAllowed: false, geometryReady: false,
  blockers: releaseBlockers
});
export function releaseGate() {
  return { allowed: false, blockers: [...EVIDENCE.blockers], baseline: EVIDENCE.baseline };
}
export function clock(remaining = EVIDENCE.actionMs) {
  if (!Number.isFinite(remaining) || remaining < 0) throw new RangeError('remaining');
  return Object.freeze({ remaining, phase: 'ACTION' });
}
export function advanceClock(state, elapsed) {
  if (!Number.isFinite(elapsed) || elapsed < 0) throw new RangeError('elapsed');
  return Object.freeze({ ...state, remaining: state.phase === 'ACTION' ? Math.max(0, state.remaining - elapsed) : state.remaining });
}
export function changePhase(state, phase) {
  if (!['ACTION', 'MEETING', 'ENDED'].includes(phase)) throw new RangeError('phase');
  if (state.phase === 'ENDED' && phase !== 'ENDED') throw new Error('ended');
  return Object.freeze({ ...state, phase });
}
export function cooldownAfterSuccess(kind, now) {
  if (!Number.isFinite(now)) throw new RangeError('now');
  if (kind === 'ELIMINATE') return { scope: 'PLAYER', readyAt: now + EVIDENCE.eliminateCooldownMs };
  if (kind === 'BOMB' || kind === 'SMOKE') return { scope: 'IMPOSTOR_TEAM', readyAt: now + EVIDENCE.sabotageCooldownMs };
  throw new RangeError('kind');
}
export function createEmergency(points, now) {
  if (!Array.isArray(points) || points.length !== EVIDENCE.bombPoints || new Set(points).size !== points.length || points.some(p => typeof p !== 'string' || !p) || !Number.isFinite(now)) throw new Error('invalid emergency');
  return Object.freeze({ pending: Object.freeze([...points]), deadline: now + EVIDENCE.bombDeadlineMs });
}
export function emergencyStatus(state, now) {
  if (!Number.isFinite(now)) throw new RangeError('now');
  return !state.pending.length ? 'RESOLVED' : now >= state.deadline ? 'EXPIRED' : 'ACTIVE';
}
// Invoke only after a server-validated task completion. Exact deadline tie is
// a test convention, not a claim about the original game.
export function completeEmergency(state, point, now) {
  if (emergencyStatus(state, now) !== 'ACTIVE' || !state.pending.includes(point)) return state;
  return Object.freeze({ ...state, pending: Object.freeze(state.pending.filter(p => p !== point)) });
}
export function progress(tasks) {
  const real = tasks.filter(t => t.kind === 'ORDINARY' && t.ownerRole === 'SOLDIER' && !t.fake);
  return { completed: real.filter(t => t.completed === true).length, total: real.length };
}
// No speculative role weighting, parity win, voting or geometry defaults.
// Caller must supply independently verified rules before formal gameplay.
