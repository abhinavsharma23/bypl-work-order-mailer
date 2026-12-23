let batch='',rows=[],current=null,edits={},approvalOptions=[];let $=id=>document.getElementById(id);let status=t=>$('status').textContent=t;
const fieldMap={to:'to',cc:'cc',contact:'vendor_contact',mobile:'vendor_mobile',execution:'execution',exmobile:'execution_mobile',description:'description'};
function val(row,key){return (edits[row.id]||{})[key] ?? row[key] ?? ''}
function draftBody(row){let d=val(row,'description')||'[SCHEME DESCRIPTION TO VERIFY]';if(row.scheme&&!d.toUpperCase().startsWith(row.scheme.toUpperCase()))d=row.scheme+', '+d;return `M/s ${row.vendor_name||'[VENDOR]'},\n\nPlease find attached herewith the order number ${row.wo||'[ORDER NUMBER]'} dated ${row.date||'[DATE]'} for the “${d}”, at BYPL.\n\nPlease confirm your acceptance of this order by replying to this email. We also request that you send us a signed, stamped, and accepted copy within three (3) working days. If we do not receive any communication from you within this time frame, we will consider the order accepted in its entirety.\n\nThank you for your attention to this matter.\n\nVendor contact person & Mob. No. - ${val(row,'vendor_contact')||'[VERIFY]'} - ${val(row,'vendor_mobile')||'[VERIFY]'}\nExecution Engineer - ${val(row,'execution')||'[VERIFY]'} - ${val(row,'execution_mobile')||'[VERIFY]'}\n\nRegards & Thanks,\n${$('mailerName').value.trim()||'[MAILER NAME]'}`}
function showRow(id){current=rows.find(x=>x.id===id);if(!current)return;
 $('ehvAssignmentWrap').hidden=current.master_group!=='ehv'||['EE','EC'].includes((current.scheme||'').slice(0,2).toUpperCase());
 $('ehvAssignment').value=(edits[current.id]||{}).approval_id||'';
 $('preview').hidden=false;for(let [element,key] of Object.entries(fieldMap))$(element).value=val(current,key);$('subject').value=current.subject;$('body').value=draftBody(current);$('preview').scrollIntoView({behavior:'smooth',block:'start'});}
function render(){let body=$('rows');body.textContent='';for(let r of rows){let tr=document.createElement('tr');let checked=document.createElement('td'),cb=document.createElement('input');cb.type='checkbox';cb.checked=true;cb.className='pick';cb.dataset.id=r.id;cb.onclick=e=>e.stopPropagation();checked.append(cb);tr.append(checked);for(let s of [r.wo,r.scheme,r.vendor_name,r.division]){let td=document.createElement('td');td.textContent=s||'—';tr.append(td)}let td=document.createElement('td');td.className=r.issues.length?'warn':'good';td.textContent=r.issues.length?`Review ${r.issues.length} fields`:'Matched';td.title=r.issues.join('; ');tr.append(td);tr.onclick=()=>showRow(r.id);body.append(tr)}if(!rows.length)body.innerHTML='<tr><td colspan="6" class="empty">No work orders uploaded.</td></tr>';$('count').textContent=rows.length;$('ready').textContent=rows.filter(x=>!x.issues.length).length;$('issues').textContent=rows.filter(x=>x.issues.length).length;}
$('pdfs').onchange=()=>{$('folder').value='';$('chosen').textContent=$('pdfs').files.length+' file(s) selected'};
$('folder').onchange=()=>{$('pdfs').value='';$('chosen').textContent=$('folder').files.length+' folder file(s) selected'};
$('process').onclick=async()=>{let files=[...($('pdfs').files.length?$('pdfs').files:$('folder').files)].filter(x=>/\.(pdf|zip)$/i.test(x.name));if(!files.length)return status('Choose PDFs, ZIP, or a folder containing PDFs.');let form=new FormData();for(let f of files)form.append('files',f);status('Extracting order details…');try{const analyzedVersion=await beforeAnalyze();let resp=await connectorFetch('/api/upload',{method:'POST',body:form});let data=await resp.json();if(!resp.ok)throw new Error(data.error);$('notesVerification').hidden=true;batch=data.batch;batchMasterVersion=analyzedVersion;rows=data.rows;edits={};current=null;$('preview').hidden=true;render();status(`${rows.length} work orders processed. ${data.errors.length?'Errors: '+data.errors.join('; '):'Review unmatched and incomplete fields.'}`);}catch(e){status('Upload failed: '+e.message)}};
$('ehvAssignment').onchange=()=>{
 if(!current)return;
 const match=approvalOptions.find(a=>a['Assignment ID']===$('ehvAssignment').value);
 $('execution').value=match ? match['Execution Engineer']||'' : current.execution;
 $('exmobile').value=match ? match['Execution Mobile']||'' : current.execution_mobile;
 $('cc').value=match ? [match['Execution Email / Notes ID'],match['Divisional Head Email / Notes ID'],match['Circle Head Email / Notes ID']].filter(Boolean).join('; ') : current.cc;
};
function saveCurrent(){
 if(!current)return;
 const updated={};
 for(const [element,key] of Object.entries(fieldMap))updated[key]=$(element).value.trim();
 updated.approval_id=$('ehvAssignment').value;
 edits[current.id]=updated;
 $('body').value=draftBody(current);
}
$('save').onclick=()=>{saveCurrent();status('Changes saved for this batch.');};
function payload(){return {mailbox:$('mailbox').value,batch,ids:[...document.querySelectorAll('.pick:checked')].map(x=>x.dataset.id),edits}}
async function post(path,download=false){if(!$('mailerName').value.trim()){await refreshSender();if(!$('mailerName').value.trim())return status('HCL Notes connection failed: '+$('senderState').textContent);}if(!batch)return status('Upload work orders first.');saveCurrent();let p=payload();if(!p.ids.length)return status('Choose at least one work order.');if(rows.filter(x=>p.ids.includes(x.id)&&x.issues.some(issue=>!issue.endsWith("CC missing") && (!issue.endsWith("master match missing") || issue.startsWith("Vendor")))).length&&!confirm('Some selected orders have unverified master data. Continue?'))return;if(path==='/api/notes'&&rows.some(r=>p.ids.includes(r.id)&&!val(r,'cc').trim())&&!confirm('Some selected work orders have no CC recipients. Create unsent drafts with the available To recipients?'))return;status('Preparing draft output…');$('notes').disabled=true;try{await beforeDraft();let resp=await connectorFetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)});if(download&&resp.ok){let b=await resp.blob(),url=URL.createObjectURL(b),a=document.createElement('a');a.href=url;a.download='BYPL_Work_Order_Email_Drafts.zip';a.click();URL.revokeObjectURL(url);status('Draft ZIP downloaded. Review drafts, recipient addresses, and attachments.');return}let j=await resp.json();if(!resp.ok)throw Error(j.error);if(path==='/api/notes'){showVerification(j)}else{status(JSON.stringify(j,null,2))}}catch(e){status('Error: '+e.message)}finally{$('notes').disabled=false;}}

function showVerification(j){
  const panel=$('notesVerification'), summary=$('notesSummary'), tbody=$('notesVerificationRows');
  panel.hidden=false;summary.textContent=j.summary||'Drafts verification was not completed.';
  summary.className=j.unverified_count===0&&j.verified_count>0?'good':'warn';
  tbody.replaceChildren();
  for(const item of j.results||[]){
    let tr=document.createElement('tr');
    const verified=item.verified_in_drafts===true;
    for(const value of [item.wo||'—',item.scheme||'—',item.mailbox||j.mailbox||'—',
      verified?'CONFIRMED IN DRAFTS':(item.status||'NOT VERIFIED'),item.send_fields_checked?'YES — UI test required':'NOT CHECKED',item.unid||'—',item.detail||'']){
      const td=document.createElement('td');td.textContent=value;tr.appendChild(td);
    }
    const actionCell=document.createElement('td');
    if(verified && item.notes_edit_url && item.notes_edit_url.startsWith('notes://') && item.notes_edit_url.endsWith('?EditDocument')){
      const link=document.createElement('a');link.textContent='Open in Notes (Edit)';link.href=item.notes_edit_url;
      link.className='btn'; link.title='Opens the native HCL Notes editor. Verify recipients/attachment then click Notes Send.';
      actionCell.appendChild(link);
      const copy=document.createElement('button');copy.type='button';copy.textContent='Copy link';copy.className='btn secondary';
      copy.onclick=async()=>{try{await navigator.clipboard.writeText(item.notes_edit_url);status('Notes Edit link copied. Paste into Windows Run (Win+R) if the browser blocks notes:// links.');}catch(e){status('Could not copy link. Open Notes Drafts and locate this UNID instead.')}};
      actionCell.appendChild(copy);
    }else actionCell.textContent='Review in Notes';
    tr.appendChild(actionCell);
    tr.className=verified?'good':'warn';tbody.appendChild(tr);
  }
  status((j.summary||'')+' '+(j.warning||''));
  panel.scrollIntoView({behavior:'smooth',block:'start'});
}

$('export').onclick=()=>post('/api/export',true);$('notes').onclick=()=>post('/api/notes');$('all').onchange=e=>document.querySelectorAll('.pick').forEach(x=>x.checked=e.target.checked);

$('refresh').onclick=async()=>{if(!confirm('Delete ALL currently uploaded work-order PDFs and pending batch previews? Vendor and division masters will be kept.'))return;let resp=await connectorFetch('/api/refresh',{method:'POST'}),data=await resp.json();if(!resp.ok)return status(data.error);$('notesVerification').hidden=true;batch='';rows=[];edits={};current=null;$('preview').hidden=true;$('pdfs').value='';$('folder').value='';$('chosen').textContent='No files selected';render();status(data.message)};
let stageToken='',stageCloudVersion=null;
$('masterDownload').onclick=async()=>{try{const group=$('masterType').value;const res=await connectorFetch('/api/master/'+group+'/download');if(!res.ok)throw Error('Download failed');const blob=await res.blob();const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=group+'_master.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){status(e.message)}};
for(const id of ['masterType','masterFile'])$(id).onchange=()=>{
 stageToken='';
 $('masterCommit').disabled=true;
 $('masterResults').textContent='';
};
$('masterPreview').onclick=async()=>{let f=$('masterFile').files[0];if(!f)return status('Select a master file.');let form=new FormData();form.append('file',f);form.append('group',$('masterType').value);stageToken='';$('masterCommit').disabled=true;$('masterResults').textContent='Reading and matching contact list…';try{await syncCloud();stageCloudVersion=cloudState.version;let resp=await connectorFetch('/api/master/preview',{method:'POST',body:form});let j=await resp.json();if(!resp.ok)throw Error(j.error);stageToken=j.token;$('masterCommit').disabled=Boolean(j.warnings.length||!j.changes);$('masterResults').textContent=JSON.stringify({rows:j.rows,changes:j.changes,mapped_columns:j.mapped_columns,warnings:j.warnings,unmatched:j.unmatched,review_changes:j.preview},null,2)}catch(e){$('masterResults').textContent='Preview failed: '+e.message}};
$('masterCommit').onclick=async()=>{if(!stageToken)return;if(!confirm('Publish reviewed master changes to ALL authorized users?'))return;try{const j=await stageCentralResult(stageToken,stageCloudVersion);$('masterResults').textContent=JSON.stringify(j,null,2);$('masterCommit').disabled=true;stageToken='';loadApprovalOptions();status('Central master published. Re-analyze work orders before creating drafts.')}catch(e){$('masterResults').textContent='Master update failed: '+e.message;stageToken='';$('masterCommit').disabled=true}};


async function loadApprovalOptions(){try{const r=await connectorFetch('/api/approval-options');const j=await r.json();approvalOptions=j.options||[];const sel=$('ehvAssignment');sel.innerHTML='<option value="">Select actual engineer / division</option>';for(const a of approvalOptions){const opt=document.createElement('option');opt.value=a['Assignment ID'];opt.textContent=`${a['Assignment ID']} • ${a.Circle} • ${a.Division} • ${a['Execution Engineer']}${a['Review Notes']?' ⚠ verify email':''}`;sel.append(opt)}}catch(e){status('Could not load EHV approvals: '+e.message)}}
loadApprovalOptions();

// Identity is read from the authenticated HCL Notes session, not localStorage or user input.
async function refreshSender(){
  $('mailerName').value='';
  $('senderState').textContent='Reading the signed-in HCL Notes user...';
  try{
    const response=await connectorFetch('/api/notes/sender',{cache:'no-store'});
    const result=await response.json();
    if(!response.ok || !result.available)throw new Error(result.error||'Notes identity unavailable');
    $('mailerName').value=result.name;
    $('senderState').textContent='Verified signed-in Notes user (including when delegated mailbox is selected).';
  }catch(error){
    $('senderState').textContent='Not verified: '+error.message;
    status('HCL Notes name unavailable. Open Notes and sign in, then click Refresh Sender.');
  }
  if(current)$('body').value=draftBody(current);
}
$('senderRefresh').onclick=refreshSender;
$('mailbox').addEventListener('change',()=>{if(current)$('body').value=draftBody(current);});
refreshSender();
