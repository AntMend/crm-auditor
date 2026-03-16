import React, { useState, useMemo, useRef } from "react";
import Papa from "papaparse";

const ACCENT = "#00d4aa";
const ACCENT_DIM = "rgba(0,212,170,0.12)";
const AMBER = "#f5a623";
const AMBER_DIM = "rgba(245,166,35,0.12)";
const RED = "#ef4444";
const RED_DIM = "rgba(239,68,68,0.12)";
const BG = "#08090d";
const CARD = "#0f1117";
const CARD_BORDER = "#1a1d27";
const TEXT = "#e2e4ea";
const TEXT_DIM = "#6b7084";
const TEXT_MID = "#9ca0b0";

const SYSTEM_FIELDS = {
  deals: [
    { key: "deal_id", label: "Deal ID", critical: false },
    { key: "deal_name", label: "Deal Name", critical: true },
    { key: "amount", label: "Amount", critical: true },
    { key: "stage", label: "Stage", critical: true },
    { key: "owner_id", label: "Owner ID", critical: true },
    { key: "owner_name", label: "Owner Name", critical: true },
    { key: "account_id", label: "Account ID", critical: false },
    { key: "contact_id", label: "Contact ID", critical: false },
    { key: "close_date", label: "Close Date", critical: true },
    { key: "created_date", label: "Created Date", critical: false },
    { key: "last_activity_date", label: "Last Activity", critical: false },
    { key: "source", label: "Source", critical: false },
  ],
  accounts: [
    { key: "account_id", label: "Account ID", critical: true },
    { key: "account_name", label: "Account Name", critical: true },
    { key: "industry", label: "Industry", critical: false },
    { key: "website", label: "Website", critical: false },
    { key: "phone", label: "Phone", critical: false },
    { key: "city", label: "City", critical: false },
    { key: "country", label: "Country", critical: false },
  ],
  contacts: [
    { key: "contact_id", label: "Contact ID", critical: true },
    { key: "first_name", label: "First Name", critical: true },
    { key: "last_name", label: "Last Name", critical: true },
    { key: "email", label: "Email", critical: true },
    { key: "phone", label: "Phone", critical: false },
    { key: "title", label: "Title", critical: false },
    { key: "account_id", label: "Account ID", critical: false },
  ],
};

const COLUMN_ALIASES = {
  deal_id: ["deal_id","dealid","opportunity_id","opp_id","id"],
  deal_name: ["deal_name","dealname","opportunity","opportunity_name","name","deal"],
  amount: ["amount","value","deal_value","deal_amount","revenue","arr"],
  stage: ["stage","deal_stage","pipeline_stage","status","phase"],
  owner_id: ["owner_id","ownerid","rep_id","salesperson_id","assigned_to_id"],
  owner_name: ["owner_name","owner","rep","sales_rep","salesperson","assigned_to"],
  account_id: ["account_id","accountid","company_id","org_id"],
  account_name: ["account_name","company","company_name","organization","org"],
  contact_id: ["contact_id","contactid","person_id"],
  close_date: ["close_date","closedate","expected_close","close_by","closing_date"],
  created_date: ["created_date","createddate","created_at","create_date","date_created"],
  last_activity_date: ["last_activity_date","last_activity","lastactivity","last_modified","updated_at"],
  source: ["source","lead_source","channel","origin","utm_source"],
  first_name: ["first_name","firstname","first"],
  last_name: ["last_name","lastname","last","surname"],
  email: ["email","email_address","e_mail","mail"],
  phone: ["phone","phone_number","telephone","tel","mobile"],
  title: ["title","job_title","role","position"],
  industry: ["industry","sector","vertical"],
  website: ["website","url","web","domain"],
  city: ["city","town","location"],
  country: ["country","nation","region"],
};

const AUDIT_META = {
  completeness: { name: "Completeness", icon: "\u25C9", weight: 0.25, color: ACCENT, desc: "Field fill rates weighted by importance" },
  duplicates: { name: "Duplicates", icon: "\u25CE", weight: 0.20, color: AMBER, desc: "Duplicate records inflating your data" },
  orphans: { name: "Orphans", icon: "\u25CC", weight: 0.25, color: RED, desc: "Records with broken or missing references" },
  stale: { name: "Stale Records", icon: "\u25F7", weight: 0.15, color: AMBER, desc: "Zombie deals with no recent activity" },
  format: { name: "Format & Consistency", icon: "\u25C6", weight: 0.15, color: ACCENT, desc: "Formatting errors and inconsistencies" },
};

const AUDIT_COLORS = { completeness: "#38bdf8", duplicates: "#f5a623", orphans: "#ef4444", stale: "#a78bfa", format: "#00d4aa" };

function fmtD(n) { if (n >= 1e6) return "$" + (n/1e6).toFixed(1) + "M"; if (n >= 1e3) return "$" + (n/1e3).toFixed(0) + "K"; return "$" + n.toFixed(0); }
function dealAmount(d) { return parseFloat(d.amount) || 0; }
function isOpenDeal(stage) { const s = (stage || "").toLowerCase().trim(); if (!s) return false; if (s.includes("closed") || s === "won" || s === "lost") return false; return true; }


// DEMO DATA
function generateDemoData() {
  const reps = [
    { id: "REP001", name: "Sarah Mitchell" },{ id: "REP002", name: "James Rodriguez" },
    { id: "REP003", name: "Emily Watson" },{ id: "REP004", name: "David Kim" },
    { id: "REP005", name: "Lisa Chen" },{ id: "REP006", name: "Michael Brown" },
    { id: "REP007", name: "Anna Petrov" },{ id: "REP008", name: "Marcus Chen" },
    { id: "REP009", name: "Rachel Green" },{ id: "REP010", name: "Thomas Park" },
    { id: "REP011", name: "Sofia Reyes" },{ id: "REP012", name: "Chris Taylor" },
  ];
  const activeReps = reps.filter(r => r.id !== "REP008");
  const industries = ["Technology","Healthcare","Finance","Manufacturing","Retail","Education","Media","Real Estate","Logistics","Energy"];
  const sources = ["Inbound","Outbound","Referral","Conference","Partner","Website","LinkedIn"];
  const stages = ["Discovery","Qualification","Demo Scheduled","Proposal Sent","Negotiation","Contract Sent","Closed Won","Closed Lost"];
  const titles = ["VP Engineering","CTO","Director of Product","Head of Operations","CEO","CFO","IT Manager","Project Manager","COO","VP Sales"];
  const cities = ["San Francisco","New York","Austin","Chicago","Seattle","Denver","Boston","Miami","Portland","Atlanta"];
  const countries = ["United States","United States","United States","United States","Canada","United Kingdom","Germany"];
  const baseAccounts = [
    {name:"Nexus Digital",industry:"Technology"},{name:"Brightpath Health",industry:"Healthcare"},
    {name:"Vertex Capital",industry:"Finance"},{name:"Ironclad Manufacturing",industry:"Manufacturing"},
    {name:"Prism Retail Group",industry:"Retail"},{name:"Quantum Dynamics",industry:"Technology"},
    {name:"Horizon Media",industry:"Media"},{name:"Atlas Logistics",industry:"Logistics"},
    {name:"Greenfield Energy",industry:"Energy"},{name:"Summit Education",industry:"Education"},
    {name:"Clearview Analytics",industry:"Technology"},{name:"Pacific Health Systems",industry:"Healthcare"},
    {name:"Redwood Financial",industry:"Finance"},{name:"Cobalt Industries",industry:"Manufacturing"},
    {name:"Apex Solutions",industry:"Technology"},{name:"Meridian Partners",industry:"Finance"},
    {name:"Catalyst Innovation",industry:"Technology"},{name:"Sterling Group",industry:"Real Estate"},
    {name:"Vanguard Tech",industry:"Technology"},{name:"Pinnacle Systems",industry:"Technology"},
    {name:"Ember Creative",industry:"Media"},{name:"TrueNorth Analytics",industry:"Technology"},
    {name:"BlueWave Solutions",industry:"Technology"},{name:"Oakhurst Financial",industry:"Finance"},
    {name:"Cypress Health",industry:"Healthcare"},{name:"Granite Construction",industry:"Manufacturing"},
    {name:"Silverline Retail",industry:"Retail"},{name:"Falcon Aerospace",industry:"Manufacturing"},
    {name:"Riviera Hotels",industry:"Real Estate"},{name:"Zenith Pharma",industry:"Healthcare"},
  ];
  const rng = (seed) => { let s = seed; return () => { s = (s * 16807 + 0) % 2147483647; return s / 2147483647; }; };
  const rand = rng(42);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const rb = (a, b) => Math.floor(rand() * (b - a + 1)) + a;
  const rd = (start, end) => { const s = new Date(start).getTime(), e = new Date(end).getTime(); return new Date(s + rand() * (e - s)).toISOString().split("T")[0]; };

  const accounts = []; let ai = 0;
  baseAccounts.forEach(b => { ai++; accounts.push({ account_id: "ACC"+String(ai).padStart(4,"0"), account_name: b.name, industry: b.industry, website: "www."+b.name.toLowerCase().replace(/\s+/g,"")+".com", phone: "+1-"+rb(200,999)+"-"+rb(100,999)+"-"+rb(1000,9999), city: pick(cities), country: pick(countries) }); });
  accounts.push({ account_id: "ACC"+String(++ai).padStart(4,"0"), account_name: "NEXUS Digital Solutions", industry: "Technology", website: "www.nexusdigital.com", phone: "+1-415-555-0142", city: "San Francisco", country: "United States" });
  accounts.push({ account_id: "ACC"+String(++ai).padStart(4,"0"), account_name: "Nexus Digital Inc", industry: "", website: "nexusdigital.com", phone: "4155550142", city: "San Francisco", country: "United States" });
  accounts.push({ account_id: "ACC"+String(++ai).padStart(4,"0"), account_name: "Bright Path Health", industry: "Healthcare", website: "www.brightpathhealth.com", phone: "", city: "Boston", country: "United States" });
  accounts.push({ account_id: "ACC"+String(++ai).padStart(4,"0"), account_name: "APEX Solutions Inc.", industry: "Technology", website: "www.apexsolutions.com", phone: "+1-512-555-0198", city: "Austin", country: "United States" });
  const confCompanies = ["DataStream Corp","Skyline Ventures","NovaTech","Helix Biotech","Orbit Media","Crestline Capital","Forge Industries","Lumen AI","Paragon Retail","Echo Systems","Kinetic Labs","Stratos Cloud","Beacon Health","Rivulet Analytics","Solstice Energy","Matrix Digital","Cascade Financial","Zephyr Technologies","Landmark Group","Fusion Works"];
  confCompanies.forEach(name => { ai++; accounts.push({ account_id: "ACC"+String(ai).padStart(4,"0"), account_name: name, industry: rand()>0.7?pick(industries):"", website: rand()>0.4?"":"www."+name.toLowerCase().replace(/\s+/g,"")+".com", phone: rand()>0.5?rb(100,999)+""+rb(100,999)+""+rb(1000,9999):rand()>0.5?"+34 "+rb(600,699)+" "+rb(100,999)+" "+rb(100,999):"", city: rand()>0.3?pick(cities):"", country: rand()>0.3?pick(countries):"" }); });
  const mn = ["Alpine Tech","Cedar Health","Diamond Group","Eclipse Labs","Frontier AI","Glacier Systems","Harbor Financial","Ionic Energy","Jupiter Media","Keystone Retail","Lotus Healthcare","Magnolia Corp","Nebula Tech","Olive Partners","Polaris Group","Quartz Industries","Ridge Capital","Sapphire Digital","Titan Manufacturing","Unity Solutions","Valor Enterprises","Willow Health","Xenon Labs","York Financial","Zenith Tech","Aether Systems","Birch Partners","Coral Dynamics","Dawn Industries","Elm Technologies","Fern Capital","Grove Health","Halo Digital","Indigo Group","Jade Solutions","Knox Industries","Lark Media","Moss Analytics","Noble Ventures","Onyx Retail","Palm Technologies","Quill Consulting","Rose Digital","Stone Capital","Terra Health","Umbra Labs","Vine Technologies","Wave Analytics","Xcel Group","Yew Financial","Zinc Manufacturing","Arch Digital","Bay Solutions","Crown Health","Delta Force Tech","Evergreen AI","Flint Industries","Gale Systems","Haven Group","Isle Technologies","Jet Analytics","Keen Solutions","Link Digital","Mesa Partners","Nest Financial","Opus Health","Peak Manufacturing","Quest Retail","Reef Energy","Sage Systems"];
  mn.forEach(name => { ai++; accounts.push({ account_id: "ACC"+String(ai).padStart(4,"0"), account_name: name, industry: rand()>0.12?pick(industries):"", website: "www."+name.toLowerCase().replace(/\s+/g,"")+".com", phone: rand()>0.15?"+1-"+rb(200,999)+"-"+rb(100,999)+"-"+rb(1000,9999):"", city: rand()>0.08?pick(cities):"", country: rand()>0.05?pick(countries):"" }); });

  const fns = ["Alex","Jordan","Morgan","Casey","Taylor","Riley","Quinn","Avery","Charlie","Sam","Drew","Jamie","Blake","Parker","Reese","Dana","Robin","Pat","Kerry","Lee","Emma","Noah","Olivia","Liam","Sophia","Mason","Ava","Lucas","Mia","Ethan"];
  const lns = ["Johnson","Williams","Brown","Jones","Garcia","Miller","Davis","Martinez","Anderson","Wilson","Thomas","Moore","Jackson","Martin","Lee","Perez","Thompson","White","Harris","Sanchez","Clark","Lewis","Robinson","Walker","Young"];
  const contacts = []; let ci = 0;
  accounts.forEach(acc => {
    const n = rb(1,4);
    for (let i = 0; i < n && ci < 320; i++) {
      ci++;
      const fn = pick(fns), ln = pick(lns);
      const domain = acc.website ? acc.website.replace("www.","") : acc.account_name.toLowerCase().replace(/\s+/g,"")+".com";
      const isConf = confCompanies.includes(acc.account_name);
      let email = isConf && rand()>0.5 ? fn.toLowerCase()+"."+ln.toLowerCase()+"@"+pick(["gmial.com","hotmal.com","yahooo.com","outlok.com","gmail.com","hotmail.com"]) : fn.toLowerCase()+"."+ln.toLowerCase()+"@"+domain;
      let phone = "";
      if (rand()>0.25) { phone = isConf ? pick([rb(100,999)+""+rb(100,999)+""+rb(1000,9999),"("+rb(100,999)+") "+rb(100,999)+"-"+rb(1000,9999),"+34 "+rb(600,699)+" "+rb(100,999)+" "+rb(100,999),"call back tomorrow","+1"+rb(200,999)+""+rb(100,999)+""+rb(1000,9999)]) : "+1-"+rb(200,999)+"-"+rb(100,999)+"-"+rb(1000,9999); }
      let caid = acc.account_id; if (rand()>0.97) caid = "ACC9999";
      contacts.push({ contact_id: "CT"+String(ci).padStart(4,"0"), first_name: fn, last_name: ln, email, phone, title: pick(titles), account_id: caid });
    }
  });

  const deals = []; let di = 0;
  for (let i=0;i<14;i++) { di++; const acc=pick(accounts.slice(0,30)); const ct=contacts.find(c=>c.account_id===acc.account_id)||pick(contacts); const cr=rd("2025-06-01","2025-12-15"); deals.push({deal_id:"DL"+String(di).padStart(4,"0"),deal_name:acc.account_name+" \u2014 "+pick(["Platform License","Enterprise Plan","Annual Contract","Expansion","Renewal"]),amount:rb(15000,85000),stage:pick(["Discovery","Qualification","Demo Scheduled","Proposal Sent","Negotiation"]),owner_id:"REP008",owner_name:"Marcus Chen",account_id:acc.account_id,contact_id:ct.contact_id,close_date:rd("2026-01-15","2026-06-30"),created_date:cr,last_activity_date:rd(cr,"2025-12-20"),source:pick(sources)}); }
  for (let i=0;i<15;i++) { di++; const acc=pick(accounts.slice(0,50)); const ct=contacts.find(c=>c.account_id===acc.account_id)||pick(contacts); const rep=pick(activeReps); const cr=rd("2025-03-01","2025-08-15"); deals.push({deal_id:"DL"+String(di).padStart(4,"0"),deal_name:acc.account_name+" \u2014 "+pick(["Pilot Program","Initial Contract","POC","Evaluation"]),amount:rb(8000,55000),stage:pick(["Discovery","Demo Scheduled","Demo-Scheduled","Proposal Sent"]),owner_id:rep.id,owner_name:rep.name,account_id:acc.account_id,contact_id:ct.contact_id,close_date:rd("2025-10-01","2026-01-30"),created_date:cr,last_activity_date:rd(cr,"2025-09-01"),source:pick(sources)}); }
  for (let i=0;i<10;i++) { di++; const acc=pick(accounts); const rep=pick(activeReps); const ct=contacts.find(c=>c.account_id===acc.account_id)||pick(contacts); deals.push({deal_id:"DL"+String(di).padStart(4,"0"),deal_name:acc.account_name+" \u2014 Contract",amount:i<3?0:i<5?-500:i===5?2500000:rb(20000,60000),stage:["Won","Closed Won","Closed-Won","closed won","CLOSED WON"][i%5],owner_id:rep.id,owner_name:rep.name,account_id:acc.account_id,contact_id:ct.contact_id,close_date:rd("2025-06-01","2026-03-01"),created_date:rd("2025-01-01","2025-11-01"),last_activity_date:rd("2025-11-01","2026-03-10"),source:pick(sources)}); }
  for (let i=0;i<20;i++) { di++; const acc=pick(accounts); const rep=pick(activeReps); deals.push({deal_id:"DL"+String(di).padStart(4,"0"),deal_name:rand()>0.9?"":acc.account_name+" \u2014 "+pick(["License","Renewal","Upgrade"]),amount:rand()>0.85?"":rb(10000,70000),stage:rand()>0.9?"":pick(stages),owner_id:rand()>0.8?"":rep.id,owner_name:rand()>0.8?"":rep.name,account_id:rand()>0.85?"":acc.account_id,contact_id:rand()>0.7?"":pick(contacts).contact_id,close_date:rand()>0.8?"":rd("2025-06-01","2026-09-30"),created_date:rd("2025-01-01","2026-02-01"),last_activity_date:rand()>0.7?"":rd("2025-10-01","2026-03-10"),source:rand()>0.6?"":pick(sources)}); }
  for (let i=0;i<8;i++) { di++; const rep=pick(activeReps); deals.push({deal_id:"DL"+String(di).padStart(4,"0"),deal_name:"Unknown Corp \u2014 Deal "+(i+1),amount:rb(15000,45000),stage:pick(stages.slice(0,5)),owner_id:rep.id,owner_name:rep.name,account_id:"ACC"+rb(8000,9999),contact_id:"CT"+rb(8000,9999),close_date:rd("2026-03-01","2026-08-30"),created_date:rd("2025-09-01","2026-02-01"),last_activity_date:rd("2026-01-01","2026-03-10"),source:pick(sources)}); }
  for (let i=di;i<500;i++) { di++; const acc=pick(accounts.slice(0,120)); const ct=contacts.find(c=>c.account_id===acc.account_id)||pick(contacts); const rep=pick(activeReps); const stg=pick(stages); const cr=rd("2025-06-01","2026-02-15"); const la=stg.includes("Closed")?rd(cr,"2026-03-10"):rd("2026-01-01","2026-03-14"); deals.push({deal_id:"DL"+String(di).padStart(4,"0"),deal_name:acc.account_name+" \u2014 "+pick(["Platform License","Enterprise Plan","Annual Contract","Expansion","Renewal","Team Plan","Growth Package","Starter Plan"]),amount:rb(8000,120000),stage:stg,owner_id:rep.id,owner_name:rep.name,account_id:acc.account_id,contact_id:ct.contact_id,close_date:stg.includes("Closed")?rd(cr,"2026-03-10"):rd("2026-03-15","2026-09-30"),created_date:cr,last_activity_date:la,source:pick(sources)}); }
  return { deals: deals.slice(0,500), accounts, contacts: contacts.slice(0,300), reps };
}

// UTILITIES
function autoDetectMapping(headers, fileType) {
  const fields = SYSTEM_FIELDS[fileType] || [];
  const mapping = {};
  const normalized = headers.map(h => h.toLowerCase().trim().replace(/[\s_-]+/g, "_"));
  fields.forEach(field => {
    const aliases = COLUMN_ALIASES[field.key] || [field.key];
    mapping[field.key] = "";
    for (let i = 0; i < normalized.length; i++) { if (aliases.includes(normalized[i])) { mapping[field.key] = headers[i]; break; } }
  });
  return mapping;
}
function bigrams(str) { const s = str.toLowerCase().trim(); const set = new Set(); for (let i = 0; i < s.length - 1; i++) set.add(s.substring(i, i + 2)); return set; }
function diceCoefficient(a, b) { const sA = bigrams(a), sB = bigrams(b); if (sA.size === 0 && sB.size === 0) return 1; if (sA.size === 0 || sB.size === 0) return 0; let x = 0; sA.forEach(bg => { if (sB.has(bg)) x++; }); return (2 * x) / (sA.size + sB.size); }
function normalizeName(name) { return (name || "").toLowerCase().trim().replace(/\b(inc|corp|corporation|llc|ltd|co|company|s\.l\.|gmbh|group|solutions|systems|technologies|partners|enterprises|digital)\.?\b/gi, "").replace(/[.,\-_&+]/g, " ").replace(/\s+/g, " ").trim(); }
function getBlockKey(name) { return normalizeName(name).substring(0, 3); }
function getEmailDomain(email) { if (!email || !email.includes("@")) return ""; return email.split("@")[1].toLowerCase().trim(); }
function applyMapping(rows, mapping) { return rows.map(row => { const m = {}; Object.entries(mapping).forEach(([sf, cc]) => { m[sf] = cc && row[cc] != null ? String(row[cc]).trim() : ""; }); return m; }); }

// AUDIT ENGINE
function runCompleteness(deals, accounts, contacts) {
  const issues = [], fieldStats = {};
  const affectedDealIdxs = new Set();
  const checkFile = (rows, fields, fileLabel) => {
    fields.forEach(f => {
      const key = fileLabel + "." + f.key; let filled = 0;
      rows.forEach((row, idx) => {
        if (row[f.key] && String(row[f.key]).trim() !== "") { filled++; }
        else { if (fileLabel === "Deals" && f.critical) affectedDealIdxs.add(idx); issues.push({ type: "completeness", severity: f.critical ? "critical" : "warning", file: fileLabel, row: idx + 1, field: f.label, value: "(empty)", message: "Missing " + f.label, suggestion: "Fill in " + f.label + " for this record" }); }
      });
      fieldStats[key] = { field: f.label, file: fileLabel, total: rows.length, filled, rate: rows.length > 0 ? filled / rows.length : 1, critical: f.critical };
    });
  };
  if (deals.length) checkFile(deals, SYSTEM_FIELDS.deals, "Deals");
  if (accounts.length) checkFile(accounts, SYSTEM_FIELDS.accounts, "Accounts");
  if (contacts.length) checkFile(contacts, SYSTEM_FIELDS.contacts, "Contacts");
  let ws = 0, wt = 0;
  Object.values(fieldStats).forEach(fs => { const w = fs.critical ? 3 : 1; ws += fs.rate * w; wt += w; });
  const score = wt > 0 ? Math.round((ws / wt) * 100) : 100;
  let revenueAtRisk = 0;
  affectedDealIdxs.forEach(idx => { revenueAtRisk += dealAmount(deals[idx]); });
  return { score, issues, fieldStats, revenueAtRisk, affectedDealIdxs: [...affectedDealIdxs], name: "completeness" };
}

function runDuplicates(accounts, contacts, deals) {
  const issues = [], groups = [];
  const blocks = {};
  accounts.forEach((acc, idx) => { const name = acc.account_name || ""; if (!name) return; const key = getBlockKey(name); if (!blocks[key]) blocks[key] = []; blocks[key].push({ ...acc, _idx: idx, _norm: normalizeName(name) }); });
  const dupAccountIds = new Set();
  const visited = new Set();
  Object.values(blocks).forEach(block => {
    for (let i = 0; i < block.length; i++) {
      if (visited.has(block[i]._idx)) continue;
      const group = [block[i]];
      for (let j = i + 1; j < block.length; j++) {
        if (visited.has(block[j]._idx)) continue;
        const sim = block[i]._norm === block[j]._norm ? 1.0 : diceCoefficient(block[i]._norm, block[j]._norm);
        if (sim >= 0.80) group.push({ ...block[j], _similarity: sim });
      }
      if (group.length > 1) {
        group.forEach(g => { visited.add(g._idx); dupAccountIds.add(g.account_id); });
        groups.push(group);
        group.forEach((g, gi) => { if (gi === 0) return; issues.push({ type: "duplicates", severity: (g._similarity||1) >= 0.95 ? "critical" : "warning", file: "Accounts", row: g._idx + 1, field: "Account Name", value: g.account_name, message: 'Probable duplicate of "' + group[0].account_name + '" (' + Math.round((g._similarity||1)*100) + '% match)', suggestion: "Merge these accounts and consolidate related deals" }); });
      }
    }
  });
  const emailMap = {}, dupContactIdxs = new Set();
  contacts.forEach((ct, idx) => { const em = (ct.email||"").toLowerCase().trim(); if (!em) return; if (!emailMap[em]) emailMap[em] = []; emailMap[em].push({ ...ct, _idx: idx }); });
  Object.entries(emailMap).forEach(([em, cts]) => { if (cts.length > 1) { cts.forEach(ct => dupContactIdxs.add(ct._idx)); cts.slice(1).forEach(ct => { issues.push({ type: "duplicates", severity: "critical", file: "Contacts", row: ct._idx + 1, field: "Email", value: em, message: "Duplicate email \u2014 " + cts.length + " contacts share this address", suggestion: "Merge duplicate contact records" }); }); } });
  const totalRecords = accounts.length + contacts.length;
  const dupRate = totalRecords > 0 ? (dupAccountIds.size + dupContactIdxs.size) / totalRecords : 0;
  const score = Math.round(Math.pow(1 - Math.min(dupRate, 1), 2) * 100);
  let revenueAtRisk = 0; const affectedDealIdxs = [];
  deals.forEach((d, idx) => { if (d.account_id && dupAccountIds.has(d.account_id)) { revenueAtRisk += dealAmount(d); affectedDealIdxs.push(idx); } });
  return { score, issues, groups, revenueAtRisk, affectedDealIdxs, dupAccountIds, name: "duplicates" };
}

function runOrphans(deals, accounts, contacts, staleDays) {
  staleDays = staleDays || 90;
  const issues = [];
  const accountIds = new Set(accounts.map(a => a.account_id).filter(Boolean));
  const today = new Date("2026-03-15");
  const ownerActivity = {};
  deals.forEach(d => { const oid = (d.owner_id||"").trim(); if (!oid) return; const la = d.last_activity_date ? new Date(d.last_activity_date) : null; if (!ownerActivity[oid]) ownerActivity[oid] = { name: d.owner_name || oid, mostRecent: null, dealCount: 0 }; ownerActivity[oid].dealCount++; if (la && (!ownerActivity[oid].mostRecent || la > ownerActivity[oid].mostRecent)) ownerActivity[oid].mostRecent = la; });
  const inactiveOwners = new Set();
  const ownerInactiveThreshold = 75;
  Object.entries(ownerActivity).forEach(([oid, info]) => { if (info.mostRecent) { const ds = Math.floor((today - info.mostRecent) / 86400000); if (ds > ownerInactiveThreshold && info.dealCount >= 3) inactiveOwners.add(oid); } });
  const affectedDealIdxs = new Set();
  let revenueAtRisk = 0;
  deals.forEach((d, idx) => {
    const oid = (d.owner_id||"").trim();
    if (!oid) { affectedDealIdxs.add(idx); revenueAtRisk += dealAmount(d); issues.push({ type: "orphans", severity: "critical", file: "Deals", row: idx+1, field: "Owner ID", value: "(empty)", message: "Deal has no owner assigned", suggestion: "Assign this deal to an active rep" }); }
    else if (inactiveOwners.has(oid)) { affectedDealIdxs.add(idx); revenueAtRisk += dealAmount(d); const info = ownerActivity[oid]; const ds = Math.floor((today - info.mostRecent) / 86400000); issues.push({ type: "orphans", severity: "critical", file: "Deals", row: idx+1, field: "Owner", value: d.owner_name||oid, message: 'Owner "' + (d.owner_name||oid) + '" appears inactive \u2014 no activity in ' + ds + ' days across ' + info.dealCount + ' deals', suggestion: "Reassign to an active team member" }); }
    if (accountIds.size > 0) { const aid = (d.account_id||"").trim(); if (aid && !accountIds.has(aid)) { const wasNew = !affectedDealIdxs.has(idx); affectedDealIdxs.add(idx); if (wasNew) revenueAtRisk += dealAmount(d); issues.push({ type: "orphans", severity: "warning", file: "Deals", row: idx+1, field: "Account ID", value: aid, message: 'References account "' + aid + '" which does not exist', suggestion: "Link to correct account or create missing account" }); } }
  });
  const orphanContactIdxs = new Set();
  if (accountIds.size > 0) { contacts.forEach((ct, idx) => { const aid = (ct.account_id||"").trim(); if (aid && !accountIds.has(aid)) { orphanContactIdxs.add(idx); issues.push({ type: "orphans", severity: "warning", file: "Contacts", row: idx+1, field: "Account ID", value: aid, message: 'Contact references non-existent account "' + aid + '"', suggestion: "Link to correct account" }); } }); }
  const totalEval = deals.length + contacts.length;
  const orphanRate = totalEval > 0 ? (affectedDealIdxs.size + orphanContactIdxs.size) / totalEval : 0;
  const score = Math.round(Math.pow(1 - Math.min(orphanRate, 1), 2) * 100);
  return { score, issues, revenueAtRisk, affectedDealIdxs: [...affectedDealIdxs], inactiveOwners: [...inactiveOwners].map(oid => ownerActivity[oid]), name: "orphans" };
}

function runStale(deals, staleDays) {
  staleDays = staleDays || 90;
  const issues = [], today = new Date("2026-03-15");
  const openDeals = deals.filter(d => isOpenDeal(d.stage));
  let staleCount = 0, revenueAtRisk = 0; const affectedDealIdxs = [];
  openDeals.forEach(d => { const la = d.last_activity_date ? new Date(d.last_activity_date) : null; if (!la) return; const ds = Math.floor((today - la) / 86400000); if (ds > staleDays) { staleCount++; const didx = deals.indexOf(d); affectedDealIdxs.push(didx); revenueAtRisk += dealAmount(d); issues.push({ type: "stale", severity: ds > staleDays*2 ? "critical" : "warning", file: "Deals", row: didx+1, field: "Last Activity", value: d.last_activity_date, message: "No activity for " + ds + " days \u2014 stuck in \"" + d.stage + "\"", suggestion: ds > staleDays*2 ? "Close as lost \u2014 this deal is dead" : "Follow up or close \u2014 deal is going stale" }); } });
  const staleRate = openDeals.length > 0 ? staleCount / openDeals.length : 0;
  const score = Math.round((1 - Math.min(staleRate, 1)) * 100);
  return { score, issues, openDeals: openDeals.length, staleCount, revenueAtRisk, affectedDealIdxs, name: "stale" };
}

function runFormat(deals, accounts, contacts) {
  const issues = [];
  const phoneRegex = /^\+?[\d\s\-().]+$/;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const badDomains = ["gmial.com","gmai.com","hotmal.com","hotmial.com","yahooo.com","yaho.com","outlok.com","outloo.com"];
  const personalDomains = ["gmail.com","hotmail.com","yahoo.com","outlook.com","aol.com","icloud.com","protonmail.com"];
  const affectedDealIdxs = new Set();
  let revenueAtRisk = 0;
  const stageCounts = {};
  deals.forEach(d => { const stg = (d.stage||"").trim(); if (stg) { const norm = stg.toLowerCase().replace(/[\s\-_]+/g, " "); if (!stageCounts[norm]) stageCounts[norm] = { variants: new Set(), count: 0 }; stageCounts[norm].variants.add(stg); stageCounts[norm].count++; } });
  const stageVariants = {};
  Object.entries(stageCounts).forEach(([norm, data]) => { if (data.variants.size > 1) { const canonical = [...data.variants].sort((a,b) => b.length - a.length)[0]; data.variants.forEach(v => { if (v !== canonical) stageVariants[v] = canonical; }); } });
  deals.forEach((d, idx) => {
    const amt = d.amount; if (amt && amt !== "") { const num = parseFloat(amt); if (isNaN(num)) { affectedDealIdxs.add(idx); issues.push({ type: "format", severity: "critical", file: "Deals", row: idx+1, field: "Amount", value: amt, message: "Amount is not a valid number", suggestion: "Fix amount to be a numeric value" }); } else if (num < 0) { affectedDealIdxs.add(idx); revenueAtRisk += Math.abs(num); issues.push({ type: "format", severity: "critical", file: "Deals", row: idx+1, field: "Amount", value: String(amt), message: "Negative deal amount", suggestion: "Correct amount" }); } else if (num === 0) { affectedDealIdxs.add(idx); issues.push({ type: "format", severity: "warning", file: "Deals", row: idx+1, field: "Amount", value: "0", message: "$0 deal value", suggestion: "Update amount or mark as non-revenue deal" }); } }
    const stg = (d.stage||"").trim(); if (stageVariants[stg]) { affectedDealIdxs.add(idx); issues.push({ type: "format", severity: "warning", file: "Deals", row: idx+1, field: "Stage", value: stg, message: 'Inconsistent stage name \u2014 should be "' + stageVariants[stg] + '"', suggestion: 'Standardize to "' + stageVariants[stg] + '"' }); }
  });
  accounts.forEach((a, idx) => { if (a.phone && !phoneRegex.test(a.phone)) issues.push({ type: "format", severity: "warning", file: "Accounts", row: idx+1, field: "Phone", value: a.phone, message: "Phone contains non-numeric characters", suggestion: "Clean phone field" }); });
  contacts.forEach((c, idx) => {
    if (c.email) { if (!emailRegex.test(c.email)) { issues.push({ type: "format", severity: "warning", file: "Contacts", row: idx+1, field: "Email", value: c.email, message: "Invalid email format", suggestion: "Fix email address format" }); } else { const dom = getEmailDomain(c.email); if (badDomains.includes(dom)) { issues.push({ type: "format", severity: "critical", file: "Contacts", row: idx+1, field: "Email", value: c.email, message: 'Likely typo in email domain "' + dom + '"', suggestion: "Correct email domain" }); } else if (personalDomains.includes(dom)) { issues.push({ type: "format", severity: "warning", file: "Contacts", row: idx+1, field: "Email", value: c.email, message: "Personal email on business contact", suggestion: "Get corporate email address" }); } } }
    if (c.phone && !phoneRegex.test(c.phone)) issues.push({ type: "format", severity: "warning", file: "Contacts", row: idx+1, field: "Phone", value: c.phone, message: "Phone contains non-numeric characters", suggestion: "Clean phone field" });
  });
  const amounts = deals.map(d => parseFloat(d.amount)).filter(a => !isNaN(a) && a > 0);
  if (amounts.length > 10) { const sorted = [...amounts].sort((a,b)=>a-b); const q1 = sorted[Math.floor(sorted.length*0.25)], q3 = sorted[Math.floor(sorted.length*0.75)]; const upper = q3 + 3*(q3-q1); const median = sorted[Math.floor(sorted.length*0.5)]; deals.forEach((d,idx) => { const amt = parseFloat(d.amount); if (!isNaN(amt) && amt > upper && amt > 0) { issues.push({ type: "format", severity: "warning", file: "Deals", row: idx+1, field: "Amount", value: "$"+amt.toLocaleString(), message: "Extreme outlier \u2014 " + Math.round(amt/median) + "x the median deal", suggestion: "Verify this amount is correct" }); } }); }
  const totalRecords = deals.length + accounts.length + contacts.length;
  const affectedRows = new Set(issues.map(i => i.file + "-" + i.row)).size;
  const dirtyRate = totalRecords > 0 ? affectedRows / totalRecords : 0;
  const score = Math.round((1 - Math.min(dirtyRate, 1)) * 100);
  return { score, issues, revenueAtRisk, affectedDealIdxs: [...affectedDealIdxs], name: "format" };
}

// MASTER AUDIT + DEAL HEALTH MAP
function runAllAudits(deals, accounts, contacts, config) {
  config = config || {};
  const staleDays = config.staleDays || 90;
  const completeness = runCompleteness(deals, accounts, contacts);
  const duplicates = runDuplicates(accounts, contacts, deals);
  const orphans = runOrphans(deals, accounts, contacts, staleDays);
  const stale = runStale(deals, staleDays);
  const format = runFormat(deals, accounts, contacts);
  const audits = { completeness, duplicates, orphans, stale, format };
  const recordScore = Math.round(Object.entries(audits).reduce((sum, e) => sum + e[1].score * AUDIT_META[e[0]].weight, 0));
  const allIssues = [].concat(completeness.issues, duplicates.issues, orphans.issues, stale.issues, format.issues);
  const dealHealth = deals.map((d, idx) => {
    const amt = dealAmount(d); const problems = [];
    if (orphans.affectedDealIdxs.includes(idx)) problems.push("orphans");
    if (stale.affectedDealIdxs.includes(idx)) problems.push("stale");
    if (duplicates.affectedDealIdxs.includes(idx)) problems.push("duplicates");
    if (completeness.affectedDealIdxs.includes(idx)) problems.push("completeness");
    if (format.affectedDealIdxs.includes(idx)) problems.push("format");
    return { idx, name: d.deal_name || "Deal "+(idx+1), amount: amt, stage: d.stage, owner: d.owner_name, worst: problems[0] || null, problems };
  });
  const totalPipeline = deals.reduce((s, d) => s + dealAmount(d), 0);
  const revenueImpact = { orphans: 0, stale: 0, duplicates: 0, completeness: 0, format: 0 };
  const counted = new Set();
  ["orphans","stale","duplicates","completeness","format"].forEach(cat => {
    audits[cat].affectedDealIdxs.forEach(idx => { if (!counted.has(idx)) { counted.add(idx); revenueImpact[cat] += dealAmount(deals[idx]); } });
  });
  const totalAtRisk = Object.values(revenueImpact).reduce((s, v) => s + v, 0);
  const revenueScore = totalPipeline > 0 ? Math.round((1 - totalAtRisk / totalPipeline) * 100) : 100;
  const globalScore = Math.round(recordScore * 0.6 + revenueScore * 0.4);
  const narrative = generateNarrative(audits, revenueImpact, totalPipeline, totalAtRisk);
  return { globalScore, audits, allIssues, dealHealth, totalPipeline, revenueImpact, totalAtRisk, narrative };
}

function generateNarrative(audits, revenueImpact, totalPipeline, totalAtRisk) {
  const lines = [];
  const pct = totalPipeline > 0 ? Math.round((totalAtRisk / totalPipeline) * 100) : 0;
  lines.push(fmtD(totalAtRisk) + " of your " + fmtD(totalPipeline) + " pipeline (" + pct + "%) is at risk due to data quality issues.");
  if (audits.orphans.inactiveOwners && audits.orphans.inactiveOwners.length > 0) {
    const biggest = audits.orphans.inactiveOwners.sort((a, b) => b.dealCount - a.dealCount)[0];
    lines.push(biggest.name + " appears inactive \u2014 " + biggest.dealCount + " deals worth " + fmtD(revenueImpact.orphans) + " have no one working them.");
  } else if (revenueImpact.orphans > 0) { lines.push(fmtD(revenueImpact.orphans) + " in pipeline has no valid owner or references missing accounts."); }
  if (audits.stale.staleCount > 0) { lines.push(audits.stale.staleCount + " deals have gone dark \u2014 " + fmtD(revenueImpact.stale) + " sitting in pipeline with no recent activity."); }
  if (audits.duplicates.groups.length > 0) {
    const bg = audits.duplicates.groups.sort((a, b) => b.length - a.length)[0];
    const variants = bg.slice(0,3).map(g => '"' + g.account_name + '"').join(", ");
    lines.push(audits.duplicates.groups.length + " duplicate account clusters found \u2014 e.g. " + variants + " are the same company, inflating pipeline by " + fmtD(revenueImpact.duplicates) + ".");
  }
  return lines;
}

// STYLES
const font = "'DM Sans', system-ui, sans-serif";
const mono = "'DM Mono', 'SF Mono', monospace";
const S = {
  app: { background: BG, color: TEXT, fontFamily: font, minHeight: "100vh" },
  container: { maxWidth: 1200, margin: "0 auto", padding: "24px 28px" },
  header: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 32, paddingBottom: 20, borderBottom: "1px solid " + CARD_BORDER },
  logo: { display: "flex", alignItems: "center", gap: 12 },
  logoIcon: { width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg, " + ACCENT + ", " + ACCENT + "88)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 700 },
  logoText: { fontSize: 20, fontWeight: 700, letterSpacing: "-0.02em" },
  logoSub: { fontSize: 12, color: TEXT_DIM, fontFamily: mono, marginTop: 2 },
  nav: { display: "flex", gap: 4, background: CARD, borderRadius: 10, padding: 4, border: "1px solid " + CARD_BORDER },
  navBtn: function(active) { return { padding: "8px 18px", borderRadius: 8, border: "none", background: active ? ACCENT : "transparent", color: active ? BG : TEXT_DIM, fontFamily: font, fontSize: 13, fontWeight: active ? 600 : 400, cursor: "pointer", transition: "all 0.2s" }; },
  card: { background: CARD, border: "1px solid " + CARD_BORDER, borderRadius: 14, padding: 24, marginBottom: 16 },
  sectionTitle: { fontSize: 13, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.08em", color: TEXT_DIM, marginBottom: 16 },
  btn: function(v) { v = v || "primary"; return { padding: v === "sm" ? "6px 14px" : "12px 28px", borderRadius: 10, border: v === "ghost" ? "1px solid " + CARD_BORDER : "none", background: v === "primary" ? ACCENT : v === "ghost" ? "transparent" : ACCENT + "15", color: v === "primary" ? BG : v === "ghost" ? TEXT_DIM : ACCENT, fontFamily: font, fontSize: v === "sm" ? 12 : 14, fontWeight: 600, cursor: "pointer", transition: "all 0.2s", display: "inline-flex", alignItems: "center", gap: 8 }; },
  badge: function(color) { return { display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 10px", borderRadius: 6, background: color === RED ? RED_DIM : color === AMBER ? AMBER_DIM : ACCENT_DIM, color: color, fontSize: 11, fontWeight: 600, fontFamily: mono }; },
  th: { padding: "10px 14px", textAlign: "left", fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.06em", color: TEXT_DIM, borderBottom: "1px solid " + CARD_BORDER, fontFamily: mono },
  td: { padding: "10px 14px", fontSize: 13, color: TEXT_MID, borderBottom: "1px solid " + CARD_BORDER + "11" },
};

// COMPONENTS
function ScoreRing(props) {
  var score = props.score, size = props.size || 160, stroke = props.stroke || 10, label = props.label;
  var r = (size - stroke) / 2, circ = 2 * Math.PI * r, offset = circ * (1 - score / 100);
  var color = score >= 80 ? ACCENT : score >= 50 ? AMBER : RED;
  return React.createElement("div", { style: { textAlign: "center" } },
    React.createElement("svg", { width: size, height: size, style: { transform: "rotate(-90deg)" } },
      React.createElement("circle", { cx: size/2, cy: size/2, r: r, fill: "none", stroke: CARD_BORDER, strokeWidth: stroke }),
      React.createElement("circle", { cx: size/2, cy: size/2, r: r, fill: "none", stroke: color, strokeWidth: stroke, strokeDasharray: circ, strokeDashoffset: offset, strokeLinecap: "round", style: { transition: "stroke-dashoffset 1.2s ease-out" } })
    ),
    React.createElement("div", { style: { marginTop: -size/2 - 28, position: "relative" } },
      React.createElement("div", { style: { fontSize: size * 0.28, fontWeight: 700, color: color, fontFamily: mono } }, score),
      React.createElement("div", { style: { fontSize: 11, color: TEXT_DIM, marginTop: 2 } }, label || "Health Score")
    ),
    React.createElement("div", { style: { height: size * 0.22 } })
  );
}

function DealHealthGrid(props) {
  var dealHealth = props.dealHealth;
  var _h = useState(null), hovered = _h[0], setHovered = _h[1];
  var _tp = useState({ x: 0, y: 0 }), tooltipPos = _tp[0], setTooltipPos = _tp[1];
  var gridRef = useRef(null);
  var colorMap = { orphans: "#ef4444", stale: "#a78bfa", duplicates: "#f5a623", completeness: "#38bdf8", format: "#00d4aa" };
  var sorted = useMemo(function() {
    var pri = { orphans: 0, stale: 1, duplicates: 2, completeness: 3, format: 4 };
    return dealHealth.slice().sort(function(a, b) {
      if (a.worst && !b.worst) return -1; if (!a.worst && b.worst) return 1;
      if (a.worst && b.worst) { var pa = pri[a.worst]||5, pb = pri[b.worst]||5; if (pa !== pb) return pa - pb; }
      return b.amount - a.amount;
    });
  }, [dealHealth]);
  var CELL = 14, GAP = 2;
  var cols = Math.ceil(Math.sqrt(sorted.length * 1.6));
  var rows = Math.ceil(sorted.length / cols);
  var w = cols * (CELL + GAP), h = rows * (CELL + GAP);
  var sickCount = sorted.filter(function(d) { return d.worst; }).length;
  var sickPct = sorted.length > 0 ? Math.round((sickCount / sorted.length) * 100) : 0;

  var handleMouse = function(e, deal) {
    if (!gridRef.current) return;
    var rect = gridRef.current.getBoundingClientRect();
    setTooltipPos({ x: e.clientX - rect.left, y: e.clientY - rect.top - 70 });
    setHovered(deal);
  };

  var legend = Object.entries(colorMap).map(function(e) {
    return React.createElement("div", { key: e[0], style: { display: "flex", alignItems: "center", gap: 5 } },
      React.createElement("div", { style: { width: 10, height: 10, borderRadius: 2, background: e[1] } }),
      React.createElement("span", { style: { fontSize: 11, color: TEXT_DIM } }, AUDIT_META[e[0]] ? AUDIT_META[e[0]].name : e[0])
    );
  });
  legend.push(React.createElement("div", { key: "healthy", style: { display: "flex", alignItems: "center", gap: 5 } },
    React.createElement("div", { style: { width: 10, height: 10, borderRadius: 2, background: "#1a1d27" } }),
    React.createElement("span", { style: { fontSize: 11, color: TEXT_DIM } }, "Healthy")
  ));

  var rects = sorted.map(function(deal, i) {
    var col = i % cols, row = Math.floor(i / cols);
    var x = col * (CELL + GAP), y = row * (CELL + GAP);
    var fill = deal.worst ? colorMap[deal.worst] : "#1a1d27";
    var opacity = deal.worst ? (deal.amount > 50000 ? 1 : deal.amount > 20000 ? 0.75 : 0.5) : 0.4;
    return React.createElement("rect", { key: i, x: x, y: y, width: CELL, height: CELL, rx: 2, fill: fill, opacity: opacity, style: { cursor: "pointer", transition: "opacity 0.15s" }, onMouseEnter: function(e) { handleMouse(e, deal); }, onMouseMove: function(e) { handleMouse(e, deal); }, onMouseLeave: function() { setHovered(null); } });
  });

  var tooltip = null;
  if (hovered) {
    var problemBadges = hovered.problems.map(function(p) {
      return React.createElement("span", { key: p, style: Object.assign({}, S.badge(colorMap[p] || TEXT_DIM), { fontSize: 10, padding: "2px 7px" }) }, AUDIT_META[p] ? AUDIT_META[p].name : p);
    });
    tooltip = React.createElement("div", { style: { position: "absolute", left: tooltipPos.x, top: tooltipPos.y, background: "#1a1d27", border: "1px solid " + CARD_BORDER, borderRadius: 8, padding: "10px 14px", pointerEvents: "none", zIndex: 10, minWidth: 200, boxShadow: "0 8px 32px rgba(0,0,0,0.5)" } },
      React.createElement("div", { style: { fontSize: 13, fontWeight: 600, marginBottom: 4, maxWidth: 240, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, hovered.name),
      React.createElement("div", { style: { fontSize: 12, color: TEXT_DIM } }, fmtD(hovered.amount) + " \u00B7 " + (hovered.stage || "No stage") + " \u00B7 " + (hovered.owner || "No owner")),
      hovered.problems.length > 0
        ? React.createElement("div", { style: { marginTop: 6, display: "flex", gap: 4, flexWrap: "wrap" } }, problemBadges)
        : React.createElement("div", { style: { marginTop: 4, fontSize: 11, color: ACCENT } }, "\u2713 Clean record")
    );
  }

  return React.createElement("div", { style: S.card },
    React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20 } },
      React.createElement("div", null,
        React.createElement("div", { style: { fontSize: 16, fontWeight: 700, marginBottom: 4 } }, "CRM Radiograph"),
        React.createElement("div", { style: { fontSize: 13, color: TEXT_DIM } }, "Each cell is a deal. ", React.createElement("span", { style: { color: TEXT } }, sickPct + "% of your deals"), " have at least one data quality issue.")
      ),
      React.createElement("div", { style: { display: "flex", gap: 12, flexWrap: "wrap" } }, legend)
    ),
    React.createElement("div", { ref: gridRef, style: { position: "relative", overflow: "hidden", padding: "8px 0" } },
      React.createElement("svg", { width: w, height: h, style: { display: "block", margin: "0 auto" } }, rects),
      tooltip
    )
  );
}

function RevenueAtRisk(props) {
  var revenueImpact = props.revenueImpact, totalPipeline = props.totalPipeline, totalAtRisk = props.totalAtRisk;
  var cats = Object.entries(revenueImpact).filter(function(e) { return e[1] > 0; }).sort(function(a, b) { return b[1] - a[1]; });
  var colorMap = { orphans: "#ef4444", stale: "#a78bfa", duplicates: "#f5a623", completeness: "#38bdf8", format: "#00d4aa" };
  var riskPct = totalPipeline > 0 ? Math.round((totalAtRisk / totalPipeline) * 100) : 0;

  var bars = cats.map(function(e) { return React.createElement("div", { key: e[0], style: { width: (e[1]/totalPipeline*100)+"%", height: "100%", background: colorMap[e[0]], transition: "width 0.8s ease", minWidth: e[1] > 0 ? 3 : 0 }, title: (AUDIT_META[e[0]]?AUDIT_META[e[0]].name:e[0]) + ": " + fmtD(e[1]) }); });
  bars.push(React.createElement("div", { key: "clean", style: { flex: 1, height: "100%", background: ACCENT + "15" } }));

  var breakdown = cats.map(function(e) {
    var pct = totalPipeline > 0 ? ((e[1]/totalPipeline)*100).toFixed(1) : "0";
    return React.createElement("div", { key: e[0], style: { display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", background: BG, borderRadius: 8 } },
      React.createElement("div", { style: { width: 4, height: 28, borderRadius: 2, background: colorMap[e[0]] } }),
      React.createElement("div", { style: { flex: 1 } },
        React.createElement("div", { style: { fontSize: 12, color: TEXT_MID } }, AUDIT_META[e[0]] ? AUDIT_META[e[0]].name : e[0]),
        React.createElement("div", { style: { fontSize: 15, fontWeight: 700, fontFamily: mono, color: colorMap[e[0]] } }, fmtD(e[1]))
      ),
      React.createElement("div", { style: { fontSize: 11, color: TEXT_DIM, fontFamily: mono } }, pct + "%")
    );
  });

  return React.createElement("div", { style: S.card },
    React.createElement("div", { style: { display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 16 } },
      React.createElement("div", { style: { fontSize: 13, fontWeight: 600, color: TEXT_DIM, textTransform: "uppercase", letterSpacing: "0.06em" } }, "Revenue at Risk"),
      React.createElement("div", { style: { textAlign: "right" } },
        React.createElement("span", { style: { fontSize: 32, fontWeight: 700, fontFamily: mono, color: RED } }, fmtD(totalAtRisk)),
        React.createElement("span", { style: { fontSize: 14, color: TEXT_DIM, marginLeft: 8 } }, "of " + fmtD(totalPipeline) + " (" + riskPct + "%)")
      )
    ),
    React.createElement("div", { style: { height: 32, borderRadius: 8, overflow: "hidden", display: "flex", marginBottom: 16, background: ACCENT + "15" } }, bars),
    React.createElement("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 8 } }, breakdown)
  );
}

function ExecutiveSummary(props) {
  var narrative = props.narrative;
  var paragraphs = narrative.map(function(line, i) {
    return React.createElement("p", { key: i, style: { fontSize: 14, lineHeight: 1.65, color: i === 0 ? TEXT : TEXT_MID, marginBottom: i < narrative.length - 1 ? 10 : 0, fontWeight: i === 0 ? 600 : 400 } }, line);
  });
  return React.createElement("div", { style: Object.assign({}, S.card, { borderColor: RED + "33", background: "linear-gradient(135deg, " + RED + "06, transparent)" }) },
    React.createElement("div", { style: { fontSize: 13, fontWeight: 600, color: RED, textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: 12 } }, "Executive Summary"),
    paragraphs
  );
}


// SHARED COMPONENTS
function FileDropZone(props) {
  var label = props.label, fileType = props.fileType, onFile = props.onFile, file = props.file, columns = props.columns;
  var inputRef = useRef(null);
  var _d = useState(false), dragging = _d[0], setDragging = _d[1];
  var handleFile = function(f) { Papa.parse(f, { header: true, skipEmptyLines: true, complete: function(result) { onFile(fileType, result.data, result.meta.fields || []); } }); };
  return React.createElement('div', {
    onDragOver: function(e) { e.preventDefault(); setDragging(true); },
    onDragLeave: function() { setDragging(false); },
    onDrop: function(e) { e.preventDefault(); setDragging(false); if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]); },
    onClick: function() { if (inputRef.current) inputRef.current.click(); },
    style: Object.assign({}, S.card, { cursor: 'pointer', textAlign: 'center', padding: '36px 24px', borderColor: file ? ACCENT : dragging ? ACCENT+'88' : CARD_BORDER, borderStyle: file ? 'solid' : 'dashed', background: file ? ACCENT+'08' : dragging ? ACCENT+'06' : CARD })
  },
    React.createElement('input', { ref: inputRef, type: 'file', accept: '.csv', style: { display: 'none' }, onChange: function(e) { if (e.target.files[0]) handleFile(e.target.files[0]); } }),
    React.createElement('div', { style: { fontSize: 28, marginBottom: 8, opacity: 0.6 } }, file ? '✓' : '↑'),
    React.createElement('div', { style: { fontSize: 15, fontWeight: 600, marginBottom: 4 } }, label),
    file
      ? React.createElement('div', { style: { fontSize: 12, color: ACCENT, fontFamily: mono } }, file.length + ' rows · ' + columns.length + ' columns')
      : React.createElement('div', { style: { fontSize: 12, color: TEXT_DIM } }, 'Drop CSV or click to upload')
  );
}

function ColumnMapper(props) {
  var fileType = props.fileType, columns = props.columns, mapping = props.mapping, onMappingChange = props.onMappingChange, onConfirm = props.onConfirm;
  var fields = SYSTEM_FIELDS[fileType] || [];
  var gridItems = [];
  gridItems.push(React.createElement('div', { key: 'h1', style: { fontSize: 11, fontWeight: 600, color: TEXT_DIM, textTransform: 'uppercase', fontFamily: mono } }, 'System Field'));
  gridItems.push(React.createElement('div', { key: 'h2' }));
  gridItems.push(React.createElement('div', { key: 'h3', style: { fontSize: 11, fontWeight: 600, color: TEXT_DIM, textTransform: 'uppercase', fontFamily: mono } }, 'Your CSV Column'));
  fields.forEach(function(f) {
    gridItems.push(React.createElement('div', { key: 'l-'+f.key, style: { fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 } }, f.label, f.critical ? React.createElement('span', { style: Object.assign({}, S.badge(ACCENT), { fontSize: 9, padding: '1px 6px' }) }, 'REQ') : null));
    gridItems.push(React.createElement('div', { key: 'a-'+f.key, style: { color: TEXT_DIM, textAlign: 'center', fontSize: 16 } }, '→'));
    var options = [React.createElement('option', { key: '_none', value: '' }, '— Not mapped —')];
    columns.forEach(function(col) { options.push(React.createElement('option', { key: col, value: col }, col)); });
    gridItems.push(React.createElement('select', { key: 's-'+f.key, value: mapping[f.key] || '', onChange: function(e) { onMappingChange(f.key, e.target.value); }, style: { padding: '8px 12px', borderRadius: 8, border: '1px solid '+CARD_BORDER, background: CARD, color: mapping[f.key] ? TEXT : TEXT_DIM, fontFamily: font, fontSize: 13, cursor: 'pointer', outline: 'none' } }, options));
  });
  return React.createElement('div', { style: S.card },
    React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 } },
      React.createElement('div', null,
        React.createElement('div', { style: { fontSize: 15, fontWeight: 600 } }, 'Map columns — ' + fileType.charAt(0).toUpperCase() + fileType.slice(1)),
        React.createElement('div', { style: { fontSize: 12, color: TEXT_DIM, marginTop: 2 } }, 'Confirm how your CSV columns map to system fields')
      ),
      React.createElement('button', { style: S.btn('primary'), onClick: onConfirm }, 'Confirm Mapping')
    ),
    React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '1fr 40px 1fr', gap: '10px 12px', alignItems: 'center' } }, gridItems)
  );
}

function AuditCard(props) {
  var auditKey = props.auditKey, audit = props.audit, expanded = props.expanded, onToggle = props.onToggle;
  var meta = AUDIT_META[auditKey];
  var color = audit.score >= 80 ? ACCENT : audit.score >= 50 ? AMBER : RED;
  var criticals = audit.issues.filter(function(i) { return i.severity === 'critical'; }).length;
  var warnings = audit.issues.filter(function(i) { return i.severity === 'warning'; }).length;

  var expandedContent = null;
  if (expanded) {
    var inner = null;
    if (auditKey === 'completeness' && audit.fieldStats) {
      var items = Object.values(audit.fieldStats).map(function(fs, i) {
        return React.createElement('div', { key: i, style: { display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px', background: BG, borderRadius: 8 } },
          React.createElement('div', { style: { flex: 1 } },
            React.createElement('div', { style: { fontSize: 12, color: TEXT_MID } }, fs.file + ' · ' + fs.field),
            React.createElement('div', { style: { height: 4, borderRadius: 2, background: CARD_BORDER, marginTop: 4 } },
              React.createElement('div', { style: { height: '100%', borderRadius: 2, width: (fs.rate*100)+'%', background: fs.rate > 0.9 ? ACCENT : fs.rate > 0.7 ? AMBER : RED, transition: 'width 0.8s ease' } })
            )
          ),
          React.createElement('div', { style: { fontSize: 13, fontWeight: 600, fontFamily: mono, color: fs.rate > 0.9 ? ACCENT : fs.rate > 0.7 ? AMBER : RED } }, Math.round(fs.rate*100)+'%')
        );
      });
      inner = React.createElement('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 } }, items);
    } else if (audit.issues.length > 0) {
      var rows = audit.issues.slice(0, 50).map(function(issue, i) {
        return React.createElement('tr', { key: i },
          React.createElement('td', { style: S.td }, React.createElement('span', { style: { fontFamily: mono, fontSize: 11 } }, issue.file)),
          React.createElement('td', { style: S.td }, React.createElement('span', { style: { fontFamily: mono } }, issue.row)),
          React.createElement('td', { style: S.td }, issue.field),
          React.createElement('td', { style: Object.assign({}, S.td, { color: TEXT, maxWidth: 320 }) }, issue.message),
          React.createElement('td', { style: S.td }, React.createElement('span', { style: S.badge(issue.severity === 'critical' ? RED : AMBER) }, issue.severity))
        );
      });
      inner = React.createElement('div', { style: { maxHeight: 300, overflowY: 'auto' } },
        React.createElement('table', { style: { width: '100%', borderCollapse: 'separate', borderSpacing: 0 } },
          React.createElement('thead', null, React.createElement('tr', null,
            React.createElement('th', { style: S.th }, 'File'), React.createElement('th', { style: S.th }, 'Row'), React.createElement('th', { style: S.th }, 'Field'), React.createElement('th', { style: S.th }, 'Issue'), React.createElement('th', { style: S.th }, 'Severity'))),
          React.createElement('tbody', null, rows)
        ),
        audit.issues.length > 50 ? React.createElement('div', { style: { textAlign: 'center', padding: 12, color: TEXT_DIM, fontSize: 12 } }, 'Showing 50 of ' + audit.issues.length + ' — see Issue Explorer for full list') : null
      );
    } else {
      inner = React.createElement('div', { style: { color: ACCENT, fontSize: 13, padding: 12 } }, '✓ No issues found');
    }
    expandedContent = React.createElement('div', { style: { marginTop: 20, paddingTop: 16, borderTop: '1px solid ' + CARD_BORDER } }, inner);
  }

  return React.createElement('div', { style: Object.assign({}, S.card, { cursor: 'pointer', borderColor: expanded ? color+'44' : CARD_BORDER }), onClick: onToggle },
    React.createElement('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
      React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 14 } },
        React.createElement('div', { style: { width: 44, height: 44, borderRadius: 12, background: color+'15', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, color: color } }, meta.icon),
        React.createElement('div', null,
          React.createElement('div', { style: { fontSize: 15, fontWeight: 600 } }, meta.name),
          React.createElement('div', { style: { fontSize: 12, color: TEXT_DIM, marginTop: 2 } }, meta.desc, audit.revenueAtRisk > 0 ? React.createElement('span', { style: { color: color, marginLeft: 8, fontFamily: mono, fontWeight: 600 } }, '· ' + fmtD(audit.revenueAtRisk) + ' at risk') : null)
        )
      ),
      React.createElement('div', { style: { display: 'flex', alignItems: 'center', gap: 16 } },
        criticals > 0 ? React.createElement('span', { style: S.badge(RED) }, criticals + ' critical') : null,
        warnings > 0 ? React.createElement('span', { style: S.badge(AMBER) }, warnings + ' warning') : null,
        React.createElement('div', { style: { textAlign: 'right' } },
          React.createElement('div', { style: { fontSize: 28, fontWeight: 700, color: color, fontFamily: mono, lineHeight: 1 } }, audit.score),
          React.createElement('div', { style: { fontSize: 10, color: TEXT_DIM, fontFamily: mono } }, '/100')
        ),
        React.createElement('div', { style: { color: TEXT_DIM, fontSize: 18, transform: expanded ? 'rotate(180deg)' : 'rotate(0)', transition: 'transform 0.2s' } }, '▾')
      )
    ),
    expandedContent
  );
}


// VIEWS
function UploadView(props) {
  var onRunAudit = props.onRunAudit;
  var _f = useState({ deals: null, accounts: null, contacts: null }), files = _f[0], setFiles = _f[1];
  var _c = useState({ deals: [], accounts: [], contacts: [] }), columns = _c[0], setColumns = _c[1];
  var _m = useState({ deals: {}, accounts: {}, contacts: {} }), mappings = _m[0], setMappings = _m[1];
  var _ms = useState(null), mappingStep = _ms[0], setMappingStep = _ms[1];
  var _cf = useState({ deals: false, accounts: false, contacts: false }), confirmed = _cf[0], setConfirmed = _cf[1];
  var _sd = useState(90), staleDays = _sd[0], setStaleDays = _sd[1];
  var _l = useState(false), loading = _l[0], setLoading = _l[1];

  var handleFile = function(type, data, cols) {
    setFiles(function(f) { var n = Object.assign({}, f); n[type] = data; return n; });
    setColumns(function(c) { var n = Object.assign({}, c); n[type] = cols; return n; });
    setMappings(function(m) { var n = Object.assign({}, m); n[type] = autoDetectMapping(cols, type); return n; });
    setMappingStep(type);
    setConfirmed(function(c) { var n = Object.assign({}, c); n[type] = false; return n; });
  };
  var handleMappingChange = function(field, value) {
    setMappings(function(m) { var n = Object.assign({}, m); n[mappingStep] = Object.assign({}, n[mappingStep]); n[mappingStep][field] = value; return n; });
  };
  var handleConfirmMapping = function() {
    setConfirmed(function(c) { var n = Object.assign({}, c); n[mappingStep] = true; return n; });
    var types = ["deals","accounts","contacts"];
    setMappingStep(types.find(function(t) { return files[t] && !confirmed[t] && t !== mappingStep; }) || null);
  };
  var loadDemo = function() {
    setLoading(true);
    setTimeout(function() {
      var demo = generateDemoData();
      var dC = Object.keys(demo.deals[0]), aC = Object.keys(demo.accounts[0]), cC = Object.keys(demo.contacts[0]);
      setFiles({ deals: demo.deals, accounts: demo.accounts, contacts: demo.contacts });
      setColumns({ deals: dC, accounts: aC, contacts: cC });
      setMappings({ deals: autoDetectMapping(dC, "deals"), accounts: autoDetectMapping(aC, "accounts"), contacts: autoDetectMapping(cC, "contacts") });
      setConfirmed({ deals: true, accounts: true, contacts: true });
      setMappingStep(null);
      setLoading(false);
    }, 300);
  };
  var canRun = files.deals && confirmed.deals;
  var handleRun = function() {
    var mapped = { deals: applyMapping(files.deals, mappings.deals), accounts: files.accounts ? applyMapping(files.accounts, mappings.accounts) : [], contacts: files.contacts ? applyMapping(files.contacts, mappings.contacts) : [] };
    onRunAudit(mapped, { staleDays: staleDays });
  };

  var staleButtons = [60,90,120].map(function(d) {
    return React.createElement("button", { key: d, style: Object.assign({}, S.btn(staleDays === d ? "primary" : "ghost"), { padding: "6px 14px", fontSize: 12 }), onClick: function() { setStaleDays(d); } }, d+"d");
  });

  var confirmBadges = Object.entries(confirmed).map(function(e) {
    var type = e[0], isConf = e[1];
    if (!files[type]) return null;
    return React.createElement("div", { key: type, style: Object.assign({}, S.badge(isConf ? ACCENT : AMBER), { padding: "6px 14px", fontSize: 12, cursor: "pointer" }), onClick: function() { setMappingStep(type); setConfirmed(function(c) { var n = Object.assign({}, c); n[type] = false; return n; }); } }, (isConf ? "✓" : "○") + " " + type.charAt(0).toUpperCase() + type.slice(1) + " " + (isConf ? "mapped" : "needs mapping"));
  });

  return React.createElement("div", null,
    React.createElement("div", { style: Object.assign({}, S.card, { display: "flex", alignItems: "center", justifyContent: "space-between", background: "linear-gradient(135deg, "+ACCENT+"08, "+ACCENT+"04)", borderColor: ACCENT+"33" }) },
      React.createElement("div", null,
        React.createElement("div", { style: { fontSize: 15, fontWeight: 600 } }, "Try with demo data"),
        React.createElement("div", { style: { fontSize: 13, color: TEXT_DIM, marginTop: 2 } }, "TechFlow SaaS — 500 deals, 150 accounts, 300 contacts with realistic CRM issues")
      ),
      React.createElement("button", { style: S.btn("primary"), onClick: loadDemo, disabled: loading }, loading ? "Loading..." : "Load Demo Data")
    ),
    React.createElement("div", { style: Object.assign({}, S.sectionTitle, { marginTop: 24 }) }, "Upload your CRM data"),
    React.createElement("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 16, marginBottom: 24 } },
      React.createElement(FileDropZone, { label: "Deals (required)", fileType: "deals", onFile: handleFile, file: files.deals, columns: columns.deals }),
      React.createElement(FileDropZone, { label: "Accounts (optional)", fileType: "accounts", onFile: handleFile, file: files.accounts, columns: columns.accounts }),
      React.createElement(FileDropZone, { label: "Contacts (optional)", fileType: "contacts", onFile: handleFile, file: files.contacts, columns: columns.contacts })
    ),
    mappingStep && files[mappingStep] && !confirmed[mappingStep] ? React.createElement(ColumnMapper, { fileType: mappingStep, columns: columns[mappingStep], mapping: mappings[mappingStep], onMappingChange: handleMappingChange, onConfirm: handleConfirmMapping }) : null,
    Object.entries(confirmed).some(function(e) { return e[1]; }) ? React.createElement("div", { style: { display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" } }, confirmBadges) : null,
    canRun ? React.createElement("div", { style: Object.assign({}, S.card, { display: "flex", alignItems: "center", justifyContent: "space-between" }) },
      React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 20 } },
        React.createElement("div", null,
          React.createElement("div", { style: { fontSize: 13, fontWeight: 500 } }, "Stale threshold"),
          React.createElement("div", { style: { fontSize: 11, color: TEXT_DIM } }, "Days without activity to flag a deal")
        ),
        React.createElement("div", { style: { display: "flex", alignItems: "center", gap: 8 } }, staleButtons)
      ),
      React.createElement("button", { style: Object.assign({}, S.btn("primary"), { fontSize: 16, padding: "14px 36px" }), onClick: handleRun }, "Run Audit →")
    ) : null
  );
}


function ReportView(props) {
  var results = props.results, onViewIssues = props.onViewIssues;
  var _ea = useState(null), expandedAudit = _ea[0], setExpandedAudit = _ea[1];
  var globalScore = results.globalScore, audits = results.audits, dealHealth = results.dealHealth;
  var totalPipeline = results.totalPipeline, revenueImpact = results.revenueImpact, totalAtRisk = results.totalAtRisk, narrative = results.narrative;
  var statusLabel = globalScore >= 80 ? 'Healthy' : globalScore >= 50 ? 'Needs Work' : 'Critical';
  var statusColor = globalScore >= 80 ? ACCENT : globalScore >= 50 ? AMBER : RED;
  var sorted = Object.entries(audits).sort(function(a, b) { return a[1].score - b[1].score; });

  var auditCards = sorted.map(function(e) {
    var key = e[0], audit = e[1];
    return React.createElement(AuditCard, { key: key, auditKey: key, audit: audit, expanded: expandedAudit === key, onToggle: function() { setExpandedAudit(expandedAudit === key ? null : key); } });
  });

  return React.createElement('div', null,
    React.createElement('div', { style: { display: 'grid', gridTemplateColumns: '200px 1fr', gap: 24, marginBottom: 16 } },
      React.createElement('div', { style: Object.assign({}, S.card, { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '28px 20px' }) },
        React.createElement(ScoreRing, { score: globalScore, size: 150 }),
        React.createElement('div', { style: { marginTop: 8, fontSize: 14, fontWeight: 700, color: statusColor } }, statusLabel)
      ),
      React.createElement(ExecutiveSummary, { narrative: narrative })
    ),
    React.createElement(RevenueAtRisk, { revenueImpact: revenueImpact, totalPipeline: totalPipeline, totalAtRisk: totalAtRisk }),
    React.createElement(DealHealthGrid, { dealHealth: dealHealth, totalPipeline: totalPipeline, totalAtRisk: totalAtRisk }),
    React.createElement('div', { style: Object.assign({}, S.sectionTitle, { marginTop: 8 }) }, 'Audit Breakdown'),
    auditCards,
    React.createElement('div', { style: { textAlign: 'center', marginTop: 20 } },
      React.createElement('button', { style: S.btn('primary'), onClick: onViewIssues }, 'Explore All Issues →')
    )
  );
}

function ExplorerView(props) {
  var allIssues = props.results.allIssues;
  var _ft = useState('all'), filterType = _ft[0], setFilterType = _ft[1];
  var _fs = useState('all'), filterSeverity = _fs[0], setFilterSeverity = _fs[1];
  var _ff = useState('all'), filterFile = _ff[0], setFilterFile = _ff[1];
  var _st = useState(''), searchText = _st[0], setSearchText = _st[1];
  var _p = useState(0), page = _p[0], setPage = _p[1];
  var perPage = 50;

  var filtered = useMemo(function() {
    return allIssues.filter(function(issue) {
      if (filterType !== 'all' && issue.type !== filterType) return false;
      if (filterSeverity !== 'all' && issue.severity !== filterSeverity) return false;
      if (filterFile !== 'all' && issue.file !== filterFile) return false;
      if (searchText) { var s = searchText.toLowerCase(); return (issue.message||'').toLowerCase().includes(s) || (issue.field||'').toLowerCase().includes(s) || (issue.value||'').toLowerCase().includes(s); }
      return true;
    });
  }, [allIssues, filterType, filterSeverity, filterFile, searchText]);

  var paged = filtered.slice(page * perPage, (page + 1) * perPage);
  var totalPages = Math.ceil(filtered.length / perPage);
  var handleExport = function() {
    var csv = Papa.unparse(filtered.map(function(i) { return { Type: i.type, Severity: i.severity, File: i.file, Row: i.row, Field: i.field, Value: i.value, Issue: i.message, Suggestion: i.suggestion }; }));
    var blob = new Blob([csv], { type: 'text/csv' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a'); a.href = url; a.download = 'crm_audit_issues.csv'; a.click();
    URL.revokeObjectURL(url);
  };
  var sel = { padding: '7px 12px', borderRadius: 8, border: '1px solid '+CARD_BORDER, background: CARD, color: TEXT, fontFamily: font, fontSize: 12, cursor: 'pointer', outline: 'none' };

  var typeOptions = [React.createElement('option', { key: 'all', value: 'all' }, 'All types')];
  Object.keys(AUDIT_META).forEach(function(k) { typeOptions.push(React.createElement('option', { key: k, value: k }, AUDIT_META[k].name)); });

  var tableRows = paged.map(function(issue, i) {
    return React.createElement('tr', { key: i, style: { background: i % 2 === 0 ? 'transparent' : BG+'44' } },
      React.createElement('td', { style: S.td }, React.createElement('span', { style: Object.assign({}, S.badge(AUDIT_COLORS[issue.type] || TEXT_DIM), { fontSize: 10 }) }, AUDIT_META[issue.type] ? AUDIT_META[issue.type].name : issue.type)),
      React.createElement('td', { style: S.td }, React.createElement('span', { style: S.badge(issue.severity === 'critical' ? RED : AMBER) }, issue.severity)),
      React.createElement('td', { style: Object.assign({}, S.td, { fontFamily: mono, fontSize: 11 }) }, issue.file),
      React.createElement('td', { style: Object.assign({}, S.td, { fontFamily: mono }) }, issue.row),
      React.createElement('td', { style: S.td }, issue.field),
      React.createElement('td', { style: Object.assign({}, S.td, { maxWidth: 150, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: mono, fontSize: 11 }) }, issue.value),
      React.createElement('td', { style: Object.assign({}, S.td, { color: TEXT, maxWidth: 260 }) }, issue.message),
      React.createElement('td', { style: Object.assign({}, S.td, { color: TEXT_DIM, maxWidth: 220, fontSize: 12 }) }, issue.suggestion)
    );
  });

  return React.createElement('div', null,
    React.createElement('div', { style: Object.assign({}, S.card, { display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }) },
      React.createElement('input', { type: 'text', placeholder: 'Search issues...', value: searchText, onChange: function(e) { setSearchText(e.target.value); setPage(0); }, style: Object.assign({}, sel, { flex: 1, minWidth: 180 }) }),
      React.createElement('select', { value: filterType, onChange: function(e) { setFilterType(e.target.value); setPage(0); }, style: sel }, typeOptions),
      React.createElement('select', { value: filterSeverity, onChange: function(e) { setFilterSeverity(e.target.value); setPage(0); }, style: sel },
        React.createElement('option', { value: 'all' }, 'All severities'), React.createElement('option', { value: 'critical' }, 'Critical'), React.createElement('option', { value: 'warning' }, 'Warning')),
      React.createElement('select', { value: filterFile, onChange: function(e) { setFilterFile(e.target.value); setPage(0); }, style: sel },
        React.createElement('option', { value: 'all' }, 'All files'), React.createElement('option', { value: 'Deals' }, 'Deals'), React.createElement('option', { value: 'Accounts' }, 'Accounts'), React.createElement('option', { value: 'Contacts' }, 'Contacts')),
      React.createElement('button', { style: S.btn('ghost'), onClick: handleExport }, '↓ Export CSV'),
      React.createElement('div', { style: { fontSize: 12, color: TEXT_DIM, fontFamily: mono } }, filtered.length + ' issues')
    ),
    React.createElement('div', { style: Object.assign({}, S.card, { padding: 0, overflow: 'hidden' }) },
      React.createElement('div', { style: { overflowX: 'auto' } },
        React.createElement('table', { style: { width: '100%', borderCollapse: 'separate', borderSpacing: 0 } },
          React.createElement('thead', null, React.createElement('tr', null,
            React.createElement('th', { style: S.th }, 'Type'), React.createElement('th', { style: S.th }, 'Severity'),
            React.createElement('th', { style: S.th }, 'File'), React.createElement('th', { style: S.th }, 'Row'),
            React.createElement('th', { style: S.th }, 'Field'), React.createElement('th', { style: S.th }, 'Value'),
            React.createElement('th', { style: S.th }, 'Issue'), React.createElement('th', { style: S.th }, 'Suggestion')
          )),
          React.createElement('tbody', null, tableRows)
        )
      ),
      totalPages > 1 ? React.createElement('div', { style: { display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, padding: 16, borderTop: '1px solid '+CARD_BORDER } },
        React.createElement('button', { style: S.btn('ghost'), onClick: function() { setPage(Math.max(0, page - 1)); }, disabled: page === 0 }, '← Prev'),
        React.createElement('span', { style: { fontSize: 12, fontFamily: mono, color: TEXT_DIM } }, (page+1) + ' / ' + totalPages),
        React.createElement('button', { style: S.btn('ghost'), onClick: function() { setPage(Math.min(totalPages - 1, page + 1)); }, disabled: page >= totalPages - 1 }, 'Next →')
      ) : null
    )
  );
}

// APP
export default function App() {
  var _v = useState('upload'), view = _v[0], setView = _v[1];
  var _r = useState(null), results = _r[0], setResults = _r[1];
  var _fi = useState(true), fadeIn = _fi[0], setFadeIn = _fi[1];
  var switchView = function(v) { setFadeIn(false); setTimeout(function() { setView(v); setFadeIn(true); }, 150); };
  var handleRunAudit = function(data, config) {
    var res = runAllAudits(data.deals, data.accounts, data.contacts, config);
    setResults(res);
    switchView('report');
  };
  var css = "@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@300;400;500;600;700&family=DM+Mono:wght@400;500&display=swap');*{box-sizing:border-box;margin:0;padding:0}::-webkit-scrollbar{width:6px;height:6px}::-webkit-scrollbar-track{background:"+BG+"}::-webkit-scrollbar-thumb{background:"+CARD_BORDER+";border-radius:3px}select option{background:"+CARD+";color:"+TEXT+"}button:hover{opacity:0.88}button:disabled{opacity:0.4;cursor:not-allowed}";
  var content = null;
  if (view === 'upload') content = React.createElement(UploadView, { onRunAudit: handleRunAudit });
  else if (view === 'report' && results) content = React.createElement(ReportView, { results: results, onViewIssues: function() { switchView('explorer'); } });
  else if (view === 'explorer' && results) content = React.createElement(ExplorerView, { results: results });

  return React.createElement('div', { style: S.app },
    React.createElement('style', null, css),
    React.createElement('div', { style: S.container },
      React.createElement('div', { style: S.header },
        React.createElement('div', { style: S.logo },
          React.createElement('div', { style: S.logoIcon }, '⊕'),
          React.createElement('div', null,
            React.createElement('div', { style: S.logoText }, 'CRM Auditor'),
            React.createElement('div', { style: S.logoSub }, 'Data Quality Diagnostics')
          )
        ),
        React.createElement('div', { style: S.nav },
          React.createElement('button', { style: S.navBtn(view === 'upload'), onClick: function() { switchView('upload'); } }, 'Upload'),
          React.createElement('button', { style: S.navBtn(view === 'report'), onClick: function() { if (results) switchView('report'); }, disabled: !results }, 'Report'),
          React.createElement('button', { style: S.navBtn(view === 'explorer'), onClick: function() { if (results) switchView('explorer'); }, disabled: !results }, 'Explorer')
        )
      ),
      React.createElement('div', { style: { opacity: fadeIn ? 1 : 0, transition: 'opacity 0.15s ease', minHeight: 500 } }, content)
    )
  );
}
