import { emailAuth, EmailAuthError, type AuthMethods } from './emailAuth';
import { startGoogleSignIn } from './googleAuth';
import { analytics } from '../telemetry/AnalyticsClient';
import googleMark from '../ui/assets/google-g.png';
import './ParentAccountDialog.css';

type Mode='login'|'register'|'forgot'|'reset'|'verify';
/** Parent-only native dialog. Playing never requires a child to complete a form. */
export class ParentAccountDialog {
    private readonly root=document.createElement('dialog');
    private mode:Mode='login';
    private token='';
    private busy=false;
    private request:AbortController|undefined;
    private readonly email:HTMLInputElement;
    private readonly password:HTMLInputElement;
    constructor(private methods:AuthMethods,private signedIn:()=>Promise<void>,private returnPath='/',private mount:HTMLElement=document.body){
        this.root.className='parent-account';this.root.setAttribute('aria-labelledby','parent-account-title');
        this.root.innerHTML=`<button class="parent-account__close" type="button" aria-label="Zavřít">×</button>
            <h2 id="parent-account-title">Účet rodiče</h2>
            <div class="parent-account__tabs" aria-label="Přihlášení nebo registrace">
                <button type="button" data-mode="login" aria-pressed="true">Přihlášení</button>
                <button type="button" data-mode="register" aria-pressed="false">Registrace</button>
            </div>
            <form>
                <label class="parent-account__field" data-email-field>E-mail<span class="parent-account__input-wrap">
                    <input name="email" type="email" autocomplete="email" required maxlength="254" spellcheck="false" autocapitalize="none"></span></label>
                <label class="parent-account__field" data-password-field><span data-password-label>Heslo</span><span class="parent-account__input-wrap">
                    <input name="password" type="password" autocomplete="current-password" required maxlength="128">
                    <button class="parent-account__eye" type="button" aria-label="Zobrazit heslo" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></button></span>
                    <span class="parent-account__help" data-password-help hidden>Alespoň 8 znaků</span></label>
                <p class="parent-account__message" role="status" aria-live="polite" hidden></p>
                <button class="parent-account__primary" type="submit">Přihlásit</button>
            </form>
            <button class="parent-account__link" type="button" data-forgot>Zapomenuté heslo</button>
            <button class="parent-account__link" type="button" data-back hidden>Zpět k přihlášení</button>
            <div data-google-area><div class="parent-account__divider">nebo</div>
                <button class="parent-account__google" type="button"><img alt="">Přes Google</button></div>
            <p class="parent-account__foot">Účet pro rodiče</p>`;
        this.email=this.get<HTMLInputElement>('input[name="email"]');
        this.password=this.get<HTMLInputElement>('input[name="password"]');
        this.get<HTMLImageElement>('.parent-account__google img').src=googleMark;
        this.get('[data-google-area]').hidden=!methods.google;
        this.get('.parent-account__close').addEventListener('click',()=>this.close());
        this.root.addEventListener('cancel',event=>{event.preventDefault();this.close();});
        this.root.addEventListener('close',()=>{if(!this.root.open)this.resetRequest();});
        this.root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(button=>button.addEventListener('click',()=>this.render(button.dataset.mode as Mode)));
        this.get('[data-forgot]').addEventListener('click',()=>this.render('forgot'));
        this.get('[data-back]').addEventListener('click',()=>this.render('login'));
        this.get('.parent-account__eye').addEventListener('click',()=>{
            const show=this.password.type==='password';this.password.type=show?'text':'password';
            const button=this.get('.parent-account__eye');button.setAttribute('aria-pressed',String(show));button.setAttribute('aria-label',show?'Skrýt heslo':'Zobrazit heslo');
        });
        this.get('form').addEventListener('submit',event=>{event.preventDefault();void this.submit();});
        this.get('.parent-account__google').addEventListener('click',()=>void this.google());
        this.mount.append(this.root);
    }
    private get<T extends HTMLElement=HTMLElement>(selector:string){return this.root.querySelector<T>(selector)!;}
    open(mode:Mode='login',token=''){
        this.resetRequest();
        this.token=token;this.render(mode);if(!this.root.open)this.root.showModal();
        (mode==='reset'?this.password:this.email).focus();
    }
    private resetRequest(){this.request?.abort();this.request=undefined;this.password.value='';this.token='';this.setBusy(false);}
    private close(){this.resetRequest();this.root.close();}
    private message(text:string,success=false){const p=this.get('.parent-account__message');p.textContent=text;p.hidden=!text;p.dataset.success=String(success);}
    private render(mode:Mode){
        this.mode=mode;this.password.value='';this.password.type='password';this.message('');
        const pw=mode==='login'||mode==='register'||mode==='reset';
        this.get('[data-password-field]').hidden=!pw;this.password.disabled=!pw;this.password.required=pw;
        this.password.autocomplete=mode==='login'?'current-password':'new-password';this.password.minLength=mode==='login'?1:8;
        this.email.disabled=mode==='reset';this.get('[data-email-field]').hidden=mode==='reset';
        this.get('[data-password-help]').hidden=mode!=='register'&&mode!=='reset';
        this.get('[data-password-label]').textContent=mode==='reset'?'Nové heslo':'Heslo';
        this.get('.parent-account__primary').textContent=({login:'Přihlásit',register:'Vytvořit účet',forgot:'Poslat odkaz',reset:'Uložit heslo',verify:'Poslat ověření'})[mode];
        this.get('[data-forgot]').hidden=mode!=='login';this.get('[data-back]').hidden=mode==='login'||mode==='register';
        this.get('.parent-account__tabs').hidden=mode!=='login'&&mode!=='register';
        this.get('[data-google-area]').hidden=!this.methods.google||(mode!=='login'&&mode!=='register');
        this.root.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.mode===mode)));
        const eye=this.get('.parent-account__eye');eye.setAttribute('aria-pressed','false');eye.setAttribute('aria-label','Zobrazit heslo');
    }
    private setBusy(value:boolean){this.busy=value;this.root.setAttribute('aria-busy',String(value));
        this.email.readOnly=value;this.password.readOnly=value;
        this.root.querySelectorAll<HTMLButtonElement>('button:not(.parent-account__close)').forEach(button=>button.disabled=value);}
    private async submit(){
        if(this.busy)return;this.setBusy(true);this.message('');const request=this.request=new AbortController();
        const mode=this.mode,email=this.email.value.trim(),password=this.password.value;
        try{
            if(mode==='login'){
                await emailAuth('sign-in/email',{email,password,rememberMe:true},request.signal);
                if(this.request!==request)return;
                await this.signedIn();if(this.request===request)this.close();
            }else if(mode==='register'){
                await emailAuth('sign-up/email',{name:'Rodič',email,password,callbackURL:'/?auth=verified'},request.signal);
                if(this.request!==request)return;
                this.render('verify');this.message('Zkontrolujte e-mail. Účet potvrďte odkazem; pokud už účet máte, přihlaste se nebo obnovte heslo.',true);
            }else if(mode==='forgot'){
                await emailAuth('request-password-reset',{email,redirectTo:'/?auth=reset'},request.signal);
                if(this.request!==request)return;
                this.message('Pokud účet existuje, pošleme odkaz na nové heslo.',true);
            }else if(mode==='verify'){
                await emailAuth('send-verification-email',{email,callbackURL:'/?auth=verified'},request.signal);
                if(this.request!==request)return;
                this.message('Zkontrolujte e-mail i složku spam.',true);
            }else{
                await emailAuth('reset-password',{token:this.token,newPassword:password},request.signal);
                if(this.request!==request)return;
                this.token='';this.render('login');this.message('Heslo je uložené. Přihlaste se.',true);
            }
        }catch(error){
            if(request.signal.aborted||this.request!==request)return;
            if(error instanceof EmailAuthError && error.code==='EMAIL_NOT_VERIFIED'){
                this.render('verify');this.message('Nejprve potvrďte e-mail.');
            }else this.message(error instanceof EmailAuthError&&error.status===429?'Chvilku počkejte a zkuste to znovu.':
                error instanceof EmailAuthError&&error.code==='INVALID_EMAIL_OR_PASSWORD'?'E-mail nebo heslo nesouhlasí.':
                error instanceof EmailAuthError&&/TOKEN/.test(error.code)?'Odkaz už neplatí. Vyžádejte si nový.':'Nepodařilo se. Zkuste to znovu.');
        }finally{if(this.request===request){this.request=undefined;this.password.value='';this.setBusy(false);}}
    }
    private async google(){if(this.busy)return;this.setBusy(true);const request=this.request=new AbortController();
        try{await analytics()?.authContext();if(this.request!==request)return;
            const url=await startGoogleSignIn(this.returnPath,request.signal);if(this.request===request)location.assign(url);}
        catch{if(!request.signal.aborted&&this.request===request)this.message('Google není dostupný. Zkuste to znovu.');}
        finally{if(this.request===request){this.request=undefined;this.setBusy(false);}}}
    callbackMessage(text:string,success=true){this.message(text,success);}
    destroy(){this.resetRequest();this.root.remove();}
}
