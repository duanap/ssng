// Socket.IO browser adapter; the host owns retry and HTTP fallback.
// No automatic reconnection or buffered commands between generations.
function failure(code,status){return Object.assign(new Error(code),{code,...(status?{status}:{})});}
export function openLabSocket({socketFactory,token,generation,onFrame,onClose}){
 if(typeof socketFactory!=='function'||typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token)||!Number.isSafeInteger(generation)||generation<1||typeof onFrame!=='function'||typeof onClose!=='function')throw Error('INVALID_SOCKET_CLIENT');
 const socket=socketFactory({auth:{token,generation},path:'/ssng-realtime/',transports:['websocket'],autoConnect:false,reconnection:false,forceNew:true,timeout:3000});
 let closed=false,ready=false;
 function finish(code){
  if(closed)return;closed=true;ready=false;
  socket.removeAllListeners();socket.disconnect();onClose(code);
 }
 socket.on('lab:frame',frame=>{
  if(closed)return;
  if(frame?.generation!==generation){finish('LAB_GENERATION');return;}
  try{onFrame(frame);if(!closed)ready=true;}catch{finish('INVALID_SNAPSHOT');}
 });
 socket.on('lab:error',e=>finish(e?.code??'SOCKET_ERROR'));
 socket.on('connect_error',()=>finish('SOCKET_UNAVAILABLE'));
 socket.on('disconnect',()=>finish('SOCKET_DISCONNECTED'));
 socket.connect();
 return {
  get ready(){return !closed&&ready&&socket.connected;},
  async request(kind,body,timeout=1500){
   if(closed||!ready||!socket.connected)throw failure('SOCKET_UNAVAILABLE');
   if(body?.generation!==generation||!['action','input'].includes(kind))throw failure('LAB_GENERATION',409);
   let response;
   try{response=await socket.timeout(timeout).emitWithAck('lab:'+kind,body);}catch{throw failure('SOCKET_TIMEOUT');}
   if(closed)throw failure('SOCKET_DISCONNECTED');
   if(response?.ok===true&&response.data&&typeof response.data==='object')return response.data;
   if(response?.ok===false&&typeof response.error==='string'&&Number.isInteger(response.status)&&response.status>=400&&response.status<=599)throw failure(response.error,response.status);
   throw failure('INVALID_SOCKET_ACK');
  },
  close(){finish('SOCKET_CLOSED');}
 };
}
