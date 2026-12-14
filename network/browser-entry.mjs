import {io} from 'socket.io-client';
import {openLabSocket} from './client.mjs';
export const createLabSocket=options=>openLabSocket({...options,socketFactory:opts=>io(opts)});
