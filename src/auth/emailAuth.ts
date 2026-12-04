export type AuthMethods = {google:boolean;email:boolean};
export class EmailAuthError extends Error {
    constructor(readonly code:string,readonly status:number){super(code);}
}
export async function authMethods(fetcher:typeof fetch=fetch):Promise<AuthMethods>{
    const response=await fetcher('/v1/auth/config',{credentials:'include',cache:'no-store',signal:AbortSignal.timeout(8000)});
    if(!response.ok)throw new EmailAuthError('UNAVAILABLE',response.status);
    const body=await response.json();return {google:body.google===true,email:body.email===true};
}
export async function emailAuth(action:'sign-in/email'|'sign-up/email'|'request-password-reset'|'reset-password'|'send-verification-email',
    data:Record<string,unknown>,signal?:AbortSignal,fetcher:typeof fetch=fetch):Promise<void>{
    const timeout=AbortSignal.timeout(15000);
    const response=await fetcher(`/api/auth/${action}`,{method:'POST',credentials:'include',
        headers:{'Content-Type':'application/json',Accept:'application/json'},
        signal:signal?AbortSignal.any([signal,timeout]):timeout,body:JSON.stringify(data)});
    const body=await response.json().catch(()=>({}));
    if(!response.ok)throw new EmailAuthError(typeof body.code==='string'?body.code:'UNAVAILABLE',response.status);
    if(action==='sign-in/email')window.dispatchEvent(new Event('cislokraj-auth-changed'));
}
