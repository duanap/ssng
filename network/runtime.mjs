import {Server} from 'socket.io';
// Attach only to the explicit loopback engineering lab HTTP server.
export function attachSocketIO(server,sessions,allowRequest){
 let window=-1,attempts=0;
 const io=new Server(server,{
  path:'/ssng-realtime/',transports:['websocket'],serveClient:false,
  allowUpgrades:false,allowEIO3:false,perMessageDeflate:false,
  maxHttpBufferSize:4096,connectTimeout:5000,pingInterval:5000,pingTimeout:5000,
  allowRequest:(req,callback)=>{
   const current=Math.floor(Date.now()/10000);
   if(current!==window){window=current;attempts=0;}
   callback(null,allowRequest(req)&&++attempts<=120&&(io.engine?.clientsCount??0)<256);
  }
 });
 io.on('connection',socket=>sessions.open(socket));
 let closed=false;
 return {close(){if(closed)return;closed=true;sessions.close();io.disconnectSockets(true);io.engine.close();}};
}
