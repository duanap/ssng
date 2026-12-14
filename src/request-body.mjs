// Bounded JSON request parsing, independent from the HTTP server lifecycle.
export class RequestBodyError extends Error{
 constructor(code,status=400){super(code);this.name='RequestBodyError';this.code=code;this.status=status;}
}
export async function readJson(req,maxBytes=4096){
 if(!Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>1048576)throw Error('INVALID_BODY_LIMIT');
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']??'')){
  req.resume?.();throw new RequestBodyError('JSON_REQUIRED',415);
 }
 const rawLength=req.headers['content-length'];
 if(rawLength!==undefined){
  if(typeof rawLength!=='string'||!/^\d+$/.test(rawLength)||!Number.isSafeInteger(Number(rawLength)))throw new RequestBodyError('INVALID_CONTENT_LENGTH',400);
  if(Number(rawLength)>maxBytes){req.resume?.();throw new RequestBodyError('BODY_TOO_LARGE',413);}
 }
 let size=0;const chunks=[];
 for await(const part of req){
  size+=part.length;
  if(size>maxBytes){req.resume?.();throw new RequestBodyError('BODY_TOO_LARGE',413);}
  chunks.push(part);
 }
 let data;
 try{
  const decoded=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(Buffer.concat(chunks));
  data=JSON.parse(decoded);
 }catch{throw new RequestBodyError('INVALID_JSON',400);}
 if(!data||typeof data!=='object'||Array.isArray(data))throw new RequestBodyError('INVALID_JSON',400);
 return data;
}
