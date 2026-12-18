{
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const BUSSAR=[["16.30","Til festen"],["00.30","Heim"],["02.00","Heim (gammalt val)"]];
const bussTekst=b=>BUSSAR.filter(x=>b?.includes(x[0])).map(x=>x[1]).join(", ");
const SOVE=["Rosendal Fjordhotell","Turisthotellet","Ønskjer plass på tunet","Telt i hagen","Ordnar sjølv","Treng hjelp"];
const koyrTekst=k=>[k?.dit&&"til festen",k?.heim&&"heim"].filter(Boolean).join(" og ");
const BID={"16.30":"b1630","00.30":"b0030","02.00":"b0200"};

/* Prøve: animasjon på «30». Vel med ?30=a/b/c/d, standard er a. ?vel=1 viser knappar for å byte. */
{
  const q=new URLSearchParams(location.search);
  const settTretti=v=>{document.documentElement.dataset.tretti=/^[abcd]$/.test(v)?v:"a";document.querySelectorAll("#tretti-vel button").forEach(b=>b.setAttribute("aria-pressed",b.dataset.v===document.documentElement.dataset.tretti))};
  if(q.get("vel")==="1"){
    const n=document.createElement("div");n.id="tretti-vel";n.setAttribute("aria-label","Vel animasjon på 30");
    n.innerHTML=["a","b","c","d"].map(v=>`<button type="button" data-v="${v}">${v.toUpperCase()}</button>`).join("");
    n.addEventListener("click",e=>{const v=e.target.closest("button")?.dataset.v;if(!v)return;settTretti(v);q.set("30",v);history.replaceState(null,"","?"+q+location.hash)});
    document.body.append(n);
  }
  settTretti((q.get("30")||"a").toLowerCase());
}

/* lagring i nettlesaren */
const les=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
const skriv=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
/* Svara ligg på serveren. Nettlesaren hugsar berre koden og nøkkelen til eige svar. */
let svar=[];                     // berre fylt for admin
let gjester=null,gjestefeil="";  // {pers,namn} frå serveren
let mitt=les("d30-mitt",null);   // {id,nokkel} for svaret frå denne nettlesaren
let adminpass=null;try{adminpass=sessionStorage.getItem("d30-admin")}catch{}
async function api(sti,{metode="GET",kropp,nokkel,admin}={}){
  const h={};
  if(kropp)h["content-type"]="application/json";
  const kode=les("d30-kode",null);
  if(adminpass&&(admin||!kode))h["x-admin"]=adminpass;
  else if(kode)h["x-kode"]=kode;
  if(nokkel)h["x-nokkel"]=nokkel;
  let r;
  try{r=await fetch(sti,{method:metode,headers:h,body:kropp?JSON.stringify(kropp):undefined})}
  catch{throw{status:0,melding:"Fekk ikkje kontakt med serveren. Sjekk nettet og prøv igjen."}}
  let d={};try{d=await r.json()}catch{}
  if(!r.ok){
    if(r.status===401&&d.feil==="kode"&&sti!=="/api/inn"){try{localStorage.removeItem("d30-kode")}catch{}ruting()}
    throw{status:r.status,kode:d.feil,melding:d.melding||"Noko gjekk gale. Prøv igjen."};
  }
  return d;
}
async function hentGjester(){
  try{gjester=await api("/api/gjester");gjestefeil=""}
  catch(e){if(!gjester)gjestefeil=e.status===401?"":e.melding}
  teiknGjester();
}
async function hentAdmin(){svar=(await api("/api/admin/svar",{admin:true})).svar;teiknAlt();hentGjester()}
const lenkje=()=>mitt?location.origin+"/?s="+mitt.id+"."+mitt.nokkel:"";

/* figuren */
const tmpl=$("figur");
function figur(el){
  const f=tmpl.content.firstElementChild.cloneNode(true);
  f.addEventListener("click",()=>{f.classList.remove("snurr");void f.offsetWidth;f.classList.add("snurr")});
  f.addEventListener("animationend",e=>{if(e.animationName==="snurr")f.classList.remove("snurr")});
  el.replaceChildren(f);
}
document.querySelectorAll("[data-fig]").forEach(figur);

/* kalender */
$("kalender").href="https://calendar.google.com/calendar/render?action=TEMPLATE&text="+encodeURIComponent("Daniel 30")+"&dates=20270529T170000/20270530T020000&ctz=Europe/Oslo&location="+encodeURIComponent("Guddalstunet 176, 5472 Seimsfoss")+"&details="+encodeURIComponent("Samkøyring til festen rundt 16.30. Skyss heim kjem me tilbake med tider på. Sei frå i svaret om du treng skyss eller kan køyre.");

/* personar i skjemaet */
let personar=[], redigerer=null, adminModus=false;
function tomPerson(){return{namn:"",allergi:"",vis:true}}
function teiknPersonar(){
  $("personar").innerHTML=personar.map((p,i)=>`
    <div class="person" data-i="${i}">
      <div class="topp"><b>${i?"Følgje "+i:"Deg"}</b>${i?`<button class="lenkje" type="button" data-fjern="${i}">Fjern</button>`:""}</div>
      <label for="namn-${i}">Namn</label>
      <input type="text" id="namn-${i}" data-f="namn" value="${esc(p.namn)}" autocomplete="${i?"off":"name"}">
      <p class="feil" id="feil-namn-${i}"></p>
      <div class="berrejap"><label for="allergi-${i}">Allergiar, intoleransar eller kosthald</label>
      <input type="text" id="allergi-${i}" data-f="allergi" value="${esc(p.allergi)}" placeholder="Til dømes gluten, nøtter eller vegetar">
      <label class="kryss"><input type="checkbox" id="vis-${i}" data-f="vis" ${p.vis?"checked":""}>Vis namnet på gjestelista</label></div>
    </div>`).join("");
}
$("personar").addEventListener("input",e=>{
  const d=e.target.closest(".person");if(!d)return;
  const p=personar[d.dataset.i],f=e.target.dataset.f;
  p[f]=e.target.type==="checkbox"?e.target.checked:e.target.value;
  if(f==="namn"){e.target.removeAttribute("aria-invalid");$("feil-namn-"+d.dataset.i).textContent=""}
});
$("personar").addEventListener("click",e=>{
  const i=e.target.dataset.fjern;if(i==null)return;
  personar.splice(+i,1);teiknPersonar();$("leggtil").focus();
});
$("leggtil").onclick=()=>{personar.push(tomPerson());teiknPersonar();$("namn-"+(personar.length-1)).focus()};

function oppdaterPlass(){$("plassfelt").hidden=!($("koyr-dit").checked||$("koyr-heim").checked)}
$("koyr-dit").onchange=$("koyr-heim").onchange=oppdaterPlass;
const soveVal=()=>document.querySelector("input[name=sove]:checked")?.value||"";
function kjemVal(){return document.querySelector("input[name=kjem]:checked")?.value}
function oppdaterKjem(){
  const nei=kjemVal()==="nei";
  document.querySelectorAll(".berreja").forEach(f=>f.hidden=nei);$("leggtil").hidden=nei;$("leggtil").nextElementSibling.hidden=nei;$("nei-melding").hidden=!nei;$("skjema").classList.toggle("nei",nei);
  $("kvenlegend").textContent=nei?"Kven svarar":"Kven kjem";
  if(nei&&personar.length>1){personar=personar.slice(0,1);teiknPersonar()}
  $("feil-kjem").textContent="";
}
document.querySelectorAll("input[name=kjem]").forEach(r=>r.addEventListener("change",oppdaterKjem));

function fyllSkjema(s){
  redigerer=s?s.id:null;
  personar=s?structuredClone(s.personar):[tomPerson()];
  document.querySelectorAll("input[name=kjem]").forEach(r=>r.checked=s?r.value===s.kjem:false);
  BUSSAR.forEach(([t])=>$(BID[t]).checked=!!s?.buss?.includes(t));
  $("epost").value=s?.epost||"";$("anna").value=s?.anna||"";$("bidrag").value=s?.bidrag||"";
  document.querySelectorAll("input[name=sove]").forEach(r=>r.checked=!!s&&r.value===s.sove);
  $("opehus").checked=!!s?.opehus;
  $("koyr-dit").checked=!!s?.koyre?.dit;$("koyr-heim").checked=!!s?.koyre?.heim;$("plassar").value=s?.koyre?.plassar||"";oppdaterPlass();
  ["feil-kjem","feil-epost","feil-send"].forEach(i=>$(i).textContent="");
  $("epost").removeAttribute("aria-invalid");
  $("svartittel").textContent=adminModus?(s?"Endre svaret":"Legg til gjest"):(s?"Endre svaret ditt":"Svar på invitasjonen");
  $("svaringress").hidden=adminModus;
  $("sendknapp").textContent=s?"Lagre endringa":"Send svar";
  teiknPersonar();oppdaterKjem();
  $("svarskjema").hidden=false;$("takk").hidden=true;
}

$("skjema").addEventListener("submit",e=>{
  e.preventDefault();
  let feil=null;
  const kjem=kjemVal();
  if(!kjem){$("feil-kjem").textContent="Vel om du kjem eller ikkje.";feil??=document.querySelector("#kjem-ja+label")}
  personar.forEach((p,i)=>{if(!p.namn.trim()){const f=$("namn-"+i);f.setAttribute("aria-invalid","true");$("feil-namn-"+i).textContent=i?"Skriv namnet på følgjet, eller fjern det.":"Skriv namnet ditt.";feil??=f}});
  const ep=$("epost").value.trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ep)&&!(adminModus&&!ep)){$("epost").setAttribute("aria-invalid","true");$("feil-epost").textContent="Skriv ein e-postadresse me kan nå deg på, til dømes kari@epost.no.";feil??=$("epost")}
  else{$("epost").removeAttribute("aria-invalid");$("feil-epost").textContent=""}
  if(feil){feil.focus?.();feil.scrollIntoView({block:"center"});return}
  const s={kjem,personar:personar.map(p=>({namn:p.namn.trim(),allergi:p.allergi.trim(),vis:p.vis})),buss:kjem==="ja"?BUSSAR.map(b=>b[0]).filter(t=>$(BID[t]).checked):[],sove:kjem==="ja"?soveVal():"",opehus:kjem==="ja"&&$("opehus").checked,koyre:kjem==="ja"?{dit:$("koyr-dit").checked,heim:$("koyr-heim").checked,plassar:$("plassar").value.trim()}:{},epost:ep,anna:$("anna").value.trim(),bidrag:kjem==="ja"?$("bidrag").value.trim():""};
  sendSvar(s);
});
async function sendSvar(s){
  const kn=$("sendknapp"),tekst=kn.textContent;
  kn.disabled=true;kn.textContent="Lagrar …";$("feil-send").textContent="";
  try{
    if(adminModus){
      await api(redigerer?"/api/svar/"+redigerer:"/api/admin/svar",{metode:redigerer?"PUT":"POST",kropp:s,admin:true});
      adminModus=false;location.hash="admin";
    }else{
      const eige=redigerer&&mitt?.id===redigerer;
      const d=eige?await api("/api/svar/"+mitt.id,{metode:"PUT",kropp:s,nokkel:mitt.nokkel}):await api("/api/svar",{metode:"POST",kropp:s});
      if(d.nokkel){mitt={id:d.svar.id,nokkel:d.nokkel};skriv("d30-mitt",mitt)}
      hentGjester();visTakk(d.svar);
    }
  }catch(e){
    if(e.kode==="epost"){$("epost").setAttribute("aria-invalid","true");$("feil-epost").textContent="Denne e-posten har alt svart. Bruk «Allereie svart?» på framsida for å endre svaret.";$("epost").focus()}
    else $("feil-send").textContent=e.melding;
  }finally{kn.disabled=false;kn.textContent=tekst}
}

function visTakk(s){
  const fn=s.personar[0].namn.split(" ")[0];
  const ja=s.kjem==="ja";
  $("takk").innerHTML=`
    <h1>${ja?`Takk, ${esc(fn)}.<br>Sjåast på låven.`:`Takk for svaret, ${esc(fn)}.`}</h1>
    ${ja?'<div data-fig></div><p style="text-align:center;color:var(--mjuk);font-size:14px">Trykk på Daniel.</p>':'<p style="margin-top:14px">Synd du ikkje kan kome. Me skal skåle for deg.</p>'}
    <ul class="samandrag">
      <li><span>Svar</span><b>${ja?"Kjem":"Kjem ikkje"}</b></li>
      <li><span>${ja?"Kven":"Namn"}</span><b>${s.personar.map(p=>esc(p.namn)).join(", ")}</b></li>
      ${ja?`<li><span>Ope hus fredag</span><b>${s.opehus?"Ja":"Nei"}</b></li><li><span>Overnatting</span><b>${esc(s.sove)||"Ikkje valt"}</b></li><li><span>Skyss</span><b>${s.buss.length?bussTekst(s.buss):"Ingen"}</b></li><li><span>Kan køyre</span><b>${koyrTekst(s.koyre)?"Ja, "+esc(koyrTekst(s.koyre))+(s.koyre.plassar?`, ${esc(s.koyre.plassar)} ledige plassar`:""):"Nei"}</b></li>${s.bidrag?`<li><span>Bidrag</span><b>${esc(s.bidrag)}</b></li>`:""}`:""}
      <li><span>E-post</span><b style="overflow-wrap:anywhere">${esc(s.epost)}</b></li>
    </ul>
    <h2 style="margin-top:28px">Lenkja di</h2>
    <p style="margin-top:8px">Ta vare på denne lenkja. Med ho kan du endre svaret frå kva som helst telefon eller PC. Denne nettlesaren hugsar deg alt.</p>
    <div class="adresser" style="overflow-wrap:anywhere;margin-top:12px">${esc(lenkje())}</div>
    <button class="lenkje" type="button" id="kopierlenkje" style="justify-self:start;margin-top:10px">Kopier lenkja</button>
    <p class="status" id="lenkjestatus" role="status"></p>
    <div class="handling">
      <a class="knapp" href="#festen">Tilbake til festen</a>
      <button class="lenkje" type="button" id="endre" style="justify-self:start">Endre svaret</button>
    </div>`;
  $("takk").querySelectorAll("[data-fig]").forEach(figur);
  $("endre").onclick=()=>fyllSkjema(s);
  $("kopierlenkje").onclick=()=>kopier(lenkje(),"lenkjestatus","Lenkja er kopiert.");
  $("svarskjema").hidden=true;$("takk").hidden=false;
  scrollTo(0,0);$("takk").querySelector("h1").focus?.();
}

/* finn svar */
let behald=false;
function visSkjema(s){fyllSkjema(s);if(location.hash!=="#svar"){behald=true;location.hash="svar"}else ruting()}
async function opneMitt(){visSkjema((await api("/api/svar/"+mitt.id,{nokkel:mitt.nokkel})).svar)}
$("altsvart").onclick=()=>{if(mitt)opneMitt().catch(()=>{location.hash="finn"});else location.hash="finn"};
$("finnform").addEventListener("submit",async e=>{
  e.preventDefault();
  const m=$("finnlenkje").value.match(/([0-9a-f]{16})\.([0-9a-f]{32})/);
  if(!m){$("finnfeil").textContent="Dette ser ikkje ut som lenkja di. Ho sluttar med ein lang kode av tal og bokstavar.";return}
  $("finnfeil").textContent="";
  const gammal=mitt;mitt={id:m[1],nokkel:m[2]};
  try{await opneMitt();skriv("d30-mitt",mitt);$("finnlenkje").value=""}
  catch(e){mitt=gammal;$("finnfeil").textContent=e.status===404?"Me fann ikkje noko svar med denne lenkja.":e.melding}
});

/* gjester og admin */
function tal(){const ja=svar.filter(s=>s.kjem==="ja");return{pers:ja.reduce((n,s)=>n+s.personar.length,0),nei:svar.filter(s=>s.kjem==="nei").length,svar:svar.length,ja}}
function teiknGjester(){
  if(!gjester){const v=gjestefeil?esc(gjestefeil):"Hentar gjestelista …";$("gjesteliste").innerHTML=`<p style="margin-top:14px">${v}</p>`;if($("kjemkort"))$("kjemkort").innerHTML=`<p>${v}</p>`;return}
  const namn=[...gjester.namn].sort((a,b)=>a.localeCompare(b,"nn"));
  const t={pers:gjester.pers};
  const liste=t.pers?`<p style="margin-top:14px">${t.pers===1?"Éin har":t.pers+" har"} sagt ja så langt.</p><ul class="store">${namn.map(n=>`<li>${esc(n)}</li>`).join("")}</ul>`
    :`<div class="tom"><p>Ingen har svart enno.</p><a class="knapp" href="#svar">Bli den første</a></div>`;
  $("gjesteliste").innerHTML=liste;
  if($("kjemkort"))$("kjemkort").innerHTML=t.pers?`<p>${t.pers===1?"Éin har":t.pers+" har"} sagt ja så langt.</p><ul class="namnliste">${namn.slice(0,12).map(n=>`<li>${esc(n)}</li>`).join("")}</ul><p style="margin-top:12px"><a href="#gjester">Sjå heile lista</a></p>`
    :`<p>Ingen har svart enno. <a href="#svar">Bli den første</a>.</p>`;
}
function teiknAlt(){
  teiknGjester();
  const t=tal();
  $("oppsum").innerHTML=t.svar?`<b>${t.pers}</b> ${t.pers===1?"person kjem":"personar kjem"}, <b>${t.nei}</b> har sagt nei, <b>${t.svar}</b> svar totalt.`:"Ingen har svart enno.";
  $("bussliste").innerHTML=BUSSAR.map(([tid,kva])=>[tid,kva,t.ja.filter(s=>s.buss.includes(tid)).reduce((n,s)=>n+s.personar.length,0)]).filter(([tid,,n])=>tid!=="02.00"||n).map(([tid,kva,n])=>`<div class="rad"><time>${tid==="16.30"?tid:""}</time><span>${kva}</span><b>${n}</b></div>`).join("").replace(/^/,'<div>')+"</div>";
  const sjof=t.ja.filter(s=>s.koyre?.dit||s.koyre?.heim);
  $("sjoforliste").innerHTML=sjof.length?sjof.map(s=>`<li><b>${esc(s.personar[0].namn)}</b>: kan køyre ${esc(koyrTekst(s.koyre))}${s.koyre.plassar?`, ${esc(s.koyre.plassar)} ledige plassar`:""}</li>`).join(""):`<li style="color:var(--mjuk)">Ingen har meldt seg som sjåfør enno.</li>`;
  $("soveliste").innerHTML='<div>'+SOVE.map(v=>{const g=t.ja.filter(s=>s.sove===v);const n=g.reduce((a,s)=>a+s.personar.length,0);return`<div class="rad sove${v==="Treng hjelp"&&n?" hjelp":""}"><span style="grid-column:1/3">${v}${g.length&&v!=="Rosendal Fjordhotell"&&v!=="Turisthotellet"&&v!=="Ordnar sjølv"?`<small>${g.map(s=>esc(s.personar[0].namn)).join(", ")}</small>`:""}</span><b>${n}</b></div>`}).join("")+"</div>";
  const fre=t.ja.filter(s=>s.opehus);const fn=fre.reduce((a,s)=>a+s.personar.length,0);
  $("fredagliste").innerHTML=fre.length?`<li><b>${fn} ${fn===1?"person":"personar"}</b> kjem på ope hus.</li>`+fre.map(s=>`<li>${s.personar.map(p=>esc(p.namn)).join(", ")}</li>`).join(""):`<li style="color:var(--mjuk)">Ingen har meldt seg på ope hus enno.</li>`;
  const all=t.ja.flatMap(s=>s.personar.filter(p=>p.allergi));
  $("allergiliste").innerHTML=all.length?all.map(p=>`<li><b>${esc(p.namn)}</b>: ${esc(p.allergi)}</li>`).join(""):`<li style="color:var(--mjuk)">Ingen allergiar meldt.</li>`;
  const bid=t.ja.filter(s=>s.bidrag);
  $("bidragliste").innerHTML=bid.length?bid.map(s=>`<li><b>${esc(s.personar[0].namn)}</b>: ${esc(s.bidrag)}</li>`).join(""):`<li style="color:var(--mjuk)">Ingen har meldt eit bidrag enno.</li>`;
  $("tabell").innerHTML=svar.length?`<table class="stack"><thead><tr><th>Namn</th><th>Svar</th><th>Skyss</th><th>Overnatting</th><th>Allergiar</th><th>E-post</th><th><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)">Handling</span></th></tr></thead><tbody>${
    svar.map(s=>`<tr><td><b>${esc(s.personar[0].namn)}</b>${s.personar.length>1?`<small>med ${s.personar.slice(1).map(p=>esc(p.namn)).join(", ")}</small>`:""}${s.bidrag?`<small>Bidrag: ${esc(s.bidrag)}</small>`:""}${s.anna?`<small>«${esc(s.anna)}»</small>`:""}</td>
    <td class="${s.kjem==="ja"?"":"nei"}">${s.kjem==="ja"?'<span class="ja">Kjem</span>':"Kjem ikkje"}</td>
    <td>${bussTekst(s.buss)}${koyrTekst(s.koyre)?`<small>Kan køyre ${esc(koyrTekst(s.koyre))}</small>`:""}</td>
    <td>${esc(s.sove||"")}</td>
    <td>${s.personar.filter(p=>p.allergi).map(p=>esc(p.allergi)).join(", ")}</td>
    <td style="overflow-wrap:anywhere">${esc(s.epost)}</td>
    <td><button class="lenkje" type="button" data-endre="${esc(s.id)}">Endre</button> <button class="lenkje" type="button" data-slett="${esc(s.id)}">Slett</button></td></tr>`).join("")
  }</tbody></table>`:`<div class="tom"><p>Ingen svar enno. Når gjestene svarar, dukkar dei opp her.</p></div>`;
  const adr=t.ja.map(s=>s.epost).filter(Boolean);
  $("adresser").textContent=adr.length?adr.join(", "):"Ingen har sagt ja enno.";
  oppdaterMailto();
}
function oppdaterMailto(){
  const adr=tal().ja.map(s=>s.epost).filter(Boolean);
  $("mailto").hidden=!adr.length;
  $("mailto").href=adr.length?`mailto:?bcc=${encodeURIComponent(adr.join(","))}&subject=${encodeURIComponent($("emne").value)}&body=${encodeURIComponent($("tekst").value)}`:"#admin";
}
$("emne").oninput=$("tekst").oninput=oppdaterMailto;
$("tabell").addEventListener("click",async e=>{
  const b=e.target,sl=b.dataset.slett;
  if(sl){
    if(!b.dataset.sikker){b.dataset.sikker=1;b.textContent="Trykk igjen for å slette";setTimeout(()=>{if(b.isConnected){delete b.dataset.sikker;b.textContent="Slett"}},4000);return}
    try{await api("/api/svar/"+sl,{metode:"DELETE",admin:true});await hentAdmin()}catch(f){$("csvstatus").textContent=f.melding}
    return;
  }
  const id=b.dataset.endre;if(!id)return;adminModus=true;location.hash="svar";fyllSkjema(svar.find(s=>s.id===id));
});
async function visAdmin(){
  $("adminform").hidden=!!adminpass;$("admininne").hidden=!adminpass;
  if(!adminpass)return;
  try{await hentAdmin();try{sessionStorage.setItem("d30-admin",adminpass)}catch{}}
  catch(e){
    $("adminfeil").textContent=e.melding;
    if(e.status===401||e.status===429){adminpass=null;try{sessionStorage.removeItem("d30-admin")}catch{}}
    $("adminform").hidden=!!adminpass;$("admininne").hidden=!adminpass;
  }
}
$("adminform").addEventListener("submit",e=>{
  e.preventDefault();
  adminpass=$("adminpass").value;$("adminpass").value="";$("adminfeil").textContent="";
  visAdmin();
});
$("nygjest").onclick=e=>{e.preventDefault();adminModus=true;location.hash="svar";fyllSkjema(null)};
async function kopier(tekst,st,ok){try{await navigator.clipboard.writeText(tekst);$(st).textContent=ok}catch{$(st).textContent="Fekk ikkje kopiert. Merk teksten og kopier han sjølv."}setTimeout(()=>$(st).textContent="",4000)}
$("kopiercsv").onclick=()=>{
  const q=v=>`"${String(v??"").replace(/"/g,'""')}"`;
  const rader=[["Namn","Følgje av","Svar","Allergi","Skyss til festen","Skyss heim","Skyss heim 02.00 (gammalt)","Overnatting","Ope hus fredag","Kan køyre til festen","Kan køyre heim","Ledige plassar","Vis på lista","E-post","Anna","Bidrag"]];
  svar.forEach(s=>s.personar.forEach((p,i)=>rader.push([p.namn,i?s.personar[0].namn:"",s.kjem==="ja"?"Kjem":"Kjem ikkje",p.allergi,...BUSSAR.map(b=>s.buss.includes(b[0])?"Ja":""),i?"":s.sove||"",s.opehus?"Ja":"",i?"":s.koyre?.dit?"Ja":"",i?"":s.koyre?.heim?"Ja":"",i?"":s.koyre?.plassar||"",p.vis?"Ja":"Nei",s.epost,i?"":s.anna,i?"":s.bidrag||""])));
  kopier(rader.map(r=>r.map(q).join(",")).join("\n"),"csvstatus","CSV er kopiert. Lim inn i eit rekneark.");
};
$("kopieradr").onclick=()=>kopier(tal().ja.map(s=>s.epost).filter(Boolean).join(", "),"adrstatus","Adressene er kopierte.");

/* inngang */
let ventarLenkje=false;
{const p=new URLSearchParams(location.search).get("s")?.match(/^([0-9a-f]{16})\.([0-9a-f]{32})$/);
 if(p){mitt={id:p[1],nokkel:p[2]};skriv("d30-mitt",mitt);history.replaceState(null,"",location.pathname);ventarLenkje=true}}
function etterInngang(){
  hentGjester();
  if(ventarLenkje){ventarLenkje=false;opneMitt().catch(()=>{location.hash="finn"})}
}
$("kodeform").addEventListener("submit",async e=>{
  e.preventDefault();
  const kode=$("kode").value.trim();
  try{await api("/api/inn",{metode:"POST",kropp:{kode}});skriv("d30-kode",kode);$("kodefeil").textContent="";$("kode").removeAttribute("aria-invalid");ruting();etterInngang()}
  catch(f){$("kode").setAttribute("aria-invalid","true");$("kodefeil").textContent=f.status===401?"Koden stemmer ikkje. Sjekk invitasjonen og prøv igjen.":f.melding}
});

/* lenkjer frå framsida som fyller ut svaret */
let forval=null;
document.addEventListener("click",e=>{const a=e.target.closest("a[data-forval]");if(!a)return;e.preventDefault();forval=a.dataset.forval;redigerer=null;adminModus=false;$("takk").hidden=true;if(location.hash==="#svar")ruting();else location.hash="svar"});
function brukForval(){
  if(!forval)return false;
  const el=$(forval);forval=null;if(!el)return false;
  $("kjem-ja").checked=true;oppdaterKjem();
  if(el.type==="checkbox"||el.type==="radio"){el.checked=true;oppdaterPlass();requestAnimationFrame(()=>el.closest("fieldset").scrollIntoView({block:"start"}))}
  else requestAnimationFrame(()=>{el.scrollIntoView({block:"center"});el.focus()});
  return true;
}
/* ruting */
const VISNINGAR=["festen","svar","finn","gjester","admin"];
function ruting(){
  const inne=!!les("d30-kode",null);
  let r=location.hash.slice(1);
  if(!VISNINGAR.includes(r))r="festen";
  if(!inne&&r!=="admin")r="inngang";
  document.body.dataset.r=r;
  document.querySelectorAll("main>section").forEach(s=>s.hidden=s.id!==r);
  $("faner").hidden=!inne||r==="admin";
  document.querySelectorAll("#faner a[data-r]").forEach(a=>a.dataset.r===r?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current"));
  if(r==="svar"&&!adminModus&&redigerer===null&&$("takk").hidden)fyllSkjema(null);
  if(r!=="svar"&&r!=="admin")adminModus=false;
  if(r==="admin")visAdmin();
  if(r==="svar"&&brukForval())return;
  scrollTo(0,0);requestAnimationFrame(()=>scrollTo(0,0));
}
addEventListener("hashchange",()=>{if(behald)behald=false;else if(location.hash==="#svar"&&!adminModus){redigerer=null;$("takk").hidden=true}ruting()});
teiknAlt();fyllSkjema(null);ruting();if(les("d30-kode",null))etterInngang();

/* ta vare på utkast ved ny versjon */
const hot=self.claude?.hot;
hot?.snapshot?.(()=>({personar,kjem:kjemVal()||null,buss:BUSSAR.map(b=>b[0]).filter(t=>$(BID[t]).checked),epost:$("epost").value,anna:$("anna").value,bidrag:$("bidrag").value,sove:soveVal(),opehus:$("opehus").checked,dit:$("koyr-dit").checked,heim:$("koyr-heim").checked,plassar:$("plassar").value}));
hot?.ready?.(d=>{if(!d?.personar)return;personar=d.personar;teiknPersonar();if(d.kjem)$("kjem-"+d.kjem).checked=true;(d.buss||[]).forEach(t=>$(BID[t]).checked=true);document.querySelectorAll("input[name=sove]").forEach(r=>r.checked=r.value===d.sove);$("opehus").checked=!!d.opehus;$("koyr-dit").checked=!!d.dit;$("koyr-heim").checked=!!d.heim;$("plassar").value=d.plassar||"";oppdaterPlass();$("epost").value=d.epost||"";$("anna").value=d.anna||"";$("bidrag").value=d.bidrag||"";oppdaterKjem()});
}
