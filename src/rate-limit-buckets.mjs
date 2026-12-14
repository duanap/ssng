// Bounded per-remote-address request windows. Never evict active buckets:
// saturation rejects new keys until old windows expire, avoiding rate-limit bypass.
export class RateLimitBuckets{
 #entries=new Map();#capacity;#windowMs;#retainWindows;#lastPruneWindow=-1;
 constructor({capacity=4096,windowMs=10000,retainWindows=1}={}){
  if(!Number.isSafeInteger(capacity)||capacity<1||capacity>65536||!Number.isSafeInteger(windowMs)||windowMs<100||!Number.isSafeInteger(retainWindows)||retainWindows<0||retainWindows>10)throw Error('INVALID_RATE_LIMIT_BUCKETS');
  this.#capacity=capacity;this.#windowMs=windowMs;this.#retainWindows=retainWindows;
 }
 get size(){return this.#entries.size;}
 #window(now){if(!Number.isFinite(now)||now<0)throw Error('INVALID_RATE_LIMIT_TIME');return Math.floor(now/this.#windowMs);}
 get(key,now){
  if(typeof key!=='string'||!key||key.length>128)throw Error('INVALID_RATE_LIMIT_KEY');
  const window=this.#window(now);let bucket=this.#entries.get(key);
  if(!bucket){
   this.prune(now);
   if(this.#entries.size>=this.#capacity)return null;
   bucket={window,count:0,creates:0};this.#entries.set(key,bucket);
  }else if(bucket.window!==window){
   bucket={window,count:0,creates:0};this.#entries.set(key,bucket);
  }
  return bucket;
 }
 prune(now){
  const window=this.#window(now);
  if(window===this.#lastPruneWindow)return 0;
  this.#lastPruneWindow=window;
  const cutoff=window-this.#retainWindows;
  let removed=0;
  for(const [key,bucket] of this.#entries)if(bucket.window<cutoff){this.#entries.delete(key);removed++;}
  return removed;
 }
}
