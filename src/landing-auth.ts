import { signOutGoogle, startGoogleSignIn } from './auth/googleAuth';
import { analytics } from './telemetry/AnalyticsClient';
import './telemetry/landingMeasurement';
import { authMethods, type AuthMethods } from './auth/emailAuth';
import { ParentAccountDialog } from './auth/ParentAccountDialog';

const root = document.querySelector<HTMLElement>('[data-auth-root]');
const signInButton = root?.querySelector<HTMLButtonElement>('[data-auth-sign-in]');
const signInLabel = root?.querySelector<HTMLElement>('[data-auth-label]');
const signedInPanel = root?.querySelector<HTMLElement>('[data-auth-ready]');
const signOutButton = root?.querySelector<HTMLButtonElement>('[data-auth-sign-out]');
const message = root?.querySelector<HTMLElement>('[data-auth-message]');
const emailButton=root?.querySelector<HTMLButtonElement>('[data-auth-email]');
let methods:AuthMethods={google:true,email:false};
let dialog:ParentAccountDialog|undefined;

function setAnonymous(messageText?: string): void {
  if (!root || !signInButton || !signInLabel || !signedInPanel || !message) return;
  root.hidden = false;
  root.dataset.authState = 'anonymous';
  signInButton.hidden = !methods.google;
  signInButton.disabled = false;
  signInLabel.textContent = 'Přihlásit se přes Google';
  signedInPanel.hidden = true;
  message.hidden = false;
  message.textContent = messageText
    ?? 'Účet pro rodiče. Jméno dítěte zvolíte ve hře.';
  if(emailButton)emailButton.hidden=!methods.email;
}

function setAuthenticated(): void {
  if (!root || !signInButton || !signedInPanel || !message) return;
  root.hidden = false;
  root.dataset.authState = 'authenticated';
  signInButton.hidden = true;
  if(emailButton)emailButton.hidden=true;
  signedInPanel.hidden = false;
  message.hidden = true;
}

function setUnavailable(): void {
  if (!root) return;
  root.dataset.authState = 'unavailable';
  root.hidden = true;
  if (signInButton) signInButton.disabled = true;
}

async function refreshSession(): Promise<void> {
  try {
    const response = await fetch('/v1/me', {
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (response.ok) {
      const data=await response.json();const admin=document.querySelector<HTMLAnchorElement>('[data-admin-link]');if(admin)admin.hidden=!data.capabilities?.analyticsAdmin;
      setAuthenticated();
      return;
    }
    if (response.status === 401) {
      const authError = new URLSearchParams(window.location.search).has('auth_error');
      setAnonymous(authError ? 'Přihlášení se nepodařilo. Zkus to prosím znovu.' : undefined);
      return;
    }
    setUnavailable();
  } catch {
    setUnavailable();
  }
}

signInButton?.addEventListener('click', async () => {
  signInButton.disabled = true;
  if (signInLabel) signInLabel.textContent = 'Otevírám Google…';

  try {
    void analytics()?.authContext();
    window.location.assign(await startGoogleSignIn('/'));
  } catch {
    setAnonymous('Google přihlášení se nepodařilo otevřít. Zkus to prosím znovu.');
  }
});

signOutButton?.addEventListener('click', async () => {
  signOutButton.disabled = true;
  try {
    await signOutGoogle();
    const admin=document.querySelector<HTMLAnchorElement>('[data-admin-link]');if(admin)admin.hidden=true;
    setAnonymous();
  } catch {
    if (message) {
      message.hidden = false;
      message.textContent = 'Odhlášení se nepodařilo. Zkus to prosím znovu.';
    }
  } finally {
    signOutButton.disabled = false;
  }
});

emailButton?.addEventListener('click',()=>dialog?.open());
async function initializeAccount(){
  methods=await authMethods().catch(()=>({google:true,email:false}));
  if(methods.email)dialog=new ParentAccountDialog(methods,refreshSession);
  const query=new URLSearchParams(location.search),mode=query.get('auth'),token=query.get('token'),error=query.get('error');
  // A password-reset token must not linger in browser URLs or leak via referrers.
  if(mode||token){query.delete('auth');query.delete('token');query.delete('error');
    history.replaceState(null,'',location.pathname+(query.size?'?'+query.toString():'')+location.hash);}
  await refreshSession();
  if(mode==='reset'&&dialog){
    dialog.open(token&&!error?'reset':'forgot',token??'');
    if(error)dialog.callbackMessage('Odkaz už neplatí. Vyžádejte si nový.',false);
  }else if(mode==='verified'&&dialog){dialog.open(error?'verify':'login');dialog.callbackMessage(error?'Ověření se nepodařilo. Vyžádejte si nový odkaz.':'E-mail je ověřený. Přihlaste se.',!error);}
  else if(mode==='login')dialog?.open();
}
void initializeAccount();
