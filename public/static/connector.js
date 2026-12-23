'use strict';
const localConnector='http://127.0.0.1:8765';
let connectorKey='';
function connectorFetch(path, options={}) {
  if(!connectorKey) return Promise.reject(new Error('Connect the local Windows mailer first.'));
  if(typeof path!=='string'||!path.startsWith('/api/')) return Promise.reject(new Error('Invalid API route.'));
  const headers=new Headers(options.headers||{});
  headers.set('X-BYPL-Connector-Key',connectorKey);
  return fetch(localConnector+path,{...options,headers,credentials:'omit',cache:'no-store',redirect:'error'});
}
const connectButton=document.getElementById('connectButton');
connectButton.addEventListener('click',async()=>{
  const field=document.getElementById('connectorCode'),state=document.getElementById('connectorState');
  connectorKey=field.value.trim();
  if(!connectorKey){state.textContent='Paste the connection code shown in your Windows connector window.';return;}
  connectButton.disabled=true;
  state.textContent='Connecting to the local mailer…';
  try {
    const response=await connectorFetch('/api/connector/health',{signal:AbortSignal.timeout(15000)});
    const result=await response.json();
    if(!response.ok||!result.ok||result.protocol!==1)throw new Error(result.error||'Connector version mismatch.');
    const script=document.createElement('script');script.src='/static/app.js';
    script.onload=()=>{
      field.value='';field.disabled=true;
      state.textContent='Connected to your PC. All order processing and Notes drafts use the local connector.';
      document.getElementById('workArea').hidden=false;
    };
    script.onerror=()=>{connectorKey='';connectButton.disabled=false;state.textContent='Could not load mailer. Reload this page and reconnect.';};
    document.body.appendChild(script);
  } catch(err) {
    connectorKey='';connectButton.disabled=false;
    state.textContent='Connection failed. Verify the Windows connector is running, this exact HTTPS address is approved, and local network access is allowed. '+err.message;
  }
});
