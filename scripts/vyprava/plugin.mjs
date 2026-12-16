import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {join,extname,resolve,sep} from 'node:path';
import {cp,stat} from 'node:fs/promises';
import {createReadStream} from 'node:fs';

const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
 '.webp':'image/webp','.mp3':'audio/mpeg','.jpg':'image/jpeg'};

export function mountainChapter(root){
 const source=join(root,'node_modules/.cache/kamenohrad');
 let job,output;
 const compile=()=>job??=promisify(execFile)(process.execPath,['scripts/vyprava/chapter.mjs'],{cwd:root})
  .then(({stdout})=>console.info(stdout.trim().split('\n').at(-1))).catch(e=>{job=undefined;throw e});
 return {
  name:'mountain-chapter',
  configResolved(config){if(config.command==='build')output=resolve(root,config.build.outDir,'kamenohrad')},
  closeBundle:{order:'post',sequential:true,async handler(){
   if(output){await compile();await cp(source,output,{recursive:true})}
  }},
  // Vite normally transforms inline scripts in HTML. These independent
  // room documents deliberately run the identical bundles in dev and live.
  configureServer(server){
   server.middlewares.use('/kamenohrad',async(req,res,next)=>{
    try{
     const pathname=new URL(req.url,'http://local.invalid/').pathname.slice(1);
     if(!/^[\w.-]+(?:\/[\w.-]+)*$/.test(pathname)||!Object.hasOwn(types,extname(pathname)))return next();
     const file=resolve(source,pathname);
     if(!file.startsWith(source+sep))return next();
     await compile();
     const info=await stat(file);
     res.writeHead(200,{'Content-Type':types[extname(file)],'Content-Length':info.size,'Cache-Control':'no-store'});
     if(req.method==='HEAD')res.end();
     else createReadStream(file).on('error',next).pipe(res);
    }catch(error){if(error.code==='ENOENT'){res.statusCode=404;res.end()}else next(error)}
   });
  }
 };
}
