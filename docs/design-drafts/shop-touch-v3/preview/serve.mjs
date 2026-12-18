import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import {networkInterfaces} from 'node:os';
import {gzipSync} from 'node:zlib';

// Serve this one standalone file, never the source tree or development API.
const path=new URL('../../../../artifacts/obchody/Obchody.html',import.meta.url);
const port=Number(process.env.PORT||8736);
const token=randomBytes(16).toString('hex');
const wifi=networkInterfaces().en0?.find(i=>i.family==='IPv4'&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address));
let bytes=readFileSync(path),compressed=gzipSync(bytes,{level:3});
process.on('SIGHUP',()=>{bytes=readFileSync(path);compressed=gzipSync(bytes,{level:3});});
function serve(ip,route) {
    const server=createServer((req,res)=>{
        if(!['GET','HEAD'].includes(req.method)||req.url!==route){
            res.writeHead(404).end();return;
        }
        const body=/\bgzip\b/.test(req.headers['accept-encoding']||'')?compressed:bytes;
        res.writeHead(200,{
            'Content-Type':'text/html; charset=utf-8','Content-Length':body.length,
            'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',
            'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY',
            ...(body===compressed?{'Content-Encoding':'gzip'}:{}),
        });
        res.end(req.method==='HEAD'?undefined:body);
    });
    server.on('error',e=>{console.error(ip,e.message);if(ip==='127.0.0.1')process.exit(1);});
    server.listen(port,ip,()=>console.log('http://'+ip+':'+port+route));
    return server;
}
serve('127.0.0.1','/');
if(wifi&&process.argv.includes('--wifi')) {
    const mobile=serve(wifi.address,'/'+token+'/');
    setTimeout(()=>mobile.close(),4*60*60*1000).unref();
}
