// Public room lifecycle summary: no identities, roles, or private result data.
const labels=Object.freeze({HOST_RESET:'房主结束了上一局，请重新准备。',PLAYER_LEFT:'有玩家退出，上一局已结束，请重新准备。',PLAYER_EXPIRED:'有玩家超过重连期限，上一局已结束。',ROOM_IDLE:'房间超时，上一局已结束。',RUNTIME_FAILURE:'对局发生运行异常，已安全结束，请重新准备。'});
export function lastLabEndMessage(lab){
 const e=lab?.lastEnd;
 return !lab?.active&&Number.isSafeInteger(lab?.generation)&&Number.isSafeInteger(e?.generation)&&e.generation===lab.generation-1&&Object.hasOwn(labels,e.reason)?labels[e.reason]:'';
}
