// Separate internal session failures from expected rule rejections.
export class MatchRuntimeError extends Error {
  constructor(cause){super('MATCH_RUNTIME_FAILURE',{cause});this.name='MatchRuntimeError';}
}
export function runtimeBoundary(fn){
  try{return fn();}catch(error){throw new MatchRuntimeError(error);}
}
