import { analytics, startAnalytics } from './AnalyticsClient';
startAnalytics('web');
document.querySelectorAll<HTMLAnchorElement>('a[href="/hra/"]').forEach((anchor,index)=>anchor.addEventListener('click',async event=>{
    const client=analytics();client?.emit('play_clicked',{placement:['header','hero','account','footer'][index]??'other'});
    if(!client?.isEnabled()||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    event.preventDefault();
    // Wait only for the local durable write, never for a network response.
    await Promise.race([client.persist(),new Promise(resolve=>setTimeout(resolve,200))]);
    location.assign(anchor.href);
}));
