/* Daniel 30: lagring av gjestesvar.
   All tilgangskontroll skjer her. Nettlesaren når aldri databasen direkte. */

const BUSSAR = ["16.30", "00.30", "02.00"];
const SOVE = ["Rosendal Fjordhotell", "Turisthotellet", "Ønskjer plass på tunet", "Telt i hagen", "Ordnar sjølv", "Treng hjelp", "Anna"];
const MAKS_KROPP = 10_000;
const KVARTER = 15 * 60;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
const feil = (status, kode, melding) => json({ feil: kode, melding }, status);

async function sha(tekst) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(tekst));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
/* Samanliknar hashar, så tida ikkje røper kor mykje av hemmelegheita som stemte. */
async function lik(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || !b) return false;
  const [x, y] = await Promise.all([sha(a), sha(b)]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}
const tilfeldig = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((x) => x.toString(16).padStart(2, "0")).join("");
const no = () => Math.floor(Date.now() / 1000);

/* Teljar per nøkkel i eit tidsvindauge. */
async function tel(env, k, sekund) {
  const t = no();
  const r = await env.DB.prepare(
    `INSERT INTO grense (k, n, ut) VALUES (?1, 1, ?2)
     ON CONFLICT (k) DO UPDATE SET
       n = CASE WHEN ut < ?3 THEN 1 ELSE n + 1 END,
       ut = CASE WHEN ut < ?3 THEN ?2 ELSE ut END
     RETURNING n`
  ).bind(k, t + sekund, t).first();
  return r?.n ?? 1;
}
async function teljar(env, k) {
  const r = await env.DB.prepare("SELECT n FROM grense WHERE k = ?1 AND ut >= ?2").bind(k, no()).first();
  return r?.n ?? 0;
}

/* Sjekkar ei hemmelegheit, og stengjer adressa i eit kvarter etter for mange feil. */
async function sjekk(env, ip, slag, gitt, rett, maks, normaliser = (s) => s) {
  const k = `${slag}:${ip}`;
  if ((await teljar(env, k)) >= maks) return "stengt";
  if (await lik(normaliser(gitt ?? ""), normaliser(rett ?? ""))) return "ok";
  await tel(env, k, KVARTER);
  return "feil";
}

function tekst(v, maks) {
  return typeof v === "string" ? v.trim().slice(0, maks) : "";
}
/* Gjer om det nettlesaren sender til eit reint svar, eller kastar ei feilmelding. */
function vask(inn) {
  if (!inn || typeof inn !== "object") throw "Svaret manglar.";
  const kjem = inn.kjem;
  if (kjem !== "ja" && kjem !== "nei") throw "Vel om du kjem eller ikkje.";
  if (!Array.isArray(inn.personar) || inn.personar.length < 1 || inn.personar.length > 8) throw "Svaret må ha mellom éin og åtte personar.";
  const personar = inn.personar.map((p) => ({ namn: tekst(p?.namn, 80), allergi: tekst(p?.allergi, 200), vis: true }));
  if (personar.some((p) => !p.namn)) throw "Alle må ha namn.";
  const ja = kjem === "ja";
  return {
    kjem,
    personar: ja ? personar : personar.slice(0, 1),
    buss: ja && Array.isArray(inn.buss) ? BUSSAR.filter((t) => inn.buss.includes(t)) : [],
    sove: ja && SOVE.includes(inn.sove) ? inn.sove : "",
    sove_anna: ja && inn.sove === "Anna" ? tekst(inn.sove_anna, 120) : "",
    opehus: ja && inn.opehus === true,
    koyre: ja ? { dit: inn.koyre?.dit === true, heim: inn.koyre?.heim === true, plassar: tekst(inn.koyre?.plassar, 2).replace(/\D/g, ""), seint: inn.koyre?.heim === true ? tekst(inn.koyre?.seint, 40) : "" } : {},
    anna: tekst(inn.anna, 1000),
    bidrag: ja ? tekst(inn.bidrag, 500) : "",
  };
}
/* Namn for samanlikning: utan mellomrom i endane, eitt mellomrom mellom orda, små bokstavar. */
const normNamn = (n) => String(n || "").trim().replace(/\s+/g, " ").toLocaleLowerCase("nb");
const ut = (rad) => ({ id: rad.id, ...JSON.parse(rad.data), tid: rad.endra });

async function les(request) {
  const raa = await request.text();
  if (raa.length > MAKS_KROPP) throw "For mykje tekst.";
  try { return JSON.parse(raa); } catch { throw "Ugyldig innhald."; }
}

async function lagre(env, id, s, nokkelHash) {
  const t = new Date().toISOString();
  if (nokkelHash !== undefined) {
    await env.DB.prepare("INSERT INTO svar (id, nokkel, epost, kjem, data, oppretta, endra) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)")
      .bind(id, nokkelHash, null, s.kjem, JSON.stringify(s), t).run();
  } else {
    await env.DB.prepare("UPDATE svar SET epost = ?2, kjem = ?3, data = ?4, endra = ?5 WHERE id = ?1")
      .bind(id, null, s.kjem, JSON.stringify(s), t).run();
  }
  return null;
}

async function api(request, env) {
  const url = new URL(request.url);
  const sti = url.pathname.replace(/\/+$/, "");
  const m = request.method;
  const ip = request.headers.get("cf-connecting-ip") || "ukjend";

  /* Berre sida sjølv får kalle API-et frå ein nettlesar. */
  const opphav = request.headers.get("origin");
  if (opphav && opphav !== url.origin) return feil(403, "opphav", "Ikkje tillate.");

  /* Gjestene treng inga innlogging. Berre admin har passord. */
  if (sti === "/api/inn") return json({ ok: true }); // for eldre utgåver av sida som framleis spør

  const adminGitt = request.headers.get("x-admin");
  let admin = false;
  if (adminGitt !== null) {
    const r = await sjekk(env, ip, "admin", adminGitt, env.ADMINPASSORD, 10);
    if (r === "stengt") return feil(429, "stengt", "For mange forsøk. Prøv igjen om eit kvarter.");
    if (r !== "ok") return feil(401, "admin", "Passordet stemmer ikkje.");
    admin = true;
  }

  if (sti.startsWith("/api/admin/") && !admin) return feil(401, "admin", "Krev admin.");

  /* Gjestelista: alle namn som har svart ja, og talet på dei som kjem. */
  if (sti === "/api/gjester" && m === "GET") {
    const { results } = await env.DB.prepare("SELECT data FROM svar WHERE kjem = 'ja'").all();
    const alle = results.map((r) => JSON.parse(r.data));
    return json({
      pers: alle.reduce((n, s) => n + s.personar.length, 0),
      namn: alle.flatMap((s) => s.personar.map((p) => p.namn)),
    });
  }

  if (sti === "/api/svar" && m === "POST") {
    if ((await tel(env, `send:${ip}`, 3600)) > (Number(env.SVAR_PER_TIME) || 10)) return feil(429, "stengt", "For mange svar frå same stad. Prøv igjen om ein time.");
    let s;
    try {
      const inn = await les(request);
      /* Felle for spam-robotar: det skjulte feltet «nettside» skal vere tomt. */
      if (tekst(inn?.nettside, 200)) return feil(400, "ugyldig", "Svaret vart ikkje sendt.");
      s = vask(inn);
    } catch (e) { if (typeof e === "string") return feil(400, "ugyldig", e); throw e; }
    /* Stopp dobbel påmelding: hovudnamnet kan ikkje finnast frå før. Admin går utanom denne sjekken. */
    const nytt = normNamn(s.personar[0].namn);
    const { results } = await env.DB.prepare("SELECT data FROM svar").all();
    const finst = results.some((r) => {
      try { return JSON.parse(r.data).personar.some((p) => normNamn(p.namn) === nytt); } catch { return false; }
    });
    if (finst) return feil(409, "finst", "Du er allereie påmeld.");
    const id = tilfeldig(8);
    const f = await lagre(env, id, s, await sha(tilfeldig(16)));
    if (f) return f;
    return json({ svar: { id, ...s } }, 201);
  }

  const treff = sti.match(/^\/api\/svar\/([0-9a-f]{16})$/);
  if (treff) {
    const id = treff[1];
    const rad = await env.DB.prepare("SELECT id, nokkel, data, endra FROM svar WHERE id = ?1").bind(id).first();
    /* Berre admin kan lese, endre og slette enkeltsvar. */
    if (!admin) return feil(401, "admin", "Krev admin.");
    if (!rad) return feil(404, "ukjent", "Fann ikkje svaret.");
    if (m === "GET") return json({ svar: ut(rad) });
    if (m === "PUT") {
      let s;
      try { s = vask(await les(request)); } catch (e) { if (typeof e === "string") return feil(400, "ugyldig", e); throw e; }
      const f = await lagre(env, id, s);
      if (f) return f;
      return json({ svar: { id, ...s } });
    }
    if (m === "DELETE" && admin) {
      await env.DB.prepare("DELETE FROM svar WHERE id = ?1").bind(id).run();
      return json({ ok: true });
    }
  }

  if (sti === "/api/admin/svar" && m === "GET") {
    const { results } = await env.DB.prepare("SELECT id, data, endra FROM svar ORDER BY oppretta").all();
    return json({ svar: results.map(ut) });
  }
  if (sti === "/api/admin/svar" && m === "POST") {
    let s;
    try { s = vask(await les(request)); } catch (e) { if (typeof e === "string") return feil(400, "ugyldig", e); throw e; }
    const id = tilfeldig(8);
    const f = await lagre(env, id, s, await sha(tilfeldig(16)));
    if (f) return f;
    return json({ svar: { id, ...s } }, 201);
  }

  return feil(404, "ukjent", "Finst ikkje.");
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(request);
    if (!env.ADMINPASSORD) return feil(500, "oppsett", "Serveren manglar oppsett.");
    try {
      return await api(request, env);
    } catch (e) {
      if (typeof e === "string") return feil(400, "ugyldig", e);
      console.error(e);
      return feil(500, "server", "Noko gjekk gale. Prøv igjen.");
    }
  },
};
