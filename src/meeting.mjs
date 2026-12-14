// Server-only meeting lifecycle. All disputed voting/timing policies are explicit.
const ensure = (ok, code) => { if (!ok) throw new Error(code); };
export class Meeting {
  #ids; #order; #policy; #index = 0; #phase = 'SPEECH'; #deadline; #now; #votes = new Map(); #result = null;
  constructor({ voters, speakers, policy, now }) {
    ensure(Array.isArray(voters) && voters.length > 0 && voters.every(x => typeof x === 'string' && x.length) && new Set(voters).size === voters.length, 'INVALID_VOTERS');
    ensure(Array.isArray(speakers) && speakers.length === voters.length && new Set(speakers).size === speakers.length && speakers.every(x => voters.includes(x)), 'INVALID_ORDER');
    ensure(policy && Number.isSafeInteger(policy.speechMs) && policy.speechMs > 0 && Number.isSafeInteger(policy.voteMs) && policy.voteMs > 0 && ['allowSelf','allowChange','earlyClose'].every(k => typeof policy[k] === 'boolean') && typeof policy.resolve === 'function', 'INVALID_POLICY');
    ensure(Number.isFinite(now), 'INVALID_TIME');
    this.#ids = [...voters]; this.#order = [...speakers]; this.#policy = {...policy}; this.#now = now; this.#deadline = now + policy.speechMs;
  }
  get phase() { return this.#phase; }
  get speaker() { return this.#phase==='SPEECH'?this.#order[this.#index]:null; }
  get result() { return this.#result && {...this.#result}; }
  #finish(at, votes = this.#votes) {
    const exile = this.#policy.resolve([...this.#ids], new Map(votes));
    ensure(exile === null || this.#ids.includes(exile), 'INVALID_RESULT');
    this.#votes = votes; this.#phase = 'DONE'; this.#deadline = null; this.#result = {exile, endedAt: at};
  }
  tick(now) {
    ensure(Number.isFinite(now) && now >= this.#now, 'INVALID_TIME');
    while (this.#phase !== 'DONE' && now >= this.#deadline) {
      const at = this.#deadline;
      if (this.#phase === 'SPEECH') {
        this.#index++;
        if (this.#index < this.#order.length) this.#deadline = at + this.#policy.speechMs;
        else { this.#phase = 'VOTE'; this.#deadline = at + this.#policy.voteMs; }
      } else this.#finish(at);
    }
    this.#now = now;
    return this.result;
  }
  vote(actor, target, now) {
    this.tick(now);
    ensure(this.#phase === 'VOTE' && this.#ids.includes(actor), 'VOTE_FORBIDDEN');
    ensure(target === null || this.#ids.includes(target), 'INVALID_TARGET');
    ensure(this.#policy.allowSelf || actor !== target, 'SELF_VOTE');
    if (this.#votes.has(actor)) {
      if (this.#votes.get(actor) === target) return this.view(actor);
      ensure(this.#policy.allowChange, 'VOTE_LOCKED');
    }
    const next = new Map(this.#votes).set(actor,target);
    if (this.#policy.earlyClose && next.size === this.#ids.length) this.#finish(now,next);
    else this.#votes = next;
    return this.view(actor);
  }
  view(actor) {
    ensure(this.#ids.includes(actor), 'NOT_PARTICIPANT');
    return { phase:this.#phase, speaker:this.speaker,
      deadline:this.#deadline, voters:[...this.#ids], voted:this.#votes.has(actor),
      ownVote:this.#votes.get(actor) ?? null, result:this.result };
  }
}
