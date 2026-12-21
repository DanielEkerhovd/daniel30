{
  const $ = (id) => document.getElementById(id);
  const esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const BUSSAR = [
    ["16.30", "Til festen"],
    ["00.30", "Heim"],
    ["02.00", "Heim (gammalt val)"],
  ];
  const bussTekst = (b) =>
    BUSSAR.filter((x) => b?.includes(x[0]))
      .map((x) => x[1])
      .join(", ");
  const SOVE = [
    "Rosendal Fjordhotell",
    "Turisthotellet",
    "Ønskjer plass på tunet",
    "Telt i hagen",
    "Ordnar sjølv",
    "Treng hjelp",
    "Anna",
  ];
  const soveTekst = (s) =>
    s.sove === "Anna" && s.sove_anna ? "Anna: " + s.sove_anna : s.sove || "";
  const koyrTekst = (k) =>
    [
      k?.dit && "til festen",
      k?.heim && "heim" + (k.seint ? " (seinast: " + k.seint + ")" : ""),
    ]
      .filter(Boolean)
      .join(" og ");
  const BID = { "16.30": "b1630", "00.30": "b0030", "02.00": "b0200" };

  /* lagring i nettlesaren */
  const les = (k, d) => {
    try {
      return JSON.parse(localStorage.getItem(k)) ?? d;
    } catch {
      return d;
    }
  };
  const skriv = (k, v) => {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch {}
  };
  /* Svara ligg på serveren. Gjestene treng inga innlogging, berre admin har passord. */
  try {
    localStorage.removeItem("d30-kode");
    localStorage.removeItem("d30-mitt");
  } catch {}
  let svar = []; // berre fylt for admin
  let gjester = null,
    gjestefeil = ""; // {pers,namn} frå serveren
  let adminpass = null;
  try {
    adminpass = sessionStorage.getItem("d30-admin");
  } catch {}
  async function api(sti, { metode = "GET", kropp, admin } = {}) {
    const h = {};
    if (kropp) h["content-type"] = "application/json";
    if (admin && adminpass) h["x-admin"] = adminpass;
    let r;
    try {
      r = await fetch(sti, {
        method: metode,
        headers: h,
        body: kropp ? JSON.stringify(kropp) : undefined,
      });
    } catch {
      throw {
        status: 0,
        melding: "Fekk ikkje kontakt med serveren. Sjekk nettet og prøv igjen.",
      };
    }
    let d = {};
    try {
      d = await r.json();
    } catch {}
    if (!r.ok) {
      throw {
        status: r.status,
        kode: d.feil,
        melding: d.melding || "Noko gjekk gale. Prøv igjen.",
      };
    }
    return d;
  }
  async function hentGjester() {
    try {
      gjester = await api("/api/gjester");
      gjestefeil = "";
    } catch (e) {
      if (!gjester) gjestefeil = e.status === 401 ? "" : e.melding;
    }
    teiknGjester();
  }
  async function hentAdmin() {
    svar = (await api("/api/admin/svar", { admin: true })).svar;
    teiknAlt();
    hentGjester();
  }

  /* figuren */
  const tmpl = $("figur");
  function figur(el) {
    const f = tmpl.content.firstElementChild.cloneNode(true);
    f.addEventListener("click", () => {
      f.classList.remove("snurr");
      void f.offsetWidth;
      f.classList.add("snurr");
    });
    f.addEventListener("animationend", (e) => {
      if (e.animationName === "snurr") f.classList.remove("snurr");
    });
    el.replaceChildren(f);
  }
  document.querySelectorAll("[data-fig]").forEach(figur);

  /* personar i skjemaet */
  let personar = [],
    redigerer = null,
    adminModus = false;
  function tomPerson() {
    return { namn: "", allergi: "", vis: true };
  }
  function teiknPersonar() {
    $("personar").innerHTML = personar
      .map(
        (p, i) => `
    <div class="person" data-i="${i}">
      <div class="topp"><b>${i ? "Følgje " + i : "Deg"}</b>${i ? `<button class="lenkje" type="button" data-fjern="${i}">Fjern</button>` : ""}</div>
      <label for="namn-${i}">Namn</label>
      <input type="text" id="namn-${i}" data-f="namn" value="${esc(p.namn)}" autocomplete="${i ? "off" : "name"}">
      <p class="feil" id="feil-namn-${i}"></p>
      <div class="berrejap"><label for="allergi-${i}">Allergiar, intoleransar eller kosthald</label>
      <input type="text" id="allergi-${i}" data-f="allergi" value="${esc(p.allergi)}" placeholder="Til dømes gluten, nøtter eller vegetar">
</div>
    </div>`,
      )
      .join("");
  }
  $("personar").addEventListener("input", (e) => {
    const d = e.target.closest(".person");
    if (!d) return;
    const p = personar[d.dataset.i],
      f = e.target.dataset.f;
    p[f] = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    if (f === "namn") {
      e.target.removeAttribute("aria-invalid");
      $("feil-namn-" + d.dataset.i).textContent = "";
    }
  });
  $("personar").addEventListener("click", (e) => {
    const i = e.target.dataset.fjern;
    if (i == null) return;
    personar.splice(+i, 1);
    teiknPersonar();
    lagreUtkast();
    $("leggtil").focus();
  });
  $("leggtil").onclick = () => {
    personar.push(tomPerson());
    teiknPersonar();
    lagreUtkast();
    $("namn-" + (personar.length - 1)).focus();
  };

  function oppdaterPlass() {
    $("plassfelt").hidden = !($("koyr-dit").checked || $("koyr-heim").checked);
    $("seintfelt").hidden = !$("koyr-heim").checked;
  }
  $("koyr-dit").onchange = $("koyr-heim").onchange = oppdaterPlass;
  const soveVal = () =>
    document.querySelector("input[name=sove]:checked")?.value || "";
  function oppdaterSove() {
    $("soveannafelt").hidden = soveVal() !== "Anna";
  }
  document
    .querySelectorAll("input[name=sove]")
    .forEach((r) => r.addEventListener("change", oppdaterSove));
  function kjemVal() {
    return document.querySelector("input[name=kjem]:checked")?.value;
  }
  function oppdaterKjem() {
    const nei = kjemVal() === "nei";
    document.querySelectorAll(".berreja").forEach((f) => (f.hidden = nei));
    $("leggtil").hidden = nei;
    $("leggtil").nextElementSibling.hidden = nei;
    $("nei-melding").hidden = !nei;
    $("skjema").classList.toggle("nei", nei);
    $("kvenlegend").textContent = nei ? "Kven svarar" : "Kven kjem";
    if (nei && personar.length > 1) {
      personar = personar.slice(0, 1);
      teiknPersonar();
    }
    $("feil-kjem").textContent = "";
  }
  document
    .querySelectorAll("input[name=kjem]")
    .forEach((r) => r.addEventListener("change", oppdaterKjem));

  function fyllSkjema(s) {
    redigerer = s ? s.id : null;
    personar = s ? structuredClone(s.personar) : [tomPerson()];
    document
      .querySelectorAll("input[name=kjem]")
      .forEach((r) => (r.checked = s ? r.value === s.kjem : false));
    BUSSAR.forEach(([t]) => ($(BID[t]).checked = !!s?.buss?.includes(t)));
    $("anna").value = s?.anna || "";
    $("bidrag").value = s?.bidrag || "";
    document
      .querySelectorAll("input[name=sove]")
      .forEach((r) => (r.checked = !!s && r.value === s.sove));
    $("soveanna").value = s?.sove_anna || "";
    oppdaterSove();
    $("opehus").checked = !!s?.opehus;
    $("koyr-dit").checked = !!s?.koyre?.dit;
    $("koyr-heim").checked = !!s?.koyre?.heim;
    $("plassar").value = s?.koyre?.plassar || "";
    $("seint").value = s?.koyre?.seint || "";
    oppdaterPlass();
    ["feil-kjem", "feil-send"].forEach((i) => ($(i).textContent = ""));
    $("svartittel").textContent = adminModus
      ? s
        ? "Endre svaret"
        : "Legg til gjest"
      : s
        ? "Endre svaret ditt"
        : "Svar på invitasjonen";
    $("svaringress").hidden = adminModus;
    $("sendknapp").textContent = s ? "Lagre endringa" : "Send svar";
    teiknPersonar();
    oppdaterKjem();
    $("svarskjema").hidden = false;
  }

  /* Utkast: det gjesten har skrive, blir lagra i nettlesaren til svaret er sendt.
     Det skjulte spam-feltet «nettside» blir ikkje lagra. */
  const UTKAST = "daniel30-utkast";
  function lagreUtkast() {
    if (adminModus || redigerer !== null) return;
    try {
      localStorage.setItem(UTKAST, JSON.stringify({
        personar,
        kjem: kjemVal() || null,
        buss: BUSSAR.map((b) => b[0]).filter((t) => $(BID[t]).checked),
        sove: soveVal(),
        sove_anna: $("soveanna").value,
        opehus: $("opehus").checked,
        dit: $("koyr-dit").checked,
        heim: $("koyr-heim").checked,
        plassar: $("plassar").value,
        seint: $("seint").value,
        anna: $("anna").value,
        bidrag: $("bidrag").value,
      }));
    } catch {}
  }
  function brukUtkast() {
    let d;
    try { d = JSON.parse(localStorage.getItem(UTKAST)); } catch {}
    if (!Array.isArray(d?.personar) || !d.personar.length) return;
    personar = d.personar.map((p) => ({ namn: String(p?.namn || ""), allergi: String(p?.allergi || ""), vis: true }));
    document.querySelectorAll("input[name=kjem]").forEach((r) => (r.checked = r.value === d.kjem));
    BUSSAR.forEach(([t]) => ($(BID[t]).checked = !!d.buss?.includes(t)));
    document.querySelectorAll("input[name=sove]").forEach((r) => (r.checked = r.value === d.sove));
    $("soveanna").value = d.sove_anna || "";
    $("opehus").checked = !!d.opehus;
    $("koyr-dit").checked = !!d.dit;
    $("koyr-heim").checked = !!d.heim;
    $("plassar").value = d.plassar || "";
    $("seint").value = d.seint || "";
    $("anna").value = d.anna || "";
    $("bidrag").value = d.bidrag || "";
    teiknPersonar();
    oppdaterSove();
    oppdaterPlass();
    oppdaterKjem();
  }
  $("skjema").addEventListener("input", lagreUtkast);
  $("skjema").addEventListener("change", lagreUtkast);

  $("skjema").addEventListener("submit", (e) => {
    e.preventDefault();
    let feil = null;
    const kjem = kjemVal();
    if (!kjem) {
      $("feil-kjem").textContent = "Vel om du kjem eller ikkje.";
      feil ??= document.querySelector("#kjem-ja+label");
    }
    personar.forEach((p, i) => {
      if (!p.namn.trim()) {
        const f = $("namn-" + i);
        f.setAttribute("aria-invalid", "true");
        $("feil-namn-" + i).textContent = i
          ? "Skriv namnet på følgjet, eller fjern det."
          : "Skriv namnet ditt.";
        feil ??= f;
      }
    });
    if (feil) {
      feil.focus?.();
      feil.scrollIntoView({ block: "center" });
      return;
    }
    const s = {
      kjem,
      personar: personar.map((p) => ({
        namn: p.namn.trim(),
        allergi: p.allergi.trim(),
        vis: true,
      })),
      buss:
        kjem === "ja"
          ? BUSSAR.map((b) => b[0]).filter((t) => $(BID[t]).checked)
          : [],
      sove: kjem === "ja" ? soveVal() : "",
      sove_anna:
        kjem === "ja" && soveVal() === "Anna" ? $("soveanna").value.trim() : "",
      opehus: kjem === "ja" && $("opehus").checked,
      koyre:
        kjem === "ja"
          ? {
              dit: $("koyr-dit").checked,
              heim: $("koyr-heim").checked,
              plassar: $("plassar").value.trim(),
              seint: $("koyr-heim").checked ? $("seint").value.trim() : "",
            }
          : {},
      anna: $("anna").value.trim(),
      bidrag: kjem === "ja" ? $("bidrag").value.trim() : "",
    };
    sendSvar(s);
  });
  async function sendSvar(s) {
    const kn = $("sendknapp"),
      tekst = kn.textContent;
    kn.disabled = true;
    kn.textContent = "Lagrar …";
    $("feil-send").textContent = "";
    try {
      if (adminModus) {
        await api(redigerer ? "/api/svar/" + redigerer : "/api/admin/svar", {
          metode: redigerer ? "PUT" : "POST",
          kropp: s,
          admin: true,
        });
        adminModus = false;
        location.hash = "admin";
      } else {
        const d = await api("/api/svar", {
          metode: "POST",
          kropp: { ...s, nettside: $("nettside").value },
        });
        try { localStorage.removeItem(UTKAST); } catch {}
        hentGjester();
        visTakk(d.svar);
      }
    } catch (e) {
      if (e.kode === "finst") {
        const f = $("namn-0");
        f.setAttribute("aria-invalid", "true");
        $("feil-namn-0").innerHTML =
          'Du er allereie påmeld. Vil du endre svaret, send ei melding til Daniel (<a href="tel:+4794865253">948&nbsp;65&nbsp;253</a>) eller Amalie (<a href="tel:+4740637364">406&nbsp;37&nbsp;364</a>).';
        f.scrollIntoView({ block: "center" });
        f.focus({ preventScroll: true });
      } else $("feil-send").textContent = e.melding;
    } finally {
      kn.disabled = false;
      kn.textContent = tekst;
    }
  }

  function teiknTakk(s) {
    const fn = s.personar[0].namn.split(" ")[0];
    const ja = s.kjem === "ja";
    $("takkinnhald").innerHTML = `
    <h1 tabindex="-1">${ja ? `Takk, ${esc(fn)}.<br>Eg gler meg til å sjå deg på låven.` : `Takk for svaret, ${esc(fn)}.`}</h1>
    ${ja ? '<div class="figrad"><button type="button" class="trykkmeg" aria-label="Trykk meg, så dansar Daniel"><span>Trykk meg</span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v15M6 13l6 6 6-6"/></svg></button><div data-fig></div></div>' : '<p style="margin-top:14px">Synd du ikkje kan kome. Eg skal skåle for deg.</p>'}
    <ul class="samandrag">
      <li><span>Svar</span><b>${ja ? "Kjem" : "Kjem ikkje"}</b></li>
      <li><span>${ja ? "Kven" : "Namn"}</span><b>${s.personar.map((p) => esc(p.namn)).join(", ")}</b></li>
      ${ja ? `<li><span>Innom dagen før</span><b>${s.opehus ? "Ja" : "Nei"}</b></li><li><span>Overnatting</span><b>${esc(soveTekst(s)) || "Ikkje valt"}</b></li><li><span>Skyss</span><b>${s.buss.length ? bussTekst(s.buss) : "Ingen"}</b></li><li><span>Kan køyre</span><b>${koyrTekst(s.koyre) ? "Ja, " + esc(koyrTekst(s.koyre)) + (s.koyre.plassar ? `, ${esc(s.koyre.plassar)} ledige plassar` : "") : "Nei"}</b></li>${s.bidrag ? `<li><span>Bidrag</span><b>${esc(s.bidrag)}</b></li>` : ""}` : ""}
    </ul>
    <p style="margin-top:24px">Vil du endre svaret eller melde deg av, send ei melding til Daniel eller Amalie på Facebook eller på telefon: Daniel <a href="tel:+4794865253">948&nbsp;65&nbsp;253</a>, Amalie <a href="tel:+4740637364">406&nbsp;37&nbsp;364</a>.</p>
    <div class="handling">
      <a class="knapp" href="#festen">Tilbake til festen</a>
      <a class="knapp kant" href="#gjester">Sjå kven som kjem</a>
    </div>`;
    $("takkinnhald").querySelectorAll("[data-fig]").forEach(figur);
    $("takkinnhald").querySelector(".trykkmeg")?.addEventListener("click", (e) =>
      e.currentTarget.closest(".figrad").querySelector("[data-fig] > *")?.click(),
    );
  }
  /* Takkesida er ei eiga rute (#takk). Svaret ligg i sessionStorage, så sida toler ny lasting. */
  const TAKK = "daniel30-takk";
  function visTakk(s) {
    try { sessionStorage.setItem(TAKK, JSON.stringify(s)); } catch {}
    location.hash = "takk";
  }
  function lesTakk() {
    try { return JSON.parse(sessionStorage.getItem(TAKK)); } catch { return null; }
  }

  let behald = false;

  /* gjester og admin */
  function tal() {
    const ja = svar.filter((s) => s.kjem === "ja");
    return {
      pers: ja.reduce((n, s) => n + s.personar.length, 0),
      nei: svar.filter((s) => s.kjem === "nei").length,
      svar: svar.length,
      ja,
    };
  }
  function teiknGjester() {
    if (!gjester) {
      const v = gjestefeil ? esc(gjestefeil) : "Hentar gjestelista …";
      $("gjesteliste").innerHTML = `<p style="margin-top:14px">${v}</p>`;
      if ($("kjemkort")) $("kjemkort").innerHTML = `<p>${v}</p>`;
      return;
    }
    const namn = [...gjester.namn].sort((a, b) => a.localeCompare(b, "nn"));
    const t = { pers: gjester.pers };
    const liste = t.pers
      ? `<ul class="store">${namn.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>`
      : `<div class="tom"><p>Ingen har svart enno.</p><a class="knapp" href="#svar">Bli den første</a></div>`;
    $("gjesteliste").innerHTML = liste;
    if ($("kjemkort"))
      $("kjemkort").innerHTML = t.pers
        ? `<ul class="namnliste">${namn
            .slice(0, 12)
            .map((n) => `<li>${esc(n)}</li>`)
            .join(
              "",
            )}</ul><p style="margin-top:12px"><a href="#gjester">Sjå heile lista</a></p>`
        : `<p>Ingen har svart enno. <a href="#svar">Bli den første</a>.</p>`;
  }
  function teiknAlt() {
    teiknGjester();
    const t = tal();
    const pn = (l) => l.reduce((a, s) => a + s.personar.length, 0);
    const allergi = t.ja.flatMap((s) => s.personar.filter((p) => p.allergi)).length;
    const sjof = t.ja.filter((s) => s.koyre?.dit || s.koyre?.heim);
    const plassar = sjof.reduce((a, s) => a + (parseInt(s.koyre.plassar, 10) || 0), 0);
    const sove = t.ja.filter((s) => s.sove);
    const hjelp = pn(t.ja.filter((s) => s.sove === "Treng hjelp"));
    const kort = (n, tekst, liten = "") =>
      `<div class="talkort"><b>${n}</b><span>${tekst}</span>${liten ? `<small>${liten}</small>` : ""}</div>`;
    $("oppsum").innerHTML = [
      kort(t.pers, t.pers === 1 ? "person kjem" : "personar kjem"),
      kort(t.nei, "har sagt nei"),
      kort(t.svar, "svar totalt"),
      kort(allergi, "med allergiar"),
      kort(sjof.length, sjof.length === 1 ? "sjåfør" : "sjåførar", plassar ? plassar + " ledige plassar" : ""),
      kort(pn(t.ja.filter((s) => s.opehus)), "innom dagen før"),
      kort(pn(sove), "har valt overnatting", hjelp ? hjelp + " treng hjelp" : ""),
      kort(t.ja.filter((s) => s.bidrag).length, "bidrag"),
    ].join("");
    $("bussliste").innerHTML =
      BUSSAR.map(([tid, kva]) => [
        tid,
        kva,
        t.ja
          .filter((s) => s.buss.includes(tid))
          .reduce((n, s) => n + s.personar.length, 0),
      ])
        .filter(([tid, , n]) => tid !== "02.00" || n)
        .map(
          ([tid, kva, n]) =>
            `<div class="rad"><time>${tid === "16.30" ? tid : ""}</time><span>${kva}</span><b>${n}</b></div>`,
        )
        .join("")
        .replace(/^/, "<div>") + "</div>";
    $("sjoforliste").innerHTML = sjof.length
      ? sjof
          .map(
            (s) =>
              `<li><b>${esc(s.personar[0].namn)}</b>: kan køyre ${esc(koyrTekst(s.koyre))}${s.koyre.plassar ? `, ${esc(s.koyre.plassar)} ledige plassar` : ""}</li>`,
          )
          .join("")
      : `<li style="color:var(--mjuk)">Ingen har meldt seg som sjåfør enno.</li>`;
    $("soveliste").innerHTML =
      "<div>" +
      SOVE.map((v) => {
        const g = t.ja.filter((s) => s.sove === v);
        const n = g.reduce((a, s) => a + s.personar.length, 0);
        return `<div class="rad sove${v === "Treng hjelp" && n ? " hjelp" : ""}"><span style="grid-column:1/3">${v}${g.length && v !== "Rosendal Fjordhotell" && v !== "Turisthotellet" && v !== "Ordnar sjølv" ? `<small>${g.map((s) => esc(s.personar[0].namn + (v === "Anna" && s.sove_anna ? ": " + s.sove_anna : ""))).join(", ")}</small>` : ""}</span><b>${n}</b></div>`;
      }).join("") +
      "</div>";
    const fre = t.ja.filter((s) => s.opehus);
    const fn = fre.reduce((a, s) => a + s.personar.length, 0);
    $("fredagliste").innerHTML = fre.length
      ? `<li><b>${fn} ${fn === 1 ? "person" : "personar"}</b> kjem innom dagen før.</li>` +
        fre
          .map(
            (s) => `<li>${s.personar.map((p) => esc(p.namn)).join(", ")}</li>`,
          )
          .join("")
      : `<li style="color:var(--mjuk)">Ingen har meldt at dei kjem innom enno.</li>`;
    const all = t.ja.flatMap((s) => s.personar.filter((p) => p.allergi));
    $("allergiliste").innerHTML = all.length
      ? all
          .map((p) => `<li><b>${esc(p.namn)}</b>: ${esc(p.allergi)}</li>`)
          .join("")
      : `<li style="color:var(--mjuk)">Ingen allergiar meldt.</li>`;
    const bid = t.ja.filter((s) => s.bidrag);
    $("bidragliste").innerHTML = bid.length
      ? bid
          .map(
            (s) =>
              `<li><b>${esc(s.personar[0].namn)}</b>: ${esc(s.bidrag)}</li>`,
          )
          .join("")
      : `<li style="color:var(--mjuk)">Ingen har meldt eit bidrag enno.</li>`;
    $("tabell").innerHTML = svar.length
      ? `<table class="stack"><thead><tr><th>Namn</th><th>Svar</th><th>Skyss</th><th>Overnatting</th><th>Allergiar</th><th><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)">Handling</span></th></tr></thead><tbody>${svar
          .map(
            (s) => `<tr><td><b>${esc(s.personar[0].namn)}</b>${
              s.personar.length > 1
                ? `<small>med ${s.personar
                    .slice(1)
                    .map((p) => esc(p.namn))
                    .join(", ")}</small>`
                : ""
            }${s.bidrag ? `<small>Bidrag: ${esc(s.bidrag)}</small>` : ""}${s.anna ? `<small>«${esc(s.anna)}»</small>` : ""}</td>
    <td class="${s.kjem === "ja" ? "" : "nei"}">${s.kjem === "ja" ? '<span class="ja">Kjem</span>' : "Kjem ikkje"}</td>
    <td>${bussTekst(s.buss)}${koyrTekst(s.koyre) ? `<small>Kan køyre ${esc(koyrTekst(s.koyre))}</small>` : ""}</td>
    <td>${esc(soveTekst(s))}</td>
    <td>${s.personar
      .filter((p) => p.allergi)
      .map((p) => esc(p.allergi))
      .join(", ")}</td>
    <td><button class="lenkje" type="button" data-endre="${esc(s.id)}">Endre</button> <button class="lenkje" type="button" data-slett="${esc(s.id)}">Slett</button></td></tr>`,
          )
          .join("")}</tbody></table>`
      : `<div class="tom"><p>Ingen svar enno. Når gjestene svarar, dukkar dei opp her.</p></div>`;
  }
  $("tabell").addEventListener("click", async (e) => {
    const b = e.target,
      sl = b.dataset.slett;
    if (sl) {
      if (!b.dataset.sikker) {
        b.dataset.sikker = 1;
        b.textContent = "Trykk igjen for å slette";
        setTimeout(() => {
          if (b.isConnected) {
            delete b.dataset.sikker;
            b.textContent = "Slett";
          }
        }, 4000);
        return;
      }
      try {
        await api("/api/svar/" + sl, { metode: "DELETE", admin: true });
        await hentAdmin();
      } catch (f) {
        $("csvstatus").textContent = f.melding;
      }
      return;
    }
    const id = b.dataset.endre;
    if (!id) return;
    adminModus = true;
    location.hash = "svar";
    fyllSkjema(svar.find((s) => s.id === id));
  });
  async function visAdmin() {
    $("adminform").hidden = !!adminpass;
    $("admininne").hidden = !adminpass;
    if (!adminpass) return;
    try {
      await hentAdmin();
      try {
        sessionStorage.setItem("d30-admin", adminpass);
      } catch {}
    } catch (e) {
      $("adminfeil").textContent = e.melding;
      if (e.status === 401 || e.status === 429) {
        adminpass = null;
        try {
          sessionStorage.removeItem("d30-admin");
        } catch {}
      }
      $("adminform").hidden = !!adminpass;
      $("admininne").hidden = !adminpass;
    }
  }
  $("adminform").addEventListener("submit", (e) => {
    e.preventDefault();
    adminpass = $("adminpass").value;
    $("adminpass").value = "";
    $("adminfeil").textContent = "";
    visAdmin();
  });
  $("nygjest").onclick = (e) => {
    e.preventDefault();
    adminModus = true;
    location.hash = "svar";
    fyllSkjema(null);
  };
  async function kopier(tekst, st, ok) {
    try {
      await navigator.clipboard.writeText(tekst);
      $(st).textContent = ok;
    } catch {
      $(st).textContent =
        "Fekk ikkje kopiert. Merk teksten og kopier han sjølv.";
    }
    setTimeout(() => ($(st).textContent = ""), 4000);
  }
  $("kopiercsv").onclick = () => {
    const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rader = [
      [
        "Namn",
        "Følgje av",
        "Svar",
        "Allergi",
        "Skyss til festen",
        "Skyss heim",
        "Skyss heim 02.00 (gammalt)",
        "Overnatting",
        "Innom dagen før",
        "Kan køyre til festen",
        "Kan køyre heim",
        "Ledige plassar",
        "Anna",
        "Bidrag",
      ],
    ];
    svar.forEach((s) =>
      s.personar.forEach((p, i) =>
        rader.push([
          p.namn,
          i ? s.personar[0].namn : "",
          s.kjem === "ja" ? "Kjem" : "Kjem ikkje",
          p.allergi,
          ...BUSSAR.map((b) => (s.buss.includes(b[0]) ? "Ja" : "")),
          i ? "" : soveTekst(s),
          s.opehus ? "Ja" : "",
          i ? "" : s.koyre?.dit ? "Ja" : "",
          i
            ? ""
            : s.koyre?.heim
              ? s.koyre.seint
                ? "Ja, seinast " + s.koyre.seint
                : "Ja"
              : "",
          i ? "" : s.koyre?.plassar || "",
          i ? "" : s.anna,
          i ? "" : s.bidrag || "",
        ]),
      ),
    );
    kopier(
      rader.map((r) => r.map(q).join(",")).join("\n"),
      "csvstatus",
      "CSV er kopiert. Lim inn i eit rekneark.",
    );
  };

  /* lenkjer frå framsida som fyller ut svaret */
  let forval = null;
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[data-forval]");
    if (!a) return;
    e.preventDefault();
    forval = a.dataset.forval;
    redigerer = null;
    adminModus = false;
    if (location.hash === "#svar") ruting();
    else location.hash = "svar";
  });
  function brukForval() {
    if (!forval) return false;
    const el = $(forval);
    forval = null;
    if (!el) return false;
    $("kjem-ja").checked = true;
    oppdaterKjem();
    if (el.type === "checkbox" || el.type === "radio") {
      el.checked = true;
      oppdaterPlass();
      oppdaterSove();
      lagreUtkast();
      requestAnimationFrame(() =>
        el.closest("fieldset").scrollIntoView({ block: "start" }),
      );
    } else
      requestAnimationFrame(() => {
        el.scrollIntoView({ block: "center" });
        el.focus();
      });
    return true;
  }
  /* ruting */
  const VISNINGAR = ["festen", "svar", "takk", "gjester", "admin"];
  function ruting() {
    let r = location.hash.slice(1);
    if (!VISNINGAR.includes(r)) r = "festen";
    if (r === "takk") {
      const s = lesTakk();
      if (!s?.personar?.length) {
        location.replace("#svar");
        return;
      }
      teiknTakk(s);
    }
    document.body.dataset.r = r;
    document
      .querySelectorAll("main>section")
      .forEach((s) => (s.hidden = s.id !== r));
    $("faner").hidden = r === "admin";
    document
      .querySelectorAll("#faner a[data-r]")
      .forEach((a) =>
        a.dataset.r === r
          ? a.setAttribute("aria-current", "page")
          : a.removeAttribute("aria-current"),
      );
    if (r === "svar" && !adminModus && redigerer === null) {
      fyllSkjema(null);
      brukUtkast();
    }
    if (r !== "svar" && r !== "admin") adminModus = false;
    if (r === "admin") visAdmin();
    if (r === "svar" && brukForval()) return;
    scrollTo(0, 0);
    requestAnimationFrame(() => scrollTo(0, 0));
    if (r === "takk") $("takkinnhald").querySelector("h1")?.focus({ preventScroll: true });
  }
  addEventListener("hashchange", () => {
    if (behald) behald = false;
    else if (location.hash === "#svar" && !adminModus) redigerer = null;
    ruting();
  });
  teiknAlt();
  fyllSkjema(null);
  ruting();
  hentGjester();
  $("adminlenkje").hidden = !adminpass;

  /* ta vare på utkast ved ny versjon */
  const hot = self.claude?.hot;
  hot?.snapshot?.(() => ({
    personar,
    kjem: kjemVal() || null,
    buss: BUSSAR.map((b) => b[0]).filter((t) => $(BID[t]).checked),
    anna: $("anna").value,
    bidrag: $("bidrag").value,
    sove: soveVal(),
    opehus: $("opehus").checked,
    dit: $("koyr-dit").checked,
    heim: $("koyr-heim").checked,
    plassar: $("plassar").value,
  }));
  hot?.ready?.((d) => {
    if (!d?.personar) return;
    personar = d.personar;
    teiknPersonar();
    if (d.kjem) $("kjem-" + d.kjem).checked = true;
    (d.buss || []).forEach((t) => ($(BID[t]).checked = true));
    document
      .querySelectorAll("input[name=sove]")
      .forEach((r) => (r.checked = r.value === d.sove));
    $("opehus").checked = !!d.opehus;
    $("koyr-dit").checked = !!d.dit;
    $("koyr-heim").checked = !!d.heim;
    $("plassar").value = d.plassar || "";
    oppdaterPlass();
    $("anna").value = d.anna || "";
    $("bidrag").value = d.bidrag || "";
    oppdaterKjem();
  });
}

/* Automatisk nylasting medan ein jobbar lokalt. Ser etter nye ETag-ar på filene
   og lastar sida på nytt når noko er endra. Gjer ingenting på den publiserte sida. */
if (location.hostname === "localhost" || location.hostname === "127.0.0.1") {
  const filer = [location.pathname, "/stil.css", "/app.js"];
  let merke = null;
  const sjekk = async () => {
    try {
      const svar = await Promise.all(
        filer.map((u) => fetch(u, { method: "HEAD", cache: "no-store" })),
      );
      const nye = svar.map((r) => r.headers.get("etag")).join("|");
      if (merke && merke !== nye) return location.reload();
      merke = nye;
    } catch (e) {
      /* serveren startar truleg på nytt */
    }
    setTimeout(sjekk, 500);
  };
  sjekk();
}
// Reise: byte reiseplan etter kva by gjesten reiser frå.
{
  const g = document.querySelector(".reise-byar");
  g?.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    g.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    document.querySelectorAll(".reise-plan").forEach((p) => (p.hidden = p.dataset.by !== b.dataset.by));
  });
}
