// Geometry-independent server movement primitives. Collision is supplied by
// the future verified geometry adapter, never inferred from screenshot anchors.
export function acceptInput(previous, packet, now) {
  if (!packet || !Number.isSafeInteger(packet.seq) || packet.seq < 0 || (previous && packet.seq <= previous.seq)) return previous;
  if (![packet.x, packet.z, packet.yaw, now].every(Number.isFinite)) return previous;
  const magnitude = Math.hypot(packet.x, packet.z);
  if (!Number.isFinite(magnitude)) return previous;
  const scale = Math.max(1, magnitude);
  return { seq: packet.seq, x: packet.x / scale, z: packet.z / scale, yaw: Math.atan2(Math.sin(packet.yaw), Math.cos(packet.yaw)), at: now };
}
export function stepMovement(position, input, now, dt, speed, collide, expiry = 250) {
  if (![position.x, position.z, now, dt, speed, expiry].every(Number.isFinite) || dt < 0 || dt > 0.1 || speed < 0 || expiry < 0 || typeof collide !== 'function') throw new RangeError('invalid movement step');
  if (!input || now - input.at >= expiry || now < input.at) return { ...position };
  const dx = (input.x * Math.cos(input.yaw) + input.z * Math.sin(input.yaw)) * speed * dt;
  const dz = (input.z * Math.cos(input.yaw) - input.x * Math.sin(input.yaw)) * speed * dt;
  const result = collide({ ...position }, { x: position.x + dx, z: position.z + dz });
  if (!result || ![result.x, result.z].every(Number.isFinite) || Math.hypot(result.x-position.x,result.z-position.z) > Math.hypot(dx,dz)+1e-8) throw new Error('invalid collision result');
  return { x:result.x, z:result.z };
}
