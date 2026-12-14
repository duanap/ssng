import test from 'node:test';
import assert from 'node:assert/strict';
import {RateLimitBuckets} from '../src/rate-limit-buckets.mjs';

test('bucket state is per key and resets exactly at window boundary',()=>{
 const b=new RateLimitBuckets({capacity:2,windowMs:1000});
 const a=b.get('a',0);a.count=4;a.creates=2;
 assert.equal(b.get('a',999),a);assert.equal(b.get('a',1000).count,0);assert.equal(b.get('a',1000).creates,0);
 assert.equal(b.size,1);
});
test('capacity rejects new remote keys without evicting active buckets',()=>{
 const b=new RateLimitBuckets({capacity:2,windowMs:1000});
 const a=b.get('a',0),c=b.get('c',0);a.count=9;c.count=7;
 assert.equal(b.get('new',999),null);assert.equal(b.size,2);
 assert.equal(b.get('a',999).count,9);assert.equal(b.get('c',999).count,7);
 assert.equal(b.get('new',2000).count,0);assert.equal(b.size,1);
});
test('pruning retains one previous window and releases old addresses',()=>{
 const b=new RateLimitBuckets({capacity:3,windowMs:1000,retainWindows:1});
 b.get('old',0);b.get('recent',1000);
 assert.equal(b.get('current',2000).count,0);assert.equal(b.size,2);
 assert.equal(b.prune(2000),0);
 assert.equal(b.get('new',2000).count,0);assert.equal(b.size,3);
 assert.equal(b.prune(3000),1);assert.equal(b.size,2);
});
test('invalid capacity, time and keys fail closed',()=>{
 for(const options of [{capacity:0},{capacity:65537},{windowMs:1},{retainWindows:-1}])assert.throws(()=>new RateLimitBuckets(options),/INVALID_RATE_LIMIT_BUCKETS/);
 const b=new RateLimitBuckets();for(const [key,now] of [['',0],['x'.repeat(129),0],[null,0],['x',NaN],['x',-1]])assert.throws(()=>b.get(key,now),/INVALID_RATE_LIMIT_(KEY|TIME)/);
});

test('prune is idempotent within a window and rechecks on the next window',()=>{
 const b=new RateLimitBuckets({capacity:2,windowMs:1000,retainWindows:0});
 b.get('a',0);assert.equal(b.prune(0),0);
 assert.equal(b.prune(1000),1);assert.equal(b.size,0);
 assert.equal(b.get('b',1000).count,0);assert.equal(b.size,1);
});
