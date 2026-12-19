(() => {
  "use strict";
  const cfg = window.APP_SETTINGS || {};
  const $ = id => document.getElementById(id);
  const state = { notes: [], currentId: null, user: null, tokenClient: null, gapiReady: false, gisReady: false, saveTimer: null, images: [], savedEditorRange: null };
  const STORAGE_KEY = "silvern_note_cache_v1";
  const pages = ["notesPage", "editorPage", "accountPage", "creditsPage", "sharedPage"];
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const htmlToText = html => { const d=document.createElement("div"); d.innerHTML=String(html||""); return (d.innerText||d.textContent||"").trim(); };
  const sanitizeHTML = html => {
    const doc=new DOMParser().parseFromString(String(html||""),"text/html");
    const allowed=new Set(["B","STRONG","I","EM","U","S","P","DIV","BR","UL","OL","LI","BLOCKQUOTE","H2","H3","A","IMG"]);
    doc.body.querySelectorAll("*").forEach(el=>{
      if(!allowed.has(el.tagName)){el.replaceWith(...el.childNodes);return;}
      [...el.attributes].forEach(a=>{
        if(el.tagName==="IMG" && a.name==="src" && /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(a.value))return;
        if(el.tagName==="A" && a.name==="href" && /^https?:\/\//i.test(a.value))return;
        if(el.tagName==="IMG" && a.name==="class" && a.value==="note-inline-image")return;
        if(a.name==="style" && /^(text-align:\s*(left|center|right|justify);?\s*)$/i.test(a.value.trim()))return;
        el.removeAttribute(a.name);
      });
      if(el.tagName==="IMG"){el.setAttribute("class","note-inline-image");el.setAttribute("draggable","true");}
      if(el.tagName==="A"){el.setAttribute("target","_blank");el.setAttribute("rel","noopener");}
    });
    return doc.body.innerHTML;
  };
  const dateLabel = v => { try { return new Intl.DateTimeFormat("id-ID",{day:"numeric",month:"short",year:"numeric"}).format(new Date(v)); } catch { return ""; } };
  function toast(msg) { const el=$("toast"); el.textContent=msg; el.classList.add("show"); setTimeout(()=>el.classList.remove("show"),2600); }
  function showPage(id) {
    pages.forEach(p => $(p).classList.toggle("active", p===id));
    document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("selected", b.dataset.page===id));
    $("newNoteTop").classList.toggle("hidden", id!=="notesPage");
    if (id==="notesPage") renderNotes();
  }
  function loadCache() { try { const d=JSON.parse(localStorage.getItem(STORAGE_KEY)||"[]"); return Array.isArray(d)?d:[]; } catch { return []; } }
  function cache() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.notes)); } catch { toast("Penyimpanan perangkat penuh. Hapus foto besar atau sinkronkan ke Drive."); } }
  function activeNote() { return state.notes.find(n=>n.id===state.currentId); }
  function makeNote() {
    const n={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),title:"",body:"",font:$("defaultFont")?.value||"Inter",fontSize:Number($("defaultSize")?.value||16),images:[],updatedAt:new Date().toISOString(),driveId:null};
    state.notes.unshift(n); state.currentId=n.id; state.images=[]; cache(); openEditor(n.id); saveToDriveSoon(); 
  }
  function renderNotes() {
    const q=$("searchInput").value.trim().toLowerCase();
    const notes=state.notes.filter(n=>(n.title+" "+n.body).toLowerCase().includes(q));
    $("noteCount").textContent=`${state.notes.length} catatan`;
    $("notesGrid").innerHTML=notes.map(n=>`<button class="note-card" data-note="${esc(n.id)}"><h3>${esc(n.title||"Tanpa judul")}</h3><p>${esc(htmlToText(n.body||"Catatan kosong"))}</p><span class="note-date">${dateLabel(n.updatedAt)}${n.images?.length?" · ▧ foto":""}</span></button>`).join("");
    $("emptyState").classList.toggle("hidden",state.notes.length>0);
    $("notesGrid").classList.toggle("hidden",notes.length===0);
    $("notesGrid").querySelectorAll("[data-note]").forEach(b=>b.addEventListener("click",()=>openEditor(b.dataset.note)));
  }
  function openEditor(id) {
    const n=state.notes.find(x=>x.id===id); if(!n)return;
    state.currentId=id; state.images=Array.isArray(n.images)?[...n.images]:[];
    $("noteTitle").value=n.title||""; $("noteBody").innerHTML=sanitizeHTML(n.body||"");
    $("fontPicker").value=n.font||"Inter"; $("fontSizePicker").value=String(n.fontSize||16);
    applyTypography(); renderImages(); $("updatedAt").textContent=dateLabel(n.updatedAt);
    $("saveStatus").textContent=state.user?"Sinkronisasi Google Drive aktif":"Tersimpan di perangkat";
    showPage("editorPage");
  }
  function applyTypography(){ $("noteBody").style.fontFamily=$("fontPicker").value; $("noteBody").style.fontSize=$("fontSizePicker").value+"px"; }
  function insertAtCursor(node){
    const editor=$("noteBody");editor.focus();
    const sel=window.getSelection();
    const rangeToUse=(state.savedEditorRange && editor.contains(state.savedEditorRange.startContainer)) ? state.savedEditorRange : (sel && sel.rangeCount && editor.contains(sel.anchorNode) ? sel.getRangeAt(0) : null);
    if(rangeToUse){
      const range=rangeToUse.cloneRange();range.deleteContents();range.insertNode(node);range.setStartAfter(node);range.collapse(true);sel?.removeAllRanges();sel?.addRange(range);state.savedEditorRange=range.cloneRange();
    }else{editor.appendChild(node);}
    const spacer=document.createElement("p");spacer.innerHTML="<br>";node.parentNode.insertBefore(spacer,node.nextSibling);
    const r=document.createRange();r.selectNodeContents(spacer);r.collapse(true);sel?.removeAllRanges();sel?.addRange(r);
  }
  function insertImage(dataUrl){
    const img=document.createElement("img");img.src=dataUrl;img.alt="Foto catatan";img.className="note-inline-image";img.draggable=true;
    insertAtCursor(img);updateCurrent();
  }
  function renderImages() { $("imagePreview").innerHTML=""; }
    function updateCurrent() {
    const n=activeNote(); if(!n)return;
    n.title=$("noteTitle").value; n.body=sanitizeHTML($("noteBody").innerHTML); n.font=$("fontPicker").value;
    n.fontSize=Number($("fontSizePicker").value); n.images=[...state.images]; n.updatedAt=new Date().toISOString();
    $("updatedAt").textContent=dateLabel(n.updatedAt); $("saveStatus").textContent=state.user?"Menyimpan…":"Tersimpan di perangkat";
    cache(); clearTimeout(state.saveTimer); state.saveTimer=setTimeout(()=>{ if(state.user) saveToDrive(n); else if(anotepadConfigured()) saveToAnotepad(n); else $("saveStatus").textContent="Tersimpan di perangkat"; },900);
  }
  async function readAsDataURL(file) { return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);}); }
  async function addImages(files) {
    for(const file of files){
      if(!file.type.startsWith("image/"))continue;
      if(file.size>(cfg.storage?.maxImageMB||5)*1024*1024){toast(`${file.name} terlalu besar. Maksimal ${cfg.storage?.maxImageMB||5} MB.`);continue;}
      try{insertImage(await readAsDataURL(file));}catch{toast("Foto gagal dibaca.");}
    }
    $("imagePreview").innerHTML="";
  }
    function anotepadConfigured(){return cfg.anotepad?.enabled && cfg.anotepad?.personalAccessToken && !cfg.anotepad.personalAccessToken.startsWith("ISI_");}
  async function anotepadRequest(path, options={}){
    const res=await fetch((cfg.anotepad.baseUrl||"https://api.anotepad.com/api/v1")+path,{...options,headers:{"Authorization":"Bearer "+cfg.anotepad.personalAccessToken,"Content-Type":"application/json",...(options.headers||{})}});
    if(!res.ok){let detail="";try{detail=await res.text();}catch{}throw new Error("aNotepad API "+res.status+" "+detail);}
    if(res.status===204)return null;const t=await res.text();return t?JSON.parse(t):null;
  }
  async function syncAnotepad(){
    if(!anotepadConfigured())return;
    try{
      const remote=await anotepadRequest("/notes/content?start=0&count=1000");
      if(Array.isArray(remote)){
        const map=new Map(state.notes.map(n=>[n.id,n]));
        remote.forEach(r=>{
          const id="anotepad:"+r.Number;
          const old=map.get(id);
          const n={id,title:r.Title||"Tanpa judul",body:esc(r.Content||"").replace(/\n/g,"<br>"),font:"Inter",fontSize:16,images:[],updatedAt:r.DateUpdated||r.DateCreated||new Date().toISOString(),anotepadNumber:r.Number};
          if(!old||new Date(n.updatedAt)>new Date(old.updatedAt))map.set(id,n);
        });
        state.notes=[...map.values()].sort((a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt));cache();renderNotes();
      }
      setDriveStatus("aNotepad API tersambung. Catatan teks disinkronkan.");
    }catch(e){setDriveStatus("aNotepad gagal diakses. Periksa Personal Access Token, paket Pro/Max, dan dukungan CORS API.");}
  }
  async function saveToAnotepad(note){
    if(!anotepadConfigured()||!note)return;
    try{
      const payload={Title:(note.title||"Catatan baru").slice(0,200),Content:htmlToText(note.body||""),Type:"PlainText",Access:cfg.anotepad.defaultAccess||"Private",Password:null};
      let result;
      if(note.anotepadNumber)result=await anotepadRequest("/notes/"+encodeURIComponent(note.anotepadNumber),{method:"PUT",body:JSON.stringify(payload)});
      else {result=await anotepadRequest("/notes",{method:"POST",body:JSON.stringify(payload)});if(result?.Number){note.anotepadNumber=result.Number;note.id="anotepad:"+result.Number;state.currentId=note.id;cache();}}
      $("saveStatus").textContent="Tersimpan ke aNotepad";setDriveStatus("Catatan teks tersimpan ke aNotepad.");
    }catch(e){$("saveStatus").textContent="Tersimpan lokal · API gagal";setDriveStatus("Gagal menyimpan ke aNotepad. Periksa token, paket akun, dan CORS.");}
  }
  function googleConfigured(){return cfg.google && cfg.google.apiKey && !cfg.google.apiKey.startsWith("ISI_") && cfg.google.clientId && !cfg.google.clientId.startsWith("ISI_");}
  function setDriveStatus(text){$("driveStatus").textContent=text;}
  function updateAccount() {
    const u=state.user;
    $("accountName").textContent=u?.name||"Akun pengguna"; $("accountEmail").textContent=u?.email||"Belum login";
    $("profileInitial").textContent=(u?.name||"S").trim().charAt(0).toUpperCase();
    $("signOut").classList.toggle("hidden",!u);
    $("googleSignIn").classList.toggle("hidden",!!u);
    if(u)setDriveStatus("Login aktif. Catatan baru akan disinkronkan ke Google Drive akun ini.");
  }
  function loadGoogleLibraries() {
    if(!googleConfigured()){setDriveStatus("Tambahkan API key dan OAuth Client ID di settings.js, lalu deploy ulang untuk mengaktifkan Google Drive.");return;}
    const poll=setInterval(()=>{
      if(window.gapi && window.google?.accounts?.oauth2){
        clearInterval(poll);
        window.gapi.load("client",async()=>{
          try{await gapi.client.init({apiKey:cfg.google.apiKey,discoveryDocs:cfg.google.discoveryDocs});state.gapiReady=true;initGIS();}
          catch(e){setDriveStatus("Google API gagal diinisialisasi. Periksa API key dan Google Drive API di Google Cloud.");}
        });
      }
    },250);
    setTimeout(()=>clearInterval(poll),15000);
  }
  function initGIS(){
    try{
      state.tokenClient=google.accounts.oauth2.initTokenClient({client_id:cfg.google.clientId,scope:cfg.google.scopes,callback:async(resp)=>{
        if(resp.error){toast("Login Google gagal: "+resp.error);return;}
        try{
          const r=await gapi.client.drive.about.get({fields:"user(displayName,emailAddress,photoLink)"});
          const u=r.result.user; state.user={name:u.displayName||"Pengguna Google",email:u.emailAddress||"",photo:u.photoLink||""};
          updateAccount(); toast("Login Google berhasil."); await syncFromDrive();
          if(activeNote()) saveToDrive(activeNote());
        }catch(e){toast("Tidak bisa membaca akun Google. Periksa izin Drive.");}
      }});
      state.gisReady=true;
      $("googleSignIn").innerHTML='<button class="soft-button" id="googleLoginButton">G Masuk dengan Google</button>';
      $("googleLoginButton").addEventListener("click",()=>state.tokenClient.requestAccessToken({prompt:state.user?"":"consent"}));
    }catch(e){setDriveStatus("Google Sign-In belum siap. Pastikan domain sudah terdaftar di OAuth Client.");}
  }
  async function syncFromDrive(){
    if(!state.user||!state.gapiReady)return;
    try{
      const r=await gapi.client.drive.files.list({q:"name = 'silvern_note_data.json' and trashed = false",spaces:"drive",fields:"files(id,name,modifiedTime)",pageSize:10,orderBy:"modifiedTime desc"});
      const files=r.result.files||[];
      if(!files.length){for(const n of state.notes)await saveToDrive(n);setDriveStatus("Drive siap. Catatan tersimpan ke akun Google ini.");return;}
      const file=files[0]; const content=await gapi.client.request({path:`/drive/v3/files/${file.id}`,params:{alt:"media"},headers:{},method:"GET"});
      let remote=[]; try{remote=JSON.parse(content.body);}catch{}
      if(Array.isArray(remote)&&remote.length){
        const merged=new Map(remote.map(n=>[n.id,n]));
        state.notes.forEach(n=>{if(!merged.has(n.id)||new Date(n.updatedAt)>new Date(merged.get(n.id).updatedAt))merged.set(n.id,n);});
        state.notes=[...merged.values()].sort((a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt)); cache();renderNotes();
      }
      setDriveStatus("Sinkronisasi selesai. Data catatan tersedia di Google Drive.");
    }catch(e){setDriveStatus("Sinkronisasi gagal. Cek akses Google Drive API dan izin akun.");}
  }
  async function saveToDrive(note){
    if(!state.user||!state.gapiReady||!note)return;
    try{
      const payload=JSON.stringify(state.notes);
      const blob=new Blob([payload],{type:"application/json"});
      const metadata={name:"silvern_note_data.json",mimeType:"application/json"};
      const existing=await gapi.client.drive.files.list({q:"name = 'silvern_note_data.json' and trashed = false",spaces:"drive",fields:"files(id)",pageSize:1});
      const id=existing.result.files?.[0]?.id;
      const boundary="silver_note_boundary";
      const multipart=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${payload}\r\n--${boundary}--`;
      const path=id?`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=multipart`:"https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart";
      const res=await fetch(path,{method:id?"PATCH":"POST",headers:{Authorization:"Bearer "+gapi.client.getToken().access_token,"Content-Type":"multipart/related; boundary="+boundary},body:multipart});
      if(!res.ok)throw new Error("upload");
      $("saveStatus").textContent="Tersinkron ke Google Drive"; setDriveStatus("Catatan terbaru sudah disinkronkan ke Google Drive.");
    }catch(e){$("saveStatus").textContent="Tersimpan lokal · sinkronisasi gagal";setDriveStatus("Gagal menyimpan ke Drive. Catatan tetap ada di perangkat ini; cek konfigurasi Google.");}
  }
  function saveToDriveSoon(){if(state.user&&activeNote())saveToDrive(activeNote());}
  async function shareCurrent(){
    const n=activeNote();if(!n)return;
    updateCurrent();
    if(!state.user||!state.gapiReady){toast("Login Google dulu untuk membuat link berbagi.");return;}
    try{
      await saveToDrive(n);
      const blob=new Blob([JSON.stringify(n)],{type:"application/json"});
      const boundary="silver_share_boundary";
      const metadata={name:`SilverNote - ${n.title||"Tanpa judul"}`,mimeType:"application/json"};
      const multipart=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${JSON.stringify(n)}\r\n--${boundary}--`;
      const res=await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",{method:"POST",headers:{Authorization:"Bearer "+gapi.client.getToken().access_token,"Content-Type":"multipart/related; boundary="+boundary},body:multipart});
      if(!res.ok)throw new Error("create");
      const file=await res.json();
      await gapi.client.drive.permissions.create({fileId:file.id,resource:{role:"reader",type:"anyone"}});
      const url=new URL(location.href);url.searchParams.set("share",file.id);
      await navigator.clipboard.writeText(url.toString());
      toast("Link berbagi disalin. Siapa pun yang punya link dapat membaca catatan ini.");
    }catch(e){toast("Gagal membuat link. Pastikan izin Drive dan clipboard tersedia.");}
  }
  async function loadShared(id){
    showPage("sharedPage");$("newNoteTop").classList.add("hidden");
    if(!googleConfigured()){$("sharedTitle").textContent="Konfigurasi belum lengkap";$("sharedError").textContent="Pemilik website perlu mengisi API key Google di settings.js.";return;}
    try{
      const res=await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(id)}?alt=media&key=${encodeURIComponent(cfg.google.apiKey)}`);
      if(!res.ok)throw new Error("unavailable");
      const n=await res.json();
      $("sharedTitle").textContent=n.title||"Tanpa judul";$("sharedDate").textContent="Dibagikan melalui SilverNote · "+dateLabel(n.updatedAt);
      $("sharedBody").innerHTML=sanitizeHTML(n.body||"");$("sharedBody").style.fontFamily=n.font||"Inter";$("sharedBody").style.fontSize=(n.fontSize||16)+"px";
      $("sharedImages").innerHTML="";
    }catch(e){$("sharedTitle").textContent="Catatan tidak dapat dibuka";$("sharedError").textContent="Pastikan pemilik membuat link berbagi yang aktif dan file dapat diakses oleh siapa pun yang memiliki link.";}
  }
  function init(){
    $("officialChannel").href=cfg.officialChannel||"#";$("ownerInstagram").href=cfg.instagram||"#";
    $("greeting").textContent=cfg.appName||"Catatan";
    state.notes=loadCache().sort((a,b)=>new Date(b.updatedAt)-new Date(a.updatedAt));renderNotes();
    $("newNoteTop").addEventListener("click",makeNote);$("emptyNew").addEventListener("click",makeNote);
    $("searchInput").addEventListener("input",renderNotes);
    $("backToNotes").addEventListener("click",()=>{cache();showPage("notesPage");});
    $("noteTitle").addEventListener("input",updateCurrent);$("noteBody").addEventListener("input",updateCurrent);
    const rememberEditorCursor=()=>{const sel=window.getSelection();if(sel&&sel.rangeCount&&$("noteBody").contains(sel.anchorNode))state.savedEditorRange=sel.getRangeAt(0).cloneRange();};
    $("noteBody").addEventListener("keyup",rememberEditorCursor);$("noteBody").addEventListener("mouseup",rememberEditorCursor);
    $("imagePicker").addEventListener("click",rememberEditorCursor);
    $("noteBody").addEventListener("paste",e=>{e.preventDefault();const t=(e.clipboardData||window.clipboardData).getData("text/plain");document.execCommand("insertText",false,t);});
    document.querySelectorAll("[data-command]").forEach(b=>b.addEventListener("click",()=>{ $("noteBody").focus();document.execCommand(b.dataset.command,false,null);updateCurrent();}));
    $("noteBody").addEventListener("dragover",e=>{if([...e.dataTransfer.types].includes("Files"))e.preventDefault();});
    $("noteBody").addEventListener("drop",async e=>{if(e.dataTransfer.files?.length){e.preventDefault();await addImages([...e.dataTransfer.files]);}});
    $("noteBody").addEventListener("click",e=>{const img=e.target.closest("img.note-inline-image");if(img){img.draggable=true;img.title="Seret foto ini untuk memindahkan posisinya";}});
    $("fontPicker").addEventListener("change",()=>{applyTypography();updateCurrent();});
    $("fontSizePicker").addEventListener("change",()=>{applyTypography();updateCurrent();});
    $("imagePicker").addEventListener("change",e=>{addImages([...e.target.files]);e.target.value="";});
    $("shareNote").addEventListener("click",shareCurrent);
    $("deleteNote").addEventListener("click",()=>{if(!state.currentId)return;if(confirm("Hapus catatan ini?")){const doomed=activeNote();state.notes=state.notes.filter(n=>n.id!==state.currentId);state.currentId=null;cache();if(doomed?.anotepadNumber&&anotepadConfigured())anotepadRequest("/notes/"+encodeURIComponent(doomed.anotepadNumber),{method:"DELETE"}).catch(()=>toast("Catatan dihapus lokal, tetapi gagal dihapus dari aNotepad."));showPage("notesPage");toast("Catatan dihapus.");}});
    document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>showPage(b.dataset.page)));
    $("signOut").addEventListener("click",()=>{try{google.accounts.oauth2.revoke(gapi.client.getToken()?.access_token||"");}catch{}state.user=null;updateAccount();setDriveStatus("Keluar dari Google. Catatan lokal tetap tersedia.");});
    $("defaultFont").addEventListener("change",()=>{localStorage.setItem("silver_default_font",$("defaultFont").value);});
    $("defaultSize").addEventListener("change",()=>{localStorage.setItem("silver_default_size",$("defaultSize").value);});
    const shareId=new URLSearchParams(location.search).get("share");
    if(shareId){loadShared(shareId);}else{loadGoogleLibraries();syncAnotepad();}
    const dFont=localStorage.getItem("silver_default_font");if(dFont)$("defaultFont").value=dFont;
    const dSize=localStorage.getItem("silver_default_size");if(dSize)$("defaultSize").value=dSize;
    setTimeout(()=>{$("loadingScreen").classList.add("fade");setTimeout(()=>$("loadingScreen").remove(),400);$("app").classList.remove("hidden");},Math.max(400,cfg.loading?.durationMs||1100));
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();