'use strict';
const CLOUD='https://chgpbhmlzyizsftrghfn.supabase.co';
const PUBLISHABLE='sb_publishable_Rb5oCb538TREtitq1HwVqw_-5nmkNcA';
const el=id=>document.getElementById(id);
let cloudToken='',cloudRole='',cloudEmail='',cloudState=null,cloudFields=null,connectorPaired=false,workLoaded=false,batchMasterVersion=null,editorIndex=null;
const groupKeys={vendor:'Vendor Code',division:'Scheme Prefix',kcc:'Scheme Prefix',ehv:'Scheme Prefix',approval:'Assignment ID'};
async function cloudRequest(path,options={},auth=true){
 const headers=new Headers(options.headers||{});headers.set('apikey',PUBLISHABLE);
 if(auth){if(!cloudToken)throw Error('Sign in again.');headers.set('Authorization','Bearer '+cloudToken);}
 if(options.body)headers.set('Content-Type','application/json');
 const res=await fetch(CLOUD+path,{...options,headers,cache:'no-store',credentials:'omit'});
 const txt=await res.text();let data;try{data=txt?JSON.parse(txt):null}catch{data=null}
 if(!res.ok)throw Error(data?.msg||data?.message||data?.error_description||'Shared master request failed ('+res.status+'). Sign in again if your session expired.');
 return data;
}
function cloudMessage(msg){el('cloudStatus').textContent=msg;el('adminState').textContent=msg;el('cloudNotice').textContent=msg;}
async function loginCloud(signup=false){
 const email=el('cloudEmail').value.trim().toLowerCase(),password=el('cloudPassword').value;
 if(!email||!password){cloudMessage('Enter your email and password.');return}
 el('cloudSignIn').disabled=true;el('cloudSignUp').disabled=true;
 try{
  const result=await cloudRequest(signup?'/auth/v1/signup':'/auth/v1/token?grant_type=password',{method:'POST',body:JSON.stringify({email,password})},false);
  el('cloudPassword').value='';
  if(signup){cloudMessage('Account request submitted. Confirm your email, then sign in after administrator approval. If no verification mail arrives, ask the administrator to create your account.');return}
  cloudToken=result.access_token;cloudEmail=result.user.email.toLowerCase();
  const membership=await cloudRequest('/rest/v1/mailer_members?select=email,role,active&email=eq.'+encodeURIComponent(cloudEmail));
  if(!membership?.[0]?.active)throw Error('Your verified account is not approved. Ask the mailer administrator.');
  cloudRole=membership[0].role;
  await readCloud();
  el('cloudLogin').hidden=true;el('cloudInfo').hidden=false;el('connectorPanel').hidden=false;
  el('cloudIdentity').textContent=cloudEmail+' — '+(cloudRole==='admin'?'Administrator':'Authorized user');
  cloudMessage('Signed in. Connect your local Windows mailer.');
  if(cloudRole==='admin'){el('centralAdmin').hidden=false;await loadMembers().catch(e=>cloudMessage(e.message))}
 }catch(e){cloudToken='';cloudRole='';cloudMessage(e.message)}
 finally{el('cloudSignIn').disabled=false;el('cloudSignUp').disabled=false}
}
el('cloudSignIn').onclick=()=>loginCloud();el('cloudSignUp').onclick=()=>loginCloud(true);
el('cloudSignOut').onclick=async()=>{try{await cloudRequest('/auth/v1/logout',{method:'POST'})}catch{}finally{cloudToken='';location.reload()}};
async function readCloud(){
 const rows=await cloudRequest('/rest/v1/mailer_master?id=eq.1&select=id,payload,version,updated_at');
 if(!rows?.length)throw Error('Not authorized to read central master.');
 cloudState=rows[0];
 el('cloudRevision').textContent=cloudState.payload?'Revision '+cloudState.version+' • '+new Date(cloudState.updated_at).toLocaleString():'Waiting for initial master publication by admin';
 return cloudState;
}
async function connectorJSON(path,body){
 const r=await connectorFetch(path,body===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const j=await r.json();if(!r.ok)throw Error(j.error||'Local connector request failed');return j;
}
async function syncCloud(){
 await readCloud();
 if(!cloudState.payload)throw Error('Administrator must publish initial masters before work order processing.');
 await connectorJSON('/api/master/central-sync',{payload:cloudState.payload,version:cloudState.version});
 return cloudState.version;
}
async function publishPayload(payload,expected){
 if(cloudRole!=='admin')throw Error('Admin access required.');
 const rows=await cloudRequest('/rest/v1/mailer_master?id=eq.1&version=eq.'+expected,{method:'PATCH',headers:{Prefer:'return=representation'},body:JSON.stringify({payload})});
 if(!rows?.length)throw Error('Another administrator updated the master. Refresh and review the latest record before saving.');
 cloudState=rows[0];el('cloudRevision').textContent='Revision '+cloudState.version+' • '+new Date(cloudState.updated_at).toLocaleString();
 if(connectorPaired){try{await syncCloud()}catch(e){cloudMessage('Master published centrally, but this PC has not synced: '+e.message);throw e}}
 cloudMessage('Published revision '+cloudState.version+'. All authorized users receive it before their next analysis.');
 return cloudState;
}
async function centralConnectorReady(){
 connectorPaired=true;
 const local=await connectorJSON('/api/master/central-snapshot');cloudFields=local.fields;
 await readCloud();
 if(!cloudState.payload){
  if(cloudRole==='admin'){el('firstPublish').hidden=false;cloudMessage('Review your local master data, then publish it to initialize the shared database.');return}
  throw Error('Administrator has not published the initial masters.');
 }
 await syncCloud();startWorkArea();renderRecords();
}
function startWorkArea(){
 if(workLoaded)return;workLoaded=true;
 const script=document.createElement('script');script.src='/central/static/app.js';
 script.onload=()=>{el('workArea').hidden=false;el('masterImportPanel').hidden=cloudRole!=='admin';};
 script.onerror=()=>{workLoaded=false;cloudMessage('Unable to load work order interface. Reload the page.');};
 document.body.appendChild(script);
}
el('initialPublish').onclick=async()=>{
 if(!confirm('Publish all five master lists from this PC to the shared database? Use the latest approved records only.'))return;
 el('initialPublish').disabled=true;
 try{await readCloud();if(cloudState.payload)throw Error('The database has already been initialized. Refresh.');
 const local=await connectorJSON('/api/master/central-snapshot');cloudFields=local.fields;await publishPayload(local.payload,cloudState.version);
 el('firstPublish').hidden=true;startWorkArea();renderRecords();
 }catch(e){cloudMessage(e.message)}finally{el('initialPublish').disabled=false}
};
el('cloudRefresh').onclick=async()=>{try{if(connectorPaired){await syncCloud();startWorkArea();if(workLoaded&&typeof loadApprovalOptions==='function')await loadApprovalOptions()}else await readCloud();renderRecords();cloudMessage('Shared master is current.')}catch(e){cloudMessage(e.message)}};
async function beforeAnalyze(){batchMasterVersion=null;await syncCloud();const revision=cloudState.version;if(typeof loadApprovalOptions==='function')await loadApprovalOptions();return revision;}
async function beforeDraft(){await syncCloud();if(batchMasterVersion!==cloudState.version)throw Error('Master contacts changed after analysis. Re-analyze work orders before creating drafts.');}
async function stageCentralResult(token,expected){
 const merged=await connectorJSON('/api/master/central-stage-result',{token});const copy=structuredClone(cloudState.payload);copy[merged.group]=merged.rows;
 await publishPayload(copy,expected);renderRecords();return {message:'Master published centrally.',version:cloudState.version,total:merged.rows.length};
}
function renderRecords(){
 if(cloudRole!=='admin'||!cloudState?.payload||!cloudFields)return;
 el('addRecord').disabled=false;const g=el('editGroup').value,q=el('editSearch').value.trim().toLowerCase(),sel=el('editRecord');
 sel.replaceChildren();const matches=cloudState.payload[g].map((row,i)=>({row,i})).filter(x=>Object.values(x.row).join(' ').toLowerCase().includes(q));
 for(const {row,i} of matches){let o=document.createElement('option');o.value=String(i);o.textContent=[row[groupKeys[g]],row['Vendor Name']||row['Division Name']||row['Execution Engineer'],row['Email']||''].filter(Boolean).join(' — ')||'Record '+(i+1);sel.append(o)}
 editorIndex=matches.length?matches[0].i:null;renderFields();
}
function renderFields(newRow=false){
 const g=el('editGroup').value,fields=el('editFields');fields.replaceChildren();
 if(!cloudFields||!cloudState?.payload||(!newRow&&editorIndex===null)){el('publishRecord').disabled=true;el('deleteRecord').disabled=true;return}
 const row=newRow?{}:cloudState.payload[g][editorIndex];
 for(const field of cloudFields[g]){const label=document.createElement('label'),input=document.createElement('input');label.textContent=field;input.dataset.field=field;input.value=row[field]||'';label.append(input);fields.append(label)}
 el('publishRecord').disabled=false;el('deleteRecord').disabled=newRow;
}
el('editGroup').onchange=renderRecords;el('editSearch').oninput=renderRecords;
el('editRecord').onchange=()=>{editorIndex=Number(el('editRecord').value);renderFields()};
el('addRecord').onclick=()=>{editorIndex=null;renderFields(true)};
async function editRecord(remove=false){
 if(!cloudState?.payload||!cloudFields)return;
 const g=el('editGroup').value,copy=structuredClone(cloudState.payload),version=cloudState.version,idx=editorIndex;
 if(remove){if(idx===null||!confirm('Remove this record from the shared master for all users?'))return;copy[g].splice(idx,1)}
 else{const row=Object.fromEntries([...el('editFields').querySelectorAll('input')].map(i=>[i.dataset.field,i.value.trim()]));
  if(!row[groupKeys[g]]&&!(g==='vendor'&&row['Vendor Name'])){cloudMessage('Enter the code/prefix or vendor name.');return}
  if(row[groupKeys[g]]&&copy[g].some((r,i)=>i!==idx&&r[groupKeys[g]].toUpperCase()===row[groupKeys[g]].toUpperCase())){cloudMessage('Duplicate code. Edit the existing record instead.');return}
  if(idx===null)copy[g].push(row);else copy[g][idx]=row;
  if(!confirm('Save this master change for all authorized users?'))return;
 }
 el('publishRecord').disabled=true;el('deleteRecord').disabled=true;
 try{await publishPayload(copy,version);renderRecords()}catch(e){cloudMessage(e.message);renderFields(idx===null)}
}
el('publishRecord').onclick=()=>editRecord();el('deleteRecord').onclick=()=>editRecord(true);
async function loadMembers(){
 const rows=await cloudRequest('/rest/v1/mailer_members?select=email,role,active&order=email');el('membersList').replaceChildren();
 for(const m of rows){const row=document.createElement('tr');for(const v of [m.email,m.role]){const cell=document.createElement('td');cell.textContent=v;row.append(cell)}const cell=document.createElement('td');if(m.role==='admin'){cell.textContent='Administrator'}else{const button=document.createElement('button');button.textContent=m.active?'Disable':'Enable';button.onclick=async()=>{if(!confirm((m.active?'Disable':'Enable')+' shared master access for '+m.email+'?'))return;try{await cloudRequest('/rest/v1/mailer_members?email=eq.'+encodeURIComponent(m.email),{method:'PATCH',body:JSON.stringify({active:!m.active})});await loadMembers()}catch(e){cloudMessage(e.message)}};cell.append(button)}row.append(cell);el('membersList').append(row)}
}
el('approveMember').onclick=async()=>{const email=el('memberEmail').value.trim().toLowerCase();if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){cloudMessage('Enter a valid official email.');return}try{await cloudRequest('/rest/v1/mailer_members',{method:'POST',body:JSON.stringify({email,role:'user',active:true})});el('memberEmail').value='';await loadMembers();cloudMessage('Approved. Colleague can sign in after creating and verifying their account.')}catch(e){cloudMessage(e.message)}};
