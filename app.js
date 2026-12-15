const SERVICES=["Hardware repair","Software and OS reinstall","Virus and malware removal","Data recovery","Screen or keyboard replacement","Network and Wi-Fi setup","Diagnostics and tune-up"];
const SLOTS=["09:00","10:00","11:00","13:00","14:00","15:00","16:00"];
const STATUSES=["Pending","Confirmed","In Progress","Completed","Cancelled"];
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
let db=null,uid=null,tab="login",fails=0,lockUntil=0,view="home",showN=false,flt="All";

function load(){try{db=JSON.parse(localStorage.getItem("ecc_db"))}catch(e){db=null}
 try{uid=sessionStorage.getItem("ecc_uid")}catch(e){}}
function save(){try{localStorage.setItem("ecc_db",JSON.stringify(db))}catch(e){}}
function setSession(id){uid=id;try{id?sessionStorage.setItem("ecc_uid",id):sessionStorage.removeItem("ecc_uid")}catch(e){}}
async function hp(p,salt){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(salt+":"+p));return[...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("")}
const rid=()=>Math.random().toString(36).slice(2,10);
async function mkUser(name,email,phone,role,pw){const salt=rid();return{id:rid(),name,email:email.toLowerCase(),phone,role,salt,hash:await hp(pw,salt),created:new Date().toISOString()}}
const defServ=()=>SERVICES.map((n,i)=>({id:rid(),name:n,price:[500,350,400,1500,1200,600,300][i],active:true}));
async function seed(){if(db&&db.users){let ch=0;if(!db.services){db.services=defServ();ch=1}if(!db.notes){db.notes=[];ch=1}if(ch)save();return}db={users:[],requests:[],services:defServ(),notes:[]};
 db.users.push(await mkUser("System Admin","admin@ecomputercare.com","09170000001","admin","Admin@123"));
 db.users.push(await mkUser("Demo Technician","tech@ecomputercare.com","09170000002","technician","Tech@1234"));save()}
const me=()=>db.users.find(u=>u.id===uid);
const uname=id=>{const u=db.users.find(x=>x.id===id);return u?u.name:"Unassigned"};
function notify(id,text){db.notes.push({id:rid(),userId:id,text,time:new Date().toISOString(),read:false})}
function notifyRole(role,text){db.users.filter(x=>x.role===role).forEach(x=>notify(x.id,text))}
const fmt=t=>new Date(t).toLocaleString([],{dateStyle:"medium",timeStyle:"short"});
const peso=n=>"₱"+Number(n).toLocaleString();
const fsel=()=>`<select data-filter aria-label="Filter by status" style="width:auto"><option>All</option>${STATUSES.map(s=>`<option ${s===flt?"selected":""}>${s}</option>`).join("")}</select>`;
function bars(rows){const m=Math.max(1,...rows.map(r=>r[1]));return rows.map(r=>`<div style="display:grid;grid-template-columns:minmax(110px,200px) 1fr 28px;gap:10px;align-items:center;margin:8px 0"><span>${esc(r[0])}</span><div style="background:var(--bg);border-radius:4px;height:12px"><div style="width:${r[1]/m*100}%;height:100%;background:var(--brand);border-radius:4px"></div></div><b>${r[1]}</b></div>`).join("")}
function reportsView(R){const ss=db.services.map(s=>[s.name,R.filter(r=>r.service===s.name).length]),st=STATUSES.map(s=>[s,R.filter(r=>r.status===s).length]);return `<h3 class="sec">Reports</h3><div class="cols2"><div class="card"><b>Requests by service</b>${bars(ss)}</div><div class="card"><b>Requests by status</b>${bars(st)}</div></div>`}
function servicesView(){return `<h3 class="sec">Service categories</h3><div class="card"><form id="svcForm" class="addsvc" novalidate><input id="sn" placeholder="Service name" aria-label="Service name"><input id="sp" type="number" min="0" placeholder="Starting price (₱)" aria-label="Starting price"><button class="btn" type="submit">Add service</button></form><div class="err" id="e-sn"></div><div class="tw"><table><thead><tr><th>Service</th><th>Starting price</th><th>Status</th><th></th></tr></thead><tbody>${db.services.map(s=>`<tr><td>${esc(s.name)}</td><td>${peso(s.price)}</td><td>${s.active?"Available":"Hidden"}</td><td><button class="btn ghost sm" data-tog="${s.id}">${s.active?"Hide":"Show"}</button> <button class="btn danger sm" data-rmsvc="${s.id}">Remove</button></td></tr>`).join("")}</tbody></table></div></div>`}
function notesPanel(u){const n=db.notes.filter(x=>x.userId===u.id).sort((a,b)=>b.time.localeCompare(a.time)).slice(0,15);return `<div class="card" style="margin-bottom:18px"><div class="row2"><b>Notifications</b><button class="btn ghost sm" data-readall>Mark all read</button></div>${n.length?n.map(x=>`<div style="padding:8px 0;border-top:1px solid var(--line);${x.read?"color:var(--muted)":"font-weight:500"}">${esc(x.text)}<div class="hint">${esc(fmt(x.time))}</div></div>`).join(""):`<div class="empty" style="margin-top:10px">You’re all caught up.</div>`}</div>`}
function profileView(u){return `<h2>My profile</h2><form class="card form" id="profForm" novalidate style="margin-top:14px"><label for="pn">Full name</label><input id="pn" value="${esc(u.name)}"><div class="err" id="e-pn"></div><label for="pe">Email</label><input id="pe" value="${esc(u.email)}" disabled><label for="pp">Mobile number</label><input id="pp" value="${esc(u.phone)}"><div class="err" id="e-pp"></div><label for="po">Current password (only to change it)</label><input id="po" type="password" autocomplete="current-password"><label for="pw2">New password</label><input id="pw2" type="password" autocomplete="new-password"><div class="err" id="e-pw2"></div><button class="btn full" type="submit">Save changes</button></form>`}
function toast(m){const t=document.createElement("div");t.className="toast";t.textContent=m;document.body.appendChild(t);setTimeout(()=>t.remove(),2400)}
const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
const taken=(date,skip)=>db.requests.filter(r=>r.date===date&&r.status!=="Cancelled"&&r.id!==skip).map(r=>r.slot);
function strength(p){let s=0;if(p.length>=8)s++;if(/[a-z]/.test(p)&&/[A-Z]/.test(p))s++;if(/\d/.test(p))s++;if(/[^A-Za-z0-9]/.test(p))s++;return s}

function authView(){
 const reg=tab==="register";
 return `<div class="auth"><aside class="rail"><div><h1>E-Computer Care</h1><p>Book computer repair and track every step, from request to finished job.</p></div>
 <ol class="track"><li class="on">Pending<small>Request received</small></li><li class="on">Confirmed<small>Schedule and technician set</small></li><li>In progress<small>Repair underway</small></li><li>Completed<small>Ready for pickup</small></li></ol>
 <small style="color:#8196b5">Capstone prototype · UCLM · Miao, Luceño, Pobadora</small></aside>
 <section class="panel"><div class="card form"><h2>${reg?"Create your account":"Welcome back"}</h2><div class="muted">${reg?"Register to book and track repairs.":"Log in to manage your service requests."}</div>
 <div class="tabs" role="tablist"><button role="tab" data-tab="login" aria-selected="${!reg}">Log in</button><button role="tab" data-tab="register" aria-selected="${reg}">Register</button></div>
 ${reg?`<form id="regForm" novalidate>
  <label for="rn">Full name</label><input id="rn" autocomplete="name"><div class="err" id="e-rn"></div>
  <label for="re">Email</label><input id="re" type="email" autocomplete="email"><div class="err" id="e-re"></div>
  <label for="rp">Mobile number</label><input id="rp" type="tel" inputmode="tel" placeholder="09XX XXX XXXX" autocomplete="tel"><div class="err" id="e-rp"></div>
  <label for="rr">I am a</label><select id="rr"><option value="customer">Customer</option><option value="technician">Technician / service provider</option></select><div class="hint">Administrator accounts are created by the system owner.</div>
  <label for="rw">Password</label><input id="rw" type="password" autocomplete="new-password"><div class="meter"><i id="meter"></i></div><div class="hint">At least 8 characters with upper and lower case letters and a number.</div><div class="err" id="e-rw"></div>
  <label for="rc">Confirm password</label><input id="rc" type="password" autocomplete="new-password"><div class="err" id="e-rc"></div>
  <button class="btn full" type="submit">Create account</button></form>`
 :`<form id="logForm" novalidate>
  <label for="le">Email</label><input id="le" type="email" autocomplete="username"><div class="err" id="e-le"></div>
  <label for="lw">Password</label><input id="lw" type="password" autocomplete="current-password"><div class="err" id="e-lw"></div>
  <button class="btn full" type="submit">Log in</button></form>
  <div class="demo">Try a demo account:<br>Admin: admin@ecomputercare.com / Admin@123<br>Technician: tech@ecomputercare.com / Tech@1234</div>`}
 </div></section></div>`}

function pill(s){return `<span class="pill st-${esc(s)}">${esc(s)}</span>`}
function slotOpts(date,sel){const t=date?taken(date):[];return SLOTS.map(s=>`<option value="${s}" ${t.includes(s)?"disabled":""} ${s===sel?"selected":""}>${s}${t.includes(s)?" (booked)":""}</option>`).join("")}
function reqCard(r,u){const can=u.role==="customer"&&["Pending","Confirmed"].includes(r.status);
 return `<div class="card req"><div class="row"><b>${esc(r.service)}</b>${pill(r.status)}</div>
 <div>${esc(r.device)}</div><div class="muted">${esc(r.issue)}</div>
 <div class="row"><span class="muted">${esc(r.date)} at ${esc(r.slot)} · ${r.techId?esc(uname(r.techId)):"Technician not yet assigned"}</span>${can?`<button class="btn danger sm" data-cancel="${r.id}">Cancel request</button>`:""}</div></div>`}
function statusSel(r){return `<select data-status="${r.id}" aria-label="Status">${STATUSES.map(s=>`<option ${s===r.status?"selected":""}>${s}</option>`).join("")}</select>`}

function customerView(u){const mine=db.requests.filter(r=>r.customerId===u.id&&(flt==="All"||r.status===flt)).sort((a,b)=>b.created.localeCompare(a.created));
 return `<h2>Hello, ${esc(u.name.split(" ")[0])}</h2><p class="muted">Book a repair and follow its progress below.</p>
 <div class="cols"><form class="card" id="bookForm" novalidate><h3>New service request</h3>
 <label for="bs">Service</label><select id="bs">${db.services.filter(s=>s.active).map(s=>`<option value="${esc(s.name)}">${esc(s.name)} (from ${peso(s.price)})</option>`).join("")}</select>
 <label for="bd">Device</label><input id="bd" placeholder="e.g. Acer Aspire 5 laptop"><div class="err" id="e-bd"></div>
 <label for="bi">What’s wrong?</label><textarea id="bi" rows="3"></textarea><div class="err" id="e-bi"></div>
 <label for="bt">Date</label><input id="bt" type="date" min="${today()}"><div class="err" id="e-bt"></div>
 <label for="bl">Time</label><select id="bl">${slotOpts("")}</select>
 <button class="btn full" type="submit">Submit request</button></form>
 <div><div class="row2"><h3>My requests</h3>${fsel()}</div><div class="list">${mine.length?mine.map(r=>reqCard(r,u)).join(""):`<div class="empty">No requests yet. Fill in the form to book your first repair.</div>`}</div></div></div>`}

function techView(u){const mine=db.requests.filter(r=>r.techId===u.id),open=db.requests.filter(r=>!r.techId&&r.status==="Pending");
 const c=s=>mine.filter(r=>r.status===s).length;
 return `<h2>Technician dashboard</h2><div class="stats" style="margin-top:14px"><div class="card stat"><b>${open.length}</b><span>Open requests</span></div><div class="card stat"><b>${c("Confirmed")}</b><span>Confirmed jobs</span></div><div class="card stat"><b>${c("In Progress")}</b><span>In progress</span></div><div class="card stat"><b>${c("Completed")}</b><span>Completed</span></div></div>
 <h3 class="sec">Open requests</h3><div class="list">${open.length?open.map(r=>`<div class="card req"><div class="row"><b>${esc(r.service)}</b><button class="btn sm" data-accept="${r.id}">Accept job</button></div><div>${esc(r.device)} · ${esc(uname(r.customerId))}</div><div class="muted">${esc(r.issue)} · ${esc(r.date)} ${esc(r.slot)}</div></div>`).join(""):`<div class="empty">No open requests right now.</div>`}</div>
 <h3 class="sec">My jobs</h3><div class="list">${mine.length?mine.map(r=>`<div class="card req"><div class="row"><b>${esc(r.service)}</b>${statusSel(r)}</div><div>${esc(r.device)} · ${esc(uname(r.customerId))}</div><div class="muted">${esc(r.issue)} · ${esc(r.date)} ${esc(r.slot)}</div></div>`).join(""):`<div class="empty">Accept an open request to start a job.</div>`}</div>`}

function adminView(u){const techs=db.users.filter(x=>x.role==="technician"),R=db.requests,RF=R.filter(r=>flt==="All"||r.status===flt);
 return `<h2>Administrator dashboard</h2><div class="stats" style="margin-top:14px"><div class="card stat"><b>${db.users.length}</b><span>Users</span></div><div class="card stat"><b>${R.length}</b><span>Requests</span></div><div class="card stat"><b>${R.filter(r=>r.status==="Pending").length}</b><span>Pending</span></div><div class="card stat"><b>${R.filter(r=>r.status==="Completed").length}</b><span>Completed</span></div></div>
 ${reportsView(R)}<div class="row2"><h3 class="sec">Service requests</h3>${fsel()}</div><div class="card tw">${RF.length?`<table><thead><tr><th>Customer</th><th>Service</th><th>Schedule</th><th>Technician</th><th>Status</th></tr></thead><tbody>${RF.map(r=>`<tr><td>${esc(uname(r.customerId))}</td><td>${esc(r.service)}<div class="muted">${esc(r.device)}</div></td><td>${esc(r.date)} ${esc(r.slot)}</td><td><select data-assign="${r.id}" aria-label="Technician"><option value="">Unassigned</option>${techs.map(t=>`<option value="${t.id}" ${t.id===r.techId?"selected":""}>${esc(t.name)}</option>`).join("")}</select></td><td>${statusSel(r)}</td></tr>`).join("")}</tbody></table>`:`<div class="empty">No service requests yet.</div>`}</div>
 ${servicesView()}<h3 class="sec">Users</h3><div class="card tw"><table><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th></th></tr></thead><tbody>${db.users.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.email)}</td><td>${esc(x.phone)}</td><td>${esc(x.role)}</td><td>${x.id===u.id?"":`<button class="btn danger sm" data-del="${x.id}">Remove</button>`}</td></tr>`).join("")}</tbody></table></div>`}

function appView(u){const un=db.notes.filter(x=>x.userId===u.id&&!x.read).length;const v=view==="profile"?profileView(u):u.role==="admin"?adminView(u):u.role==="technician"?techView(u):customerView(u);
 return `<header class="top"><span class="brand">E-Computer Care</span><div class="who"><span>${esc(u.name)}</span><span class="role">${esc(u.role)}</span><button class="btn ghost sm" data-bell>Notifications${un?`<span class="badge">${un}</span>`:""}</button><button class="btn ghost sm" data-profile>${view==="profile"?"Dashboard":"Profile"}</button><button class="btn ghost sm" data-logout>Log out</button></div></header><main>${showN?notesPanel(u):""}${v}</main>`}

function render(){const u=me();$("#app").innerHTML=u?appView(u):authView()}
function setErr(id,m){const e=$("#e-"+id);if(e)e.textContent=m||"";return !!m}
const emailOk=e=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);

document.addEventListener("click",e=>{const t=e.target.closest("button");if(!t)return;
 if(t.dataset.tab){tab=t.dataset.tab;render()}
 else if("bell" in t.dataset){showN=!showN;render()}
 else if("profile" in t.dataset){view=view==="profile"?"home":"profile";render()}
 else if("readall" in t.dataset){db.notes.forEach(x=>{if(x.userId===uid)x.read=true});save();render()}
 else if(t.dataset.tog){const s=db.services.find(x=>x.id===t.dataset.tog);s.active=!s.active;save();render()}
 else if(t.dataset.rmsvc){db.services=db.services.filter(x=>x.id!==t.dataset.rmsvc);save();render();toast("Service removed")}
 else if("logout" in t.dataset){setSession(null);tab="login";view="home";showN=false;flt="All";render();toast("You’re logged out")}
 else if(t.dataset.cancel){const r=db.requests.find(x=>x.id===t.dataset.cancel);if(r){r.status="Cancelled";notifyRole("admin",`${uname(r.customerId)} cancelled a ${r.service} request.`);if(r.techId)notify(r.techId,`${uname(r.customerId)} cancelled the ${r.service} request on ${r.date}.`);save();render();toast("Request cancelled")}}
 else if(t.dataset.accept){const r=db.requests.find(x=>x.id===t.dataset.accept);if(r){r.techId=uid;r.status="Confirmed";notify(r.customerId,`${uname(uid)} accepted your ${r.service} request. Status: Confirmed.`);save();render();toast("Job accepted")}}
 else if(t.dataset.del){if(confirm("Remove this user?")){db.users=db.users.filter(x=>x.id!==t.dataset.del);save();render()}}});
document.addEventListener("change",e=>{const t=e.target;
 if(t.dataset.status){const r=db.requests.find(x=>x.id===t.dataset.status);r.status=t.value;notify(r.customerId,`Your ${r.service} request is now ${r.status}.`);save();render();toast("Status updated")}
 else if(t.dataset.assign){const r=db.requests.find(x=>x.id===t.dataset.assign);r.techId=t.value||null;if(t.value&&r.status==="Pending")r.status="Confirmed";if(t.value){notify(t.value,`You were assigned: ${r.service} on ${r.date} at ${r.slot}.`);notify(r.customerId,`${uname(t.value)} is assigned to your ${r.service} request.`)}save();render();toast("Technician assigned")}
 else if("filter" in t.dataset){flt=t.value;render()}
 else if(t.id==="bt"){$("#bl").innerHTML=slotOpts(t.value)}});
document.addEventListener("input",e=>{if(e.target.id==="rw"){const s=strength(e.target.value);const m=$("#meter");m.style.width=s*25+"%";m.style.background=s<3?"var(--err)":"var(--ok)"}});

document.addEventListener("submit",async e=>{e.preventDefault();const f=e.target.id;
 if(f==="logForm"){
  if(Date.now()<lockUntil)return setErr("lw","Too many attempts. Wait "+Math.ceil((lockUntil-Date.now())/1000)+" seconds and try again.");
  const em=$("#le").value.trim().toLowerCase(),pw=$("#lw").value;
  const a=setErr("le",!emailOk(em)?"Enter a valid email address.":""),b=setErr("lw",!pw?"Enter your password.":"");if(a||b)return;
  const u=db.users.find(x=>x.email===em);
  if(!u||(await hp(pw,u.salt))!==u.hash){fails++;if(fails>=5){lockUntil=Date.now()+30000;fails=0}return setErr("lw","Email or password is incorrect.")}
  fails=0;setSession(u.id);render()}
 if(f==="regForm"){
  const n=$("#rn").value.trim().replace(/\s+/g," "),em=$("#re").value.trim().toLowerCase(),ph=$("#rp").value.trim(),ro=$("#rr").value,pw=$("#rw").value,pc=$("#rc").value;
  const errs=[setErr("rn",n.length<2?"Enter your full name.":""),
   setErr("re",!emailOk(em)?"Enter a valid email address.":db.users.some(x=>x.email===em)?"This email is already registered. Log in instead.":""),
   setErr("rp",!/^[+\d][\d\s-]{6,14}$/.test(ph)?"Enter a valid mobile number.":""),
   setErr("rw",strength(pw)<3||pw.length<8?"Use 8+ characters with upper and lower case letters and a number.":""),
   setErr("rc",pc!==pw?"Passwords don’t match.":"")];
  if(errs.some(Boolean))return;
  const u=await mkUser(n,em,ph,ro==="technician"?"technician":"customer",pw);db.users.push(u);save();setSession(u.id);render();toast("Account created. Welcome!")}
 if(f==="svcForm"){const n=$("#sn").value.trim(),p=Number($("#sp").value);
  if(setErr("sn",n.length<2?"Enter a service name.":db.services.some(s=>s.name.toLowerCase()===n.toLowerCase())?"That service already exists.":$("#sp").value===""||p<0?"Enter a starting price.":""))return;
  db.services.push({id:rid(),name:n,price:p,active:true});save();render();toast("Service added")}
 if(f==="profForm"){const u=me(),n=$("#pn").value.trim().replace(/\s+/g," "),ph=$("#pp").value.trim(),np=$("#pw2").value,op=$("#po").value;
  const errs=[setErr("pn",n.length<2?"Enter your full name.":""),setErr("pp",!/^[+\d][\d\s-]{6,14}$/.test(ph)?"Enter a valid mobile number.":"")];
  if(np||op){errs.push(setErr("pw2",(await hp(op,u.salt))!==u.hash?"Current password is incorrect.":strength(np)<3||np.length<8?"Use 8+ characters with upper and lower case letters and a number.":""));if(!errs[2]){u.hash=await hp(np,u.salt)}}
  if(errs.some(Boolean))return;u.name=n;u.phone=ph;save();render();toast("Profile saved")}
 if(f==="bookForm"){
  const d=$("#bd").value.trim(),i=$("#bi").value.trim(),dt=$("#bt").value,sl=$("#bl").value;
  const errs=[setErr("bd",!d?"Enter the device to be repaired.":""),setErr("bi",i.length<5?"Describe the problem briefly.":""),
   setErr("bt",!dt?"Choose a date.":dt<today()?"Choose today or a later date.":taken(dt).includes(sl)?"That time is already booked. Pick another slot.":"")];
  if(errs.some(Boolean))return;
  db.requests.push({id:rid(),customerId:uid,service:$("#bs").value,device:d,issue:i,date:dt,slot:sl,status:"Pending",techId:null,created:new Date().toISOString()});notify(uid,`Request received: ${$("#bs").value} on ${dt} at ${sl}.`);notifyRole("admin",`New request from ${me().name}: ${$("#bs").value}.`);notifyRole("technician",`New open request: ${$("#bs").value} on ${dt}.`);save();render();toast("Request submitted")}});

(async()=>{load();await seed();render()})();
