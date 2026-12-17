// Preserve the browser keys used by the original export.
const session = new Map<string, unknown>();
export async function loadSetting<T>(key:string, fallback:T):Promise<T>{
  if(session.has(key)) return session.get(key) as T;
  try {
    const raw=localStorage.getItem('paf2d_'+key);
    if(raw!==null) return JSON.parse(raw) ?? fallback;
  } catch { /* Corrupt or unavailable storage. */ }
  return fallback;
}
export async function saveSetting<T>(key:string, value:T):Promise<void>{
  session.set(key,value);
  try { localStorage.setItem('paf2d_'+key,JSON.stringify(value)); }
  catch { /* Keep the current session playable. */ }
}
export function registerAutoSave(getPayload:()=>Record<string,unknown>, intervalMs=15000){
  const save=()=>Object.entries(getPayload()).forEach(([k,v])=>void saveSetting(k,v));
  const hide=()=>{if(document.hidden) save()};
  const timer=window.setInterval(save,intervalMs);
  document.addEventListener('visibilitychange',hide);
  window.addEventListener('pagehide',save);
  return ()=>{
    clearInterval(timer);
    document.removeEventListener('visibilitychange',hide);
    window.removeEventListener('pagehide',save);
  };
}
