import { Component, useEffect, useMemo, useRef, useState } from "react";
import {
  Plus, Shuffle, Brain, RotateCcw, X, Heart, Smile, BookOpen, Sparkles,
  ShieldCheck, Star, Wallet, Users, Dumbbell, Coffee, Home, Briefcase,
  Moon, Play, Landmark, GraduationCap, Search, Palette,
  Menu, Info, Dices, Sun, MoreHorizontal, Baby, School, Backpack, Wallet as WalletIcon,
} from "lucide-react";
import logoUrl from "container:///mnt/data/src/assets/7f1415e45bc3a2b4-hidupku_logo_cutout.png";
import { PACK_BEATS } from "./storyPack";
import { PACK_POPUPS, PACK_ARCS, parseEffCode } from "./storyPack2";

const APP_VERSION = "3.1.0";

/* Logo rasmi HidupKu MY — arah Jalan Hidup: jalan berliku kuning kunyit
   dari titik krim ke matahari oren bata, daun hijau dan corak tenunan.
   Fail transparent ada ruang kosong keliling tanda, jadi imej dibesarkan
   dalam kotak supaya kekal jelas pada saiz kecil tanpa bertindih teks. */
function BrandMark({className}:{className:string}) {
  return (
    <span aria-hidden className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden ${className}`}>
      <img src={logoUrl} alt="" className="h-full w-full scale-[1.62] object-contain"/>
    </span>
  );
}
function BrandWordmark({className}:{className:string}) {
  return (
    <span className={`whitespace-nowrap font-extrabold leading-none tracking-tight ${className}`}>
      hidupku{" "}
      <span className="align-top text-[0.42em] font-extrabold tracking-[0.14em]" style={{color:"#ff8a3d"}}>MY</span>
    </span>
  );
}

/* ============================== DATA ============================== */

const STATES = [
  "Johor","Kedah","Kelantan","Melaka","Negeri Sembilan","Pahang","Perak","Perlis",
  "Pulau Pinang","Sabah","Sarawak","Selangor","Terengganu","Kuala Lumpur","Putrajaya","Labuan",
];
const HIGH_COST = ["Kuala Lumpur","Selangor","Putrajaya"];
const MID_COST = ["Pulau Pinang","Johor","Melaka","Negeri Sembilan","Perak","Pahang"];

/* Draft 1.3 — urutan logik identiti: asal keluarga → jantina → nama diberi
   (pool ditag jantina) → nama mak/ayah → nama penuh anak → negeri lahir/merantau. */
type AsalNama = "Rawak"|"Melayu"|"Cina"|"India"|"Sabah"|"Sarawak"|"Campuran";
type NamaKumpulan = "Melayu"|"Cina"|"India"|"Sabah"|"Sarawak";
const ASAL_OPTIONS: AsalNama[] = ["Rawak","Melayu","Cina","India","Sabah","Sarawak","Campuran"];
const NAMA_KUMPULAN: NamaKumpulan[] = ["Melayu","Cina","India","Sabah","Sarawak"];

/* Pasangan [Lelaki, Perempuan] — tukar jantina kekalkan indeks, cth Melvin ↔ Melinda. */
const GIVEN_PAIRS: Record<NamaKumpulan,[string,string][]> = {
  Melayu:[["Ahmad Zaki","Nur Aisyah"],["Muhammad Faiz","Siti Mariam"],["Hakim","Aina Sofea"],
    ["Syafiq","Farah Nadia"],["Amirul Hafiz","Nurul Iman"],["Adam Syahmi","Putri Balqis"]],
  Cina:[["Wei Jie","Mei Ling"],["Kah Wai","Jia Hui"],["Jun Hao","Mei Chen"],
    ["Wei Lun","Xin Yi"],["Jian Ming","Hui Shan"],["Kai Wen","Jia Yi"]],
  India:[["Arjun","Priya"],["Viknesh","Divya"],["Ravi","Kavitha"],
    ["Suren","Anitha"],["Karthik","Sharmila"],["Deepak","Meera"]],
  Sabah:[["Melvin","Melinda"],["Johan","Jessica"],["Flavian","Rachel"],
    ["Rowell","Sherly"],["Ervine","Dayang Nurul"],["Jais","Noraini"]],
  Sarawak:[["Desmond","Sylvia"],["Johan","Priscilla"],["Ricky","Vanessa"],
    ["Allan","Marilyn"],["Freddy","Diana"],["Stanley","Stephanie"]],
};
function givenFor(group:NamaKumpulan, gender:string, idx:number):string {
  const pairs = GIVEN_PAIRS[group];
  return pairs[idx % pairs.length][gender==="Lelaki"?0:1];
}
function nameGenderMismatch(group:NamaKumpulan, gender:string, given:string):boolean {
  const pairs = GIVEN_PAIRS[group];
  const inMale = pairs.some(p=>p[0]===given), inFemale = pairs.some(p=>p[1]===given);
  return gender==="Lelaki" ? (inFemale && !inMale) : (inMale && !inFemale);
}

/* ===== Peraturan pusat nama keluarga =====
   Satu set nama terlarang dikongsi oleh seluruh keluarga terdekat:
   nama diberi watak/Mak/Ayah/adik-beradik/pasangan/anak dan nama
   datuk kedua-dua belah (patronimik Mak dan Ayah) semuanya berbeza.
   Jadi "Rosli bin Rosli" dan Mak/Ayah nampak adik-beradik sebapa
   (patronimik Mak sama dengan Ayah) mustahil dijana. Semua tempat
   yang jana nama manusia lalu sini: watak, ibu bapa, datuk/nenek,
   adik-beradik, pasangan/mentua, anak/cucu dan NPC autonomi.
   Resample guna rng yang diberi (seed sama → nama sama), dengan
   fallback imbas kolam supaya tidak tersangkut. */
const nameKey = (s:string) => String(s||"").trim().toLowerCase().replace(/\s+/g," ");
type ParsedName = {given:string; patronymic:string; surname:string; connector:string};
function parsePersonName(full:string, group?:string):ParsedName {
  const clean = String(full||"").trim().replace(/\s+/g," ");
  const m = /^(.+?)\s+(bin|binti|a\/l|a\/p|Anak|ak)\s+(.+)$/i.exec(clean);
  if (m) return {given:m[1].trim(), patronymic:m[3].trim(), surname:"", connector:m[2]};
  const tokens = clean.split(" ").filter(Boolean);
  if (tokens.length>1 && (group==="Cina"
      || ["Tan","Lim","Chong","Wong","Lee","Lau"].includes(tokens[0])))
    return {given:tokens.slice(1).join(" "), patronymic:"", surname:tokens[0], connector:""};
  if (tokens.length>1 && group==="Sabah")
    return {given:tokens.slice(0,-1).join(" "), patronymic:"",
      surname:tokens[tokens.length-1], connector:""};
  return {given:clean, patronymic:"", surname:"", connector:""};
}
function givenPartOf(full:string, group?:string):string {
  return parsePersonName(full,group).given;
}
function reserveNames(forbidden:Set<string>, ...names:(string|undefined|null)[]){
  for (const n of names) if (n && n.trim()) forbidden.add(nameKey(n));
}
function pickDistinctName(pool:string[], forbidden:Set<string>, rng:()=>number):string {
  const cleanPool = [...new Set(pool.filter(Boolean))];
  for (let i=0;i<64;i++){
    const cand = cleanPool[Math.floor(rng()*cleanPool.length)];
    if (!forbidden.has(nameKey(cand))) return cand;
  }
  const free = cleanPool.find(c=>!forbidden.has(nameKey(c)));
  if (free) return free;
  /* kolam habis: gabungan dua nama diberi kekal berbeza, bukan nombor */
  return `${cleanPool[0]} ${cleanPool[1]||cleanPool[0]}`.trim();
}
function composePersonName(group:NamaKumpulan, gender:string, given:string,
  fatherFirst:string, surname:string):string {
  switch(group){
    case "Melayu": return `${given} ${gender==="Lelaki"?"bin":"binti"} ${fatherFirst}`;
    case "Cina": return `${surname} ${given}`;
    case "India": return `${given} ${gender==="Lelaki"?"a/l":"a/p"} ${fatherFirst}`;
    case "Sabah": return surname ? `${given} ${surname}` : `${given} ${fatherFirst}`;
    case "Sarawak": return `${given} Anak ${fatherFirst}`;
  }
}
function givenPoolFor(group:NamaKumpulan, religion:Religion, gender:string):string[] {
  const lelaki = gender==="Lelaki";
  if (religion==="Islam" && group!=="Melayu") return lelaki?MUSLIM_GIVEN_M:MUSLIM_GIVEN_F;
  if (religion==="Sikh") return lelaki?SIKH_GIVEN_M:SIKH_GIVEN_F;
  if (religion==="Kristian" && KRISTIAN_GIVEN[group]) return KRISTIAN_GIVEN[group][lelaki?0:1];
  return GIVEN_PAIRS[group].map(p=>p[lelaki?0:1]);
}
function fatherFirstPool(group:NamaKumpulan, religion:Religion):string[] {
  if (group==="Melayu") return ["Zakaria","Rosli","Azman","Hassan","Jamal","Ibrahim","Osman",
    "Mahmud","Salleh","Kamarudin","Razak","Hamid"];
  if (group==="Cina"){
    if (religion==="Islam") return MUSLIM_GIVEN_M;
    if (religion==="Kristian") return KRISTIAN_GIVEN.Cina[0];
    return ["Wei Jie","Ah Kow","Boon Huat","Kok Leong","Chee Keong","Ah Seng","Ah Fatt","Kian Seng"];
  }
  if (group==="India"){
    if (religion==="Islam") return ["Mohamed Ismail","Abdul Karim","Syed Ibrahim","Mohd Yusof","Abdul Rahman","Sheikh Ahmad"];
    if (religion==="Sikh") return ["Gurmit Singh","Jaswant Singh","Balwant Singh","Harbans Singh","Charanjit Singh","Avtar Singh"];
    if (religion==="Kristian") return KRISTIAN_GIVEN.India[0];
    return ["Kumar","Rajan","Muthu","Krishnan","Subramaniam","Velu","Ramasamy","Palanisamy"];
  }
  if (group==="Sabah"){
    if (religion==="Islam") return ["Mohd Ali","Ahmad","Ismail","Osman","Yusof","Ali","Salleh"];
    return ["Peter","Jais","Johan","Sumin","Bagul","Mojikon","Gimbang"];
  }
  if (religion==="Islam") return ["Ahmad","Ismail","Osman","Yusof","Ali","Salleh","Mahmud"];
  return ["Jali","Empaga","Rantai","Bansa","Sibat","Saging","Luta"];
}
function motherGivenPool(group:NamaKumpulan, religion:Religion):string[] {
  if (group==="Melayu")
    return ["Siti Aminah","Rohana","Salmah","Fatimah","Noraini","Azizah","Mariam","Hasnah","Kalsom","Timah"];
  return givenPoolFor(group,religion,"Perempuan");
}
function surnamePool(group:NamaKumpulan):string[] {
  if (group==="Cina") return ["Tan","Lim","Chong","Wong","Lee","Lau","Ng","Teoh"];
  if (group==="Sabah") return ["Sumin","Mojikon","Gimbang","Ontong","Bagul","Lojingon","Kimin"];
  return [];
}
type BuiltName = {full:string; given:string; fatherFirst:string; surname:string; patronymic:string};
function buildPersonName(group:NamaKumpulan, religion:Religion, gender:string,
  forbidden:Set<string>, rng:()=>number,
  opts:{givenPool?:string[]; forcedGiven?:string; forcedPatronymic?:string;
    forcedSurname?:string; childOfFather?:boolean}={}):BuiltName {
  const given = opts.forcedGiven
    || pickDistinctName(opts.givenPool||givenPoolFor(group,religion,gender),forbidden,rng);
  reserveNames(forbidden,given);
  let fatherFirst = given, surname = "", patronymic = "";
  if (group==="Cina" || group==="Sabah"){
    surname = opts.forcedSurname
      || (opts.childOfFather && group==="Sabah" ? "" :
        pickDistinctName(surnamePool(group),forbidden,rng));
    reserveNames(forbidden,surname);
    if (opts.forcedPatronymic) fatherFirst = opts.forcedPatronymic;
  } else {
    patronymic = opts.forcedPatronymic
      || pickDistinctName(fatherFirstPool(group,religion),forbidden,rng);
    reserveNames(forbidden,patronymic);
    fatherFirst = patronymic;
  }
  let full = composePersonName(group,gender,given,fatherFirst,surname);
  /* Sarawak: sebahagian keluarga guna "ak" berbanding "Anak" */
  if (group==="Sarawak" && rng()<0.35) full = full.replace(" Anak "," ak ");
  return {given, fatherFirst, surname, patronymic, full};
}

type Identity = {
  playerName:string; playerShort:string; given:string; givenIdx:number;
  motherName:string; fatherName:string; fatherFirst:string; surname:string;
  asalLabel:string; campuran:boolean; motherGroup:NamaKumpulan; fatherGroup:NamaKumpulan;
  gender:string;
  /* Draft 3.0.2: etnik dan agama field berasingan */
  religion:Religion; religiosity:number; familyOpenness:number; practices:string[];
  motherReligion:Religion; fatherReligion:Religion;
};
function childFullName(id:Pick<Identity,"fatherGroup"|"fatherFirst"|"surname">, gender:string, given:string):string {
  const lelaki = gender==="Lelaki";
  switch(id.fatherGroup){
    case "Melayu": return `${given} ${lelaki?"bin":"binti"} ${id.fatherFirst}`;
    case "Cina": return `${id.surname} ${given}`;
    case "India": return `${given} ${lelaki?"a/l":"a/p"} ${id.fatherFirst}`;
    case "Sabah": return `${given} ${id.fatherFirst}`; /* cth Melvin Peter, ayah Peter Sumin */
    case "Sarawak": return `${given} Anak ${id.fatherFirst}`;
  }
}
function parentNames(group:NamaKumpulan, religion?:Religion,
  forbidden:Set<string>=new Set(), rng:()=>number=Math.random)
  :{mother:string;father:string;fatherFirst:string;surname:string;religion:Religion;
    fatherGiven:string;motherGiven:string;fatherPatronymic:string;motherPatronymic:string} {
  const rel = religion || religionForGroup(group,rng);
  /* Ayah dahulu, kemudian Mak — set terlarang yang sama, jadi nama
     diberi dan patronimik kedua-duanya tidak bertembung. */
  const father = buildPersonName(group,rel,"Lelaki",forbidden,rng,
    {givenPool:fatherFirstPool(group,rel)});
  const mother = buildPersonName(group,rel,"Perempuan",forbidden,rng,
    {givenPool:motherGivenPool(group,rel)});
  return { fatherFirst:father.given, surname:father.surname, religion:rel,
    father:father.full, mother:mother.full,
    fatherGiven:father.given, motherGiven:mother.given,
    fatherPatronymic:father.patronymic, motherPatronymic:mother.patronymic };
}

function generateFamily(asal:AsalNama, gender:string, manualName:string,
  rng:()=>number=Math.random):Identity {
  const pickR = <T,>(arr:T[]):T => arr[Math.floor(rng()*arr.length)];
  let motherGroup:NamaKumpulan, fatherGroup:NamaKumpulan, campuran = false;
  if (asal==="Campuran" || (asal==="Rawak" && rng()<0.2)) {
    fatherGroup = pickR(NAMA_KUMPULAN);
    motherGroup = pickR(NAMA_KUMPULAN.filter(g=>g!==fatherGroup));
    campuran = true;
  } else {
    fatherGroup = asal==="Rawak" ? pickR(NAMA_KUMPULAN) : asal;
    motherGroup = fatherGroup;
  }
  const fatherReligion = religionForGroup(fatherGroup,rng);
  const motherReligion = campuran ? religionForGroup(motherGroup,rng)
    : rng()<0.92 ? fatherReligion : religionForGroup(motherGroup,rng);
  /* Satu set terlarang untuk Ayah, Mak (termasuk patronimik/datuk
     kedua-dua belah) dan anak. Nama manual yang ditaip pemain juga
     direserve dahulu supaya ibu bapa tidak ambil nama yang sama;
     patronimik manual, jika ada, jadi nama diberi Ayah. */
  const manual = manualName.trim();
  const manualParsed = manual ? parsePersonName(manual,fatherGroup) : null;
  const forbidden = new Set<string>();
  if (manualParsed) reserveNames(forbidden,manualParsed.given);
  const patronymicGroup = ["Melayu","India","Sarawak"].includes(fatherGroup);
  const father = buildPersonName(fatherGroup,fatherReligion,"Lelaki",forbidden,rng,{
    givenPool:fatherFirstPool(fatherGroup,fatherReligion),
    forcedGiven:manualParsed?.patronymic && patronymicGroup ? manualParsed.patronymic : undefined,
    forcedSurname:manualParsed?.surname && fatherGroup==="Cina" ? manualParsed.surname : undefined,
  });
  const mother = buildPersonName(motherGroup,motherReligion,"Perempuan",forbidden,rng,{
    givenPool:motherGivenPool(motherGroup,motherReligion),
  });
  /* anak ikut agama ibu bapa/persetujuan; seorang Islam → Islam */
  const religion = childReligionOf(motherReligion, fatherReligion, rng);
  const pool = givenPoolFor(fatherGroup,religion,gender);
  let givenIdx = Math.floor(rng()*pool.length);
  for (let i=0;i<pool.length && forbidden.has(nameKey(pool[givenIdx%pool.length]));i++)
    givenIdx++;
  const given = forbidden.has(nameKey(pool[givenIdx%pool.length]))
    ? pickDistinctName(pool,forbidden,rng) : pool[givenIdx%pool.length];
  givenIdx = givenIdx % pool.length;
  const base = { fatherGroup, fatherFirst:father.given, surname:father.surname };
  const profile = religionProfile(manual && inferReligionFromName(manual)==="Islam" ? "Islam" : religion, rng);
  return {
    playerName: manual || childFullName(base, gender, given),
    playerShort: manual ? givenPartOf(manual,fatherGroup).split(" ")[0] : given.split(" ")[0],
    given, givenIdx,
    motherName: mother.full, fatherName: father.full,
    fatherFirst: father.given, surname: father.surname,
    asalLabel: campuran ? `Campuran (Mak: ${motherGroup}, Ayah: ${fatherGroup})` : fatherGroup,
    campuran, motherGroup, fatherGroup, gender,
    religion:profile.religion, religiosity:profile.religiosity,
    familyOpenness:profile.familyOpenness, practices:profile.practices,
    motherReligion, fatherReligion,
  };
}
/* Tukar jantina: nama automatik dijana semula daripada ibu bapa yang sama. */
function identityWithGender(id:Identity, gender:string):Identity {
  /* tukar jantina kekalkan indeks pasangan nama, tetapi langkau
     nama yang bertembung dengan Mak/Ayah/datuk kedua-dua belah */
  const forbidden = new Set<string>();
  for (const full of [id.motherName,id.fatherName]){
    const p = parsePersonName(full);
    reserveNames(forbidden,p.given,p.patronymic,p.surname);
  }
  reserveNames(forbidden,id.fatherFirst,id.surname);
  const pool = givenPoolFor(id.fatherGroup,id.religion||"lain-lain",gender);
  let idx = id.givenIdx;
  for (let i=0;i<pool.length && forbidden.has(nameKey(pool[idx%pool.length]));i++) idx++;
  const given = forbidden.has(nameKey(pool[idx%pool.length]))
    ? pickDistinctName(pool,forbidden,Math.random) : pool[idx%pool.length];
  return { ...id, gender, given,
    playerName: childFullName(id, gender, given), playerShort: given.split(" ")[0] };
}
function originStateOf(id:Pick<Identity,"motherGroup"|"fatherGroup">):string|null {
  if (id.fatherGroup==="Sabah"||id.motherGroup==="Sabah") return "Sabah";
  if (id.fatherGroup==="Sarawak"||id.motherGroup==="Sarawak") return "Sarawak";
  return null;
}
function pickBirthState(id:Identity):string {
  const origin = originStateOf(id);
  if (origin) return Math.random()<0.82 ? origin : pick(STATES.filter(s=>s!==origin));
  return pick(STATES);
}
function merantauText(id:Identity, state:string):string {
  const origin = originStateOf(id);
  if (!origin || state===origin) return "";
  return ` Mak dan Ayah asal ${origin} dan merantau ke ${state} untuk kerja sebelum kau lahir.`;
}
/* Corak nama ikut negeri tempat budak tu membesar: corak Anak/ak
   hanya Sarawak, corak Sabah untuk Sabah, selebihnya ikut campuran
   setempat. Teks pemain tidak sebut etnik/agama — nama je yang selaras. */
function groupForState(state:string, rng:()=>number=Math.random):NamaKumpulan {
  const table:Record<string,[NamaKumpulan,number][]> = {
    "Sabah":[["Sabah",.60],["Melayu",.22],["Cina",.13],["India",.05]],
    "Sarawak":[["Sarawak",.60],["Melayu",.20],["Cina",.15],["India",.05]],
    "Labuan":[["Sabah",.40],["Melayu",.30],["Cina",.20],["India",.10]],
    "Kelantan":[["Melayu",.88],["Cina",.08],["India",.04]],
    "Terengganu":[["Melayu",.88],["Cina",.08],["India",.04]],
    "Kedah":[["Melayu",.75],["Cina",.15],["India",.10]],
    "Perlis":[["Melayu",.78],["Cina",.14],["India",.08]],
    "Pulau Pinang":[["Cina",.45],["Melayu",.35],["India",.20]],
    "Perak":[["Melayu",.50],["Cina",.30],["India",.20]],
    "Pahang":[["Melayu",.72],["Cina",.18],["India",.10]],
    "Johor":[["Melayu",.55],["Cina",.30],["India",.15]],
    "Melaka":[["Melayu",.60],["Cina",.25],["India",.15]],
    "Negeri Sembilan":[["Melayu",.60],["Cina",.20],["India",.20]],
    "Selangor":[["Melayu",.48],["Cina",.32],["India",.20]],
    "Kuala Lumpur":[["Melayu",.48],["Cina",.32],["India",.20]],
    "Putrajaya":[["Melayu",.72],["Cina",.16],["India",.12]],
  };
  const rows = table[state] || [["Melayu",.55],["Cina",.28],["India",.17]] as [NamaKumpulan,number][];
  let roll = rng();
  for (const [group,p] of rows){ roll-=p; if (roll<=0) return group; }
  return rows[rows.length-1][0];
}
function randomFriendName(state?:string):{full:string; short:string; gender:string;
  religion:Religion; religiosity:number; familyOpenness:number; practices:string[]} {
  const gender = Math.random()<0.5 ? "Lelaki" : "Perempuan"; /* jantina dahulu */
  const group = state ? groupForState(state) : pick(NAMA_KUMPULAN);
  const id = generateFamily(group, gender, "");
  return { full:group==="Sarawak"&&Math.random()<0.35
      ? id.playerName.replace(" Anak "," ak ") : id.playerName,
    short:id.playerShort, gender,
    religion:id.religion, religiosity:id.religiosity,
    familyOpenness:id.familyOpenness, practices:id.practices };
}

/* ===== Varian event skrip + anti-ulang rentas hidup =====
   Setiap varian milestone ada ID sendiri. Varian yang belum pernah
   keluar dalam hidup-hidup sebelum ini diutamakan; yang sudah keluar
   pemberatnya jauh lebih rendah (hanya dipilih bila semua sudah
   keluar, dan masa tu yang paling lama tidak keluar dipilih).
   Memori ini hidup merentas hidup: disimpan dalam rekod berasingan
   dan dalam flags hidup semasa, bukan terpadam bila hidup baharu mula. */
type VariantMemory = Record<string,{count:number;lastSeq:number}>;
let crossLifeVariantMemory:VariantMemory = {};
let crossLifeVariantSeq = 0;
let variantMemoryDirty = false;
let variantRecordId:string|null = null;
function pickVariantId(ids:string[], rng:()=>number,
  memory:VariantMemory=crossLifeVariantMemory):string {
  if (!ids.length) return "";
  const unseen = ids.filter(id=>!(memory[id]?.count>0));
  if (unseen.length) return unseen[Math.floor(rng()*unseen.length)];
  const oldest = Math.min(...ids.map(id=>memory[id]?.lastSeq??0));
  const tied = ids.filter(id=>(memory[id]?.lastSeq??0)===oldest);
  return tied[Math.floor(rng()*tied.length)];
}
function recordVariantSeen(id:string, memory:VariantMemory=crossLifeVariantMemory){
  if (!id) return;
  if (memory===crossLifeVariantMemory){
    crossLifeVariantSeq++; variantMemoryDirty=true;
    const cur=memory[id];
    memory[id]={count:(cur?.count||0)+1,lastSeq:crossLifeVariantSeq};
    return;
  }
  const seq=Object.values(memory).reduce((s,v)=>s+v.count,0)+1;
  const cur=memory[id];
  memory[id]={count:(cur?.count||0)+1,lastSeq:seq};
}
function mergeVariantMemory(raw:any){
  if (!raw || typeof raw!=="object") return;
  for (const [id,v] of Object.entries(raw as Record<string,any>)){
    if (!v || typeof v!=="object") continue;
    const count=Math.max(0,Math.floor(Number((v as any).count)||0));
    const lastSeq=Math.max(0,Math.floor(Number((v as any).lastSeq)||0));
    if (!count) continue;
    const cur=crossLifeVariantMemory[id];
    crossLifeVariantMemory[id]={count:Math.max(count,cur?.count||0),
      lastSeq:Math.max(lastSeq,cur?.lastSeq||0)};
    crossLifeVariantSeq=Math.max(crossLifeVariantSeq,lastSeq);
  }
}
function noteVariantInGame(g:Game, id:string){
  recordVariantSeen(id);
  let list:string[]=[];
  try { list=JSON.parse(String(g.flags.varian_dilihat||"[]")); } catch { list=[]; }
  if (!Array.isArray(list)) list=[];
  if (!list.includes(id)) list.push(id);
  g.flags.varian_dilihat=JSON.stringify(list.slice(-160));
}
/* Bingkai milestone: fakta teras kekal dalam builder masing-masing,
   yang berubah situasi/orang/ayat/pilihan ikut bingkai terpilih. */
function milestoneFrame(g:Game, key:string,
  frames:{id:string;text:string}[], rng:()=>number=Math.random):{id:string;text:string} {
  const chosenId=pickVariantId(frames.map(f=>`${key}:${f.id}`),rng);
  const frame=frames.find(f=>`${key}:${f.id}`===chosenId)||frames[0];
  noteVariantInGame(g,chosenId);
  g.flags[`varian_${key}`]=frame.id;
  return frame;
}

type Trait = "Setia" | "Ambil Kesempatan" | "Ambisius" | "Sensitif";
const TRAITS: Trait[] = ["Setia","Ambil Kesempatan","Ambisius","Sensitif"];
const TRAIT_DESC: Record<Trait,string> = {
  "Setia":"Ingat jasa orang, susah nak lupa hutang budi.",
  "Ambil Kesempatan":"Pandai cari peluang — kadang-kadang atas orang lain.",
  "Ambisius":"Fokus nak berjaya, kerja keras untuk naik.",
  "Sensitif":"Cepat terasa, tapi hati sebenarnya lembut.",
};

type Stats = { kesihatan:number; kebahagiaan:number; kepintaran:number; penampilan:number; disiplin:number; reputasi:number };
const STAT_META: {key:keyof Stats; label:string; icon:any; color:string}[] = [
  {key:"kesihatan",label:"Kesihatan",icon:Heart,color:"#c0392b"},
  {key:"kebahagiaan",label:"Kebahagiaan",icon:Smile,color:"#d48806"},
  {key:"kepintaran",label:"Kepintaran",icon:BookOpen,color:"#1d6fb8"},
  {key:"penampilan",label:"Penampilan",icon:Sparkles,color:"#8e44ad"},
  {key:"disiplin",label:"Disiplin",icon:ShieldCheck,color:"#0e6b4f"},
  {key:"reputasi",label:"Reputasi",icon:Star,color:"#c9a24b"},
];

/* SPM categories, weakest -> strongest */
const SPM_CATS = ["Gagal","Lemah","Sederhana","Baik","Cemerlang"] as const;
type SpmCat = typeof SPM_CATS[number];
type SpmSubject = { subject:string; grade:string; mark:number };
type SpmResult = { category:SpmCat; cert:boolean; credits:number; aCount:number; score:number; attempts:number; subjects:SpmSubject[] };

type Job = { title:string; salary:number; yearsExp:number; formal:boolean };
type Studying = { path:string; label:string; yearsLeft:number; totalYears:number; yearlyLoan:number; yearlyNet:number; funding?:string };

type Effects = {
  stats?: Partial<Stats>; cash?: number; kwsp?: number; ptptn?: number;
  friend?: number; mother?: number; father?: number; parent?: number; sickParent?: number;
  flags?: Record<string,string|number|boolean>;
  schedule?: {age:number; id:string}[]; arcStage?: string;
  status?: string; job?: Job | null; studying?: Studying | null;
  salaryMult?: number; chain?: string; qualification?: string;
  debtFamily?: number; financeMode?: string;
  spouse?: "kahwin"|"tunang"; child?: boolean;
};
type Choice = { label:string; sub?:string; outcome:string; eff:Effects; locked?:string };
type PendingEvent = { id:string; category:string; title:string; text:string; choices:Choice[]; slip?: {subject:string; grade:string}[]; slipNote?:string };
type TimelineEntry = { age:number; title:string; text:string; kind:"tahun"|"peristiwa"|"pilihan"|"arc"|"sistem" };
type Person = { name:string; ageAtBirth:number; age:number; alive:boolean; health:number; closeness:number; deathAge:number|null;
  deathCause?:string;
  religion:Religion; religiosity:number; familyOpenness:number; practices:string[] };

type Game = {
  version:string;
  lifeId:string; name:string; nameShort:string; friendShort:string; birthDate:string; birthYear?:number;
  asalNama:string; campuran:boolean; friendGender:string; merantau:boolean;
  gender:string; state:string; family:"B40"|"M40"|"T20";
  religion:Religion; religiosity:number; familyOpenness:number; practices:string[];
  age:number; status:string; stats:Stats; cash:number; kwsp:number; ptptn:number;
  debtFamily:number; debtCard:number; tookPtptn:boolean; everFormal:boolean;
  unemployedYears:number; financeMode:string;
  job:Job|null; lastJob:string|null; retired:boolean;
  studying:Studying|null; path:string|null;
  spm:SpmResult|null; qualification:string; studyBoost:number;
  mother:Person; father:Person; friend:Person; friendMet:boolean; friendTrait:Trait;
  flags:Record<string,string|number|boolean>;
  arcStage:string; scheduled:{age:number; id:string}[]; eventQueue:string[];
  seen:string[]; lastSeen:Record<string,number>;
  timeline:TimelineEntry[]; activitiesUsed:string[]; slotsLeft:number;
  focusLabels:string[]; activityNotes:string[];
  pending:PendingEvent|null; dead:boolean; deathCause:string;
  /* Punca pendek kad + nilai bersih tertinggi sepanjang hayat:
     ditentukan/direkod semasa hidup, tidak dirawak semula masa render. */
  deathCauseShort?:string; peakNetWorth?:number;
  /* Draft 2.0 Enjin */
  seed:number; rngState:number; startAge:number; worldYear:number;
  personality:string[]; talent:string; interests:string[];
  npcs:Character[]; transactions:Tx[]; openingCash:number; txTotal:number;
  spouseId:string|null; everMarried:boolean; childrenCount:number;
  npcCounters:{interactions:number;conflicts:number;moves:number;births:number;deaths:number};
  /* Draft 2.3: Tier C ialah agregat penduduk latar (~300), bukan rekod berat */
  tierCCount:number; npcCounter:number;
  /* Draft 2.1 Belanja Nampak */
  lastFinanceSummary:FinanceSummary|null;
  /* Draft 2.2 Cerita Hidup — memori pengarah cerita */
  seenStoryTemplateIds:{id:string;age:number}[];
  recentStoryCategories:string[];
  storyBeatHistory:{age:number;cat:string;templateId:string;bigFinance?:boolean}[];
  lastFinanceBeatAge:number|null;
  lastFinanceEventAge:number|null;
  recentEventCategories:string[];
  /* Draft 3.0 Living World — shared world state (migration-safe) */
  worldState:WorldState;
};

const clamp = (n:number) => Math.max(0, Math.min(100, Math.round(n)));
const rnd = (a:number,b:number) => Math.floor(a + Math.random()*(b-a+1));
const pick = <T,>(arr:T[]):T => arr[Math.floor(Math.random()*arr.length)];
const rm = (n:number) => (n<0?"−RM":"RM") + Math.abs(Math.round(n)).toLocaleString("en-MY");
const clone = (g:Game):Game => JSON.parse(JSON.stringify(g));
/* RNG gameplay deterministik: semua rawak yang ubah state lalu sini.
   rngState disimpan dalam save, jadi muat semula sambung urutan sama.
   Math.random hanya untuk ID unik / cipta watak baharu, bukan simulasi. */
function nextRandom(g:Game):number {
  let s = (Number(g.rngState)||Number(g.seed)||1) >>> 0;
  s = (Math.imul(s,1664525)+1013904223)>>>0;
  g.rngState = s;
  return s/4294967296;
}
function rndG(g:Game,a:number,b:number):number {
  return Math.floor(a + nextRandom(g)*(b-a+1));
}
function pickG<T>(g:Game,arr:T[]):T { return arr[Math.floor(nextRandom(g)*arr.length)]; }

/* Ayat yang pemain nampak mesti bunyi macam cerita hidup. Penapis ini
   juga membersihkan ayat lama dalam simpanan (popup/log lama) tanpa
   ubah data atau logik di belakang tabir. */
/* Ayat lama yang ada slash pilihan ditulis semula jadi satu kejadian
   konkrit — pemain tidak patut baca pilihan yang belum diputuskan. */
function resolveSlashChoices(input:string):string {
  let s = input;
  const pairs:[RegExp,string][] = [
    [/Kedai lama tempat kau selalu pergi dah berubah \/ tutup tahun ni\. Kau lalu depan dia dan rasa macam satu bab kecil hidup dah tamat\./gi,
      "Kedai runcit dekat rumah tempat kau selalu beli aiskrim dah tutup tahun ni. Papan tanda dia pun dah turun."],
    [/persembahan \/ pertandingan sekolah/gi,"persembahan tarian sekolah"],
    [/Bas sekolah \/ perjalanan ke sekolah/gi,"Bas sekolah"],
    [/Rumah terbuka \/ kenduri/gi,"Rumah terbuka"],
    [/Pasar malam \/ bazaar/gi,"Pasar malam"],
    [/pelanggan \/ orang yang kau bantu/gi,"pelanggan yang kau layan"],
    [/Anak kau mula cakap ayat penuh \/ tanya soalan yang susah jawab\./gi,
      "Anak kau tanya soalan yang susah jawab masa makan."],
    [/Anak mula sekolah \/ masuk fasa baharu tahun ni\./gi,"Anak kau mula Darjah 1 tahun ni."],
    [/Jiran sebelah makin uzur \/ sunyi/gi,"Jiran sebelah makin uzur"],
    [/Pasar tani \/ gerai komuniti/gi,"Pasar tani"],
    [/Kau pergi sungai \/ pantai \/ taman di ([^.]+) dan duduk diam tengok air\./gi,
      "Kau pergi taman tasik di $1 dan duduk diam tengok air."],
    [/Pokok yang kau tanam \/ jaga/gi,"Pokok mangga yang kau tanam"],
    [/Telefon \/ permainan jadi dunia kedua kau/gi,"Permainan dalam telefon jadi dunia kedua kau"],
    [/Lalu depan sekolah \/ tempat lama/gi,"Lalu depan sekolah lama kau"],
    [/kongsi makanan \/ masa/gi,"kongsi makanan"],
    [/bagi tempat duduk \/ laluan/gi,"bagi tempat duduk"],
    [/bas rosak \/ LRT sesak \/ motor tak hidup/gi,"bas yang kau naik rosak di tengah jalan"],
    [/kerja tak siap \/ bising masa dia mengajar/gi,"kerja tak siap"],
    [/balik kampung \/ rumah keluarga lama/gi,"balik kampung"],
    [/datang tolong \/ makan/gi,"datang tolong angkat kerusi"],
    [/bunyi \/ gaya kau/gi,"cara kau hilang dalam dunia sendiri"],
    [/bisnes\/kerjaya/gi,"bisnes"],
    [/Mak\/Ayah/g,"Mak dan Ayah"],
    [/Penjaga\/keluarga/g,"keluarga"],
    [/penjaga \/ keluarga/gi,"keluarga"],
    [/Rumah \/ sewa/g,"Sewa rumah"],
    [/Kantin \/ jajan/g,"Jajan kantin"],
    [/Mainan \/ alat tulis/g,"Alat tulis"],
    [/Alat tulis \/ mainan/g,"Alat tulis"],
    [/Topup \/ telefon/g,"Topup telefon"],
    [/Keluar dengan kawan \/ hiburan/g,"Keluar dengan kawan"],
    [/Pakaian kecil \/ barang sendiri/g,"Pakaian kecil"],
    [/Keluarga \/ anak/g,"Belanja anak"],
    [/Sekolah \/ Kerja/g,"Sekolah dan kerja"],
    [/Sijil \/ TVET/g,"Sijil Kemahiran"],
    [/[Kk]erja sambilan \/ gig/g,"Kerja sambilan"],
    [/gig \/ sambilan/gi,"gig"],
    [/Elaun keluarga \/ biasiswa/g,"Elaun keluarga"],
    [/Sokongan keluarga \/ pengajian/g,"Sokongan keluarga"],
    [/Sokongan anak \/ keluarga/g,"Sokongan anak"],
    [/Ahli\/pelanggan/g,"Ahli"],
    [/telah mati\/bubar/g,"telah pergi"],
    [/sungai\/pesisir/g,"sungai"],
    [/kandang\/kebun/g,"kandang"],
    [/pelanggan\/ahli/g,"pelanggan"],
  ];
  for (const [re,repl] of pairs) s=s.replace(re,repl);
  return s;
}
function naturalText(input:any):string {
  let s = resolveSlashChoices(String(input ?? ""));
  s = s
    .replace(/Kesihatan jatuh ke sifar\.?/gi,"Kesihatannya makin merosot dan akhirnya dia meninggal dunia.")
    .replace(/\s*\((?:Islam|Hindu|Buddha|Kristian|Sikh|Tao|kepercayaan tradisional|tiada agama|lain-lain)\)/gi,"")
    .replace(/\bAgama:\s*(?:Islam|Hindu|Buddha|Kristian|Sikh|Tao|kepercayaan tradisional|tiada agama|lain-lain)\b/gi,"")
    .replace(/Kahwin sivil/g,"Kahwin").replace(/kahwin sivil/g,"kahwin")
    .replace(/berkahwin secara sivil/g,"berkahwin")
    .replace(/Pendaftaran sivil sahaja/g,"Daftar ringkas sahaja")
    .replace(/pendaftaran sivil/g,"pendaftaran")
    .replace(/±\s*/g,"lebih kurang ")
    .replace(/DRAFT\s*[\d.]+\s*(?:DUNIA SENANG FAHAM|LIVING WORLD)?/gi,"")
    .replace(/\bDraft\s*[\d.]+\s*(?:Enjin|Living World)?\b/g,"")
    .replace(/Memori Enjin/g,"Kenangan").replace(/Ujian Enjin/g,"Semak Permainan")
    .replace(/\b[Ee]njin\b/g,"permainan")
    .replace(/Tier A/g,"Orang rapat").replace(/Tier B/g,"Kenalan")
    .replace(/Tier C agregat/g,"Orang sekeliling").replace(/Tier C/g,"Orang sekeliling")
    .replace(/\bNPC\b/g,"kenalan")
    .replace(/Validation criteria \(registry sebenar\)/g,"Semakan yang dibuat")
    .replace(/\b[Vv]alidation\b/g,"semakan").replace(/\b[Rr]egistry\b/g,"senarai semakan")
    .replace(/\b[Ii]nvariant\b/g,"peraturan asas")
    .replace(/\b[Bb]ehaviour\b/g,"kelakuan")
    .replace(/\b[Aa]utonomous\b/g,"mesin dan sistem")
    .replace(/\s*\(fiksyen\)/gi,"").replace(/\bfiksyen\b/gi,"")
    .replace(/Cuba Muat Save/g,"Cuba lagi")
    .replace(/Save lambat dimuatkan/g,"Permainan lambat dibuka")
    .replace(/save lambat dimuatkan/g,"permainan lambat dibuka")
    .replace(/\bAutosave\b/g,"Simpanan").replace(/\bautosave\b/g,"simpanan")
    .replace(/\bSave\b/g,"Simpanan").replace(/\bsave\b/g,"simpanan")
    .replace(/\bLoading\b/g,"Sedang buka permainan").replace(/\bloading\b/g,"sedang buka permainan")
    .replace(/\b[Bb]oot\b/g,"mula").replace(/\b[Ff]allback\b/g,"pilihan lain")
    .replace(/\b[Mm]igrasi\b/g,"simpanan lama").replace(/\bmigration\b/gi,"simpanan lama")
    .replace(/\b[Tt]rigger\b/g,"bila berlaku").replace(/\b[Aa]ction\b/g,"tindakan")
    .replace(/\bprobability\b/gi,"peluang").replace(/\bconsequence\b/gi,"kesan")
    .replace(/\bcooldown\b/gi,"jarak masa").replace(/\bcap maksimum\b/gi,"had")
    .replace(/\bpanel debug\b/gi,"semakan").replace(/\bdebug\b/gi,"semakan")
    .replace(/\b[Aa]udit\b/g,"semakan").replace(/\b[Tt]emplate\b/g,"ayat")
    .replace(/\bbeat\b/gi,"cerita").replace(/\b[Cc]allback\b/g,"susulan")
    .replace(/\bArc\b/g,"Kisah").replace(/\barc\b/g,"kisah")
    .replace(/\b[Dd]irector\b/g,"permainan")
    .replace(/infrastruktur/gi,"jalan dan kemudahan")
    .replace(/kesihatan awam/gi,"klinik dan hospital")
    .replace(/\binflasi\b/gi,"harga barang").replace(/\bpengangguran\b/gi,"susah dapat kerja")
    .replace(/\bekosistem\b/gi,"alam sekitar")
    .replace(/\bstatistik\b/gi,"keadaan")
    .replace(/\breconcile\b/gi,"semak jumlah")
    .replace(/Subjek SPM \(JSON\)/g,"Subjek SPM").replace(/\bJSON\b/g,"")
    .replace(/\bSeed hidup\b/g,"Nombor semakan").replace(/\bSEED UJIAN\b/g,"NOMBOR SEMAKAN")
    .replace(/\bseed\b/gi,"nombor semakan")
    .replace(/\bPASS\b/g,"Lulus").replace(/\bFAIL\b/g,"Gagal")
    .replace(/\bSkipped\b/g,"Dilangkau")
    .replace(/▶ Run /g,"▶ Semak ").replace(/\bRun Ujian\b/g,"Semak")
    .replace(/Test coverage/g,"Liputan semakan").replace(/\btest cases\b/gi,"semakan")
    .replace(/\bTest\b/g,"Semakan").replace(/\btest\b/g,"semakan")
    .replace(/(\d) ms\b/g,"$1 milisaat")
    .replace(/\s{2,}/g," ").replace(/\s+([.,;:])/g,"$1").trim();
  return s;
}

/* ================= DRAFT 3.0.2 LOGIK AGAMA =================
   Etnik ≠ agama. Melayu (bin/binti) lazimnya Islam; India boleh Hindu/
   Kristian/Islam/Sikh/Buddha; Cina Buddha/Kristian/Tao/Islam/tiada;
   Sabah/Sarawak Kristian/Islam/tradisional. Islam + bukan Islam tidak
   boleh terus tunang/kahwin di Malaysia dalam permainan — perlu
   perbualan awal dan keputusan masuk Islam yang ambil masa, tanpa
   paksaan. Bukan Islam + bukan Islam boleh kahwin sivil selepas
   bincang majlis, amalan dan anak. Jodoh rawak utamakan agama sama. */
type Religion = "Islam"|"Hindu"|"Buddha"|"Kristian"|"Sikh"|"Tao"
  |"kepercayaan tradisional"|"tiada agama"|"lain-lain";
const RELIGIONS:Religion[] = ["Islam","Hindu","Buddha","Kristian","Sikh","Tao",
  "kepercayaan tradisional","tiada agama","lain-lain"];
type ReligionProfile = {religion:Religion; religiosity:number; familyOpenness:number; practices:string[]};
function practicesFor(religion:Religion, religiosity:number):string[] {
  const kuat = religiosity>=65, sederhana = religiosity>=35;
  switch(religion){
    case "Islam": return ["makanan halal",...(sederhana?["puasa Ramadan"]:[]),
      ...(kuat?["pantang alkohol","Aidilfitri & Aidiladha"]:["Aidilfitri"])];
    case "Hindu": return ["Deepavali",...(kuat?["Thaipusam","vegetarian"]:sederhana?["vegetarian pada hari tertentu"]:[])];
    case "Buddha": return ["Wesak",...(sederhana?["amalan keluarga"]:[]),...(kuat?["vegetarian pada hari tertentu"]:[])];
    case "Kristian": return ["Krismas",...(kuat?["gereja","Good Friday"]:sederhana?["Good Friday"]:[])];
    case "Sikh": return ["Vaisakhi",...(kuat?["gurdwara","vegetarian"]:[])];
    case "Tao": return ["sembahyang keluarga",...(sederhana?["perayaan kuil"]:[])];
    case "kepercayaan tradisional": return ["adat keluarga","perayaan kampung"];
    case "tiada agama": return [];
    default: return ["perayaan keluarga"];
  }
}
function religionProfile(religion:Religion, rng?:()=>number):ReligionProfile {
  const r = rng||Math.random;
  const religiosity = religion==="tiada agama" ? Math.round(r()*20)
    : Math.round(22+r()*68);
  return { religion, religiosity,
    familyOpenness:Math.round(25+r()*65),
    practices:practicesFor(religion,religiosity) };
}
function religiosityLabel(v:number):string {
  return v>=65?"amalan tinggi":v>=35?"amalan sederhana":"amalan rendah";
}
function opennessLabel(v:number):string {
  return v>=65?"keluarga terbuka":v>=40?"keluarga sederhana terbuka":"keluarga agak tertutup";
}
function weightedReligion(group:NamaKumpulan, roll:number):Religion {
  const table:Record<NamaKumpulan,[Religion,number][]> = {
    Melayu:[["Islam",1]],
    India:[["Hindu",.55],["Kristian",.18],["Islam",.15],["Sikh",.07],["Buddha",.02],["lain-lain",.03]],
    Cina:[["Buddha",.38],["Kristian",.18],["Tao",.15],["tiada agama",.20],["Islam",.05],["lain-lain",.04]],
    Sabah:[["Kristian",.45],["Islam",.40],["kepercayaan tradisional",.08],["lain-lain",.07]],
    Sarawak:[["Kristian",.50],["Islam",.30],["kepercayaan tradisional",.12],["lain-lain",.08]],
  };
  let x = roll;
  for (const [rel,p] of table[group]){ x-=p; if (x<=0) return rel; }
  return table[group][table[group].length-1][0];
}
function religionForGroup(group:NamaKumpulan, rng?:()=>number):Religion {
  return weightedReligion(group,(rng||Math.random)());
}
const MUSLIM_GIVEN_M = ["Muhammad Amir","Ahmad Danial","Mohd Faiz","Abdul Rahman","Muhammad Irfan","Syed Ahmad"];
const MUSLIM_GIVEN_F = ["Nur Aisyah","Siti Fatimah","Aina Sofea","Nur Huda","Maryam","Khadijah"];
const SIKH_GIVEN_M = ["Harpreet Singh","Jaspreet Singh","Manpreet Singh","Gurpreet Singh","Rajinder Singh","Baljit Singh"];
const SIKH_GIVEN_F = ["Simran Kaur","Harleen Kaur","Jasleen Kaur","Manpreet Kaur","Gurleen Kaur","Rajwinder Kaur"];
const KRISTIAN_GIVEN:Record<string,[string[],string[]]> = {
  India:[["David Raj","Daniel Kumar","Samuel Raj","Joseph Anand","Michael Raj","Peter Kumar"],
         ["Mary Anne","Grace Priya","Sarah Anne","Esther Rani","Ruth Kavitha","Hannah Meera"]],
  Cina:[["David","Daniel","Samuel","Joseph","Michael","Peter"],
        ["Grace","Mary","Sarah","Esther","Ruth","Hannah"]],
};
function givenForReligion(group:NamaKumpulan, religion:Religion, gender:string, idx:number):string {
  const pool = givenPoolFor(group,religion,gender);
  return pool[((idx%pool.length)+pool.length)%pool.length];
}
function fatherFirstFor(group:NamaKumpulan, religion:Religion, pickFn:<T>(a:T[])=>T):string {
  return pickFn(fatherFirstPool(group,religion));
}
/* Nama seorang manusia (NPC autonomi, pasangan, kenalan): nama
   diberi tidak sama dengan patronimiknya sendiri, dan tidak sama
   dengan mana-mana nama dalam set terlarang keluarga pemanggil. */
function namedIdentity(rng:()=>number, group:NamaKumpulan, religion:Religion, gender:string,
  forbidden:Set<string>=new Set())
  :{name:string;given:string;fatherFirst:string;surname:string} {
  const built = buildPersonName(group,religion,gender,new Set(forbidden),rng);
  return { given:built.given, fatherFirst:built.fatherFirst, surname:built.surname,
    name:built.full };
}
/* Infer agama daripada penanda nama yang jelas sahaja; selebihnya
   ikut kumpulan keluarga secara deterministik (save lama stabil). */
function inferReligionFromName(name:string, group?:string):Religion|null {
  const n = ` ${name.toLowerCase()} `;
  if (/\b(bin|binti)\b/.test(n)) return "Islam";
  if (/\b(singh|kaur)\b/.test(n)) return "Sikh";
  if (/\b(muhammad|mohd|ahmad|abdul|syed|sheikh|aisyah|fatimah|khadijah|maryam|nur| siti |aina sofea)\b/.test(n)
      && /\b(a\/l|a\/p|bin|binti)\b/.test(n)) return "Islam";
  if (group==="Melayu") return "Islam";
  return null;
}
function deterministicReligion(name:string, group?:string):Religion {
  const inferred = inferReligionFromName(name,group);
  if (inferred) return inferred;
  const g = (NAMA_KUMPULAN as string[]).includes(group||"") ? group as NamaKumpulan : "Melayu";
  let h = 0; for (let i=0;i<name.length;i++) h=(h*31+name.charCodeAt(i))>>>0;
  return weightedReligion(g,(h%1000)/1000);
}
function deterministicProfile(name:string, group?:string):ReligionProfile {
  let h = 7; for (let i=0;i<name.length;i++) h=(h*37+name.charCodeAt(i))>>>0;
  const religion = deterministicReligion(name,group);
  const religiosity = religion==="tiada agama" ? h%20 : 25+(h%65);
  return { religion, religiosity, familyOpenness:25+((h>>4)%65),
    practices:practicesFor(religion,religiosity) };
}
function childReligionOf(a:Religion, b:Religion, rng:()=>number=Math.random):Religion {
  if (a===b) return a;
  if (a==="Islam"||b==="Islam") return "Islam";
  return rng()<0.5 ? a : b; /* persetujuan ibu bapa */
}
function marriageRule(a:Religion, b:Religion)
  :{eligible:boolean;kind:"nikah"|"sivil"|null;mixedIslam:boolean;same:boolean} {
  const same = a===b;
  const mixedIslam = (a==="Islam")!==(b==="Islam");
  if (mixedIslam) return {eligible:false,kind:null,mixedIslam:true,same:false};
  return {eligible:true,kind:a==="Islam"?"nikah":"sivil",mixedIslam:false,same};
}
function compatibleGroups(religion:Religion):NamaKumpulan[] {
  switch(religion){
    case "Islam": return ["Melayu","Melayu","India","Cina","Sabah","Sarawak"];
    case "Hindu": case "Sikh": return ["India"];
    case "Buddha": return ["Cina","Cina","India"];
    case "Kristian": return ["Sabah","Sarawak","Cina","India"];
    case "Tao": return ["Cina"];
    case "kepercayaan tradisional": return ["Sabah","Sarawak"];
    case "tiada agama": return ["Cina","India","Sabah","Sarawak"];
    default: return ["India","Cina","Sabah","Sarawak"];
  }
}
/* Calon serius rawak: ~85% agama sama (Islam hampir selalu Islam),
   selebihnya kes berbeza yang dibincang awal — bukan kejutan kahwin. */
function seriousCandidateReligion(playerReligion:Religion, rng:()=>number):Religion {
  const sameP = playerReligion==="Islam" ? 0.88 : 0.85;
  if (rng()<sameP) return playerReligion;
  const others = RELIGIONS.filter(r=>r!==playerReligion);
  return others[Math.floor(rng()*others.length)];
}
function conversionWillingness(p:{religiosity:number;familyOpenness:number;
  closeness?:number;personality?:string[]}):number {
  let prob = 0.42 + (p.familyOpenness-50)/220 - Math.max(0,p.religiosity-55)/160
    + ((p.closeness??60)-60)/300;
  if (p.personality?.includes("Peramah")) prob+=0.05;
  if (p.personality?.includes("Berhati-hati")) prob-=0.04;
  return Math.max(0.08,Math.min(0.85,prob));
}
function decideConversion(p:{religiosity:number;familyOpenness:number;
  closeness?:number;personality?:string[]}, rng:()=>number, bonus=0)
  :"sanggup"|"tidak"|"perlu_masa" {
  const roll = rng();
  const yes = conversionWillingness(p)+bonus;
  if (roll<yes) return "sanggup";
  if (roll<yes+0.28) return "perlu_masa";
  return "tidak";
}
/* Perayaan/amalan ikut agama & latar — sekali-sekala, bukan ceramah. */
function festivalNote(g:Game):string|null {
  const rel = g.religion||"lain-lain";
  const group = familyGroupOf(g);
  if (group==="Cina" && Math.random()<0.4)
    return "Tahun Baharu Cina tahun ni keluarga berkumpul makan besar — budaya keluarga, bukan semestinya soal agama.";
  if (g.state==="Sabah" && Math.random()<0.4)
    return "Kaamatan disambut meriah di kawasan kau tahun ni, dan keluarga ikut serta ikut latar masing-masing.";
  if (g.state==="Sarawak" && Math.random()<0.4)
    return "Gawai tahun ni rumah keluarga penuh tetamu dan cerita lama sampai lewat malam.";
  switch(rel){
    case "Islam": return g.religiosity>=35
      ? "Ramadan tahun ni kau cuba puasa dan berbuka dengan keluarga bila sempat. Aidilfitri lepas tu rasa lain macam tenangnya."
      : "Aidilfitri tahun ni kau balik jumpa keluarga dan makan rendang sampai puas.";
    case "Hindu": return g.religiosity>=65
      ? "Deepavali dan Thaipusam tahun ni kau ikut keluarga betul-betul, termasuk makan vegetarian pada hari tertentu."
      : "Deepavali tahun ni rumah terang dengan lampu dan kuih, dan keluarga berkumpul sampai malam.";
    case "Buddha": return "Wesak tahun ni kau ikut keluarga buat amalan dan sedekah kecil-kecilan.";
    case "Kristian": return g.religiosity>=65
      ? "Krismas dan Good Friday tahun ni kau ke gereja dengan keluarga, lepas tu makan sama-sama di rumah."
      : "Krismas tahun ni keluarga berkumpul, tukar hadiah kecil dan makan sampai kenyang.";
    case "Sikh": return g.religiosity>=65
      ? "Vaisakhi tahun ni kau ke gurdwara dengan keluarga dan tolong sediakan makanan untuk orang ramai."
      : "Vaisakhi tahun ni keluarga berkumpul dan kau makan langar sampai puas.";
    case "Tao": return "Tahun ni kau ikut keluarga sembahyang dan ziarah kuil masa perayaan.";
    case "kepercayaan tradisional": return "Perayaan kampung tahun ni kau ikut adat keluarga dan dengar cerita orang tua-tua.";
    default: return null;
  }
}

/* ================= DRAFT 2.0 SIMULATION ENGINE =================
   Satu model Character untuk pemain & NPC, seeded RNG (mulberry32),
   konfigurasi ekonomi ECON (angka permainan, BUKAN statistik rasmi),
   registry logik NPC executable, dan simulasi besar untuk panel ujian. */

function mulberry32(seed:number):()=>number {
  let a = seed >>> 0;
  return function(){
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Rng = ()=>number;
const rPick = <T,>(rng:Rng, arr:T[]):T => arr[Math.floor(rng()*arr.length)];
const rInt = (rng:Rng,a:number,b:number) => Math.floor(a + rng()*(b-a+1));
function rNormal(rng:Rng, mean:number, sd:number):number {
  let u=0,v=0; while(!u)u=rng(); while(!v)v=rng();
  return mean + sd*Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);
}

const ECON = {
  gajiMinimum:1700,
  kosNegeri:{tinggi:26400, sederhana:18000, rendah:14400},      // sewa+asas setahun
  belanjaIbuBapa:6000, belanjaPelajar:6000,
  gigMedian:800, gigMin:200, gigMaks:1600,
  hadHutangKeluarga:5000, hadHutangNpc:8000,
  ptptnDiplomaSetahun:8000, ptptnIjazahSetahun:12000,
  kwspMajikan:0.13, kwspPekerja:0.11,
  cukaiAmbang:42000, cukaiKadar:0.05,                            // proksi permainan
  umurPencen:60, inflasi:0.02, bufferTunai:3000,
  hargaMotor:9000, hargaKereta:45000, depositRumah:15000,
  modalBisnes:10000, sokonganKeluargaPencen:2400,
};
function livingCostState(state:string):number {
  return HIGH_COST.includes(state)?ECON.kosNegeri.tinggi
    : MID_COST.includes(state)?ECON.kosNegeri.sederhana:ECON.kosNegeri.rendah;
}

const TRAITS12 = ["Pemalu","Peramah","Rajin","Malas","Berdisiplin","Pemurah",
  "Kedekut","Berani","Berhati-hati","Bercita-cita tinggi","Pendiam","Panas baran"];
const INTERESTS = ["Bola sepak","Memasak","Muzik","Membaca","Berkebun","Memancing",
  "Teknologi","Seni","Sukan","Filem","Kembara","Perniagaan","Sains","Bahasa","Kereta","Fotografi"];

/* 24 pekerjaan Malaysia: kelayakan minimum + gaji mula median sebulan (konfigurasi permainan) */
const JOBS20:{title:string;qual:string;monthly:number;formal:boolean}[] = [
  {title:"Doktor",qual:"Ijazah",monthly:5200,formal:true},
  {title:"Peguam",qual:"Ijazah",monthly:4200,formal:true},
  {title:"Arkitek",qual:"Ijazah",monthly:4000,formal:true},
  {title:"Jurutera",qual:"Ijazah",monthly:3800,formal:true},
  {title:"Software Developer",qual:"Ijazah",monthly:3900,formal:true},
  {title:"Akauntan",qual:"Ijazah",monthly:3600,formal:true},
  {title:"Pegawai Bank",qual:"Ijazah",monthly:3400,formal:true},
  {title:"Guru",qual:"Ijazah",monthly:3200,formal:true},
  {title:"Penjawat Awam",qual:"Diploma",monthly:2600,formal:true},
  {title:"Jururawat",qual:"Diploma",monthly:2500,formal:true},
  {title:"Juruteknik",qual:"Sijil Kemahiran",monthly:2300,formal:true},
  {title:"Polis",qual:"SPM",monthly:2100,formal:true},
  {title:"Tentera",qual:"SPM",monthly:2100,formal:true},
  {title:"Chef",qual:"Sijil Kemahiran",monthly:2400,formal:true},
  {title:"Peniaga",qual:"SPM",monthly:2200,formal:false},
  {title:"Usahawan",qual:"SPM",monthly:2600,formal:false},
  {title:"Freelancer",qual:"Diploma",monthly:2400,formal:false},
  {title:"Pemandu",qual:"SPM",monthly:2000,formal:true},
  {title:"Pekerja Kilang",qual:"Tiada SPM",monthly:1750,formal:true},
  {title:"Pembantu Kedai",qual:"Tiada SPM",monthly:1720,formal:true},
  {title:"Rider Penghantar",qual:"Tiada SPM",monthly:1900,formal:false},
  {title:"Petani",qual:"Tiada SPM",monthly:1600,formal:false},
  {title:"Nelayan",qual:"Tiada SPM",monthly:1650,formal:false},
  {title:"Pengawal Keselamatan",qual:"SPM",monthly:1850,formal:true},
];
const QUAL_RANK:Record<string,number> = {"Tiada SPM":0,"SPM":1,"Sijil Kemahiran Asas":1,
  "Sijil Kemahiran":2,"STPM":2,"Matrikulasi":2,"Diploma":3,"Ijazah":4,"Pascasiswazah":5};
function jobsForQual(qual:string){ return JOBS20.filter(j=>(QUAL_RANK[j.qual]??0)<=(QUAL_RANK[qual]??0)); }
function salaryForQual(qual:string, rng:Rng, state:string):number {
  const [lo,hi] = salaryRangeMonthly(qual);
  const mult = HIGH_COST.includes(state)?1.15:MID_COST.includes(state)?1:0.92;
  return Math.max(ECON.gajiMinimum, Math.round((lo+rng()*(hi-lo))*mult/10)*10)*12;
}

type MemRec = {age:number; type:string; text:string; weight:number};
type RelRec = {id:string; kind:string; trust:number; closeness:number; status:string; conflicts:number; history:string[]};
type Tx = {age:number; label:string; amount:number; balance:number; category?:string};
/* Draft 2.1 — ringkasan kewangan tahun lepas yang boleh reconcile:
   cashEnd = cashStart + income + loanIn − totalExpenses − debtPaid − assetBuy + assetSell */
type FinanceSummary = {
  age:number; income:number; incomeLabel:string;
  expenses:Record<string,number>; totalExpenses:number;
  debtPaid:number; loanIn:number; assetBuy:number; assetSell:number;
  cashChange:number; cashStart:number; cashEnd:number; note:string;
};
type Character = {
  /* Draft 3.0: manusia kekal model ini; entiti lain dalam worldState.entities */
  entityKind?:EntityKind; species?:string;
  id:string; name:string; gender:string; age:number; alive:boolean; deathAge:number|null;
  birthState:string; state:string; familyBg:string; familyEcon:string;
  personality:string[]; interests:string[];
  bahagia:number; kesihatan:number; pintar:number; rupa:number; disiplin:number;
  ambisi:number; sosial:number; pemurah:number; berani:number;
  education:string; spmCredits:number; bmCredit:boolean;
  job:string|null; salary:number; formal:boolean; yearsExp:number; prestasi:number;
  cash:number; debt:number; ptptn:number; kwsp:number; assets:string[]; business:boolean;
  marital:string; spouseId:string|null; children:number;
  parents:string[]; siblings:string[]; friendCount:number;
  relations:RelRec[]; memory:MemRec[]; history:string[];
  tier:"A"|"B"|"C"; relationToPlayer:string; trust:number; closeness:number;
  goal:string; retired:boolean;
  /* Draft 3.0.2 Logik Agama — semua manusia ada field ini */
  religion:Religion; religiosity:number; familyOpenness:number; practices:string[];
  religionProcess?:{partnerId?:string; partnerReligion:Religion; yearsLeft:number;
    willConvert:boolean; convertingSelf:boolean}|null;
  /* salary NPC ialah gaji BULANAN (RM/bulan), bukan tahunan */
  lastIncome?:number; lastExpenses?:Record<string,number>;
  /* Draft 2.3 Tambah NPC */
  left?:boolean; metAge?:number; addedVia?:string;
  /* Sebelah keluarga datuk/nenek ditetapkan sekali dan kekal:
     label paparan sentiasa "Datuk/Nenek sebelah Mak/Ayah" yang spesifik. */
  grandparentSide?:"Mak"|"Ayah";
  deathCause?:string;
};
function npcSalaryCap(title:string|null):number {
  const def = JOBS20.find(j=>j.title===title);
  return def ? def.monthly*2 : 15000;
}
function npcCashCap(age:number):number {
  if (age<7) return 50;
  if (age<13) return 200;
  if (age<18) return 1000;
  return Infinity;
}
let charSeq = 0;
function npcIdentity(rng:Rng, gender:string, state?:string):{name:string;group:NamaKumpulan;religion:Religion} {
  const group = state ? groupForState(state,rng) : rPick(rng, NAMA_KUMPULAN);
  const religion = religionForGroup(group, rng);
  return { name:namedIdentity(rng,group,religion,gender).name, group, religion };
}
function npcName(rng:Rng, gender:string):string {
  return npcIdentity(rng,gender).name;
}
function educationForAge(age:number, pintar:number):string {
  if (age<3) return "Belum bersekolah";
  if (age<7) return "Tadika";
  if (age<13) return "Sekolah Rendah";
  if (age<=17) return "Sekolah Menengah";
  if (pintar>=78) return "Ijazah";
  if (pintar>=62) return "Diploma";
  if (pintar>=48) return "SPM";
  if (pintar>=35) return "Sijil Kemahiran";
  return "Tiada SPM";
}
function makeCharacter(rng:Rng, over:Partial<Character>={}):Character {
  const gender = over.gender || (rng()<0.5?"Lelaki":"Perempuan");
  const age = over.age ?? rInt(rng,0,80);
  const pintar = over.pintar ?? clamp(rNormal(rng,55,16));
  const education = over.education || educationForAge(age,pintar);
  const state = over.state || rPick(rng,STATES);
  const working = age>=18 && age<ECON.umurPencen && rng()<0.68;
  const jobDef = working ? rPick(rng, jobsForQual(education)) : null;
  /* gaji NPC disimpan bulanan: cth arkitek berpengalaman ~RM5,000–8,000/bulan */
  const salary = jobDef ? Math.min(npcSalaryCap(jobDef.title),
    Math.max(jobDef.formal?ECON.gajiMinimum:1200, Math.round(jobDef.monthly*(0.85+rng()*0.7)/10)*10)) : 0;
  const married = age>=24 && rng()<Math.min(0.85,(age-20)/30);
  const econBg = over.familyEcon || rPick(rng,["B40","M40","T20"]);
  const econMult = econBg==="T20"?1.8:econBg==="M40"?1:0.55;
  /* tunai awal ikut umur: kanak-kanak hanya duit poket kecil */
  const startCash = age<7 ? Math.round(rng()*30)
    : age<13 ? Math.round((10+rng()*90)*econMult)
    : age<18 ? Math.round((50+rng()*400)*econMult)
    : age<23 && !jobDef ? Math.round((200+rng()*1800)*econMult)
    : jobDef ? Math.round(salary*(0.5+rng()*4)*econMult)
    : age>=ECON.umurPencen ? Math.round((1000+rng()*20000)*econMult)
    : Math.round((300+rng()*4000)*econMult);
  const traits = [...TRAITS12].sort(()=>rng()-0.5).slice(0,3);
  const ident = over.name ? null : npcIdentity(rng,gender,state);
  const npcNameFinal = over.name || ident!.name;
  const npcGroup = over.familyBg || ident?.group || "Melayu";
  const npcReligion:Religion = over.religion || ident?.religion
    || deterministicReligion(npcNameFinal, npcGroup);
  const npcProfile = religionProfile(npcReligion, rng);
  const c:Character = {
    entityKind:"human", species:"Manusia",
    id:"npc-"+(++charSeq)+"-"+Math.floor(rng()*1e9).toString(36),
    name:npcNameFinal, gender, age, alive:true, deathAge:null,
    birthState:over.birthState||state, state,
    familyBg:npcGroup, familyEcon:econBg,
    religion:npcReligion,
    religiosity:over.religiosity ?? npcProfile.religiosity,
    familyOpenness:over.familyOpenness ?? npcProfile.familyOpenness,
    practices:over.practices || practicesFor(npcReligion, over.religiosity ?? npcProfile.religiosity),
    religionProcess:over.religionProcess ?? null,
    personality:over.personality||traits,
    interests:over.interests||[...INTERESTS].sort(()=>rng()-0.5).slice(0,2),
    bahagia:clamp(rNormal(rng,62,14)), kesihatan:clamp(rNormal(rng,age>60?62:80,13)),
    pintar, rupa:clamp(rNormal(rng,55,15)),
    disiplin:clamp(rNormal(rng,traits.includes("Rajin")||traits.includes("Berdisiplin")?68:traits.includes("Malas")?38:55,14)),
    ambisi:clamp(rNormal(rng,traits.includes("Bercita-cita tinggi")?78:52,16)),
    sosial:clamp(rNormal(rng,traits.includes("Peramah")?75:traits.includes("Pemalu")||traits.includes("Pendiam")?35:55,15)),
    pemurah:clamp(rNormal(rng,traits.includes("Pemurah")?80:traits.includes("Kedekut")?25:52,16)),
    berani:clamp(rNormal(rng,traits.includes("Berani")?78:traits.includes("Berhati-hati")?30:52,16)),
    education, spmCredits: age>17?Math.max(0,Math.min(8,Math.round((pintar-25)/9+rNormal(rng,0,1)))):0,
    bmCredit: pintar>=42,
    job:jobDef?jobDef.title:null, salary, formal:jobDef?jobDef.formal:false,
    yearsExp:jobDef?rInt(rng,0,Math.max(0,age-22)):0, prestasi:clamp(rNormal(rng,60,15)),
    cash:Math.min(npcCashCap(age),Math.max(0,startCash)),
    debt:age>=18&&rng()<0.22?rInt(rng,300,6000):0,
    ptptn:(education==="Diploma"||education==="Ijazah")&&rng()<0.6?rInt(rng,4000,30000):0,
    kwsp:age>30&&jobDef?.formal?rInt(rng,5000,90000):0,
    assets:[...(age>30&&rng()<0.45?["Rumah"]:[]),...(age>22&&rng()<0.55?["Kereta"]:[])],
    business:rng()<0.06,
    marital:married?"Berkahwin":"Bujang", spouseId:null,
    children:married?Math.max(0,Math.round(rNormal(rng,1.7,1.1))):0,
    parents:[], siblings:[], friendCount:rInt(rng,1,9),
    relations:[], memory:[], history:[],
    tier:"C", relationToPlayer:"Penduduk latar", trust:50, closeness:0,
    goal:rPick(rng,["Naik pangkat","Beli rumah","Simpan untuk anak","Mulakan bisnes","Jaga ibu bapa","Sambung belajar","Hidup tenang","Langsai hutang"]),
    retired:age>=ECON.umurPencen,
  };
  return {...c, ...over, id:over.id||c.id};
}
function pushMemory(c:Character, type:string, text:string, weight=1){
  c.memory.push({age:c.age,type,text,weight});
  if (c.memory.length>40) c.memory.splice(0,c.memory.length-40);
}
function pushHistory(c:Character, text:string){
  c.history.push(`Umur ${c.age}: ${text}`);
  if (c.history.length>30) c.history.splice(0,c.history.length-30);
}
/* Pemain dan ibu bapa/kawan (Person lama) dipetakan ke model Character yang sama. */
function playerCharacter(g:Game):Character {
  return makeCharacter(mulberry32(g.seed||1),{
    id:"player", name:g.name, gender:g.gender, age:g.age, alive:!g.dead,
    birthState:g.state, state:g.state, familyBg:g.asalNama, familyEcon:g.family,
    personality:g.personality||[], interests:g.interests||[],
    bahagia:g.stats.kebahagiaan, kesihatan:g.stats.kesihatan, pintar:g.stats.kepintaran,
    rupa:g.stats.penampilan, disiplin:g.stats.disiplin,
    education:g.qualification, spmCredits:g.spm?.credits||0,
    bmCredit:g.spm?spmMark(g.spm,"Bahasa Melayu")>=50:false,
    job:g.job?.title||null, salary:g.job?Math.round(g.job.salary/12):0, formal:!!g.job?.formal,
    cash:Math.max(0,g.cash), debt:(g.debtFamily||0)+(g.debtCard||0), ptptn:g.ptptn, kwsp:g.kwsp,
    marital:g.spouseId?"Berkahwin":"Bujang", spouseId:g.spouseId, children:g.childrenCount||0,
    tier:"A", relationToPlayer:"Pemain", retired:g.retired,
    religion:g.religion||"lain-lain", religiosity:g.religiosity??50,
    familyOpenness:g.familyOpenness??50, practices:g.practices||[],
  });
}

/* ---------- Registry logik NPC executable ----------
   Dibina daripada jadual domain sebenar × parameter berbeza, bukan salinan nama.
   Setiap logik: id unik, kategori, trigger boleh dinilai, exclusion, input,
   decision rule (kebarangkalian + personaliti), action, kesan statistik,
   kesan NPC lain, dan test case executable (lihat runRegistryTests). */
type NpcRule = {
  id:string; name:string; category:string; trigger:string; exclusion:string;
  input:string; decision:string; action:string; minAge:number; maxAge:number;
  need:string; trait:string; prob:number;
  eff:Record<string,number>; otherEff:Record<string,number>; test:string;
};
const RULE_CATS = ["Personaliti","Keluarga","Pendidikan","Kerjaya","Kewangan","Sosial",
  "Percintaan","Kesihatan","Aktiviti Harian","Keputusan","Interaksi Pemain","Memori"] as const;

function buildNpcRegistry():NpcRule[] {
  const rules:NpcRule[] = [];
  const add = (category:string, name:string, minAge:number, maxAge:number, need:string,
    trait:string, prob:number, eff:Record<string,number>, action:string,
    otherEff:Record<string,number>={}) => {
    const n = rules.filter(r=>r.category===category).length+1;
    rules.push({
      id:`NPC-${category.replace(/[^A-Z]/gi,"").slice(0,4).toUpperCase()}-${String(n).padStart(3,"0")}`,
      name, category, minAge, maxAge, need, trait, prob, eff, otherEff, action,
      trigger:`hidup, umur ${minAge}–${maxAge}${need!=="tiada"?`, perlu: ${need}`:""}`,
      exclusion:`mati, umur luar ${minAge}–${maxAge}${need!=="tiada"?`, atau syarat "${need}" tidak dipenuhi`:""}`,
      input:"umur, personaliti, kewangan, hubungan, kesihatan, memori",
      decision:`kebarangkalian asas ${Math.round(prob*100)}% ± personaliti (${trait}) ± konteks`,
      test:`NPC sintetik umur ${Math.min(maxAge,Math.max(minAge,30))} memenuhi trigger → kesan state berubah; NPC mati → ditolak exclusion`,
    });
  };
  /* Personaliti 100 = 10 trait × 10 konteks keputusan */
  const persCtx:[string,string,number,Record<string,number>][] = [
    ["di tempat kerja","kerja",0,{disiplin:1,prestasi:2}],["dengan keluarga","tiada",0,{bahagia:2,closeness:2}],
    ["bila diminta pinjam duit","tunai",18,{pemurah:1,cash:-150}],["bila ada peluang baharu","tiada",16,{ambisi:2,berani:1}],
    ["bila konflik berlaku","konflik",10,{bahagia:-2,trust:-2}],["bila belajar benda baharu","tiada",6,{pintar:2,disiplin:1}],
    ["di majlis sosial","tiada",10,{sosial:2,bahagia:2}],["bila buat keputusan duit","tunai",18,{disiplin:2,cash:120}],
    ["bila kesihatan merosot","sakit",18,{kesihatan:2,disiplin:1}],["bila kawan perlukan bantuan","kawan",10,{bahagia:2,closeness:3}],
  ];
  for (const trait of TRAITS12.slice(0,10))
    for (const [ctx,need,minAge,eff] of persCtx) {
      const sign = (trait==="Malas"||trait==="Kedekut"||trait==="Panas baran"||trait==="Pemalu")?-1:1;
      const e:Record<string,number>={}; for(const k in eff) e[k]=k==="cash"?eff[k]:eff[k]*sign||1;
      add("Personaliti",`${trait} ${ctx}`,minAge,90,need,trait,0.35,e,
        `Bertindak ikut sifat ${trait} ${ctx}`,{closeness:sign});
    }
  /* Keluarga 100 = 10 jenis hubungan × 10 tindakan */
  const relKinds = ["Mak","Ayah","Adik-beradik","Pasangan","Anak","Saudara","Mertua","Sepupu","Anak saudara","Datuk nenek"];
  const famActs:[string,Record<string,number>,Record<string,number>][] = [
    ["ziarah dan makan bersama",{bahagia:3,closeness:3},{bahagia:2}],["hulur duit belanja",{cash:-200,closeness:3},{cash:200,bahagia:2}],
    ["jaga masa sakit",{kesihatan:-1,closeness:4},{kesihatan:2}],["bergaduh pasal harta",{bahagia:-3,trust:-3},{bahagia:-3,trust:-3}],
    ["berdamai selepas konflik",{bahagia:3,trust:4},{bahagia:3,trust:4}],["tolong jaga anak",{bahagia:1,closeness:2},{bahagia:3}],
    ["minta nasihat hidup",{pintar:1,trust:2},{closeness:2}],["raikan hari lahir",{bahagia:3,cash:-80},{bahagia:3}],
    ["simpan rahsia keluarga",{trust:3,disiplin:1},{trust:2}],["putuskan hubungan sementara",{bahagia:-2,closeness:-4},{bahagia:-2,closeness:-4}],
  ];
  for (const rel of relKinds) for (const [act,eff,other] of famActs)
    add("Keluarga",`${rel}: ${act}`,5,95,"tiada",act.includes("hulur")?"Pemurah":act.includes("bergaduh")?"Panas baran":"Peramah",
      0.3,eff,`${act} dengan ${rel}`,other);
  /* Pendidikan 80 = 10 laluan × 8 tindakan */
  const eduPaths = ["Tadika","Sekolah Rendah","Sekolah Menengah","SPM","STPM","Matrikulasi","Asasi","Diploma","Ijazah","Sijil Kemahiran"];
  const eduActs:[string,Record<string,number>][] = [
    ["daftar dan mula belajar",{pintar:2,disiplin:1}],["ulang kaji bersungguh",{pintar:3,disiplin:2,bahagia:-1}],
    ["ponteng / leka",{pintar:-1,disiplin:-2,bahagia:1}],["minta bantuan cikgu",{pintar:2,trust:1}],
    ["sertai kelab / kokurikulum",{sosial:2,bahagia:2}],["gagal satu subjek, cuba lagi",{disiplin:2,bahagia:-2}],
    ["dapat keputusan cemerlang",{pintar:2,bahagia:3,ambisi:2}],["tamat pengajian",{pintar:2,ambisi:2,bahagia:2}],
  ];
  eduPaths.forEach((path,pi)=>{ for (const [act,eff] of eduActs)
    add("Pendidikan",`${path}: ${act}`,pi===0?3:pi===1?7:pi===2?13:pi===3?16:18,pi<3?17:45,
      pi>=3?"pelajar":"tiada",act.includes("ponteng")?"Malas":"Rajin",0.4,eff,`${act} dalam laluan ${path}`); });
  /* Kerjaya 100 = 20 pekerjaan × 5 tindakan */
  const jobActs:[string,string,Record<string,number>][] = [
    ["mohon jawatan","menganggur",{ambisi:1,disiplin:1}],["terima tawaran","menganggur",{bahagia:3,cash:300}],
    ["tolak tawaran","menganggur",{berani:1,bahagia:-1}],["berhenti kerja","kerja",{bahagia:1,cash:-400}],
    ["naik pangkat / gaji","kerja",{prestasi:3,cash:600,bahagia:3}],
  ];
  for (const job of JOBS20.slice(0,20)) for (const [act,need,eff] of jobActs)
    add("Kerjaya",`${job.title}: ${act}`,18,59,need,act.includes("naik")?"Bercita-cita tinggi":"Rajin",
      act.includes("naik")?0.12:0.3,eff,`${act} sebagai ${job.title} (kelayakan ${job.qual})`);
  /* Kewangan 100 = 20 instrumen/tindakan × 5 konteks */
  const finItems = ["Simpanan bank","Tabung kecemasan","KWSP sukarela","PTPTN","Hutang keluarga","Kad kredit","Pinjaman peribadi","Deposit rumah","Ansuran kereta","Ansuran motor","Modal bisnes","Pelaburan unit amanah","Emas","Takaful","Bajet bulanan","Duit raya","Zakat","Sewa rumah","Bil utiliti","Kos anak sekolah"];
  const finCtx:[string,Record<string,number>][] = [
    ["masa gaji masuk",{disiplin:2,cash:150}],["masa sempit",{bahagia:-1,debt:150}],
    ["lepas dapat bonus",{bahagia:2,cash:250}],["bila hutang menekan",{disiplin:2,debt:-200}],
    ["rancang jangka panjang",{ambisi:1,disiplin:2,cash:100}],
  ];
  for (const item of finItems) for (const [ctx,eff] of finCtx)
    add("Kewangan",`${item} ${ctx}`,18,85,eff.debt&&eff.debt<0?"hutang":"tunai",
      item.includes("derma")||item.includes("hadiah")?"Pemurah":"Berhati-hati",0.32,eff,`Urus ${item} ${ctx}`);
  /* Sosial 100 = 10 konteks × 10 tindakan */
  const socCtx = ["Kawan sekolah","Kawan universiti","Rakan sekerja","Jiran","Kawan masjid/surau","Geng sukan","Kawan online","Bekas kawan","Kenalan baharu","Komuniti setempat"];
  const socActs:[string,Record<string,number>][] = [
    ["lepak mamak",{bahagia:3,cash:-30,closeness:2}],["tolong masa susah",{closeness:4,cash:-100}],
    ["bergaduh kecil",{bahagia:-2,trust:-2}],["berdamai",{bahagia:2,trust:3}],
    ["kongsi peluang kerja",{ambisi:2,trust:2}],["pinjam barang",{trust:1,closeness:1}],
    ["lupa hari penting kawan",{closeness:-2,bahagia:-1}],["raikan kejayaan kawan",{bahagia:2,closeness:2}],
    ["jauhkan diri perlahan",{closeness:-3,sosial:-1}],["kenal­kan kawan baharu",{sosial:2,friendCount:1}],
  ];
  for (const ctx of socCtx) for (const [act,eff] of socActs)
    add("Sosial",`${ctx}: ${act}`,8,90,"kawan",act.includes("bergaduh")?"Panas baran":"Peramah",0.34,eff,`${act} dengan ${ctx}`,{closeness:1});
  /* Percintaan 100 = 10 peringkat × 10 tindakan */
  const loveStages = ["Berkenalan","Berbual rapat","Bercinta awal","Bercinta serius","Bertunang","Persiapan kahwin","Baru kahwin","Kahwin lama","Konflik pasangan","Berpisah / cerai"];
  const loveActs:[string,Record<string,number>][] = [
    ["luang masa berdua",{bahagia:3,closeness:3}],["bagi hadiah",{cash:-120,closeness:2}],
    ["bincang masa depan",{ambisi:1,trust:2}],["cemburu / salah faham",{bahagia:-3,trust:-2}],
    ["minta maaf dan baiki",{trust:3,bahagia:2}],["jumpa keluarga pasangan",{closeness:2,bahagia:1}],
    ["bincang kewangan bersama",{disiplin:2,trust:2}],["sokong kerjaya pasangan",{closeness:3,ambisi:1}],
    ["jaga pasangan sakit",{closeness:4,kesihatan:-1}],["buat keputusan besar bersama",{trust:3,disiplin:1}],
  ];
  loveStages.forEach((stage,si)=>{ for (const [act,eff] of loveActs)
    add("Percintaan",`${stage}: ${act}`,si<5?16:20,80,si>=4?"kahwin":"bujang",
      act.includes("cemburu")?"Panas baran":"Peramah",0.32,eff,`${act} pada peringkat ${stage}`,{bahagia:1}); });
  /* Kesihatan 80 = 16 keadaan/peringkat × 5 tindakan */
  const healthStates = ["Sihat cergas","Kurang tidur","Selsema / demam","Sakit belakang","Tekanan kerja","Kebimbangan","Berat naik","Kolesterol tinggi","Kencing manis terkawal","Darah tinggi","Kecederaan sukan","Kemalangan kecil","Pemulihan pembedahan","Uzur tua","Kurang bersenam","Mata rabun"];
  const healthActs:[string,Record<string,number>][] = [
    ["jumpa doktor / klinik",{kesihatan:3,cash:-80}],["ubah makan dan senam",{kesihatan:3,disiplin:2,rupa:1}],
    ["tangguh rawatan",{kesihatan:-3,bahagia:1}],["rehat secukupnya",{kesihatan:2,bahagia:2}],
    ["minta sokongan keluarga",{bahagia:2,kesihatan:1,closeness:2}],
  ];
  for (const hs of healthStates) for (const [act,eff] of healthActs)
    add("Kesihatan",`${hs}: ${act}`,6,100,hs==="Sihat cergas"?"sihat":"sakit","Berhati-hati",0.36,eff,`${act} semasa ${hs}`);
  /* Aktiviti Harian 80 aktiviti berbeza */
  const dailyActs = ["Jalan pagi di taman","Sarapan di gerai","Naik LRT ke kerja","Memasak di rumah","Basuh kereta","Berkebun hujung minggu","Main futsal","Tengok bola dengan kawan","Baca berita pagi","Solat / ibadat berjemaah","Tolong anak kerja sekolah","Pergi pasar tani","Cuci rumah","Layan drama bersiri","Main game online","Kemas bilik","Joging petang","Minum kopi dengan jiran","Baiki barang rosak","Susun bajet minggu ini","Pergi perpustakaan","Latihan muzik","Memancing di sungai","Berkelah dengan keluarga","Shopping barang dapur","Hantar anak ke sekolah","Rawatan gigi","Potong rambut","Bersihkan akuarium","Tanam pokok baharu","Belajar resipi baharu","Tulis jurnal","Meditasi / rehat minda","Kayuh basikal","Berenang","Main badminton","Kelas bahasa","Kelas memasak","Sukarelawan komuniti","Derma barang lama","Jual barang online","Beli buku baharu","Tonton filem","Karaoke dengan kawan","Lawatan muzium","Panjat bukit","Camping semalam","Road trip pendek","Balik kampung","Ziarah saudara","Buat kuih tradisional","Belajar coding","Latihan fotografi","Main catur","Bermain layang-layang","Pergi pantai","Mandi sungai","Tengok matahari terbenam","Bintang malam di kampung","Pasar malam","Bazaar Ramadan","Rumah terbuka raya","Majlis kenduri","Gotong-royong","Mesyuarat persatuan penduduk","Kelas memandu","Servis motor","Tukar tayar kereta","Isi borang rasmi","Bayar bil di kaunter","Pos barang","Ambil parcel","Jumpa pegawai bank","Semak penyata KWSP","Rancang cuti tahunan","Susun gambar lama","Telefon ibu bapa","Video call adik-beradik","Tulis kad ucapan","Beli bunga untuk pasangan","Sediakan bekal kerja"];
  dailyActs.slice(0,80).forEach((act,i)=>
    add("Aktiviti Harian",act,i%5===0?5:12,95,"tiada",i%3===0?"Rajin":"Peramah",0.5,
      {bahagia:2,kesihatan:i%4===0?1:0,sosial:i%3===0?1:0,cash:i%6===0?-40:0},act));
  /* Keputusan 60 = 12 dilema × 5 pilihan */
  const dilemmas = ["Tawaran kerja jauh","Bisnes berisiko","Pinjamkan duit besar","Berpindah negeri","Sambung belajar semula","Jaga ibu bapa uzur","Beli rumah sekarang","Tukar kerjaya","Kahwin awal atau tunggu","Anak atau kerjaya dulu","Bersara awal","Labur simpanan"];
  const dilemmaOpts:[string,Record<string,number>][] = [
    ["pilih berani",{berani:2,ambisi:2,cash:-200}],["pilih selamat",{disiplin:2,bahagia:1}],
    ["tangguh keputusan",{bahagia:-1,disiplin:1}],["minta nasihat orang dipercayai",{pintar:1,trust:2}],
    ["buat separuh jalan",{ambisi:1,disiplin:1,cash:-80}],
  ];
  for (const d of dilemmas) for (const [opt,eff] of dilemmaOpts)
    add("Keputusan",`${d}: ${opt}`,18,75,"tiada",opt.includes("berani")?"Berani":"Berhati-hati",0.3,eff,`${opt} dalam dilema ${d}`);
  /* Interaksi Pemain 50 = 10 interaksi × 5 respons NPC */
  const playerActs = ["Berkenalan","Berbual","Berkawan","Bagi hadiah","Bantu NPC","Bercinta","Aktiviti bersama","Bergaduh","Berdamai","Putuskan hubungan"];
  const npcResponses:[string,Record<string,number>][] = [
    ["sambut mesra",{bahagia:3,closeness:3,trust:2}],["sambut berhati-hati",{trust:1,closeness:1}],
    ["tolak sopan",{bahagia:-1,closeness:-1}],["terasa hati",{bahagia:-3,trust:-3}],
    ["ingat dalam memori lama",{trust:2,closeness:2}],
  ];
  for (const act of playerActs) for (const [resp,eff] of npcResponses)
    add("Interaksi Pemain",`Pemain ${act.toLowerCase()} → NPC ${resp}`,7,95,"tiada",
      resp.includes("terasa")?"Sensitif":resp.includes("mesra")?"Peramah":"Berhati-hati",0.4,eff,
      `Respons NPC (${resp}) bila pemain ${act.toLowerCase()}`,{bahagia:1});
  /* Memori 50 = 10 jenis memori × 5 tindak balas */
  const memTypes = ["Pemain pernah membantu","Pemain pernah menyakiti","Pernah berkawan rapat","Pernah bercinta","Konflik keluarga","Bekerja bersama","Pinjaman tidak dibayar","Jasa dibalas","Janji ditepati","Janji dimungkiri"];
  const memActs:[string,Record<string,number>][] = [
    ["balas jasa",{closeness:3,cash:-100,bahagia:2}],["jaga jarak",{closeness:-3,trust:-2}],
    ["maafkan perlahan",{trust:3,bahagia:2}],["ungkit masa sesuai",{trust:-1,bahagia:-1}],
    ["percaya semula",{trust:4,closeness:2}],
  ];
  for (const mt of memTypes) for (const [act,eff] of memActs)
    add("Memori",`${mt} → ${act}`,10,95,"memori",act.includes("jarak")?"Sensitif":"Setia",0.34,eff,
      `${act} kerana memori: ${mt}`,{trust:1});
  return rules;
}
const NPC_LOGIC_REGISTRY:NpcRule[] = buildNpcRegistry();
const RULES_BY_CAT:Record<string,NpcRule[]> = {};
for (const r of NPC_LOGIC_REGISTRY) (RULES_BY_CAT[r.category] ||= []).push(r);

function ruleNeedMet(rule:NpcRule, c:Character):boolean {
  switch(rule.need){
    case "tiada": return true;
    case "kerja": return !!c.job && !c.retired;
    case "menganggur": return !c.job && c.age>=18 && !c.retired;
    case "kahwin": return c.marital==="Berkahwin"||c.marital==="Bertunang";
    case "bujang": return c.marital!=="Berkahwin";
    case "pelajar": return c.age<=30;
    case "hutang": return c.debt>0||c.ptptn>0;
    case "tunai": return c.cash>200;
    case "anak": return c.children>0;
    case "kawan": return c.friendCount>0;
    case "sakit": return c.kesihatan<75;
    case "sihat": return c.kesihatan>=60;
    case "konflik": return c.relations.some(r=>r.conflicts>0)||c.trust<45;
    case "memori": return c.memory.length>0;
    default: return true;
  }
}
function ruleTriggerMet(rule:NpcRule, c:Character):boolean {
  return c.alive && c.age>=rule.minAge && c.age<=rule.maxAge && ruleNeedMet(rule,c);
}
function applyCharEff(c:Character, eff:Record<string,number>):string[] {
  const changes:string[] = [];
  for (const k of Object.keys(eff)){
    const v = eff[k]; if (!v) continue;
    if (k==="cash"){
      if (v>=0) c.cash+=v;
      else { const pay=Math.min(c.cash,-v); c.cash-=pay;
        const rest=-v-pay; if (rest>0) c.debt=Math.min(ECON.hadHutangNpc,c.debt+rest); }
      changes.push(`tunai ${v>0?"+":""}${v}`);
    } else if (k==="debt"){ c.debt=Math.max(0,Math.min(ECON.hadHutangNpc,c.debt+v)); changes.push(`hutang ${v>0?"+":""}${v}`); }
    else if (k==="friendCount"){ c.friendCount=Math.max(0,c.friendCount+v); changes.push("kawan berubah"); }
    else if (k in c){ (c as any)[k]=clamp((c as any)[k]+v); changes.push(`${k} ${v>0?"+":""}${v}`); }
  }
  c.cash=Math.min(npcCashCap(c.age),Math.max(0,c.cash)); c.debt=Math.max(0,c.debt);
  return changes;
}
/* Semak trigger + exclusion, keputusan probabilistik ikut personaliti/memori,
   laksana action, pulangkan perubahan state (atau null jika tidak layak/tidak berlaku). */
function evaluateNpcLogic(rule:NpcRule, npc:Character, rng:Rng, other?:Character|null):
  {applied:boolean; changes:string[]; reason:string}|null {
  if (!ruleTriggerMet(rule,npc)) return null;               // exclusion
  let p = rule.prob;
  if (npc.personality.includes(rule.trait)) p+=0.22;
  if (rule.trait==="Rajin") p+=(npc.disiplin-50)/400;
  if (rule.trait==="Pemurah") p+=(npc.pemurah-50)/300;
  if (rule.trait==="Kedekut") p-=(60-npc.pemurah)/400;
  if (rule.trait==="Panas baran") p+=(50-npc.bahagia)/400;
  if (rule.category==="Memori" && npc.memory.length) p+=0.15;
  if (rng()>=Math.max(0.02,Math.min(0.95,p)))
    return {applied:false,changes:[],reason:"keputusan probabilistik: tidak berlaku tahun ini"};
  const changes = applyCharEff(npc, rule.eff);
  if (other && other.alive && Object.keys(rule.otherEff).length)
    changes.push(...applyCharEff(other, rule.otherEff).map(s=>"NPC lain: "+s));
  pushMemory(npc, rule.category, rule.action, 1);
  return {applied:true, changes, reason:rule.action};
}

/* ---------- Tick autonomi NPC (Tier A terperinci, B sederhana, C agregat) ---------- */
type NpcCounters = {interactions:number;conflicts:number;moves:number;births:number;deaths:number};
function npcDeathRiskAge(age:number, kesihatan:number):number {
  if (age>=103) return 1;
  const base = age>=100?0.6:age>=95?0.32:age>=90?0.18:age>=80?0.08:age>=70?0.03
    :age>=60?0.011:age>=50?0.004:age>=18?0.0012:0.0006;
  return base*(kesihatan<35?1.7:kesihatan>75?0.7:1);
}
function tickNpc(c:Character, rng:Rng, counters:NpcCounters, detailed:boolean):string|null {
  if (!c.alive) return null;
  let notable:string|null = null;
  c.age += 1;
  if (c.age>50) c.kesihatan=clamp(c.kesihatan-Math.max(1,Math.round((c.age-50)*0.16))+rInt(rng,-1,1));
  else c.kesihatan=clamp(c.kesihatan+rInt(rng,-1,2));
  c.bahagia=clamp(c.bahagia+(c.bahagia>65?-1:c.bahagia<45?2:rInt(rng,-2,2)));
  if (rng()<npcDeathRiskAge(c.age,c.kesihatan)){
    /* punca ditentukan sekali ikut umur/kesihatan/kerja dan disimpan */
    c.deathCause = npcDeathCauseFor(c.age,c.kesihatan,c.retired?null:c.job,rng);
    c.alive=false; c.deathAge=c.age; c.job=null; counters.deaths++;
    pushHistory(c,`Meninggal dunia — ${c.deathCause}`);
    return `${c.name} meninggal dunia pada umur ${c.age}`;
  }
  /* pendidikan */
  if (c.age<18) c.education=educationForAge(c.age,c.pintar);
  else if (c.age===18){
    c.spmCredits=Math.max(0,Math.min(8,Math.round((c.pintar*0.6+c.disiplin*0.4-28)/8+rNormal(rng,0,1))));
    c.bmCredit=c.pintar+c.disiplin>95;
    c.education = c.spmCredits>=6&&c.bmCredit&&rng()<0.5?"Diploma"
      : c.spmCredits>=4&&c.bmCredit?"Diploma"
      : c.spmCredits>=1?"Sijil Kemahiran":c.spmCredits===0?"Tiada SPM":"SPM";
    if (c.spmCredits>=3&&c.spmCredits<4) c.education="SPM"; /* 3 kredit tidak buka Diploma */
    notable=`${c.name} tamat SPM dengan ${c.spmCredits} kredit`;
  }
  /* kerjaya */
  if (c.age>=ECON.umurPencen && !c.retired){
    c.retired=true; if(c.job) notable=`${c.name} bersara daripada kerja ${c.job}`; c.job=null; c.salary=0;
  } else if (c.age>=18 && !c.retired){
    if (!c.job){
      const chance=0.35+c.disiplin/300+c.pintar/400;
      if (rng()<chance){
        const def=rPick(rng,jobsForQual(c.education));
        c.job=def.title; c.formal=def.formal;
        c.salary=Math.min(npcSalaryCap(def.title),
          Math.max(def.formal?ECON.gajiMinimum:1200,Math.round(def.monthly*(0.85+rng()*0.4)/10)*10));
        c.yearsExp=0; notable=`${c.name} dapat kerja sebagai ${c.job}`;
        pushMemory(c,"Kerjaya",`Mula kerja ${c.job}`,2);
      }
    } else {
      c.yearsExp++; c.prestasi=clamp(c.prestasi+rInt(rng,-4,5)+(c.disiplin>65?1:0));
      const roll=rng();
      if (roll<0.02){ notable=`${c.name} berhenti kerja ${c.job}`; c.job=null; c.salary=0; }
      else if (roll<0.035){ notable=`${c.name} dibuang kerja ${c.job}`; c.job=null; c.salary=0; c.bahagia=clamp(c.bahagia-6); }
      else if (roll<0.10&&c.yearsExp>=3){ c.salary=Math.min(npcSalaryCap(c.job),Math.round(c.salary*1.12)); notable=`${c.name} naik pangkat/gaji sebagai ${c.job}`; }
      else c.salary=Math.min(npcSalaryCap(c.job),Math.round(c.salary*1.03));
    }
  }
  /* kewangan — ekonomi sama dengan pemain; NPC juga benar-benar berbelanja */
  if (c.age>=7 && c.age<18){
    /* duit poket ibu bapa masuk, kantin/alat tulis/mainan keluar; tunai terhad */
    const pocket=c.age<13?rInt(rng,240,900):rInt(rng,720,2400);
    const spend=Math.round(pocket*(0.52+rng()*0.22));
    c.cash+=pocket-spend;
    const cap=npcCashCap(c.age);
    if (c.cash>cap) c.cash=cap;                       // lebihan habis berbelanja
    c.lastIncome=pocket;
    /* ibu bapa tanggung makan/sekolah/transport — duit poket untuk kantin & jajan */
    c.lastExpenses={"Jajan kantin":Math.round(spend*0.55),
      "Alat tulis":Math.round(spend*0.18),
      "Mainan kecil":Math.round(spend*0.12),
      "Lain-lain kecil":spend-Math.round(spend*0.85)};
  } else if (c.age<7){
    c.cash=Math.min(npcCashCap(c.age),c.cash);        // ibu bapa tanggung semua
    c.lastIncome=0; c.lastExpenses={};
  }
  if (c.age>=18){
    const annualSalary=c.job?c.salary*12:0;           // salary NPC = bulanan
    const student=!c.job&&!c.retired&&c.age<24&&(c.education==="Diploma"||c.education==="Ijazah"||c.education==="STPM"||c.education==="Matrikulasi");
    let income = c.job?annualSalary : c.retired?Math.min(c.kwsp,12000)+ECON.sokonganKeluargaPencen
      : student?rInt(rng,7200,12000)                  // elaun keluarga/biasiswa/PTPTN/sambilan
      : Math.round(ECON.gigMedian*12*(0.5+rng()));               // gig median ~RM800/bln
    if (c.business) income+=Math.round(rNormal(rng,6000,9000));
    if (c.formal&&c.job) c.kwsp+=Math.round(annualSalary*(ECON.kwspMajikan+ECON.kwspPekerja));
    if (c.retired) c.kwsp=Math.max(0,c.kwsp-Math.min(c.kwsp,12000));
    const tax=annualSalary>ECON.cukaiAmbang?Math.round((annualSalary-ECON.cukaiAmbang)*ECON.cukaiKadar):0;
    const living=c.age<23&&!c.job?ECON.belanjaIbuBapa:Math.round(livingCostState(c.state)*(c.marital==="Berkahwin"?0.78:0.68));
    const childCost=c.children*3600;
    /* pecahan belanja tahunan NPC: rumah, makan, transport, bil, kesihatan,
       keluarga/anak, gaya hidup (+ pendidikan untuk pelajar) */
    const rumah=c.assets.includes("Rumah")?Math.round(living*0.18):Math.round(living*0.34);
    const makan=Math.round(living*0.30), transport=Math.round(living*0.12);
    const bil=Math.round(living*0.07), kesihatan=Math.round(living*(c.age>=60?0.10:0.04));
    const pendidikan=student?Math.round(living*0.22):0;
    const gaya=Math.max(0,living-rumah-makan-transport-bil-kesihatan-pendidikan);
    c.lastIncome=income;
    c.lastExpenses={[c.assets.includes("Rumah")?"Ansuran rumah":"Sewa rumah"]:rumah,
      "Makan":makan,"Transport":transport,
      "Bil dan telefon":bil,"Kesihatan":kesihatan,"Gaya hidup":gaya,
      ...(pendidikan>0?{"Pendidikan":pendidikan}:{}),
      ...(childCost>0?{"Belanja anak":childCost+(c.marital==="Berkahwin"?3600:0)}
        :c.marital==="Berkahwin"?{"Belanja pasangan":3600}:{})};
    let net=income-tax-living-childCost-(c.marital==="Berkahwin"?3600:0);
    if (net>0){ /* gaya hidup hanya daripada lebihan selepas buffer */
      const lifestyle=Math.max(0,Math.min(net*0.55,(c.cash+net-ECON.bufferTunai)*0.25));
      net-=Math.round(lifestyle);
      if (c.debt>0){ const pay=Math.min(c.debt,Math.round(net*0.5)); c.debt-=pay; net-=pay; }
      if (c.ptptn>0&&c.job){ const pay=Math.min(c.ptptn,Math.max(1200,Math.round(annualSalary*0.04))); c.ptptn-=pay; net-=pay; }
    }
    c.cash+=net;
    if (c.cash<0){ c.debt=Math.min(ECON.hadHutangNpc,c.debt-c.cash); c.cash=0; }
    if (!c.business&&c.cash>ECON.modalBisnes*2&&c.ambisi>65&&rng()<0.03){
      c.business=true; c.cash-=ECON.modalBisnes; notable=`${c.name} mulakan perniagaan sendiri`;
    }
    if (!c.assets.includes("Rumah")&&c.cash>ECON.depositRumah+12000&&c.age>26&&rng()<0.08){
      c.assets.push("Rumah"); c.cash-=ECON.depositRumah; notable=`${c.name} beli rumah di ${c.state}`;
    }
    if (!c.assets.includes("Kereta")&&c.cash>20000&&rng()<0.06){ c.assets.push("Kereta"); c.cash-=12000; }
  }
  /* hubungan & keluarga — peraturan agama sama seperti pemain */
  if (!RELIGIONS.includes(c.religion)){
    const p=deterministicProfile(c.name,c.familyBg);
    c.religion=p.religion; c.religiosity=p.religiosity;
    c.familyOpenness=p.familyOpenness; c.practices=p.practices;
  }
  if (c.religionProcess){
    c.religionProcess.yearsLeft-=1;
    if (!c.religionProcess.partnerId && c.religionProcess.yearsLeft<=0){
      const proc=c.religionProcess; c.religionProcess=null;
      if (proc.willConvert){
        if (proc.convertingSelf){ c.religion="Islam";
          c.practices=practicesFor("Islam",c.religiosity); }
        c.marital="Berkahwin";
        notable=`${c.name} berkahwin selepas proses masuk Islam selesai`;
        pushMemory(c,"Percintaan","Berkahwin selepas keputusan masuk Islam dibuat dengan masa",3);
      } else {
        c.marital="Bujang";
        notable=`${c.name} dan pasangannya berpisah baik-baik pasal soal agama`;
        pushMemory(c,"Percintaan","Hubungan tamat baik-baik, tiada paksaan soal agama",3);
      }
    }
  } else if (c.age>=21&&c.age<=42&&c.marital==="Bujang"&&rng()<0.09+c.sosial/600){
    const partnerReligion=seriousCandidateReligion(c.religion,rng);
    const rule=marriageRule(c.religion,partnerReligion);
    if (rule.mixedIslam){
      /* tiada kahwin terus: hubungan serius + proses keputusan ≥1 tahun */
      const convertingSelf=c.religion!=="Islam";
      const decision=convertingSelf
        ? decideConversion(c,rng)
        : decideConversion(religionProfile(partnerReligion,rng),rng);
      c.marital="Hubungan serius";
      c.religionProcess={partnerReligion,yearsLeft:1,
        willConvert:decision==="sanggup",convertingSelf};
      pushMemory(c,"Percintaan","Hubungan serius, soal agama dibincang awal",2);
    } else {
      c.marital="Berkahwin";
      notable=`${c.name} berkahwin`;
      pushMemory(c,"Percintaan",rule.kind==="nikah"?"Bernikah":"Kahwin sivil selepas bincang majlis dan anak",3);
    }
  } else if (c.marital==="Berkahwin"&&rng()<0.008){
    c.marital="Bercerai"; c.bahagia=clamp(c.bahagia-8); notable=`${c.name} bercerai`;
  }
  if (c.marital==="Berkahwin"&&c.age>=22&&c.age<=40&&c.children<5&&rng()<0.16){
    c.children++; counters.births++; notable=`${c.name} dapat anak ke-${c.children}`;
    pushMemory(c,"Keluarga",`Anak dibesarkan ikut persetujuan agama ibu bapa (${c.religion})`,2);
  }
  if (rng()<0.02&&c.age>=18&&c.age<65){
    const from=c.state; c.state=rPick(rng,STATES.filter(s=>s!==from)); counters.moves++;
    notable=`${c.name} berpindah dari ${from} ke ${c.state}`;
  }
  /* interaksi sosial NPC-NPC */
  if (rng()<0.55){ counters.interactions++;
    if (rng()<(c.personality.includes("Panas baran")?0.16:0.06)){ counters.conflicts++; c.trust=clamp(c.trust-3); }
    else c.trust=clamp(c.trust+1);
    if (rng()<0.05) c.friendCount=Math.min(15,c.friendCount+1);
  }
  /* logik registry ikut konteks */
  const cats = c.age<13?["Keluarga","Aktiviti Harian","Sosial"]
    : c.age<=17?["Pendidikan","Sosial","Keluarga","Personaliti"]
    : c.retired?["Kesihatan","Keluarga","Aktiviti Harian","Memori"]
    : c.job?["Kerjaya","Kewangan","Sosial","Personaliti","Keputusan"]
    : ["Kerjaya","Kewangan","Percintaan","Keputusan","Aktiviti Harian"];
  const tries=detailed?2:1;
  for(let i=0;i<tries;i++){
    const cat=rPick(rng,cats);
    const rule=rPick(rng,RULES_BY_CAT[cat]);
    evaluateNpcLogic(rule,c,rng);
  }
  if (notable) pushHistory(c,notable);
  return notable;
}
/* ================= DRAFT 2.3 TAMBAH NPC =================
   Populasi ikut peringkat umur. Tier A ≤25 terperinci, Tier B ≤80
   sederhana, Tier C ~300 penduduk latar sebagai AGREGAT sahaja
   (tierCCount) — tiada rekod berat seorang demi seorang, jadi boot
   dan tick tahunan kekal ringan di telefon. */
const TIER_A_CAP = 25, TIER_B_CAP = 80, TIER_C_AGGREGATE = 300;
const FAMILY_RELATIONS = ["Adik-beradik","Anak","Cucu","Datuk/Nenek","Sepupu","Saudara rapat","Pasangan"];
const ESSENTIAL_RELATIONS = ["Pasangan","Anak","Adik-beradik","Datuk/Nenek","Cucu"];
type NpcSpec = {relation:string; tier:"A"|"B"; min:number; max:number; target:number; weight?:number};
const npcActive = (n:Character) => n.alive && !n.left;
function familyGroupOf(g:Game):NamaKumpulan {
  if ((NAMA_KUMPULAN as string[]).includes(g.asalNama)) return g.asalNama as NamaKumpulan;
  const m = /Ayah:\s*(\w+)/.exec(g.asalNama||"");
  if (m && (NAMA_KUMPULAN as string[]).includes(m[1])) return m[1] as NamaKumpulan;
  return "Melayu";
}
function hasAdultChild(g:Game):boolean {
  return (g.npcs||[]).some(n=>n.relationToPlayer==="Anak" && npcActive(n) && n.age>=20);
}
function populationSpecs(g:Game):NpcSpec[] {
  const a = g.age;
  const S = (relation:string,min:number,max:number,target:number,tier:"A"|"B"="B",weight=1):NpcSpec =>
    ({relation,tier,min:Math.max(0,min),max:Math.max(Math.max(0,min),max),target,weight});
  if (a<=6) return [
    /* umur datuk/nenek ikut umur ibu bapa sebelah mereka:
       ibu/bapa semasa + 22–38 tahun (umur masa ibu/bapa dilahirkan) */
    S("Datuk/Nenek",
      Math.min(g.mother.ageAtBirth,g.father.ageAtBirth)+a+22,
      Math.max(g.mother.ageAtBirth,g.father.ageAtBirth)+a+38,2,"A"),
    S("Saudara rapat",24,56,2),
    S("Sepupu",Math.max(0,a-2),a+7,1), S("Jiran keluarga",25,66,2), S("Jiran sebaya",Math.max(0,a-2),a+3,1)];
  if (a<=12) return [
    S("Kawan sekolah",Math.max(6,a-2),a+2,4), S("Jiran sebaya",Math.max(4,a-3),a+3,2),
    S("Sepupu",Math.max(2,a-4),a+6,2), S("Cikgu",24,58,1),
    S("Saudara rapat",24,56,1), S("Jiran keluarga",25,66,1)];
  if (a<=17) return [
    S("Kawan sekolah",a-2,a+2,5), S("Kawan aktiviti",a-3,a+3,2),
    S("Sepupu",Math.max(6,a-5),a+7,2), S("Jiran",22,66,2),
    S("Cikgu",24,58,1), S("Jurulatih",22,52,1)];
  if (g.studying) return [
    S("Kawan kuliah",Math.max(17,a-4),a+5,4), S("Rakan serumah",18,33,2),
    S("Pensyarah",30,62,1), S("Kawan aktiviti",Math.max(17,a-4),a+6,2), S("Jiran",24,66,2)];
  if (g.retired || a>=60) return [
    S("Jiran",30,86,3), S("Kawan komuniti",48,88,3), S("Saudara rapat",35,86,2),
    S("Kenalan aktiviti pagi",54,90,3),
    ...(hasAdultChild(g)?[S("Cucu",0,16,2,"A")]:[])];
  if (g.job) return [
    S("Rakan sekerja",18,59,5), S("Bos",30,60,1), S("Jiran",24,68,3),
    S("Kawan komuniti",22,68,3), S("Kawan lama",Math.max(18,a-6),a+6,2),
    ...(g.spouseId?[S("Kenalan pasangan",22,62,2)]:[])];
  return [
    S("Kenalan gig",18,58,3), S("Jiran",24,68,3), S("Kawan komuniti",22,68,3),
    S("Pelanggan tetap",25,68,2), S("Kawan lama",Math.max(18,a-6),a+6,2)];
}
/* Spesifikasi untuk butang + NPC dan kemasukan semula jadi tahunan:
   kenalan baharu yang sesuai konteks, bukan saudara/pasangan rawak. */
function entrySpecs(g:Game):NpcSpec[] {
  const a=g.age;
  const S=(relation:string,min:number,max:number,weight=1):NpcSpec=>
    ({relation,tier:"B",min:Math.max(0,min),max:Math.max(Math.max(0,min),max),target:0,weight});
  if (a<=6) return [S("Jiran sebaya",Math.max(0,a-2),a+3,3),S("Sepupu",Math.max(0,a-2),a+6,2),S("Jiran keluarga",25,66,2)];
  if (a<=12) return [S("Kawan sekolah",Math.max(6,a-2),a+2,5),S("Jiran sebaya",Math.max(4,a-3),a+3,3),S("Sepupu",Math.max(2,a-4),a+6,2)];
  if (a<=17) return [S("Kawan sekolah",a-2,a+2,5),S("Kawan aktiviti",a-3,a+3,3),S("Jiran",22,66,2),
    ...((g.npcs||[]).some(n=>n.relationToPlayer==="Crush"&&npcActive(n))?[]:[S("Crush",Math.max(13,a-2),a+2,1)])];
  if (g.studying) return [S("Kawan kuliah",Math.max(17,a-4),a+5,5),S("Rakan serumah",18,33,3),S("Kawan aktiviti",Math.max(17,a-4),a+6,2)];
  if (g.retired||a>=60) return [S("Kenalan aktiviti pagi",54,90,4),S("Kawan komuniti",48,88,3),S("Jiran",30,86,3)];
  if (g.job) return [S("Rakan sekerja",18,59,5),S("Jiran",24,68,3),S("Kawan komuniti",22,68,2)];
  return [S("Kenalan gig",18,58,4),S("Pelanggan tetap",25,68,3),S("Jiran",24,68,3),S("Kawan komuniti",22,68,2)];
}
function usedActiveNames(g:Game):Set<string> {
  const used = reservedPersonNames(g);
  for (const n of g.npcs||[]) if (npcActive(n)) used.add(n.name);
  return used;
}
function familyGroupsOf(g:Game):{mother:NamaKumpulan;father:NamaKumpulan} {
  const m = /Mak:\s*(\w+).*Ayah:\s*(\w+)/.exec(g.asalNama||"");
  if (m && (NAMA_KUMPULAN as string[]).includes(m[1])
      && (NAMA_KUMPULAN as string[]).includes(m[2]))
    return {mother:m[1] as NamaKumpulan, father:m[2] as NamaKumpulan};
  const one = familyGroupOf(g);
  return {mother:one, father:one};
}
/* Nama diberi + patronimik seluruh keluarga terdekat pemain. */
function familyForbiddenNames(g:Game, excludeId?:string):Set<string> {
  const forbidden = new Set<string>();
  const groups = familyGroupsOf(g);
  for (const [full,group] of [[g.name,groups.father],[g.mother?.name,groups.mother],
      [g.father?.name,groups.father]] as [string|undefined,NamaKumpulan][]){
    if (!full) continue;
    const p = parsePersonName(full,group);
    reserveNames(forbidden,p.given,p.patronymic,p.surname);
  }
  for (const n of g.npcs||[]){
    if (n.id===excludeId) continue;
    if (!FAMILY_RELATIONS.includes(n.relationToPlayer) && g.spouseId!==n.id) continue;
    const p = parsePersonName(n.name,
      (NAMA_KUMPULAN as string[]).includes(n.familyBg) ? n.familyBg : undefined);
    reserveNames(forbidden,p.given,p.patronymic,p.surname);
  }
  return forbidden;
}
function uniqueNpcName(g:Game, rng:Rng, gender:string, relation:string, used:Set<string>,
  opts?:{group?:NamaKumpulan;religion?:Religion;forbidden?:Set<string>;
    forcedGiven?:string;forcedPatronymic?:string;forcedSurname?:string;
    givenPool?:string[]}):string {
  const family = FAMILY_RELATIONS.includes(relation);
  const group = opts?.group || (family ? familyGroupOf(g) : groupForState(g.state,rng));
  const religion = opts?.religion || (family ? (g.religion||"lain-lain") : religionForGroup(group,rng));
  const forbidden = opts?.forbidden || (family ? familyForbiddenNames(g) : new Set<string>());
  for (let i=0;i<64;i++){
    const built = buildPersonName(group,religion,gender,new Set(forbidden),rng,{
      givenPool:opts?.givenPool, forcedGiven:opts?.forcedGiven,
      forcedPatronymic:opts?.forcedPatronymic, forcedSurname:opts?.forcedSurname,
      childOfFather:!!opts?.forcedPatronymic && group==="Sabah",
    });
    if (!used.has(built.full)){ used.add(built.full); return built.full; }
    /* nama penuh berulang: reserve nama diberi itu dan cuba lain,
       kecuali nama diberi memang dipaksa (datuk ikut patronimik) */
    if (!opts?.forcedGiven) reserveNames(forbidden,built.given);
    else reserveNames(forbidden,built.patronymic,built.surname);
  }
  const built = buildPersonName(group,religion,gender,new Set(forbidden),rng,{
    givenPool:opts?.givenPool, forcedGiven:opts?.forcedGiven,
    forcedPatronymic:opts?.forcedPatronymic, forcedSurname:opts?.forcedSurname,
    childOfFather:!!opts?.forcedPatronymic && group==="Sabah"});
  used.add(built.full); return built.full;
}
/* Nama NPC keluarga yang dimaterialkan kemudian mesti ikut nama
   yang sudah tersimpan: datuk sebelah Mak/Ayah nama diberinya ialah
   patronimik Mak/Ayah; anak/cucu patronimiknya nama diberi bapa. */
function familyNpcNameOpts(g:Game, relation:string, gender:string,
  grandparentSide?:"Mak"|"Ayah"):Parameters<typeof uniqueNpcName>[5] {
  const groups = familyGroupsOf(g);
  const forbidden = familyForbiddenNames(g);
  if (relation==="Datuk/Nenek"){
    const side = grandparentSide||"Mak";
    const parent = side==="Mak" ? g.mother : g.father;
    const group = side==="Mak" ? groups.mother : groups.father;
    const parsed = parsePersonName(parent?.name||"",group);
    const spouse = (g.npcs||[]).find(n=>n.relationToPlayer==="Datuk/Nenek"
      && n.grandparentSide===side && npcActive(n));
    if (spouse) reserveNames(forbidden,givenPartOf(spouse.name,group),
      parsePersonName(spouse.name,group).patronymic);
    if (gender==="Lelaki" && parsed.patronymic){
      forbidden.delete(nameKey(parsed.patronymic)); /* itu nama dia sendiri */
      return {group, religion:parent?.religion||g.religion||"lain-lain",
        forbidden, forcedGiven:parsed.patronymic,
        givenPool:fatherFirstPool(group,parent?.religion||g.religion||"lain-lain")};
    }
    if (gender==="Lelaki" && parsed.surname)
      return {group, religion:parent?.religion||g.religion||"lain-lain",
        forbidden, forcedSurname:parsed.surname,
        givenPool:fatherFirstPool(group,parent?.religion||g.religion||"lain-lain")};
    return {group, religion:parent?.religion||g.religion||"lain-lain", forbidden,
      givenPool:motherGivenPool(group,parent?.religion||g.religion||"lain-lain")};
  }
  if (relation==="Anak"){
    const spouse=(g.npcs||[]).find(n=>n.id===g.spouseId);
    const fatherName = g.gender==="Lelaki" ? g.name : spouse?.name;
    const fatherGroup = g.gender==="Lelaki" ? groups.father
      : (spouse && (NAMA_KUMPULAN as string[]).includes(spouse.familyBg)
        ? spouse.familyBg as NamaKumpulan : groups.father);
    const fp = parsePersonName(fatherName||"",fatherGroup);
    return {group:fatherGroup, forbidden,
      forcedPatronymic:fp.given||undefined,
      forcedSurname:fatherGroup==="Cina" ? fp.surname||undefined : undefined};
  }
  if (relation==="Cucu"){
    const son=(g.npcs||[]).find(n=>n.relationToPlayer==="Anak"
      && n.gender==="Lelaki" && npcActive(n) && n.age>=18);
    if (son) return {group:groups.father, forbidden,
      forcedPatronymic:givenPartOf(son.name,groups.father)};
    return {group:groups.father, forbidden};
  }
  if (relation==="Adik-beradik"){
    const fp = parsePersonName(g.father?.name||"",groups.father);
    return {group:groups.father, forbidden,
      forcedPatronymic:fp.given||undefined,
      forcedSurname:groups.father==="Cina" ? fp.surname||undefined : undefined};
  }
  return {group:groups.father, forbidden};
}
function adjustNpcRole(npc:Character, relation:string, rng:Rng){
  if (npc.age<18){ npc.job=null; npc.salary=0; npc.formal=false; npc.retired=false;
    npc.education=educationForAge(npc.age,npc.pintar); }
  if (npc.age>=60 && relation!=="Bos"){ npc.retired=true; npc.job=null; npc.salary=0; }
  const setJob=(job:string,salary:number,education?:string)=>{
    npc.job=job; npc.salary=Math.min(npcSalaryCap(job),salary); npc.formal=true; npc.retired=false;
    if (education) npc.education=education; };
  switch(relation){
    case "Cikgu": setJob("Guru",rInt(rng,3000,5200),"Ijazah"); break;
    case "Pensyarah": setJob("Pensyarah",rInt(rng,4800,7500),"Pascasiswazah"); break;
    case "Jurulatih": setJob("Jurulatih",rInt(rng,2300,3800),"Diploma"); break;
    case "Bos": { const def=rPick(rng,JOBS20.filter(j=>j.qual==="Ijazah"));
      setJob(def.title,Math.min(npcSalaryCap(def.title),rInt(rng,4500,8000)),"Ijazah"); break; }
    case "Rakan sekerja": case "Pelanggan tetap":
      if (!npc.job){ const def=rPick(rng,jobsForQual(npc.education));
        setJob(def.title,Math.round(def.monthly*(0.9+rng()*0.5)/10)*10); npc.formal=def.formal; }
      break;
    case "Kenalan gig":
      if (rng()<0.7){ npc.job=rPick(rng,["Rider Penghantar","Peniaga","Freelancer"]);
        npc.salary=rInt(rng,1500,2600); npc.formal=false; }
      break;
    case "Kawan kuliah": npc.job=null; npc.salary=0;
      npc.education=npc.age>=21?"Ijazah":rPick(rng,["Diploma","STPM","Matrikulasi"]); break;
    case "Datuk/Nenek": case "Cucu": npc.job=null; npc.salary=0; break;
  }
  if (npc.job) npc.salary=Math.min(npcSalaryCap(npc.job),Math.max(0,npc.salary));
  else npc.salary=0;
  npc.cash=Math.min(npcCashCap(npc.age),Math.max(0,npc.cash));
}
function makeNpcForRelation(g:Game, spec:NpcSpec, rng:Rng, via:string):Character {
  let gender = rng()<0.5?"Lelaki":"Perempuan";
  let age = rInt(rng,spec.min,spec.max);
  let grandparentSide:"Mak"|"Ayah"|undefined;
  if (spec.relation==="Datuk/Nenek"){
    /* pasangan datuk/nenek ialah pasangan sebelah yang sama:
       orang kedua ikut sebelah orang pertama, jantina bertentangan,
       dan umur ikut umur ibu/bapa sebelah itu + 22–38 tahun. */
    const existing=(g.npcs||[]).filter(n=>n.relationToPlayer==="Datuk/Nenek"&&npcActive(n));
    const spouse=existing.length===1?existing[0]:undefined;
    grandparentSide=spouse?.grandparentSide||(rng()<0.5?"Mak":"Ayah");
    if (spouse) gender=spouse.gender==="Perempuan"?"Lelaki":"Perempuan";
    const parentAge=(grandparentSide==="Mak"?g.mother.ageAtBirth:g.father.ageAtBirth)+g.age;
    age=spouse
      ? Math.max(parentAge+22,Math.min(parentAge+38,spouse.age+rInt(rng,-4,4)))
      : parentAge+rInt(rng,22,38);
  }
  const used = usedActiveNames(g);
  const family = FAMILY_RELATIONS.includes(spec.relation);
  const familyOpts = family ? familyNpcNameOpts(g,spec.relation,gender,grandparentSide) : undefined;
  const npcGroup = familyOpts?.group || (family ? familyGroupOf(g) : groupForState(g.state,rng));
  const npcReligion:Religion = familyOpts?.religion
    || (family ? (g.religion||"lain-lain") : religionForGroup(npcGroup,rng));
  const name = uniqueNpcName(g,rng,gender,spec.relation,used,
    {...familyOpts,group:npcGroup,religion:npcReligion});
  const closeness = spec.relation==="Datuk/Nenek"||spec.relation==="Cucu" ? rInt(rng,55,80)
    : family ? rInt(rng,42,68)
    : spec.relation==="Crush" ? rInt(rng,38,55)
    : via==="butang" ? rInt(rng,30,48) : rInt(rng,24,46);
  const trust = clamp(closeness+rInt(rng,-6,14));
  g.npcCounter=(g.npcCounter||0)+1;
  const npc = makeCharacter(rng,{name,gender,age,state:g.state,birthState:g.state,
    familyBg:npcGroup, religion:npcReligion,
    ...(grandparentSide?{grandparentSide}:{}),
    ...(family||spec.relation.startsWith("Jiran")?{familyEcon:g.family}:{}),
    tier:spec.tier,relationToPlayer:spec.relation,closeness,trust});
  npc.id=`npc-${g.seed||0}-${g.npcCounter}-${Math.floor(rng()*1e9).toString(36)}`;
  npc.metAge=g.age; npc.addedVia=via; npc.left=false;
  adjustNpcRole(npc,spec.relation,rng);
  npc.relations=[{id:"player",kind:spec.relation,trust,closeness,
    status:family?"Keluarga":"Baru berkenalan",conflicts:0,
    history:[`Berkenalan masa pemain umur ${g.age}`]}];
  pushMemory(npc,"Pertemuan pertama",
    via==="butang"?`Berkenalan dengan pemain sebagai ${spec.relation.toLowerCase()}`
      :`Masuk hidup pemain sebagai ${spec.relation.toLowerCase()}`,2);
  pushHistory(npc,`Berkenalan dengan pemain (${spec.relation})`);
  return npc;
}
/* Hubungan NPC–NPC: sebahagian NPC baharu berkait dengan NPC sedia ada. */
function linkNpcToPeer(g:Game, npc:Character, rng:Rng){
  const peers=(g.npcs||[]).filter(n=>n.id!==npc.id&&npcActive(n));
  if (!peers.length) return;
  const sameCtx=peers.filter(n=>n.relationToPlayer===npc.relationToPlayer
    || (["Rakan sekerja","Bos"].includes(n.relationToPlayer)&&["Rakan sekerja","Bos"].includes(npc.relationToPlayer))
    || (n.relationToPlayer.startsWith("Jiran")&&npc.relationToPlayer.startsWith("Jiran"))
    || (FAMILY_RELATIONS.includes(n.relationToPlayer)&&FAMILY_RELATIONS.includes(npc.relationToPlayer)));
  const peer=rPick(rng,sameCtx.length?sameCtx:peers);
  const kind = FAMILY_RELATIONS.includes(npc.relationToPlayer)&&FAMILY_RELATIONS.includes(peer.relationToPlayer)
    ? (peer.age-npc.age>=12 ? (peer.gender==="Perempuan"?"Makcik":"Pakcik")
      : npc.age-peer.age>=12 ? `Anak saudara ${peer.gender==="Perempuan"?"perempuan":"lelaki"}`
      : "Sepupu")
    : npc.relationToPlayer==="Rakan sekerja"||peer.relationToPlayer==="Rakan sekerja"
    ? "Rakan sekerja" : npc.relationToPlayer.startsWith("Jiran")&&peer.relationToPlayer.startsWith("Jiran")
    ? "Jiran" : npc.relationToPlayer==="Kawan sekolah"&&peer.relationToPlayer==="Kawan sekolah"
    ? "Kawan sekolah" : "Kawan";
  const trust=rInt(rng,42,72), closeness=rInt(rng,30,65);
  if (!npc.relations.some(r=>r.id===peer.id))
    npc.relations.push({id:peer.id,kind,trust,closeness,status:"Kenalan",conflicts:0,history:[]});
  if (!peer.relations.some(r=>r.id===npc.id))
    peer.relations.push({id:npc.id,kind,trust,closeness,status:"Kenalan",conflicts:0,history:[]});
}
function refreshRelationLabels(g:Game){
  for (const n of g.npcs||[]){
    if (!npcActive(n)) continue;
    if (n.relationToPlayer==="Kawan sekolah" && g.age>17) n.relationToPlayer="Kawan lama";
    else if (n.relationToPlayer==="Crush" && g.age>17) n.relationToPlayer="Kawan lama";
    else if (n.relationToPlayer==="Kawan kuliah" && !g.studying && g.age>=18) n.relationToPlayer="Kawan lama";
    else if (n.relationToPlayer==="Rakan serumah" && !g.studying && g.age>=25) n.relationToPlayer="Kawan lama";
    else if (n.relationToPlayer==="Rakan sekerja" && !g.job && g.age>=18) n.relationToPlayer="Bekas rakan sekerja";
    else if (n.relationToPlayer==="Bos" && !g.job && g.age>=18) n.relationToPlayer="Bekas bos";
    else if (n.relationToPlayer==="Jiran sebaya" && g.age>17) n.relationToPlayer="Jiran";
    else if (n.relationToPlayer==="Jiran keluarga" && g.age>17) n.relationToPlayer="Jiran";
  }
}
function reclassifyInvalidRelations(g:Game){
  for (const n of g.npcs||[]){
    if (!npcActive(n)) continue;
    const rel=n.relationToPlayer, diff=Math.abs(n.age-g.age);
    if (g.age<18 && ["Rakan sekerja","Bos","Kenalan gig","Pelanggan tetap","Kenalan pasangan"].includes(rel))
      n.relationToPlayer = g.age>=7&&diff<=2 ? "Kawan sekolah"
        : diff<=4 ? (g.age>=13?"Kawan aktiviti":"Jiran sebaya")
        : n.age>=24 ? "Jiran keluarga" : "Sepupu";
    else if (g.age<18 && rel==="Pasangan" && g.spouseId!==n.id)
      n.relationToPlayer = diff<=3?"Kawan aktiviti":"Kenalan komuniti";
    else if (rel==="Kawan sekolah" && diff>2)
      n.relationToPlayer = diff<=4?"Kawan aktiviti":"Jiran";
    else if (rel==="Crush" && (g.age<13||g.age>17||diff>2))
      n.relationToPlayer = g.age>=7&&g.age<=17&&diff<=2?"Kawan sekolah":"Kawan aktiviti";
    else if (rel==="Kenalan"||rel==="Saudara"||rel==="Kenalan keluarga")
      n.relationToPlayer = rel==="Kenalan"
        ? (g.age<=12&&diff<=3?"Jiran sebaya":g.age>=60?"Kawan komuniti":"Kenalan komuniti")
        : "Saudara rapat";
  }
}
/* Sanitasi + cap + isi populasi sasaran. fillLimit menghadkan bilangan
   NPC baharu sekali jalan (boot/migrasi dan tick tahunan kekal ringan). */
function ensureNpcPopulation(g:Game, rng:Rng, fillLimit=Infinity):Character[] {
  g.npcs=(g.npcs||[]).filter(n=>n.tier!=="C"); /* Tier C agregat sahaja */
  if (!Number.isFinite(g.tierCCount)||g.tierCCount<=0) g.tierCCount=TIER_C_AGGREGATE;
  g.tierCCount=Math.max(240,Math.min(360,Math.round(g.tierCCount)));
  g.npcCounter=g.npcCounter||0;
  const seenIds=new Set<string>();
  for (const n of g.npcs){
    if (!n.id||seenIds.has(n.id)){ g.npcCounter++;
      n.id=`npc-${g.seed||0}-${g.npcCounter}-${Math.floor(rng()*1e9).toString(36)}`; }
    seenIds.add(n.id);
    n.left=!!n.left;
    n.cash=Math.min(npcCashCap(n.age),Math.max(0,n.cash||0));
    if (n.age<18){ n.job=null; n.salary=0; }
    if (n.job) n.salary=Math.min(npcSalaryCap(n.job),Math.max(0,n.salary||0)); else n.salary=0;
    n.memory=(n.memory||[]).slice(-40); n.relations=(n.relations||[]).slice(0,20);
    n.history=(n.history||[]).slice(-30);
    if (!RELIGIONS.includes(n.religion)){
      const p=deterministicProfile(n.name,n.familyBg);
      n.religion=p.religion; n.religiosity=p.religiosity;
      n.familyOpenness=p.familyOpenness; n.practices=p.practices;
    }
    n.religiosity=clamp(Number(n.religiosity)||50);
    n.familyOpenness=clamp(Number(n.familyOpenness)||50);
    if (!Array.isArray(n.practices)) n.practices=practicesFor(n.religion,n.religiosity);
  }
  /* Sudah berkahwin campur Islam/bukan Islam (save lama): perkahwinan
     tidak dibatalkan — pihak bukan Islam dianggap telah masuk Islam
     sebelum kahwin. Hubungan serius/bertunang tidak disentuh di sini. */
  if (g.spouseId){
    const sp=g.npcs.find(n=>n.id===g.spouseId);
    if (sp && sp.marital==="Berkahwin" && marriageRule(g.religion||"lain-lain",sp.religion).mixedIslam){
      if (g.religion!=="Islam"){ g.religion="Islam"; g.practices=practicesFor("Islam",g.religiosity||50);
        g.flags.agama_sejarah="Masuk Islam sebelum kahwin (save lama)"; }
      else { sp.religion="Islam"; sp.practices=practicesFor("Islam",sp.religiosity);
        pushMemory(sp,"Percintaan","Masuk Islam sebelum berkahwin dengan pemain",3); }
    }
  }
  /* Datuk/nenek simpanan lama: sebelah ditetapkan sekali (pasangan
     berlainan jantina kekal sebelah yang sama) dan umur diselaraskan
     dengan umur ibu/bapa sebelah mereka + 22–38 tahun. Selepas ini
     label dan umur tidak bertukar setiap muat. */
  const grandparents=g.npcs.filter(n=>n.relationToPlayer==="Datuk/Nenek");
  if (grandparents.length){
    const parentAgeOf=(side:"Mak"|"Ayah")=>
      (side==="Mak"?g.mother.ageAtBirth:g.father.ageAtBirth)+g.age;
    const sideSet=(n:Character)=>n.grandparentSide==="Mak"||n.grandparentSide==="Ayah";
    if (grandparents.length===2&&grandparents[0].gender!==grandparents[1].gender){
      const known=grandparents.find(sideSet)?.grandparentSide;
      const avgAge=(grandparents[0].age+grandparents[1].age)/2;
      const side=known||(Math.abs(avgAge-parentAgeOf("Mak")-30)
        <=Math.abs(avgAge-parentAgeOf("Ayah")-30)?"Mak":"Ayah");
      for (const n of grandparents) n.grandparentSide=side;
    }
    grandparents.forEach((n,i)=>{
      if (!sideSet(n)){
        let h=0; const key=String(n.id)+n.name;
        for (let j=0;j<key.length;j++) h=(h*31+key.charCodeAt(j))>>>0;
        n.grandparentSide=h%2?"Ayah":"Mak";
        /* dua datuk atau dua nenek tidak boleh sebelah yang sama */
        const clash=grandparents.slice(0,i).some(o=>o.gender===n.gender
          &&o.grandparentSide===n.grandparentSide);
        if (clash) n.grandparentSide=n.grandparentSide==="Mak"?"Ayah":"Mak";
      }
      const parentAge=parentAgeOf(n.grandparentSide as "Mak"|"Ayah");
      if (n.alive){
        n.age=Math.max(parentAge+22,Math.min(parentAge+38,n.age));
      } else if (n.deathAge!==null&&n.deathAge!==undefined){
        /* umur meninggal tidak boleh melebihi had sebelah keluarga;
           had bawah tidak dipaksa sebab dia mungkin meninggal lama dulu */
        n.deathAge=Math.min(n.deathAge,parentAge+38);
        n.age=n.deathAge;
      }
    });
  }
  reclassifyInvalidRelations(g);
  refreshRelationLabels(g);
  /* nama aktif tidak berulang — nama pendua dijana semula, hidup tidak direset */
  const used=reservedPersonNames(g);
  for (const n of g.npcs){
    if (!npcActive(n)) continue;
    if (used.has(n.name)){
      n.name=uniqueNpcName(g,rng,n.gender,n.relationToPlayer,used,
        FAMILY_RELATIONS.includes(n.relationToPlayer)
          ? familyNpcNameOpts(g,n.relationToPlayer,n.gender,n.grandparentSide)
          : {group:(NAMA_KUMPULAN as string[]).includes(n.familyBg)
              ? n.familyBg as NamaKumpulan : undefined, religion:n.religion});
      if (g.spouseId===n.id) g.flags.nama_pasangan=n.name;
    } else used.add(n.name);
  }
  /* rekod mati/keluar Tier B lama dipangkas supaya save kekal kecil */
  const inactiveB=g.npcs.filter(n=>n.tier==="B"&&!npcActive(n));
  if (inactiveB.length>12){
    const drop=new Set(inactiveB.slice(0,inactiveB.length-12).map(n=>n.id));
    g.npcs=g.npcs.filter(n=>!drop.has(n.id));
  }
  /* cap Tier A: lebihan diturunkan ke B (pasangan/anak/adik diutamakan) */
  const rank=(n:Character)=>(ESSENTIAL_RELATIONS.includes(n.relationToPlayer)||g.spouseId===n.id?1000:0)+n.closeness;
  let activeA=g.npcs.filter(n=>n.tier==="A"&&npcActive(n)).sort((x,y)=>rank(y)-rank(x));
  for (const n of activeA.slice(TIER_A_CAP)) n.tier="B";
  /* cap Tier B: lebihan paling renggang keluar jadi penduduk latar */
  let activeB=g.npcs.filter(n=>n.tier==="B"&&npcActive(n)).sort((x,y)=>rank(y)-rank(x));
  for (const n of activeB.slice(TIER_B_CAP)){ n.left=true; g.tierCCount=Math.min(360,g.tierCCount+1); }
  const added:Character[]=[];
  if (fillLimit>0){
    for (const spec of populationSpecs(g)){
      if (added.length>=fillLimit) break;
      let count=g.npcs.filter(n=>npcActive(n)&&n.relationToPlayer===spec.relation).length;
      while (count<spec.target && added.length<fillLimit){
        const aCount=g.npcs.filter(n=>n.tier==="A"&&npcActive(n)).length;
        const bCount=g.npcs.filter(n=>n.tier==="B"&&npcActive(n)).length;
        if (spec.tier==="A"&&aCount>=TIER_A_CAP) break;
        if (spec.tier==="B"&&bCount>=TIER_B_CAP) break;
        const npc=makeNpcForRelation(g,spec,rng,"populasi");
        g.npcs.push(npc); linkNpcToPeer(g,npc,rng);
        added.push(npc); count++;
      }
    }
  }
  return added;
}
function pickEntrySpec(g:Game, rng:Rng):NpcSpec {
  const specs=entrySpecs(g);
  let roll=rng()*specs.reduce((s,x)=>s+(x.weight||1),0);
  for (const s of specs){ roll-=(s.weight||1); if (roll<=0) return s; }
  return specs[specs.length-1];
}
/* Butang + NPC: sentiasa hasilkan kenalan sah atau rapatkan kenalan
   sedia ada bila Tier B penuh — tiada mesej lock. */
function addNpcByButton(prev:Game):{g:Game;id:string;created:boolean} {
  const g=clone(prev);
  const rng=mulberry32(((g.rngState||g.seed||1)^0xadd9^(g.npcCounter||0)*2654435761)>>>0);
  g.rngState=((g.rngState||g.seed||1)*1664525+1013904223)>>>0;
  ensureNpcPopulation(g,rng,0);
  const spec=pickEntrySpec(g,rng);
  let activeB=g.npcs.filter(n=>n.tier==="B"&&npcActive(n));
  if (activeB.length>=TIER_B_CAP){
    const replaceable=activeB.filter(n=>!ESSENTIAL_RELATIONS.includes(n.relationToPlayer)&&g.spouseId!==n.id)
      .sort((x,y)=>(x.closeness+x.trust)-(y.closeness+y.trust))[0];
    if (replaceable){
      g.npcs=g.npcs.filter(n=>n.id!==replaceable.id); /* ganti paling renggang */
      g.tierCCount=Math.min(360,(g.tierCCount||TIER_C_AGGREGATE)+1);
    } else {
      const existing=[...activeB].sort((x,y)=>y.closeness-x.closeness)[0];
      existing.closeness=clamp(existing.closeness+8); existing.trust=clamp(existing.trust+5);
      pushMemory(existing,"Interaksi Pemain","Makin rapat dengan pemain",2);
      return {g,id:existing.id,created:false};
    }
  }
  const npc=makeNpcForRelation(g,spec,rng,"butang");
  g.npcs.unshift(npc); linkNpcToPeer(g,npc,rng);
  return {g,id:npc.id,created:true};
}
function npcGroupOf(n:Character):string {
  const r=n.relationToPlayer;
  if (FAMILY_RELATIONS.includes(r)) return "Keluarga";
  if (r.startsWith("Jiran")) return "Jiran";
  if (["Kawan sekolah","Cikgu","Jurulatih","Kawan kuliah","Pensyarah","Rakan sekerja","Bos",
       "Bekas rakan sekerja","Bekas bos","Kenalan gig","Pelanggan tetap"].includes(r)) return "Sekolah dan kerja";
  if (r.startsWith("Kawan")||r==="Crush"||r==="Rakan serumah") return "Kawan";
  return "Kenalan";
}
function npcStatusText(n:Character):string {
  if (!n.alive) return `Meninggal dunia pada umur ${n.deathAge}`;
  if (n.left) return "Telah berpindah / renggang";
  if (n.age<3) return "Bayi";
  if (n.age<7) return "Tadika";
  if (n.age<13) return "Sekolah Rendah";
  if (n.age<=17) return "Sekolah Menengah";
  if (n.retired||n.age>=60) return "Pencen";
  if (n.job) return n.job;
  if (n.age<=26&&["Diploma","Ijazah","STPM","Matrikulasi"].includes(n.education)) return `Pelajar / ${n.education}`;
  return n.education;
}
function npcRelationViolation(g:Game, n:Character):string|null {
  const r=n.relationToPlayer, diff=Math.abs(n.age-g.age);
  if (r==="Kawan sekolah"&&(g.age<7||g.age>17||diff>2)) return `${n.name}: kawan sekolah beza umur ${diff}`;
  if (r==="Cikgu"&&n.age<21) return `${n.name}: cikgu bawah umur dewasa`;
  if (r==="Pensyarah"&&n.age<28) return `${n.name}: pensyarah terlalu muda`;
  if (r==="Rakan sekerja"&&(g.age<18||!g.job||n.age<18||n.age>59)) return `${n.name}: rakan sekerja tidak sesuai peringkat`;
  if (r==="Bos"&&(g.age<18||!g.job||n.age<25)) return `${n.name}: bos tidak sesuai peringkat`;
  if (r==="Pasangan"&&(g.age<18||n.age<18)) return `${n.name}: pasangan bawah umur`;
  if (r==="Crush"&&(g.age<13||g.age>17||diff>2)) return `${n.name}: crush tidak sesuai umur`;
  if ((r==="Kenalan gig"||r==="Pelanggan tetap")&&g.age<18) return `${n.name}: kenalan kerja untuk kanak-kanak`;
  if (r==="Anak"&&n.age>g.age-16) return `${n.name}: umur anak tidak masuk akal`;
  if (r==="Cucu"&&(n.age>=18||g.age<40)) return `${n.name}: umur cucu tidak masuk akal`;
  if (r==="Datuk/Nenek"){
    if (n.grandparentSide!=="Mak"&&n.grandparentSide!=="Ayah")
      return `${n.name}: sebelah datuk/nenek tidak ditetapkan`;
    const parentAge=(n.grandparentSide==="Mak"?g.mother.ageAtBirth:g.father.ageAtBirth)+g.age;
    if (n.alive&&(n.age<parentAge+22||n.age>parentAge+38))
      return `${n.name}: umur datuk/nenek tidak ikut umur ibu bapa sebelah ${n.grandparentSide}`;
  }
  if (r==="Sepupu"&&diff>28) return `${n.name}: sepupu beza umur terlalu besar`;
  return null;
}
function validateNpcPopulation(g:Game):{violations:number;detail:string} {
  const active=(g.npcs||[]).filter(npcActive);
  const problems:string[]=[];
  const ids=new Set<string>(), names=new Set<string>();
  const reserved=reservedPersonNames(g);
  for (const n of active){
    if (ids.has(n.id)) problems.push(`id berulang ${n.id}`); ids.add(n.id);
    if (reserved.has(n.name)) problems.push(`nama NPC sama pemain/keluarga: ${n.name}`);
    if (names.has(n.name)) problems.push(`nama aktif berulang ${n.name}`); names.add(n.name);
    const v=npcRelationViolation(g,n); if (v) problems.push(v);
    if (n.cash>npcCashCap(n.age)) problems.push(`${n.name}: tunai kanak-kanak melebihi had`);
    if (n.job&&n.salary>npcSalaryCap(n.job)) problems.push(`${n.name}: gaji bulanan tidak munasabah`);
    if (n.age<18&&n.job) problems.push(`${n.name}: kanak-kanak ada kerja tetap`);
    const parsed=parsePersonName(n.name,
      (NAMA_KUMPULAN as string[]).includes(n.familyBg) ? n.familyBg : undefined);
    if (parsed.patronymic && nameKey(parsed.patronymic)===nameKey(parsed.given))
      problems.push(`${n.name}: nama diberi sama dengan patronimik sendiri`);
    if (n.relationToPlayer==="Datuk/Nenek" && n.gender==="Lelaki"){
      const parent=n.grandparentSide==="Ayah" ? g.father : g.mother;
      const pp=parsePersonName(parent?.name||"");
      if (pp.patronymic && nameKey(parsed.given)!==nameKey(pp.patronymic))
        problems.push(`${n.name}: datuk tidak ikut patronimik tersimpan ${pp.patronymic}`);
    }
  }
  { /* nama diberi keluarga terdekat tidak berulang */
    const groups=familyGroupsOf(g);
    const core:[string,string|undefined][]=[
      ["watak",givenPartOf(g.name,groups.father)],
      ["Mak",givenPartOf(g.mother?.name||"",groups.mother)],
      ["Ayah",givenPartOf(g.father?.name||"",groups.father)],
      ...active.filter(n=>["Adik-beradik","Anak","Cucu","Datuk/Nenek","Pasangan"]
          .includes(n.relationToPlayer)||g.spouseId===n.id)
        .map(n=>[n.relationToPlayer,givenPartOf(n.name,
          (NAMA_KUMPULAN as string[]).includes(n.familyBg)?n.familyBg:undefined)] as [string,string]),
    ];
    const seenGiven=new Map<string,string>();
    for (const [who,given] of core){
      if (!given) continue;
      const k=nameKey(given);
      if (seenGiven.has(k)) problems.push(`nama diberi keluarga berulang: ${given} (${seenGiven.get(k)}/${who})`);
      else seenGiven.set(k,who);
    }
    const mp=parsePersonName(g.mother?.name||"",groups.mother);
    const fp=parsePersonName(g.father?.name||"",groups.father);
    if (mp.patronymic && nameKey(mp.patronymic)===nameKey(fp.given))
      problems.push("patronimik Mak sama dengan Ayah");
    if (mp.patronymic && fp.patronymic && nameKey(mp.patronymic)===nameKey(fp.patronymic))
      problems.push("datuk sebelah Mak sama dengan datuk sebelah Ayah");
  }
  const a=active.filter(n=>n.tier==="A").length, b=active.filter(n=>n.tier==="B").length;
  if (a>TIER_A_CAP) problems.push(`Tier A ${a}>${TIER_A_CAP}`);
  if (b>TIER_B_CAP) problems.push(`Tier B ${b}>${TIER_B_CAP}`);
  if ((g.npcs||[]).some(n=>n.tier==="C")) problems.push("Tier C masih ada rekod berat");
  return {violations:problems.length,
    detail:problems.slice(0,3).join("; ")||`Tier A ${a}/${TIER_A_CAP} · Tier B ${b}/${TIER_B_CAP} · Tier C agregat ±${g.tierCCount||TIER_C_AGGREGATE}`};
}
/* Dinamik NPC–NPC ringan: berkawan, bergaduh, berdamai, kahwin, putus. */
function npcPeerDynamics(g:Game, rng:Rng){
  const active=(g.npcs||[]).filter(npcActive);
  if (active.length<2) return;
  for (let i=0;i<6;i++){
    const a=rPick(rng,active); let b=rPick(rng,active);
    if (a.id===b.id) continue;
    let ra=a.relations.find(r=>r.id===b.id), rb=b.relations.find(r=>r.id===a.id);
    if (!ra){ ra={id:b.id,kind:"Kawan",trust:50,closeness:35,status:"Kenalan",conflicts:0,history:[]};
      a.relations.push(ra); }
    if (!rb){ rb={id:a.id,kind:"Kawan",trust:50,closeness:35,status:"Kenalan",conflicts:0,history:[]};
      b.relations.push(rb); }
    g.npcCounters.interactions++;
    const roll=rng();
    if (ra.conflicts>0&&roll<0.4){ ra.conflicts=0; rb.conflicts=0;
      ra.trust=clamp(ra.trust+6); rb.trust=clamp(rb.trust+6); ra.status="Berdamai"; rb.status="Berdamai"; }
    else if (roll<0.14){ ra.conflicts++; rb.conflicts++; g.npcCounters.conflicts++;
      ra.trust=clamp(ra.trust-5); rb.trust=clamp(rb.trust-5);
      ra.closeness=clamp(ra.closeness-4); rb.closeness=clamp(rb.closeness-4); }
    else { ra.closeness=clamp(ra.closeness+3); rb.closeness=clamp(rb.closeness+3);
      ra.trust=clamp(ra.trust+2); rb.trust=clamp(rb.trust+2);
      if (ra.closeness>=60){ ra.status="Rapat"; rb.status="Rapat"; } }
    const familyPair=FAMILY_RELATIONS.includes(a.relationToPlayer)&&FAMILY_RELATIONS.includes(b.relationToPlayer);
    if (!familyPair&&a.age>=21&&b.age>=21&&a.gender!==b.gender
        &&a.marital==="Bujang"&&b.marital==="Bujang"&&ra.closeness>=62&&rng()<0.05){
      const rule=marriageRule(a.religion||"lain-lain",b.religion||"lain-lain");
      ra.kind="Pasangan"; rb.kind="Pasangan";
      if (rule.mixedIslam){
        /* Islam + bukan Islam: serius dahulu, proses keputusan ≥1 tahun */
        const convert = a.religion!=="Islam" ? a : b;
        const other = convert===a ? b : a;
        a.marital="Hubungan serius"; b.marital="Hubungan serius";
        a.spouseId=b.id; b.spouseId=a.id;
        ra.status="Hubungan serius"; rb.status="Hubungan serius";
        convert.religionProcess={partnerId:other.id,partnerReligion:other.religion,
          yearsLeft:1,willConvert:decideConversion(convert,rng)==="sanggup",
          convertingSelf:true};
        pushMemory(a,"Percintaan",`Hubungan serius dengan ${b.name}, soal agama dibincang awal`,2);
        pushMemory(b,"Percintaan",`Hubungan serius dengan ${a.name}, soal agama dibincang awal`,2);
      } else {
        a.marital="Berkahwin"; b.marital="Berkahwin"; a.spouseId=b.id; b.spouseId=a.id;
        ra.status="Berkahwin"; rb.status="Berkahwin";
        pushMemory(a,"Percintaan",`Berkahwin dengan ${b.name}${rule.kind==="sivil"?" secara sivil":""}`,3);
        pushMemory(b,"Percintaan",`Berkahwin dengan ${a.name}${rule.kind==="sivil"?" secara sivil":""}`,3);
      }
    } else if (a.spouseId===b.id&&a.marital==="Berkahwin"&&ra.conflicts>=3&&rng()<0.25){
      a.marital="Bercerai"; b.marital="Bercerai"; a.spouseId=null; b.spouseId=null;
      ra.status="Bercerai"; rb.status="Bercerai";
    }
    if (a.relations.length>20) a.relations.splice(1,a.relations.length-20);
    if (b.relations.length>20) b.relations.splice(1,b.relations.length-20);
  }
}
/* ===== Peraturan nama dalam log cerita =====
   Orang pinggiran (jiran, cikgu, pensyarah, bos, rakan sekerja,
   kenalan, pelanggan, jurulatih, kawan komuniti) disebut peranan
   sahaja, tanpa nama langsung. Orang rapat teras (adik-beradik,
   kawan rapat, pasangan, anak, cucu, sepupu yang memang rapat)
   disebut peranan + nama pertama sahaja. Mak/Ayah/Datuk/Nenek
   peranan sahaja. Nama penuh bin/binti hanya pada log kelahiran,
   kad watak dan panel Hubungan — bukan ayat cerita tahunan. */
function firstNameOf(name:string):string {
  const clean = String(name||"").replace(/\s+(bin|binti|a\/l|a\/p|Anak|ak)\s+.*$/i,"").trim();
  const tokens = clean.split(/\s+/).filter(Boolean);
  if (!tokens.length) return "";
  if (tokens.length>1 && ["Tan","Lim","Chong","Wong","Lee","Lau"].includes(tokens[0]))
    return tokens[1];
  return tokens[0];
}
function isCoreNpc(g:Game, c:Character):boolean {
  const rel = c.relationToPlayer;
  if (g.spouseId===c.id) return true;
  if (["Adik-beradik","Anak","Cucu","Pasangan"].includes(rel)) return true;
  if (rel==="Sepupu") return c.closeness>=60;
  if (rel.startsWith("Kawan") && rel!=="Kawan komuniti") return c.closeness>=65;
  if (rel==="Rakan serumah") return c.closeness>=70;
  return false;
}
/* Label hubungan yang pemain baca mesti spesifik: datuk/nenek ada
   jantina dan sebelah keluarga, adik-beradik jadi Abang/Kakak/Adik
   ikut umur dan jantina, saudara rapat jadi Makcik/Pakcik ikut
   generasi. Label dalaman kod kekal, teks paparan tidak kabur. */
function grandparentLabel(c:Character):string {
  return `${c.gender==="Perempuan"?"Nenek":"Datuk"} sebelah ${c.grandparentSide||"Mak"}`;
}
function siblingLabel(g:Game, c:Character):string {
  if (c.age>g.age) return c.gender==="Perempuan"?"Kakak":"Abang";
  return `Adik ${c.gender==="Perempuan"?"perempuan":"lelaki"}`;
}
function saudaraLabel(g:Game, c:Character):string {
  const diff=c.age-g.age;
  if (diff>=12) return c.gender==="Perempuan"?"Makcik":"Pakcik";
  if (diff<=-12) return `Anak saudara ${c.gender==="Perempuan"?"perempuan":"lelaki"}`;
  return "Sepupu";
}
function specificRelationLabel(g:Game, c:Character):string {
  switch(c.relationToPlayer){
    case "Datuk/Nenek": return grandparentLabel(c);
    case "Adik-beradik": return siblingLabel(g,c);
    case "Saudara rapat": return saudaraLabel(g,c);
    default: return c.relationToPlayer;
  }
}
/* Orang sebenar yang menjaga pemain sekarang — bukan "Mak/Ayah"
   atau "Penjaga/keluarga" yang belum diputuskan. */
function guardianLabel(g:Game):string {
  if (g.mother?.alive) return "Mak";
  if (g.father?.alive) return "Ayah";
  const gp=(g.npcs||[]).find(n=>n.relationToPlayer==="Datuk/Nenek"&&npcActive(n));
  if (gp) return `${grandparentLabel(gp)} kau`;
  const saudara=(g.npcs||[]).find(n=>n.relationToPlayer==="Saudara rapat"&&npcActive(n));
  if (saudara) return `${saudaraLabel(g,saudara)} kau`;
  return "keluarga";
}
function parentPairLabel(g:Game):string {
  if (g.mother?.alive&&g.father?.alive) return "Mak dan Ayah";
  return guardianLabel(g);
}
function npcRoleLabel(c:Character, g?:Game):string {
  const rel = c.relationToPlayer;
  if (rel==="Jiran sebaya") return "jiran sebaya kau";
  if (rel.startsWith("Jiran")) return "jiran sebelah kau";
  switch(rel){
    case "Cikgu": return "cikgu kau";
    case "Pensyarah": return "pensyarah kau";
    case "Bos": case "Bekas bos": return "bos kau";
    case "Rakan sekerja": case "Bekas rakan sekerja": return "rakan sekerja kau";
    case "Pelanggan tetap": return "pelanggan tetap kau";
    case "Jurulatih": return "jurulatih kau";
    case "Kawan komuniti": return "kawan komuniti kau";
    case "Datuk/Nenek": return `${grandparentLabel(c)} kau`;
    case "Adik-beradik": return g?`${siblingLabel(g,c)} kau`:"adik kau";
    case "Saudara rapat": return g?`${saudaraLabel(g,c)} kau`:"makcik kau";
    case "Sepupu": return "sepupu kau";
    case "Anak": return "anak kau";
    case "Cucu": return "cucu kau";
    case "Pasangan": return "pasangan kau";
    case "Kawan sekolah": case "Crush": return "kawan sekolah kau";
    case "Kawan kuliah": return "kawan kuliah kau";
    case "Kawan aktiviti": return "kawan aktiviti kau";
    case "Kawan lama": return "kawan lama kau";
    case "Rakan serumah": return "rakan serumah kau";
    case "Kenalan pasangan": return "kenalan pasangan kau";
    default: return "kenalan kau";
  }
}
const capFirst = (s:string) => s.charAt(0).toUpperCase()+s.slice(1);
const lowFirst = (s:string) => s.charAt(0).toLowerCase()+s.slice(1);
/* Subjek ayat cerita: orang rapat teras "Sepupu kau, Aina",
   orang pinggiran "Jiran sebelah kau" — tiada nama langsung. */
function npcStorySubject(g:Game, c:Character):string {
  const rel = c.relationToPlayer;
  if (isCoreNpc(g,c)){
    const role = rel==="Pasangan"||g.spouseId===c.id ? "Pasangan kau"
      : rel==="Adik-beradik" ? `${siblingLabel(g,c)} kau`
      : rel==="Anak" ? "Anak kau"
      : rel==="Cucu" ? "Cucu kau"
      : rel==="Sepupu" ? "Sepupu kau"
      : "Kawan rapat kau";
    return `${role}, ${firstNameOf(c.name)}`;
  }
  return capFirst(npcRoleLabel(c,g));
}
/* Kenalan baharu masuk hidup pemain: peranan sahaja, ayat ringkas. */
function npcEntryStory(g:Game, c:Character):string {
  const rel = c.relationToPlayer;
  if (rel.startsWith("Jiran"))
    return "Ada jiran baharu berpindah masuk dekat rumah kau tahun ni.";
  switch(rel){
    case "Cikgu": return "Kau mula kenal cikgu baharu di sekolah tahun ni.";
    case "Pensyarah": return "Kau mula kenal pensyarah baharu di tempat belajar tahun ni.";
    case "Bos": return "Bos baharu masuk tempat kerja kau tahun ni.";
    case "Rakan sekerja": return "Ada rakan sekerja baharu masuk tempat kerja kau tahun ni.";
    case "Kenalan gig": return "Kau berkenalan dengan kenalan baharu masa buat kerja sambilan tahun ni.";
    case "Pelanggan tetap": return "Ada pelanggan tetap baharu yang mula kenal muka kau tahun ni.";
    case "Kawan sekolah": return "Kau berkenalan dengan kawan baharu di sekolah tahun ni.";
    case "Crush": return "Ada kawan sekolah yang mula buat kau segan-segan tahun ni.";
    case "Rakan serumah": return "Rakan serumah baharu masuk rumah sewa kau tahun ni.";
    case "Jurulatih": return "Jurulatih baharu mula latih pasukan kau tahun ni.";
    case "Datuk/Nenek": return `${grandparentLabel(c)} kau mula rapat dengan keluarga kau tahun ni.`;
    case "Sepupu": case "Saudara rapat":
      return `${capFirst(npcRoleLabel(c,g))} mula rapat dengan keluarga kau tahun ni.`;
    default:
      if (isCoreNpc(g,c)) return `${npcStorySubject(g,c)} mula rapat dengan kau tahun ni.`;
      if (rel.startsWith("Kawan")) return "Kau berkenalan dengan kawan baharu tahun ni.";
      return `Kau berkenalan dengan ${npcRoleLabel(c,g)} tahun ni.`;
  }
}
/* Nota notable enjin NPC ditulis semula dari sudut pemain.
   Berita orang pinggiran yang tidak kena pada hidup pemain
   (bercerai, naik pangkat, beli rumah, berpindah jauh) tidak masuk
   log langsung — kekal dalam rekod NPC/panel Dunia. Berita keluarga
   untuk pemain kanak-kanak disampaikan melalui Mak/Ayah. */
function npcNotableStory(g:Game, c:Character, note:string):string|null {
  const rel = c.relationToPlayer;
  const core = isCoreNpc(g,c);
  const subj = npcStorySubject(g,c);
  const parent = g.mother?.alive ? "Mak" : g.father?.alive ? "Ayah" : null;
  const familyCore = core && ["Adik-beradik","Sepupu","Cucu"].includes(rel);
  const via = g.age<13 && parent && familyCore;
  const S = via ? `${parent} cerita ${lowFirst(subj)}` : subj;
  if (/meninggal dunia/.test(note)){
    if (!core && rel!=="Datuk/Nenek") return null;
    /* kematian orang rapat: orang spesifik + kesan pada pemain,
       dan ayat ini jadi perenggan sendiri dalam log tahunan */
    const kesan = rel==="Datuk/Nenek"
      ? (g.age<7 && parent
          ? `Kau pegang tangan ${parent} sepanjang hari tu, dan rumah kampung terasa sunyi sangat.`
          : "Masa semua orang berkumpul di rumah kampung, kerusi tempat dia selalu duduk kosong je.")
      : rel==="Adik-beradik"
      ? "Rumah terasa sunyi lain macam lepas tu, dan kau asyik teringat suara dia."
      : rel==="Anak" ? "Tiada ayat yang cukup untuk benda ni. Kau ambil masa berkabung betul-betul."
      : rel==="Cucu" ? "Kau simpan gambar dia elok-elok dan sebut nama dia dalam doa tiap malam."
      : rel==="Pasangan" ? "Rumah terasa sunyi lain macam, dan rutin berdua yang biasa tu tiba-tiba tiada."
      : "Kau teringat semua borak dan gelak korang, dan rasa kehilangan tu datang bergelombang.";
    return `${subj} meninggal dunia tahun ni pada umur ${c.age}.${c.deathCause?` ${c.deathCause}`:""} ${kesan}`;
  }
  if (/berpindah dari/.test(note)){
    if (!core) return null; /* orang pinggiran berpindah keluar: tiada ayat */
    const dest = /berpindah dari .+ ke (.+)$/.exec(note)?.[1] || "tempat lain";
    const tail = rel==="Pasangan"||rel==="Anak"
      ? "dan kau kena susun semula rutin hidup kau"
      : rel==="Cucu" ? "dan rumah terasa sunyi sikit lepas tu"
      : "lepas ni mungkin jumpa masa raya je";
    return `${S} berpindah ke ${dest} tahun ni — ${tail}.`;
  }
  if (/berkahwin/.test(note)){
    if (!core || rel==="Pasangan") return null;
    return `${S} baru berkahwin tahun ni${g.age>=13?", dan kau tumpang gembira tengok dia":""}.`;
  }
  if (/berpisah baik-baik/.test(note)){
    if (!core || g.age<16) return null;
    return `${subj} dan pasangannya berpisah baik-baik tahun ni pasal soal agama. Kau dengar je, tak masuk campur.`;
  }
  if (/bercerai/.test(note)){
    if (!core || g.age<16) return null;
    return `${subj} bercerai tahun ni. Kau tanya khabar dan dengar je dulu, tak banyak soal.`;
  }
  if (/dapat anak/.test(note)){
    if (!core || rel==="Pasangan") return null;
    return `${S} baru dapat anak tahun ni${g.age>=13?", dan kau sempat ziarah tengok bayi dia":""}.`;
  }
  if (/tamat SPM/.test(note)){
    if (!core) return null;
    return `${S} tamat SPM tahun ni${familyCore?", dan orang rumah sibuk tanya rancangan dia lepas ni":""}.`;
  }
  if (/bersara/.test(note)){
    if (rel==="Cikgu" && g.age<=17)
      return "Cikgu kau bersara tahun ni, dan kelas terasa lain sikit lepas tu.";
    if (rel==="Pensyarah" && g.studying)
      return "Pensyarah kau bersara tahun ni, dan kelas dia diambil alih orang baharu.";
    if (!core && rel!=="Datuk/Nenek") return null;
    return rel==="Datuk/Nenek"
      ? `${subj} dah lama bersara dan hidupnya perlahan sekarang — pagi-pagi dia duduk di beranda tengok orang lalu.`
      : `${subj} bersara tahun ni dan mula hidup lebih perlahan.`;
  }
  if (/dapat kerja/.test(note)){
    if (!core) return null;
    return `${S} mula kerja tahun ni${c.job?` sebagai ${c.job}`:""}.`;
  }
  if (/berhenti kerja|dibuang kerja/.test(note)){
    if (rel==="Bos" && g.job && g.age>=18)
      return "Bos kau bertukar tahun ni — orang baharu ambil alih, dan semua orang tengah sesuaikan diri.";
    if (rel==="Rakan sekerja" && g.job && g.age>=18)
      return "Seorang rakan sekerja kau berhenti tahun ni, dan meja sebelah kau kosong beberapa minggu.";
    if (!core || g.age<16) return null;
    return /dibuang/.test(note)
      ? `${subj} hilang kerja tahun ni. Kau tanya khabar dan dengar je dulu.`
      : `${subj} berhenti kerja tahun ni dan tengah fikir langkah seterusnya.`;
  }
  if (/naik pangkat/.test(note)){
    if (!core || (g.age<13 && !via)) return null;
    return via ? `${S} baru naik pangkat tahun ni.`
      : `${subj} naik pangkat tahun ni. Kau ucap tahniah dan tumpang bangga.`;
  }
  if (/mulakan perniagaan/.test(note)){
    if (!core || (g.age<13 && !via)) return null;
    return `${S} baru mulakan perniagaan sendiri tahun ni.`;
  }
  if (/beli rumah/.test(note)){
    if (!core || (g.age<13 && !via)) return null;
    return via ? `${S} baru beli rumah tahun ni.`
      : `${subj} beli rumah tahun ni, dan kau sempat singgah tengok tempat baharu dia.`;
  }
  return null;
}
/* Pool ayat hidup NPC: nama pertama hanya orang rapat teras,
   orang pinggiran peranan sahaja. Ayat ikut umur NPC juga —
   "kurang sihat, jaga makan" dan "nampak penat" bukan untuk
   kawan sebaya kanak-kanak. */
function npcLifePool(g:Game, c:Character):string[] {
  const rel = c.relationToPlayer;
  const subj = npcStorySubject(g,c);
  const interest = c.interests?.[0] || "hobi dia";
  const pool:string[] = [];
  if (g.age<13){
    if (c.age<=17) pool.push(
      `${subj} main dengan kau sampai petang dan kongsi jajan masa rehat.`,
      `${subj} cerita pasal ${interest} dengan mata bersinar — kau dengar sampai habis.`);
    else pool.push(
      `${subj} tegur kau mesra bila jumpa dan tanya pasal sekolah.`,
      `${subj} cerita pasal ${interest} dan kau dengar sambil makan kuih yang dia hulur.`);
    if (isCoreNpc(g,c) && c.age>17)
      pool.push(`${subj} nampak penat kebelakangan ni, tapi tetap senyum bila jumpa kau.`);
  } else {
    pool.push(`${subj} cerita pasal ${interest} dengan mata bersinar — lama tak nampak dia seceria tu.`);
    if (c.age>=18) pool.push(
      `${subj} mula berkebun di belakang rumah dan asyik tunjuk pokok dia bila jumpa.`,
      `Jiran kawasan kau buat kenduri kecil dan ${lowFirst(subj)} antara yang paling sibuk tolong.`);
    if (c.age>=25) pool.push(
      `${subj} nampak penat kebelakangan ni, tapi tetap senyum bila jumpa.`,
      `${subj} kurang sihat sikit tahun ni dan mula jaga makan betul-betul.`);
    if (g.age>=16 && c.age>=18)
      pool.push(`${subj} ajak lepak mamak dan borak pasal zaman dulu sampai kedai nak tutup.`);
  }
  if (rel==="Adik-beradik" && c.age>=13) pool.push(
    `${subj} makin dewasa — borak korang sekarang macam kawan rapat, bukan lagi borak budak-budak.`,
    ...(c.age>=16?[`${subj} telefon tanya khabar ${parentPairLabel(g)} dan cerita hidup dia sekarang.`]:[]));
  if (rel==="Pasangan") pool.push(
    `${subj} tertidur awal malam ni, penat sangat. Kau selimutkan dia dan kemas dapur senyap-senyap.`,
    `${subj} gelak besar pasal benda kecil hari ni — bunyi yang kau harap takkan hilang.`);
  if (rel==="Anak") pool.push(
    `${subj} makin tinggi dan makin banyak soalan. Masa memang tak tunggu sesiapa.`,
    `${subj} peluk kau tiba-tiba tanpa sebab. Benda macam tu yang buat hari berat jadi ringan.`);
  if (c.age>=60) pool.push(
    `${subj} makin uzur dan jalan perlahan sekarang. Kau mula singgah lebih kerap.`,
    `${subj} suka cerita kisah lama tiap kali jumpa — dan kau dengar sampai habis.`);
  if (c.children>0 && c.age>=20 && g.age>=13)
    pool.push(`${subj} sibuk dengan anak-anak dia tahun ni, tapi tetap sempat tanya khabar kau.`);
  return pool;
}
/* Kemasukan/keluar semula jadi setahun — log hanya untuk yang penting. */
function yearlyNpcFlow(g:Game, rng:Rng):string|null {
  let note:string|null=null;
  const added=ensureNpcPopulation(g,rng,3);
  const important=added.find(n=>(n.tier==="A"||n.closeness>=60) && npcNoteRelevant(g,n));
  if (important && g.age>=7) note=npcEntryStory(g,important);
  if (rng()<0.42){
    const spec=pickEntrySpec(g,rng);
    const bCount=g.npcs.filter(n=>n.tier==="B"&&npcActive(n)).length;
    if (bCount<TIER_B_CAP){
      const npc=makeNpcForRelation(g,spec,rng,"semula jadi");
      g.npcs.push(npc); linkNpcToPeer(g,npc,rng);
      if (!note&&g.age>=7&&(npc.closeness>=56||spec.relation.startsWith("Jiran")))
        note=npcEntryStory(g,npc);
    }
  }
  if (rng()<0.24){
    const candidates=g.npcs.filter(n=>n.tier==="B"&&npcActive(n)&&n.closeness<46
      &&!ESSENTIAL_RELATIONS.includes(n.relationToPlayer)&&g.spouseId!==n.id);
    if (candidates.length){
      const gone=rPick(rng,candidates);
      gone.left=true; g.npcCounters.moves++;
      g.tierCCount=Math.min(360,(g.tierCCount||TIER_C_AGGREGATE)+1);
      pushMemory(gone,"Memori","Berpindah / hubungan renggang dengan pemain",1);
      /* orang pinggiran berpindah keluar: tiada ayat dalam log */
      if (!note&&isCoreNpc(g,gone)&&g.age>=13)
        note=`${npcStorySubject(g,gone)} berpindah dan hubungan korang perlahan-lahan renggang.`;
    }
  }
  npcPeerDynamics(g,rng);
  /* Tier C agregat bergerak secara statistik sahaja */
  g.npcCounters.births+=rInt(rng,2,6);
  g.npcCounters.deaths+=rInt(rng,1,4);
  g.npcCounters.moves+=rInt(rng,1,5);
  g.tierCCount=Math.max(270,Math.min(330,(g.tierCCount||TIER_C_AGGREGATE)+rInt(rng,-4,4)));
  return note;
}
function createNpcPool(seed:number, playerAge:number, state:string, familyEcon:string,
  siblingNames:{name:string;gender:string;age:number}[],
  group?:NamaKumpulan, religion?:Religion):Character[] {
  const rng=mulberry32(seed^0x9e3779b9);
  return siblingNames.map(s=>makeCharacter(rng,{name:s.name,gender:s.gender,age:s.age,state,
    birthState:state,familyEcon,tier:"A",relationToPlayer:"Adik-beradik",
    ...(group?{familyBg:group}:{}), ...(religion?{religion}:{}),
    closeness:rInt(rng,55,85),trust:rInt(rng,55,85)}));
  void playerAge;
}
function tickWorldNpcs(g:Game):string[] {
  if (!g.npcs) g.npcs=[];
  const rng=mulberry32(g.rngState||g.seed||1);
  g.rngState=((g.rngState||g.seed||1)*1664525+1013904223)>>>0;
  g.worldYear=(g.worldYear||0)+1;
  const notes:string[]=[];
  for (const c of g.npcs){
    if (c.tier==="C"||c.left) continue; /* Tier C agregat; yang keluar tidak di-tick */
    const note=tickNpc(c,rng,g.npcCounters,c.tier==="A");
    if (!note) continue;
    /* Hanya orang yang berkaitan dengan pemain masuk cerita tahunan.
       Kematian/berita kenalan jauh tidak diceritakan — dunia mereka
       tetap bergerak, cuma bukan dalam log hidup kau. */
    const relevant = npcNoteRelevant(g,c)
      || (c.relationToPlayer==="Bos" && /berhenti kerja|dibuang kerja/.test(note) && !!g.job)
      || (c.relationToPlayer==="Cikgu" && /bersara/.test(note) && g.age>=7 && g.age<=17);
    if (!relevant) continue;
    /* ayat enjin mentah tidak ditampal: ditulis semula ikut
       peraturan nama, atau dibuang jika orang pinggiran */
    const phrased = npcNotableStory(g,c,note);
    if (!phrased) continue;
    const big = /meninggal dunia|dapat anak|berpindah|bercerai/.test(note);
    const career = /dapat kerja|naik pangkat|berhenti kerja|dibuang kerja|bersara|mulakan perniagaan|beli rumah/.test(note);
    if (big) notes.push(phrased);
    else if (career && rng()<0.25) notes.push(phrased);
    else if (!career && !big && g.age>=7 && rng()<0.3) notes.push(phrased);
  }
  /* Proses masuk Islam NPC–NPC yang cukup tempoh: keputusan sendiri,
     kahwin hanya selepas itu; menolak tidak dipaksa. */
  for (const c of g.npcs){
    const proc=c.religionProcess;
    if (!proc?.partnerId || proc.yearsLeft>0) continue;
    const partner=g.npcs.find(n=>n.id===proc.partnerId);
    c.religionProcess=null;
    if (!partner||!partner.alive){ c.marital="Bujang"; c.spouseId=null; continue; }
    if (proc.willConvert){
      c.religion="Islam"; c.practices=practicesFor("Islam",c.religiosity);
      c.marital="Berkahwin"; partner.marital="Berkahwin";
      pushMemory(c,"Percintaan",`Masuk Islam atas keputusan sendiri, berkahwin dengan ${partner.name}`,3);
      pushMemory(partner,"Percintaan",`Berkahwin dengan ${c.name} selepas proses selesai`,3);
      /* perkahwinan dua NPC hanya masuk log jika kedua-duanya rapat */
      if (!notes.length && isCoreNpc(g,c) && isCoreNpc(g,partner)){
        const pair=`${lowFirst(npcStorySubject(g,c))} dan ${lowFirst(npcStorySubject(g,partner))} berkahwin selepas soal agama selesai dibincang.`;
        const parent=g.mother?.alive?"Mak":g.father?.alive?"Ayah":null;
        notes.push(g.age<13&&parent?`${parent} cerita ${pair}`:capFirst(pair));
      }
    } else {
      c.marital="Bujang"; partner.marital="Bujang";
      c.spouseId=null; partner.spouseId=null;
      pushMemory(c,"Percintaan","Tidak sanggup masuk Islam, berpisah baik-baik tanpa paksaan",3);
      pushMemory(partner,"Percintaan","Hubungan tamat baik-baik pasal soal agama",3);
    }
  }
  /* Draft 2.3: NPC masuk/keluar semula jadi + dinamik NPC–NPC + Tier C agregat */
  const flowNote=yearlyNpcFlow(g,rng);
  if (flowNote) notes.unshift(flowNote);
  /* Ayat hidup NPC: hanya orang berkaitan, dan pool ikut umur pemain.
     Bawah 7 tiada nota NPC dewasa langsung; 7–12 hanya ayat keluarga/
     kawan sebaya yang masuk akal untuk kanak-kanak. */
  const close=(g.npcs||[]).filter(n=>npcActive(n)&&n.tier!=="C"&&npcNoteRelevant(g,n));
  if (close.length && g.age>=7 && rng()<0.55){
    const c=rPick(rng,close);
    const pool=npcLifePool(g,c);
    if (pool.length) notes.push(rPick(rng,pool));
  }
  /* paling banyak satu ayat NPC dalam log tahunan */
  return notes.slice(0,1);
}
function recordTx(g:Game,label:string,amount:number,category?:string){
  if (!amount) return;
  g.txTotal=(g.txTotal||0)+Math.round(amount);
  g.transactions=g.transactions||[];
  g.transactions.push({age:g.age,label,amount:Math.round(amount),balance:Math.max(0,g.cash),
    category:category||(amount>=0?"Pendapatan":"Belanja")});
  if (g.transactions.length>240) g.transactions.splice(0,g.transactions.length-240);
}

/* ================= DRAFT 3.0 LIVING WORLD =================
   Shared world state: cuaca/iklim, kawasan, politik fiksyen, ekonomi,
   masyarakat, ekosistem, organisasi, haiwan & autonomous entity.
   Semua modul baca/tulis objek yang sama (g.worldState) — tiada logik
   cuaca/ekonomi/event pendua dalam panel. Angka ialah konfigurasi
   permainan, bukan statistik atau parti sebenar. Kalibrasi: mean
   reversion + tindak balas polisi + penyelenggaraan supaya dunia
   30 tahun tidak runtuh ke sifar dan kos tidak melekat maksimum. */
type EntityKind = "human"|"cat"|"dog"|"bird"|"wild"|"farm"|"aquatic"|"organization"|"autonomous";
const ENTITY_KIND_LABEL:Record<EntityKind,string> = {
  human:"Manusia", cat:"Kucing", dog:"Anjing", bird:"Burung", wild:"Haiwan liar",
  farm:"Haiwan ternakan", aquatic:"Haiwan akuatik", organization:"Organisasi",
  autonomous:"Mesin dan Sistem",
};
const ANIMAL_KINDS:EntityKind[] = ["cat","dog","bird","wild","farm","aquatic"];
const WORLD_CAPS = { animal:30, organization:24, autonomous:12 };
type WorldEntity = {
  id:string; kind:EntityKind; species:string; name:string; age:number; lifespan:number;
  alive:boolean; status:string; personality:string[]; needs:Record<string,number>;
  condition:number; location:string; movement:string; routine:string;
  memory:string[]; relationships:string[]; history:string[]; cooldowns:Record<string,number>;
  owner:string|null; habitat:string; resources:number; workers:number; members:number;
  reputation:number; battery:number; lastAction:string; metAge:number;
};
type ActiveWorldEvent = { id:string; defId:string; title:string; startYear:number;
  startSeason:number; remainingSeasons:number; severity:number; affected:string[]; note:string };
type WorldState = {
  version:number; year:number; seasonIdx:number; season:string; weather:string;
  temperature:number; humidity:number; climateNote:string; lastTickAge:number;
  playerIncomeMult:number; floodThisYear:boolean; electionDue:boolean;
  area:{ name:string; state:string; density:number; infrastructure:number; traffic:number;
    pollution:number; cleanliness:number; safety:number; housing:number; facilities:number;
    resources:number; habitat:number; waterQuality:number };
  politics:{ government:string; party:string; termYears:number; nextElectionYear:number;
    taxRate:number; subsidy:number; publicSpending:number; policy:string; approval:number;
    electionPending?:boolean; support?:Record<string,number>; lastElectionYear?:number };
  economy:{ inflation:number; costIndex:number; jobOpportunities:number; unemployment:number;
    businessHealth:number; demand:number; supply:number; crime:number; education:number;
    publicHealth:number; population:number; community:number };
  ecosystem:{ cat:number; dog:number; bird:number; wild:number; farm:number; aquatic:number;
    balance:number; wildEncounters:number; disease:number };
  entities:WorldEntity[]; activeEvents:ActiveWorldEvent[];
  scheduledEvents:ActiveWorldEvent[]; history:string[];
  cooldowns:Record<string,number>;
  counters:{ births:number; deaths:number; orgClosed:number; orgOpened:number;
    events:number; floods:number; elections:number; animalsLost:number };
};
const WORLD_SEASONS = ["Tengkujuh Timur Laut","Peralihan","Monsun Barat Daya","Musim Kering"];
/* Draft 3.0.1: tiga parti sahaja, fokus senang dibeza dalam sekali baca. */
const FICTIONAL_PARTIES = ["Gabungan Cahaya","Pakatan Tunas","Rimba Sejahtera"];
const PARTY_INFO:Record<string,{sub:string;policy:string;focusLog:string}> = {
  "Gabungan Cahaya":{sub:"Subsidi lebih, harga barang lebih terkawal. Kerja dan sekolah bergerak perlahan.",
    policy:"subsidi dan harga barang",focusLog:"subsidi dan harga barang"},
  "Pakatan Tunas":{sub:"Peluang kerja dan sekolah lebih baik. Subsidi kurang, harga barang naik sikit.",
    policy:"peluang kerja dan sekolah",focusLog:"peluang kerja dan sekolah"},
  "Rimba Sejahtera":{sub:"Alam, klinik dan kawasan lebih bersih. Peluang kerja bergerak perlahan.",
    policy:"alam, klinik dan kebersihan kawasan",focusLog:"alam, klinik dan kebersihan kawasan"},
};
function normalizePartyName(p:any):string {
  if (p==="Parti Rimba Sejahtera") return "Rimba Sejahtera";
  if (p==="Barisan Pelita") return "Pakatan Tunas";
  return FICTIONAL_PARTIES.includes(p) ? p : "Gabungan Cahaya";
}
const FICTIONAL_POLICIES = ["subsidi sara hidup bersasar","naik taraf klinik komuniti",
  "program latihan kerja belia","pemulihan sungai dan habitat","bantuan perniagaan kecil",
  "pengangkutan awam kawasan","keselamatan dan lampu jalan","sokongan petani dan nelayan kecil"];
const EAST_COAST = ["Kelantan","Terengganu","Pahang","Johor"];
const RURAL_STATES = ["Kelantan","Terengganu","Pahang","Kedah","Perlis","Sabah","Sarawak","Perak"];
const COASTAL_STATES = ["Kelantan","Terengganu","Pahang","Johor","Kedah","Perlis","Pulau Pinang",
  "Melaka","Negeri Sembilan","Selangor","Perak","Sabah","Sarawak","Labuan"];
const mr = (v:number,target:number,rate:number,rng:Rng,noise=1.6) =>
  clamp(v + (target-v)*rate + (rng()*2-1)*noise);
let worldSeq = 0;
function worldId(prefix:string,rng:Rng){ return `${prefix}-${(++worldSeq)}-${Math.floor(rng()*1e9).toString(36)}`; }
function entityEmoji(e:WorldEntity):string {
  return e.kind==="cat"?"🐱":e.kind==="dog"?"🐶":e.kind==="bird"?"🐦":e.kind==="wild"?"🐒"
    :e.kind==="farm"?"🐔":e.kind==="aquatic"?"🐟":e.kind==="organization"?"🏢":"🤖";
}
function makeWorldEntity(rng:Rng,kind:EntityKind,species:string,name:string,state:string,
  over:Partial<WorldEntity>={}):WorldEntity {
  const lifespan = kind==="cat"?rInt(rng,12,18):kind==="dog"?rInt(rng,10,15)
    :kind==="bird"?rInt(rng,6,20):kind==="wild"?rInt(rng,12,30):kind==="farm"?rInt(rng,5,12)
    :kind==="aquatic"?rInt(rng,4,15):kind==="organization"?rInt(rng,25,80):rInt(rng,6,14);
  const needs:Record<string,number> = kind==="organization"
    ? {sumber:rInt(rng,45,75),pekerja:rInt(rng,45,75),pelanggan:rInt(rng,45,75),reputasi:rInt(rng,45,75)}
    : kind==="autonomous"
    ? {bateri:rInt(rng,55,95),penyelenggaraan:rInt(rng,50,85),keadaan:rInt(rng,55,90)}
    : {lapar:rInt(rng,35,70),tenaga:rInt(rng,45,85),kesihatan:rInt(rng,55,92),
       kasihSayang:rInt(rng,30,75),kebersihan:rInt(rng,40,85)};
  const e:WorldEntity = {
    id:worldId(kind,rng), kind, species, name,
    age:over.age ?? (kind==="organization"?rInt(rng,1,20):rInt(rng,0,Math.max(1,Math.floor(lifespan*0.6)))),
    lifespan, alive:true, status:"aktif",
    personality:kind==="organization"?[rPick(rng,["mesra komuniti","berhati-hati","bercita-cita","tradisional"])]
      :kind==="autonomous"?[rPick(rng,["teratur","sensitif gangguan","jimat kuasa"])]
      :[rPick(rng,["manja","berdikari","pemalu","aktif","suka meneroka","tenang"])],
    needs, condition:rInt(rng,55,90), location:state,
    movement:kind==="bird"?"terbang sekitar kawasan":kind==="aquatic"?"berenang di perairan setempat"
      :kind==="organization"?"beroperasi di premis tetap":kind==="autonomous"?"bergerak ikut laluan tetap"
      :"bergerak sekitar kawasan",
    routine:kind==="organization"?"buka, layan pelanggan/ahli, urus sumber"
      :kind==="autonomous"?"operasi, caj kuasa, semak sistem"
      :"makan, rehat, bergerak, sosial",
    memory:[], relationships:[], history:[], cooldowns:{},
    owner:null, habitat:kind==="aquatic"?"sungai/pesisir":kind==="wild"?"hutan pinggir kawasan"
      :kind==="farm"?"kandang/kebun":kind==="bird"?"pokok dan bumbung":"kawasan perumahan",
    resources:kind==="organization"?rInt(rng,40,78):0,
    workers:kind==="organization"?rInt(rng,2,40):0,
    members:kind==="organization"?rInt(rng,10,300):0,
    reputation:rInt(rng,45,78), battery:kind==="autonomous"?rInt(rng,55,95):0,
    lastAction:"", metAge:0,
  };
  return {...e,...over,id:over.id||e.id,needs:{...needs,...(over.needs||{})}};
}
function defaultWorldEntities(rng:Rng,state:string,light=false):WorldEntity[] {
  const animals:[EntityKind,string,string][] = [
    ["cat","Kucing tempatan","Oyen"],["cat","Kucing tempatan","Tompok"],
    ["dog","Anjing tempatan","Rocky"],["bird","Burung merpati","Merpati Taman"],
    ["bird","Burung tekukur","Tekukur Pagi"],["wild","Monyet ekor panjang","Kumpulan Monyet Pinggir Hutan"],
    ["farm","Ayam kampung","Ayam Kampung Pak Din"],["farm","Kambing","Kambing Kebun"],
    ["aquatic","Ikan sungai","Ikan Sungai Setempat"],["aquatic","Udang sungai","Udang Sungai"],
  ];
  const orgs:[string,string][] = [
    ["Sekolah",`Sekolah Kebangsaan Taman ${state}`],["Klinik","Klinik Komuniti Sejahtera"],
    ["Kedai runcit","Kedai Runcit Mak Limah"],["Syarikat","Syarikat Logistik Tunas"],
    ["NGO","NGO Alam & Komuniti"],["Persatuan penduduk","Persatuan Penduduk Taman Harmoni"],
    ["Kelab","Kelab Belia & Sukan Kawasan"],["Koperasi","Koperasi Penduduk Setempat"],
  ];
  const autos:[string,string][] = [
    ["Sistem trafik","Sistem Lampu Trafik Pintar"],["Kiosk layan diri","Kiosk Layan Diri Komuniti"],
    ["Mesin vending","Mesin Vending Taman"],["Dron penghantaran","Dron Penghantaran Tunas"],
  ];
  const list:WorldEntity[] = [];
  for (const [k,sp,n] of (light?animals.slice(0,4):animals)) list.push(makeWorldEntity(rng,k,sp,n,state));
  for (const [sp,n] of (light?orgs.slice(0,6):orgs)) list.push(makeWorldEntity(rng,"organization",sp,n,state));
  for (const [sp,n] of (light?autos.slice(0,2):autos)) list.push(makeWorldEntity(rng,"autonomous",sp,n,state));
  return list;
}
function defaultWorldState(seed:number,state:string,playerAge:number,worldYear=0,light=false):WorldState {
  const rng = mulberry32((seed^0x30d1a)^playerAge*131);
  const urban = HIGH_COST.includes(state)?78:MID_COST.includes(state)?58:38;
  const party = rPick(rng,FICTIONAL_PARTIES);
  const year = Math.max(1,worldYear+1);
  return {
    version:1, year, seasonIdx:rInt(rng,0,3), season:"", weather:"panas",
    temperature:31, humidity:78, climateNote:"", lastTickAge:playerAge,
    playerIncomeMult:1, floodThisYear:false, electionDue:false,
    area:{ name:`Kawasan ${state}`, state, density:urban,
      infrastructure:mr(62,66,0.1,rng,4), traffic:clamp(urban*0.8), pollution:clamp(urban*0.55),
      cleanliness:62, safety:64, housing:clamp(100-urban*0.45), facilities:60,
      resources:RURAL_STATES.includes(state)?68:48, habitat:RURAL_STATES.includes(state)?66:44,
      waterQuality:62 },
    politics:{ government:`Kerajaan ${party}`, party, termYears:rInt(rng,0,4),
      nextElectionYear:year+rInt(rng,1,5), taxRate:5, subsidy:50, publicSpending:55,
      policy:PARTY_INFO[party].policy, approval:rInt(rng,45,65),
      electionPending:false, support:{}, lastElectionYear:0 },
    economy:{ inflation:2.4, costIndex:53, jobOpportunities:52, unemployment:6,
      businessHealth:51, demand:52, supply:52, crime:34, education:58, publicHealth:70,
      population:urban*900, community:55 },
    ecosystem:{ cat:420, dog:180, bird:900, wild:260, farm:640, aquatic:780,
      balance:58, wildEncounters:22, disease:18 },
    entities:defaultWorldEntities(rng,state,light),
    activeEvents:[], scheduledEvents:[], history:[], cooldowns:{},
    counters:{births:0,deaths:0,orgClosed:0,orgOpened:0,events:0,floods:0,elections:0,animalsLost:0},
  };
}
function sanitizeWorldState(raw:any,seed:number,state:string,playerAge:number,worldYear=0):WorldState {
  const base = defaultWorldState(seed,state,playerAge,worldYear);
  if (!raw || typeof raw!=="object") return base;
  const w:WorldState = {...base,...raw,
    area:{...base.area,...(raw.area||{})}, politics:{...base.politics,...(raw.politics||{})},
    economy:{...base.economy,...(raw.economy||{})}, ecosystem:{...base.ecosystem,...(raw.ecosystem||{})},
    counters:{...base.counters,...(raw.counters||{})},
    cooldowns:(raw.cooldowns&&typeof raw.cooldowns==="object")?raw.cooldowns:{},
    history:Array.isArray(raw.history)?raw.history.filter((x:any)=>typeof x==="string").slice(-40):[],
    activeEvents:Array.isArray(raw.activeEvents)?raw.activeEvents.slice(0,12):[],
    scheduledEvents:Array.isArray(raw.scheduledEvents)?raw.scheduledEvents.slice(0,12):[],
    entities:Array.isArray(raw.entities)&&raw.entities.length?raw.entities:base.entities,
  };
  w.seasonIdx = Math.max(0,Math.min(3,Math.floor(Number(w.seasonIdx)||0)));
  w.season = WORLD_SEASONS[w.seasonIdx];
  w.year = Math.max(1,Math.floor(Number(w.year)||1));
  w.temperature = Math.max(20,Math.min(42,Number(w.temperature)||31));
  w.humidity = clamp(Number(w.humidity)||78);
  for (const k of Object.keys(w.area) as (keyof WorldState["area"])[])
    if (typeof (w.area as any)[k]==="number") (w.area as any)[k]=clamp((w.area as any)[k]);
  for (const k of ["costIndex","jobOpportunities","businessHealth","demand","supply","crime",
      "education","publicHealth","community"] as const)
    w.economy[k]=clamp(Number(w.economy[k])||50);
  w.economy.inflation=Math.max(-1,Math.min(20,Number(w.economy.inflation)||2.4));
  w.economy.unemployment=Math.max(1,Math.min(25,Number(w.economy.unemployment)||6));
  w.economy.population=Math.max(0,Math.round(Number(w.economy.population)||10000));
  for (const k of ["cat","dog","bird","wild","farm","aquatic"] as const)
    w.ecosystem[k]=Math.max(0,Math.min(100000,Math.round(Number(w.ecosystem[k])||0)));
  w.ecosystem.balance=clamp(Number(w.ecosystem.balance)||55);
  w.ecosystem.wildEncounters=clamp(Number(w.ecosystem.wildEncounters)||20);
  w.ecosystem.disease=clamp(Number(w.ecosystem.disease)||15);
  w.politics.subsidy=clamp(Number.isFinite(Number(w.politics.subsidy))?Number(w.politics.subsidy):50);
  w.politics.publicSpending=clamp(Number(w.politics.publicSpending)||55);
  w.politics.approval=clamp(Number(w.politics.approval)||55);
  w.politics.taxRate=Math.max(0,Math.min(20,Number(w.politics.taxRate)||5));
  /* save lama: nama parti lama dipetakan, label berulang dibuang */
  w.politics.party=normalizePartyName(w.politics.party);
  w.politics.government=`Kerajaan ${w.politics.party}`;
  if (!Object.values(PARTY_INFO).some(p=>p.policy===w.politics.policy))
    w.politics.policy=PARTY_INFO[w.politics.party].policy;
  w.politics.electionPending=!!w.politics.electionPending;
  w.politics.support=(w.politics.support&&typeof w.politics.support==="object")?w.politics.support:{};
  w.politics.lastElectionYear=Math.max(0,Math.floor(Number(w.politics.lastElectionYear)||0));
  /* cap entiti terperinci + pangkas rekod mati lama supaya save ringan */
  const seen=new Set<string>(); const kept:WorldEntity[]=[];
  const counts:Record<string,number>={};
  for (const e of w.entities){
    if (!e||typeof e!=="object"||typeof e.name!=="string") continue;
    if (!e.id||seen.has(e.id)) e.id=worldId(e.kind||"cat",Math.random);
    seen.add(e.id);
    e.memory=Array.isArray(e.memory)?e.memory.slice(-12):[];
    e.history=Array.isArray(e.history)?e.history.slice(-12):[];
    e.relationships=Array.isArray(e.relationships)?e.relationships.slice(0,12):[];
    e.needs=(e.needs&&typeof e.needs==="object")?e.needs:{};
    for (const k of Object.keys(e.needs)) e.needs[k]=clamp(Number(e.needs[k])||50);
    e.condition=clamp(Number(e.condition)||60); e.reputation=clamp(Number(e.reputation)||50);
    e.resources=clamp(Number(e.resources)||0); e.battery=clamp(Number(e.battery)||0);
    e.age=Math.max(0,Number(e.age)||0); e.lifespan=Math.max(1,Number(e.lifespan)||10);
    const bucket = ANIMAL_KINDS.includes(e.kind)?"animal":e.kind;
    const cap = (WORLD_CAPS as any)[bucket]||30;
    counts[bucket]=(counts[bucket]||0)+1;
    if (e.alive && counts[bucket]>cap) continue;
    kept.push(e);
  }
  const dead=kept.filter(e=>!e.alive);
  w.entities = dead.length>12 ? kept.filter(e=>e.alive||dead.indexOf(e)>=dead.length-12) : kept;
  if (!w.entities.some(e=>e.alive&&e.kind==="organization"))
    w.entities.push(...defaultWorldEntities(mulberry32(seed^0x09a6),state,true)
      .filter(e=>e.kind==="organization").slice(0,3));
  w.playerIncomeMult=Math.max(0.8,Math.min(1.15,Number(w.playerIncomeMult)||1));
  return w;
}
function ensureWorldState(g:Game):WorldState {
  if (!g.worldState || typeof g.worldState!=="object")
    g.worldState = defaultWorldState(g.seed||1,g.state,g.age,g.worldYear||0);
  else g.worldState = sanitizeWorldState(g.worldState,g.seed||1,g.state,g.age,g.worldYear||0);
  if (!g.worldState.season) g.worldState.season=WORLD_SEASONS[g.worldState.seasonIdx];
  return g.worldState;
}
function worldCostMult(g:Game):number {
  const w=g.worldState; if(!w) return 1;
  return Math.max(0.85,Math.min(1.25,0.82+(w.economy.costIndex||53)/260));
}
function worldIncomeMult(g:Game):number {
  const w=g.worldState; if(!w) return 1;
  return Math.max(0.75,Math.min(1.15,(w.playerIncomeMult||1)*(0.92+(w.economy.jobOpportunities||52)/650)));
}
function worldJobChanceDelta(g:Game):number {
  const w=g.worldState; if(!w) return 0;
  return ((w.economy.jobOpportunities||52)-52)/500 - Math.max(0,(w.economy.unemployment||6)-6)/120;
}
function pushWorldHistory(w:WorldState,text:string){
  w.history.push(`Tahun dunia ${w.year} · ${w.season}: ${text}`);
  if (w.history.length>40) w.history.splice(0,w.history.length-40);
}
function pushEntityMemory(e:WorldEntity,text:string){
  e.memory.push(text); if(e.memory.length>12) e.memory.splice(0,e.memory.length-12);
  e.history.push(text); if(e.history.length>12) e.history.splice(0,e.history.length-12);
}
/* Registry peristiwa dunia: trigger/probability/cause/consequence/
   duration/affected/reactions/cooldown — semua disemak dalam tick. */
type WorldEventDef = { id:string; title:string; trigger:string; probability:number;
  cause:string; consequence:string; durationSeasons:number; affected:string[];
  reactions:string[]; cooldownYears:number; important:boolean };
const WORLD_EVENT_REGISTRY:WorldEventDef[] = [
  {id:"kemalangan",title:"Kemalangan jalan raya",trigger:"trafik tinggi",probability:0.10,cause:"trafik dan cuaca",consequence:"trafik naik, keselamatan turun sementara",durationSeasons:1,affected:["penduduk","trafik"],reactions:["tolong mangsa","elak laluan"],cooldownYears:1,important:false},
  {id:"banjir",title:"Banjir kilat",trigger:"hujan lebat musim tengkujuh",probability:0.09,cause:"hujan lebat dan saliran",consequence:"infrastruktur rosak, perniagaan dan pendapatan terjejas, kemudian pemulihan",durationSeasons:1,affected:["penduduk","perniagaan","haiwan","infrastruktur"],reactions:["pindah barang","tolong jiran","tunggu air surut"],cooldownYears:2,important:true},
  {id:"gangguan-elektrik",title:"Gangguan elektrik",trigger:"ribut atau infrastruktur lemah",probability:0.08,cause:"ribut/beban grid",consequence:"perniagaan dan entiti autonomi terganggu",durationSeasons:1,affected:["perniagaan","autonomous","penduduk"],reactions:["guna lampu suluh","lapor kerosakan"],cooldownYears:1,important:false},
  {id:"perniagaan-baharu",title:"Perniagaan baharu dibuka",trigger:"permintaan dan peluang kerja baik",probability:0.16,cause:"permintaan setempat",consequence:"peluang kerja dan trafik naik",durationSeasons:0,affected:["organisasi","pekerja","trafik"],reactions:["mohon kerja","jadi pelanggan"],cooldownYears:1,important:false},
  {id:"perniagaan-muflis",title:"Perniagaan ditutup",trigger:"sumber organisasi rendah",probability:0.06,cause:"kos operasi dan permintaan lemah",consequence:"pekerja dan komuniti terjejas",durationSeasons:0,affected:["organisasi","pekerja","komuniti"],reactions:["cari kerja lain","sokong perniagaan lain"],cooldownYears:2,important:true},
  {id:"haiwan-hilang",title:"Haiwan hilang",trigger:"haiwan peliharaan aktif di luar",probability:0.05,cause:"haiwan merayau/terkejut",consequence:"pemilik perlu mencari",durationSeasons:2,affected:["haiwan","pemilik"],reactions:["cari haiwan","tanya jiran"],cooldownYears:5,important:true},
  {id:"haiwan-beranak",title:"Haiwan melahirkan anak",trigger:"haiwan dewasa sihat",probability:0.14,cause:"pembiakan semula jadi",consequence:"populasi haiwan naik",durationSeasons:0,affected:["haiwan","ekosistem"],reactions:["jaga anak haiwan","bagi makan"],cooldownYears:1,important:false},
  {id:"aktiviti-komuniti",title:"Aktiviti komuniti",trigger:"komuniti aktif",probability:0.20,cause:"persatuan penduduk/NGO",consequence:"kebersihan, keselamatan dan hubungan jiran naik",durationSeasons:1,affected:["komuniti","kawasan"],reactions:["sertai gotong-royong","sumbang makanan"],cooldownYears:1,important:false},
  {id:"perubahan-polisi",title:"Perubahan polisi",trigger:"kerajaan semak polisi",probability:0.18,cause:"keputusan pentadbiran fiksyen",consequence:"subsidi/perbelanjaan awam berubah",durationSeasons:4,affected:["ekonomi","penduduk","organisasi"],reactions:["sesuaikan belanja","mohon bantuan"],cooldownYears:2,important:true},
  {id:"pilihan-raya",title:"Pilihan raya",trigger:"tempoh pentadbiran tamat (~5 tahun)",probability:1,cause:"jadual demokrasi fiksyen",consequence:"pentadbiran/polisi boleh berubah",durationSeasons:1,affected:["politik","ekonomi","penduduk"],reactions:["mengundi","tidak mengundi"],cooldownYears:5,important:true},
  {id:"wabak",title:"Wabak penyakit setempat",trigger:"kesihatan awam rendah/kepadatan tinggi",probability:0.05,cause:"penyakit berjangkit permainan",consequence:"kesihatan awam dan aktiviti turun sementara",durationSeasons:2,affected:["penduduk","haiwan","sekolah"],reactions:["jaga kebersihan","jumpa klinik"],cooldownYears:3,important:true},
  {id:"bencana-alam",title:"Ribut kuat",trigger:"musim tengkujuh",probability:0.05,cause:"cuaca melampau",consequence:"pokok tumbang, bekalan dan haiwan terjejas",durationSeasons:1,affected:["kawasan","haiwan","infrastruktur"],reactions:["duduk di rumah","tolong bersih"],cooldownYears:3,important:true},
  {id:"jerebu",title:"Jerebu",trigger:"musim kering dan pencemaran",probability:0.08,cause:"asap dan cuaca kering",consequence:"kesihatan dan aktiviti luar/sekolah terjejas",durationSeasons:1,affected:["kesihatan","sekolah","haiwan"],reactions:["kurang aktiviti luar","pakai pelitup"],cooldownYears:2,important:true},
  {id:"gelombang-haba",title:"Gelombang haba",trigger:"musim kering",probability:0.08,cause:"suhu melampau",consequence:"haiwan dan manusia perlu air/teduh",durationSeasons:1,affected:["kesihatan","haiwan","pertanian"],reactions:["minum air","cari teduh"],cooldownYears:2,important:true},
  {id:"projek-pembangunan",title:"Projek pembangunan",trigger:"perbelanjaan awam/permintaan perumahan",probability:0.12,cause:"pembangunan bandar",consequence:"infrastruktur naik, habitat turun, haiwan berpindah",durationSeasons:4,affected:["kawasan","habitat","haiwan","trafik"],reactions:["sokong","minta pemulihan habitat"],cooldownYears:3,important:true},
  {id:"pemulihan-habitat",title:"Pemulihan habitat",trigger:"habitat rendah dan NGO/kerajaan bertindak",probability:0.12,cause:"program alam sekitar",consequence:"habitat dan ekosistem pulih",durationSeasons:4,affected:["habitat","haiwan","komuniti"],reactions:["tanam pokok","sertai program"],cooldownYears:2,important:false},
  {id:"program-organisasi",title:"Organisasi buat program",trigger:"organisasi sihat",probability:0.18,cause:"inisiatif organisasi",consequence:"komuniti dan reputasi naik",durationSeasons:1,affected:["organisasi","komuniti"],reactions:["sertai program","jadi sukarelawan"],cooldownYears:1,important:false},
  {id:"autonomous-rosak",title:"Entiti autonomi rosak",trigger:"bateri/penyelenggaraan rendah",probability:0.10,cause:"haus dan gangguan",consequence:"perkhidmatan terganggu sehingga dibaiki",durationSeasons:1,affected:["autonomous","penduduk"],reactions:["lapor kerosakan","guna alternatif"],cooldownYears:1,important:false},
];
function worldEventDef(id:string){ return WORLD_EVENT_REGISTRY.find(d=>d.id===id); }
function addActiveWorldEvent(w:WorldState,defId:string,severity:number,note:string){
  const def=worldEventDef(defId); if(!def) return null;
  if (w.activeEvents.some(e=>e.defId===defId)) return null;
  const ev:ActiveWorldEvent={id:worldId("wev",Math.random),defId,title:def.title,
    startYear:w.year,startSeason:w.seasonIdx,
    remainingSeasons:Math.max(1,def.durationSeasons),severity:clamp(severity),
    affected:def.affected,note};
  w.activeEvents.push(ev); w.counters.events++;
  w.cooldowns[defId]=w.year+def.cooldownYears;
  pushWorldHistory(w,`${def.title} — ${note}`);
  return ev;
}
function scheduleWorldEvent(w:WorldState,defId:string,yearsAhead:number,note:string){
  const def=worldEventDef(defId); if(!def) return;
  w.scheduledEvents.push({id:worldId("wsch",Math.random),defId,title:def.title,
    startYear:w.year+Math.max(0,yearsAhead),startSeason:w.seasonIdx,
    remainingSeasons:Math.max(1,def.durationSeasons),severity:50,affected:def.affected,note});
  w.scheduledEvents=w.scheduledEvents.slice(-12);
}
/* --- Rantaian cross-system eksplisit --- */
function applyFloodChain(w:WorldState,severity:number){
  const s=severity/100;
  w.area.infrastructure=clamp(w.area.infrastructure-9*s);
  w.area.traffic=clamp(w.area.traffic+10*s);
  w.area.cleanliness=clamp(w.area.cleanliness-6*s);
  w.area.waterQuality=clamp(w.area.waterQuality-5*s);
  w.economy.businessHealth=clamp(w.economy.businessHealth-7*s);
  w.economy.jobOpportunities=clamp(w.economy.jobOpportunities-4*s);
  w.playerIncomeMult=Math.max(0.82,w.playerIncomeMult-0.08*s);
  for (const e of w.entities) if(e.alive&&ANIMAL_KINDS.includes(e.kind)){
    e.needs.tenaga=clamp((e.needs.tenaga??60)-8*s); e.needs.kebersihan=clamp((e.needs.kebersihan??60)-10*s);
  }
}
function applyHazeHeatChain(w:WorldState,severity:number){
  const s=severity/100;
  w.economy.publicHealth=clamp(w.economy.publicHealth-6*s);
  w.economy.education=clamp(w.economy.education-3*s);
  w.area.traffic=clamp(w.area.traffic-3*s);
  for (const e of w.entities) if(e.alive&&ANIMAL_KINDS.includes(e.kind)){
    e.needs.lapar=clamp((e.needs.lapar??50)+6*s); e.needs.tenaga=clamp((e.needs.tenaga??60)-7*s);
  }
}
function applyDevelopmentChain(w:WorldState,severity:number){
  const s=severity/100;
  w.area.infrastructure=clamp(w.area.infrastructure+6*s);
  w.area.housing=clamp(w.area.housing+5*s);
  w.area.habitat=clamp(w.area.habitat-8*s);
  w.area.traffic=clamp(w.area.traffic+5*s);
  w.ecosystem.wildEncounters=clamp(w.ecosystem.wildEncounters+9*s);
  w.ecosystem.wild=Math.max(0,Math.round(w.ecosystem.wild*(1-0.03*s)));
  for (const e of w.entities) if(e.alive&&(e.kind==="wild"||e.kind==="bird")){
    e.movement="berpindah cari habitat baharu"; pushEntityMemory(e,"Habitat berkurang, berpindah kawasan");
  }
}
function applySubsidyChain(w:WorldState){
  /* subsidi ↑ → kos operasi ↓ → harga/costIndex ↓ → belanja penduduk lega */
  const target=62-w.politics.subsidy*0.20+w.economy.inflation*1.4;
  w.economy.costIndex=mr(w.economy.costIndex,target,0.16,Math.random,0.8);
  w.economy.demand=mr(w.economy.demand,42+w.politics.subsidy*0.22,0.10,Math.random,1);
  w.economy.businessHealth=mr(w.economy.businessHealth,42+w.politics.subsidy*0.16+w.economy.demand*0.08,0.08,Math.random,1);
}
function applyPolicyChain(w:WorldState){
  const spend=w.politics.publicSpending;
  w.area.infrastructure=mr(w.area.infrastructure,48+spend*0.34,0.10,Math.random,0.8);
  w.area.facilities=mr(w.area.facilities,44+spend*0.32,0.10,Math.random,0.8);
  w.economy.education=mr(w.economy.education,44+spend*0.28,0.08,Math.random,0.8);
  w.economy.publicHealth=mr(w.economy.publicHealth,52+spend*0.30,0.08,Math.random,0.8);
  w.economy.jobOpportunities=mr(w.economy.jobOpportunities,40+spend*0.22+w.economy.businessHealth*0.12,0.10,Math.random,0.8);
}
function applyWaterPollutionChain(w:WorldState){
  if (w.area.waterQuality<45){
    const loss=(45-w.area.waterQuality)/45;
    w.ecosystem.aquatic=Math.max(0,Math.round(w.ecosystem.aquatic*(1-0.10*loss)));
    w.economy.businessHealth=clamp(w.economy.businessHealth-2*loss);
    for (const e of w.entities) if(e.alive&&e.kind==="aquatic")
      e.needs.kesihatan=clamp((e.needs.kesihatan??60)-8*loss);
  }
}
function tickEntitiesSeason(w:WorldState,rng:Rng){
  for (const e of w.entities){
    if(!e.alive||e.status==="hilang") continue;
    if (e.kind==="organization"){
      e.needs.sumber=clamp((e.needs.sumber??55)+(w.economy.businessHealth-50)/18+(rng()*4-2));
      e.needs.pelanggan=clamp((e.needs.pelanggan??55)+(w.economy.demand-50)/20+(rng()*4-2));
      e.resources=mr(e.resources,20+w.economy.businessHealth*0.55+w.politics.subsidy*0.12,0.14,rng,2);
      e.routine=e.resources<30?"kurangkan operasi, cari sumber":"buka, layan pelanggan/ahli, urus sumber";
      e.lastAction=e.routine;
    } else if (e.kind==="autonomous"){
      e.battery=clamp(e.battery-rInt(rng,8,22)+(e.needs.penyelenggaraan>55?rInt(rng,10,26):0));
      e.needs.bateri=e.battery;
      e.needs.penyelenggaraan=clamp((e.needs.penyelenggaraan??60)-rInt(rng,2,7)
        +(w.area.infrastructure>60?rInt(rng,2,6):0));
      e.condition=clamp(e.condition+(e.needs.penyelenggaraan>60?1:-2)+(rng()*2-1));
      e.lastAction=e.battery<20?"caj kuasa dan kurangkan operasi":"operasi ikut laluan tetap";
      e.routine=e.lastAction;
      if (e.condition<25&&e.status==="aktif"){ e.status="rosak";
        pushEntityMemory(e,"Rosak dan menunggu penyelenggaraan"); }
      else if (e.status==="rosak"&&e.needs.penyelenggaraan>62){ e.status="aktif";
        pushEntityMemory(e,"Dibaiki dan beroperasi semula"); }
    } else {
      e.needs.lapar=clamp((e.needs.lapar??50)+rInt(rng,4,12)-(e.owner==="player"?7:3));
      e.needs.tenaga=clamp((e.needs.tenaga??60)+rInt(rng,-6,8));
      e.needs.kebersihan=clamp((e.needs.kebersihan??60)-rInt(rng,1,6));
      e.needs.kasihSayang=clamp((e.needs.kasihSayang??50)+(e.owner==="player"?rInt(rng,-2,3):rInt(rng,-3,2)));
      const hungry=(e.needs.lapar??50)>72, tired=(e.needs.tenaga??60)<32;
      e.lastAction=hungry?"cari makan":tired?"rehat di tempat teduh"
        :e.kind==="cat"?"merayau dan buru serangga/burung kecil"
        :e.kind==="dog"?"berlari dan jaga kawasan"
        :e.kind==="bird"?"terbang cari makanan dan bersarang"
        :e.kind==="aquatic"?"berenang cari makanan"
        :e.kind==="farm"?"makan di kandang/kebun":"cari makanan di pinggir habitat";
      e.routine=e.lastAction;
      e.movement=e.kind==="bird"&&w.seasonIdx===0?"migrasi jarak dekat ikut musim":e.movement;
    }
  }
  /* interaksi haiwan-haiwan: kucing-burung, anjing-kucing (cooldown semula jadi) */
  const cats=w.entities.filter(e=>e.alive&&e.kind==="cat");
  const birds=w.entities.filter(e=>e.alive&&e.kind==="bird");
  const dogs=w.entities.filter(e=>e.alive&&e.kind==="dog");
  if (cats.length&&birds.length&&rng()<0.22){
    const c=rPick(rng,cats), b=rPick(rng,birds);
    c.needs.lapar=clamp((c.needs.lapar??50)-8); b.needs.tenaga=clamp((b.needs.tenaga??60)-6);
    if(!c.relationships.includes(b.id)) c.relationships.push(b.id);
    if(!b.relationships.includes(c.id)) b.relationships.push(c.id);
    pushEntityMemory(c,`Memburu ${b.name}, burung tu terbang lari`);
  }
  if (dogs.length&&cats.length&&rng()<0.16){
    const d=rPick(rng,dogs), c=rPick(rng,cats);
    d.needs.tenaga=clamp((d.needs.tenaga??60)-8); c.needs.tenaga=clamp((c.needs.tenaga??60)-6);
    pushEntityMemory(d,`Mengejar ${c.name} sekejap, lepas tu berhenti`);
  }
}
function tickWorldSeason(w:WorldState,rng:Rng,ctx:{age:number;state:string}):string|null {
  w.seasonIdx=(w.seasonIdx+1)%4;
  if (w.seasonIdx===0) w.year++;
  w.season=WORLD_SEASONS[w.seasonIdx];
  const east=EAST_COAST.includes(ctx.state), borneo=["Sabah","Sarawak"].includes(ctx.state);
  const monsoon=w.seasonIdx===0, dry=w.seasonIdx===3;
  const roll=rng();
  let weather="panas";
  if (monsoon) weather=roll<(east?0.52:borneo?0.48:0.40)?"hujan lebat":roll<0.72?"hujan":roll<0.82?"ribut petir":"panas";
  else if (dry) weather=roll<0.14?"gelombang haba":roll<0.24?"jerebu":roll<0.38?"hujan":"panas";
  else weather=roll<0.34?"hujan":roll<0.44?"ribut petir":roll<0.50?"jerebu":"panas";
  /* banjir: peristiwa bertempoh, cooldown ≥2 tahun — bukan setiap tahun */
  const floodCooldown=(w.cooldowns["banjir"]||0)>w.year;
  const floodP=weather==="hujan lebat"?(east?0.16:0.10):weather==="hujan"?0.025:0;
  let note:string|null=null;
  if (!floodCooldown&&rng()<floodP){
    weather="banjir";
    const sev=rInt(rng,45,85);
    addActiveWorldEvent(w,"banjir",sev,`air naik di beberapa jalan ${ctx.state}; trafik dan kedai terjejas`);
    applyFloodChain(w,sev); w.floodThisYear=true; w.counters.floods++;
    note=`Banjir kilat di ${ctx.state}. Jalan bertakung dan kedai tutup awal.`;
  }
  if (weather==="jerebu"&&rng()<0.75){
    addActiveWorldEvent(w,"jerebu",rInt(rng,40,75),"udara berjerebu, aktiviti luar dikurangkan");
    applyHazeHeatChain(w,60);
    note=note||"Jerebu beberapa minggu. Aktiviti luar dikurangkan.";
  }
  if (weather==="gelombang haba"&&rng()<0.75){
    addActiveWorldEvent(w,"gelombang-haba",rInt(rng,45,80),"suhu tinggi, orang dan haiwan cari air dan teduh");
    applyHazeHeatChain(w,65);
    note=note||"Cuaca sangat panas. Kau banyak cari air dan teduh.";
  }
  if (weather==="ribut petir"&&rng()<0.30){
    addActiveWorldEvent(w,"gangguan-elektrik",45,"bekalan elektrik terganggu sekejap");
    for(const e of w.entities) if(e.alive&&e.kind==="autonomous") e.battery=clamp(e.battery-18);
    note=note||"Ribut petir  putuskan elektrik  sekejap malam tu.";
  }
  w.weather=weather;
  w.temperature=Math.round((weather==="gelombang haba"?36+rng()*3:weather.includes("hujan")||weather==="banjir"?27+rng()*3:30+rng()*4)*10)/10;
  w.humidity=clamp(weather.includes("hujan")||weather==="banjir"?88+rng()*8:dry?62+rng()*12:74+rng()*12);
  w.climateNote=monsoon?"Musim tengkujuh: hujan lebih kerap, risiko banjir setempat."
    :dry?"Musim kering: panas, jerebu dan gelombang haba lebih mungkin."
    :"Musim peralihan/monsun: hujan petang dan ribut setempat.";
  /* peristiwa aktif: kesan berterusan, kemudian tamat dan berhenti */
  for (const ev of [...w.activeEvents]){
    if (ev.defId==="banjir"&&weather!=="banjir") applyFloodChain(w,ev.severity*0.35);
    if (ev.defId==="projek-pembangunan") applyDevelopmentChain(w,ev.severity*0.30);
    if (ev.defId==="pemulihan-habitat"){
      w.area.habitat=clamp(w.area.habitat+2.2); w.ecosystem.balance=clamp(w.ecosystem.balance+1.6);
      w.area.waterQuality=clamp(w.area.waterQuality+1.2);
    }
    if (ev.defId==="wabak"){
      w.economy.publicHealth=clamp(w.economy.publicHealth-2.5);
      w.ecosystem.disease=clamp(w.ecosystem.disease+3);
    }
    if (ev.defId==="aktiviti-komuniti"||ev.defId==="program-organisasi"){
      w.area.cleanliness=clamp(w.area.cleanliness+2); w.area.safety=clamp(w.area.safety+1.5);
      w.economy.community=clamp(w.economy.community+2);
    }
    ev.remainingSeasons--;
    if (ev.remainingSeasons<=0){
      w.activeEvents=w.activeEvents.filter(x=>x.id!==ev.id);
      pushWorldHistory(w,`${ev.title} tamat — kesannya berhenti dan pemulihan berjalan.`);
      if(ev.defId==="banjir"){ w.area.infrastructure=clamp(w.area.infrastructure+3);
        w.economy.businessHealth=clamp(w.economy.businessHealth+2); }
    }
  }
  /* jadual peristiwa sampai masa */
  for (const ev of [...w.scheduledEvents]){
    if (ev.startYear<=w.year){
      w.scheduledEvents=w.scheduledEvents.filter(x=>x.id!==ev.id);
      addActiveWorldEvent(w,ev.defId,ev.severity,ev.note);
    }
  }
  /* penyelenggaraan & pemulihan asas setiap musim (anti-runtuh) */
  w.area.infrastructure=mr(w.area.infrastructure,54+w.politics.publicSpending*0.22,0.07,rng,1);
  w.area.cleanliness=mr(w.area.cleanliness,46+w.economy.community*0.28,0.08,rng,1.2);
  w.area.safety=mr(w.area.safety,72-w.economy.crime*0.35+w.economy.community*0.12,0.08,rng,1);
  w.area.traffic=mr(w.area.traffic,18+w.area.density*0.55+w.economy.businessHealth*0.14,0.10,rng,1.5);
  w.area.pollution=mr(w.area.pollution,16+w.area.density*0.38-w.area.habitat*0.10,0.07,rng,1);
  w.area.waterQuality=mr(w.area.waterQuality,78-w.area.pollution*0.42+w.area.habitat*0.10,0.07,rng,1);
  w.area.habitat=mr(w.area.habitat,34+w.area.resources*0.34-w.area.density*0.10,0.045,rng,0.8);
  applyWaterPollutionChain(w);
  tickEntitiesSeason(w,rng);
  return note;
}
function tickEntitiesYear(w:WorldState,rng:Rng,ctx:{age:number;state:string}):string|null {
  let note:string|null=null;
  for (const e of w.entities){
    if(!e.alive) continue;
    e.age+=1;
    const oldRatio=e.age/Math.max(1,e.lifespan);
    if (ANIMAL_KINDS.includes(e.kind)){
      e.needs.kesihatan=clamp((e.needs.kesihatan??65)+(oldRatio>0.8?-rInt(rng,4,10):rInt(rng,-3,4))
        -((e.needs.lapar??50)>85?6:0)-(w.ecosystem.disease>55?4:0));
      e.condition=e.needs.kesihatan;
      const deathP=e.age>=e.lifespan?0.55:oldRatio>0.85?0.16:(e.needs.kesihatan<18?0.20:0.008);
      if (rng()<deathP){
        e.alive=false; e.status="mati"; w.counters.deaths++;
        pushEntityMemory(e,`Meninggal dunia pada umur ${Math.round(e.age)}`);
        if(e.owner==="player") note=`${e.name}, haiwan peliharaan kau, meninggal dunia tahun ni.`;
        continue;
      }
      /* hilang: cooldown 5 tahun seekor, bukan setiap tahun */
      if (e.owner==="player"&&e.status==="aktif"&&(e.cooldowns.hilang||0)<=w.year&&rng()<0.035){
        e.status="hilang"; e.cooldowns.hilang=w.year+5; w.counters.animalsLost++;
        pushEntityMemory(e,"Hilang dari rumah");
        note=`${e.name} hilang sejak beberapa hari — kau dan jiran cari keliling kawasan. Buka Hubungan > Haiwan untuk cari dia.`;
      }
      /* pembiakan haiwan dewasa sihat, cap terperinci dipatuhi */
      const detailed=w.entities.filter(x=>x.alive&&ANIMAL_KINDS.includes(x.kind)).length;
      if (e.age>=2&&e.age<e.lifespan*0.75&&(e.needs.kesihatan??60)>55&&rng()<0.10){
        w.counters.births++;
        (w.ecosystem as any)[e.kind]=Math.max(0,((w.ecosystem as any)[e.kind]||0)+rInt(rng,1,4));
        pushEntityMemory(e,"Melahirkan/mendapat anak tahun ni");
        if (detailed<WORLD_CAPS.animal&&rng()<0.45){
          const baby=makeWorldEntity(rng,e.kind,e.species,`Anak ${e.name.split(" ")[0]}`,ctx.state,
            {age:0,owner:e.owner,habitat:e.habitat,metAge:ctx.age});
          baby.relationships=[e.id]; e.relationships.push(baby.id);
          w.entities.push(baby);
          if(e.owner==="player") note=note||`${e.name} melahirkan anak tahun ni — kecil, bising, dan semua orang rumah cair tengok dia.`;
        }
      }
      if ((e.kind==="wild"||e.kind==="bird")&&w.area.habitat<35&&rng()<0.25){
        e.movement="masuk kawasan perumahan cari makanan";
        w.ecosystem.wildEncounters=clamp(w.ecosystem.wildEncounters+4);
        pushEntityMemory(e,"Habitat sempit, masuk kawasan perumahan");
      }
    } else if (e.kind==="organization"){
      e.resources=mr(e.resources,18+w.economy.businessHealth*0.55+w.politics.subsidy*0.14
        +(e.species==="NGO"||e.species==="Persatuan penduduk"?8:0),0.20,rng,3);
      e.reputation=mr(e.reputation,42+w.economy.community*0.25,0.10,rng,2);
      const decision=rng();
      if (e.resources>62&&decision<0.30){ e.workers+=rInt(rng,1,5); e.members+=rInt(rng,2,20);
        e.lastAction="ambil pekerja/ahli baharu dan berkembang";
        pushEntityMemory(e,"Berkembang dan ambil pekerja/ahli baharu");
        w.economy.jobOpportunities=clamp(w.economy.jobOpportunities+0.7);
      } else if (decision<0.48){ e.lastAction="buat program komuniti";
        pushEntityMemory(e,"Buat program komuniti");
        w.economy.community=clamp(w.economy.community+1.2);
        w.area.cleanliness=clamp(w.area.cleanliness+0.8);
      } else if (e.resources<32){ e.lastAction="kurangkan kos dan cari pelanggan/ahli";
        e.workers=Math.max(1,e.workers-rInt(rng,0,2));
      } else e.lastAction="operasi seperti biasa";
      /* muflis boleh berlaku, tidak beramai-ramai: hanya sumber sangat rendah */
      const closeP=e.resources<14?0.16:e.resources<24?0.05:e.resources<32?0.012:0.003;
      if (rng()<closeP&&!["Sekolah","Klinik"].includes(e.species)){
        e.alive=false; e.status="bubar"; w.counters.orgClosed++;
        pushEntityMemory(e,"Ditutup/bubar kerana sumber tidak cukup");
        w.economy.jobOpportunities=clamp(w.economy.jobOpportunities-1.5);
        w.economy.community=clamp(w.economy.community-1);
        note=note||`${e.name} terpaksa tutup tahun ni. Pekerja dan pelanggan tetap dia terasa kehilangan tempat yang dah jadi rutin hidup.`;
      }
    } else if (e.kind==="autonomous"){
      if (e.age>=e.lifespan||(e.condition<12&&rng()<0.3)){
        e.alive=false; e.status="dilupuskan"; w.counters.deaths++;
        pushEntityMemory(e,"Dilupuskan selepas hayat operasi tamat");
      } else if (rng()<0.35){
        e.needs.penyelenggaraan=clamp((e.needs.penyelenggaraan??60)+rInt(rng,8,20));
        e.lastAction="diselenggara oleh operator";
      }
    }
  }
  /* organisasi baharu mengganti yang tutup secara berperingkat */
  const orgs=w.entities.filter(e=>e.alive&&e.kind==="organization");
  if (orgs.length<10&&w.economy.businessHealth>38&&rng()<0.30){
    const kinds:[string,string][]=[["Kedai runcit","Kedai Serbaneka Tunas"],["Syarikat","Syarikat Servis Pelita"],
      ["Kelab","Kelab Komuniti Baharu"],["Koperasi","Koperasi Usahawan Kecil"],["NGO","NGO Jiran Prihatin"]];
    const [sp,nm]=rPick(rng,kinds);
    if (orgs.length<WORLD_CAPS.organization){
      const org=makeWorldEntity(rng,"organization",sp,nm,ctx.state,{age:0,metAge:ctx.age});
      w.entities.push(org); w.counters.orgOpened++;
      w.economy.jobOpportunities=clamp(w.economy.jobOpportunities+1.2);
      w.area.traffic=clamp(w.area.traffic+1);
      pushWorldHistory(w,`${nm} dibuka — peluang kerja dan trafik kawasan naik sikit.`);
    }
  }
  return note;
}
function tickEcosystemYear(w:WorldState,rng:Rng){
  const habitat=w.area.habitat, water=w.area.waterQuality;
  const grow=(pop:number,rate:number,cap:number)=>{
    let next=pop*(1+rate+(rng()*0.04-0.02));
    if(pop<=0&&habitat>32&&rng()<0.5) next=rInt(rng,4,20); /* migrasi masuk semula */
    return Math.max(0,Math.min(cap,Math.round(next)));
  };
  w.ecosystem.cat=grow(w.ecosystem.cat,0.015+(w.economy.community-50)/4000,1400);
  w.ecosystem.dog=grow(w.ecosystem.dog,0.008,700);
  w.ecosystem.bird=grow(w.ecosystem.bird,(habitat-48)/900,2600);
  w.ecosystem.wild=grow(w.ecosystem.wild,(habitat-52)/700-(w.ecosystem.wildEncounters>60?0.02:0),900);
  w.ecosystem.farm=grow(w.ecosystem.farm,(w.politics.subsidy-45)/2500+(w.economy.demand-50)/3000,1800);
  w.ecosystem.aquatic=grow(w.ecosystem.aquatic,(water-52)/650,2200);
  /* rantaian makanan ringkas: burung banyak → kucing senang; pemangsa liar kawal ternakan */
  if (w.ecosystem.bird>1200) w.ecosystem.cat=grow(w.ecosystem.cat,0.01,1400);
  if (w.ecosystem.wild>420) w.ecosystem.farm=Math.max(0,Math.round(w.ecosystem.farm*0.985));
  w.ecosystem.disease=mr(w.ecosystem.disease,26-w.economy.publicHealth*0.18+(w.area.density>70?8:0),0.16,rng,2);
  w.ecosystem.balance=mr(w.ecosystem.balance,
    22+habitat*0.42+water*0.22-w.ecosystem.disease*0.18,0.14,rng,1.5);
  w.ecosystem.wildEncounters=mr(w.ecosystem.wildEncounters,
    12+Math.max(0,55-habitat)*0.9+w.area.density*0.08,0.16,rng,1.5);
}
/* Sokongan penduduk ikut keadaan semasa — undi pemain hanya tambah
   sikit, bukan tentukan pemenang seorang diri. */
function partySupport(w:WorldState,rng:Rng):Record<string,number> {
  const s:Record<string,number> = {
    "Gabungan Cahaya":30+(w.economy.costIndex-50)*0.22+(w.economy.inflation-2.5)*1.6,
    "Pakatan Tunas":30+(52-w.economy.jobOpportunities)*0.20+(w.economy.unemployment-6)*1.4,
    "Rimba Sejahtera":30+(52-w.area.habitat)*0.18+(w.area.pollution-45)*0.12
      +(62-w.economy.publicHealth)*0.14,
  };
  for (const p of FICTIONAL_PARTIES){
    s[p]+=rng()*10;
    if (p===normalizePartyName(w.politics.party)) s[p]+=(w.politics.approval-50)*0.12;
  }
  return s;
}
function electionWinner(support:Record<string,number>):string {
  return [...FICTIONAL_PARTIES].sort((a,b)=>(support[b]||0)-(support[a]||0))[0];
}
/* Kesan menang yang berbeza dan ada trade-off, bukan sekadar nama. */
function applyPartyWin(w:WorldState,party:string,rng:Rng){
  const p=normalizePartyName(party);
  w.politics.party=p; w.politics.government=`Kerajaan ${p}`;
  w.politics.policy=PARTY_INFO[p].policy;
  w.politics.approval=rInt(rng,48,64);
  w.politics.electionPending=false; w.politics.lastElectionYear=w.year;
  if (p==="Gabungan Cahaya"){
    w.politics.subsidy=clamp(w.politics.subsidy+14);
    w.politics.publicSpending=clamp(w.politics.publicSpending-4);
    w.economy.costIndex=clamp(w.economy.costIndex-4);
    w.economy.demand=clamp(w.economy.demand+3);
    w.economy.jobOpportunities=clamp(w.economy.jobOpportunities-2);
  } else if (p==="Pakatan Tunas"){
    w.politics.subsidy=clamp(w.politics.subsidy-6);
    w.politics.publicSpending=clamp(w.politics.publicSpending+8);
    w.economy.jobOpportunities=clamp(w.economy.jobOpportunities+6);
    w.economy.businessHealth=clamp(w.economy.businessHealth+5);
    w.economy.education=clamp(w.economy.education+5);
    w.area.infrastructure=clamp(w.area.infrastructure+5);
    w.economy.costIndex=clamp(w.economy.costIndex+2);
    w.area.habitat=clamp(w.area.habitat-3);
  } else {
    w.politics.subsidy=clamp(w.politics.subsidy-3);
    w.politics.publicSpending=clamp(w.politics.publicSpending+5);
    w.area.habitat=clamp(w.area.habitat+6);
    w.area.cleanliness=clamp(w.area.cleanliness+6);
    w.area.waterQuality=clamp(w.area.waterQuality+4);
    w.economy.publicHealth=clamp(w.economy.publicHealth+6);
    w.ecosystem.balance=clamp(w.ecosystem.balance+4);
    w.economy.jobOpportunities=clamp(w.economy.jobOpportunities-2);
    w.economy.costIndex=clamp(w.economy.costIndex+1);
  }
}
function tickPoliticsEconomyYear(w:WorldState,rng:Rng,deferElection=false):string|null {
  let note:string|null=null;
  w.politics.termYears++;
  w.electionDue=false;
  if (w.year>=w.politics.nextElectionYear && !w.politics.electionPending){
    w.counters.elections++; w.electionDue=true;
    w.politics.termYears=0; w.politics.nextElectionYear=w.year+5;
    w.politics.taxRate=Math.max(0,Math.min(12,w.politics.taxRate+rInt(rng,-1,1)));
    w.politics.support=partySupport(w,rng);
    if (deferElection){
      /* pemain dewasa akan mengundi dalam popup — keputusan selepas itu */
      w.politics.electionPending=true;
      addActiveWorldEvent(w,"pilihan-raya",50,"penduduk mengundi hari ini");
    } else {
      const winner=electionWinner(w.politics.support);
      applyPartyWin(w,winner,rng);
      addActiveWorldEvent(w,"pilihan-raya",50,
        `${winner} menang, fokus ${PARTY_INFO[winner].focusLog}`);
      note=`${winner} menang pilihan raya, dengan fokus ${PARTY_INFO[winner].focusLog}.`;
    }
  } else if (rng()<0.16&&(w.cooldowns["perubahan-polisi"]||0)<=w.year){
    /* polisi tahunan ikut fokus parti semasa, bukan rawak tanpa arah */
    const party=normalizePartyName(w.politics.party);
    w.politics.policy=PARTY_INFO[party].policy;
    if (party==="Gabungan Cahaya") w.politics.subsidy=clamp(w.politics.subsidy+rInt(rng,2,8));
    else if (party==="Pakatan Tunas") w.politics.publicSpending=clamp(w.politics.publicSpending+rInt(rng,2,8));
    else { w.politics.publicSpending=clamp(w.politics.publicSpending+rInt(rng,1,6));
      w.area.cleanliness=clamp(w.area.cleanliness+2); }
    addActiveWorldEvent(w,"perubahan-polisi",45,`fokus ${w.politics.policy}`);
    /* fokus polisi kekal dalam panel Dunia — bukan ayat cerita tahunan */
  }
  /* tindak balas polisi: ekonomi lemah → subsidi/perbelanjaan naik; panas → reda */
  if (w.economy.jobOpportunities<42||w.economy.unemployment>9){
    w.politics.subsidy=clamp(w.politics.subsidy+4);
    w.politics.publicSpending=clamp(w.politics.publicSpending+3);
  }
  if (w.economy.inflation>5){ w.politics.subsidy=clamp(w.politics.subsidy+3);
    w.economy.inflation=Math.max(1.2,w.economy.inflation-1.1); }
  w.economy.inflation=Math.max(-0.5,Math.min(12,
    w.economy.inflation+(2.6-w.economy.inflation)*0.22+(rng()*1.6-0.8)
    +(w.economy.demand>68?0.5:0)-(w.politics.subsidy>65?0.3:0)));
  applySubsidyChain(w); applyPolicyChain(w);
  w.economy.supply=mr(w.economy.supply,38+w.economy.businessHealth*0.30+w.area.infrastructure*0.12,0.12,rng,1.5);
  w.economy.demand=mr(w.economy.demand,36+w.economy.jobOpportunities*0.28+w.politics.subsidy*0.14,0.12,rng,1.5);
  w.economy.businessHealth=mr(w.economy.businessHealth,
    30+w.economy.demand*0.30+w.politics.subsidy*0.14-w.economy.costIndex*0.10,0.14,rng,1.5);
  w.economy.jobOpportunities=mr(w.economy.jobOpportunities,
    30+w.economy.businessHealth*0.34+w.politics.publicSpending*0.14,0.14,rng,1.5);
  w.economy.unemployment=Math.max(2,Math.min(16,
    w.economy.unemployment+((13-w.economy.jobOpportunities*0.13)-w.economy.unemployment)*0.20+(rng()*0.8-0.4)));
  w.economy.crime=mr(w.economy.crime,52-w.economy.jobOpportunities*0.28-w.economy.community*0.14,0.12,rng,1.2);
  w.economy.population=Math.max(0,Math.round(w.economy.population*(1+(w.economy.jobOpportunities-48)/9000)));
  w.area.density=mr(w.area.density,30+w.economy.jobOpportunities*0.45,0.05,rng,0.7);
  w.area.housing=mr(w.area.housing,86-w.area.density*0.42+w.politics.publicSpending*0.10,0.08,rng,1);
  w.politics.approval=mr(w.politics.approval,
    34+w.economy.jobOpportunities*0.28+w.economy.publicHealth*0.18-w.economy.costIndex*0.16,0.14,rng,2);
  return note;
}
function rollWorldEventsYear(w:WorldState,rng:Rng,ctx:{age:number;state:string}):string|null {
  let note:string|null=null;
  const tryEvent=(id:string,cond:boolean,apply:()=>string|null)=>{
    const def=worldEventDef(id); if(!def||!cond) return;
    if((w.cooldowns[id]||0)>w.year) return;
    if(rng()<def.probability){ const n=apply(); if(n&&!note) note=n; }
  };
  tryEvent("kemalangan",w.area.traffic>58,()=>{
    addActiveWorldEvent(w,"kemalangan",45,"kemalangan setempat, laluan sesak beberapa jam");
    w.area.traffic=clamp(w.area.traffic+4); w.area.safety=clamp(w.area.safety-2); return null; });
  tryEvent("aktiviti-komuniti",w.economy.community>42,()=>{
    addActiveWorldEvent(w,"aktiviti-komuniti",50,"gotong-royong dan kenduri komuniti");
    return rng()<0.5?"Gotong-royong kawasan tahun ni meriah — longkang bersih, jiran yang lama tak bertegur pun duduk makan semeja.":null; });
  tryEvent("projek-pembangunan",w.politics.publicSpending>48||w.area.housing<48,()=>{
    addActiveWorldEvent(w,"projek-pembangunan",55,"projek perumahan/infrastruktur bermula");
    return "Projek pembangunan bermula dekat kawasan kau — bunyi jentera siang hari, jalan makin sibuk, dan pokok pinggir kawasan makin kurang."; });
  tryEvent("pemulihan-habitat",w.area.habitat<52,()=>{
    addActiveWorldEvent(w,"pemulihan-habitat",55,"NGO dan penduduk tanam pokok serta bersih sungai");
    return "Program pemulihan habitat bermula — penduduk tanam pokok dan bersihkan sungai. Burung mula kembali bunyi pagi-pagi."; });
  tryEvent("wabak",w.economy.publicHealth<58||w.area.density>75,()=>{
    addActiveWorldEvent(w,"wabak",55,"klinik setempat sibuk, sekolah pantau kesihatan");
    return "Wabak penyakit setempat buat klinik sibuk tahun ni — orang lebih berhati-hati, aktiviti berkumpulan dikurangkan sekejap."; });
  tryEvent("bencana-alam",w.seasonIdx===0,()=>{
    addActiveWorldEvent(w,"bencana-alam",60,"ribut kuat, pokok tumbang di beberapa tempat");
    w.area.infrastructure=clamp(w.area.infrastructure-4);
    return "Ribut kuat tahun ni tumbangkan pokok dan rosakkan bumbung beberapa rumah. Jiran-jiran keluar tolong sebelum bantuan sampai."; });
  tryEvent("program-organisasi",w.entities.some(e=>e.alive&&e.kind==="organization"&&e.resources>55),()=>{
    addActiveWorldEvent(w,"program-organisasi",45,"organisasi setempat buat program untuk penduduk");
    return null; });
  tryEvent("autonomous-rosak",w.entities.some(e=>e.alive&&e.kind==="autonomous"&&e.condition<40),()=>{
    const e=w.entities.find(x=>x.alive&&x.kind==="autonomous"&&x.condition<40);
    if(e){ e.status="rosak"; pushEntityMemory(e,"Rosak dan menunggu dibaiki"); }
    addActiveWorldEvent(w,"autonomous-rosak",40,`${e?e.name:"Entiti autonomi"} terganggu`);
    return null; });
  void ctx;
  return note;
}
type WorldTickCtx={age:number;state:string};
function tickWorldCore(w:WorldState,rng:Rng,ctx:WorldTickCtx,
  opts:{deferElection?:boolean}={}):{note:string|null;election:boolean} {
  w.floodThisYear=false; w.playerIncomeMult=1;
  let note:string|null=null;
  for(let s=0;s<4;s++){ const n=tickWorldSeason(w,rng,ctx); if(n&&!note) note=n; }
  const polNote=tickPoliticsEconomyYear(w,rng,!!opts.deferElection);
  tickEcosystemYear(w,rng);
  const entNote=tickEntitiesYear(w,rng,ctx);
  const evNote=rollWorldEventsYear(w,rng,ctx);
  /* keutamaan log: haiwan sendiri > banjir/bencana > politik > peristiwa lain.
     Cuaca biasa tanpa akibat tidak disebut. */
  const chosen=entNote||note||polNote||evNote;
  return {note:chosen,election:w.electionDue};
}
function tickWorldYear(g:Game):string|null {
  const w=ensureWorldState(g);
  const rng=mulberry32(((g.rngState||g.seed||1)^0x30d1a^(g.age*2654435761))>>>0);
  g.rngState=((g.rngState||g.seed||1)*1664525+1013904223)>>>0;
  /* bawah 18: tiada popup mengundi, keputusan penduduk terus diumumkan
     dalam satu ayat log. Dewasa: keputusan tunggu undi pemain. */
  const ticked=tickWorldCore(w,rng,{age:g.age,state:g.state},
    {deferElection:g.age>=18});
  const note=concreteWorldNoteForPlayer(g,ticked.note); const election=ticked.election;
  w.lastTickAge=g.age;
  /* kesan hidup pemain yang jelas, kecil dan tidak runtuhkan statistik */
  if (w.floodThisYear&&g.age>=7){
    g.stats.kesihatan=clamp(g.stats.kesihatan-1);
    g.stats.kebahagiaan=clamp(g.stats.kebahagiaan-1);
  }
  if (w.weather==="jerebu"||w.weather==="gelombang haba")
    g.stats.kesihatan=clamp(g.stats.kesihatan-1);
  if (w.economy.community>68) g.stats.kebahagiaan=clamp(g.stats.kebahagiaan+1);
  /* maksimum satu popup dunia setiap tambah umur: pilihan raya sahaja,
     sekali setiap kitaran ~5 tahun, dan tak berulang lepas tak mengundi */
  if (g.age>=18&&w.politics.electionPending
      &&Number(g.flags.tahun_undi_terakhir||0)!==w.year
      &&g.pending?.id!=="pilihan-raya-dunia"
      &&!g.eventQueue.includes("pilihan-raya-dunia"))
    g.eventQueue.push("pilihan-raya-dunia");
  void election;
  return note;
}
function tickWorldSeasonOnly(prev:Game):Game {
  const g=clone(prev); const w=ensureWorldState(g);
  const rng=mulberry32(((g.rngState||g.seed||1)^0x5ea50^(w.year*97+w.seasonIdx*13))>>>0);
  g.rngState=((g.rngState||g.seed||1)*1664525+1013904223)>>>0;
  const note=concreteWorldNoteForPlayer(g,tickWorldSeason(w,rng,{age:g.age,state:g.state}));
  if (note) addLog(g,`Dunia · ${w.season}`,note,"peristiwa");
  else pushWorldHistory(w,`Musim bertukar: ${w.weather}, ${w.temperature}°C.`);
  return g;
}
function electionEvent(g:Game):PendingEvent {
  ensureWorldState(g);
  return { id:"pilihan-raya-dunia", category:"Dunia",
    title:"Hari Mengundi",
    text:`Pilihan raya di ${g.state}. Pilih hala tuju kawasan untuk 5 tahun akan datang.`,
    choices:[
      ...FICTIONAL_PARTIES.map(p=>({
        label:p, sub:PARTY_INFO[p].sub,
        outcome:"", /* keputusan sebenar ditulis masa pilihan dibuat */
        eff:{stats:{reputasi:2,disiplin:1},flags:{undi_terakhir:p}}})),
      {label:"Tak mengundi tahun ni",
       outcome:"",
       eff:{flags:{undi_terakhir:"tidak_mengundi"}}},
    ]};
}
/* Undi pemain direkod dan tambah sokongan sikit; pemenang ikut
   sokongan penduduk. Pulangkan satu ayat untuk log. */
function resolvePlayerElection(g:Game,vote:string):string {
  const w=ensureWorldState(g);
  const rng=mulberry32(((g.rngState||g.seed||1)^0xe1ec7^(w.year*131))>>>0);
  const support={...(w.politics.support||{})};
  if (!FICTIONAL_PARTIES.some(p=>Number.isFinite(support[p])))
    Object.assign(support,partySupport(w,rng));
  if (FICTIONAL_PARTIES.includes(vote)) support[vote]=(support[vote]||0)+2;
  const winner=electionWinner(support);
  applyPartyWin(w,winner,rng);
  w.politics.support=support;
  g.flags.undi_terakhir=vote;
  g.flags.parti_menang_terakhir=winner;
  g.flags.tahun_undi_terakhir=w.year;
  g.eventQueue=g.eventQueue.filter(id=>id!=="pilihan-raya-dunia");
  pushWorldHistory(w,`${winner} menang pilihan raya, fokus ${PARTY_INFO[winner].focusLog}.`);
  return `${winner} menang pilihan raya, dengan fokus ${PARTY_INFO[winner].focusLog}.`;
}
/* --- Tindakan pemain terhadap entiti dunia --- */
function petEligible(g:Game,e:WorldEntity):boolean {
  if (!["cat","dog","bird"].includes(e.kind)||!e.alive||e.owner) return false;
  if (g.age<7) return false;
  if (g.age<18) return !!aliveParent(g);
  return true;
}
function entityActionsFor(g:Game,e:WorldEntity):[string,string][] {
  if (g.pending||g.dead||!e.alive) return [];
  const acts:[string,string,boolean][]=[];
  if (ANIMAL_KINDS.includes(e.kind)){
    const pet=e.owner==="player";
    acts.push(
      ["bela",`Bela ${e.name}`,petEligible(g,e)],
      ["bagi-makan","Bagi Makan",g.age>=5],
      ["main","Main / Luang Masa",g.age>=5&&e.status!=="hilang"],
      ["latih","Latih",pet&&g.age>=10&&["cat","dog","bird"].includes(e.kind)],
      ["veterinar","Bawa Veterinar RM120",pet&&g.age>=12&&g.cash>=120],
      ["cari","Cari Haiwan Hilang",pet&&e.status==="hilang"&&g.age>=7],
      ["serah","Serah Kepada Penjaga",pet&&g.age>=12],
    );
  } else if (e.kind==="organization"){
    acts.push(
      ["lawat","Lawati",g.age>=7],
      ["sukarelawan","Jadi Sukarelawan",g.age>=12],
      ["sokong","Sokong RM50",g.age>=18&&g.cash>=50],
      ["program","Sertai Program Komuniti",g.age>=10],
    );
  } else if (e.kind==="autonomous"){
    acts.push(
      ["guna","Guna Perkhidmatan",g.age>=10&&e.status==="aktif"],
      ["lapor","Lapor Kerosakan",g.age>=10&&e.status==="rosak"],
    );
  }
  return acts.filter(([, ,ok])=>ok).map(([k,l])=>[k,l] as [string,string]);
}
function interactWorldEntity(prev:Game,entityId:string,action:string):Game {
  const g=clone(prev); const w=ensureWorldState(g);
  const e=w.entities.find(x=>x.id===entityId);
  if(!e||!e.alive||g.pending||g.dead) return prev;
  if(!entityActionsFor(g,e).some(([k])=>k===action)) return prev;
  let text="";
  switch(action){
    case "bela":
      e.owner="player"; e.metAge=g.age; e.status="aktif";
      e.needs.kasihSayang=clamp((e.needs.kasihSayang??50)+18);
      if(!e.relationships.includes("player")) e.relationships.push("player");
      pushEntityMemory(e,"Dibela oleh pemain dan jadi ahli keluarga");
      g.stats.kebahagiaan=clamp(g.stats.kebahagiaan+4);
      text=`${e.name} (${e.species.toLowerCase()}) sekarang haiwan peliharaan kau. Dia ikut kau keliling rumah macam dah lama kenal.`;
      break;
    case "bagi-makan":
      e.needs.lapar=clamp((e.needs.lapar??50)-38);
      e.needs.kasihSayang=clamp((e.needs.kasihSayang??50)+6);
      pushEntityMemory(e,"Diberi makan oleh pemain");
      g.stats.kebahagiaan=clamp(g.stats.kebahagiaan+2);
      text=`Kau bagi ${e.name} makan. Dia makan bersungguh-sungguh, lepas tu pandang kau dengan mata kenyang.`;
      break;
    case "main":
      e.needs.tenaga=clamp((e.needs.tenaga??60)-8);
      e.needs.kasihSayang=clamp((e.needs.kasihSayang??50)+10);
      pushEntityMemory(e,"Bermain dengan pemain");
      g.stats.kebahagiaan=clamp(g.stats.kebahagiaan+4);
      g.stats.kesihatan=clamp(g.stats.kesihatan+1);
      text=`Kau luang masa main dengan ${e.name}. Penat sikit, gelak banyak.`;
      break;
    case "latih":
      e.needs.tenaga=clamp((e.needs.tenaga??60)-10);
      e.condition=clamp(e.condition+3);
      pushEntityMemory(e,"Dilatih oleh pemain");
      g.stats.disiplin=clamp(g.stats.disiplin+2);
      text=`Latihan dengan ${e.name} makin menjadi — dia mula faham arahan dan rutin rumah.`;
      break;
    case "veterinar":
      g.cash=Math.max(0,g.cash-120);
      e.needs.kesihatan=clamp((e.needs.kesihatan??60)+22); e.condition=e.needs.kesihatan;
      e.needs.kebersihan=clamp((e.needs.kebersihan??60)+12);
      pushEntityMemory(e,"Dibawa ke veterinar oleh pemain");
      text=`Veterinar periksa ${e.name} dan kata dia makin sihat. Kau lega dengar ayat tu.`;
      break;
    case "cari": {
      const found=Math.random()<0.72;
      if(found){ e.status="aktif"; e.needs.lapar=clamp((e.needs.lapar??60)+15);
        e.needs.kasihSayang=clamp((e.needs.kasihSayang??50)+12);
        pushEntityMemory(e,"Dijumpai semula oleh pemain");
        g.stats.kebahagiaan=clamp(g.stats.kebahagiaan+6);
        text=`Kau jumpa ${e.name} tersorok dekat kawasan jiran — kurus sikit, tapi selamat. Dia terus ikut kau balik.`;
      } else {
        pushEntityMemory(e,"Pemain mencari tetapi belum jumpa");
        g.stats.kebahagiaan=clamp(g.stats.kebahagiaan-2);
        text=`Kau cari ${e.name} sampai petang, tanya jiran satu lorong. Belum jumpa lagi — cuba lagi nanti.`;
      }
      break; }
    case "serah":
      e.owner=null; e.status="aktif";
      pushEntityMemory(e,"Diserah kepada penjaga baharu oleh pemain");
      g.stats.kebahagiaan=clamp(g.stats.kebahagiaan-3);
      text=`Dengan berat hati kau serah ${e.name} kepada penjaga yang lebih mampu. Kadang-kadang sayang bermakna lepaskan.`;
      break;
    case "lawat":
      e.reputation=clamp(e.reputation+2); e.members+=1;
      pushEntityMemory(e,"Dilawati pemain");
      g.stats.kebahagiaan=clamp(g.stats.kebahagiaan+2);
      text=`Kau lawat ${e.name}. Orang di sana kenal muka kau dan borak pasal kawasan ni.`;
      break;
    case "sukarelawan":
      e.resources=clamp(e.resources+5); e.reputation=clamp(e.reputation+4);
      w.economy.community=clamp(w.economy.community+2);
      pushEntityMemory(e,"Pemain jadi sukarelawan");
      g.stats.reputasi=clamp(g.stats.reputasi+3);
      g.stats.kebahagiaan=clamp(g.stats.kebahagiaan+3);
      text=`Kau jadi sukarelawan di ${e.name} hujung minggu ni. Penat, tapi orang kawasan mula kenal nama kau.`;
      break;
    case "sokong":
      g.cash=Math.max(0,g.cash-50);
      e.resources=clamp(e.resources+8); e.reputation=clamp(e.reputation+3);
      pushEntityMemory(e,"Disokong kewangan oleh pemain");
      g.stats.reputasi=clamp(g.stats.reputasi+2);
      text=`Kau sokong ${e.name} dengan sumbangan kecil. Pengurus dia ucap terima kasih banyak-banyak.`;
      break;
    case "program":
      w.economy.community=clamp(w.economy.community+2);
      w.area.cleanliness=clamp(w.area.cleanliness+1.5);
      e.reputation=clamp(e.reputation+3);
      pushEntityMemory(e,"Pemain sertai program komuniti");
      g.stats.kebahagiaan=clamp(g.stats.kebahagiaan+3);
      text=`Program komuniti ${e.name} meriah — kau jumpa jiran baharu dan balik dengan perut kenyang.`;
      break;
    case "guna":
      e.battery=clamp(e.battery-6); e.needs.bateri=e.battery;
      pushEntityMemory(e,"Digunakan pemain");
      g.stats.kebahagiaan=clamp(g.stats.kebahagiaan+1);
      text=`Kau guna ${e.name}. Cepat dan senang — teknologi kecil yang buat hidup harian ringan sikit.`;
      break;
    case "lapor":
      e.needs.penyelenggaraan=clamp((e.needs.penyelenggaraan??50)+24);
      e.condition=clamp(e.condition+14);
      if(e.condition>35) e.status="aktif";
      pushEntityMemory(e,"Kerosakan dilaporkan pemain dan dibaiki");
      g.stats.reputasi=clamp(g.stats.reputasi+2);
      text=`Kau lapor kerosakan ${e.name}. Operator datang baiki, dan perkhidmatan kawasan jalan semula.`;
      break;
    default: return prev;
  }
  addLog(g,`${entityEmoji(e)} ${e.name}`,text,"peristiwa");
  return g;
}
function eligibleAnimalKinds(g:Game):EntityKind[] {
  if (g.age<7) return [];
  const kinds:EntityKind[]=["cat","bird"];
  if (g.age>=10) kinds.push("dog");
  if (RURAL_STATES.includes(g.state)||g.flags.ada_bisnes||["Petani","Nelayan"].includes(g.job?.title||""))
    kinds.push("farm");
  if (COASTAL_STATES.includes(g.state)&&(g.age>=12)) kinds.push("aquatic");
  if (RURAL_STATES.includes(g.state)&&g.age>=12) kinds.push("wild");
  return kinds;
}
function addAnimalByButton(prev:Game):{g:Game;id:string;created:boolean} {
  const g=clone(prev); const w=ensureWorldState(g);
  const kinds=eligibleAnimalKinds(g);
  const rng=mulberry32(((g.rngState||g.seed||1)^0xa17a1^(w.entities.length*7919))>>>0);
  g.rngState=((g.rngState||g.seed||1)*1664525+1013904223)>>>0;
  const detailed=w.entities.filter(e=>e.alive&&ANIMAL_KINDS.includes(e.kind));
  if (!kinds.length||detailed.length>=WORLD_CAPS.animal){
    const existing=detailed.sort((a,b)=>(b.needs.kasihSayang||0)-(a.needs.kasihSayang||0))[0];
    if(existing){ existing.needs.kasihSayang=clamp((existing.needs.kasihSayang||50)+6);
      pushEntityMemory(existing,"Pemain luang masa dengannya"); return {g,id:existing.id,created:false}; }
    return {g,id:"",created:false};
  }
  const kind=rPick(rng,kinds);
  const pool:Record<string,[string,string[]]> = {
    cat:["Kucing tempatan",["Comot","Kopi","Susu","Belang","Puteh"]],
    dog:["Anjing tempatan",["Brownie","Hitam","Buddy","Jaga"]],
    bird:["Burung tekukur",["Tekukur Taman","Merpati Pagi","Pipit Kecil"]],
    wild:["Monyet ekor panjang",["Monyet Pinggir Kampung"]],
    farm:["Ayam kampung",["Ayam Kebun Baharu","Ayam Serama Kecil"]],
    aquatic:["Ikan sungai",["Ikan Parit Jernih","Ikan Sungai Kecil"]],
  };
  const [species,names]=pool[kind];
  const used=new Set(w.entities.filter(e=>e.alive).map(e=>e.name));
  const name=names.find(n=>!used.has(n))||`${names[0]} ${rInt(rng,2,99)}`;
  const e=makeWorldEntity(rng,kind,species,name,g.state,{metAge:g.age,age:rInt(rng,0,3)});
  pushEntityMemory(e,"Berkenalan dengan pemain");
  w.entities.unshift(e);
  addLog(g,`${entityEmoji(e)} Haiwan baharu`,
    `Kau berkenalan dengan ${name}, ${species.toLowerCase()} di ${g.state}. ${["cat","dog","bird"].includes(kind)?"Kalau sesuai, kau boleh bela dia dari tab Hubungan > Haiwan.":"Dia haiwan ${ENTITY_KIND_LABEL[kind].toLowerCase()} — boleh diperhatikan dan diberi makan, bukan dibela sesuka hati."}`,
    "peristiwa");
  return {g,id:e.id,created:true};
}
function worldSummaryLines(g:Game):[string,string][] {
  const w=ensureWorldState(g);
  const pets=w.entities.filter(e=>e.alive&&e.owner==="player");
  return [
    ["Musim & cuaca",`${w.season} · ${w.weather} · ${w.temperature}°C · lembap ${w.humidity}%`],
    ["Kawasan",`${w.area.name} · infrastruktur ${Math.round(w.area.infrastructure)} · trafik ${Math.round(w.area.traffic)} · habitat ${Math.round(w.area.habitat)}`],
    ["Kerajaan",`${w.politics.government} · fokus ${w.politics.policy}`],
    ["Ekonomi",`kos sara hidup ${Math.round(w.economy.costIndex)} · peluang kerja ${Math.round(w.economy.jobOpportunities)} · pengangguran ${w.economy.unemployment.toFixed(1)}%`],
    ["Alam",`keseimbangan ekosistem ${Math.round(w.ecosystem.balance)} · pertemuan haiwan liar ${Math.round(w.ecosystem.wildEncounters)}`],
    ["Haiwan peliharaan",pets.length?pets.map(p=>p.name).join(", "):"Tiada"],
  ];
}
/* --- Ujian dunia: kriteria, behaviour, sistem, senario --- */
function worldInvariantViolations(w:WorldState):string[] {
  const bad:string[]=[];
  const nums:[string,number][]=[
    ["infrastruktur",w.area.infrastructure],["trafik",w.area.traffic],["pencemaran",w.area.pollution],
    ["kebersihan",w.area.cleanliness],["keselamatan",w.area.safety],["perumahan",w.area.housing],
    ["kemudahan",w.area.facilities],["habitat",w.area.habitat],["air",w.area.waterQuality],
    ["kos",w.economy.costIndex],["kerja",w.economy.jobOpportunities],["perniagaan",w.economy.businessHealth],
    ["kesihatanAwam",w.economy.publicHealth],["ekosistem",w.ecosystem.balance]];
  for(const [k,v] of nums) if(!Number.isFinite(v)||v<0||v>100) bad.push(`${k}=${v}`);
  if(!Number.isFinite(w.economy.inflation)||w.economy.inflation<-1||w.economy.inflation>20) bad.push("inflasi");
  if(w.economy.unemployment<1||w.economy.unemployment>25) bad.push("pengangguran");
  for(const k of ["cat","dog","bird","wild","farm","aquatic"] as const)
    if(w.ecosystem[k]<0||!Number.isFinite(w.ecosystem[k])) bad.push(`populasi ${k}`);
  const animals=w.entities.filter(e=>e.alive&&ANIMAL_KINDS.includes(e.kind)).length;
  const orgs=w.entities.filter(e=>e.alive&&e.kind==="organization").length;
  const autos=w.entities.filter(e=>e.alive&&e.kind==="autonomous").length;
  if(animals>WORLD_CAPS.animal) bad.push(`cap haiwan ${animals}`);
  if(orgs>WORLD_CAPS.organization) bad.push(`cap organisasi ${orgs}`);
  if(autos>WORLD_CAPS.autonomous) bad.push(`cap autonomous ${autos}`);
  for(const e of w.entities){
    if(e.memory.length>12) bad.push(`memori ${e.id}`);
    for(const k of Object.keys(e.needs)) if(e.needs[k]<0||e.needs[k]>100) bad.push(`keperluan ${e.id}.${k}`);
    if(ANIMAL_KINDS.includes(e.kind)&&(e as any).salary) bad.push(`haiwan ada gaji ${e.id}`);
  }
  for(const ev of w.activeEvents) if(ev.remainingSeasons<0) bad.push(`event tamat masih aktif ${ev.defId}`);
  return bad;
}
const VALIDATION_SYSTEMS=["cuaca","kawasan","politik","ekonomi","masyarakat","ekosistem","haiwan","organisasi","autonomous","event"];
const VALIDATION_INVARIANTS=["nilai clamp 0-100","tiada NaN","cap entiti dipatuhi","memori terhad",
  "keperluan clamp","populasi tidak negatif","event tamat berhenti","cooldown dihormati",
  "mean reversion tidak runtuh","tiada tindakan manusia pada bukan manusia"];
const VALIDATION_CONTEXTS=["biasa","banjir","jerebu","subsidi sifar","inflasi tinggi","habitat sifar",
  "organisasi semua tutup","populasi haiwan sifar","cap penuh","banjir berturut"];
type ValidationCriterion={id:string;system:string;name:string;context:string};
const VALIDATION_CRITERIA:ValidationCriterion[]=[];
for(let s=0;s<10;s++)for(let i=0;i<10;i++)for(let c=0;c<10;c++)
  VALIDATION_CRITERIA.push({id:`WVAL-${String(s*100+i*10+c+1).padStart(4,"0")}`,
    system:VALIDATION_SYSTEMS[s],name:VALIDATION_INVARIANTS[i],context:VALIDATION_CONTEXTS[c]});
function perturbWorld(w:WorldState,context:string){
  switch(context){
    case "banjir": addActiveWorldEvent(w,"banjir",70,"ujian banjir"); applyFloodChain(w,70); break;
    case "jerebu": w.weather="jerebu"; applyHazeHeatChain(w,70); break;
    case "subsidi sifar": w.politics.subsidy=0; break;
    case "inflasi tinggi": w.economy.inflation=14; w.economy.costIndex=92; break;
    case "habitat sifar": w.area.habitat=0; break;
    case "organisasi semua tutup":
      for(const e of w.entities) if(e.kind==="organization"){e.alive=false;e.status="bubar";} break;
    case "populasi haiwan sifar":
      w.ecosystem.cat=w.ecosystem.dog=w.ecosystem.bird=w.ecosystem.wild=w.ecosystem.farm=w.ecosystem.aquatic=0; break;
    case "cap penuh": break;
    case "banjir berturut": w.cooldowns["banjir"]=w.year+2; w.weather="hujan lebat"; break;
  }
}
function runWorldCriteria(seed:number){
  const t0=performance.now(); let pass=0; const failures:string[]=[];
  const template=defaultWorldState(seed,"Selangor",30,0,true);
  for(const crit of VALIDATION_CRITERIA){
    const w:WorldState=JSON.parse(JSON.stringify(template));
    perturbWorld(w,crit.context);
    const rng=mulberry32(seed+Number(crit.id.slice(5))*97);
    tickWorldSeason(w,rng,{age:30,state:"Selangor"});
    if(crit.context==="organisasi semua tutup") tickEntitiesYear(w,rng,{age:30,state:"Selangor"});
    const bad=worldInvariantViolations(w);
    let ok=bad.length===0;
    if(crit.context==="banjir berturut"&&w.weather==="banjir") ok=false;
    if(crit.name==="event tamat berhenti"&&w.activeEvents.some(e=>e.remainingSeasons<0)) ok=false;
    if(ok) pass++; else if(failures.length<8) failures.push(`${crit.id} ${crit.system}/${crit.name}/${crit.context}: ${bad[0]||"gagal"}`);
  }
  return {total:VALIDATION_CRITERIA.length,pass,fail:VALIDATION_CRITERIA.length-pass,
    failures,ms:Math.round(performance.now()-t0)};
}
const BEHAVIOUR_KINDS:EntityKind[]=["human","cat","dog","bird","wild","farm","aquatic","organization","autonomous"];
function runBehaviourCases(seed:number){
  const t0=performance.now(); let pass=0; const failures:string[]=[];
  for(let i=0;i<1000;i++){
    const kind=BEHAVIOUR_KINDS[i%BEHAVIOUR_KINDS.length];
    const rng=mulberry32(seed+i*131);
    let ok=true;
    if(kind==="human"){
      const rule=NPC_LOGIC_REGISTRY[i%NPC_LOGIC_REGISTRY.length];
      const c=syntheticForRule(rule);
      const res=evaluateNpcLogic(rule,c,()=>0);
      ok=!!res?.applied&&c.cash>=0&&c.memory.length<=40;
    } else {
      const w=defaultWorldState(seed+i,"Pahang",30,0,true);
      const e=makeWorldEntity(rng,kind,ENTITY_KIND_LABEL[kind],`Ujian ${kind} ${i}`,"Pahang",
        {age:kind==="organization"?5:3});
      if(i%7===0&&ANIMAL_KINDS.includes(kind)) e.needs.lapar=95;
      if(i%11===0&&kind==="autonomous"){e.battery=5;e.needs.penyelenggaraan=20;}
      if(i%13===0&&kind==="organization") e.resources=18;
      w.entities=[e];
      tickEntitiesSeason(w,rng); tickEntitiesYear(w,rng,{age:30,state:"Pahang"});
      ok=!!e.lastAction&&e.memory.length<=12
        &&Object.values(e.needs).every(v=>v>=0&&v<=100)
        &&!(e as any).salary&&!(e as any).spmCredits&&e.status!=="Berkahwin";
      if(ANIMAL_KINDS.includes(kind)&&e.age<2) ok=ok&&e.lastAction!=="kerja manusia";
    }
    if(ok) pass++; else if(failures.length<8) failures.push(`WBEH-${String(i+1).padStart(4,"0")} ${kind}`);
  }
  return {total:1000,pass,fail:1000-pass,failures,ms:Math.round(performance.now()-t0)};
}
function runWorldSystemTests(seed:number,current:Game|null){
  const rows:[string,string][]=[]; const failures:string[]=[];
  const check=(id:string,name:string,ok:boolean,detail:string)=>{
    rows.push([`${ok?"✅":"❌"} ${name}`,detail]);
    if(!ok) failures.push(`${id} ${name}: ${detail}`);
  };
  /* cuaca & persekitaran */
  { const w=defaultWorldState(seed,"Kelantan",30,0,true); const rng=mulberry32(seed^1);
    let floods=0; for(let y=0;y<60;y++){ tickWorldCore(w,rng,{age:30,state:"Kelantan"}); }
    floods=w.counters.floods;
    check("WSYS-01","Cuaca/persekitaran 60 tahun clamp & banjir tidak setiap tahun",
      worldInvariantViolations(w).length===0&&floods<30,`banjir ${floods}/60 tahun · cuaca akhir ${w.weather}`); }
  /* politik & ekonomi */
  { const w=defaultWorldState(seed,"Selangor",30,0,true); const rng=mulberry32(seed^2);
    for(let y=0;y<25;y++) tickWorldCore(w,rng,{age:30,state:"Selangor"});
    check("WSYS-02","Pilihan raya berkala & ekonomi tidak runtuh",
      w.counters.elections>=3&&w.economy.jobOpportunities>15&&w.economy.costIndex<92,
      `pilihan raya ${w.counters.elections} · kerja ${Math.round(w.economy.jobOpportunities)} · kos ${Math.round(w.economy.costIndex)}`); }
  /* ekosistem */
  { const w=defaultWorldState(seed,"Sabah",30,0,true); const rng=mulberry32(seed^3);
    for(let y=0;y<30;y++) tickWorldCore(w,rng,{age:30,state:"Sabah"});
    check("WSYS-03","Ekosistem 30 tahun populasi sah",
      ["cat","dog","bird","wild","farm","aquatic"].every(k=>(w.ecosystem as any)[k]>=0),
      `kucing ${w.ecosystem.cat} · burung ${w.ecosystem.bird} · akuatik ${w.ecosystem.aquatic} · seimbang ${Math.round(w.ecosystem.balance)}`); }
  /* cross-system chains */
  { const w=defaultWorldState(seed,"Johor",30,0,true);
    const infra0=w.area.infrastructure,traffic0=w.area.traffic,biz0=w.economy.businessHealth;
    applyFloodChain(w,80);
    check("WSYS-04","Rantaian banjir → infrastruktur/trafik/perniagaan",
      w.area.infrastructure<infra0&&w.area.traffic>traffic0&&w.economy.businessHealth<biz0,
      `infra ${Math.round(infra0)}→${Math.round(w.area.infrastructure)} · trafik ${Math.round(traffic0)}→${Math.round(w.area.traffic)}`); }
  { const w=defaultWorldState(seed,"Perak",30,0,true);
    const hab0=w.area.habitat,enc0=w.ecosystem.wildEncounters;
    applyDevelopmentChain(w,80);
    check("WSYS-05","Pembangunan → habitat turun → pertemuan haiwan naik",
      w.area.habitat<hab0&&w.ecosystem.wildEncounters>enc0,
      `habitat ${Math.round(hab0)}→${Math.round(w.area.habitat)} · pertemuan ${Math.round(enc0)}→${Math.round(w.ecosystem.wildEncounters)}`); }
  { const a=defaultWorldState(seed,"Melaka",30,0,true), b=defaultWorldState(seed,"Melaka",30,0,true);
    a.politics.subsidy=90; b.politics.subsidy=0;
    for(let i=0;i<6;i++){ applySubsidyChain(a); applySubsidyChain(b); }
    check("WSYS-06","Subsidi → kos operasi/harga → corak belanja",
      a.economy.costIndex<b.economy.costIndex,
      `kos subsidi tinggi ${a.economy.costIndex.toFixed(1)} vs sifar ${b.economy.costIndex.toFixed(1)}`); }
  { const w=defaultWorldState(seed,"Selangor",30,0,true);
    const health0=w.economy.publicHealth; applyHazeHeatChain(w,80);
    check("WSYS-07","Jerebu/haba → kesihatan awam & haiwan terjejas",
      w.economy.publicHealth<health0,`kesihatan awam ${Math.round(health0)}→${Math.round(w.economy.publicHealth)}`); }
  { const a=defaultWorldState(seed,"Pulau Pinang",30,0,true), b=defaultWorldState(seed,"Pulau Pinang",30,0,true);
    a.politics.publicSpending=90; b.politics.publicSpending=15;
    for(let i=0;i<6;i++){ applyPolicyChain(a); applyPolicyChain(b); }
    check("WSYS-08","Polisi/perbelanjaan → infrastruktur & peluang kerja",
      a.area.infrastructure>b.area.infrastructure&&a.economy.jobOpportunities>=b.economy.jobOpportunities,
      `infra ${Math.round(a.area.infrastructure)} vs ${Math.round(b.area.infrastructure)}`); }
  { const w=defaultWorldState(seed,"Terengganu",30,0,true);
    w.area.waterQuality=20; const aq0=w.ecosystem.aquatic; applyWaterPollutionChain(w);
    check("WSYS-09","Pencemaran air → akuatik turun",
      w.ecosystem.aquatic<aq0,`akuatik ${aq0}→${w.ecosystem.aquatic}`); }
  /* long-term 100 tahun × 5 dunia */
  { let bad=0; const finals:string[]=[];
    for(let d=0;d<5;d++){
      const w=defaultWorldState(seed+d*999,STATES[d*3%STATES.length],30,0,true);
      const rng=mulberry32(seed+d*77);
      for(let y=0;y<100;y++) tickWorldCore(w,rng,{age:30,state:w.area.state});
      bad+=worldInvariantViolations(w).length;
      if(w.area.infrastructure<12||w.economy.jobOpportunities<10||w.economy.costIndex>95) bad++;
      finals.push(`${w.area.state}: infra ${Math.round(w.area.infrastructure)}, kerja ${Math.round(w.economy.jobOpportunities)}`);
    }
    check("WSYS-10","Long-term 100 tahun × 5 dunia tidak runtuh",bad===0,finals.join(" · ")); }
  /* edge cases */
  { let bad=0; const details:string[]=[];
    const fake:any={seed,state:"Kedah",age:25,worldYear:3};
    const w0=ensureWorldState(fake as Game);
    if(!w0.entities.length) bad++; details.push("save lama tiada worldState → default dijana");
    const w=defaultWorldState(seed,"Kedah",30,0,true); const rng=mulberry32(seed^9);
    perturbWorld(w,"populasi haiwan sifar"); tickEcosystemYear(w,rng);
    if(worldInvariantViolations(w).length) bad++; details.push("populasi haiwan sifar selamat");
    perturbWorld(w,"organisasi semua tutup"); tickEntitiesYear(w,rng,{age:30,state:"Kedah"});
    details.push(`organisasi semua tutup → aktif semula ${w.entities.filter(e=>e.alive&&e.kind==="organization").length}`);
    w.politics.subsidy=0; w.economy.inflation=16; w.area.habitat=0;
    for(let y=0;y<8;y++) tickWorldCore(w,rng,{age:30,state:"Kedah"});
    if(w.economy.inflation>16||worldInvariantViolations(w).length) bad++;
    details.push(`subsidi sifar+inflasi tinggi+habitat sifar → inflasi ${w.economy.inflation.toFixed(1)}, habitat ${Math.round(w.area.habitat)}`);
    const ev=addActiveWorldEvent(w,"aktiviti-komuniti",50,"ujian tamat tempoh");
    if(ev){ ev.remainingSeasons=1; tickWorldSeason(w,rng,{age:30,state:"Kedah"});
      if(w.activeEvents.some(e=>e.id===ev.id)) bad++; }
    details.push("peristiwa tamat tempoh berhenti");
    check("WSYS-11","Edge cases dunia",bad===0,details.join(" · ")); }
  /* performance & memory */
  { const w=current?ensureWorldState(clone(current)):defaultWorldState(seed,"Selangor",30,0);
    const bytes=JSON.stringify(w).length;
    const t0=performance.now(); const rng=mulberry32(seed^5);
    const copy:WorldState=JSON.parse(JSON.stringify(w));
    for(let i=0;i<200;i++) tickWorldSeason(copy,rng,{age:30,state:copy.area.state});
    const ms=Math.round(performance.now()-t0);
    const animals=w.entities.filter(e=>e.alive&&ANIMAL_KINDS.includes(e.kind)).length;
    const orgs=w.entities.filter(e=>e.alive&&e.kind==="organization").length;
    const autos=w.entities.filter(e=>e.alive&&e.kind==="autonomous").length;
    check("WSYS-12","Performance, saiz state & cap Tier dunia",
      ms<2000&&animals<=WORLD_CAPS.animal&&orgs<=WORLD_CAPS.organization&&autos<=WORLD_CAPS.autonomous,
      `200 tick musim ${ms}ms · worldState ~${Math.round(bytes/1024)}KB · haiwan ${animals}/${WORLD_CAPS.animal} · org ${orgs}/${WORLD_CAPS.organization} · autonomi ${autos}/${WORLD_CAPS.autonomous}`); }
  return {rows,failures,pass:rows.length-failures.length,total:rows.length};
}
type WorldScenarioSim={rng:Rng;done:number;target:number;years:number;violations:number;
  infra:number[];habitat:number[];cost:number[];job:number[];unemp:number[];biz:number[];
  health:number[];orgClosed:number;orgOpened:number;floods:number;elections:number;cancelled:boolean};
function initWorldScenarioSim(seed:number,target=10000,years=30):WorldScenarioSim{
  return {rng:mulberry32(seed^0x30d1),done:0,target,years,violations:0,
    infra:[],habitat:[],cost:[],job:[],unemp:[],biz:[],health:[],
    orgClosed:0,orgOpened:0,floods:0,elections:0,cancelled:false};
}
function stepWorldScenarioSim(s:WorldScenarioSim,n:number,seed:number){
  for(let i=0;i<n&&s.done<s.target;i++){
    const state=STATES[s.done%STATES.length];
    const w=defaultWorldState(seed+s.done*17,state,30,0,true);
    const rng=mulberry32(seed+s.done*104729);
    for(let y=0;y<s.years;y++){
      tickWorldCore(w,rng,{age:30,state});
      s.violations+=worldInvariantViolations(w).length;
    }
    s.infra.push(w.area.infrastructure); s.habitat.push(w.area.habitat);
    s.cost.push(w.economy.costIndex); s.job.push(w.economy.jobOpportunities);
    s.unemp.push(w.economy.unemployment); s.biz.push(w.economy.businessHealth);
    s.health.push(w.economy.publicHealth);
    s.orgClosed+=w.counters.orgClosed; s.orgOpened+=w.counters.orgOpened;
    s.floods+=w.counters.floods; s.elections+=w.counters.elections;
    s.done++;
  }
}

/* ---------- Ujian registry: setiap logik ada test case executable ---------- */
function syntheticForRule(rule:NpcRule):Character {
  const age=Math.min(rule.maxAge,Math.max(rule.minAge,30));
  const c=makeCharacter(mulberry32(42),{age,education:"Diploma",state:"Selangor"});
  c.bahagia=50;c.kesihatan=rule.need==="sihat"?80:50;c.pintar=50;c.rupa=50;c.disiplin=50;
  c.ambisi=50;c.sosial=50;c.pemurah=50;c.berani=50;c.prestasi=50;c.trust=rule.need==="konflik"?30:50;c.closeness=50;
  c.cash=5000;c.debt=rule.need==="hutang"?1000:0;c.ptptn=0;c.friendCount=3;c.children=1;
  c.job=rule.need==="menganggur"?null:"Guru"; c.salary=c.job?3200:0; c.retired=false;
  c.marital=rule.need==="kahwin"?"Berkahwin":"Bujang";
  c.memory=[{age,type:"Ujian",text:"Memori sintetik",weight:1}];
  c.relations=[{id:"x",kind:"Kawan",trust:40,closeness:40,status:"Rapat",conflicts:1,history:[]}];
  c.personality=[rule.trait];
  return c;
}
function runRegistryTests(seed:number){
  const t0=performance.now();
  let pass=0,fail=0; const failures:string[]=[];
  const ids=new Set<string>(); let dup=0;
  for (const rule of NPC_LOGIC_REGISTRY){
    if (ids.has(rule.id)) dup++; ids.add(rule.id);
    const c=syntheticForRule(rule);
    const before=JSON.stringify([c.bahagia,c.kesihatan,c.pintar,c.disiplin,c.cash,c.debt,c.trust,c.closeness,c.memory.length]);
    const res=evaluateNpcLogic(rule,c,()=>0);           // rng paksa lulus kebarangkalian
    const after=JSON.stringify([c.bahagia,c.kesihatan,c.pintar,c.disiplin,c.cash,c.debt,c.trust,c.closeness,c.memory.length]);
    const dead=syntheticForRule(rule); dead.alive=false;
    const excluded=evaluateNpcLogic(rule,dead,()=>0)===null;
    const ok=!!res?.applied && before!==after && excluded && c.cash>=0 && c.debt>=0 && c.memory.length<=40;
    if (ok) pass++; else { fail++; if(failures.length<8) failures.push(`${rule.id} ${rule.name}`); }
  }
  return {pass,fail,skipped:0,dup,ms:Math.round(performance.now()-t0),seed,failures,
    total:NPC_LOGIC_REGISTRY.length};
}

/* ---------- Simulasi 10,000 hidup (peraturan dikongsi dengan enjin utama) ---------- */
type LifeSim={rng:Rng;done:number;target:number;deathAges:number[];edu:Record<string,number>;
  everWorked:number;maxSalaries:number[];finalCash:number[];debtEnd:number;ptptnEnd:number;
  everMarried:number;childrenTotal:number;house:number;car:number;violations:number};
function initLifeSim(seed:number,target=10000):LifeSim{
  return {rng:mulberry32(seed),done:0,target,deathAges:[],edu:{},everWorked:0,maxSalaries:[],
    finalCash:[],debtEnd:0,ptptnEnd:0,everMarried:0,childrenTotal:0,house:0,car:0,violations:0};
}
function stepLifeSim(s:LifeSim,n:number){
  const rng=s.rng;
  for(let i=0;i<n&&s.done<s.target;i++){
    s.done++;
    const state=rPick(rng,STATES);
    const pintar=clamp(rNormal(rng,55,16)), disiplin=clamp(rNormal(rng,55,15));
    const famEcon=rPick(rng,["B40","M40","T20"]);
    /* SPM: kredit + BM kredit — peraturan kelayakan sama seperti permainan */
    const credits=Math.max(0,Math.min(8,Math.round((pintar*0.6+disiplin*0.4-26)/8+rNormal(rng,0,1.1))));
    const bm=pintar*0.5+disiplin*0.5+rNormal(rng,0,10)>46;
    let qual="Tiada SPM";
    if (credits>=6&&bm&&rng()<0.55) qual=rng()<0.75?"Ijazah":"Diploma";
    else if (credits>=4&&bm) qual=rng()<0.8?"Diploma":"SPM";        // 3 kredit tidak layak
    else if (credits>=1) qual=rng()<0.45?"Sijil Kemahiran":"SPM";
    if ((qual==="Diploma"||qual==="Ijazah")&&(credits<4||!bm)) s.violations++;
    s.edu[qual]=(s.edu[qual]||0)+1;
    let ptptn=(qual==="Diploma"&&rng()<0.65)?24000:(qual==="Ijazah"&&rng()<0.65)?36000:0;
    const deathAge=Math.max(28,Math.min(103,Math.round(rNormal(rng,79.5,10.5))));
    s.deathAges.push(deathAge);
    const marryAge=rng()<0.80?Math.round(rNormal(rng,28,4)):999;
    if (marryAge<18) s.violations++;
    const married=marryAge<deathAge;
    if (married) s.everMarried++;
    let children=0;
    if (married){ const r=rng(); children=r<0.18?0:r<0.45?1:r<0.78?2:r<0.93?3:4; }
    s.childrenTotal+=children;
    let cash=famEcon==="T20"?4000:famEcon==="M40"?1200:300, debt=0, kwsp=0;
    let salary=0,maxSalary=0,everWorked=false,house=false,car=false;
    const startWork=qual==="Ijazah"?23:qual==="Diploma"?21:19;
    for(let age=18;age<=deathAge;age++){
      const isMarried=age>=marryAge;
      let income=0;
      if (age>=startWork&&age<ECON.umurPencen){
        if (!salary&&rng()<0.82){ salary=salaryForQual(qual,rng,state); everWorked=true; }
        if (salary&&rng()<0.03) salary=0;                            // dibuang/berhenti
        if (salary){ salary=Math.round(salary*1.03); maxSalary=Math.max(maxSalary,salary); income=salary;
          kwsp+=Math.round(salary*0.24); }
        else income=Math.round(ECON.gigMedian*12*(0.5+rng()));      // gig median RM800
      } else if (age>=ECON.umurPencen){
        const w=Math.min(kwsp,12000); kwsp-=w; income=w+ECON.sokonganKeluargaPencen;
      } else income=2400;
      if (isMarried) income+=Math.round(salaryForQual("SPM",rng,state)*0.55); // pasangan bekerja
      const tax=salary>ECON.cukaiAmbang?Math.round((salary-ECON.cukaiAmbang)*ECON.cukaiKadar):0;
      const living=age<23&&!salary?ECON.belanjaIbuBapa
        :Math.round(livingCostState(state)*(isMarried?0.92:0.72));
      const childCost=age>=marryAge&&age<marryAge+22?children*3300:0;
      let net=income-tax-living-childCost;
      if (net>0){ /* gaya hidup hanya dari lebihan selepas buffer */
        net-=Math.round(Math.max(0,Math.min(net*0.6,(cash+net-ECON.bufferTunai)*0.3)));
        if (ptptn>0&&salary){ const p=Math.min(ptptn,Math.max(1200,Math.round(salary*0.04))); ptptn-=p; net-=p; }
        if (debt>0){ const p=Math.min(debt,Math.round(net*0.5)); debt-=p; net-=p; }
      }
      cash+=net;
      if (cash<0){ debt=Math.min(ECON.hadHutangKeluarga,debt-cash); cash=0; }
      if (cash<0||debt<0) s.violations++;
      if (!house&&age>27&&cash>ECON.depositRumah+15000&&rng()<0.10){ house=true; cash-=ECON.depositRumah; }
      if (!car&&age>23&&cash>18000&&rng()<0.10){ car=true; cash-=10000; }
    }
    if (everWorked) s.everWorked++;
    s.maxSalaries.push(maxSalary); s.finalCash.push(cash);
    if (debt>0) s.debtEnd++; if (ptptn>0) s.ptptnEnd++;
    if (house) s.house++; if (car) s.car++;
  }
}
const median=(a:number[])=>{ if(!a.length)return 0; const b=[...a].sort((x,y)=>x-y);
  return b[Math.floor(b.length/2)]; };
const avg=(a:number[])=>a.length?a.reduce((x,y)=>x+y,0)/a.length:0;

/* ---------- Simulasi 10,000 NPC × 60 tahun ---------- */
type NpcSim={rng:Rng;npcs:Character[];year:number;years:number;counters:NpcCounters;violations:number;seed:number};
function initNpcSim(seed:number,count=10000,years=60):NpcSim{
  const rng=mulberry32(seed^0x51ab);
  const npcs:Character[]=[];
  for(let i=0;i<count;i++) npcs.push(makeCharacter(rng,{age:rInt(rng,0,75),tier:i<200?"A":i<1500?"B":"C"}));
  return {rng,npcs,year:0,years,counters:{interactions:0,conflicts:0,moves:0,births:0,deaths:0},violations:0,seed};
}
function stepNpcSim(s:NpcSim,years:number){
  for(let y=0;y<years&&s.year<s.years;y++){
    s.year++;
    for(const c of s.npcs){
      const prevAge=c.age, wasAlive=c.alive;
      tickNpc(c,s.rng,s.counters,false);
      if (wasAlive&&c.age<prevAge) s.violations++;
      if (!wasAlive&&c.age!==prevAge) s.violations++;          // mati tidak bertindak/bertambah umur
      if (c.cash<0||c.debt<0||c.memory.length>40) s.violations++;
      if (c.marital==="Berkahwin"&&c.age<18) s.violations++;
      if (c.alive&&c.cash>npcCashCap(c.age)) s.violations++;
      if (c.alive&&c.job&&c.salary>npcSalaryCap(c.job)) s.violations++;
    }
  }
}

function aliveParent(g:Game):Person|null {
  if (g.mother.alive) return g.mother;
  if (g.father.alive) return g.father;
  return null;
}
function fill(text:string, g:Game):string {
  const parentLabel = g.mother.alive ? "Mak" : g.father.alive ? "Ayah" : "keluarga";
  return text
    .replaceAll("{friend}", g.friendShort)
    .replaceAll("{mother}", g.mother.alive ? "Mak" : parentLabel)
    .replaceAll("{father}", g.father.alive ? "Ayah" : parentLabel)
    .replaceAll("{parent}", parentLabel)
    .replaceAll("{state}", g.state)
    .replaceAll("{name}", g.nameShort);
}
function healthLabel(p :Person):string {
  if (!p.alive) return `Meninggal dunia pada umur ${p.deathAge}`;
  if (p.age<55) return "Sihat";
  if (p.health>=65) return "Sihat";
  if (p.health>=45) return "Mula Uzur";
  return "Uzur";
}
function tinggalMenyewa(g:Game):boolean {
  return g.age>=23 && !g.studying && !g.flags.ada_rumah && (!!g.job || !aliveParent(g));
}
/* Anak sebenar dalam rekod NPC — bukan sekadar pernah ada anak. */
function livingChildren(g:Game):Character[] {
  return (g.npcs||[]).filter(n=>n.relationToPlayer==="Anak" && n.alive && !n.left);
}
function dependentChildren(g:Game):Character[] {
  return livingChildren(g).filter(n=>n.age<18);
}
function adultLivingChildren(g:Game):Character[] {
  return livingChildren(g).filter(n=>n.age>=18);
}
function partnerOf(g:Game):Character|null {
  const id = g.spouseId || (typeof g.flags.calon_pasangan_id==="string" ? g.flags.calon_pasangan_id : null);
  return (g.npcs||[]).find(n=>n.id===id && n.alive && !n.left) || null;
}
function hasPartner(g:Game):boolean { return !!partnerOf(g); }
/* Pendapatan pasangan hanya bila sudah berkahwin — bukan tunang/serius. */
function spouseContribution(sp:Character|null|undefined):number {
  return sp?.alive && sp.marital==="Berkahwin" && sp.salary
    ? Math.round(sp.salary*12*0.45) : 0;
}
/* Kerugian pelaburan makan pokok, bukan jadi hutang keluarga.
   Pulangkan pendapatan tunai (dividen) jika untung, 0 jika rugi. */
function applyInvestmentResult(g:Game, gain:number):number {
  const principal = Math.max(0, Number(g.flags.pelaburan||0));
  if (gain>=0) return Math.round(gain);
  g.flags.pelaburan = Math.max(0, principal + Math.round(gain));
  return 0;
}
/* Nota NPC hanya masuk log tahunan bila orang tu memang berkaitan
   dengan hidup pemain: keluarga rapat, pasangan, anak, atau sangat
   rapat. Kematian/berita kenalan jauh kekal dalam dunia, bukan cerita. */
function reservedPersonNames(g:Game):Set<string> {
  /* Nama penuh pemain, ibu bapa dan kawan rapat terlarang untuk NPC —
     termasuk kawan yang belum diperkenalkan (nama dah ditetapkan). */
  return new Set([g.name,g.mother?.name,g.father?.name,g.friend?.name]
    .filter(Boolean) as string[]);
}
/* Kematian hanya diceritakan bila orang tu memang rapat/dikenali:
   pasangan, adik-beradik, anak, cucu, datuk/nenek, atau kawan rapat
   yang sudah diperkenalkan. NPC komuniti/Tier B/C asing tidak masuk log. */
function npcDeathNoteRelevant(g:Game, c:Character):boolean {
  if (reservedPersonNames(g).has(c.name)) return false;
  if (g.spouseId===c.id) return true;
  const rel = c.relationToPlayer;
  if (["Pasangan","Adik-beradik","Anak","Cucu","Datuk/Nenek"].includes(rel))
    return c.closeness>=35;
  if (rel.startsWith("Kawan") && c.metAge!==undefined && c.closeness>=78) return true;
  return false;
}
function npcNoteRelevant(g:Game, c:Character):boolean {
  if (reservedPersonNames(g).has(c.name)) return false;
  if (!c.alive) return npcDeathNoteRelevant(g,c);
  if (g.spouseId===c.id) return true;
  const family = ["Adik-beradik","Anak","Cucu","Datuk/Nenek","Pasangan"].includes(c.relationToPlayer);
  if (g.age<7) return family && c.closeness>=50;
  if (g.age<13) return (family && c.closeness>=45)
    || (["Sepupu","Jiran sebaya","Kawan sekolah"].includes(c.relationToPlayer) && c.closeness>=60);
  if (family) return c.closeness>=40;
  if (["Sepupu","Saudara rapat"].includes(c.relationToPlayer)) return c.closeness>=65;
  return c.closeness>=75;
}
/* Ayat dunia yang tak berkaitan dengan cerita pemain dibuang dari log
   tahunan (kekal dalam panel Dunia): fokus polisi/subsidi, pilihan raya
   untuk bawah umur, kedai tutup untuk kanak-kanak. Banjir/jerebu yang
   dialami keluarga sendiri kekal. */
const ABSTRACT_WORLD_RE = /fokus kawasan|subsidi|harga barang|polisi|ekonomi|politik|pilihan raya|menang pilihan|kerajaan|inflasi|pengangguran|kos sara hidup/i;
const CONCRETE_WORLD_RE = /barang dapur|belanja rumah|sewa rumah kau|kedai kau|gaji kau|keperluan rumah/i;
/* Nota komuniti generik kawasan bukan cerita bayi/kanak-kanak kecil:
   bawah 7 tahun langsung dibuang; 7–12 hanya bila pemain sendiri
   terlibat secara konkrit (cth tolong kutip sampah dengan Mak Ayah),
   bukan laporan gotong-royong/longkang/jiran makan semeja. */
const COMMUNITY_GENERIC_RE = /gotong-royong|kenduri komuniti|longkang|jiran[^.]*bertegur|makan semeja|program komuniti|aktiviti komuniti|projek (pembangunan|kawasan)|pemulihan habitat/i;
function communityNoteBlocked(age:number, note:string):boolean {
  if (!COMMUNITY_GENERIC_RE.test(note)) return false;
  if (age<7) return true;
  if (age<=12) return !/(kau|korang)[^.]*\b(tolong|kutip|sertai|ikut|bantu)\b|(tolong|kutip sampah)[^.]*dengan (Mak|Ayah)/i.test(note);
  return false;
}
function worldNoteForPlayer (age:number, note:string|null,
  ctx?:{state?:string;job?:boolean;renting?:boolean;business?:boolean}):string|null {
  if (!note) return null;
  /* Label sistem dunia bukan cerita hidup: bawah 18 langsung tidak
     masuk log; dewasa pun hanya bila jadi kesan konkrit pada hidup
     pemain yang memang menyewa/bekerja/ada bisnes/bayar belanja rumah. */
  if (ABSTRACT_WORLD_RE.test(note)){
    const concrete = age>=18 && CONCRETE_WORLD_RE.test(note)
      && !!(ctx?.job||ctx?.renting||ctx?.business);
    if (!concrete) return null;
  }
  if (age<18 && /terpaksa tutup/i.test(note)
      && !/dekat rumah|dekat sekolah|kedai kegemaran/i.test(note)) return null;
  /* Banjir/cuaca generik negeri tidak ditampal pada kanak-kanak;
     versi konkrit ikut rutin tadika/sekolah dibuat di bawah. */
  if (age<18 && /banjir kilat di|jalan bertakung dan kedai/i.test(note)
      && !/tadika|sekolah|rumah kau|Mak|Ayah|penjaga/i.test(note)) return null;
  /* nota cuaca gaya laporan tanpa kesan/reaksi keluarga tidak masuk
     log bawah 7 — versi konkrit dibuat dalam concreteWorldNoteForPlayer */
  if (age<7 && /ribut petir|elektrik|jerebu|cuaca sangat panas|gelombang haba|banjir/i.test(note)
      && !/Mak|Ayah|orang rumah|keluarga|lampu suluh|tadika|rumah kau|duduk rapat/i.test(note)) return null;
  if (communityNoteBlocked(age, note)) return null;
  return note;
}
/* Tukar nota cuaca dunia jadi kesan konkrit ikut umur/rutin pemain,
   atau buang terus. Simulasi dunia tetap berjalan dalam panel Dunia. */
function concreteWorldNoteForPlayer (g:Game, note:string|null):string|null {
  if (!note) return null;
  const parent = g.mother?.alive ? "Mak" : g.father?.alive ? "Ayah" : "keluarga";
  if (g.age<18 && /banjir/i.test(note)){
    if (g.age<3) return `Hujan lebat dan air bertakung dekat rumah tahun ni — ${parent} dukung kau dan alih barang ke tempat tinggi.`;
    if (g.age<7) return `Jalan ke tadika bertakung lepas hujan lebat — ${parent} hantar kau lambat sikit, kasut basah sampai ke stokin.`;
    if (g.age<=12) return `Jalan ke sekolah bertakung lepas hujan lebat — ${parent} hantar kau ikut jalan jauh sikit dan kasut kau basah.`;
    return "Jalan ke sekolah bertakung lepas hujan lebat — kau sampai lambat dan seluar basah sampai buku lali.";
  }
  if (g.age<18 && /jerebu/i.test(note))
    return g.age<7
      ? `Udara berjerebu beberapa hari — ${parent} kurangkan main di luar dan tutup tingkap rumah.`
      : "Jerebu beberapa hari — cikgu kurangkan aktiviti luar di sekolah dan tekak kau rasa kering.";
  if (g.age<18 && /sangat panas|gelombang haba/i.test(note))
    return g.age<7
      ? `Cuaca panas luar biasa — ${parent} asyik bagi kau minum air dan cari tempat teduh.`
      : "Cuaca panas luar biasa — di sekolah semua orang cari teduh dan air sejuk.";
  if (/ribut petir|elektrik terputus|putuskan elektrik|gangguan elektrik/i.test(note)){
    const who = parent==="keluarga" ? "Orang rumah" : parent;
    if (g.age<3) return `Malam tu ribut petir buat elektrik terputus sekejap. ${who} pasang lampu suluh dan dukung kau sampai lampu menyala semula.`;
    if (g.age<7) return `Malam tu ribut petir buat elektrik terputus sekejap. ${who} pasang lampu suluh dan kau duduk rapat-rapat sampai lampu menyala semula.`;
    if (g.age<=12) return `Malam tu ribut petir buat elektrik terputus sekejap. Kau tolong ${parent} cari lampu suluh dan duduk sama-sama sampai lampu menyala semula.`;
    if (g.age<18) return "Malam tu ribut petir buat elektrik terputus sekejap. Kau tolong orang rumah cari lampu suluh dan lepak di ruang tamu sampai lampu menyala semula.";
  }
  return worldNoteForPlayer(g.age, note, {state:g.state, job:!!g.job,
    renting:tinggalMenyewa(g), business:!!g.flags?.ada_bisnes});
}
function annualNoteForAge(age:number, note:string):string {
  if (!note) return "";
  if (/Fokus kawasan/i.test(note)) return "";
  if (age<18 && ABSTRACT_WORLD_RE.test(note)) return "";
  if (age>=18 && ABSTRACT_WORLD_RE.test(note) && !CONCRETE_WORLD_RE.test(note)) return "";
  /* Kematian tanpa hubungan yang disebut = orang asing; jangan tampal
     nama penuh kosong dalam cerita pemain, walau apa pun umurnya. */
  if (/meninggal dunia/i.test(note)
      && !/\bkau\b|^(Mak|Ayah|Datuk|Nenek|Kawan rapat|Pasangan|Anak|Adik-beradik|Cucu)/i.test(note))
    return "";
  /* Laporan nama penuh bin/binti tanpa hubungan dengan pemain
     (cth "Adam Syahmi bin Zakaria berpindah dari Perak ke Pahang")
     bukan cerita hidup pemain — buang pada semua umur. */
  if (!/nama aku/i.test(note)
      && /\b(bin|binti|a\/l|a\/p)\b/i.test(note)
      && /berpindah|berkahwin|bercerai|dapat anak|naik pangkat|beli rumah|dapat kerja|berhenti kerja|dibuang kerja|bersara|mulakan perniagaan|tamat SPM/i.test(note)
      && !/\bkau\b|^(Mak|Ayah|Datuk|Nenek|Kawan rapat|Pasangan|Anak|Adik-beradik|Cucu|Sepupu|Jiran|Cikgu)/i.test(note))
    return "";
  if (age<18 && /banjir kilat di|jalan bertakung dan kedai/i.test(note)
      && !/tadika|sekolah|rumah kau|Mak|Ayah|penjaga/i.test(note)) return "";
  if (age<13 && /hantar gambar|lepak mamak|borak pasal zaman dulu|kenduri kecil dan .* paling sibuk tolong/i.test(note)) return "";
  if (age<7 && /ribut petir|elektrik|jerebu|cuaca sangat panas|gelombang haba|banjir/i.test(note)
      && !/Mak|Ayah|orang rumah|keluarga|lampu suluh|tadika|rumah kau|duduk rapat/i.test(note)) return "";
  if (communityNoteBlocked(age, note)) return "";
  return note;
}
/* Ringkasan lama kanak-kanak: kategori dewasa (Makan/Pendidikan/
   Transport/Gaya hidup) dipetakan semula kepada belanja peribadi
   kecil tanpa ubah jumlah — reconciliation kekal seimbang. */
function sanitizeChildFinanceSummary(f:FinanceSummary, parentAlive:boolean):FinanceSummary {
  if (!f || typeof f!=="object" || !(f.age>=7 && f.age<=17)) return f;
  const teen = f.age>=13;
  const map:Record<string,string> = teen ? {
    "Makan":"Jajan kantin", "Kantin / jajan":"Jajan kantin",
    "Pendidikan":"Pakaian kecil / barang sendiri",
    "Alat tulis / barang sendiri":"Pakaian kecil / barang sendiri",
    "Transport":"Keluar dengan kawan / hiburan",
    "Keluar dengan kawan":"Keluar dengan kawan / hiburan",
    "Gaya hidup":"Keluar dengan kawan / hiburan",
    "Rumah / sewa":"Keluar dengan kawan / hiburan",
    "Bil dan telefon":"Topup / telefon",
  } : {
    "Makan":"Jajan kantin", "Kantin / jajan":"Jajan kantin",
    "Transport":"Jajan kantin",
    "Pendidikan":"Mainan / alat tulis",
    "Alat tulis / mainan":"Mainan / alat tulis",
    "Gaya hidup":"Lain-lain kecil", "Lain-lain":"Lain-lain kecil",
    "Rumah / sewa":"Lain-lain kecil", "Bil dan telefon":"Lain-lain kecil",
    "Kesihatan":"Lain-lain kecil",
  };
  const expenses:Record<string,number> = {};
  for (const [k,v] of Object.entries(f.expenses||{})){
    const amt = Math.max(0, Math.round(Number(v)||0));
    if (!amt) continue;
    const key = map[k]||k;
    expenses[key] = (expenses[key]||0)+amt;
  }
  const totalExpenses = Object.values(expenses).reduce((a,b)=>a+b,0);
  const who = parentAlive ? "Mak/Ayah" : "Penjaga/keluarga";
  return {...f, expenses, totalExpenses,
    incomeLabel: parentAlive ? f.incomeLabel
      : String(f.incomeLabel||"").replace(/ibu bapa/gi,"penjaga / keluarga"),
    note: teen
      ? `${who} tanggung makan dan tempat tinggal. Duit poket untuk jajan, topup, pakaian kecil dan keluar dengan kawan — sebahagian lagi kau simpan.`
      : `${who} tanggung makan, sekolah dan transport. Duit poket untuk jajan kantin dan mainan/alat tulis kecil — selebihnya masuk tabung.`};
}
/* Draft 1.5: tunai tidak pernah negatif; hutang angka positif berasingan. */
function totalDebt(g :Game):number { return g.ptptn + (g.debtFamily||0) + (g.debtCard||0); }
/* Nilai bersih = tunai + KWSP − semua hutang. Nilai Bersih Tertinggi
   direkod sepanjang hayat dan tidak sesekali kurang daripada nilai
   bersih semasa/akhir (simpanan lama tiada rekod guna nilai akhir). */
function netWorthOf(g:Game):number {
  return Math.round((g.cash||0)+(g.kwsp||0)-totalDebt(g));
}
function peakNetWorthOf(g :Game):number {
  const stored = Number.isFinite(Number(g.peakNetWorth)) ? Number(g.peakNetWorth) : -Infinity;
  return Math.max(stored, netWorthOf(g));
}
function updatePeakNetWorth(g :Game):number {
  const peak = peakNetWorthOf(g);
  g.peakNetWorth = peak;
  return peak;
}
/* Log lama dalam simpanan dibersihkan ayat tampalan yang sama:
   label fokus/subsidi untuk bawah 18, kematian nama kosong, dan
   banjir generik tanpa kaitan rutin kanak-kanak. */
function cleanSavedTimelineText (age:number, text:string):string {
  /* ayat sistem lama pasal kematian ditulis semula jadi ayat manusia */
  text = text.replace(/Kesihatan jatuh ke sifar\.?/gi, age>=60
    ? "Kesihatannya makin merosot pada usia tua dan akhirnya dia meninggal dunia."
    : "Kesihatannya merosot teruk dan akhirnya dia meninggal dunia.");
  /* Ayat lama umur 1 yang melompat peringkat dibetulkan, bukan
     ditunjuk semula: satu perkataan, tiada ayat/tanya. */
  if (age===1) text = text.replace(
    /Perkataan pertama kau keluar tahun ni, dan orang rumah ulang ayat tu berkali-kali macam lagu\.\s*Lepas tu kau mula tunjuk semua benda dan tanya dengan bunyi sendiri\./i,
    "Perkataan pertama kau keluar tahun ni — satu perkataan je, tapi orang rumah ulang berkali-kali macam lagu. Kau mula tunjuk benda yang kau nak dan faham bila orang rumah kata 'mari sini'.");
  const parts = text.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || [text];
  return parts.map(s=>s.trim()).map(s=>{
    /* ayat lama nama penuh jiran/kenalan ditukar peranan sahaja */
    if (/berkenalan dengan .+,\s*jiran( keluarga| sebaya)? baharu/i.test(s)
        || /\(jiran( keluarga| sebaya)?\) mula rapat/i.test(s))
      return "Ada jiran baharu berpindah masuk dekat rumah kau tahun ni.";
    if (/berkenalan dengan .+\b(bin|binti|a\/l|a\/p)\b/i.test(s)) return "";
    if (/\([^)]+\) mula rapat dengan keluarga kau/i.test(s)) return "";
    /* outcome kenduri lama yang tergantung tanpa konteks */
    if (/^Kau singgah, ucap tahniah dan borak sikit\.?$/i.test(s))
      return age<=12
        ? "Kau ikut Mak pergi kenduri jiran satu lorong dan main dengan budak-budak lorong lepas makan."
        : "Kau singgah kenduri jiran satu lorong, ucap tahniah pada tuan rumah dan borak sikit.";
    return s;
  }).filter(s=>{
    if (!s) return false;
    if (/fokus kawasan/i.test(s)) return false;
    if (age<18 && ABSTRACT_WORLD_RE.test(s)) return false;
    if (communityNoteBlocked(age, s)) return false;
    if (age===1 && /ulang ayat tu|tanya dengan bunyi sendiri/i.test(s)) return false;
    if (/meninggal dunia/i.test(s)
        && !/\bkau\b|^(Mak|Ayah|Datuk|Nenek|Abang|Kakak|Adik|Kawan rapat|Pasangan|Anak|Cucu)/i.test(s))
      return false;
    /* laporan nama penuh bin/binti + berita hidup orang lain tanpa
       sebutan hubungan dengan pemain dibuang; log kelahiran kekal */
    if (!/nama aku/i.test(s)
        && /\b(bin|binti|a\/l|a\/p)\b/i.test(s)
        && /berpindah|berkahwin|bercerai|dapat anak|naik pangkat|beli rumah|dapat kerja|berhenti kerja|dibuang kerja|bersara|mulakan perniagaan|tamat SPM/i.test(s)
        && !/\bkau\b|^(Mak|Ayah|Datuk|Nenek|Kawan rapat|Pasangan|Anak|Adik-beradik|Cucu|Sepupu|Jiran|Cikgu)/i.test(s))
      return false;
    if (age<18 && /banjir kilat di/i.test(s)
        && !/tadika|sekolah|rumah kau|Mak|Ayah|penjaga/i.test(s)) return false;
    return true;
  }).join(" ");
}
function assetRows(g:Game):[string,string][] {
  if (g.age<7) return [["Baki (dijaga Mak dan Ayah)", rm(Math.max(0,g.cash))]];
  if (g.age<=17) return [["Duit Poket", rm(Math.max(0,g.cash))]];
  const rows:[string,string][] = [["Baki Bank", rm(Math.max(0,g.cash))]];
  if (g.kwsp>0) rows.push(["KWSP terkumpul", rm(g.kwsp)]);
  if (g.ptptn>0 && g.tookPtptn) rows.push(["Hutang PTPTN", rm(g.ptptn)]);
  if ((g.debtFamily||0)>0) rows.push(["Hutang Keluarga", rm(g.debtFamily)]);
  if ((g.debtCard||0)>0) rows.push(["Hutang Kad Kredit", rm(g.debtCard)]);
  if (g.job) rows.push(["Gaji", `${rm(g.job.salary)}/tahun (${rm(Math.round(g.job.salary/12))}/bulan)`]);
  if (g.flags.ada_rumah) rows.push(["Aset","Rumah sendiri 🏠"]);
  if (g.flags.ada_motor) rows.push(["Aset","Motor sendiri 🏍️"]);
  if (g.flags.ada_kereta) rows.push(["Aset","Kereta sendiri 🚗"]);
  if (g.flags.lesen_kereta||g.flags.lesen_d) rows.push(["Lesen","Kereta (D)"]);
  if (g.flags.lesen_motor||g.flags.lesen_b||g.flags.lesen_b_penuh)
    rows.push(["Lesen","Motor (B2)"]);
  return rows;
}

/* ============================== ACTIVITIES (max 4, 2 slots) ============================== */

type Activity = { id:string; label:string; icon:any; desc:string };
function activitiesFor(g:Game):Activity[] {
  if (g.age<=2) return []; /* bayi tidak memilih aktiviti sendiri */
  const parentAlive = !!aliveParent(g);
  const keluarga:Activity = parentAlive
    ? {id:"keluarga",label:"Keluarga",icon:Home,
       desc: g.age<=6 ? "Ikut Mak & Ayah, dengar cerita" : g.age<=12 ? "Masa bersama Mak & Ayah" : "Mak & Ayah +, gembira +"}
    : {id:"sendiri",label:"Masa Sendiri",icon:Moon,desc:"Kesihatan +, gembira +"};
  const kawan:Activity|null = !g.friendMet ? null
    : g.friend.alive
      ? {id:"kawan",label:`Kawan (${g.friendShort})`,icon:Coffee,desc:"Kemesraan kawan +, gembira +"}
      : {id:"kenangan",label:"Kenangan Kawan",icon:BookOpen,desc:"Kenang kawan lama, gembira +"};
  const lemah = g.age>=60 || g.stats.kesihatan<40;
  const senam:Activity = lemah
    ? {id:"jalan",label:"Jalan Ringan",icon:Dumbbell,desc:"Kesihatan + sikit"}
    : {id:"senam",label:"Bersenam",icon:Dumbbell,desc:"Kesihatan ++, penampilan +"};
  const belajar:Activity = {id:"belajar",
    label: g.age<=4 ? "Belajar Awal" : g.age<=6 ? "Tadika" : "Belajar",
    icon: g.age<=6 ? BookOpen : GraduationCap,
    desc: g.age<=6 ? "Huruf, nombor, perkembangan +"
      : g.age>=15&&g.age<=17 ? "Kepintaran ++, bantu SPM" : "Kepintaran ++, disiplin +"};
  let list:(Activity|null)[];
  if (g.age<=6) list = [
    {id:"bermain",label:"Bermain",icon:Play,desc:"Main di taman, gembira ++"},
    belajar,
    keluarga,
  ];
  else if (g.age<=17) list = [
    belajar,
    g.age<=12 ? {id:"bermain",label:"Bermain",icon:Play,desc:"Kesihatan +, gembira ++"} : senam,
    keluarga, kawan,
  ];
  else if (g.retired) list = [
    {id:"hobi",label:"Hobi",icon:Palette,desc:"Gembira ++, kesihatan +"},
    {id:"jalan",label:"Jalan Ringan",icon:Dumbbell,desc:"Kesihatan + sikit"},
    keluarga, kawan,
  ];
  else if (g.studying) list = [belajar, senam, keluarga, kawan];
  else if (g.job) list = [
    {id:"kerja-keras",label:"Kerja Keras",icon:Briefcase,desc:"Bonus tunai, reputasi +, penat"},
    senam, keluarga, kawan,
  ];
  else list = [
    {id:"cari-kerja",label:"Cari Kerja Tetap",icon:Search,desc:"Peluang tawaran ikut kelayakan"},
    {id:"gig",label:"Kerja Sambilan / Gig",icon:Wallet,desc:"Tambah pendapatan sambilan"},
    keluarga, kawan,
  ];
  return list.filter(Boolean).slice(0,4) as Activity[];
}

function doActivity(prev:Game, act:Activity):Game {
  const before=prev.cash; const g=doActivityCore(prev,act);
  if (g!==prev) recordTx(g,`Aktiviti: ${act.label}`,g.cash-before);
  return g;
}
function doActivityCore(prev:Game, act:Activity):Game {
  const g = clone(prev);
  if (g.slotsLeft<=0 || g.activitiesUsed.includes(act.id) || g.pending || g.dead) return g;
  g.slotsLeft -= 1;
  g.activitiesUsed.push(act.id);
  g.focusLabels.push(act.label);
  let log = "";
  switch (act.id) {
    case "bermain":
      applyEffects(g,{stats:{kesihatan:4,kebahagiaan:6}});
      log = g.age<=6 ? "Main di taman, kejar rama-rama, jatuh bangun sendiri. Penat yang seronok."
        : "Bermain dengan kawan-kawan sampai petang. Gelak sampai sakit perut.";
      break;
    case "belajar":
      g.studyBoost += 1;
      applyEffects(g,{stats:{kepintaran:5,disiplin:g.age<=6?1:3,kebahagiaan:g.age<=6?2:-1}});
      log = g.age<=6 ? "Belajar huruf dan nombor sambil menyanyi. Ada huruf yang masih terbalik, tapi makin kenal."
        : g.age>=15&&g.age<=17
        ? "Ulang kaji betul-betul tahun ini — nota, latihan, tanya cikgu. Ini memang bantu peluang SPM nanti."
        : "Fokus belajar tahun ini. Kepala rasa lebih tajam, disiplin pun naik.";
      break;
    case "senam":
      applyEffects(g,{stats:{kesihatan:6,penampilan:3,disiplin:1}}); log="Senaman jadi rutin tahun ini. Badan ringan, muka pun berseri."; break;
    case "jalan":
      applyEffects(g,{stats:{kesihatan:3,kebahagiaan:2}}); log="Jalan ringan keliling kawasan, ikut kemampuan badan. Perlahan tapi konsisten."; break;
    case "keluarga": {
      const who = [g.mother.alive?"Mak":null,g.father.alive?"Ayah":null].filter(Boolean).join(" dan ");
      applyEffects(g,{mother:g.mother.alive?6:0,father:g.father.alive?6:0,stats:{kebahagiaan:4,reputasi:g.age>=12?1:0}});
      log = g.age<=6 ? `Ikut ${who} ke pasar, tolong pegang beg plastik yang paling ringan, dan dengar cerita sebelum tidur.`
        : g.age<=12 ? `Makan sama-sama dengan ${who}, tolong kemas meja, cerita pasal sekolah.`
        : `Luangkan masa betul-betul dengan ${who}. Makan sama, borak lama. Benda kecil, makna besar.`;
      break;
    }
    case "sendiri":
      applyEffects(g,{stats:{kesihatan:3,kebahagiaan:5}}); log="Masa sendiri yang tenang — rehat, fikir, susun hidup perlahan-lahan."; break;
    case "hobi":
      applyEffects(g,{stats:{kebahagiaan:6,kesihatan:2,reputasi:1}}); log="Hobi lama jadi peneman pencen. Tangan sibuk, hati tenang."; break;
    case "kawan": {
      const cost = Math.min(20, Math.max(0,g.cash));
      applyEffects(g,{friend:7,stats:{kebahagiaan:5},cash:-cost});
      log = g.age<=12 ? `Main dengan ${g.friendShort} lepas sekolah. Kongsi jajan, kongsi cerita.`
        : `Lepak dengan ${g.friendShort}, borak macam zaman sekolah dulu. Persahabatan kena jaga, bukan harap ia kekal sendiri.`;
      break;
    }
    case "kenangan":
      applyEffects(g,{stats:{kebahagiaan:3}}); log=`Teringat ${g.friendShort} hari ini. Sedih sikit, tapi kenangan baik memang tinggal lama.`; break;
    case "kerja-keras": {
      const bonus = Math.round((g.job?.salary||24000)*0.06);
      g.flags.kerja_keras = Number(g.flags.kerja_keras||0)+1;
      applyEffects(g,{cash:bonus,stats:{reputasi:4,disiplin:2,kesihatan:-3,kebahagiaan:-2}});
      log=`Kerja keras tahun ini — bos pun perasan usaha kau. Badan bayar harganya sikit.`; break;
    }
    case "gig": {
      const earn = rnd(500,1200);
      g.cash += earn; g.financeMode = "gig";
      applyEffects(g,{stats:{kesihatan:-1,disiplin:2,kebahagiaan:1}});
      log = `Buat kerja sambilan lebih sikit tahun ini. Penat, tapi rasa berdikari tu ada.`;
      break;
    }
    case "cari-kerja": {
      g.financeMode = "cari";
      const chance = jobOfferChance(g);
      if (Math.random()<chance) {
        const job = g.unemployedYears>=2 ? assignAnyJob(g) : assignJob(g.qualification, g.state, g.spm?.category);
        g.job = job; g.status = job.title; g.unemployedYears = 0;
        if (job.formal) g.everFormal = true;
        applyEffects(g,{stats:{kebahagiaan:5,reputasi:2}});
        log=`Usaha cari kerja berhasil: diterima sebagai ${job.title}. Lega sangat — penantian tu akhirnya berbaloi.`;
      } else {
        applyEffects(g,{stats:{kepintaran:2,disiplin:2,kebahagiaan:-2}});
        log="Hantar permohonan, pergi interview, tapi belum rezeki tahun ini. Pengalaman interview tu tetap berguna.";
      }
      break;
    }
  }
  /* aktiviti ialah fokus tahunan — kesan ringkas pada kad, bukan entri timeline berasingan */
  g.activityNotes.push(`${act.label}: ${log}`);
  updatePeakNetWorth(g);
  return g;
}

/* ============================== JOBS BY QUALIFICATION ============================== */

/* Gaji mula sebulan ikut kelayakan & negeri (asas negeri kos sederhana cth Melaka).
   Formal tidak bawah RM1,700; tidak formal dilabel dan tiada KWSP. */
function salaryRangeMonthly(qual:string, spmCat?:string):[number,number] {
  switch(qual){
    case "Pascasiswazah": return [4200,5200];
    case "Ijazah": return [2800,3250];
    case "Diploma": return [2200,2550];
    case "Sijil Kemahiran": return [2000,2300];
    case "Sijil Kemahiran Asas": return [1850,2100];
    case "STPM": case "Matrikulasi": return [1900,2200];
    case "SPM":
      if (spmCat==="Lemah"||spmCat==="Gagal") return [1700,1800];
      if (spmCat==="Sederhana") return [1800,2000];
      return [1900,2150];
    default: return [1700,1750];
  }
}
function assignJob(qual:string, state:string="Selangor", spmCat?:string):Job {
  const titles:Record<string,[string,boolean][]> = {
    "Pascasiswazah":[["Doktor Pakar",true],["Pensyarah",true],["Peguam Kanan",true],["Arkitek Kanan",true]],
    "Ijazah":[["Doktor",true],["Software Developer",true],["Jurutera",true],["Guru",true],["Peguam",true],["Arkitek",true],["Akauntan",true],["Pegawai Bank",true]],
    "Diploma":[["Jururawat",true],["Penjawat Awam",true],["Freelancer",false],["Eksekutif Pemasaran Muda",true]],
    "Sijil Kemahiran":[["Juruteknik",true],["Chef",true],["Mekanik Bengkel",true],["Pendawai Elektrik",true]],
    "Sijil Kemahiran Asas":[["Pembantu Bengkel",true],["Pembantu Juruteknik",true],["Pembantu Chef",true]],
    "STPM":[["Pembantu Tadbir",true],["Kerani Kanan",true]],
    "Matrikulasi":[["Kerani Pentadbiran",true],["Pembantu Jualan",true]],
    "SPM":[["Polis",true],["Tentera",true],["Peniaga",false],["Usahawan",false],["Pemandu",true],["Pengawal Keselamatan",true],["Kerani Pentadbiran",true]],
  };
  const fallback:[string,boolean][] = [["Pekerja Kilang",true],["Pembantu Kedai",true],["Rider Penghantar (tidak formal)",false],["Petani",false],["Nelayan",false]];
  const [title,formal] = pick(titles[qual]||fallback);
  let [lo,hi] = salaryRangeMonthly(qual, spmCat);
  const mult = HIGH_COST.includes(state) ? 1.15 : MID_COST.includes(state) ? 1 : 0.92;
  lo = Math.round(lo*mult/10)*10; hi = Math.round(hi*mult/10)*10;
  if (formal) { lo = Math.max(1700,lo); hi = Math.max(lo,hi); }
  else { lo = 1400; hi = 1750; }
  const monthly = rnd(lo,hi);
  return { title, salary: monthly*12, yearsExp:0, formal };
}

/* ===== Draft 1.5: kewangan logik ===== */
const DEBT_FAMILY_CAP = 5000;
function rentCost(g:Game):number {
  const base = HIGH_COST.includes(g.state) ? 26400 : MID_COST.includes(g.state) ? 18000 : 14400;
  /* Draft 3.0: kos sara hidup dunia (inflasi/subsidi) ubah belanja sebenar */
  return Math.round(base * worldCostMult(g));
}
function gigMonthly(g:Game):number {
  if (g.financeMode==="rehat") return rnd(0,200);
  if (g.stats.kesihatan<30) return rnd(0,150);
  const stateMult = HIGH_COST.includes(g.state)?1.15:MID_COST.includes(g.state)?1:0.9;
  const raw = 800 * (0.5+g.stats.kesihatan/100) * (0.7+g.stats.disiplin/200)
    * stateMult * worldIncomeMult(g) * (0.6+Math.random()*0.8);
  return Math.max(200, Math.min(1600, Math.round(raw/10)*10));
}
function jobOfferChance(g:Game):number {
  if (g.unemployedYears>=2) return 0.8;
  const base:Record<string,number> = {"Tiada SPM":0.4,"SPM":g.spm?.category==="Lemah"||g.spm?.category==="Gagal"?0.5:0.55,
    "Sijil Kemahiran Asas":0.55,"Sijil Kemahiran":0.65,"Diploma":0.75,"Ijazah":0.8,"STPM":0.6,"Matrikulasi":0.6};
  const c = (base[g.qualification]??0.5) + (g.stats.disiplin-50)/500 + (g.stats.kesihatan-60)/600
    + worldJobChanceDelta(g); /* peluang kerja dunia: ekonomi, perniagaan, polisi */
  return Math.max(0.1, Math.min(0.9, c));
}
function assignAnyJob(g:Game):Job {
  const title = pick(["Pembantu Kedai","Operator Kilang","Rider Tetap","Pembantu Gudang","Pekerja Pembersihan","Pembantu Dapur"]);
  const mult = HIGH_COST.includes(g.state)?1.15:MID_COST.includes(g.state)?1:0.92;
  const monthly = Math.max(1700, Math.round(rnd(1700,1950)*mult/10)*10);
  return { title, salary:monthly*12, yearsExp:0, formal:true };
}
/* Bayar belanja: tunai dahulu, kekurangan jadi hutang keluarga terhad,
   selebihnya belanja dipotong — Baki Bank tidak sesekali negatif. */
function payExpense(g:Game, amount:number, debtCap=DEBT_FAMILY_CAP):{debtAdded:number; unpaid:number} {
  const fromCash = Math.min(Math.max(0,g.cash), amount);
  g.cash -= fromCash;
  let rest = amount - fromCash;
  const room = Math.max(0, debtCap - (g.debtFamily||0));
  const debtAdded = Math.min(rest, room);
  g.debtFamily = (g.debtFamily||0) + debtAdded;
  rest -= debtAdded;
  return { debtAdded, unpaid:rest };
}
function repayFamilyDebt(g:Game, maxPay:number):number {
  if ((g.debtFamily||0)<=0 || g.cash<=0) return 0;
  const pay = Math.min(g.debtFamily, Math.max(0,g.cash-1500), maxPay);
  if (pay<=0) return 0;
  g.cash -= pay; g.debtFamily -= pay;
  return pay;
}

function schoolStatus(age:number):string {
  if (age===0) return "Baru Lahir";
  if (age<3) return "Kanak-kanak";
  if (age<7) return "Tadika";
  if (age<13) return `Sekolah Rendah · Tahun ${age-6}`;
  if (age<16) return `Sekolah Menengah · Tingkatan ${age-12}`;
  if (age===16) return "Tingkatan 4";
  if (age===17) return "Tingkatan 5 · Tahun SPM";
  return "Lepasan SPM";
}

/* ============================== RANDOM EVENTS (audited) ============================== */

type EventDef = { id:string; min:number; max:number; cat:string; title:string; text:string;
  repeatable?:boolean; repeatCooldown?:number; needFriend?:boolean; needWorking?:boolean; needParent?:boolean;
  needSchool?:boolean; minCash?:number; needExp?:number; needRenting?:boolean; needSeek?:boolean;
  needChild?:boolean; needSpouse?:boolean;
  choices:{label:string; sub?:string; outcome:string; eff:Effects}[] };

const EVENTS: EventDef[] = [
 {id:"basikal",min:7,max:11,cat:"Zaman Kanak-kanak",title:"Jatuh Basikal",needFriend:true,needSchool:true,
  text:"Petang tadi kau berlumba basikal dengan {friend} keliling taman di {state}. Tayar tersangkut batu, kau terpelanting. Lutut berdarah, tapi {friend} dah hulur tangan.",
  choices:[
   {label:"Bangun, gelak sama-sama",outcome:"Kau bangun sambil gelak. Lutut pedih, tapi cerita ni jadi bahan gelak bertahun-tahun.",eff:{friend:5,stats:{kebahagiaan:3,kesihatan:-2}}},
   {label:"Menangis, balik rumah",outcome:"Kau balik menangis. Orang rumah sapu ubat sambil membebel sayang. {friend} datang jenguk petang tu.",eff:{parent:4,friend:2,stats:{kesihatan:-3,kebahagiaan:-2}}},
   {label:"Salahkan {friend}",outcome:"Kau marah {friend} sebab ajak berlumba. Dia senyap je. Seminggu korang tak bercakap.",eff:{friend:-8,stats:{reputasi:-2}}}]},
 {id:"cikgu-puji",min:8,max:17,cat:"Sekolah",title:"Cikgu Puji Hasil Kerja",needSchool:true,
  text:"Cikgu tampal hasil kerja kau di papan kenyataan kelas dan puji depan semua orang. Muka panas, tapi dalam hati berbunga.",
  choices:[
   {label:"Ucap terima kasih, usaha lagi",outcome:"Kau makin bersemangat. Cikgu mula bagi kau tanggungjawab kecil dalam kelas.",eff:{stats:{kepintaran:3,disiplin:3,reputasi:3,kebahagiaan:3}}},
   {label:"Buat-buat tak kisah",outcome:"Kau buat muka selamba, tapi malam tu kau senyum sorang-sorang. Kawan-kawan kata kau dah berlagak sikit.",eff:{stats:{reputasi:-1,kebahagiaan:2,kepintaran:1}}}]},
 {id:"gaduh-kawan",min:9,max:17,cat:"Kawan",title:"Gaduh Kecil",needFriend:true,needSchool:true,
  text:"{friend} pinjam pen kesayangan kau dan hilangkan. Bila ditanya, dia kata 'ala, pen je pun'. Kau rasa tak dihargai.",
  choices:[
   {label:"Cakap elok-elok",outcome:"Kau cakap terus terang tapi tenang. {friend} minta maaf dan ganti pen baharu minggu depan.",eff:{friend:4,stats:{disiplin:2,reputasi:2}}},
   {label:"Diam, simpan dalam hati",outcome:"Kau diam je. Tapi setiap kali nampak {friend}, rasa geram tu datang balik.",eff:{friend:-4,stats:{kebahagiaan:-3}}},
   {label:"Balas balik, sorok barang dia",outcome:"Kau sorok buku dia sehari. Dia panik, kau puas — lepas tu rasa bersalah pula.",eff:{friend:-6,stats:{kebahagiaan:1,reputasi:-3}}}]},
 {id:"wakil-sekolah",min:10,max:17,cat:"Sekolah",title:"Peluang Wakil Sekolah",needSchool:true,
  text:"Cikgu tanya siapa nak wakil sekolah untuk pertandingan peringkat daerah di {state}. Semua pandang sesama sendiri. Nama kau disebut.",
  choices:[
   {label:"Terima cabaran",outcome:"Kau berlatih berminggu-minggu. Tak menang pun, tapi pengalaman tu buat kau lebih berani bercakap depan orang.",eff:{stats:{reputasi:5,kepintaran:2,kebahagiaan:3,disiplin:2}}},
   {label:"Tolak, bagi orang lain",outcome:"Kau tolak sebab malu. Kawan yang pergi tu balik dengan sijil. Kau tertanya-tanya 'kalau aku pergi hari tu…'",eff:{stats:{kebahagiaan:-2,reputasi:-1}}}]},
 {id:"telefon-pertama",min:10,max:15,cat:"Keluarga",title:"Telefon Pertama",needParent:true,needSchool:true,
  text:"{parent} akhirnya setuju belikan telefon pertama — model ikut kemampuan keluarga, dengan syarat: keputusan jangan jatuh, dan telefon letak luar bilik waktu malam.",
  choices:[
   {label:"Setuju dengan syarat",outcome:"Kau ikut syarat tu (kebanyakan masa). Ibu bapa makin percaya kat kau.",eff:{parent:4,stats:{kebahagiaan:5,disiplin:2}}},
   {label:"Janji, tapi main sorok-sorok",outcome:"Malam-malam kau main bawah selimut. Seronok, tapi mata makin rabak dan pagi susah bangun.",eff:{stats:{kebahagiaan:4,kesihatan:-2,disiplin:-3,kepintaran:-2}}}]},
 {id:"kelab-homesick",min:13,max:17,cat:"Sekolah",title:"Aktiviti Kelab & Rindu Rumah",needFriend:true,needSchool:true,
  text:"Kem kelab tiga hari dua malam. Malam pertama, bunyi kipas asrama buat kau rindu masakan rumah. {friend} pun nampak senyap je sebelah kau.",
  choices:[
   {label:"Ajak {friend} borak sampai lena",outcome:"Korang borak pasal rumah sampai tertidur. Esoknya kem jadi seronok pula.",eff:{friend:6,stats:{kebahagiaan:3}}},
   {label:"Telefon rumah, nak balik",outcome:"Orang rumah pujuk kau bertahan sampai kem habis. Kau bertahan, tapi hati tak berapa ada di kem tu.",eff:{parent:3,stats:{kebahagiaan:-2,disiplin:1}}},
   {label:"Sibukkan diri dengan aktiviti",outcome:"Kau volunteer semua benda. Penat gila, tapi cikgu perasan semangat kau.",eff:{stats:{disiplin:3,reputasi:3,kesihatan:-1}}}]},
 {id:"ponteng-mamak",min:14,max:17,cat:"Sekolah",title:"Ponteng Lepak Mamak",needFriend:true,needSchool:true,
  text:"Waktu rehat panjang, {friend} bisik: 'Jom mamak belakang sekolah. Sekali je.' Perut kau pun bunyi. Kelas lepas ni subjek yang kau paling tak suka.",
  choices:[
   {label:"Ikut sekali ni je",outcome:"Teh ais mamak memang sedap. Tapi cikgu perasan kerusi kosong kau. Nasib baik cuma kena tegur.",eff:{friend:5,stats:{kebahagiaan:3,disiplin:-4,reputasi:-2},cash:-15}},
   {label:"Tolak, ajak lepak lepas sekolah",outcome:"{friend} buat muka, tapi lepas sekolah korang lepak juga. Win-win.",eff:{friend:2,stats:{disiplin:3,kepintaran:1},cash:-15}},
   {label:"Lapor cikgu",outcome:"Cikgu puji kau, tapi {friend} tahu siapa yang lapor. Suasana jadi kekok berminggu-minggu.",eff:{friend:-10,stats:{reputasi:2,disiplin:2}}}]},
 {id:"cinta-pertama",min:13,max:17,cat:"Sekolah",title:"Cinta Pertama",needSchool:true,
  text:"Ada seseorang di sekolah yang buat kau tiba-tiba rajin pergi perpustakaan — sebab dia selalu ada di situ. Kawan-kawan dah perasan dan asyik menyakat.",
  choices:[
   {label:"Beranikan diri tegur",outcome:"Borak pertama kekok gila, tapi jadi kawan. Tahun tu rasa macam ada lagu latar sendiri.",eff:{stats:{kebahagiaan:6,penampilan:2,kepintaran:1}}},
   {label:"Simpan perasaan, fokus belajar",outcome:"Kau pendam je. Kadang-kadang teringat, tapi pelajaran kau memang naik tahun tu.",eff:{stats:{kepintaran:3,disiplin:2,kebahagiaan:-2}}}]},
 {id:"trial-spm",min:16,max:17,cat:"SPM",title:"Tekanan Trial SPM",needSchool:true,
  text:"Keputusan trial keluar. Ada subjek yang okay, ada yang buat kau termenung tengok siling. Orang rumah tanya 'macam mana?' dengan nada paling lembut.",
  choices:[
   {label:"Buat jadual belajar betul-betul",outcome:"Kau susun jadual dan ikut. Penat, tapi trial kedua nampak perubahan — dan ini bantu SPM sebenar.",eff:{stats:{kepintaran:5,disiplin:4,kebahagiaan:-2,kesihatan:-1},flags:{trial_belajar:true}}},
   {label:"Belajar berkumpulan dengan {friend}",outcome:"Study group dengan {friend} — separuh belajar, separuh gelak. Tapi yang separuh belajar tu masuk juga.",eff:{friend:5,stats:{kepintaran:3,kebahagiaan:2},flags:{trial_belajar:true}}},
   {label:"Elak fikir, main game",outcome:"Kau elak fikir pasal SPM. Lega sekejap, tapi bila teringat, perut rasa senak.",eff:{stats:{kebahagiaan:2,kepintaran:-2,disiplin:-3}}}]},
 {id:"benda-berisiko",min:15,max:17,cat:"Kawan",title:"Ajakan Berisiko",needFriend:true,needSchool:true,
  text:"Malam minggu, kawan-kawan ajak buat benda yang kau tahu kalau kantoi, memang kena teruk dengan keluarga. {friend} pandang kau — tunggu keputusan kau.",
  choices:[
   {label:"Tolak, balik awal",outcome:"Kau balik. Rasa macam terlepas sesuatu, tapi tidur malam tu lena betul.",eff:{stats:{disiplin:4,reputasi:2,kebahagiaan:-1},parent:2}},
   {label:"Ikut, tapi tak buat apa-apa",outcome:"Kau ikut tengok je. Nasib baik tak ada apa jadi, tapi jantung berdegup sepanjang malam.",eff:{friend:3,stats:{kebahagiaan:2,disiplin:-2}}},
   {label:"Ikut sepenuhnya",outcome:"Malam tu memang 'legend' dalam cerita kawan-kawan. Tapi kau hampir kantoi, dan rasa bersalah tu lama hilang.",eff:{friend:5,stats:{reputasi:-4,disiplin:-4,kebahagiaan:2,kesihatan:-2}}}]},
 {id:"bantu-orang-tua",min:12,max:75,cat:"Keluarga",title:"Bantu Orang Tua",repeatable:true,
  text:"Di pasar {state}, seorang pakcik tua terkial-kial angkat barang ke kereta. Orang lalu-lalang je.",
  choices:[
   {label:"Tolong angkatkan",outcome:"Pakcik tu doakan kau panjang umur. Hati rasa penuh sepanjang hari.",eff:{stats:{reputasi:3,kebahagiaan:3}}},
   {label:"Tolong separuh jalan",outcome:"Kau tolong sikit, lepas tu ada orang lain sambung. Cukuplah.",eff:{stats:{reputasi:1,kebahagiaan:1}}},
   {label:"Terus jalan, tengah sibuk",outcome:"Kau terus jalan. Malam tu teringat muka pakcik tu. Rasa tak sedap hati.",eff:{stats:{kebahagiaan:-2}}}]},
 {id:"video-tular",min:15,max:30,cat:"Sosial",title:"Video Jadi Tular Kecil-kecilan",needFriend:true,
  text:"Video lawak spontan kau dirakam {friend} dan dimuat naik. Esoknya, 40 ribu tontonan. Komen pun masuk — kebanyakannya baik, ada juga yang pedas.",
  choices:[
   {label:"Gelak sama, buat lagi satu",outcome:"Video kedua pun naik. Orang mula kenal kau sebagai 'yang dalam video tu'.",eff:{stats:{reputasi:6,kebahagiaan:4,penampilan:1},friend:3}},
   {label:"Minta {friend} padam",outcome:"{friend} padam walaupun sayang. Kau lega — privasi lebih penting.",eff:{friend:-2,stats:{kebahagiaan:1,disiplin:2}}},
   {label:"Baca semua komen pedas",outcome:"Kau baca komen sampai 2 pagi. Yang pedas tu melekat dalam kepala berhari-hari.",eff:{stats:{kebahagiaan:-5,reputasi:3}}}]},
 {id:"sambilan-cuti",min:16,max:17,cat:"Kerja",title:"Kerja Sambilan Cuti Sekolah",needSchool:true,
  text:"Kedai runcit dekat rumah cari pekerja cuti sekolah. Gaji tak besar dan bukan kerja tetap, tapi ini duit pertama hasil titik peluh sendiri.",
  choices:[
   {label:"Ambil kerja cuti tu",outcome:"Sebulan berdiri di kaunter. Bila dapat gaji pertama, kau belanja orang rumah makan. Muka mereka… berbaloi.",eff:{cash:900,parent:5,stats:{disiplin:3,kebahagiaan:3,kesihatan:-1}}},
   {label:"Rehat je cuti ni",outcome:"Cuti ni kau rehat betul-betul. Badan segar, tapi poket kosong bila kawan ajak keluar.",eff:{stats:{kesihatan:3,kebahagiaan:2}}}]},
 /* Teks statik ini hanya sandaran neutral — popup sebenar dijana
    oleh licenseEvent() ikut umur dan keadaan semasa pemain. */
 {id:"lesen-motor",min:16,max:45,cat:"Kejadian",title:"Lesen Motor (B2)",repeatable:true,repeatCooldown:2,
  text:"Kau masih belum ada lesen motor B2. Kalau nak senang bergerak sendiri, lesen tu masih boleh diambil sekarang.",
  choices:[
   {label:"Daftar lesen motor",sub:"Kos lebih kurang RM650 · ujian JPJ",
    outcome:"Lulus ujian motor! Rasa bebas lain macam bila pegang lesen sendiri.",eff:{cash:-650,stats:{disiplin:3,kebahagiaan:4,reputasi:1},flags:{lesen_motor:true}}},
   {label:"Belum nak ambil lagi",outcome:"Kau tangguh. Naik bas dan tumpang orang dulu — jimat, cuma leceh sikit.",eff:{stats:{disiplin:1,kebahagiaan:-1}}}]},
 {id:"lesen-kereta",min:17,max:55,cat:"Kejadian",title:"Lesen Kereta (D)",repeatable:true,repeatCooldown:2,
  text:"Kau masih belum ada lesen kereta kelas D. Yuran dia lebih mahal dari motor, ujian pun lebih mendebarkan.",
  choices:[
   {label:"Daftar lesen kereta",sub:"Kos lebih kurang RM1,300 · ujian JPJ",
    outcome:"Lulus sekali ambil! Sekarang kau boleh pandu kereta secara sah.",eff:{cash:-1300,stats:{disiplin:3,kebahagiaan:4,reputasi:1},flags:{lesen_kereta:true}}},
   {label:"Belum nak ambil lagi",outcome:"Kau tangguh. Pengangkutan awam dan e-hailing dulu buat masa ni.",eff:{stats:{disiplin:1,kebahagiaan:-1}}}]},
 {id:"kawan-pindah",min:13,max:22,cat:"Kawan",title:"{friend} Nak Berpindah?",needFriend:true,
  text:"{friend} beritahu keluarga dia mungkin berpindah negeri sebab kerja ayahnya. Belum pasti, tapi nada dia serius. Korang diam lama lepas tu.",
  choices:[
   {label:"Janji kekal berhubung",outcome:"Korang janji akan selalu mesej. Janji budak-budak, tapi korang cuba betul-betul.",eff:{friend:6,stats:{kebahagiaan:-2}}},
   {label:"Buat kenangan besar-besaran",outcome:"Hujung minggu tu korang buat semua benda kegemaran. Penat, seronok, sedih sikit.",eff:{friend:7,stats:{kebahagiaan:3},cash:-80}},
   {label:"Buat tak kisah",outcome:"Kau buat selamba. {friend} nampak kecewa — dia ingat kau tak peduli.",eff:{friend:-6,stats:{kebahagiaan:-3}}}]},
 {id:"interview",min:18,max:59,cat:"Kerja",title:"Interview Kerja",repeatable:true,repeatCooldown:2,needSeek:true,
  text:"Kau dipanggil interview untuk jawatan yang sesuai dengan kelayakan kau di {state}. Malam sebelum tu, kau ulang kaji soalan lazim sampai hafal.",
  choices:[
   {label:"Pergi dengan yakin",outcome:"Interview berjalan lancar. Kau jawab dengan tenang dan jujur pasal pengalaman kau.",eff:{stats:{reputasi:3,kepintaran:1,kebahagiaan:2}}},
   {label:"Pergi, tapi gementar teruk",outcome:"Tangan berpeluh, jawapan tersangkut-sangkut. Pengalaman juga tu — lain kali mesti lebih baik.",eff:{stats:{kebahagiaan:-2,disiplin:2}}},
   {label:"Tak pergi",outcome:"Kau tak pergi. Malam tu kau fikir 'apa jadi kalau aku pergi?'",eff:{stats:{kebahagiaan:-1}}}]},
 {id:"bos-overtime",min:18,max:59,cat:"Kerja",title:"Bos Minta Kerja Lebih Masa",needWorking:true,repeatable:true,
  text:"Projek tengah sesak. Bos tanya siapa boleh stay lewat minggu ni. Semua orang tunduk tengok meja. Bos pandang kau.",
  choices:[
   {label:"Volunteer",outcome:"Minggu tu memang penat gila, tapi bos ingat nama kau bila ada peluang bagus.",eff:{cash:1500,stats:{reputasi:4,kesihatan:-3,kebahagiaan:-2}}},
   {label:"Tolak baik-baik, ada hal keluarga",outcome:"Bos faham. Kau balik tepat masa dan rehat betul-betul. Tenang.",eff:{stats:{kebahagiaan:3,reputasi:-1}}},
   {label:"Stay, tapi buat kerja ala kadar",outcome:"Kau stay tapi separuh hati. Kerja siap juga akhirnya, cuma lambat.",eff:{cash:800,stats:{disiplin:-2,kesihatan:-1}}}]},
 {id:"kawan-kahwin",min:23,max:40,cat:"Sosial",title:"{friend} Kahwin",needFriend:true,
  text:"{friend} hantar kad jemputan kahwin — siap dengan mesej 'kau wajib datang, jangan bagi alasan'. Majlis di {state}, meriah.",
  choices:[
   {label:"Datang, bagi hadiah elok",outcome:"Majlis meriah. {friend} peluk kau lama sikit dari biasa. 'Terima kasih sebab selalu ada.'",eff:{friend:7,cash:-300,stats:{kebahagiaan:4,reputasi:2}}},
   {label:"Datang sekejap je",outcome:"Kau singgah, makan, bergambar, balik. {friend} faham, tapi nampak dia harap kau stay lama sikit.",eff:{friend:2,cash:-150,stats:{kebahagiaan:2}}},
   {label:"Tak dapat datang",outcome:"Kau hantar mesej minta maaf. {friend} balas 'takpe' — tapi kau tahu dia terasa.",eff:{friend:-7,stats:{kebahagiaan:-2}}}]},
 {id:"bila-kahwin",min:25,max:40,cat:"Keluarga",title:"Soalan Wajib Raya",needParent:true,repeatable:true,
  text:"Raya tahun ni, {parent} tanya sambil hidang rendang: 'Bila nak kahwin? Kawan-kawan kau semua dah…' Soalan wajib, setiap tahun tanpa gagal.",
  choices:[
   {label:"Jawab santai, gelak sama",outcome:"Kau jawab dengan lawak. {parent} gelak juga akhirnya. Soalan tu akan datang lagi tahun depan, confirm.",eff:{parent:3,stats:{kebahagiaan:2}}},
   {label:"Cakap terus terang rancangan kau",outcome:"Kau cerita rancangan kewangan dan hidup kau. {parent} diam, lepas tu angguk. 'Faham.'",eff:{parent:5,stats:{disiplin:2,reputasi:1}}},
   {label:"Merajuk, masuk bilik",outcome:"Suasana jadi tegang. Rendang pun rasa tak sedap lepas tu.",eff:{parent:-5,stats:{kebahagiaan:-4}}}]},
 {id:"skim-pelaburan",min:21,max:59,cat:"Kewangan",title:"Skim Pelaburan Mencurigakan",repeatable:true,minCash:3000,
  text:"Kenalan lama mesej: 'Pelaburan ni pulangan 10% sebulan, dijamin. Ramai dah masuk.' Gambar kereta mewah bersusun dalam group WhatsApp. Simpanan kau memang ada — sebab tu dia mesej.",
  choices:[
   {label:"Semak dulu, nampak meragukan — tolak",outcome:"Kau semak dan memang tak ada lesen. Beberapa bulan kemudian group tu senyap. Kau lega.",eff:{stats:{kepintaran:2,disiplin:3,reputasi:1}}},
   {label:"Masuk RM2,000, cuba nasib",outcome:"Bulan pertama dapat 'pulangan'. Bulan ketiga, nombor tu dah tak aktif. Duit lebur.",eff:{cash:-2000,stats:{kebahagiaan:-5,disiplin:-1},flags:{pernah_kena_skim:true}}},
   {label:"Ajak {friend} masuk sama",outcome:"Korang berdua masuk. Bila skim tu runtuh, korang saling menyalahkan berminggu-minggu.",eff:{cash:-2000,friend:-8,stats:{kebahagiaan:-5}}}]},
 {id:"pengangkutan",min:18,max:59,cat:"Kejadian",title:"Pengangkutan Tergendala",needWorking:true,repeatable:true,
  text:"Pagi ni bas yang kau naik ke tempat kerja rosak di tengah jalan. Bos dah mesej tanya kau di mana.",
  choices:[
   {label:"Ambil e-hailing, sampai tepat masa",outcome:"Mahal sikit pagi ni, tapi kau sampai dan bos nampak usaha kau.",eff:{cash:-60,stats:{reputasi:2,disiplin:1}}},
   {label:"Tunggu, sampai lewat",outcome:"Kau sampai lewat sejam. Bos tegur, tapi faham bila tengok berita trafik.",eff:{stats:{reputasi:-2,kebahagiaan:-1}}},
   {label:"Minta {friend} hantarkan",outcome:"{friend} datang ambil kau. Jimat masa, kau belanja dia sarapan.",eff:{cash:-25,friend:4,stats:{kebahagiaan:1}}}]},
 {id:"telefon-rosak",min:16,max:70,cat:"Kejadian",title:"Telefon Rosak",repeatable:true,
  text:"Telefon jatuh, skrin retak seribu. Kedai kata baiki skrin ada kosnya; telefon baharu lagi mahal.",
  choices:[
   {label:"Baiki skrin",outcome:"Skrin baharu, telefon macam asal. Dompet ringan sikit.",eff:{cash:-350,stats:{kebahagiaan:1}}},
   {label:"Pakai je skrin retak tu",outcome:"Kau pakai juga. Retak tu jadi corak peribadi. Jimat!",eff:{stats:{disiplin:2,penampilan:-1}}},
   {label:"Beli telefon baharu",outcome:"Telefon baharu memang sedap pakai. Kad kredit pun tersenyum pahit.",eff:{cash:-1200,stats:{kebahagiaan:4,penampilan:1}}}]},
 {id:"sewa-naik",min:23,max:59,cat:"Kewangan",title:"Sewa Naik",needRenting:true,repeatable:true,
  text:"Tuan rumah mesej: sewa naik RM200 sebulan mulai bulan depan. Kawasan ni dekat tempat kerja dan kedai makan sedap-sedap pula tu.",
  choices:[
   {label:"Terima, potong belanja lain",outcome:"Kau kekal di situ. Belanja kopi dan makan luar kena kawal sikit.",eff:{cash:-2400,stats:{disiplin:2,kebahagiaan:-1}}},
   {label:"Pindah tempat lebih murah",outcome:"Pindah memang penat, tapi sewa jimat. Kawasan baharu pun okay sebenarnya.",eff:{cash:-800,stats:{kebahagiaan:1,kesihatan:-1}}},
   {label:"Runding dengan tuan rumah",outcome:"Kau runding elok-elok, janji bayar tepat masa. Tuan rumah setuju naik separuh je.",eff:{cash:-1200,stats:{reputasi:2,kepintaran:1}}},
   {label:"Minta tangguh, bayar ansuran",outcome:"Kau minta tangguh dan bayar ansuran sikit-sikit. Tuan rumah tak berapa puas hati, tapi kau tak terus tersepit.",eff:{stats:{reputasi:-2,kebahagiaan:-2,disiplin:1}}}]},
 {id:"tolong-ibu-bapa-duit",min:21,max:65,cat:"Keluarga",title:"Ibu Bapa Perlukan Bantuan",needParent:true,repeatable:true,minCash:1500,
  text:"{parent} telefon, suara perlahan: bumbung rumah bocor dan air menitis masuk bilik. Dia kata 'kalau susah, tak payah' — tapi kau tahu dia perlukan, dan kau memang ada simpanan sikit.",
  choices:[
   {label:"Hantar RM2,500, jangan banyak soal",outcome:"Kau hantar duit hari tu juga. {parent} senyap lama di telefon. 'Terima kasih, nak.'",eff:{cash:-2500,parent:7,stats:{reputasi:3,kebahagiaan:3},flags:{anak_berbakti:true}}},
   {label:"Hantar RM1,200, janji tambah nanti",outcome:"Kau hantar mana mampu. {parent} faham keadaan kau.",eff:{cash:-1200,parent:4,stats:{kebahagiaan:1}}},
   {label:"Kata tengah sempit bulan ni",outcome:"Kau kata tengah sempit. Lepas letak telefon, rasa bersalah tu tak hilang-hilang.",eff:{parent:-3,stats:{kebahagiaan:-4}}}]},
 {id:"kursus-naik",min:21,max:59,cat:"Kerja",title:"Kursus Kemahiran Berbayar",needWorking:true,minCash:1000,repeatable:true,repeatCooldown:4,
  text:"Ada kursus sijil profesional yang sesuai dengan kerja kau sekarang. Yuran agak keras, kelas hujung minggu pula tu.",
  choices:[
   {label:"Daftar, labur untuk diri",sub:"Yuran RM3,500",
    outcome:"Tiga bulan hujung minggu terbakar, tapi sijil tu buka pintu baharu di tempat kerja.",eff:{cash:-3500,stats:{kepintaran:4,reputasi:3,disiplin:2},salaryMult:1.06}},
   {label:"Belajar sendiri online percuma",outcome:"Kau belajar sendiri perlahan-lahan. Lambat sikit, tapi ilmu tu masuk juga.",eff:{stats:{kepintaran:2,disiplin:2}}},
   {label:"Skip dulu",outcome:"Kau skip. Hujung minggu kau memang tenang tahun ni.",eff:{stats:{kebahagiaan:2,kesihatan:1}}}]},
 {id:"dating",min:18,max:42,cat:"Sosial",title:"Dikenalkan Seseorang",repeatable:true,repeatCooldown:3,
  text:"Keluarga kenalkan kau dengan seseorang yang 'baik budaknya, kerja tetap'. Kopi pertama dijadualkan Sabtu ni. Ini perkenalan je — bukan terus jadi pasangan tetap.",
  choices:[
   {label:"Pergi, jadi diri sendiri",outcome:"Borak santai, gelak pun ada. Tak tahu ke mana arahnya, tapi petang tu menyenangkan.",eff:{stats:{kebahagiaan:5,penampilan:1},cash:-80}},
   {label:"Pergi, tapi terlalu cuba impress",outcome:"Kau bercakap pasal kerja tanpa henti. Dia senyum sopan. Kau tahu sendiri silapnya di mana.",eff:{stats:{kebahagiaan:-2,reputasi:-1},cash:-120}},
   {label:"Tolak baik-baik",outcome:"Kau tolak dengan sopan. Keluarga mengeluh sikit, tapi hormat keputusan kau.",eff:{parent:-1,stats:{disiplin:1,kebahagiaan:1}}}]},
 {id:"naik-pangkat",min:24,max:59,cat:"Kerja",title:"Peluang Naik Pangkat",needWorking:true,needExp:3,repeatable:true,repeatCooldown:6,
  text:"Jawatan penyelia kosong. Bos kata nama kau dalam senarai pendek — pengalaman kau dah cukup bertahun-tahun. Tapi tanggungjawab dan tekanan memang naik sekali.",
  choices:[
   {label:"Sambar peluang",outcome:"Kau dapat jawatan tu. Gaji naik, mesyuarat pun naik. Rasa berbaloi juga.",eff:{salaryMult:1.18,stats:{reputasi:5,disiplin:2,kebahagiaan:2,kesihatan:-1},flags:{pernah_naik_pangkat:true}}},
   {label:"Kekal jawatan sekarang",outcome:"Kau pilih ketenangan. Rakan sekerja yang naik tu nampak penat betul.",eff:{stats:{kebahagiaan:3,kesihatan:2}}}]},
 {id:"deposit-rumah",min:25,max:55,cat:"Kewangan",title:"Tekanan Deposit Rumah",needWorking:true,minCash:8000,repeatable:true,repeatCooldown:2,
  text:"Rumah yang kau idamkan di {state} perlukan deposit sekitar RM15,000. Simpanan kau dah menghampiri jumlah tu — sebab tu peristiwa ni muncul.",
  choices:[
   {label:"Kumpul lagi setahun dua",outcome:"Kau tangguh dan simpan agresif. Disiplin kewangan kau memang naik level.",eff:{stats:{disiplin:4,kebahagiaan:-1},flags:{simpan_deposit:true}}},
   {label:"Keluarkan RM15,000 deposit, beli juga",outcome:"Kunci rumah pertama di tangan. Akaun nipis, tapi tidur dalam rumah sendiri lain rasanya.",eff:{cash:-15000,stats:{kebahagiaan:6,reputasi:3},flags:{ada_rumah:true}}},
   {label:"Sewa dulu, simpan bezanya",outcome:"Kau sewa dan simpan bezanya sikit demi sikit dari gaji. Keputusan tak glamor, tapi nombornya masuk akal.",eff:{stats:{kepintaran:2,disiplin:2}}}]},
 {id:"sakit",min:18,max:85,cat:"Kesihatan",title:"Badan Bagi Amaran",repeatable:true,
  text:"Doktor tengok keputusan pemeriksaan dan kata: 'Kena jaga sikit ni. Tidur, makan, bergerak.' Nada dia santai, tapi maksudnya jelas.",
  choices:[
   {label:"Ubah gaya hidup betul-betul",outcome:"Kau ubah makan dan mula bergerak. Tiga bulan kemudian badan rasa lain.",eff:{stats:{kesihatan:6,disiplin:3,penampilan:2},cash:-500}},
   {label:"Ubah sikit-sikit",outcome:"Kurang manis, jalan lebih. Perlahan, tapi ada perubahan.",eff:{stats:{kesihatan:3,disiplin:1}}},
   {label:"'Nanti la' — tangguh",outcome:"Kau tangguh. Badan simpan nota tentang keputusan ni.",eff:{stats:{kesihatan:-4,kebahagiaan:1}}}]},
 {id:"kemalangan",min:13,max:80,cat:"Kesihatan",title:"Kemalangan Kecil",repeatable:true,
  text:"Dalam perjalanan di {state}, kau terlibat kemalangan kecil. Badan lebam, barang rosak sikit. Orang sekeliling tolong tenangkan keadaan.",
  choices:[
   {label:"Pergi klinik, rehat betul-betul",outcome:"Doktor kata tiada yang serius. Kau rehat beberapa hari dan badan pulih perlahan-lahan.",eff:{cash:-250,stats:{kesihatan:-3,kebahagiaan:-2,disiplin:1}}},
   {label:"Balut sendiri, teruskan hidup",outcome:"Kau tahan sakit dan teruskan. Lebam tu lama juga nak hilang.",eff:{stats:{kesihatan:-6,kebahagiaan:-2}}},
   {label:"Minta {friend} temankan ke klinik",outcome:"{friend} datang temankan dan tolong uruskan apa yang patut. Nasib baik ada kawan.",eff:{cash:-150,friend:5,stats:{kesihatan:-2,kebahagiaan:1}}}]},
 {id:"dibuang-kerja",min:20,max:58,cat:"Kerja",title:"Syarikat Buat Pengecilan",needWorking:true,repeatable:true,
  text:"Pengurusan umumkan pengecilan. Nama kau dalam senarai yang diberhentikan dengan pampasan kecil. Bos kata ini bukan pasal prestasi kau.",
  choices:[
   {label:"Terima pampasan, cari kerja baharu",outcome:"Kau terima pampasan dan mula cari kerja ikut kelayakan kau. Aktiviti Cari Kerja bantu peluang tawaran.",eff:{job:null,status:"Mencari kerja",cash:3000,stats:{kebahagiaan:-5,disiplin:2},financeMode:"cari"}},
   {label:"Buat gig dahulu sambil fikir",outcome:"Kau buat kerja sambilan dahulu. Pendapatan gig ada, cuma tak tetap.",eff:{job:null,status:"Kerja sambilan / gig",cash:2000,stats:{kebahagiaan:-3},financeMode:"gig"}}]},
 {id:"jiran-kenduri-kanak",min:8,max:12,cat:"Komuniti",title:"Kenduri Jiran",repeatable:true,needParent:true,
  text:"Jiran satu lorong buat kenduri di {state}. Bau masakan sampai ke rumah kau, dan {parent} ajak kau ikut pergi makan sama-sama.",
  choices:[
   {label:"Ikut {parent} pergi makan dan main",outcome:"Kau ikut {parent} pergi kenduri jiran satu lorong. Lepas makan, kau main dengan budak-budak lorong sampai {parent} panggil balik.",eff:{parent:3,stats:{kebahagiaan:4,reputasi:1}}},
   {label:"Tolong susun kerusi plastik",outcome:"Di kenduri jiran satu lorong, kau tolong {parent} susun kerusi plastik dan angkat pinggan ringan. Tuan rumah puji kau rajin, lepas tu kau makan sampai kenyang.",eff:{parent:2,stats:{kebahagiaan:3,reputasi:3,disiplin:2}}},
   {label:"Duduk rumah siapkan kerja sekolah",outcome:"Kau duduk rumah siapkan kerja sekolah masa {parent} pergi kenduri jiran satu lorong. Baliknya {parent} bawa sebekas lauk kenduri untuk kau.",eff:{stats:{disiplin:3,kepintaran:2,kebahagiaan:1}}}]},
 {id:"jiran-kenduri",min:13,max:85,cat:"Komuniti",title:"Kenduri Jiran",repeatable:true,
  text:"Jiran satu lorong buat kenduri di {state}. Bau masakan sampai ke rumah kau, dan nama kau disebut supaya datang tolong angkat kerusi.",
  choices:[
   {label:"Pergi tolong dan makan sama",outcome:"Di kenduri jiran satu lorong, kau tolong angkat kerusi, lepas tu makan semeja dengan jiran yang selama ni cuma lambai dari jauh.",eff:{stats:{kebahagiaan:4,reputasi:3}}},
   {label:"Singgah sekejap, bawa buah tangan",outcome:"Kau singgah kenduri jiran satu lorong, ucap tahniah pada tuan rumah dan borak sikit. Jiran tu nampak gembira kau datang.",eff:{stats:{kebahagiaan:2,reputasi:1},cash:-40}},
   {label:"Tak pergi, penat",outcome:"Kau tak pergi kenduri jiran satu lorong, rehat di rumah dengar bunyi kenduri dari jauh. Esok jiran hantar sebekas lauk ke pintu.",eff:{stats:{kesihatan:2,kebahagiaan:1}}}]},
 {id:"hujan-lebat",min:5,max:70,cat:"Alam",title:"Hujan Lebat Petang",repeatable:true,
  text:"Hujan turun lebat tiba-tiba di {state}, jalan mula bertakung air. Rancangan petang ni memang kena ubah.",
  choices:[
   {label:"Tolong jiran alih barang",outcome:"Kau basah kuyup tolong jiran alih barang dari tempat bertakung. Penat, tapi hati penuh.",eff:{stats:{reputasi:3,kebahagiaan:3,kesihatan:-1}}},
   {label:"Duduk rumah, buat minuman panas",outcome:"Kau dengar bunyi hujan atas bumbung sambil minum panas. Petang yang perlahan dan baik.",eff:{stats:{kebahagiaan:3,kesihatan:1}}},
   {label:"Redah juga, ada urusan",outcome:"Kau redah hujan dan sampai juga, basah separuh badan. Esoknya hidung mula berair.",eff:{stats:{disiplin:2,kesihatan:-2}}}]},
 {id:"kucing-jalanan",min:6,max:80,cat:"Alam",title:"Kucing Ikut Balik",repeatable:true,
  text:"Seekor kucing jalanan ikut kau sampai depan rumah dan duduk pandang kau macam dah kenal lama.",
  choices:[
   {label:"Bagi makan, biar dia lepak luar",outcome:"Kucing jalanan tu makan, lepas tu tidur di porch macam rumah sendiri. Sejak tu dia tunggu kau tiap petang.",eff:{stats:{kebahagiaan:4},flags:{kucing_porch:true}}},
   {label:"Ambil bela betul-betul",outcome:"Kau ambil bela kucing jalanan tu, bawa periksa dan bagi nama. Rumah terasa lebih hidup dengan bunyi loceng kecil dia.",eff:{stats:{kebahagiaan:5,reputasi:1},cash:-150,flags:{ada_kucing:true}}},
   {label:"Halau baik-baik",outcome:"Kau halau kucing jalanan tu perlahan. Dia pergi, tapi esok dia ada lagi di tempat sama pandang kau.",eff:{stats:{kebahagiaan:-1}}}]},
 {id:"cikgu-tegur",min:8,max:17,cat:"Sekolah",title:"Kena Tegur Cikgu",needSchool:true,repeatable:true,
  text:"Cikgu tegur kau depan kelas sebab kerja rumah tak siap. Muka panas, kawan sebelah buat-buat tak dengar.",
  choices:[
   {label:"Minta maaf, siapkan kerja",outcome:"Kau minta maaf dan siapkan kerja petang tu. Cikgu angguk — teguran tu sebenarnya sebab dia ambil peduli.",eff:{stats:{disiplin:3,kepintaran:2,reputasi:1}}},
   {label:"Diam, simpan rasa malu",outcome:"Kau diam sampai habis kelas. Rasa malu tu buat kau lebih berhati-hati minggu depan.",eff:{stats:{kebahagiaan:-2,disiplin:1}}},
   {label:"Jawab balik",outcome:"Kau jawab balik dan kelas jadi senyap. Lepas tu kau kena jumpa cikgu di bilik guru.",eff:{stats:{reputasi:-3,disiplin:-2}}}]},
 {id:"kawan-lama-mesej",min:20,max:75,cat:"Persahabatan",title:"Kawan Lama Mesej",repeatable:true,
  text:"Nombor lama muncul dalam telefon: kawan zaman sekolah yang dah bertahun tak borak. 'Wei, apa khabar? Lama gila tak jumpa.'",
  choices:[
   {label:"Balas dan ajak jumpa",outcome:"Korang jumpa dan borak macam masa tak pernah berlalu. Ada kawan yang memang tak perlukan penyelenggaraan.",eff:{stats:{kebahagiaan:5},cash:-50}},
   {label:"Balas mesra, borak dalam telefon",outcome:"Borak panjang dalam telefon pasal hidup masing-masing. Kau senyum sorang-sorang lepas tu.",eff:{stats:{kebahagiaan:3}}},
   {label:"Baca, tak balas",outcome:"Kau baca dan tangguh balas sampai terlupa. Seminggu kemudian rasa bersalah sikit.",eff:{stats:{kebahagiaan:-2}}}]},
 {id:"rakan-sekerja-susah",min:19,max:59,cat:"Kerja",title:"Rakan Sekerja Tengah Susah",needWorking:true,repeatable:true,
  text:"Rakan sekerja yang selalu ceria tiba-tiba senyap beberapa hari. Masa rehat dia duduk sorang, makanan tak disentuh.",
  choices:[
   {label:"Duduk sebelah, tanya khabar",outcome:"Dia cerita sikit-sikit. Kau tak selesaikan masalah dia, tapi dia kata terima kasih sebab perasan.",eff:{stats:{reputasi:3,kebahagiaan:2}}},
   {label:"Tolong cover kerja dia sikit",outcome:"Kau tolong siapkan sebahagian kerja dia tanpa banyak soal. Dia ingat jasa tu lama.",eff:{stats:{reputasi:4,kesihatan:-1,disiplin:1}}},
   {label:"Biar, itu hal peribadi dia",outcome:"Kau hormat ruang dia. Beberapa minggu kemudian dia nampak okay semula.",eff:{stats:{disiplin:1}}}]},
 {id:"bos-puji",min:19,max:59,cat:"Kerja",title:"Kerja Kau Diperasan",needWorking:true,repeatable:true,
  text:"Dalam mesyuarat, bos sebut nama kau dan kata kerja kau minggu lepas menyelamatkan banyak benda. Semua orang pandang kau.",
  choices:[
   {label:"Ucap terima kasih, kongsi kredit",outcome:"Kau sebut nama rakan yang tolong juga. Orang hormat cara kau bawa kejayaan tu.",eff:{stats:{reputasi:4,kebahagiaan:3}}},
   {label:"Senyum malu, diam je",outcome:"Kau senyum dan tunduk. Dalam hati, ayat bos tu kau ulang banyak kali hari tu.",eff:{stats:{kebahagiaan:4,reputasi:1}}},
   {label:"Minta tanggungjawab lebih besar",outcome:"Kau ambil peluang minta projek lebih besar. Bos nampak teruja dengan keberanian kau.",eff:{stats:{reputasi:3,disiplin:2,kesihatan:-1}}}]},
 {id:"gambar-lama",min:18,max:90,cat:"Ingatan",title:"Gambar Lama Terjumpa",repeatable:true,
  text:"Masa kemas barang, kau terjumpa gambar lama — muka-muka muda, tempat yang dah berubah, dan kau versi dulu tersenyum lebar.",
  choices:[
   {label:"Hantar gambar tu ke orang dalam gambar",outcome:"Group chat tiba-tiba hidup dengan cerita lama. Semua orang gelak pasal gaya rambut zaman tu.",eff:{stats:{kebahagiaan:5}}},
   {label:"Simpan elok-elok, tengok lama",outcome:"Kau duduk lama tengok gambar tu. Rindu, tapi syukur benda tu pernah berlaku.",eff:{stats:{kebahagiaan:3}}},
   {label:"Buang, tak nak ingat",outcome:"Kau buang gambar tu. Malamnya kau fikir balik — mungkin ada benda yang tak patut dibuang.",eff:{stats:{kebahagiaan:-2}}}]},
 {id:"anak-soalan",min:24,max:60,cat:"Anak",title:"Soalan Anak",needChild:true,repeatable:true,
  text:"Anak kau tanya tiba-tiba masa makan: kenapa langit biru? Semua orang berhenti kunyah.",
  choices:[
   {label:"Jawab jujur ikut umur dia",outcome:"Kau jawab perlahan dan jujur. Dia angguk macam faham, lepas tu tanya soalan lagi susah.",eff:{stats:{kebahagiaan:4,kepintaran:1}}},
   {label:"Ajak cari jawapan sama-sama",outcome:"Korang cari jawapan sama-sama dan belajar benda baharu berdua. Masa macam ni yang dia akan ingat.",eff:{stats:{kebahagiaan:4,kepintaran:2}}},
   {label:"Tukar topik",outcome:"Kau tukar topik. Dia perasan, tapi makan juga. Soalan tu akan datang lagi nanti.",eff:{stats:{kebahagiaan:-1}}}]},
 {id:"pasangan-penat",min:23,max:75,cat:"Cinta",title:"Pasangan Nampak Penat",needSpouse:true,repeatable:true,
  text:"Pasangan kau balik dengan muka penat yang dia cuba sorok. Dia kata 'okay je' dengan nada yang jelas tak okay.",
  choices:[
   {label:"Ambil alih kerja rumah malam ni",outcome:"Kau masak, kemas, dan suruh dia rehat. Dia tertidur di sofa dengan muka lega.",eff:{stats:{kebahagiaan:3,reputasi:2,kesihatan:-1}}},
   {label:"Ajak borak betul-betul",outcome:"Borak tu mula kekok, lepas tu jujur. Korang tidur dengan rasa lebih dekat.",eff:{stats:{kebahagiaan:4}}},
   {label:"Biar dia rehat sendiri",outcome:"Kau bagi ruang. Esok pagi dia ucap terima kasih sebab tak paksa dia bercakap.",eff:{stats:{kebahagiaan:1,disiplin:1}}}]},
 {id:"pasar-malam",min:7,max:75,cat:"Budaya",title:"Pasar Malam",repeatable:true,
  text:"Pasar malam di {state} meriah malam ni — bau makanan bakar, lampu terang, orang lalu-lalang bawa beg plastik penuh.",
  choices:[
   {label:"Pergi jalan-jalan dan makan",outcome:"Kau makan benda kegemaran sambil jalan. Perut penuh, hati pun penuh.",eff:{stats:{kebahagiaan:4},cash:-60}},
   {label:"Pergi dengan kawan",outcome:"Kau dan kawan kongsi makanan dan gelak pasal benda kecil. Malam biasa yang jadi kenangan.",eff:{friend:5,stats:{kebahagiaan:4},cash:-50}},
   {label:"Duduk rumah je",outcome:"Kau rehat di rumah. Bau pasar malam sampai juga ke tingkap, buat kau lapar sikit.",eff:{stats:{kesihatan:1}}}]},
 {id:"takut-gelap",min:4,max:10,cat:"Kanak-kanak",title:"Takut Gelap",needParent:true,
  text:"Elektrik terputus malam ni dan rumah jadi gelap betul. Bunyi kipas berhenti, semua orang senyap sekejap.",
  choices:[
   {label:"Duduk dekat {parent}",outcome:"Kau duduk rapat dengan {parent} sambil dengar cerita dalam gelap. Takut tu perlahan-lahan hilang.",eff:{parent:5,stats:{kebahagiaan:2}}},
   {label:"Beranikan diri pegang lampu suluh",outcome:"Kau jadi 'penjaga lampu' rumah malam tu. Rasa berani dan penting sangat.",eff:{stats:{disiplin:2,kebahagiaan:3,reputasi:1}}}]},
 {id:"balik-kampung",min:10,max:80,cat:"Keluarga",title:"Balik Kampung",repeatable:true,
  text:"Ada peluang balik kampung hujung minggu ni. Perjalanan jauh sikit, tapi muka-muka di sana dah lama tak jumpa.",
  choices:[
   {label:"Balik, luang masa betul-betul",outcome:"Kau makan masakan rumah, dengar cerita lama, dan tidur dengan bunyi kampung. Balik bandar dengan hati penuh.",eff:{parent:4,stats:{kebahagiaan:5,kesihatan:1},cash:-120}},
   {label:"Balik sekejap je",outcome:"Singgah sekejap pun cukup untuk jumpa saudara-mara dan makan sekali. Mereka faham kau sibuk.",eff:{parent:2,stats:{kebahagiaan:2},cash:-80}},
   {label:"Tangguh lagi",outcome:"Kau tangguh lagi. Dalam telefon suara di sana kata 'tak apa', tapi kau dengar nada rindu dia.",eff:{parent:-2,stats:{kebahagiaan:-2}}}]},
 {id:"reunion",min:28,max:60,cat:"Sosial",title:"Reunion Sekolah",needFriend:true,
  text:"Group WhatsApp sekolah lama tiba-tiba aktif: reunion di {state}. Ada yang dah berjaya besar, ada yang senyap je dalam group.",
  choices:[
   {label:"Pergi, jumpa semua",outcome:"Malam tu penuh cerita lama. {friend} pun ada — korang gelak sampai perut sakit.",eff:{friend:5,stats:{kebahagiaan:5,reputasi:2},cash:-150}},
   {label:"Tak pergi, tengok gambar je",outcome:"Kau tengok gambar dari rumah. Seronok juga, tapi ada rasa tertinggal.",eff:{stats:{kebahagiaan:-1}}}]},
];

/* ===== Event lesen & milestone umur =====
   Kelayakan dan teks disemak semula pada masa popup hendak dipapar,
   bukan masa ia dijana/dijadualkan. Popup lama dalam simpanan yang
   sudah tidak layak dibuang senyap; yang masih layak ditulis semula
   ikut umur semasa (cth umur 28 tidak lagi disebut "cukup 16"). */
type LicenseKind = "lesen-motor"|"lesen-kereta";
const LICENSE_META:Record<LicenseKind,{minAge:number;maxAge:number;cost:number;
  title:string;short:string;ownFlag:string;declineFlag:string;deferFlag:string}> = {
  "lesen-motor":{minAge:16,maxAge:45,cost:650,title:"Lesen Motor (B2)",short:"motor",
    ownFlag:"lesen_motor",declineFlag:"lesen_motor_tak_perlu",deferFlag:"lesen_motor_tangguh_umur"},
  "lesen-kereta":{minAge:17,maxAge:55,cost:1300,title:"Lesen Kereta (D)",short:"kereta",
    ownFlag:"lesen_kereta",declineFlag:"lesen_kereta_tak_perlu",deferFlag:"lesen_kereta_tangguh_umur"},
};
function hasLicense(g:Game, kind:LicenseKind):boolean {
  if (kind==="lesen-motor")
    return !!(g.flags.lesen_motor||g.flags.lesen_b||g.flags.lesen_b_penuh||g.flags.lesen_motor_b);
  return !!(g.flags.lesen_kereta||g.flags.lesen_d);
}
function licenseTransportNeed(g:Game, kind:LicenseKind):string|null {
  if (g.flags.ada_motor||g.flags.ada_kereta) return null;
  if (kind==="lesen-motor"&&hasLicense(g,"lesen-kereta")) return null;
  if (g.job&&!g.retired)
    return `Kerja kau di ${g.state} buat kau selalu bergantung pada bas dan tumpang orang untuk pergi balik.`;
  if (g.studying) return "Pergi balik tempat belajar pun selalu kena tumpang orang.";
  return null;
}
/* Tawaran popup: tahun pertama layak (16–17 motor / 17 kereta),
   sekali lagi sekitar 18 jika ditangguh, lepas itu hanya bila ada
   keperluan pengangkutan dan sekurang-kurangnya 5 tahun sejak
   tawaran/tangguhan dewasa terakhir. "Tak perlu" hentikan terus;
   pemain masih boleh buka sendiri dari panel Aset. */
function licenseOfferEligible(g:Game, kind:LicenseKind):boolean {
  const m=LICENSE_META[kind];
  if (g.dead||hasLicense(g,kind)||g.flags[m.declineFlag]) return false;
  if (g.age<m.minAge||g.age>m.maxAge) return false;
  const last=g.lastSeen?.[kind];
  const deferred=Number(g.flags[m.deferFlag]||0)||undefined;
  if (g.age<18) return last===undefined;
  if (g.age<=19) return true; /* tawaran sekitar 18 (cooldown semak jarak) */
  const need=licenseTransportNeed(g,kind);
  if (!need) return false;
  const lastOffer=Math.max(last??0,deferred??0);
  if (!lastOffer) return true; /* belum pernah ditawar, ada keperluan semasa */
  return g.age-lastOffer>=5;
}
function licenseGuardian(g:Game):string {
  if (g.mother?.alive&&g.father?.alive) return "Mak dan Ayah";
  if (g.mother?.alive) return "Mak";
  if (g.father?.alive) return "Ayah";
  return guardianLabel(g);
}
/* Siapa bayar bawah 18 ikut kewangan keluarga: T20 penjaga tanggung
   penuh, M40 separuh, B40 (atau tiada penjaga) duit pemain sendiri. */
function licensePlayerPay(g:Game, cost:number):{pay:number;note:string} {
  if (g.age>=18) return {pay:cost,note:""};
  const guardian=licenseGuardian(g);
  const hasGuardian=!!(g.mother?.alive||g.father?.alive);
  if (hasGuardian&&g.family==="T20")
    return {pay:0,note:`${guardian} setuju tanggung yuran ${rm(cost)} tu`};
  if (hasGuardian&&g.family==="M40")
    return {pay:Math.round(cost/2),
      note:`yuran ${rm(cost)} tu ${guardian} tanggung separuh, separuh lagi duit kau`};
  return {pay:cost,note:`yuran ${rm(cost)} tu kena guna duit simpanan kau sendiri`};
}
function licenseEvent(g:Game, kind:LicenseKind):PendingEvent {
  const m=LICENSE_META[kind];
  const {pay,note}=licensePlayerPay(g,m.cost);
  const affordable=g.cash>=pay;
  const need=g.age>=18?licenseTransportNeed(g,kind):null;
  let text:string;
  if (g.age<m.minAge+1&&g.age<18)
    text=`Umur kau baru cukup ${m.minAge} tahun ni — dah layak ambil lesen ${m.short}${kind==="lesen-motor"?" B2":" kelas D"}. ${capFirst(note)}, dan izin ${licenseGuardian(g)} memang wajib sebab kau bawah 18.`;
  else if (g.age<18)
    text=`Kau dah ${g.age} tahun dan masih belum ada lesen ${m.short}${kind==="lesen-motor"?" B2":" kelas D"}. Kalau nak ambil sekarang, izin ${licenseGuardian(g)} masih wajib sebab kau bawah 18 — dan ${note}.`;
  else
    text=`Kau dah ${g.age} tahun dan masih belum ada lesen ${m.short}. Kalau nak senang bergerak sendiri, ${kind==="lesen-motor"?"B2":"lesen kereta kelas D"} masih boleh diambil sekarang.${need?` ${need}`:""}`;
  const choices:Choice[]=[];
  if (affordable) choices.push({
    label:`Daftar lesen ${m.short}`,
    sub:pay===0?`Yuran ${rm(m.cost)} ditanggung ${licenseGuardian(g)} · ujian JPJ`
      :pay<m.cost?`Bahagian kau ${rm(pay)} daripada ${rm(m.cost)} · ujian JPJ`
      :`Kos lebih kurang ${rm(m.cost)} · ujian JPJ`,
    outcome:kind==="lesen-motor"
      ?"Lulus ujian motor! Rasa bebas lain macam bila pegang lesen sendiri."
      :"Lulus sekali ambil! Sekarang kau boleh pandu kereta secara sah.",
    eff:{...(pay>0?{cash:-pay}:{}),stats:{disiplin:3,kebahagiaan:4,reputasi:1},
      flags:{[m.ownFlag]:true,[m.declineFlag]:false}}});
  choices.push(affordable
    ? {label:"Belum nak ambil lagi",
       outcome:"Kau tangguh dulu. Pengangkutan awam dan tumpang orang dulu buat masa ni.",
       eff:{stats:{disiplin:1,kebahagiaan:-1},flags:{[m.deferFlag]:g.age}}}
    : {label:"Tangguh dulu, kumpul duit",
       outcome:`Duit kau belum cukup untuk yuran tu. Kau kumpul dulu sikit-sikit — lesen ${m.short} boleh diambil kemudian.`,
       eff:{stats:{disiplin:2,kebahagiaan:-1},flags:{[m.deferFlag]:g.age}}});
  if (g.age>=18) choices.push({
    label:`Tak perlu lesen ${m.short}`,
    outcome:`Kau putuskan memang tak perlu lesen ${m.short}. Hidup kau jalan elok tanpa dia — kalau berubah fikiran, pilihan ni ada dalam panel Aset.`,
    eff:{stats:{disiplin:1,kebahagiaan:1},
      flags:{[m.declineFlag]:true,[m.deferFlag]:g.age}}});
  else if (!affordable) choices.push({
    label:"Belum nak ambil lagi",
    outcome:"Kau belum nak ambil lagi. Fikir kemudian bila duit dan masa lebih sesuai.",
    eff:{stats:{disiplin:1},flags:{[m.deferFlag]:g.age}}});
  const frame=milestoneFrame(g,"lesen",g.age<18?[
    {id:"kawan-daftar",text:`Kawan-kawan sebaya kau dah mula daftar sekolah memandu seorang demi seorang.`},
    {id:"bas-lambat",text:`Bas pagi ni lambat lagi, dan kau sampai sekolah berpeluh. Dalam bas tu juga kau terfikir pasal lesen ${m.short}.`},
    {id:"nampak-sekolah-memandu",text:`Lalu depan sekolah memandu dekat rumah, kau tengok orang berlatih masuk petak parking perlahan-lahan.`},
    {id:"penjaga-cadang",text:`${licenseGuardian(g)} yang mula sebut pasal lesen ${m.short} masa makan malam — katanya elok ambil masa muda-muda ni.`},
  ]:[
    {id:"tumpang-orang",text:`Minggu ni dah tiga kali kau tumpang orang pergi urusan sendiri. Segan tu makin lama makin terasa.`},
    {id:"kawan-ajak-jalan",text:`Kawan ajak jalan jauh hujung minggu, tapi yang memandu selalunya dia seorang. Kau duduk sebelah je tiap kali.`},
    {id:"iklan-sekolah-memandu",text:`Iklan sekolah memandu lalu dalam telefon kau berkali-kali minggu ni. Kali ni kau berhenti tengok betul-betul.`},
    ...(g.job?[{id:"kerja-jauh",text:`Kerja kau sekarang buat kau selalu kena bergerak sendiri, dan bergantung pada bas dah mula ganggu jadual.`}]:[]),
    {id:"pindah-kawasan",text:`Kawasan rumah kau ni basnya jarang lalu. Nak pergi kedai pun kena rancang awal-awal.`},
  ]);
  return {id:kind,category:"Kejadian",title:m.title,text:`${frame.text} ${text}`,choices};
}
/* Pemain buka sendiri dari Aset — langkau kekerapan tawaran popup,
   tetapi lesen yang sudah ada / bawah umur tetap tidak ditawarkan. */
function openLicenseEvent(prev:Game, kind:LicenseKind):Game {
  if (prev.pending||prev.dead||hasLicense(prev,kind)
      ||prev.age<LICENSE_META[kind].minAge) return prev;
  const g=clone(prev);
  g.pending=normalizePending(g,licenseEvent(g,kind));
  if (!g.seen.includes(kind)) g.seen.push(kind);
  g.lastSeen[kind]=g.age;
  return g;
}
/* Semak semula popup tersimpan/tertunda sebelum dipapar. */
function revalidatePending(g:Game):void {
  const ev=g.pending;
  if (!ev) return;
  if (ev.id==="lesen-motor"||ev.id==="lesen-kereta"){
    const kind=ev.id as LicenseKind;
    g.pending=hasLicense(g,kind)||g.age<LICENSE_META[kind].minAge
      ? null : licenseEvent(g,kind);
    return;
  }
  if (ev.id==="pilihan-raya-dunia"&&g.age<18){ g.pending=null; return; }
  if (ev.id==="pencen"&&g.age<60){ g.pending=null; return; }
  if ((ev.id==="spm"||ev.id==="trial-spm")&&g.age>19){ g.pending=null; return; }
  const def=EVENTS.find(e=>e.id===ev.id);
  if (def&&(g.age<def.min||g.age>def.max)){ g.pending=null; return; }
  /* ayat milestone umur tetap yang sudah lepas masanya tidak dipapar */
  if (g.age>=18&&/cukup 1[67]\b|bawah 18|izin ibu bapa/i.test(ev.text||""))
    g.pending=null;
}

function eligibleEvents(g:Game):EventDef[] {
  return EVENTS.filter(e => {
    if (g.age<e.min || g.age>e.max) return false;
    if (e.needFriend && (!g.friendMet || !g.friend.alive)) return false;
    if (e.needWorking && (!g.job || g.retired || g.studying)) return false;
    if (e.needParent && !aliveParent(g)) return false;
    if (e.needSchool && (g.age>17 || !!g.studying || !!g.job)) return false;
    if (e.minCash!==undefined && g.cash<e.minCash) return false;
    if (e.needExp!==undefined && (!g.job || g.job.yearsExp<e.needExp)) return false;
    if (e.needRenting && !tinggalMenyewa(g)) return false;
    if (e.needSeek && (g.retired || g.studying || (g.job && g.job.yearsExp<2))) return false;
    if (e.needChild && dependentChildren(g).length===0) return false;
    if (e.needSpouse && !partnerOf(g)) return false;
    if ((e.id==="dating"||e.id==="bila-kahwin") && hasPartner(g)) return false;
    if ((e.id==="lesen-motor"||e.id==="lesen-kereta")
        && !licenseOfferEligible(g,e.id as LicenseKind)) return false;
    if (e.id==="deposit-rumah" && g.flags.ada_rumah) return false;
    if (e.id==="sewa-naik" && g.flags.ada_rumah) return false;
    if (e.repeatable) return (g.age-(g.lastSeen[e.id]??-99))>=(e.repeatCooldown??6);
    return !g.seen.includes(e.id);
  });
}

/* ================= DRAFT 2.2 PENGARAH CERITA =================
   Satu beat utama setahun. Duit dikira dalam enjin & panel Aset,
   tetapi BUKAN ayat rutin log: kategori kewangan hanya muncul untuk
   peristiwa besar/krisis. Cooldown kategori + template tidak berulang
   dalam 10 tahun untuk watak sama. */
const STORY_CATS = ["keluarga","persahabatan","sekolah","kesihatan","personaliti","bakat",
  "tempat","budaya","kerja","cinta","anak","komuniti","alam","teknologi","ingatan",
  "konflik","kebaikan","kehilangan","pencapaian","kewangan"] as const;
type StoryCtx = { age:number; state:string; nameShort:string; friendShort:string; friendAlive:boolean; friendMet?:boolean;
  motherAlive:boolean; fatherAlive:boolean; spouseName:string|null; childCount:number;
  jobTitle:string|null; studying:boolean; retired:boolean; interest:string; talent:string;
  personality:string[]; siblingName:string|null; health:number; happy:number;
  childAges?:number[]; religion?:Religion; homeArea?:string; friendOrigin?:string };
type StoryTemplate = { id:string; cat:string; min:number; max:number; need?:string; text:string; unique?:boolean };
/* Template sekali seumur hidup: milestone & peristiwa yang tidak
   masuk akal berulang. Sejarahnya tidak dibuang oleh pruning biasa. */
const UNIQUE_STORY_IDS = new Set([
  "keluarga-1","keluarga-2","keluarga-3","keluarga-15","keluarga-16","keluarga-17","keluarga-18",
  "sekolah-11","sekolah-12","kesihatan-1","kesihatan-2","kesihatan-3","kesihatan-10",
  "tempat-5","tempat-6","pencapaian-1","pencapaian-2","kehilangan-1",
  "anak-1","anak-4","anak-5","alam-3",
]);
const STORY_TEMPLATES:StoryTemplate[] = (()=>{
  const raw:Record<string,[number,number,string,(string|undefined)?][]> = {
  keluarga:[
    [0,0,"Tahun pertama ni kau mula kenal suara dan muka {parent}, senyum bila diagah, dan buat bunyi ocehan 'ba-ba, ma-ma' — bunyi je lagi, belum perkataan yang bermakna. Bila {parent} dukung dan bercakap perlahan, kau senyap dengar."],
    [0,0,"Kau mula berguling, duduk, merangkak dan berpaut untuk berdiri. Orang rumah tepuk tangan dan panggil nama kau, kau gelak dan cuba bangun lagi."],
    [1,1,"Perkataan pertama kau keluar tahun ni — satu perkataan je, tapi orang rumah ulang berkali-kali macam lagu. Kau mula tunjuk benda yang kau nak dan faham bila {parent} kata 'mari sini'."],
    [0,2,"Tahun ni kau ikut {parent} balik kampung. {parent} dukung kau keliling rumah, orang kampung agah kau bergilir-gilir, dan kau tertidur dalam perjalanan pulang."],
    [3,6,"Tahun ni kau ikut {parent} balik kampung. Kau makan kuih di dapur, main di halaman sampai berpeluh, dan tertidur dalam perjalanan pulang dengan perut kenyang."],
    [3,6,"Petang-petang kau tolong {parent} di dapur — pegang sudu, rasa kuah, kena tegur jangan kacau periuk panas. Lepas tu kau tolong susun pinggan atas meja, satu-satu."],
    [7,12,"Kau dah boleh tolong {parent} masak benda senang sendiri tahun ni — goreng telur, bancuh air, hidang lauk. Orang rumah makan juga walaupun telur tu hangit sikit di tepi."],
    [5,6,"Ada hari kau bergaduh dengan orang rumah pasal mainan atau siapa duduk depan TV. Lepas tu {parent} suruh makan, dan kau makan semeja sambil buat muka masam sekejap."],
    [7,17,"Ada hari kau bergaduh dengan orang rumah pasal benda remeh, lepas tu makan semeja macam tak ada apa berlaku. Keluarga memang macam tu."],
    [7,25,"{parent} cerita kisah zaman muda dia masa makan malam. Kau dengar sambil fikir: rupa-rupanya orang tua kita pun pernah takut dan keliru macam kita."],
    [13,30,"Kau mula perasan {parent} jalan lebih perlahan dan cepat penat. Kau tak cakap apa-apa, cuma mula tolong angkat barang tanpa disuruh."],
    [18,55,"Telefon dengan {parent} jadi lebih lama tahun ni. Bukan pasal benda besar — pasal pokok, jiran, dan siapa dah kahwin di kampung."],
    [25,70,"Kenduri keluarga tahun ni meriah dengan muka yang makin berumur dan budak-budak yang makin tinggi. Kau sedar generasi sedang bertukar tempat perlahan-lahan."],
    [40,95,"Rumah keluarga terasa lain sekarang — lebih sunyi, tapi setiap sudut ada cerita. Kau duduk lama sikit sebelum balik, saja nak rasa suasana tu."],
    [2,2,"Tahun ni kau mula gabung dua perkataan — 'nak susu', 'nak pergi' — dan tanya ringkas 'apa tu?' sambil tunjuk benda yang kau nampak. Belum ayat lengkap, tapi orang rumah dah faham maksud kau."],
    [3,3,"Ayat pendek tiga empat perkataan mula keluar tahun ni, dan kau mula tanya 'kenapa' untuk semua benda. Kau main pura-pura masak-masak, kayuh basikal tiga roda, dan conteng bulatan besar-besar atas kertas."],
    [4,4,"Ayat kau makin lengkap tahun ni — kau dah boleh cerita semula benda yang berlaku di tadika, tanya banyak soalan, gunting kertas ikut garisan, dan kenal warna serta bentuk."],
    [5,5,"Kau cakap lancar tahun ni, kenal huruf dan nombor asas, dan cuba tulis nama sendiri walaupun ada huruf terbalik. Orang rumah mula sebut-sebut pasal Darjah 1."]],
  persahabatan:[
    [7,17,"Kau dan {friend} main sampai azan maghrib, lepas tu lari balik rumah masing-masing. Esoknya sambung lagi macam tak ada penat."],
    [10,30,"{friend} mesej benda lawak tengah malam dan korang gelak sorang-sorang depan telefon. Persahabatan lama memang tak perlukan sebab."],
    [16,40,"Kawan-kawan makin sibuk dengan hidup masing-masing tahun ni. Bila dapat lepak, boraknya jadi lebih jujur daripada dulu."],
    [20,60,"Kawan lama yang dah bertahun tak jumpa tiba-tiba mesej. Borak lima minit terasa macam sambung perbualan yang terhenti sepuluh tahun lepas."],
    [25,70,"Kau perasan kawan yang kekal bukan yang selalu ada masa senang, tapi yang telefon masa kau senyap terlalu lama."],
    [35,90,"Lepak dengan {friend} sekarang boraknya pasal lutut, anak, dan orang yang dah pergi. Gelaknya masih sama macam zaman sekolah."],
    [7,20,"Ada minggu kau dan {friend} tak berapa ngam. Lepas tu dia hulur jajan tanpa cakap apa-apa, dan korang okay balik."],
    [9,17,"Kau dan {friend} teringat masa mula kenal dulu — {friendOrigin}. Dia gelak dan kata masa tu korang dua-dua malu-malu lagi."],
    [18,50,"Borak dengan {friend} tahun ni sampai ke cerita lama: {friendOrigin}. Bertahun dah, dan dia masih ingat butiran yang kau sendiri lupa."]],
  sekolah:[
    [4,5,"Di tadika kau belajar beratur, berkongsi krayon, dan nyanyi kuat-kuat tanpa malu. Cikgu kata kau makin berani tahun ni.","sekolah"],
    [7,12,"Kantin sekolah jadi tempat paling penting tahun ni — meja kegemaran, makcik kantin yang kenal muka kau, dan kawan yang selalu minta rasa bekal.","sekolah"],
    [7,17,"Ada cikgu yang garang tapi sebenarnya sayang murid. Tahun ni kau mula faham teguran dia bukan sebab benci, tapi sebab dia nampak potensi kau.","sekolah"],
    [9,17,"Subjek yang dulu kau takut mula jadi masuk akal sikit demi sikit. Rasa puas bila jawapan sendiri betul tu lain macam.","sekolah"],
    [10,17,"Kau terlibat persembahan tarian sekolah tahun ni. Lutut menggigil masa mula, tapi lepas habis kau senyum sampai ke telinga.","sekolah"],
    [10,17,"Kau masuk pertandingan bercerita peringkat sekolah tahun ni. Suara bergetar masa ayat pertama, lepas tu kau jumpa rentak dan habiskan dengan yakin.","sekolah"],
    [13,17,"Bas sekolah jadi masa borak paling jujur dengan kawan. Banyak rahsia remaja lahir dalam perjalanan pendek tu.","sekolah"],
    [13,17,"Kau jalan kaki balik dari sekolah dengan kawan hampir tiap petang tahun ni. Borak dalam perjalanan tu selalunya lebih jujur daripada borak dalam kelas.","sekolah"],
    [13,17,"Ada hari kau rasa malu sangat di sekolah sampai nak sorok muka. Seminggu kemudian, tak ada siapa pun ingat benda tu — kecuali kau.","sekolah"],
    [18,30,"Di tempat belajar, kau jumpa kawan daripada negeri lain dan belajar cara hidup orang. Dunia terasa lebih luas daripada {state}.","sekolah"],
    [6,6,"Di tadika tahun ni kau dah pandai tulis nama sendiri dan tolong cikgu susun kerusi lepas makan. Orang rumah mula sebut pasal Darjah 1 tahun depan.","sekolah"],
    [7,7,"Darjah 1 bermula tahun ni — beg besar, kasut putih, dan kau mula baca ayat mudah sendiri. {parent} lambai di pagar sekolah lebih lama daripada perlu.","sekolah"]],
  kesihatan:[
    [0,1,"Gigi pertama kau mula tumbuh tahun ni — gusi gatal, semua benda nak digigit, dan {parent} asyik periksa mulut kau sambil senyum. Gigi lain menyusul sikit demi sikit."],
    [1,1,"Langkah pertama kau tahun ni — jatuh bangun, berpaut pada sofa, lepas tu berani lepas tangan dua tiga langkah. Orang rumah jerit seronok macam kau menang pertandingan."],
    [6,9,"Tahun ni gigi susu kau mula longgar dan cabut. Senyuman rongak tu jadi bahan gambar keluarga yang semua orang simpan."],
    [8,30,"Kau mula jaga tidur betul-betul lepas beberapa minggu badan rasa berat. Rupanya rehat pun satu kemahiran."],
    [18,50,"Badan bagi isyarat kecil tahun ni — cepat penat, mata letih. Kau mula jalan pagi dan kurang berjaga malam."],
    [30,65,"Pemeriksaan kesihatan buat kau fikir panjang. Bukan takut sangat, cuma sedar badan ni kena jaga untuk orang yang kau sayang juga."],
    [45,85,"Lutut dan belakang mula berbunyi bila bangun. Kau gelak, tapi dalam hati kau mula hormat badan yang dah bawa kau sejauh ni."],
    [60,100,"Jalan pagi jadi rutin paling tenang tahun ni. Perlahan tak apa, asal bergerak dan dapat tengok matahari naik di {state}."],
    [12,40,"Demam beberapa hari buat kau terbaring dan fikir betapa nikmatnya sihat. Bila baik, makanan biasa pun rasa sedap luar biasa."],
    [2,2,"Kau dah lari kecil ke sana sini tahun ni, tendang bola, naik tangga sambil berpaut, dan makan sendiri dengan sudu walaupun nasi separuh tumpah. Gigi susu kau pun hampir penuh."]],
  personaliti:[
    [10,25,"Tahun ni kau cuba jadi lebih berani bercakap depan orang. Suara masih bergetar sikit, tapi kau buat juga."],
    [13,30,"Kau makin kenal diri sendiri — apa yang kau suka, apa yang kau tak sanggup pura-pura suka. Rasa lega jadi diri sendiri."],
    [16,45,"Ada masa kau rasa hidup orang lain bergerak laju dan kau tersangkut. Lepas tu kau ingat: laluan kau bukan laluan mereka."],
    [20,60,"Kau belajar kata tidak tanpa rasa bersalah sangat. Batas yang sihat rupanya buat hubungan lebih jujur."],
    [30,80,"Orang kata kau makin tenang sekarang. Mungkin sebab kau dah lalui cukup banyak benda untuk tahu mana yang berbaloi dirisaukan."]],
  bakat:[
    [5,6,"{talentKid}"],
    [7,12,"{talentSchool}"],
    [7,12,"{interestBeat}"],
    [13,17,"{interestBeat}"],
    [18,75,"{interestBeat}"],
    [13,17,"{talentBeat}"],
    [18,75,"{talentBeat}"],
    [15,60,"Ada orang minta kau ajar benda yang kau pandai. Masa mengajar, kau sedar ilmu yang dikongsi tak pernah berkurang."],
    [20,75,"Hobi lama kau hidupkan semula tahun ni. Tangan mungkin dah kekok, tapi rasa seronoknya sama macam dulu."]],
  tempat:[
    [3,6,"Pagi-pagi dekat {homeArea} bunyi motor orang pergi kerja, jiran buka pagar, lepas tu hujan turun atas bumbung. Kau dengar dari tingkap sambil makan roti."],
    [7,12,"Laluan pergi sekolah dari {homeArea} kau dah hafal — kedai runcit, pokok besar, rumah jiran yang ada anjing garang. Kau tahu shortcut mana yang cikgu tak tahu."],
    [13,24,"Bunyi pagi dekat {homeArea} dah jadi biasa pada kau — motor orang pergi kerja, pagar jiran, hujan atas bumbung. Kau perasan benda tu masa bersiap keluar rumah."],
    [25,80,"{state} masa kecil kau berbunyi macam ni: bunyi motor pagi, suara jiran, dan hujan yang datang tiba-tiba. Semua tu jadi latar hidup kau."],
    [7,12,"Kedai runcit dekat rumah tempat kau selalu beli aiskrim dah tutup tahun ni. Papan tanda dia pun dah turun, dan kau lalu depan kedai kosong tu masa balik sekolah."],
    [25,60,"Kedai makan lama yang kau selalu singgah dah bertukar pemilik dan nama tahun ni. Papan tanda baharu, menu pun lain — kau makan di situ sekali, lepas tu faham tempat tu bukan lagi kedai yang kau kenal."],
    [18,60,"Kau jalan-jalan di kawasan sendiri di {state} macam pelancong. Rupanya banyak sudut cantik yang kau tak pernah perasan sebab terlalu biasa."],
    [25,80,"Balik ke tempat membesar buat kau sedar jalan yang dulu terasa jauh sekarang pendek je. Bukan jalan yang berubah — kau yang membesar."],
    [30,90,"Pagi di {state} ada bau dan bunyi tersendiri. Tahun ni kau mula hargai benda biasa yang dulu kau anggap remeh."],
    [18,50,"Kau fikir pasal berpindah tempat tahun ni — bukan sebab benci {state}, cuma tertanya-tanya hidup versi lain macam mana."]],
  budaya:[
    [3,15,"Musim perayaan tahun ni rumah penuh orang dan kuih. Kau tolong susun kuih dalam balang, separuh masuk mulut sendiri."],
    [7,30,"Rumah terbuka perayaan di kawasan kau buat semua jiran keluar rumah. Makan, borak, dan tanya khabar orang yang lama tak nampak."],
    [13,60,"Kenduri kahwin jiran satu lorong tahun ni meriah sampai ke malam. Kau tolong angkat kerusi, lepas tu makan nasi minyak sampai dua pinggan."],
    [12,50,"Kau pakai pakaian tradisional untuk majlis keluarga tahun ni. Mula-mula segan, lepas tu rasa bangga tengok gambar sendiri."],
    [20,70,"Resipi lama keluarga kau belajar betul-betul tahun ni, siap catat sukatan yang selama ni cuma 'agak-agak' kata orang tua."],
    [30,90,"Lagu lama di radio buat kau teringat perayaan zaman kecil. Kau nyanyi perlahan sambil buat kerja rumah."],
    [5,6,"Kau ikut {parent} pergi pasar malam dekat {homeArea} tahun ni — pegang tangan {parent} kuat-kuat, bau makanan di mana-mana, dan kau pilih kuih sendiri di satu gerai."],
    [7,40,"Pasar malam di {state} jadi acara keluarga tahun ni — bau makanan, lampu terang, dan budak-budak berlari antara gerai."],
    [7,60,"Bazaar Ramadan di {state} jadi tempat wajib singgah petang-petang tahun ni — bau ayam percik dan kuih muih, dan kau balik bawa plastik penuh untuk berbuka.","ramadan"]],
  kerja:[
    [18,59,"Rakan sekerja tahun ni ada yang buat hari berat jadi ringan. Gelak kecil di pantri kadang-kadang lebih membantu daripada cuti.","kerja"],
    [18,59,"Bos bagi tanggungjawab baharu dan kau rasa bangga campur takut. Malam tu kau fikir: aku sebenarnya boleh buat benda ni.","kerja"],
    [18,59,"Perjalanan pergi kerja jadi masa fikir paling panjang tahun ni. Banyak keputusan hidup lahir dalam kesesakan jalan {state}.","kerja"],
    [20,59,"Ada {customer} ucap terima kasih dengan ikhlas. Ayat pendek tu buat kerja kau terasa bermakna semula.","kerja"],
    [22,59,"Kau rasa bosan dengan rutin kerja tahun ni, lepas tu belajar kemahiran kecil baharu. Bosan rupanya isyarat, bukan hukuman.","kerja"],
    [25,59,"Ada pilihan moral di tempat kerja yang buat kau termenung. Kau pilih yang kau boleh tidur lena lepas tu.","kerja"],
    [30,59,"Orang baharu di tempat kerja minta tunjuk ajar daripada kau. Masa tu kau sedar kau bukan lagi orang paling muda dalam bilik.","kerja"]],
  cinta:[
    [13,17,"Ada seseorang di sekolah yang buat kau tiba-tiba rajin lalu depan kelas dia. Kawan-kawan dah perasan dan asyik menyakat."],
    [16,30,"Kau berkenalan dengan seseorang yang boraknya senang. Tak tahu ke mana arahnya, tapi kau senyum sendiri lepas balik."],
    [20,45,"Kawan-kawan mula kahwin seorang demi seorang. Kau gembira untuk mereka, sambil fikir laluan hati kau sendiri."],
    [22,70,"Kau dan {spouse} ada hari penat dan senyap, ada hari gelak benda bodoh. Kahwin rupanya dua-dua sekali."],
    [25,75,"{spouse} ingat benda kecil yang kau sendiri lupa — makanan kegemaran, tarikh penting, cara kau bila penat. Rasa dijaga tu mahal."],
    [30,80,"Kau dan {spouse} borak pasal masa depan sambil minum teh. Rancangan tak besar, tapi berdua rasa cukup."]],
  anak:[
    [22,50,"Anak kau mula cakap ayat penuh tahun ni — siap cerita semula apa jadi di tadika. Kau gelak, lepas tu fikir: budak ni membesar depan mata.","anak-kecil"],
    [24,55,"Anak kau tanya soalan yang susah jawab masa makan tahun ni. Kau jawab perlahan-lahan, dan dia angguk macam orang besar.","anak-tanya"],
    [24,55,"Anak demam beberapa malam dan kau berjaga bergilir. Penatnya luar biasa, sayangnya pun luar biasa.","anak"],
    [24,55,"Anak kau mula tadika tahun ni. Dia pegang tangan kau kuat-kuat di pintu kelas, lepas tu cikgu pujuk dengan mainan dan dia masuk tanpa toleh lagi.","anak-tadika"],
    [26,60,"Anak kau mula Darjah 1 tahun ni — kasut putih, beg besar, dan dia dah pandai cari kelas sendiri. Kau yang lambai di pagar lebih lama daripada perlu.","anak-darjah1"],
    [30,70,"Anak kau dah pandai berdikari sikit demi sikit. Bangga dan sedih datang sekali — memang pakej jadi ibu bapa.","anak"],
    [35,85,"Anak telefon tanya khabar dan cerita hidup dia. Kau dengar sambil sedar peranan kau dah berubah jadi pendengar.","anak"],
    [25,60,"Main dengan anak di lantai rumah jadi masa paling jujur tahun ni. Telefon letak tepi, dunia kecil tu cukup.","anak"]],
  komuniti:[
    [7,30,"Kau ikut {parent} gotong-royong kawasan tahun ni dan tolong kutip sampah sama-sama. Penat sikit, tapi kau kenal jiran yang selama ni cuma lambai dari jauh."],
    [15,60,"Jiran buat kenduri dan jemput satu lorong. Kau tolong angkat kerusi dan balik dengan perut penuh serta cerita baharu."],
    [20,75,"Kau tolong gotong-royong dewan komuniti di {state} tahun ni. Penat, tapi rasa jadi sebahagian tempat ni."],
    [30,90,"Jiran sebelah makin uzur tahun ni dan jalan pun perlahan. Kau mula singgah tanya khabar lebih kerap, bawa makanan sikit."],
    [30,90,"Jiran sebelah tinggal sorang dan rumah dia sunyi je tahun ni. Kau mula ketuk pintu dia hujung minggu, sekadar borak dan minum teh."],
    [10,50,"Pasar tani jadi tempat kau jumpa muka sama tiap minggu. Penjual sayur dah tahu pesanan kau sebelum kau cakap."],
    [15,60,"Gerai komuniti dekat dewan jadi tempat kau singgah tiap hujung minggu. Makcik gerai dah hafal minuman kegemaran kau."]],
  alam:[
    [0,2,"Hujan petang turun atas bumbung tahun ni. Kau tengok air turun dari tingkap dalam dukungan {parent}, lepas tu tertidur dengar bunyi hujan tu."],
    [3,12,"Hujan lebat petang-petang jadi acara main air paling seronok tahun ni, sampai {parent} jerit suruh masuk rumah."],
    [5,6,"Kucing jalanan dekat rumah mula tunggu kau dekat pagar. Kau bagi dia makan sambil {parent} tengok dari pintu, lepas tu dia gesel kaki kau dan ikut sampai depan rumah."],
    [7,30,"Kucing jalanan dekat rumah mula ikut kau. Kau bagi makan, dia bagi kepercayaan — pertukaran yang adil."],
    [10,60,"Kau jalan keliling taman tasik di {state} pagi ni, kira itik yang berenang ikut barisan. Badan bergerak, kepala pun ikut perlahan."],
    [10,60,"Kau pergi pantai di {state} petang ni, kaki basah kena ombak kecil dan angin laut buat baju melekat. Kau duduk sampai matahari turun.","pantai"],
    [10,60,"Kau duduk tepi sungai di {state} celup kaki dalam air sejuk dan tengok daun hanyut lalu. Bunyi air tu je yang ada.","sungai"],
    [18,80,"Pokok mangga yang kau tanam mula besar tahun ni. Benda hidup yang membesar perlahan ajar kau sabar."],
    [25,85,"Pokok rambutan lama di halaman yang kau jaga berbuah lebat tahun ni. Kau agih buahnya kepada jiran satu lorong."],
    [25,95,"Burung pagi dan cahaya awal hari jadi jam loceng semula jadi kau sekarang. Alam tak pernah tergesa-gesa."],
    [8,45,"Cuaca panas luar biasa tahun ni buat semua orang cari teduh dan air sejuk. Kipas rumah kerja overtime."]],
  teknologi:[
    [10,20,"Permainan dalam telefon jadi dunia kedua kau tahun ni. Kawan-kawan dalam talian gelak benda yang orang rumah tak faham."],
    [13,25,"Telefon kau penuh mesej kawan tahun ni — borak group tak pernah berhenti, dan kau gelak sorang-sorang depan skrin."],
    [15,40,"Gambar lama dalam telefon buat kau berhenti scroll lama. Muka-muka dalam gambar tu dah berubah, termasuk kau."],
    [20,65,"Video call dengan keluarga jauh jadi rutin tahun ni. Skrin kecil, tapi suara orang tersayang tetap sampai."],
    [25,80,"Kau belajar guna aplikasi baharu — mula-mula kekok, lepas tu ajar orang lain pula. Rasa bangga kecil yang manis."],
    [30,90,"Group chat keluarga penuh gambar makanan dan ucapan pagi. Kau balas dengan emoji, tapi sebenarnya kau baca semua."]],
  ingatan:[
    [25,65,"Bau masakan tertentu tiba-tiba bawa kau balik ke dapur zaman kecil. Ingatan memang simpan benda yang akal lupa."],
    [25,65,"Kau jumpa gambar lama masa kemas laci dan duduk lama tengok muka-muka dalam gambar tu. Satu keping gambar, satu zaman penuh."],
    [35,85,"Lagu zaman muda kau berkumandang di kedai. Kau senyum sorang-sorang, orang sebelah tak tahu kau tengah melancong ke masa lalu."],
    [45,100,"Kau cerita kisah lama kepada orang muda dan mereka dengar betul-betul. Masa tu kau sedar cerita hidup kau ada nilainya."],
    [20,60,"Lalu depan sekolah lama kau buat dada rasa ketat sikit. Bukan sedih sangat — cuma rindu versi diri yang dulu."],
    [25,80,"Lalu depan rumah lama keluarga buat kau perlahankan kereta. Tingkap bilik kau dulu masih sama, cuma orang dalam rumah tu dah bertukar."]],
  konflik:[
    [9,25,"Salah faham kecil dengan kawan buat suasana kekok beberapa hari. Bila akhirnya borak, rupanya dua-dua pihak terasa benda yang sama."],
    [13,35,"Kau dan orang rumah berbeza pendapat pasal masa depan kau. Suara naik sikit, lepas tu semua senyap dan fikir."],
    [20,60,"Ayat seseorang melekat dalam kepala kau berhari-hari. Kau belajar bezakan kritikan yang berguna dengan yang sekadar menyakitkan."],
    [25,75,"Kau minta maaf untuk benda lama yang selama ni kau pendam. Ayatnya pendek, leganya panjang."],
    [30,85,"Ada hubungan yang kau putuskan untuk jaga jarak. Bukan benci — cuma kau dah tahu harga ketenangan sendiri."]],
  kebaikan:[
    [8,30,"Kau tolong orang tua angkat barang di pasar {state}. Dia doakan kau, dan hari kau jadi ringan sampai malam."],
    [12,50,"Kawan tengah susah dan kau cuma dengar tanpa bagi nasihat. Rupanya itu yang dia perlukan masa tu."],
    [18,70,"Kau kongsi makanan dengan jiran yang tengah sempit. Benda kecil pada kau, besar pada dia."],
    [20,75,"Kau luang masa teman jiran sebelah ke klinik tahun ni. Dia ucap terima kasih berkali-kali dalam perjalanan balik."],
    [25,90,"Kau maafkan orang yang pernah buat kau terasa, bukan sebab dia layak, tapi sebab kau nak bebas."],
    [8,40,"Kau bagi tempat duduk dalam bas kepada makcik yang berdiri pegang beg pasar. Senyuman dia buat kau rasa manusia lagi."],
    [8,40,"Kau bagi laluan kepada pakcik yang jalan perlahan di pasar. Dia angguk dan doakan kau murah rezeki."]],
  kehilangan:[
    [15,45,"Kawan rapat berpindah jauh tahun ni. Mesej masih ada, tapi lepak spontan tu yang kau rindu."],
    [25,65,"Ada kerusi kosong dalam majlis keluarga tahun ni. Tak ada siapa cakap, tapi semua perasan."],
    [35,90,"Orang yang dulu selalu ada sekarang tinggal dalam cerita. Kau sebut nama dia dan senyum, walaupun mata panas sikit."],
    [20,60,"Rutin harian yang kau sayang dah berlalu tahun ni. Kau belajar rindu tak bermakna kena patah balik."],
    [50,100,"Kawan sebaya makin kurang tahun demi tahun. Setiap pertemuan sekarang kau hargai lebih lama."]],
  pencapaian:[
    [7,18,"Kau berjaya cakap depan kelas tahun ni walaupun lutut menggigil. Kecil pada orang, besar pada kau."],
    [12,35,"Masakan pertama yang menjadi tahun ni buat kau bangga tak habis-habis. Orang rumah kena rasa dan bagi markah."],
    [18,60,"Kau habiskan buku yang lama tertangguh tahun ni. Rasa lega tu macam buka tingkap bilik lama."],
    [25,75,"Kau tolong orang lain capai benda penting untuk dia. Kejayaan orang yang kita sayang rupanya rasa macam kejayaan sendiri."],
    [40,95,"Kau masih belajar benda baharu pada umur ni. Orang muda terkejut, kau cuma gelak — hidup belum habis lagi."]],
  kewangan:[
    [18,80,"Tahun ni ada keputusan besar pasal duit yang ubah cara kau tengok masa depan. Bukan jumlahnya yang penting, tapi rasa tanggungjawab yang datang sekali."]],
  };
  const out:StoryTemplate[]=[];
  for (const cat of Object.keys(raw)) raw[cat].forEach(([min,max,text,need],i)=>{
    const id=`${cat}-${i+1}`;
    out.push({id,cat,min,max,text,need,unique:UNIQUE_STORY_IDS.has(id)});
  });
  return out;
})();
/* Suara pencerita ikut umur: bawah 7 konkrit masa kini sahaja —
   tiada renungan dewasa, tiada nostalgia zaman kecil (25+ sahaja). */
const ADULT_REFLECTION_RE = /masa kecil kau|latar hidup|kepala rasa senyap|masa berjalan laju|tinggal dalam ingatan|keluarga memang macam tu|pertukaran yang adil|satu dunia baharu|bunyi latar/i;
function talentKidText(talent:string, parent:string):string {
  switch(String(talent||"").trim().toLowerCase()){
    case "seni lukis": return `Kau asyik lukis rumah dan orang lidi tahun ni. Cikgu tadika tampal satu lukisan kau di dinding kelas, balik rumah kau cerita dekat ${parent} sampai tiga kali.`;
    case "muzik": return `Kau asyik ketuk meja ikut rentak lagu tahun ni. Cikgu tadika bagi kau main tamborin masa nyanyi sama-sama, balik rumah kau nyanyi lagu tu dekat ${parent} sambil tepuk tangan.`;
    case "sukan": return `Kau asyik lari dan tendang bola di halaman tadika tahun ni. Cikgu kata kau laju, balik rumah kau tunjuk dekat ${parent} cara kau tendang bola masuk antara dua selipar.`;
    case "matematik": return `Kau asyik kira tangga dan susun blok ikut nombor tahun ni. Cikgu tadika bagi kau bintang sebab kira sampai dua puluh, balik rumah kau kira sudu atas meja untuk ${parent}.`;
    case "bahasa": return `Kau cepat hafal lagu dan rima di tadika tahun ni. Cikgu bagi kau cerita semula buku bergambar depan kawan-kawan, balik rumah kau ulang cerita tu dekat ${parent} dengan gaya sendiri.`;
    case "teknologi": return `Kau cepat pandai tekan butang mainan berbunyi dan buka lagu dalam tablet ${parent} dengan izin tahun ni. Lepas tu kau tunjuk dekat ${parent} cara berhenti dan mainkan semula lagu tu.`;
    case "memasak": return `Kau suka tolong ${parent} gaul adunan dan tabur coklat atas biskut tahun ni. Bila biskut siap, kau bagi ${parent} rasa yang pertama dan tunggu dia kata sedap.`;
    case "kepimpinan": return `Di tadika kau yang ajak kawan-kawan beratur dan bahagi krayon tahun ni. Cikgu suruh kau panggil kawan masuk kelas, balik rumah kau cerita dekat ${parent} macam kau cikgu kecil.`;
    default: return `Tahun ni kau suka sangat tunjuk apa yang kau pandai buat di tadika. Cikgu puji hasil kerja kau, balik rumah kau cerita dekat ${parent} sampai tiga kali.`;
  }
}
function talentSchoolText(talent:string, parent:string):string {
  switch(String(talent||"").trim().toLowerCase()){
    case "seni lukis": return "Kau asyik lukis dalam buku latihan tahun ni sampai kawan sebelah minta kau lukiskan untuk dia. Cikgu tampal satu lukisan kau di papan kelas.";
    case "muzik": return "Kau cepat hafal lagu dan rentak tahun ni. Masa persembahan sekolah kau nyanyi di barisan depan dan orang rumah tepuk tangan paling kuat.";
    case "sukan": return "Masa Pendidikan Jasmani kau antara yang paling laju tahun ni. Cikgu pilih kau masuk acara rumah sukan, dan kau berlatih petang-petang dekat rumah.";
    case "matematik": return "Sifir dan kira-kira dalam kepala makin senang untuk kau tahun ni. Kawan sebelah selalu tanya kau dulu sebelum tanya cikgu.";
    case "bahasa": return "Karangan kau cikgu baca kuat-kuat depan kelas tahun ni. Balik rumah kau baca semula dekat orang rumah, siap dengan suara watak sekali.";
    case "teknologi": return "Di bilik komputer sekolah kau yang tolong kawan buka fail dan simpan kerja tahun ni. Cikgu mula panggil nama kau bila projektor buat hal.";
    case "memasak": return `Kau mula tolong ${parent} masak benda senang tahun ni — goreng telur, buat sandwic, bancuh air. Orang rumah makan juga walaupun rupa dia biasa-biasa.`;
    case "kepimpinan": return "Cikgu bagi kau jadi ketua kumpulan tahun ni. Kau bahagi kerja, ingatkan kawan siapkan bahagian masing-masing, dan kumpulan kau siap paling awal.";
    default: return "Benda yang kau pandai makin nampak di sekolah tahun ni. Cikgu perasan, kawan-kawan pun mula minta kau tunjuk cara buat.";
  }
}
/* ===== Minat & bakat: beat konkrit per nilai, ikut peringkat umur =====
   Tiada template generik tukar perkataan: setiap minat ada perbuatan
   sendiri untuk kanak-kanak 7–12, remaja 13–17 dan dewasa. Ayat
   sokongan mesti boleh diperhatikan (meja penuh nota, kasut berlumpur,
   buku conteng habis), bukan frasa kabur. */
const TALENT_VALUES = ["Muzik","Sukan","Matematik","Bahasa","Seni lukis","Teknologi","Memasak","Kepimpinan"];
const INTEREST_BEATS:Record<string,[string,string,string]> = {
  "sains":[
    "Tahun ni kau asyik buat eksperimen ringkas di rumah — cuka campur soda sampai berbuih, tanam kacang hijau dalam kapas basah dan ukur tinggi dia tiap pagi. Kau tanya kenapa langit biru, dan poket seluar kau penuh daun dengan batu yang kau kutip untuk diperiksa.",
    "Tahun ni kau masuk Kelab Sains sekolah. Buku nota kau penuh soalan pelik, dan cikgu sains dah mula hafal nama kau sebab asyik angkat tangan tanya kenapa. Meja belajar kau bersepah dengan kertas kira-kira sampai orang rumah kena panggil makan dua kali.",
    "Minat kau pada sains makin mendalam tahun ni — kau baca pasal penemuan baharu sampai lewat malam dan terangkan pada orang rumah masa makan. Buku nota lama zaman Kelab Sains pun kau simpan lagi dalam laci."],
  "bola sepak":[
    "Petang-petang kau main bola di padang dekat rumah sampai azan maghrib. Kasut kau penuh lumpur, lutut calar, dan orang rumah dah hafal bunyi kau balik berlari sebab takut kena marah lambat mandi.",
    "Tahun ni kau main bola hampir tiap petang di padang sekolah dan mula dipilih masuk pasukan kelas. Kasut bola kau dah haus di hujung, dan kawan-kawan dah tahu posisi kegemaran kau tanpa perlu tanya.",
    "Kau masih turun padang main bola dengan kawan-kawan hujung minggu tahun ni. Badan cepat penat berbanding dulu, tapi tendangan kau masih orang puji — dan kasut berlumpur tetap tersadai tepi pintu."],
  "memasak":[
    "Tahun ni kau mula tolong di dapur betul-betul — kupas bawang sampai mata berair, goreng telur sendiri dan bancuh air untuk orang rumah. Pinggan hasil tangan kau licin walaupun rupa masakan tu biasa-biasa.",
    "Kau dah berani masak lauk senang untuk keluarga tahun ni dan mula catat sukatan dalam buku nota dapur. Orang rumah mula minta kau masak menu kegemaran mereka hujung minggu.",
    "Dapur jadi tempat kau tenangkan kepala tahun ni — kau cuba resipi baharu, rasa, tambah garam sikit, rasa lagi. Orang yang makan masakan kau mula minta resipi, dan kau tulis sukatan yang selama ni cuma agak-agak."],
  "muzik":[
    "Tahun ni kau cepat hafal lagu dan asyik nyanyi masa mandi sampai orang rumah gelak dengar dari luar bilik air. Kau ketuk meja ikut rentak dan minta diajar lagu yang kau dengar di radio.",
    "Kau berlatih lagu kegemaran berulang-ulang tahun ni sampai jari dan suara dah hafal sendiri. Kawan-kawan mula minta kau nyanyi atau main masa majlis kelas, dan kau simpan senarai lagu dalam buku nota.",
    "Muzik masih jadi peneman tetap kau tahun ni — lagu lama dalam kereta, berlatih sikit-sikit di rumah, dan orang rumah dah hafal lagu yang kau ulang tiga kali berturut-turut."],
  "membaca":[
    "Tahun ni kau pinjam buku perpustakaan sekolah tiap minggu dan baca bawah selimut dengan lampu suluh. Beg sekolah kau berat sebelah sebab ada buku cerita tebal yang kau tak sanggup tinggal.",
    "Kau habiskan novel tebal dalam masa seminggu tahun ni dan mula tukar-tukar buku dengan kawan. Meja kau ada timbunan buku yang belum pulang ke perpustakaan, dan orang rumah kena panggil dua kali masa makan sebab kau tengah bab klimaks.",
    "Kau masih curi masa membaca tahun ni — atas katil sebelum tidur, masa tunggu giliran, dalam perjalanan. Rak buku kau makin penuh dan kau dah mula bagi pinjam buku kegemaran pada orang yang kau percaya je."],
  "berkebun":[
    "Tahun ni kau tanam cili dan kacang panjang dalam pasu tepi rumah dan siram tiap petang sebelum mandi. Bila tunas pertama keluar, kau panggil orang rumah tengok macam jumpa harta.",
    "Kebun kecil kau makin menjadi tahun ni — kau semai benih, cabut rumput dan catat pokok mana dah berbuah. Orang rumah mula petik cili dan daun sup hasil tangan kau untuk masak.",
    "Kau luang pagi hujung minggu di kebun tahun ni — siram, baja, cantas daun kering. Hasil tuaian kau agih pada jiran, dan tangan kau selalu ada tanah bawah kuku lepas berkebun."],
  "memancing":[
    "Tahun ni kau ikut orang rumah memancing di parit dan sungai dekat kawasan kau. Kau yang pegang bekas umpan, dan ikan pertama yang kau dapat — kecil je — kau cerita seminggu tak habis.",
    "Kau dah ada joran sendiri tahun ni dan tahu lubuk mana ikan selalu makan umpan. Balik memancing baju kau bau sungai, dan orang rumah dah sedia kuali kalau ada hasil.",
    "Memancing jadi alasan kau duduk diam tepi air tahun ni — joran terpacak, bekal kopi di sebelah, telefon senyap. Ada hari balik tangan kosong, tapi kepala tetap ringan."],
  "teknologi":[
    "Tahun ni kau yang tolong orang rumah betulkan tetapan telefon dan ajar cara simpan gambar. Di bilik komputer sekolah, kawan sebelah selalu tanya kau dulu bila skrin dia sangkut.",
    "Kau mula belajar buat benda sendiri dengan komputer tahun ni — edit gambar, cuba tulis arahan ringkas, bongkar kenapa aplikasi tak jalan. Meja kau penuh kabel dan nota kata laluan yang kau sorok elok-elok.",
    "Teknologi makin sebati dengan hidup kau tahun ni — kau yang orang cari bila Wi-Fi buat hal, dan kau cuba alat baharu dengan baca panduan sampai habis sebelum tekan apa-apa."],
  "seni":[
    "Buku conteng kau habis sebulan sekali tahun ni — muka orang, rumah, kereta, semua kau lukis. Dinding bilik penuh kertas lukisan yang orang rumah tampal, dan pensel warna kau tinggal pendek-pendek.",
    "Tahun ni kau lukis dalam buku latihan sampai kawan-kawan minta kau lukiskan muka mereka. Kau mula belajar bayang dan warna betul-betul, dan satu lukisan kau cikgu tampal di papan kelas.",
    "Kau masih melukis tahun ni bila ada masa lapang — buku lakaran dalam beg, pensel sentiasa tajam. Orang yang nampak hasil kau mula tanya berapa lama kau dah berlatih."],
  "sukan":[
    "Tahun ni kau antara yang paling laju masa Pendidikan Jasmani dan petang-petang kau berlatih lari keliling taman. Kasut sukan kau cepat haus, dan orang rumah kena beli yang baharu sebelum hujung tahun.",
    "Kau masuk acara rumah sukan dan berlatih ikut jadual tahun ni — bangun awal, regangan, catat masa larian sendiri. Pingat atau sijil pertama kau simpan elok-elok dalam laci.",
    "Kau masih bersukan ikut kemampuan tahun ni — joging, badminton atau futsal dengan kawan. Badan penat cara yang sedap, dan baju sukan kau sentiasa tersidai tepi tingkap."],
  "filem":[
    "Tahun ni kau hafal dialog filem kegemaran dan ulang babak lucu sampai orang rumah pun boleh sambung ayatnya. Kau lukis poster filem versi kau sendiri dalam buku conteng.",
    "Kau mula tengok filem dengan mata lain tahun ni — perasan cara kamera bergerak dan kenapa babak tertentu buat kau sebak. Kawan-kawan minta cadangan filem daripada kau tiap hujung minggu.",
    "Malam filem jadi acara tetap kau tahun ni — senarai filem nak tengok makin panjang, dan kau boleh borak pasal pengarah kegemaran sampai orang sebelah menguap."],
  "kembara":[
    "Tahun ni kau simpan tiket bas dan risalah tempat yang kau pergi dengan keluarga dalam satu kotak kasut. Peta dalam buku teks kau tengok lama-lama, jari ikut jalan ke negeri yang kau belum sampai.",
    "Kau mula rancang perjalanan sendiri tahun ni — semak laluan bas, kira duit poket, senarai tempat nak singgah. Beg galas kau sentiasa sedia tepi almari, tunggu cuti sekolah.",
    "Kau curi masa berjalan tengok tempat baharu tahun ni, dekat atau jauh. Gambar dalam telefon penuh papan tanda dan makanan tempat orang, dan kau dah ada senarai tempat seterusnya."],
  "perniagaan":[
    "Tahun ni kau jual pemadam dan pelekat lebihan pada kawan kelas dan kira untung dalam buku nota kecil. Duit syiling kau susun ikut nilai dalam tabung, siap catat jumlah tiap minggu.",
    "Kau mula jual benda kecil-kecilan tahun ni — kuih, aksesori, servis tolong kawan — dan catat modal dengan untung dalam buku nota. Orang rumah terkejut tengok kira-kira kau kemas.",
    "Kepala kau asyik kira peluang tahun ni — harga barang, kos, margin. Kau perasan kedai mana yang laku dan kenapa, dan nota idea bisnes kau makin tebal dalam telefon."],
  "bahasa":[
    "Tahun ni kau cepat hafal perkataan baharu dan suka betulkan ejaan kawan sebelah. Karangan kau cikgu baca kuat-kuat depan kelas, balik rumah kau baca semula siap dengan suara watak.",
    "Kau mula tulis puisi dan cerita pendek dalam buku nota tahun ni dan belajar bahasa lain sikit-sikit daripada video. Kawan-kawan minta kau semak karangan mereka sebelum hantar.",
    "Kau masih seronok dengan perkataan tahun ni — baca kamus macam baca novel, perasan ayat yang sedap bunyinya, dan orang mula minta kau tolong tulis surat atau ucapan."],
  "kereta":[
    "Tahun ni kau kenal bunyi enjin kereta orang rumah dan hafal nama model kereta yang lalu depan rumah. Mainan kereta kau berbaris ikut warna, dan kau lukis kereta impian dalam buku conteng.",
    "Kau mula faham cara enjin dan gear bekerja tahun ni — tengok video, tanya orang yang pandai, catat dalam nota. Bila kereta orang rumah bunyi pelik, kau yang pertama perasan.",
    "Kereta masih buat kau berpaling tengok tahun ni — bunyi enjin, bentuk lampu, cara orang jaga kereta lama. Kau tahu beza model ikut tahun dan boleh borak pasal tu lama-lama."],
  "fotografi":[
    "Tahun ni kau pinjam telefon orang rumah untuk ambil gambar kucing, pokok dan langit petang. Gambar yang elok kau tunjuk semua orang, yang kabur kau padam senyap-senyap.",
    "Kau mula belajar sudut dan cahaya tahun ni — bangun awal sebab cahaya pagi cantik, dan galeri telefon kau penuh gambar yang kau tapis satu-satu. Kawan-kawan minta kau ambil gambar mereka sebab hasil kau elok.",
    "Kamera atau telefon sentiasa dalam tangan kau tahun ni bila keluar — kau perasan cahaya jatuh atas bangunan lama dan muka orang masa gelak. Album gambar kau jadi arkib keluarga tanpa dirancang."],
  "permainan video":[
    "Tahun ni kau main permainan video dengan kawan-kawan lepas siap kerja sekolah dan hafal jalan pintas dalam permainan tu. Orang rumah kena ingatkan masa main dah habis, dan kau janji 'satu pusingan lagi' berkali-kali.",
    "Kau dan kawan-kawan ada pasukan sendiri dalam permainan tahun ni — berlatih strategi, borak dalam talian sampai gelak sorang-sorang depan skrin. Meja kau ada nota kod dan jadual perlawanan.",
    "Kau masih main permainan video untuk tenangkan kepala tahun ni, cuma sekarang kau yang kawal masa sendiri. Kawan lama dalam talian masih tegur bila nampak nama kau muncul."],
  "matematik":[
    "Sifir dan kira-kira dalam kepala makin senang untuk kau tahun ni. Kawan sebelah selalu tanya kau dulu sebelum tanya cikgu, dan buku latihan kau penuh kiraan tambahan yang kau buat sendiri.",
    "Kau mula seronok dengan soalan matematik yang susah tahun ni — kertas conteng penuh jalan kira, dan cikgu mula bagi kau soalan cabaran lepas siap kerja kelas.",
    "Nombor masih senang dengan kau tahun ni — kira baki, bahagi bil, semak resit, semua dalam kepala. Orang mula hulur kira-kira susah pada kau macam kau kalkulator berjalan."],
};
const INTEREST_ALIASES:Record<string,string> = {
  "seni lukis":"seni","melukis":"seni","lukisan":"seni","gaming":"permainan video",
  "game":"permainan video","bola":"bola sepak","membaca buku":"membaca",
};
function interestKey(interest:string):string {
  const k=String(interest||"").trim().toLowerCase();
  return INTEREST_ALIASES[k]||k;
}
function interestBeatText(interest:string, age:number):string {
  const band = age<=12?0:age<=17?1:2;
  const beat = INTEREST_BEATS[interestKey(interest)];
  if (beat) return beat[band];
  const label = lowFirst(String(interest||"benda kegemaran kau").trim())||"benda kegemaran kau";
  return band===0
    ? `Tahun ni kau asyik cari masa untuk ${label} lepas sekolah — barang-barang dia bersepah atas meja sampai orang rumah kena ingatkan kemas sebelum makan.`
    : band===1
    ? `Minat kau pada ${label} makin serius tahun ni — kau luang masa tiap minggu untuknya dan kawan-kawan dah tahu itu benda kau. Meja belajar kau ada kesan dia di mana-mana.`
    : `Kau masih luang masa untuk ${label} tahun ni walaupun hidup makin sibuk. Barang-barang dia ada sudut sendiri di rumah, dan orang yang kenal kau tahu jangan usik sudut tu.`;
}
const TALENT_BEATS:Record<string,[string,string]> = {
  "seni lukis":[
    "Tahun ni lukisan kau makin kemas — kawan-kawan minta kau lukiskan muka dan nama mereka dalam buku latihan. Cikgu seni tampal hasil kau di papan kelas dan kau pura-pura tak kisah, padahal bangga.",
    "Orang mula minta kau lukiskan sesuatu untuk majlis dan hadiah tahun ni. Buku lakaran kau penuh muka orang yang kau perhati diam-diam, dan tangan kau makin yakin setiap kali pensel menyentuh kertas."],
  "muzik":[
    "Tahun ni kau cepat tangkap lagu baharu dan kawan-kawan minta kau ajar rentaknya. Masa persembahan sekolah kau di barisan depan, dan orang rumah tepuk tangan paling kuat.",
    "Bakat muzik kau orang mula guna tahun ni — majlis keluarga, acara komuniti, kau yang dipanggil naik. Kau berlatih lagu sampai hafal, dan alat muzik kau sentiasa dalam keadaan sedia."],
  "sukan":[
    "Masa Pendidikan Jasmani kau masih antara yang paling laju tahun ni dan cikgu pilih kau wakil sekolah. Kau berlatih petang-petang, kasut sukan haus, dan pingat pertama kau gantung tepi katil.",
    "Badan kau masih ingat rentak sukan tahun ni — orang ajak kau masuk pasukan kejiranan atau acara komuniti. Kau mungkin tak selaju dulu, tapi bacaan permainan kau orang hormat."],
  "matematik":[
    "Soalan matematik yang kawan-kawan sangkut, kau selesaikan atas kertas conteng tahun ni. Cikgu mula bagi kau soalan tambahan, dan buku nota kau penuh jalan kira yang kemas.",
    "Orang mula hulur kira-kira penting pada kau tahun ni — bajet, bahagi kos, semak angka. Kau kira dalam kepala, lepas tu semak sekali lagi atas kertas sebab kau tak suka silap."],
  "bahasa":[
    "Karangan dan ucapan kau cikgu selalu jadikan contoh tahun ni. Kawan-kawan minta kau semak ayat mereka, dan buku nota kau penuh puisi serta peribahasa yang kau kutip.",
    "Orang mula minta kau tulis dan semak ayat penting tahun ni — surat, ucapan, teks majlis. Kau perasan perkataan yang salah tempat macam orang lain perasan bunyi enjin pelik."],
  "teknologi":[
    "Di sekolah kau yang kawan-kawan cari bila komputer sangkut tahun ni, dan cikgu panggil nama kau bila projektor buat hal. Kau mula belajar buat benda sendiri dengan komputer di rumah.",
    "Kau jadi orang yang keluarga dan kawan telefon bila alat buat hal tahun ni. Kau baca panduan, cuba satu-satu, dan selalunya benda tu hidup semula di tangan kau."],
  "memasak":[
    "Kau dah boleh masak lauk senang untuk orang rumah tahun ni dan mula ubah sukatan ikut selera sendiri. Pinggan hasil tangan kau licin, dan orang rumah mula minta menu yang sama lagi.",
    "Masakan kau orang mula tempah untuk majlis kecil tahun ni. Dapur kau kemas ikut cara kau, rempah tersusun ikut label, dan kau rasa masakan sendiri sebelum hidang macam chef betul."],
  "kepimpinan":[
    "Cikgu bagi kau ketua kumpulan dan jawatan kecil dalam kelas tahun ni. Kau bahagi kerja, ingatkan kawan siapkan bahagian masing-masing, dan kumpulan kau siap paling awal.",
    "Orang mula pandang kau bila kumpulan perlukan keputusan tahun ni — mesyuarat, majlis, urusan komuniti. Kau dengar semua orang dulu, lepas tu buat keputusan dan tanggung sama-sama."],
};
function talentBeatText(talent:string, age:number, parent:string):string {
  if (age<=6) return talentKidText(talent,parent);
  if (age<=12) return talentSchoolText(talent,parent);
  const beat = TALENT_BEATS[String(talent||"").trim().toLowerCase()];
  if (beat) return beat[age<=17?0:1];
  return age<=17
    ? "Benda yang kau pandai makin orang perasan di sekolah tahun ni — cikgu bagi kau tanggungjawab yang guna kelebihan tu, dan kawan-kawan mula minta kau tunjuk cara buat."
    : "Kelebihan yang kau ada sejak muda masih orang guna tahun ni — bila ada urusan yang perlukan kepandaian tu, nama kau yang disebut dulu.";
}
function homeAreaLabel(g:Game):string {
  const density = g.worldState?.area?.density;
  if (typeof density==="number") return density>=65 ? "taman perumahan kau"
    : density<=42 ? "kampung kau" : "kawasan rumah kau";
  return RURAL_STATES.includes(g.state) ? "kampung kau" : "kawasan rumah kau";
}
function customerLabel(jobTitle:string|null):string {
  const j=jobTitle||"";
  if (/Guru|Pensyarah/.test(j)) return "murid yang kau ajar";
  if (/Doktor|Jururawat/.test(j)) return "pesakit yang kau jaga";
  if (/Chef|Pembantu Dapur/.test(j)) return "pelanggan yang rasa masakan kau";
  if (/Rider|Pemandu/.test(j)) return "pelanggan yang tunggu penghantaran kau";
  if (/Polis|Tentera|Pengawal/.test(j)) return "orang awam yang kau tolong";
  if (/Petani|Nelayan/.test(j)) return "pembeli hasil kau di pasar";
  if (/Peniaga|Usahawan|Pembantu Kedai|Eksekutif Pemasaran/.test(j)) return "pelanggan kedai kau";
  return "pelanggan yang kau layan";
}
function storyFill(text:string, ctx:StoryCtx):string {
  const parent = ctx.motherAlive?"Mak":ctx.fatherAlive?"Ayah":"keluarga";
  return text.replaceAll("{talentKid}",talentKidText(ctx.talent,parent))
    .replaceAll("{talentSchool}",talentSchoolText(ctx.talent,parent))
    .replaceAll("{interestBeat}",interestBeatText(ctx.interest,ctx.age))
    .replaceAll("{talentBeat}",talentBeatText(ctx.talent,ctx.age,parent))
    .replaceAll("{homeArea}",ctx.homeArea||"kawasan rumah kau")
    .replaceAll("{friendOrigin}",ctx.friendOrigin||"korang mula kenal masa sekolah rendah")
    .replaceAll("{friend}",ctx.friendShort).replaceAll("{parent}",parent)
    .replaceAll("{customer}",customerLabel(ctx.jobTitle))
    .replaceAll("{mother}","Mak").replaceAll("{father}","Ayah")
    .replaceAll("{state}",ctx.state).replaceAll("{name}",ctx.nameShort)
    .replaceAll("{interest}",lowFirst(ctx.interest)).replaceAll("{talent}",lowFirst(ctx.talent))
    .replaceAll("{job}",ctx.jobTitle||"kerja kau")
    .replaceAll("{spouse}",ctx.spouseName||"pasangan kau")
    .replaceAll("{sibling}",ctx.siblingName||"adik-beradik kau");
}
function templateEligible(t:StoryTemplate, ctx:StoryCtx):boolean {
  if (ctx.age<t.min||ctx.age>t.max) return false;
  /* audit umur: bayi/kanak-kanak kecil tidak pinjam cerita budak besar */
  if (ctx.age<3 && !["keluarga","kesihatan","alam","tempat","budaya"].includes(t.cat)) return false;
  if (ctx.age<7 && /mesej|telefon|lepak mamak|rakan sekerja|bos |cinta|kahwin|sekolah(?!.*tadika)/i.test(t.text)
      && !/tadika/i.test(t.text)) return false;
  /* suara ikut umur: renungan dewasa haram bawah 7, nostalgia
     mengenang zaman kecil hanya 25 tahun ke atas */
  if (ctx.age<7 && ADULT_REFLECTION_RE.test(t.text)) return false;
  if (ctx.age<25 && /masa kecil kau|zaman kecil|balik ke tempat membesar/i.test(t.text)) return false;
  /* tangga perkembangan 0–6: milestone tidak boleh melompat peringkat */
  if (ctx.age===0 && /perkataan pertama|langkah pertama|berlari|gabung dua perkataan|ayat pendek|tanya/i.test(t.text)) return false;
  if (ctx.age===1 && /gabung dua perkataan|ayat pendek|tanya[^.]*kenapa|berlari kecil|lari kecil/i.test(t.text)) return false;
  if (ctx.age===2 && /ayat pendek|tanya[^.]*kenapa/i.test(t.text)) return false;
  if (t.cat==="persahabatan" && !(ctx.friendMet ?? ctx.friendAlive)) return false;
  if (t.need==="sekolah" && !(ctx.age<=17||ctx.studying)) return false;
  if (t.need==="kerja" && !ctx.jobTitle) return false;
  if (t.need==="anak" && ctx.childCount<=0) return false;
  if (t.need==="ramadan" && ctx.religion!=="Islam") return false;
  if (t.need==="pantai" && !COASTAL_STATES.includes(ctx.state)) return false;
  if (t.need==="sungai" && !RURAL_STATES.includes(ctx.state)) return false;
  const childAges=ctx.childAges||[];
  if (t.need==="anak-kecil" && !childAges.some(a=>a>=3&&a<=5)) return false;
  if (t.need==="anak-tanya" && !childAges.some(a=>a>=6&&a<=10)) return false;
  if (t.need==="anak-tadika" && !childAges.some(a=>a===4)) return false;
  if (t.need==="anak-darjah1" && !childAges.some(a=>a===7)) return false;
  if (t.text.includes("{friend}") && !ctx.friendAlive) return false;
  if (t.text.includes("{friendOrigin}") && !ctx.friendOrigin) return false;
  if (t.text.includes("{parent}") && !ctx.motherAlive && !ctx.fatherAlive) return false;
  if (t.text.includes("{spouse}") && !ctx.spouseName) return false;
  if (t.text.includes("{sibling}") && !ctx.siblingName) return false;
  return true;
}
function storyCatWeight(cat:string, ctx:StoryCtx, recent:string[]):number {
  const a=ctx.age;
  const band:Record<string,number> =
    /* Berat diselaraskan dengan min/max template: setiap kategori
       hidup sekurang-kurangnya pada julat template-nya (kesihatan
       6–9, teknologi 30–90, kehilangan 15–45, cinta pasangan dewasa,
       konflik 9–85, bakat sampai 75, anak dari 22). Berat tidak sama. */
    a<3 ? {keluarga:10,alam:6,kesihatan:5,tempat:3,budaya:3}
    : a<7 ? {keluarga:9,sekolah:7,alam:6,persahabatan:5,budaya:4,tempat:4,bakat:4,kebaikan:3,kesihatan:3}
    : a<=12 ? {sekolah:9,persahabatan:8,keluarga:7,alam:5,bakat:5,budaya:4,tempat:4,komuniti:3,teknologi:3,kebaikan:3,personaliti:2,kesihatan:3,konflik:2,pencapaian:2}
    : a<=17 ? {sekolah:8,persahabatan:8,personaliti:6,cinta:4,teknologi:4,keluarga:5,bakat:5,konflik:4,budaya:3,alam:3,pencapaian:3,kesihatan:3,kehilangan:2,komuniti:2,kebaikan:2}
    : a<=29 ? {persahabatan:7,cinta:6,keluarga:6,kerja:6,sekolah:5,tempat:5,komuniti:4,bakat:4,kesihatan:3,ingatan:3,konflik:3,kebaikan:3,personaliti:4,teknologi:3,budaya:3,kehilangan:3,anak:4,pencapaian:3,alam:3}
    : a<=49 ? {anak:7,keluarga:7,kerja:6,cinta:5,komuniti:5,kesihatan:4,ingatan:4,tempat:4,pencapaian:4,konflik:3,persahabatan:5,kebaikan:3,budaya:3,alam:3,personaliti:3,teknologi:3,kehilangan:3}
    : a<=59 ? {keluarga:7,kesihatan:6,ingatan:6,komuniti:5,kerja:5,anak:5,kehilangan:4,kebaikan:4,persahabatan:4,tempat:3,budaya:3,alam:3,cinta:3,konflik:2,bakat:2,teknologi:2,pencapaian:2,personaliti:2}
    : {ingatan:8,komuniti:6,keluarga:6,kesihatan:6,alam:5,kehilangan:5,kebaikan:4,tempat:4,budaya:4,pencapaian:3,persahabatan:4,anak:4,personaliti:3,cinta:3,konflik:2,bakat:2,teknologi:2};
  let w = band[cat]||0;
  if (!w) return 0;
  if (cat==="sekolah" && !(a<=17||ctx.studying)) return 0;
  if (cat==="kerja" && !ctx.jobTitle) return 0;
  if (cat==="anak" && ctx.childCount<=0) return 0;
  if (cat==="cinta" && a<13) return 0;
  if (cat==="kesihatan" && ctx.health<45) w+=5;
  if (cat==="konflik" && ctx.happy<45) w+=3;
  if (cat==="bakat" && (ctx.personality.includes("Rajin")||ctx.personality.includes("Bercita-cita tinggi"))) w+=2;
  if ((cat==="komuniti"||cat==="persahabatan") && ctx.personality.includes("Peramah")) w+=2;
  if (cat==="personaliti" && (ctx.personality.includes("Pemalu")||ctx.personality.includes("Pendiam"))) w+=2;
  /* cooldown: kategori sama tidak jadi beat utama >2 tahun berturut */
  const last=recent[recent.length-1], prev=recent[recent.length-2];
  if (cat===last && cat===prev) return 0;
  if (cat===last) w*=0.22;
  const inLast10 = recent.slice(-10).filter(c=>c===cat).length;
  if (inLast10>=3) w*=0.35;
  return w;
}
function chooseStoryBeat(ctx:StoryCtx, seen:{id:string;age:number}[], recent:string[],
  rng:Rng, bigFinance?:string):{cat:string;templateId:string;text:string;bigFinance?:boolean}|null {
  if (bigFinance) return {cat:"kewangan",templateId:`kewangan-besar-${ctx.age}`,text:bigFinance,bigFinance:true};
  const seenRecent = new Set(seen.filter(s=>ctx.age-s.age<=10).map(s=>s.id));
  const seenEver = new Set(seen.map(s=>s.id));
  const usable = (t:StoryTemplate) => templateEligible(t,ctx)
    && !(t.unique && seenEver.has(t.id)) && !seenRecent.has(t.id);
  let options = STORY_CATS.filter(c=>c!=="kewangan").map(cat=>{
    const templates = STORY_TEMPLATES.filter(t=>t.cat===cat && usable(t));
    return {cat, templates, w:templates.length?storyCatWeight(cat,ctx,recent):0};
  }).filter(o=>o.w>0 && o.templates.length);
  /* Elak kategori sama berturut-turut bila ada pilihan sah lain. */
  const lastCat = recent[recent.length-1];
  if (options.length>1 && options.some(o=>o.cat!==lastCat))
    options = options.filter(o=>o.cat!==lastCat);
  const total = options.reduce((s,o)=>s+o.w,0);
  if (options.length && total>0){
    let roll = rng()*total, chosen = options[options.length-1];
    for (const o of options){ roll-=o.w; if (roll<=0){ chosen=o; break; } }
    /* dalam kategori: utamakan template paling lama tidak dilihat */
    const lastAgeOf = (id:string) => Math.max(-1,...seen.filter(s=>s.id===id).map(s=>s.age));
    const sorted = [...chosen.templates].sort((x,y)=>lastAgeOf(x.id)-lastAgeOf(y.id));
    const t = sorted[Math.floor(rng()*Math.min(sorted.length,3))];
    if (t) return {cat:chosen.cat, templateId:t.id, text:storyFill(t.text,ctx)};
  }
  /* Fallback: least-recently-seen yang masih layak umur/state/unique —
     bukan item pertama pool. Template unik yang dah dilihat tidak
     dilanggar walaupun semua pilihan lain habis. */
  const fallbackPool = STORY_TEMPLATES.filter(t=>templateEligible(t,ctx)
    && !(t.unique && seenEver.has(t.id)));
  const lastAgeOf2 = (id:string) => Math.max(-1,...seen.filter(s=>s.id===id).map(s=>s.age));
  const fb = [...fallbackPool].sort((x,y)=>lastAgeOf2(x.id)-lastAgeOf2(y.id))[0];
  if (fb) return {cat:fb.cat, templateId:fb.id, text:storyFill(fb.text,ctx)};
  return {cat:"tempat", templateId:"fallback-tempat",
    text:`Tahun yang perlahan di ${ctx.state}. Benda biasa — makan, rehat, tengok hari berlalu — dan itu pun sebahagian daripada hidup.`};
}
function storyCtxFromGame(g:Game):StoryCtx {
  const spouse = g.spouseId ? (g.npcs||[]).find(n=>n.id===g.spouseId) : null;
  const sibling = (g.npcs||[]).find(n=>n.alive && n.relationToPlayer==="Adik-beradik");
  return { age:g.age, state:g.state, nameShort:g.nameShort, friendShort:g.friendShort,
    friendAlive:g.friendMet&&g.friend.alive, friendMet:g.friendMet,
    motherAlive:g.mother.alive, fatherAlive:g.father.alive,
    spouseName:spouse?.alive?firstNameOf(spouse.name):null,
    childCount:livingChildren(g).length,
    childAges:livingChildren(g).map(n=>n.age), religion:g.religion,
    jobTitle:g.job?.title||null, studying:!!g.studying, retired:g.retired,
    interest:(g.interests||[])[0]||"benda kegemaran kau", talent:g.talent||"bakat kau",
    personality:g.personality||[], siblingName:sibling?firstNameOf(sibling.name):null,
    health:g.stats.kesihatan, happy:g.stats.kebahagiaan, homeArea:homeAreaLabel(g),
    friendOrigin:g.flags.kawan_asal_ayat?String(g.flags.kawan_asal_ayat):undefined };
}

/* ===== FASA 1: PEK KANDUNGAN (storyPack + storyPack2) =====
   Beat pek sekali seumur hidup, popup ikut cooldown, arc bergerak
   peringkat demi peringkat dengan {prev} disimpan pada state.
   Kandungan pek tidak mengatasi barisan wajib: ia hanya dipilih
   selepas popNextPending gagal, dan beat pek tidak keluar serentak
   dengan popup pek pada tahun sama. */
type PackArcState = {id:string;stage:number;prev:string;done:string[]};
function packArcState(g:Game):PackArcState|null {
  try { const s=JSON.parse(String(g.flags.pack_arc_state||"null"));
    if (s && typeof s.id==="string" && Number.isFinite(s.stage))
      return {id:s.id,stage:Math.max(0,Math.floor(s.stage)),prev:String(s.prev||""),
        done:Array.isArray(s.done)?s.done.filter((x:any)=>typeof x==="string"):[]};
  } catch { /* state rosak diabaikan, arc baharu boleh mula */ }
  return null;
}
function setPackArcState(g:Game,s:PackArcState|null){
  if (s) g.flags.pack_arc_state=JSON.stringify(s);
  else delete g.flags.pack_arc_state;
}
function packSibling(g:Game){ return (g.npcs||[]).find(n=>n.alive&&!n.left&&n.relationToPlayer==="Adik-beradik"); }
function packNeedOk(g:Game,need:string):boolean {
  const kids=livingChildren(g);
  switch(need||""){
    case "": case "rare": case "money": case "repeat": return true;
    case "parent": return !!aliveParent(g);
    case "friend": return g.friendMet&&g.friend.alive;
    case "sibling": return !!packSibling(g);
    case "tunggal": return !packSibling(g);
    case "spouse": return !!partnerOf(g);
    case "bujang": return !g.spouseId;
    case "sekolah": return g.age<=17&&!g.job;
    case "belajar": return !!g.studying;
    case "kerja": return !!g.job&&!g.retired;
    case "sewa": return tinggalMenyewa(g);
    case "rumah": return !!g.flags.ada_rumah;
    case "motor": return !!(g.flags.ada_motor||g.flags.lesen_motor);
    case "kereta": return !!(g.flags.ada_kereta||g.flags.lesen_kereta);
    case "b40": return g.family==="B40";
    case "t20": return g.family==="T20";
    case "kampung": return RURAL_STATES.includes(g.state)||(g.worldState?.area?.density??50)<=50;
    case "bandar": return HIGH_COST.includes(g.state)||MID_COST.includes(g.state)
      ||(g.worldState?.area?.density??0)>=55;
    case "pantai": return COASTAL_STATES.includes(g.state);
    case "pantai-timur": return EAST_COAST.includes(g.state);
    case "sabah": return g.state==="Sabah";
    case "sarawak": return g.state==="Sarawak";
    case "borneo": return g.state==="Sabah"||g.state==="Sarawak";
    case "anak": return kids.length>0;
    case "anak-tadika": return kids.some(n=>n.age>=4&&n.age<=5);
    case "anak-sekolah": return kids.some(n=>n.age>=6&&n.age<=12);
    case "anak-remaja": return kids.some(n=>n.age>=13&&n.age<=17);
    case "anak-dewasa": return kids.some(n=>n.age>=18);
    case "b40-anak": return g.family==="B40"&&kids.length>0;
    case "t20-anak": return g.family==="T20"&&kids.length>0;
    case "sihat-rendah": return g.stats.kesihatan<65;
    case "kerja-kesihatan": return /Doktor|Jururawat/.test(g.job?.title||"");
    case "kerja-pendidikan": return /Guru|Pensyarah/.test(g.job?.title||"");
    case "kerja-makanan": return /Chef|Pembantu Dapur|Peniaga/.test(g.job?.title||"");
    case "kerja-jalan": return /Rider|Pemandu/.test(g.job?.title||"");
    case "kerja-ladang": return /Petani|Nelayan/.test(g.job?.title||"");
    case "kerja-pejabat": return !!g.job&&g.job.formal;
    default: return false; /* need tidak dikenali: jangan papar */
  }
}
const PACK_PLACEHOLDERS = new Set(["parent","friend","homeArea","prev","state",
  "sibling","spouse","interest","talent","customer","name"]);
function packPlaceholdersOk(g:Game,text:string,prev=""):boolean {
  for (const m of String(text||"").matchAll(/\{(\w+)\}/g)){
    const k=m[1];
    if (!PACK_PLACEHOLDERS.has(k)) return false;
    if (k==="parent"&&!aliveParent(g)) return false;
    if (k==="friend"&&!(g.friendMet&&g.friend.alive)) return false;
    if (k==="sibling"&&!packSibling(g)) return false;
    if (k==="spouse"&&!partnerOf(g)) return false;
    if (k==="customer"&&!g.job) return false;
    if (k==="prev"&&!prev) return false;
  }
  return true;
}
function packFill(g:Game,text:string,prev=""):string {
  const parent=aliveParent(g);
  const spouse=partnerOf(g); const sibling=packSibling(g);
  return String(text||"")
    .replaceAll("{parent}",parent?(g.mother.alive?"Mak":"Ayah"):"keluarga")
    .replaceAll("{friend}",g.friendShort||"kawan kau")
    .replaceAll("{homeArea}",homeAreaLabel(g))
    .replaceAll("{prev}",prev)
    .replaceAll("{state}",g.state)
    .replaceAll("{sibling}",sibling?firstNameOf(sibling.name):"adik-beradik kau")
    .replaceAll("{spouse}",spouse?firstNameOf(spouse.name):"pasangan kau")
    .replaceAll("{interest}",lowFirst((g.interests||[])[0]||"benda kegemaran kau"))
    .replaceAll("{talent}",lowFirst(g.talent||"benda yang kau pandai"))
    .replaceAll("{customer}",customerLabel(g.job?.title||null))
    .replaceAll("{name}",g.nameShort);
}
function packBeatSeenIds(g:Game):Set<string> {
  const ids=new Set<string>();
  for (const s of g.seenStoryTemplateIds||[]) ids.add(s.id);
  for (const s of g.storyBeatHistory||[]) ids.add(s.templateId);
  return ids;
}
function choosePackBeat(g:Game):{id:string;cat:string;text:string}|null {
  const seen=packBeatSeenIds(g);
  const recent=g.recentStoryCategories||[];
  const pool=PACK_BEATS.filter(b=>g.age>=b.min&&g.age<=b.max&&!seen.has(b.id)
    &&packNeedOk(g,b.need)&&packPlaceholdersOk(g,b.text)
    &&!(g.age<7&&ADULT_REFLECTION_RE.test(b.text)));
  if (!pool.length) return null;
  const weighted=pool.map(b=>({b,w:((b.rare||b.need==="rare")?0.35:1)
    *(recent[recent.length-1]===b.cat?0.25:1)}));
  let roll=nextRandom(g)*weighted.reduce((s,x)=>s+x.w,0);
  let chosen=weighted[weighted.length-1].b;
  for (const x of weighted){ roll-=x.w; if (roll<=0){ chosen=x.b; break; } }
  return {id:chosen.id,cat:chosen.cat,text:packFill(g,chosen.text)};
}
function packPopupEvent(g:Game,moneyCooldown:boolean):PendingEvent|null {
  const recent=g.recentEventCategories||[];
  const pool=PACK_POPUPS.filter(p=>g.age>=p.min&&g.age<=p.max
    &&packNeedOk(g,p.need)&&!(moneyCooldown&&p.money)
    &&(p.repeatable
      ? g.age-(g.lastSeen[p.id]??-99)>=(p.cooldown||8)
      : !g.seen.includes(p.id))
    &&packPlaceholdersOk(g,p.title)&&packPlaceholdersOk(g,p.text)
    &&p.choices.every(c=>packPlaceholdersOk(g,c.label)&&packPlaceholdersOk(g,c.outcome)));
  if (!pool.length) return null;
  const weighted=pool.map(p=>({p,w:(p.rare?0.35:1)
    *(recent[recent.length-1]===p.cat?0.2:1)}));
  let roll=nextRandom(g)*weighted.reduce((s,x)=>s+x.w,0);
  let chosen=weighted[weighted.length-1].p;
  for (const x of weighted){ roll-=x.w; if (roll<=0){ chosen=x.p; break; } }
  return {id:chosen.id,category:chosen.cat,title:packFill(g,chosen.title),
    text:packFill(g,chosen.text),
    choices:chosen.choices.map(c=>({label:packFill(g,c.label),
      outcome:packFill(g,c.outcome),eff:parseEffCode(c.effCode)}))};
}
function packArcEvent(g:Game,arcId:string,stage:number,prev:string):PendingEvent|null {
  const arc=PACK_ARCS.find(a=>a.id===arcId);
  if (!arc||stage<0||stage>=arc.stages.length) return null;
  if (stage>0&&!prev) return null; /* {prev} wajib ada nilai sah */
  if (!packNeedOk(g,arc.need)) return null;
  const st=arc.stages[stage];
  if (!packPlaceholdersOk(g,st.title,prev)||!packPlaceholdersOk(g,st.text,prev)
      ||!st.choices.every(c=>packPlaceholdersOk(g,c.label,prev)
        &&packPlaceholdersOk(g,c.outcome,prev))) return null;
  return {id:`pack-arc:${arc.id}:${stage}`,category:arc.title,
    title:packFill(g,st.title,prev),text:packFill(g,st.text,prev),
    choices:st.choices.map(c=>({label:packFill(g,c.label,prev),
      outcome:packFill(g,c.outcome,prev),
      eff:{...parseEffCode(c.effCode),
        flags:{pack_arc_id:arc.id,pack_arc_stage:stage,
          pack_arc_prev:lowFirst(packFill(g,c.label,prev))}}}))};
}
function startPackArc(g:Game):PendingEvent|null {
  const cur=packArcState(g);
  if (cur&&cur.id) return null; /* satu arc pek aktif pada satu masa */
  const done=new Set(cur?.done||[]);
  const pool=PACK_ARCS.filter(a=>!done.has(a.id)&&g.age>=a.min&&g.age<=a.max
    &&packNeedOk(g,a.need));
  if (!pool.length) return null;
  const arc=pool[Math.floor(nextRandom(g)*pool.length)];
  const ev=packArcEvent(g,arc.id,0,"");
  if (!ev) return null;
  setPackArcState(g,{id:arc.id,stage:0,prev:"",done:[...done]});
  return ev;
}
function packContentViolations():string[] {
  const out:string[]=[]; const ids=new Set<string>();
  const claim=(id:string)=>{ if(ids.has(id)) out.push(`ID berulang: ${id}`); ids.add(id); };
  for (const e of EVENTS) claim(e.id);
  for (const t of STORY_TEMPLATES) claim(t.id);
  for (const b of PACK_BEATS){ claim(b.id);
    if (b.min>b.max) out.push(`${b.id}: julat umur terbalik`);
    for (const m of b.text.matchAll(/\{(\w+)\}/g))
      if (!PACK_PLACEHOLDERS.has(m[1])) out.push(`${b.id}: placeholder {${m[1]}} tidak dikenali`);
  }
  for (const p of PACK_POPUPS){ claim(p.id);
    if (p.choices.length<2) out.push(`${p.id}: pilihan kurang 2`);
    for (const m of (p.title+p.text+p.choices.map(c=>c.label+c.outcome).join(" ")).matchAll(/\{(\w+)\}/g))
      if (!PACK_PLACEHOLDERS.has(m[1])) out.push(`${p.id}: placeholder {${m[1]}} tidak dikenali`);
  }
  for (const a of PACK_ARCS){ claim(a.id);
    if (a.stages.length<2) out.push(`${a.id}: peringkat kurang 2`);
    a.stages.forEach((s,i)=>{
      if (s.choices.length<2) out.push(`${a.id} peringkat ${i}: pilihan kurang 2`);
      if (i===0&&(s.text.includes("{prev}")||s.title.includes("{prev}")))
        out.push(`${a.id}: {prev} pada peringkat pertama`);
    });
  }
  return out;
}
/* ===== CERITA UMUR 0–6 =====
   Beat perkembangan bukan lagi skrip tetap ikut umur. Setiap umur
   1–5 ada pool besar (teras tanpa syarat khas sahaja sudah melebihi
   14), pencapaian utama ada julat umur yang dipilih sekali untuk
   hidup ini dan disimpan dalam flags, dan beat bersyarat hanya
   layak bila keadaan itu memang wujud dalam simpanan: adik-beradik
   dan umur mereka, penjagaan datuk/nenek/pengasuh/taska, kerja syif
   atau pejabat Mak/Ayah, kampung/taman/bandar, negeri, pendapatan
   keluarga, sifat, dan benda konkrit yang budak tu asyik buat.
   Setiap tahun gabungan satu beat perkembangan + satu momen
   keluarga kecil, kedua-duanya melalui anti-ulang rentas hidup
   (belum pernah dilihat diutamakan, lepas tu paling lama tak keluar).
   Suara konkrit masa kini: tiada renungan dewasa, tiada label
   bakat/minat, tiada duit. Log lama tidak disentuh. */
type EarlyCtx = {
  age:number; state:string; family:string; parent:string; penjaga:string;
  motherAlive:boolean; fatherAlive:boolean; syifParent:string|null;
  pejabatParent:string|null; sibling:string|null; siblingDiff:number;
  siblingCount:number; datuk:string|null; care:string; workMak:string;
  workAyah:string; place:"kampung"|"taman"|"bandar"; personality:string[];
  interest:string; tadikaMula:number; adaKucing:boolean;
  milestones:Record<string,number>;
};
type EarlyBeat = { id:string; min:number; max:number; tag:string; need?:string;
  text:(c:EarlyCtx)=>string };
const EB = (id:string,min:number,max:number,tag:string,
  text:(c:EarlyCtx)=>string,need?:string):EarlyBeat =>
  ({id,min,max,tag,text,need});
function earlyMilestones(rng:Rng):Record<string,number> {
  const pickAge=(rows:[number,number][])=>{
    let roll=rng(); for (const [age,p] of rows){ roll-=p; if (roll<=0) return age; }
    return rows[rows.length-1][0];
  };
  return {
    langkah:pickAge([[1,.78],[2,.22]]),
    perkataan:pickAge([[1,.70],[2,.30]]),
    duaPerkataan:pickAge([[2,.75],[3,.25]]),
    ayatPenuh:pickAge([[3,.45],[4,.40],[5,.15]]),
    tandas:pickAge([[2,.35],[3,.45],[4,.20]]),
    basikalTiga:pickAge([[3,.60],[4,.40]]),
    basikalRoda:pickAge([[4,.35],[5,.45],[6,.20]]),
    huruf:pickAge([[4,.30],[5,.50],[6,.20]]),
    tulisNama:pickAge([[5,.65],[6,.35]]),
    gigiPertama:pickAge([[0,.55],[1,.45]]),
    gigiPenuh:pickAge([[2,.55],[3,.45]]),
    gigiLonggar:pickAge([[6,.40],[7,.35],[8,.25]]),
    taliKasut:pickAge([[5,.50],[6,.50]]),
  };
}
/* Senario penjagaan/kerja ditetapkan sekali dan disimpan; simpanan
   lama umur ≤6 dapat senario deterministik ikut seed, log lama kekal. */
function ensureEarlyFlags(g:Game){
  if (g.flags.awal_senario) return;
  const rng=mulberry32(((g.seed||1)^0xea117)>>>0);
  const adaDatuk=(g.npcs||[]).some(n=>n.relationToPlayer==="Datuk/Nenek"&&npcActive(n));
  const scenarios:[string,string,string,string][] = [
    ["mak-rumah","mak-ayah","rumah",rng()<0.5?"pejabat":"syif"],
    ["ayah-rumah","mak-ayah",rng()<0.5?"pejabat":"syif","rumah"],
    ["syif-bergilir","mak-ayah","syif","pejabat"],
    ["dua-pejabat-pengasuh","pengasuh","pejabat","pejabat"],
    ["dua-kerja-taska","taska",rng()<0.5?"syif":"pejabat","pejabat"],
    ...(adaDatuk?[["dua-pejabat-datuk","datuk-nenek","pejabat","syif"] as
      [string,string,string,string]]:[]),
  ];
  const [senario,care,workMak,workAyah]=scenarios[Math.floor(rng()*scenarios.length)];
  g.flags.awal_senario=senario; g.flags.awal_penjagaan=care;
  g.flags.awal_kerja_mak=workMak; g.flags.awal_kerja_ayah=workAyah;
  const ms=earlyMilestones(rng);
  for (const [k,v] of Object.entries(ms)) g.flags[`awal_umur_${k}`]=v;
  g.flags.awal_tadika_mula = care==="taska" ? 3 : rng()<0.5?4:rng()<0.7?5:6;
}
function earlyCtxFromGame(g:Game):EarlyCtx {
  ensureEarlyFlags(g);
  const siblings=(g.npcs||[]).filter(n=>n.relationToPlayer==="Adik-beradik"&&npcActive(n))
    .sort((a,b)=>Math.abs(a.age-g.age)-Math.abs(b.age-g.age));
  const sib=siblings[0]||null;
  const gp=(g.npcs||[]).filter(n=>n.relationToPlayer==="Datuk/Nenek"&&npcActive(n))
    .sort((a,b)=>(b.closeness||0)-(a.closeness||0))[0]||null;
  const care=String(g.flags.awal_penjagaan||"mak-ayah");
  const parent=g.mother.alive?"Mak":g.father.alive?"Ayah":guardianLabel(g);
  const datuk=gp?grandparentLabel(gp):null;
  const penjaga = care==="datuk-nenek"&&datuk ? datuk
    : care==="pengasuh" ? "pengasuh kau"
    : care==="taska" ? (g.age<4?"cikgu taska kau":"cikgu tadika kau")
    : parent;
  const workMak=String(g.flags.awal_kerja_mak||"pejabat");
  const workAyah=String(g.flags.awal_kerja_ayah||"pejabat");
  const density=g.worldState?.area?.density;
  const milestones:Record<string,number>={};
  for (const k of Object.keys(earlyMilestones(()=>0.5)))
    milestones[k]=Number(g.flags[`awal_umur_${k}`]??1);
  return {
    age:g.age, state:g.state, family:g.family, parent, penjaga,
    motherAlive:g.mother.alive, fatherAlive:g.father.alive,
    syifParent: workMak==="syif"&&g.mother.alive ? "Mak"
      : workAyah==="syif"&&g.father.alive ? "Ayah" : null,
    pejabatParent: workMak==="pejabat"&&g.mother.alive ? "Mak"
      : workAyah==="pejabat"&&g.father.alive ? "Ayah" : null,
    sibling:sib?`${siblingLabel(g,sib)} ${firstNameOf(sib.name)}`:null,
    siblingDiff:sib?sib.age-g.age:0, siblingCount:siblings.length,
    datuk, care, workMak, workAyah,
    place: typeof density==="number" ? density>=65?"bandar":density<=42?"kampung":"taman"
      : RURAL_STATES.includes(g.state)?"kampung":"taman",
    personality:g.personality||[], interest:(g.interests||[])[0]||"",
    tadikaMula:Number(g.flags.awal_tadika_mula||4),
    adaKucing:(g.worldState?.entities||[]).some(e=>e.alive&&e.kind==="cat"),
    milestones,
  };
}
function earlyNeedMet(need:string,c:EarlyCtx):boolean {
  const ms=c.milestones;
  if (need.startsWith("minat:")) return c.interest.toLowerCase()===need.slice(6);
  switch(need){
    case "sibling": return !!c.sibling;
    case "tunggal": return c.siblingCount===0;
    case "sibling-dekat": return !!c.sibling&&Math.abs(c.siblingDiff)<=3;
    case "sibling-besar": return !!c.sibling&&c.siblingDiff>=5;
    case "datuk-care": return c.care==="datuk-nenek"&&!!c.datuk;
    case "datuk": return !!c.datuk;
    case "pengasuh": return c.care==="pengasuh";
    case "taska": return c.care==="taska";
    case "syif": return !!c.syifParent;
    case "pejabat": return !!c.pejabatParent;
    case "kampung": return c.place==="kampung";
    case "taman": return c.place==="taman";
    case "bandar": return c.place==="bandar";
    case "pantai-timur": return ["Kelantan","Terengganu","Pahang"].includes(c.state);
    case "sabah": return c.state==="Sabah";
    case "sarawak": return c.state==="Sarawak";
    case "pantai": return COASTAL_STATES.includes(c.state);
    case "b40": return c.family==="B40";
    case "m40": return c.family==="M40";
    case "t20": return c.family==="T20";
    case "pemalu": return c.personality.includes("Pemalu")||c.personality.includes("Pendiam");
    case "aktif": return c.personality.includes("Peramah")||c.personality.includes("Berani");
    case "mak": return c.motherAlive;
    case "ayah": return c.fatherAlive;
    case "dua-ibu-bapa": return c.motherAlive&&c.fatherAlive;
    case "tadika": return c.age>=c.tadikaMula;
    case "belum-tadika": return c.age<c.tadikaMula;
    case "kucing": return c.adaKucing;
    case "ms-langkah": return c.age===ms.langkah;
    case "lepas-langkah": return c.age>ms.langkah;
    case "ms-perkataan": return c.age===ms.perkataan;
    case "ada-perkataan": return c.age>=ms.perkataan;
    case "ms-dua": return c.age===ms.duaPerkataan;
    case "ada-dua": return c.age>=ms.duaPerkataan;
    case "ms-ayat": return c.age===ms.ayatPenuh;
    case "ada-ayat": return c.age>=ms.ayatPenuh;
    case "ms-tandas": return c.age===ms.tandas;
    case "ada-tandas": return c.age>=ms.tandas;
    case "ms-basikal3": return c.age===ms.basikalTiga;
    case "ms-basikalroda": return c.age===ms.basikalRoda;
    case "ada-basikalroda": return c.age>=ms.basikalRoda;
    case "ms-huruf": return c.age===ms.huruf;
    case "ada-huruf": return c.age>=ms.huruf;
    case "ms-tulis": return c.age===ms.tulisNama;
    case "ada-tulis": return c.age>=ms.tulisNama;
    case "ms-gigi1": return c.age===ms.gigiPertama||(c.age===1&&ms.gigiPertama===0);
    case "ms-gigipenuh": return c.age===ms.gigiPenuh;
    case "ada-gigipenuh": return c.age>=ms.gigiPenuh;
    case "ms-gigilonggar": return c.age===ms.gigiLonggar;
    case "ms-tali": return c.age===ms.taliKasut;
    case "ada-tali": return c.age>=ms.taliKasut;
    default: return false; /* syarat tiada dalam simpanan = tidak layak */
  }
}
const earlyEligible=(b:EarlyBeat,c:EarlyCtx)=>
  c.age>=b.min&&c.age<=b.max
  &&(!b.need||b.need.split(",").every(n=>earlyNeedMet(n.trim(),c)));

const EARLY_BEATS:EarlyBeat[]=[
/* ---- umur 0 ---- */
EB("awal0-senyum-agah",0,0,"agah",c=>`${c.parent} agah kau dari tepi buaian dan kau senyum lebar sampai kaki menendang-nendang. Bila ${c.parent} berhenti, kau bunyi 'eh' minta lagi.`),
EB("awal0-berguling",0,0,"berguling",c=>`Kau berguling dari perut ke belakang atas tikar, lepas tu terkejut sendiri. ${c.parent} tepuk tangan, kau cuba berguling sekali lagi ke arah suara dia.`),
EB("awal0-duduk-bantal",0,0,"duduk",c=>`${c.parent} dudukkan kau bersandar pada bantal sofa. Kau tegak sekejap, goyang, lepas tu rebah perlahan atas bantal sambil gelak.`),
EB("awal0-capai-main",0,0,"capai",c=>`Mainan yang berbunyi loceng kecil tu kau capai dengan dua-dua belah tangan. Bila bunyi, kau goyang lagi kuat sampai mainan tu terlepas ke lantai.`),
EB("awal0-pegang-jari",0,0,"pegang",c=>`Jari ${c.parent} kau genggam kuat-kuat dan tak lepas. Bila dia cuba tarik perlahan, kau tarik balik macam itu benda paling penting dalam rumah.`),
EB("awal0-tengok-kipas",0,0,"kipas",c=>`Kipas siling jadi benda paling menarik dalam rumah. Kau tengok dia berpusing lama-lama, mulut terbuka sikit, sampai ${c.parent} gelak dan alih muka kau ke arah dia.`),
EB("awal0-oceh",0,0,"oceh",c=>`Bunyi 'ba-ba, ma-ma' keluar dari mulut kau masa ${c.parent} tengah lipat kain. Dia jawab balik bunyi yang sama, kau balas lagi kuat.`),
EB("awal0-bubur",0,0,"bubur",c=>`${c.parent} suap bubur cair pertama dengan sudu kecil. Muka kau berkerut rasa benda baharu, lepas tu mulut terbuka lagi minta suapan kedua.`),
EB("awal0-tepuk-air",0,0,"mandi",c=>`Masa mandi dalam besen kau tepuk air sampai percik ke baju ${c.parent}. Dia kata 'amboi', kau tepuk lagi sekali sebab seronok dengar dia terkejut.`),
EB("awal0-sorok-muka",0,0,"sorok",c=>`${c.parent} tutup muka dengan kain lampin lepas tu buka sambil kata 'cak'. Kau gelak tiap kali muka dia muncul, tak jemu-jemu.`),
EB("awal0-bunyi-blender",0,0,"blender",c=>`Bunyi blender dari dapur buat kau terkejut dan menangis sekejap. ${c.parent} dukung dan tepuk belakang kau sampai bunyi tu berhenti.`),
EB("awal0-gigi",0,0,"gigi",c=>`Gigi pertama kau mula tumbuh — gusi gatal, semua benda nak digigit. ${c.parent} periksa mulut kau dan senyum nampak putih kecil tu.`,"ms-gigi1"),
EB("awal0-sibling-agah",0,0,"sibling",c=>`${c.sibling} baring sebelah kau atas tikar dan buat muka pelik-pelik. Kau tengok lama, lepas tu gelak sampai ${c.sibling} pun ikut gelak.`,"sibling"),
EB("awal0-datuk-dukung",0,0,"datuk",c=>`${c.datuk} dukung kau jalan perlahan keliling ruang tamu sambil tepuk punggung kau ikut rentak. Kau tertidur atas bahu dia.`,"datuk"),
EB("awal0-syif-balik",0,0,"syif",c=>`${c.syifParent} balik kerja syif masa kau dah tidur. Dia tengok muka kau lama-lama tepi buaian, lepas tu betulkan selimut kau perlahan-lahan.`,"syif"),
/* ---- umur 1: teras ---- */
EB("awal1-tepuk-amai",1,1,"tepuk",c=>`Kau dah pandai tepuk amai-amai ikut rentak lagu ${c.parent}. Tangan kau tepuk tak kena sangat, tapi bila lagu berhenti kau berhenti juga dan tunggu dia mula lagi.`),
EB("awal1-periuk-sudu",1,1,"dapur",c=>`Di dapur kau duduk atas lantai ketuk periuk kecil dengan sudu kayu. Bunyi dia kuat satu rumah, ${c.parent} bagi kau penutup periuk pula jadi gendang kedua.`),
EB("awal1-bubur-comot",1,1,"bubur",c=>`Bubur dalam mangkuk kau korek dengan tangan dan sapu ke muka sendiri. ${c.parent} lap pipi kau, kau hulur tangan comot tu ke muka dia pula.`),
EB("awal1-merangkak-plastik",1,1,"merangkak",c=>`Bunyi plastik makanan dari dapur buat kau merangkak laju ke arah bunyi tu. ${c.parent} gelak kata telinga kau lagi tajam daripada semua orang dalam rumah.`),
EB("awal1-pegang-baju-tetamu",1,1,"tetamu",c=>`Ada tetamu yang jarang datang rumah dan kau pegang baju ${c.parent} kuat-kuat sambil sorok muka separuh. Lepas lama sikit baru kau berani tengok orang tu dari tepi.`),
EB("awal1-tunjuk-nak",1,1,"tunjuk",c=>`Kau tunjuk cawan atas meja sambil bunyi 'eh, eh' sampai ${c.parent} faham kau nak air. Bila cawan sampai tangan, kau minum puas-puas macam orang besar.`),
EB("awal1-sorok-kain",1,1,"sorok",c=>`Kain selimut kecil kau tarik tutup muka sendiri, lepas tu buka sambil gelak. ${c.parent} buat-buat terkejut tiap kali, dan permainan tu ulang sepuluh kali.`),
EB("awal1-jatuh-sudu",1,1,"jatuh",c=>`Sudu atas kerusi makan kau jatuhkan ke lantai, ${c.parent} kutip bagi balik. Kau jatuhkan lagi sambil tengok muka dia — permainan ni kau yang menang.`),
EB("awal1-roti-dua-tangan",1,1,"roti",c=>`Roti sekeping kau pegang dengan dua-dua belah tangan dan gigit bucu dia perlahan-lahan. Serdak penuh atas baju, kau kutip serdak tu satu-satu masuk mulut.`),
EB("awal1-tepuk-air-besen",1,1,"mandi",c=>`Dalam besen mandi kau tepuk air sampai basah lantai bilik air. ${c.parent} letak itik getah depan kau dan kau kejar itik tu keliling besen.`),
EB("awal1-buka-bekas",1,1,"bekas",c=>`Bekas plastik kosong atas lantai kau buka tutup, buka tutup, sampai penutup dia kau gigit. ${c.parent} letak blok kecil dalam bekas tu, kau tuang semua keluar.`),
EB("awal1-goyang-lagu",1,1,"lagu",c=>`Lagu dari radio dapur buat badan kau goyang kiri kanan sambil duduk. ${c.parent} tepuk tangan ikut rentak dan kau goyang lagi kuat.`),
EB("awal1-panjat-bantal",1,1,"panjat",c=>`Bantal sofa kau panjat satu-satu sampai dapat duduk atas timbunan dia. ${c.parent} pegang belakang kau, kau lambai tangan macam dah sampai puncak.`),
EB("awal1-blok-baldi",1,1,"blok",c=>`Blok warna-warni kau masukkan dalam baldi kecil satu-satu, lepas tu tuang semua atas tikar. Bunyi blok jatuh tu yang kau tunggu sebenarnya.`),
EB("awal1-hulur-makan",1,1,"makan",c=>`Masa ${c.parent} makan, kau hulur tangan minta rasa lauk dalam pinggan dia. Dia bagi nasi sebutir dua, kau kunyah lama-lama macam sedap sangat.`),
EB("awal1-tidur-dada",1,1,"tidur",c=>`Lepas minum susu kau tertidur atas dada ${c.parent} dengan tangan pegang baju dia. Dia duduk diam tak bergerak takut kau terjaga.`),
EB("awal1-cermin",1,1,"cermin",c=>`Depan cermin almari kau tepuk bayang sendiri dan gelak. Bila ${c.parent} muncul dalam cermin sebelah kau, kau toleh cari dia yang betul.`),
EB("awal1-berpaut-meja",1,1,"berpaut",c=>`Kau berpaut pada tepi meja dan jalan menyusur keliling dia perlahan-lahan. Sampai hujung meja kau berhenti, fikir, lepas tu pusing balik ikut jalan sama.`),
EB("awal1-langkah-sofa",1,1,"langkah",c=>`Langkah pertama kau tahun ni — dari sofa ke tangan ${c.parent}, dua tiga langkah goyang lepas tu jatuh duduk. Orang rumah jerit seronok, kau gelak dan cuba bangun lagi.`,"ms-langkah"),
EB("awal1-langkah-pintu",1,1,"langkah",c=>`${c.parent} duduk atas lantai hulur dua-dua belah tangan dan kau lepaskan pintu bilik, jalan terhuyung-hayang ke arah dia. Sampai je kau terus rebah dalam pelukan dia.`,"ms-langkah"),
EB("awal1-langkah-sibling",1,1,"langkah",c=>`${c.sibling} goyang mainan berbunyi dari hujung tikar dan kau lepaskan sofa, melangkah ke arah bunyi tu. ${c.parent} ikut dari belakang dengan tangan sedia sambut.`,"ms-langkah,sibling"),
EB("awal1-perkataan-mak",1,1,"perkataan",c=>`Perkataan pertama kau keluar jelas tahun ni masa ${c.parent} masuk pintu — satu perkataan je, tapi dia ulang berkali-kali dan telefon orang rumah suruh dengar.`,"ms-perkataan"),
EB("awal1-perkataan-air",1,1,"perkataan",c=>`Kau tunjuk cawan dan sebut perkataan untuk air dengan bunyi yang orang rumah faham. ${c.parent} bagi air sambil sebut perkataan tu betul-betul, kau ikut separuh bunyi dia.`,"ms-perkataan"),
EB("awal1-perkataan-bola",1,1,"perkataan",c=>`Bola kecil bergolek bawah kerusi dan kau sebut nama benda tu sambil tunjuk bawah kerusi. ${c.parent} kutipkan bola tu dan kau sebut lagi sekali dengan bangga.`,"ms-perkataan"),
EB("awal1-gigi",1,1,"gigi",c=>`Gigi pertama kau tumbuh tahun ni dan gusi kau gatal — sudu, mainan, jari sendiri semua nak digigit. ${c.parent} bagi kau gigit kain bersih yang disejukkan.`,"ms-gigi1"),
EB("awal1-sibling-main",1,1,"sibling",c=>`${c.sibling} susun blok jadi menara dan kau robohkan menara tu dengan sekali tepuk. ${c.sibling} buat-buat marah, lepas tu susun menara lagi tinggi untuk kau robohkan.`,"sibling"),
EB("awal1-tunggal-patung",1,1,"tunggal",c=>`Anak patung dan kereta mainan kau susun atas tikar menghadap kau macam penonton. ${c.parent} duduk sebelah jadi penonton paling besar, kau tepuk tangan untuk semua.`,"tunggal"),
EB("awal1-datuk-care",1,1,"datuk",c=>`Siang hari kau duduk dengan ${c.datuk} — dia suap bubur perlahan-lahan dan agah kau di beranda. Petang ${c.parent} ambil kau, kau lambai tangan ke arah ${c.datuk} dari dukungan.`,"datuk-care"),
EB("awal1-pengasuh",1,1,"pengasuh",c=>`${c.parent} hantar kau ke rumah ${c.penjaga} pagi-pagi dengan beg kecil berisi susu dan kain selimut. Petang masa ${c.parent} ambil, kau hulur dua-dua belah tangan minta dukung.`,"pengasuh"),
EB("awal1-taska",1,1,"taska",c=>`Di taska kau main blok atas tikar dengan budak-budak lain dan menangis sekejap masa ${c.parent} pergi. Petang dia datang ambil, kau merangkak laju ke arah pintu.`,"taska"),
EB("awal1-syif-pagi",1,1,"syif",c=>`${c.syifParent} balik kerja syif pagi ni dan terus dukung kau sebelum tukar baju. Kau tepuk muka dia dengan tangan kecil, dia gelak walaupun mata mengantuk.`,"syif"),
EB("awal1-kampung-ayam",1,1,"kampung",c=>`Di halaman rumah kampung kau tengok ayam jiran jalan dekat pagar dari dukungan ${c.parent}. Ayam tu bunyi, kau terkejut pegang baju ${c.parent} kuat-kuat.`,"kampung"),
EB("awal1-bandar-tingkap",1,1,"bandar",c=>`Dari tingkap rumah kau tengok lampu kereta lalu di bawah sambil ${c.parent} dukung. Bunyi hon buat kau toleh, lepas tu kau tepuk cermin tingkap.`,"bandar"),
EB("awal1-pemalu-tetamu",1,1,"pemalu",c=>`Tetamu hulur tangan nak dukung dan kau pusing muka sorok di bahu ${c.parent}. Lepas tetamu duduk dan borak lama, baru kau berani jeling dia dari tepi.`,"pemalu"),
/* ---- umur 2: teras ---- */
EB("awal2-panjat-sofa",2,2,"panjat",c=>`Sofa ruang tamu kau panjat sendiri dan turun ikut cara kau — kaki dulu, perlahan-lahan. ${c.parent} tengok dari dapur sambil pesan jangan lompat.`),
EB("awal2-conteng-dinding",2,2,"conteng",c=>`Krayon sebatang kau jumpa dan dinding tepi pintu jadi kertas pertama kau. ${c.parent} bagi kertas besar atas lantai, kau conteng kertas tu sampai ke tepi tikar.`),
EB("awal2-bantal-busuk",2,2,"bantal",c=>`Bantal kecil kau bawa ke mana-mana — dapur, bilik air pintu, atas kereta. Masa ${c.parent} nak basuh bantal tu, kau pegang bucu dia tak lepas.`),
EB("awal2-tantrum-pasar",2,2,"pasar",c=>`Di pasar kau nak mainan yang tergantung tepi gerai dan menangis duduk atas lantai bila ${c.parent} kata bukan hari ni. Dia dukung kau keluar sambil pujuk dengan roti.`),
EB("awal2-tolak-kerusi",2,2,"kerusi",c=>`Kerusi plastik kecil kau tolak keliling ruang tamu sambil bunyi 'vroom' sendiri. Bila kerusi sangkut di tikar, kau tolak lagi kuat sampai ${c.parent} kena alihkan tikar.`),
EB("awal2-kasut-terbalik",2,2,"kasut",c=>`Kasut kau pakai sendiri pagi ni — kiri kanan tertukar. Kau jalan keliling rumah dengan kasut terbalik tu macam tak ada apa-apa yang salah.`),
EB("awal2-makan-sudu",2,2,"makan",c=>`Nasi dalam pinggan kau suap sendiri dengan sudu besar. Separuh masuk mulut, separuh atas meja, ${c.parent} lap meja sambil kata tak apa, belajar.`),
EB("awal2-siram-pokok",2,2,"siram",c=>`Gayung kecil kau isi air dan siram pokok tepi rumah sampai kasut kau basah. Pokok tu dapat air sikit, kaki kau dapat air banyak.`),
EB("awal2-main-air-besen",2,2,"air",c=>`Besen air di bilik air jadi kolam kau petang ni. Kau duduk dalam dia tepuk air, ${c.parent} duduk tepi besen basah baju sebelah.`),
EB("awal2-zip-beg",2,2,"beg",c=>`Beg ${c.parent} atas kerusi kau buka zip dia dan keluarkan semua isi satu-satu. Dompet, kunci, tisu — semua tersusun atas lantai ikut cara kau.`),
EB("awal2-ikut-sapu",2,2,"sapu",c=>`Penyapu kecil kau pegang dan ikut ${c.parent} sapu dapur. Sampah yang dia kumpul kau sapu bersepah balik, dia gelak dan kumpul semula.`),
EB("awal2-naik-tangga",2,2,"tangga",c=>`Tangga rumah kau naik satu-satu sambil berpaut pada dinding. Sampai atas kau duduk dan tepuk tangan untuk diri sendiri, ${c.parent} tepuk sama dari bawah.`),
EB("awal2-sorok-langsir",2,2,"sorok",c=>`Kau sorok belakang langsir dengan kaki terkeluar jelas-jelas. ${c.parent} buat-buat cari keliling rumah, kau gelak sampai langsir bergoyang.`),
EB("awal2-bagi-makan-patung",2,2,"patung",c=>`Anak patung kau dudukkan atas kerusi kecil dan suap nasi mainan dengan sudu. Bila nasi tumpah, kau lap mulut patung tu dengan kain.`),
EB("awal2-kumpul-daun",2,2,"daun",c=>`Daun kering di halaman kau kumpul masuk poket seluar sampai poket kembung. Balik dalam rumah ${c.parent} keluarkan daun tu satu-satu atas meja.`),
EB("awal2-pusing-lagu",2,2,"lagu",c=>`Lagu kegemaran kau bunyi dan kau pusing-pusing di tengah ruang tamu sampai jatuh duduk. Lepas tu bangun dan pusing lagi, ${c.parent} kira berapa kali kau jatuh.`),
EB("awal2-buka-bekas-blok",2,2,"blok",c=>`Blok kau susun dalam bekas ikut warna yang kau suka, lepas tu tuang semua dan mula semula. ${c.parent} duduk sebelah susun menara, kau robohkan menara dia.`),
EB("awal2-roti-kongsi",2,2,"roti",c=>`Roti dalam tangan kau koyak dua dan hulur separuh pada ${c.parent}. Dia makan bahagian dia betul-betul, kau tengok puas hati lepas tu makan bahagian kau.`),
EB("awal2-langkah-akhirnya",2,2,"langkah",c=>`Langkah pertama kau tahun ni — kau lepaskan tepi sofa dan jalan ke arah ${c.parent} dengan tangan terangkat dua-dua belah. Jatuh dalam pelukan dia, orang rumah jerit seronok.`,"ms-langkah"),
EB("awal2-perkataan-akhirnya",2,2,"perkataan",c=>`Perkataan pertama yang jelas keluar tahun ni masa kau tunjuk benda yang kau nak. ${c.parent} ulang perkataan tu berkali-kali dan kau sebut lagi sambil senyum.`,"ms-perkataan"),
EB("awal2-dua-perkataan",2,2,"dua",c=>`Kau mula gabung dua perkataan tahun ni — 'nak susu', 'nak pergi' — sambil tarik tangan ${c.parent}. Orang rumah faham maksud kau sebelum ayat habis.`,"ms-dua"),
EB("awal2-dua-apa-tu",2,2,"dua",c=>`'Apa tu?' jadi ayat kegemaran kau tahun ni. Kau tunjuk kipas, tunjuk cicak, tunjuk kereta lalu — semua benda kau tanya, ${c.parent} jawab satu-satu.`,"ms-dua"),
EB("awal2-tandas-pot",2,2,"tandas",c=>`Bekas tandas kecil warna terang diletak tepi bilik air untuk kau. Kau duduk atas dia dengan baju penuh sambil baca buku bergambar, ${c.parent} tepuk tangan bila kau cuba.`,"ms-tandas"),
EB("awal2-tandas-ikut",2,2,"tandas",c=>`Kau mula ikut ${c.parent} ke tandas dan duduk atas bekas kecil kau sendiri. Kadang-kadang menjadi, kadang-kadang kau bangun dan lari main balik.`,"ms-tandas"),
EB("awal2-gigi-penuh",2,2,"gigi",c=>`Gigi susu kau hampir penuh tahun ni — senyum kau nampak gigi atas bawah bila gelak. ${c.parent} gosok gigi kau dengan berus kecil, kau gigit berus tu.`,"ms-gigipenuh"),
EB("awal2-tendang-bola",2,2,"bola",c=>`Bola kecil di halaman kau tendang ke arah ${c.parent} dan kejar bola tu sama laju. Tendangan kedua kena pasu bunga, korang dua-dua terkejut lepas tu gelak.`,"lepas-langkah"),
EB("awal2-selipar-parent",2,2,"selipar",c=>`Selipar ${c.parent} kau sarung dan jalan keliling rumah bunyi seret-seret. Selipar tu tercabut di dapur, kau pakai balik dan sambung jalan.`,"lepas-langkah"),
EB("awal2-sebut-gambar",2,2,"gambar",c=>`Buku bergambar atas riba ${c.parent}, kau tunjuk gambar kucing dan sebut nama dia. Gambar ayam pun kau kata kucing, dia betulkan sambil gelak.`,"ada-perkataan"),
EB("awal2-sibling-ikut",2,2,"sibling",c=>`${c.sibling} lari keliling halaman dan kau ikut dari belakang separuh jalan, lepas tu duduk atas rumput penat. ${c.sibling} patah balik dan duduk sebelah kau.`,"sibling,lepas-langkah"),
EB("awal2-sibling-besar",2,2,"sibling",c=>`${c.sibling} yang dah besar tolong pakaikan kasut kau pagi ni. Kau hulur kaki sebelah lagi sebelum dia minta, macam dah hafal rutin tu.`,"sibling-besar"),
EB("awal2-datuk-care",2,2,"datuk",c=>`Siang dengan ${c.datuk}, kau ikut dia siram pokok dan pegang gayung kecil sendiri. Petang ${c.parent} ambil kau, baju kau basah sikit dan kau cerita dengan bunyi dan tunjuk-tunjuk.`,"datuk-care"),
EB("awal2-pengasuh-kawan",2,2,"pengasuh",c=>`Di rumah ${c.penjaga} ada budak lain sebaya kau main blok sebelah-sebelah. Korang main sendiri-sendiri dulu, lepas tu berebut blok merah yang sama.`,"pengasuh"),
EB("awal2-taska-lagu",2,2,"taska",c=>`Di taska kau ikut tepuk tangan masa lagu pagi walaupun rentak kau lambat sikit. Balik rumah kau tepuk tangan sendiri depan ${c.parent} minta dia nyanyi.`,"taska"),
EB("awal2-syif-sarapan",2,2,"syif",c=>`${c.syifParent} balik kerja syif dan suap kau sarapan sebelum dia tidur. Kau duduk atas riba dia makan roti, dia menguap sambil lap mulut kau.`,"syif"),
EB("awal2-kampung-tanah",2,2,"kampung",c=>`Di halaman kampung kau korek tanah dengan sudu plastik dan jumpa cacing. Kau jerit tunjuk pada ${c.parent}, dia kata letak balik cacing tu elok-elok.`,"kampung"),
EB("awal2-taman-gelongsor",2,2,"taman",c=>`Gelongsor kecil di taman perumahan kau naik tangga dia berpaut kuat-kuat. ${c.parent} sambut di bawah, kau terus pusing nak naik lagi.`,"taman"),
EB("awal2-bandar-lif",2,2,"bandar",c=>`Dalam lif kau tekan butang yang ${c.parent} tunjuk dan dengar bunyi 'ting' masa pintu buka. Keluar lif kau lambai pada orang yang masuk.`,"bandar"),
EB("awal2-b40-kotak",2,2,"kotak",c=>`Kotak kadbod besar jadi rumah mainan kau minggu ni — kau masuk dalam dia bawa bantal kecil. ${c.parent} ketuk kotak tu tanya siapa dalam, kau gelak dari dalam.`,"b40"),
EB("awal2-t20-kolam-bola",2,2,"kolam-bola",c=>`Hujung minggu ${c.parent} bawa kau main kolam bola warna-warni. Kau tenggelam separuh badan dalam bola dan baling bola keluar satu-satu pada ${c.parent}.`,"t20"),
EB("awal2-aktif-panjat",2,2,"aktif",c=>`Kerusi, sofa, tangga — semua benda kau nak panjat tahun ni. ${c.parent} alih barang atas meja tinggi-tinggi dan ikut kau dari belakang keliling rumah.`,"aktif"),
/* ---- umur 3: teras ---- */
EB("awal3-kenapa",3,3,"kenapa",c=>`'Kenapa' keluar dari mulut kau untuk semua benda tahun ni — kenapa hujan, kenapa kucing tidur, kenapa ${c.parent} pakai kasut. Dia jawab satu, kau tanya lagi.`),
EB("awal3-lukis-bulatan",3,3,"lukis",c=>`Kau lukis bulatan besar atas kertas dan kata itu ${c.parent}. Ada dua titik mata dan garisan senyum, ${c.parent} tampal lukisan tu di peti sejuk.`),
EB("awal3-takut-blender",3,3,"blender",c=>`Bunyi blender buat kau tutup telinga dua-dua belah tangan dan lari duduk sebelah ${c.parent}. Bila bunyi berhenti kau intai dapur nak tengok benda apa yang bising tu.`),
EB("awal3-siram-pokok",3,3,"siram",c=>`Kau tolong siram pokok tepi rumah dengan gayung kecil sampai kasut basah. ${c.parent} kata pokok dah kenyang, kau siram tanah sebelah pokok pula.`),
EB("awal3-kawan-taman",3,3,"taman",c=>`Di taman ada budak sebaya kau main pasir sebelah-sebelah. Mula-mula korang main sendiri, lepas tu dia hulur gayung pasir dia dan korang bina timbunan sama-sama.`),
EB("awal3-masak-masak",3,3,"masak",c=>`Periuk mainan kau isi daun dan batu kecil, kacau dengan sudu kayu. Lepas tu kau hidang pada ${c.parent} dan tunggu dia pura-pura makan sampai habis.`),
EB("awal3-baju-butang",3,3,"baju",c=>`Baju kau pakai sendiri pagi ni dan butang dia senget semua. ${c.parent} betulkan butang terakhir je, yang lain dia biar sebab kau kata kau buat sendiri.`),
EB("awal3-kira-blok",3,3,"kira",c=>`Blok kau susun tinggi-tinggi sambil kira satu, dua, tiga dengan suara kuat. Menara roboh masa kiraan tujuh, kau mula kira semula dari satu.`),
EB("awal3-lipat-tuala",3,3,"lipat",c=>`Tuala kecil kau lipat jadi segi empat senget dan letak atas timbunan kain ${c.parent}. Dia kata terima kasih, kau ambil tuala lain nak lipat lagi.`),
EB("awal3-lopak-hujan",3,3,"hujan",c=>`Lepas hujan ada lopak air depan rumah dan kau pijak lopak tu dengan kasut getah. Air percik ke seluar, ${c.parent} jerit dari pintu suruh masuk mandi.`),
EB("awal3-lagu-separuh",3,3,"lagu",c=>`Lagu pendek kau hafal separuh dan nyanyi bahagian yang kau ingat kuat-kuat. Bahagian yang lupa kau ganti dengan bunyi sendiri, ${c.parent} sambung lirik dia.`),
EB("awal3-gunting-jalur",3,3,"gunting",c=>`Gunting tumpul dalam tangan kau, kertas surat khabar lama kau potong jadi jalur-jalur kecil. ${c.parent} duduk sebelah pegang kertas, jalur tu bersepah atas tikar.`),
EB("awal3-basuh-tangan",3,3,"basuh",c=>`Sabun di sinki kau pam banyak-banyak sampai buih penuh dua-dua belah tangan. Kau basuh tangan lama-lama sebab seronok main buih, ${c.parent} kena panggil makan dua kali.`),
EB("awal3-kacang-kapas",3,3,"kacang",c=>`Kacang hijau atas kapas basah dalam cawan plastik kau tengok tiap pagi. Bila akar putih keluar, kau panggil ${c.parent} tengok macam berita besar.`),
EB("awal3-sorok-kira",3,3,"sorok",c=>`Main sorok-sorok kau yang kira — satu, dua, tiga, terus buka mata cari ${c.parent}. Dia sorok belakang pintu dengan kaki nampak, kau jumpa dia cepat sangat.`),
EB("awal3-beg-pasar",3,3,"pasar",c=>`Di pasar kau bawa beg plastik paling ringan dan jalan pegang tangan ${c.parent}. Beg tu kau hayun-hayun sampai sayur dalam dia bergoyang.`),
EB("awal3-tendang-bola",3,3,"bola",c=>`Bola di halaman kau tendang pada ${c.parent} dan dia tendang balik perlahan-lahan. Sekali bola masuk longkang kering, korang dua-dua tengok bola tu lama.`),
EB("awal3-patung-tidur",3,3,"patung",c=>`Anak patung kau baringkan atas bantal kecil dan selimutkan sampai ke dagu. Kau tepuk patung tu perlahan-lahan dan bisik suruh tidur.`),
EB("awal3-susun-kasut",3,3,"kasut",c=>`Kasut tepi pintu kau susun berpasang-pasang ikut saiz. Kasut ${c.parent} paling besar di hujung, kasut kau paling kecil di depan sekali.`),
EB("awal3-makan-garpu",3,3,"makan",c=>`Mi dalam pinggan kau cucuk dengan garpu dan angkat tinggi-tinggi sebelum masuk mulut. Mi terjuntai separuh, ${c.parent} tolong gulungkan mi tu atas garpu.`),
EB("awal3-basikal-tiga",3,3,"basikal",c=>`Basikal tiga roda kau kayuh keliling halaman dengan loceng bunyi tiap selekoh. ${c.parent} jalan sebelah, kau kayuh laju sikit bila dia kata perlahan.`,"ms-basikal3"),
EB("awal3-basikal-tiga-taman",3,3,"basikal",c=>`Basikal tiga roda pertama kau kayuh di laluan taman, kaki tekan pedal separuh pusingan dulu baru dapat rentak. ${c.parent} tolak belakang sikit masa mula.`,"ms-basikal3"),
EB("awal3-ayat-pendek",3,3,"ayat",c=>`Ayat pendek tiga empat perkataan mula keluar tahun ni masa kau cerita pasal kucing tepi pagar. ${c.parent} dengar sampai habis dan tanya lagi, kau sambung cerita.`,"ms-ayat"),
EB("awal3-dua-akhirnya",3,3,"dua",c=>`Kau mula gabung dua perkataan tahun ni — 'nak air', 'pergi taman' — sambil tarik tangan ${c.parent} ke arah pintu. Orang rumah senyum dengar ayat pendek kau.`,"ms-dua"),
EB("awal3-tandas-akhirnya",3,3,"tandas",c=>`Kau mula guna tandas sendiri tahun ni dengan bekas kecil atas mangkuk tandas. Lepas siap kau panggil ${c.parent} kuat-kuat suruh tengok, bangga betul.`,"ms-tandas"),
EB("awal3-gigi-penuh",3,3,"gigi",c=>`Gigi susu kau dah hampir penuh dan senyum kau nampak semua gigi bila gelak. Berus gigi kecil kau pegang sendiri, ${c.parent} gosokkan sekali lagi lepas tu.`,"ms-gigipenuh"),
EB("awal3-sibling-lukis",3,3,"sibling",c=>`${c.sibling} lukis gambar dan kau conteng di bucu kertas dia. ${c.sibling} bagi kau kertas sendiri, lepas tu korang lukis sebelah-sebelah atas lantai.`,"sibling"),
EB("awal3-sibling-dekat-main",3,3,"sibling",c=>`Kau dan ${c.sibling} main masak-masak sama-sama — dia jadi tukang masak, kau jadi orang yang makan. Bila giliran tukar, kau hidang daun dalam pinggan mainan.`,"sibling-dekat"),
EB("awal3-tunggal-khemah",3,3,"tunggal",c=>`Selimut kau rentang atas dua kerusi jadi khemah dalam ruang tamu. ${c.parent} masuk khemah tu bawa biskut, korang makan dalam khemah sampai panas.`,"tunggal"),
EB("awal3-tadika-awal",3,3,"tadika",c=>`Di tadika kau duduk atas tikar dengar cikgu cerita buku bergambar. Balik rumah kau cerita semula gambar yang kau ingat pada ${c.parent} masa makan.`,"tadika"),
EB("awal3-belum-tadika-rumah",3,3,"rumah",c=>`Pagi-pagi kau ikut ${c.penjaga} buat kerja rumah — pegang penyapu kecil, lap meja rendah. Lepas tu kau main blok atas tikar sampai masa makan tengah hari.`,"belum-tadika"),
EB("awal3-datuk-care",3,3,"datuk",c=>`Siang di rumah ${c.datuk}, kau ikut dia bagi makan ayam tepi rumah dan tabur beras sikit-sikit. Ayam datang dekat, kau pegang baju ${c.datuk}.`,"datuk-care"),
EB("awal3-pengasuh-buku",3,3,"pengasuh",c=>`Di rumah ${c.penjaga} kau pilih buku bergambar yang sama tiap petang sebelum ${c.parent} ambil. Kau dah hafal muka surat mana ada gambar kucing.`,"pengasuh"),
EB("awal3-syif-tunggu",3,3,"syif",c=>`${c.syifParent} kerja syif malam ni dan kau tunggu dia balik sambil peluk bantal kecil. Pagi dia masuk pintu, kau lari peluk kaki dia dulu sebelum sarapan.`,"syif"),
EB("awal3-pejabat-balik",3,3,"pejabat",c=>`Petang ${c.pejabatParent} balik kerja dan kau dengar bunyi kunci pintu dari ruang tamu. Kau lari ke pintu bawa lukisan yang kau buat siang tadi.`,"pejabat"),
EB("awal3-kampung-ayam",3,3,"kampung",c=>`Ayam kampung masuk halaman dan kau kejar dia keliling pokok pisang. Ayam menang, kau balik pada ${c.parent} dengan selipar sebelah tertinggal dekat longkang.`,"kampung"),
EB("awal3-pantai-timur-keropok",3,3,"keropok",c=>`${c.parent} goreng keropok lekor petang ni dan kau tiup keropok panas dalam piring kecil. Sos dia pedas sikit, kau minum air lepas tiap gigitan.`,"pantai-timur"),
EB("awal3-sabah-tamu",3,3,"tamu",c=>`Kau ikut ${c.parent} pergi tamu pagi ni, pegang tangan dia kuat-kuat. Bau buah-buahan dan bunyi orang tawar-menawar penuh satu kawasan.`,"sabah"),
EB("awal3-sarawak-jeti",3,3,"jeti",c=>`Perahu kecil lalu depan jeti dan kau lambai pada orang dalam perahu tu. ${c.parent} pegang tangan kau dan pesan jangan dekat sangat dengan tepi.`,"sarawak"),
EB("awal3-pemalu-taman",3,3,"pemalu",c=>`Di taman kau main pasir dekat-dekat ${c.parent} dulu, tengok budak lain dari jauh. Lepas lama sikit baru kau hulur gayung pasir kau pada budak sebelah.`,"pemalu"),
EB("awal3-minat-bola",3,3,"bola",c=>`Bola kecil kau bawa ke mana-mana dalam rumah dan tendang perlahan-lahan ikut laluan ke dapur. ${c.parent} kena elak bola tu masa bawa pinggan.`,"minat:bola sepak"),
EB("awal3-minat-muzik",3,3,"lagu",c=>`Tin kosong kau ketuk ikut lagu dari radio, lepas tu berhenti bila lagu habis. ${c.parent} nyanyi lagu lain, kau ketuk tin ikut rentak baharu.`,"minat:muzik"),
EB("awal3-minat-buku",3,3,"buku",c=>`Buku bergambar kegemaran kau dah koyak sikit di bucu sebab asyik dibuka. ${c.parent} tampal dengan pita pelekat dan kau baca buku yang sama malam ni juga.`,"minat:membaca"),
/* ---- umur 4: teras ---- */
EB("awal4-lagu-kuat",4,4,"lagu",c=>`Lagu yang kau hafal kau nyanyi kuat-kuat dalam bilik air, dalam kereta, masa makan. ${c.parent} pun dah hafal lirik dia sebab dengar berkali-kali.`),
EB("awal4-gunting-garisan",4,4,"gunting",c=>`Kau gunting kertas ikut garisan yang ${c.parent} lukis — garisan dia senget, guntingan kau lagi senget. Hasil dia kau tampal atas kertas lain jadi gambar.`),
EB("awal4-masak-masak",4,4,"masak",c=>`Main masak-masak tahun ni ada menu sekali — kau sebut lauk satu-satu masa hidang pinggan mainan pada ${c.parent}. Dia order lagi, kau masak lagi.`),
EB("awal4-baju-terbalik",4,4,"baju",c=>`Baju kau pakai sendiri pagi ni terbalik depan belakang. ${c.parent} perasan masa nak keluar rumah, kau pusing baju tu sendiri tanpa buka.`),
EB("awal4-warna-blok",4,4,"blok",c=>`Blok kau susun ikut warna — merah satu baris, biru satu baris. Bila ${c.parent} letak blok kuning dalam baris merah, kau alihkan balik sambil geleng kepala.`),
EB("awal4-basuh-sayur",4,4,"sayur",c=>`Sayur dalam besen kau tolong basuh di sinki rendah, daun dia kau ramas perlahan-lahan. Air percik ke baju, ${c.parent} bagi kau kain lap kecil.`),
EB("awal4-main-pasir",4,4,"pasir",c=>`Pasir tepi rumah kau korek jadi lubang dan isi air sikit-sikit. Bila air hilang masuk pasir, kau isi lagi dan tengok dia hilang lagi.`),
EB("awal4-kira-tangga",4,4,"tangga",c=>`Naik tangga kau kira anak tangga kuat-kuat satu-satu. Sampai atas kau kata jumlah dia, lepas tu turun dan kira semula dari bawah.`),
EB("awal4-lukis-orang",4,4,"lukis",c=>`Orang lidi lukisan kau sekarang ada rambut panjang dan kasut besar. Kau lukis ${c.parent} sebelah orang tu, lagi tinggi daripada rumah dalam gambar.`),
EB("awal4-gelongsor",4,4,"gelongsor",c=>`Gelongsor di taman kau naik sendiri dan meluncur tanpa tunggu ${c.parent} sambut. Sampai bawah kau terus lari naik tangga gelongsor lagi.`),
EB("awal4-jalan-kedai",4,4,"kedai",c=>`Jalan ke kedai runcit dekat rumah kau dah hafal — selekoh mana, pokok mana. Kau jalan depan sikit tunjuk arah pada ${c.parent} macam pemandu pelancong kecil.`),
EB("awal4-kemas-mainan",4,4,"kemas",c=>`Mainan kau kemas ikut bekas — kereta satu bekas, blok satu bekas. Bila ${c.parent} masukkan blok dalam bekas kereta, kau keluarkan dan betulkan.`),
EB("awal4-khemah-selimut",4,4,"khemah",c=>`Khemah selimut bawah meja makan jadi rumah kau petang ni. Kau bawa bantal dan buku bergambar masuk, ${c.parent} ketuk meja tanya boleh masuk tak.`),
EB("awal4-ketuk-tin",4,4,"lagu",c=>`Tin biskut kosong jadi gendang kau masa ${c.parent} nyanyi lagu lama di dapur. Rentak kau lari sikit, dia ikut rentak kau pula.`),
EB("awal4-kasut-tertukar",4,4,"kasut",c=>`Kasut kau pakai sendiri dan kiri kanan tertukar lagi. Kali ni kau perasan sendiri sebab jalan rasa pelik, kau duduk dan tukar balik.`),
EB("awal4-susun-kasut",4,4,"kasut",c=>`Kasut satu rumah kau susun tepi pintu ikut saiz dari besar ke kecil. Kasut kau paling hujung, kau tepuk kasut tu macam dia menang.`),
EB("awal4-lap-meja",4,4,"lap",c=>`Lepas makan kau lap meja dengan kain kecil ikut bulatan. Ada bahagian yang kau lap tiga kali, ada yang ${c.parent} kena lap semula senyap-senyap.`),
EB("awal4-sorok-kira",4,4,"sorok",c=>`Main sorok-sorok kau kira sampai sepuluh dengan mata tutup rapat-rapat. Bila buka mata, ${c.parent} sorok belakang langsir yang bergoyang-goyang.`),
EB("awal4-buat-air",4,4,"air",c=>`Air sirap dalam jug kecil kau tuang sendiri ke cawan plastik. Tumpah sikit atas meja, kau lap sendiri sebelum ${c.parent} nampak.`),
EB("awal4-tanam-kacang",4,4,"kacang",c=>`Pokok kacang dalam cawan plastik dah tinggi sejengkal dan kau ukur dengan jari tiap pagi. Kau laporkan pada ${c.parent} macam berita penting.`),
EB("awal4-basikal-roda",4,4,"basikal",c=>`Basikal roda bantu kau kayuh keliling halaman, loceng bunyi tiap kali lalu depan ${c.parent}. Roda bantu dia bunyi atas simen, kau kayuh lagi laju.`,"ms-basikalroda"),
EB("awal4-basikal-roda-taman",4,4,"basikal",c=>`Di laluan taman kau kayuh basikal roda bantu sampai hujung dan pusing balik sendiri. ${c.parent} jalan sebelah, kau kata tak payah pegang.`,"ms-basikalroda"),
EB("awal4-cerita-rekaan",4,4,"cerita",c=>`Cerita rekaan kau panjang tahun ni — ada kucing yang naik bas pergi pasar. ${c.parent} dengar sampai habis dan tanya kucing tu beli apa, kau sambung lagi.`,"ada-ayat"),
EB("awal4-ayat-cerita-tadika",4,4,"ayat",c=>`Ayat kau makin lengkap tahun ni, kau boleh cerita semula benda yang berlaku masa main dengan budak-budak lain. ${c.parent} tanya lepas tu apa jadi, kau jawab ikut urutan.`,"ms-ayat"),
EB("awal4-huruf-pertama",4,4,"huruf",c=>`Huruf pertama nama kau, kau kenal di mana-mana — atas papan tanda, atas kotak, atas buku. Kau tunjuk huruf tu pada ${c.parent} tiap kali nampak.`,"ms-huruf"),
EB("awal4-tandas-sendiri",4,4,"tandas",c=>`Kau mula pergi tandas sendiri dan basuh tangan dengan sabun lepas tu. ${c.parent} dengar bunyi paip dari luar dan kata bagus, kau keluar dengan tangan basah tunjuk dia.`,"ms-tandas"),
EB("awal4-basikal-tiga-akhirnya",4,4,"basikal",c=>`Basikal tiga roda kau kayuh sendiri tahun ni keliling halaman tanpa ditolak. Kaki kau tekan pedal kuat-kuat masa naik tempat simen yang tinggi sikit.`,"ms-basikal3"),
EB("awal4-sibling-ajar",4,4,"sibling",c=>`${c.sibling} ajar kau lipat kapal kertas atas lantai. Kapal kau senget sebelah, korang tiup kapal tu atas tikar tengok siapa punya pergi jauh.`,"sibling"),
EB("awal4-sibling-dekat-gaduh",4,4,"sibling",c=>`Kau dan ${c.sibling} berebut krayon merah yang sama sampai ${c.parent} bagi kertas besar kongsi dua. Lepas tu korang lukis rumah sama-sama, pintu dia warna merah.`,"sibling-dekat"),
EB("awal4-tunggal-patung",4,4,"tunggal",c=>`Anak patung dan kereta mainan kau bagi nama satu-satu dan susun atas tikar. ${c.parent} duduk sebelah jadi penonton, kau cerita siapa yang duduk di mana.`,"tunggal"),
EB("awal4-tadika-beratur",4,4,"tadika",c=>`Di tadika kau belajar beratur dan kongsi krayon dengan budak sebelah. Balik rumah kau ajar ${c.parent} lagu yang cikgu ajar, siap dengan gaya tangan.`,"tadika"),
EB("awal4-tadika-bekas-air",4,4,"tadika",c=>`Bekas air kau tertinggal di tadika dan cikgu simpan dalam bakul barang hilang. Esoknya kau lari ambil bekas tu macam jumpa harta karun.`,"tadika"),
EB("awal4-belum-tadika-rumah",4,4,"rumah",c=>`Pagi kau ikut ${c.penjaga} ke pasar dan tolong pegang beg paling ringan. Balik rumah kau susun barang dapur atas meja rendah ikut cara kau.`,"belum-tadika"),
EB("awal4-datuk-care",4,4,"datuk",c=>`Siang dengan ${c.datuk}, kau tolong dia kutip daun kering di halaman masuk bakul kecil. Lepas tu dia bagi kau kuih dan korang duduk di beranda.`,"datuk-care"),
EB("awal4-pengasuh-main",4,4,"pengasuh",c=>`Di rumah ${c.penjaga} kau main blok dengan budak-budak lain dan bina menara sama tinggi dengan kerusi. Petang ${c.parent} ambil, kau cerita menara tu dengan tangan tunjuk tinggi mana.`,"pengasuh"),
EB("awal4-syif-sarapan",4,4,"syif",c=>`${c.syifParent} balik kerja syif pagi dan makan sarapan semeja dengan kau sebelum dia tidur. Kau cerita pasal lukisan semalam, dia dengar sambil menguap.`,"syif"),
EB("awal4-kampung-pokok",4,4,"kampung",c=>`Pokok mangga tepi rumah kampung kau tengok buah dia dari bawah sambil pegang tangan ${c.parent}. Buah yang jatuh kau kutip dan bawa masuk dapur dua-dua belah tangan.`,"kampung"),
EB("awal4-taman-basikal",4,4,"taman",c=>`Laluan taman perumahan jadi tempat kau berlari kejar rama-rama petang-petang. ${c.parent} duduk bangku tengok, kau lambai tiap kali lalu depan dia.`,"taman"),
EB("awal4-bandar-kereta-api",4,4,"bandar",c=>`Kau naik kereta api dengan ${c.parent} dan duduk tepi tingkap sepanjang jalan. Pokok dan rumah lalu laju-laju, kau lambai pada orang di stesen kecil.`,"bandar"),
EB("awal4-b40-baju-jahit",4,4,"baju",c=>`Baju baharu tahun ni ${c.parent} jahitkan sendiri dari kain yang dia pilih lama di kedai. Kau cuba baju tu depan cermin dan pusing-pusing sampai pening.`,"b40"),
EB("awal4-t20-taman-main",4,4,"taman-main",c=>`Hujung minggu ${c.parent} bawa kau pergi taman permainan dalam pusat beli-belah. Kau naik gelongsor yang sama sepuluh kali dan tak nak balik sampai perut bunyi.`,"t20"),
EB("awal4-pemalu-cikgu",4,4,"pemalu",c=>`Bila orang dewasa tegur kau di kedai, kau sorok belakang ${c.parent} dulu. Lepas orang tu pergi, kau bisik pada ${c.parent} apa yang kau nak cakap tadi.`,"pemalu"),
EB("awal4-minat-seni",4,4,"lukis",c=>`Buku conteng kau penuh gambar rumah dan orang lidi tahun ni. Satu lukisan kau ${c.parent} tampal di dinding dapur, kau tunjuk lukisan tu pada sesiapa yang datang rumah.`,"minat:seni"),
EB("awal4-minat-memasak",4,4,"masak",c=>`Kau tolong ${c.parent} gaul adunan biskut dan tabur coklat atas dia. Bila biskut siap, kau bagi ${c.parent} rasa yang pertama dan tunggu dia kata sedap.`,"minat:memasak"),
EB("awal4-kucing-pagar",4,4,"kucing",c=>`Kucing oren dekat pagar rumah sekarang kenal bunyi langkah kau. Dia datang gesel kaki, kau bagi dia sisa ikan dalam piring kecil khas untuk dia.`,"kucing"),
/* ---- umur 5: teras ---- */
EB("awal5-buku-ingatan",5,5,"buku",c=>`Buku bergambar kegemaran kau, kau baca ikut ingatan sambil tunjuk gambar satu-satu. Ada ayat yang kau tukar sendiri, ${c.parent} dengar je tak betulkan.`),
EB("awal5-lipat-baju",5,5,"lipat",c=>`Baju kecil kau lipat sendiri dan susun dalam bakul ikut warna. Lipatan dia tebal sebelah, ${c.parent} kata tak apa, yang penting kau buat sendiri.`),
EB("awal5-kolam-cetek",5,5,"kolam",c=>`${c.parent} bawa kau mandi kolam cetek dan kau berani jalan dalam air pegang tepi kolam. Bila air percik ke muka, kau gelak dan percik balik.`),
EB("awal5-kira-tangga",5,5,"tangga",c=>`Naik tangga kau kira anak tangga dua-dua sekali sekala dan tersilap di tengah. Kau turun balik kira semula dari bawah sampai betul.`),
EB("awal5-kira-sudu",5,5,"kira",c=>`Sudu atas meja makan kau kira dan susun untuk semua orang rumah. Satu sudu lebih, kau letak sudu tu untuk anak patung kau sekali.`),
EB("awal5-lukis-rumah",5,5,"lukis",c=>`Rumah lukisan kau sekarang ada pintu, tingkap dan matahari di bucu kertas. Kau lukis ${c.parent} depan rumah tu pegang tangan kau.`),
EB("awal5-nombor-rumah",5,5,"rumah",c=>`Nombor rumah kau dah hafal dan sebut kuat-kuat masa sampai depan pagar. Kau tunjuk nombor tu pada ${c.parent} macam dia tak pernah nampak.`),
EB("awal5-siram-cabut",5,5,"siram",c=>`Pokok tepi rumah kau siram dan cabut rumput kecil keliling dia. Tangan kau kotor tanah, ${c.parent} bagi kau basuh tangan di paip luar.`),
EB("awal5-sandwich",5,5,"sandwich",c=>`Sandwich kau buat sendiri — jem sapu tebal sampai meleleh tepi roti. Kau makan separuh, separuh lagi kau bagi ${c.parent} rasa.`),
EB("awal5-gunting-majalah",5,5,"gunting",c=>`Gambar dalam majalah lama kau gunting dan tampal dalam buku kosong jadi buku gambar kau sendiri. Gam melekat di jari, muka surat melekat sesama sendiri.`),
EB("awal5-cerita-suara",5,5,"cerita",c=>`Cerita buku bergambar kau ulang dengan suara lain-lain untuk tiap watak. ${c.parent} gelak dengar suara garau kau untuk watak pakcik dalam buku tu.`,"ada-ayat"),
EB("awal5-susun-kasut-saiz",5,5,"kasut",c=>`Kasut satu keluarga kau susun ikut saiz tepi pintu dan kira berapa pasang semua. Kasut kau kau letak paling depan sebab itu kasut paling penting.`),
EB("awal5-beg-pasar",5,5,"pasar",c=>`Di pasar kau bawa beg sayur yang ringan dan jalan sebelah ${c.parent} tanpa pegang tangan. Bila orang ramai, kau pegang baju dia semula.`),
EB("awal5-lompat-kapur",5,5,"lompat",c=>`Petak lompat kau lukis dengan kapur atas simen depan rumah. Kau lompat petak satu-satu, batu penanda kau baling masuk petak yang salah dua kali.`),
EB("awal5-lagu-penuh",5,5,"lagu",c=>`Lagu pendek kau hafal penuh tahun ni dan nyanyi depan ${c.parent} dari mula sampai habis. Dia tepuk tangan, kau tunduk macam penyanyi atas pentas.`),
EB("awal5-kemas-beg",5,5,"beg",c=>`Beg kecil kau kemas sendiri malam ni — bekas air, tuala kecil, baju tukar. Kau zip beg tu dan letak tepi pintu siap-siap untuk esok.`),
EB("awal5-basuh-pinggan",5,5,"pinggan",c=>`Pinggan plastik kau basuh sendiri di sinki rendah dengan span penuh buih. ${c.parent} bilaskan sekali lagi senyap-senyap lepas kau pergi main.`),
EB("awal5-main-batu",5,5,"batu",c=>`Batu kecil lima biji kau main lambung dan sambut atas tikar. Batu selalu jatuh, kau kutip dan cuba lagi sampai dapat sambut dua biji sekali.`),
EB("awal5-huruf-nama",5,5,"huruf",c=>`Kau kenal huruf-huruf nama kau tahun ni dan cari huruf tu atas papan tanda masa ikut ${c.parent} keluar. Jumpa satu huruf, kau tunjuk dan sebut kuat-kuat.`,"ms-huruf"),
EB("awal5-huruf-buku",5,5,"huruf",c=>`Dalam buku bergambar kau tunjuk huruf yang kau kenal satu-satu. ${c.parent} sebut bunyi huruf tu, kau ikut bunyi dia sambil angguk.`,"ms-huruf"),
EB("awal5-tulis-nama",5,5,"tulis",c=>`Nama sendiri kau cuba tulis atas kertas tahun ni — ada huruf yang terbalik, ada yang besar sangat. ${c.parent} simpan kertas tu dalam laci dapur.`,"ms-tulis"),
EB("awal5-tulis-nama-buku",5,5,"tulis",c=>`Nama kau, kau tulis di muka depan buku conteng dengan pensel warna. Huruf terakhir senget ke bawah, kau kata itu gaya kau.`,"ms-tulis"),
EB("awal5-tali-kasut",5,5,"tali",c=>`Tali kasut kau belajar ikat sendiri tahun ni — simpul pertama menjadi, simpul kedua longgar. Kau jalan perlahan-lahan takut tali tu terbuka semula.`,"ms-tali"),
EB("awal5-basikal-roda",5,5,"basikal",c=>`Basikal roda bantu kau kayuh laju sikit tahun ni keliling halaman. ${c.parent} kata perlahan masa selekoh, kau bunyikan loceng jawab dia.`,"ms-basikalroda"),
EB("awal5-ayat-cerita-panjang",5,5,"ayat",c=>`Ayat penuh kau cerita pasal benda yang berlaku siang tadi masa makan malam. ${c.parent} tanya soalan tengah cerita, kau jawab lepas tu sambung cerita dari tempat kau berhenti.`,"ms-ayat"),
EB("awal5-sibling-ajar-lukis",5,5,"sibling",c=>`${c.sibling} ajar kau lukis kereta dengan roda bulat betul-betul. Kereta kau roda dia besar sebelah, korang gelak tengok kereta tu macam nak tumbang.`,"sibling"),
EB("awal5-sibling-dekat-sorok",5,5,"sibling",c=>`Main sorok-sorok dengan ${c.sibling} dalam rumah, kau sorok dalam almari baju. ${c.sibling} buka pintu almari, korang dua-dua terkejut lepas tu gelak.`,"sibling-dekat"),
EB("awal5-tunggal-kedai-main",5,5,"tunggal",c=>`Kedai mainan kau buka atas tikar — blok jadi barang, daun jadi duit mainan. ${c.parent} jadi pelanggan pertama dan beli blok merah dengan daun paling besar.`,"tunggal"),
EB("awal5-tadika-lagu",5,5,"tadika",c=>`Di tadika kau hafal lagu baharu dan nyanyi lagu tu dalam kereta balik rumah. ${c.parent} pun dah hafal sebab dengar berkali-kali.`,"tadika"),
EB("awal5-tadika-kerusi",5,5,"tadika",c=>`Di tadika kau tolong cikgu susun kerusi lepas makan dan lap meja sendiri. Balik rumah kau cerita kau dapat bintang pelekat atas tangan.`,"tadika"),
EB("awal5-belum-tadika-pasar",5,5,"pasar",c=>`Pagi kau ikut ${c.penjaga} pergi pasar dan pilih kuih sendiri di gerai. Kuih tu kau pegang dua-dua belah tangan sepanjang jalan balik.`,"belum-tadika"),
EB("awal5-datuk-care",5,5,"datuk",c=>`Siang dengan ${c.datuk}, kau tolong dia kutip buah yang jatuh di halaman masuk bakul. Lepas tu korang duduk di beranda makan buah yang paling masak.`,"datuk-care"),
EB("awal5-pengasuh-lukis",5,5,"pengasuh",c=>`Di rumah ${c.penjaga} lukisan kau tampal di dinding dapur sebelah lukisan budak lain. Petang ${c.parent} ambil, kau tarik tangan dia pergi tengok lukisan kau dulu.`,"pengasuh"),
EB("awal5-syif-cerita",5,5,"syif",c=>`${c.syifParent} balik kerja syif dan kau cerita semua benda yang berlaku siang tadi sebelum dia sempat duduk. Dia dengar sambil buka kasut, angguk-angguk mengantuk.`,"syif"),
EB("awal5-pejabat-lukisan",5,5,"pejabat",c=>`${c.pejabatParent} balik kerja petang dan lukisan baharu kau dah tunggu atas meja makan. Dia tengok lukisan tu lama-lama dan tanya siapa orang dalam gambar.`,"pejabat"),
EB("awal5-kampung-sungai",5,5,"kampung",c=>`Di kampung kau ikut ${c.parent} tengok sungai dari jambatan kecil. Daun kau baling dalam air dan tengok daun tu hanyut sampai hilang bawah jambatan.`,"kampung"),
EB("awal5-pantai-pasir",5,5,"pantai",c=>`Di pantai kau bina istana pasir dengan parit keliling. Ombak kecil datang runtuhkan satu menara, kau bina menara lain lebih jauh dari air.`,"pantai"),
EB("awal5-pantai-timur-wau",5,5,"wau",c=>`Di padang dekat rumah orang main wau besar yang bunyinya berdengung di langit. Kau dongak lama-lama tengok wau tu sampai leher lenguh, ${c.parent} pegang bahu kau.`,"pantai-timur"),
EB("awal5-sabah-tamu-buah",5,5,"tamu",c=>`Di tamu ${c.parent} beli buah yang kau tak kenal nama dan suruh kau rasa dulu. Muka kau berkerut masam, lepas tu kau minta lagi sebiji.`,"sabah"),
EB("awal5-sarawak-perahu",5,5,"perahu",c=>`Kau naik perahu tambang seberang sungai dengan ${c.parent}. Air sungai luas dan perahu bergoyang sikit, kau pegang tepi perahu kuat-kuat.`,"sarawak"),
EB("awal5-b40-baju-turun",5,5,"baju",c=>`Baju yang dah kecil sikit ${c.parent} simpan elok-elok dalam kotak untuk diberi pada orang. Kau tolong lipat baju tu dan kata baju ni dulu kegemaran kau.`,"b40"),
EB("awal5-m40-troli",5,5,"troli",c=>`Di pasar raya kau duduk dalam troli pegang senarai barang ${c.parent}. Kau sebut barang satu-satu masa troli lalu rak, separuh senarai kau sebut salah.`,"m40"),
EB("awal5-t20-kelas-renang",5,5,"renang",c=>`Kelas renang hujung minggu kau berani tiup buih dalam air kolam cetek. ${c.parent} tengok dari tepi kolam dan lambai tiap kali kau angkat muka.`,"t20"),
EB("awal5-pemalu-pentas",5,5,"pemalu",c=>`Bila ${c.parent} suruh nyanyi depan tetamu, kau sorok belakang sofa dulu. Lepas tetamu borak benda lain, kau nyanyi perlahan-lahan dari belakang sofa.`,"pemalu"),
EB("awal5-minat-sains",5,5,"kacang",c=>`Kacang hijau dalam kapas basah kau ukur dengan jari tiap pagi dan catat atas kertas dengan garisan. Pokok paling tinggi kau bagi nama sendiri.`,"minat:sains"),
EB("awal5-minat-kereta",5,5,"kereta",c=>`Kereta mainan kau bariskan ikut warna atas lantai dan tolak satu-satu masuk garaj kotak. Bunyi enjin kau buat sendiri, lain bunyi untuk tiap kereta.`,"minat:kereta"),
EB("awal5-minat-buku",5,5,"buku",c=>`Buku bergambar tebal kau bawa ke mana-mana dalam rumah dan buka muka surat kegemaran kau. Gambar dalam buku tu kau dah hafal susunan dia.`,"minat:membaca"),
/* ---- umur 6: teras ---- */
EB("awal6-tulis-kemas",6,6,"tulis",c=>`Nama sendiri kau tulis kemas sikit tahun ni atas kertas kosong. Huruf dia masih ada yang besar kecil, ${c.parent} tampal kertas tu di dinding dapur.`,"ada-tulis"),
EB("awal6-baca-ayat",6,6,"baca",c=>`Ayat mudah dalam buku bergambar kau baca sendiri perlahan-lahan, jari ikut perkataan satu-satu. Ayat yang sangkut kau eja bunyi dia sampai dapat.`,"ada-huruf"),
EB("awal6-tali-sendiri",6,6,"tali",c=>`Tali kasut kau ikat sendiri sebelum keluar rumah dan simpul dia kekal sampai balik. Kau tunjuk kasut tu pada ${c.parent} masa sampai pintu.`,"ada-tali"),
EB("awal6-kira-dua",6,6,"tangga",c=>`Naik tangga kau kira dua-dua sampai atas dan sebut jumlah dia kuat-kuat. Turun tangga kau kira terbalik, tersilap di tengah dan mula semula.`),
EB("awal6-kemas-beg",6,6,"beg",c=>`Beg kau kemas sendiri malam ni dan semak bekas air dua kali. Zip beg tu kau tutup buka tutup buka sebab nak pastikan semua ada.`),
EB("awal6-lukis-peta",6,6,"peta",c=>`Jalan ke kedai runcit kau lukis jadi peta atas kertas — rumah, pokok besar, selekoh, kedai. ${c.parent} ikut peta kau masa jalan petang tu.`),
EB("awal6-bancuh-air",6,6,"air",c=>`Air coklat dalam cawan kau bancuh sendiri dan kacau sampai bunyi sudu kena cawan. Tumpah sikit atas meja, kau lap sendiri dengan kain.`),
EB("awal6-layang",6,6,"layang",c=>`Layang-layang kecil kau pegang tali dia di padang dekat rumah, ${c.parent} tolong lepaskan masa angin datang. Layang-layang naik separuh, lepas tu jatuh atas rumput.`),
EB("awal6-lipat-almari",6,6,"lipat",c=>`Baju kau lipat dan susun dalam almari ikut jenis — baju tidur satu timbun, baju jalan satu timbun. ${c.parent} tengok almari tu dan kata kemasnya.`),
EB("awal6-kolam-muka",6,6,"kolam",c=>`Di kolam cetek kau berani rendam muka separuh dalam air dan tiup buih. ${c.parent} kira satu dua tiga, kau angkat muka gelak-gelak.`),
EB("awal6-tanam-pokok",6,6,"pokok",c=>`Anak pokok kecil kau tanam tepi rumah dengan ${c.parent} dan letak batu keliling batang dia. Kau siram pokok tu dengan gayung kecil tiap petang.`),
EB("awal6-gunting-bulat",6,6,"gunting",c=>`Kertas kau gunting ikut garisan bulat yang ${c.parent} lukis. Bulatan dia senget sikit, kau tampal bulatan tu jadi matahari dalam lukisan baharu.`),
EB("awal6-cerita-sambung",6,6,"cerita",c=>`Cerita rekaan kau bersambung dua malam — malam ni kucing dalam cerita tu naik bas lagi. ${c.parent} tanya esok kucing tu pergi mana, kau kata tunggu esok.`,"ada-ayat"),
EB("awal6-blok-warna",6,6,"blok",c=>`Blok kau susun ikut warna jadi menara bertingkat dan kira tingkat dia. Menara roboh masa tingkat terakhir, kau susun semula ikut warna lain pula.`),
EB("awal6-baju-butang",6,6,"baju",c=>`Butang baju kau pasang sendiri semua pagi ni tanpa senget. Kau tengok cermin dan betulkan kolar baju macam orang besar.`),
EB("awal6-basuh-pinggan",6,6,"pinggan",c=>`Pinggan kau sendiri kau basuh dan letak atas rak pengering. Air sabun percik ke baju, ${c.parent} bagi kau tuala kecil lap tangan.`),
EB("awal6-sorok-dua-puluh",6,6,"sorok",c=>`Main sorok-sorok kau kira sampai dua puluh dengan mata tutup rapat. Bila buka mata rumah senyap, kau cari ${c.parent} bilik demi bilik.`),
EB("awal6-hafal-jalan",6,6,"jalan",c=>`Jalan balik rumah dari kedai kau tunjuk arah sendiri — selekoh ni, pokok tu, rumah jiran yang ada kucing. ${c.parent} ikut belakang kau je.`),
EB("awal6-buat-sandwich",6,6,"sandwich",c=>`Sandwich untuk ${c.parent} kau buat sendiri dan potong dua segi tiga. Jem dia tebal sebelah, dia makan juga dan kata sedap.`),
EB("awal6-kumpul-batu",6,6,"batu",c=>`Batu licin yang kau kutip tepi jalan kau susun atas tingkap bilik ikut saiz. Batu paling licin kau pegang dalam poket masa keluar rumah.`),
EB("awal6-gigi-longgar",6,6,"gigi",c=>`Gigi depan kau mula goyang dan kau tolak dengan lidah sepanjang hari. ${c.parent} kata jangan usik, tapi lidah kau tak dengar cakap.`,"ms-gigilonggar"),
EB("awal6-gigi-cabut",6,6,"gigi",c=>`Gigi susu pertama kau cabut masa makan roti — gigi tu tertinggal dalam roti. Kau tunjuk gigi kecil tu pada ${c.parent} dengan mulut rongak senyum lebar.`,"ms-gigilonggar"),
EB("awal6-tulis-nama-akhirnya",6,6,"tulis",c=>`Nama sendiri kau tulis tahun ni atas buku conteng, huruf dia ada yang terbalik. ${c.parent} tulis nama kau betul-betul sebelah tulisan kau untuk kau ikut.`,"ms-tulis"),
EB("awal6-huruf-akhirnya",6,6,"huruf",c=>`Huruf-huruf kau mula kenal tahun ni masa tengok buku bergambar dengan ${c.parent}. Huruf nama kau yang pertama kau cari tiap muka surat.`,"ms-huruf"),
EB("awal6-tali-akhirnya",6,6,"tali",c=>`Tali kasut kau belajar ikat sendiri tahun ni, simpul dia longgar dua kali masa jalan. Kali ketiga simpul tu kekal, kau jalan hentak kaki sikit nak uji.`,"ms-tali"),
EB("awal6-basikal-roda-akhirnya",6,6,"basikal",c=>`Basikal roda bantu kau kayuh sendiri tahun ni keliling halaman tanpa ditolak. Loceng dia bunyi tiap selekoh, ${c.parent} tengok dari beranda.`,"ms-basikalroda"),
EB("awal6-basikal-laju",6,6,"basikal",c=>`Basikal roda bantu kau kayuh laju di laluan taman dan brek sendiri masa sampai hujung. ${c.parent} kata perlahan, kau kata kau dah pandai brek.`,"ada-basikalroda"),
EB("awal6-sibling-ajar-lagu",6,6,"sibling",c=>`Lagu yang kau hafal kau ajar ${c.sibling} nyanyi sama-sama atas tikar. ${c.sibling} tersilap lirik, korang gelak dan mula semula dari awal.`,"sibling"),
EB("awal6-tadika-nama",6,6,"tadika",c=>`Di tadika kau tulis nama sendiri atas hasil kerja dan tolong cikgu susun kerusi lepas makan. Orang rumah mula sebut pasal Darjah 1 tahun depan.`,"tadika"),
EB("awal6-tadika-bintang",6,6,"tadika",c=>`Cikgu tadika tampal lukisan kau di dinding kelas tahun ni. Balik rumah kau cerita dekat ${c.parent} sampai tiga kali pasal lukisan tu.`,"tadika"),
EB("awal6-datuk-care",6,6,"datuk",c=>`Siang dengan ${c.datuk}, kau tolong dia bagi makan ayam dan kutip telur dalam reban kecil. Telur tu kau pegang dua-dua belah tangan jalan perlahan-lahan masuk dapur.`,"datuk-care"),
EB("awal6-syif-sarapan",6,6,"syif",c=>`${c.syifParent} balik kerja syif dan kau dah siap bancuh air untuk dia atas meja. Dia minum sambil dengar kau cerita pasal lukisan semalam.`,"syif"),
EB("awal6-kampung-ikan-parit",6,6,"kampung",c=>`Di parit kampung kau tengok ikan kecil berenang dari atas jambatan kecil. ${c.parent} pegang tangan kau, daun yang kau baling ikut arus sampai hilang.`,"kampung"),
EB("awal6-pantai-istana",6,6,"pantai",c=>`Istana pasir kau bina tinggi sikit tahun ni ada menara dan parit. Ombak datang, kau korek parit lagi dalam nak selamatkan istana tu.`,"pantai"),
EB("awal6-sabah-tamu",6,6,"tamu",c=>`Di tamu kau tolong ${c.parent} pegang beg buah yang ringan dan pilih buah sendiri. Penjual bagi kau rasa sepotong, muka kau berkerut masam.`,"sabah"),
EB("awal6-sarawak-sungai",6,6,"sungai",c=>`Di jeti sungai kau tengok perahu lalu dan lambai pada orang dalam perahu. ${c.parent} pegang bahu kau dan pesan jangan dekat sangat dengan tepi.`,"sarawak"),
EB("awal6-minat-seni",6,6,"lukis",c=>`Buku conteng kau habis sebulan sekali tahun ni — rumah, kereta, muka orang semua kau lukis. Pensel warna kau tinggal pendek-pendek dalam kotak.`,"minat:seni"),
EB("awal6-minat-bola",6,6,"bola",c=>`Bola kau tendang ke dinding rumah dan sambut balik petang-petang. Sekali bola masuk pasu bunga, kau kutip cepat-cepat sebelum ${c.parent} nampak.`,"minat:bola sepak"),
EB("awal6-kucing-piring",6,6,"kucing",c=>`Kucing oren dekat pagar tunggu kau petang ni di tempat sama. Kau bagi dia makan dalam piring kecil dan duduk tengok dia makan sampai habis.`,"kucing"),
];

const EARLY_MOMENTS:EarlyBeat[]=[
/* momen keluarga 0–1 */
EB("momen01-makan-semeja",0,1,"makan",c=>`Masa makan malam kau duduk atas riba ${c.parent} tengok semua orang makan. Sudu atas meja kau capai, dia alihkan sudu tu sambil gelak.`),
EB("momen01-mandi-petang",0,1,"mandi",c=>`Mandi petang dalam besen jadi acara bising satu bilik air. ${c.parent} basah baju, kau gelak tiap kali air percik ke muka dia.`),
EB("momen01-jalan-petang",0,1,"jalan",c=>`${c.parent} dukung kau jalan petang keliling kawasan rumah. Kau tengok pokok dan burung dari atas bahu dia, tangan pegang baju dia kuat-kuat.`),
EB("momen01-hujan-tingkap",0,1,"hujan",c=>`Hujan petang turun atas bumbung dan kau dengar bunyi dia dari dukungan ${c.parent} dekat tingkap. Lama-lama mata kau berat dengar bunyi hujan tu.`),
EB("momen01-lipat-baju",0,1,"lipat",c=>`${c.parent} lipat baju kecil kau atas katil dan kau tarik baju yang dah lipat masuk mulut. Dia lipat semula baju yang sama tiga kali.`),
EB("momen01-radio-dapur",0,1,"radio",c=>`Radio dapur bunyi lagu lama masa ${c.parent} masak dan kau duduk atas tikar dengar. Bila lagu berhenti, kau bunyi minta lagu lagi.`),
EB("momen01-kedai-runcit",0,1,"kedai",c=>`Ikut ${c.parent} pergi kedai runcit dekat rumah, kau tengok rak barang dari dukungan dia. Makcik kedai agah kau, kau sorok muka di bahu ${c.parent} sekejap.`),
EB("momen01-burung-halaman",0,1,"burung",c=>`Burung kecil hinggap atas pagar halaman dan kau tunjuk ke arah dia sambil bunyi kuat. Burung tu terbang, kau tengok tempat dia hinggap lama-lama.`),
EB("momen01-cerita-tidur",0,1,"tidur",c=>`Sebelum tidur ${c.parent} bercakap perlahan-lahan sebelah buaian kau. Suara dia yang kau dengar sampai mata tertutup.`),
EB("momen01-gambar-telefon",0,1,"gambar",c=>`${c.parent} tunjuk gambar muka kau dalam telefon dan kau tepuk skrin tu. Gambar tu bergerak, kau gelak tengok muka sendiri.`),
EB("momen01-sibling-agah",0,1,"sibling",c=>`${c.sibling} agah kau dari tepi tikar buat bunyi pelik-pelik. Kau gelak, dia buat lagi, sampai ${c.parent} suruh berhenti sebab kau dah tersedu-sedu gelak.`,"sibling"),
EB("momen01-datuk-beranda",0,1,"datuk",c=>`${c.datuk} duduk di beranda dukung kau tengok orang lalu depan rumah. Kau pegang jari dia dan tengok ke arah yang dia tunjuk.`,"datuk"),
EB("momen01-syif-tengok-tidur",0,1,"syif",c=>`${c.syifParent} balik kerja syif masa rumah dah senyap dan tengok kau tidur sekejap sebelum dia mandi. Selimut kau dia betulkan perlahan-lahan.`,"syif"),
EB("momen01-kampung-halaman",0,1,"kampung",c=>`Di halaman kampung ${c.parent} dukung kau tengok ayam jalan dekat pokok pisang. Bunyi ayam buat kau terkejut pegang baju dia.`,"kampung"),
/* momen keluarga 2–3 */
EB("momen23-pasar-tangan",2,3,"pasar",c=>`Di pasar kau pegang tangan ${c.parent} dan jalan sebelah dia tengok gerai sayur. Penjual bagi kau pegang tomato, kau pegang dua-dua belah tangan takut jatuh.`),
EB("momen23-taman-gelongsor",2,3,"taman",c=>`Di taman kau naik gelongsor kecil berkali-kali, ${c.parent} sambut di bawah tiap kali. Kali terakhir kau kata sekali lagi, lepas tu sekali lagi.`),
EB("momen23-kuih-kongsi",2,3,"kuih",c=>`Kuih dalam piring kau kongsi dengan ${c.parent} — kau gigit separuh, bagi dia separuh lagi. Dia makan bahagian dia betul-betul depan kau.`),
EB("momen23-lopak-hujan",2,3,"hujan",c=>`Lepas hujan kau pijak lopak kecil depan rumah dengan kasut getah. ${c.parent} kata cukup, kau pijak lopak sebelah pula.`),
EB("momen23-kedai-roti",2,3,"kedai",c=>`Di kedai runcit kau pilih roti sendiri dari rak rendah dan bawa ke kaunter dua-dua belah tangan. Makcik kedai kata pandainya, kau senyum malu-malu.`),
EB("momen23-besen-kolam",2,3,"air",c=>`Besen besar di bilik air jadi kolam kau petang ni, itik getah berenang keliling kau. ${c.parent} duduk tepi besen basah sebelah baju.`),
EB("momen23-buku-tidur",2,3,"buku",c=>`Sebelum tidur ${c.parent} baca buku bergambar yang sama lagi. Kau tunjuk gambar kucing sebelum dia sempat sebut, sebab kau dah hafal muka surat tu.`),
EB("momen23-susun-kasut",2,3,"kasut",c=>`Kasut tepi pintu kau susun berpasang-pasang sebelum masuk rumah. Kasut kau kau letak paling depan, kasut ${c.parent} sebelah dia.`),
EB("momen23-jalan-kira-pokok",2,3,"jalan",c=>`Jalan petang dengan ${c.parent}, kau kira pokok yang korang lalu kuat-kuat. Kiraan dia lompat-lompat nombor, ${c.parent} kira sama ikut nombor kau.`),
EB("momen23-makan-semeja",2,3,"makan",c=>`Makan semeja malam ni kau duduk atas kerusi tinggi dan suap nasi sendiri. Nasi tumpah atas meja, ${c.parent} kutip nasi tu masuk pinggan dia.`),
EB("momen23-lipat-kain",2,3,"lipat",c=>`${c.parent} lipat kain atas tikar dan kau duduk tengah-tengah timbunan kain tu. Baju kecil kau, kau lipat jadi gulungan dan letak atas kepala.`),
EB("momen23-tengok-hujan",2,3,"hujan",c=>`Hujan turun lebat dan kau lukis gambar atas cermin tingkap yang berwap dengan jari. Gambar tu hilang, kau lukis lagi sebelah dia.`),
EB("momen23-sibling-main-air",2,3,"sibling",c=>`Kau dan ${c.sibling} main air paip tepi rumah sampai baju basah separuh. ${c.parent} panggil masuk mandi, korang lari masuk rumah tinggalkan selipar basah tepi pintu.`,"sibling"),
EB("momen23-datuk-kuih",2,3,"datuk",c=>`${c.datuk} bagi kau kuih dalam piring kecil masa duduk di beranda. Kau makan kuih tu perlahan-lahan, serdak penuh atas baju.`,"datuk"),
EB("momen23-kenduri-jiran",2,3,"kenduri",c=>`Ikut ${c.parent} pergi kenduri jiran satu lorong, kau makan nasi dalam pinggan kecil atas riba dia. Lepas makan kau main dengan budak-budak lorong sampai dia panggil balik.`),
EB("momen23-kampung-balik",2,3,"kampung",c=>`Balik kampung tahun ni kau makan kuih di dapur dan main di halaman sampai berpeluh. Dalam perjalanan pulang kau tertidur dengan perut kenyang.`,"kampung"),
EB("momen23-pantai-timur-keropok",2,3,"keropok",c=>`Keropok lekor panas ${c.parent} tiup dulu sebelum bagi kau gigit. Kau gigit sikit-sikit sebab panas, sos dia kau calit dengan jari.`,"pantai-timur"),
EB("momen23-sabah-tamu",2,3,"tamu",c=>`Di tamu kau pegang tangan ${c.parent} dan tengok buah-buahan atas meja gerai. Bau buah penuh satu kawasan, kau tunjuk buah paling besar.`,"sabah"),
EB("momen23-sarawak-jeti",2,3,"jeti",c=>`Di jeti kau tengok perahu lalu sambil pegang tangan ${c.parent}. Air sungai bergerak perlahan, daun yang hanyut kau ikut dengan mata sampai jauh.`,"sarawak"),
/* momen keluarga 4–6 */
EB("momen46-pasar-malam",4,6,"pasar",c=>`Pasar malam dekat rumah kau pegang tangan ${c.parent} kuat-kuat, bau makanan di mana-mana. Kau pilih kuih sendiri di satu gerai dan pegang bekas dia dua-dua belah tangan.`),
EB("momen46-taman-main",4,6,"taman",c=>`Di taman kau main gelongsor dan buaian sampai berpeluh. ${c.parent} duduk bangku tengok, kau lambai tiap kali buaian naik tinggi.`),
EB("momen46-tolong-dapur",4,6,"dapur",c=>`Petang-petang kau tolong ${c.parent} di dapur — pegang sudu, rasa kuah, kena tegur jangan kacau periuk panas. Lepas tu kau susun pinggan atas meja satu-satu.`),
EB("momen46-buku-tidur",4,6,"buku",c=>`Sebelum tidur ${c.parent} baca buku bergambar dan kau sambung ayat yang kau dah hafal. Muka surat terakhir kau tutup buku tu sendiri.`),
EB("momen46-jalan-kedai",4,6,"kedai",c=>`Jalan ke kedai runcit dengan ${c.parent}, kau jalan depan sikit dan berhenti tunggu dia di selekoh. Makcik kedai dah kenal muka kau dan tegur nama kau.`),
EB("momen46-hujan-wap",4,6,"hujan",c=>`Hujan petang turun lebat dan kau lukis rumah atas cermin tingkap yang berwap. ${c.parent} lukis matahari sebelah rumah kau, wap hilang gambar pun hilang.`),
EB("momen46-kenduri-kecil",4,6,"kenduri",c=>`Kenduri kecil rumah jiran, kau ikut ${c.parent} makan semeja dengan budak-budak lorong. Lepas makan korang main kejar-kejar sampai orang dewasa tegur tiga kali.`),
EB("momen46-lipat-baju",4,6,"lipat",c=>`Kain lipat atas tikar kau tolong asingkan ikut orang — baju kau satu timbun, baju ${c.parent} satu timbun. Timbunan kau senget, kau betulkan dengan tepuk-tepuk.`),
EB("momen46-gambar-keluarga",4,6,"gambar",c=>`${c.parent} ambil gambar kau depan rumah dengan baju kegemaran kau. Kau senyum tunjuk gigi, lepas tu lari tengok gambar tu dalam telefon.`),
EB("momen46-makan-semeja",4,6,"makan",c=>`Makan malam semeja kau cerita benda yang berlaku siang tadi sambil kunyah. ${c.parent} kata telan dulu baru cerita, kau telan cepat-cepat sambung cerita.`),
EB("momen46-siram-pokok",4,6,"siram",c=>`Petang kau siram pokok tepi rumah sama-sama dengan ${c.parent}, gayung kecil kau isi separuh je. Pokok paling hujung kau siram paling lama sebab itu pokok kau.`),
EB("momen46-main-sorok",4,6,"sorok",c=>`Main sorok-sorok dalam rumah, ${c.parent} sorok belakang pintu bilik. Kau buka pintu perlahan-lahan dan terkejut sama-sama lepas tu gelak.`),
EB("momen46-sibling-main",4,6,"sibling",c=>`Kau dan ${c.sibling} main kejar-kejar keliling ruang tamu sampai ${c.parent} suruh berhenti sebab bising. Korang duduk atas tikar tercungap-cungap gelak.`,"sibling"),
EB("momen46-datuk-beranda",4,6,"datuk",c=>`Duduk di beranda dengan ${c.datuk}, kau dengar dia cerita pasal pokok besar tepi rumah. Kuih dalam piring kecil habis masa cerita belum habis.`,"datuk"),
EB("momen46-syif-sarapan",4,6,"syif",c=>`${c.syifParent} balik kerja syif dan sarapan semeja dengan kau sebelum dia tidur. Kau tunjuk lukisan semalam, dia tengok sambil menguap dan kata cantik.`,"syif"),
EB("momen46-kampung-halaman",4,6,"kampung",c=>`Di halaman kampung kau main sampai berpeluh dan makan kuih di dapur. ${c.parent} panggil mandi tiga kali baru kau masuk rumah.`,"kampung"),
EB("momen46-pantai-pasir",4,6,"pantai",c=>`Di pantai kau bina istana pasir dan kutip kulit kerang masuk poket. ${c.parent} duduk atas tikar tengok, ombak kecil sampai ke kaki kau.`,"pantai"),
EB("momen46-pantai-timur-keropok",4,6,"keropok",c=>`${c.parent} goreng keropok lekor petang ni dan kau susun keropok dalam piring ikut saiz. Yang paling besar kau makan dulu, sos dia pedas sikit.`,"pantai-timur"),
EB("momen46-sabah-tamu",4,6,"tamu",c=>`Ikut ${c.parent} pergi tamu, kau tolong pegang beg buah yang ringan. Bau buah dan bunyi orang tawar-menawar penuh satu kawasan, kau jalan rapat-rapat sebelah dia.`,"sabah"),
EB("momen46-sarawak-perahu",4,6,"perahu",c=>`Perahu kecil lalu depan jeti dan kau lambai sampai perahu tu jauh. ${c.parent} pegang tangan kau dan kata jangan dekat sangat dengan tepi.`,"sarawak"),
EB("momen46-t20-taman-main",4,6,"taman-main",c=>`Hujung minggu ${c.parent} bawa kau taman permainan dalam pusat beli-belah. Kau naik gelongsor yang sama berkali-kali dan tunjuk ibu jari masa turun.`,"t20"),
EB("momen46-b40-kotak-rumah",4,6,"kotak",c=>`Kotak kadbod besar jadi rumah mainan kau minggu ni, pintu dia ${c.parent} potongkan. Kau masuk bawa bantal dan buku, dia ketuk kotak tanya boleh masuk tak.`,"b40"),
];

function chooseEarlyYear(c:EarlyCtx,rng:Rng,memory:VariantMemory,
  record:(id:string)=>void){
  const eligible=EARLY_BEATS.filter(b=>earlyEligible(b,c));
  const beatId=pickVariantId(eligible.map(b=>`awal:${b.id}`),rng,memory);
  const beat=eligible.find(b=>`awal:${b.id}`===beatId)||eligible[0];
  record(beatId);
  const moments=EARLY_MOMENTS.filter(m=>earlyEligible(m,c)&&m.tag!==beat.tag);
  const momentId=pickVariantId(moments.map(m=>`awal-momen:${m.id}`),rng,memory);
  const moment=moments.find(m=>`awal-momen:${m.id}`===momentId)||moments[0];
  if (moment) record(momentId);
  return {beat,moment,eligibleCount:eligible.length,
    text:beat.text(c)+(moment?" "+moment.text(c):"")};
}
function writeEarlyAnnualBeat(g:Game,npcNote:string){
  const c=earlyCtxFromGame(g);
  const rng=mulberry32(((g.rngState||g.seed||1)^0xea116^(g.age*40503))>>>0);
  g.rngState=((g.rngState||g.seed||1)*1664525+1013904223)>>>0;
  const chosen=chooseEarlyYear(c,rng,crossLifeVariantMemory,
    id=>noteVariantInGame(g,id));
  g.seenStoryTemplateIds.push({id:`awal:${chosen.beat.id}`,age:g.age});
  if (chosen.moment)
    g.seenStoryTemplateIds.push({id:`awal-momen:${chosen.moment.id}`,age:g.age});
  g.seenStoryTemplateIds=g.seenStoryTemplateIds.filter(s=>g.age-s.age<=12);
  g.recentStoryCategories.push("keluarga");
  g.recentStoryCategories=g.recentStoryCategories.slice(-12);
  g.storyBeatHistory.push({age:g.age,cat:"keluarga",templateId:`awal:${chosen.beat.id}`});
  g.storyBeatHistory=g.storyBeatHistory.slice(-120);
  if (g.mother.alive||g.father.alive) applyEffects(g,{parent:1});
  addLog(g,`Umur ${g.age}`,chosen.text,"tahun");
  /* kematian orang rapat kekal perenggan sendiri; nota cuaca/dunia
     generik tidak ditampal pada cerita umur 0–6 */
  const support=annualNoteForAge(g.age,npcNote);
  if (/meninggal dunia/i.test(support)
      && /^(Mak|Ayah|Datuk|Nenek|Abang|Kakak|Adik|Anak|Cucu|Pasangan|Kawan rapat)/i.test(support))
    addLog(g,`Umur ${g.age}`,support,"peristiwa");
}
/* Audit umur 0–6: 100 hidup berturut-turut berkongsi memori anti-ulang
   yang sama, konteks keluarga/negeri/penjagaan berbeza tiap hidup. */
function runEarlyChildhoodAudit(seed:number){
  const rng=mulberry32(seed^0xea110);
  const memory:VariantMemory={};
  const counts:Record<number,Record<string,number>>={};
  const eligibleMin:Record<number,number>={};
  const eligibleSum:Record<number,number>={};
  let violations=0; const badTexts:string[]=[];
  const lifeIds:string[][]=[];
  const BAD=/masa kecil kau|renungan|bakat|minat kau|RM|duit|subsidi|fokus kawasan|label/i;
  for (let life=0;life<100;life++){
    const state=rPick(rng,STATES);
    const family=rPick(rng,["B40","M40","T20"]);
    const siblingCount=rInt(rng,0,3);
    const siblingDiff=siblingCount?rInt(rng,1,7):0;
    const care=rPick(rng,["mak-ayah","mak-ayah","datuk-nenek","pengasuh","taska"]);
    const workMak=rPick(rng,["rumah","pejabat","syif"]);
    const workAyah=rPick(rng,["pejabat","syif","rumah"]);
    const milestones=earlyMilestones(rng);
    const ids:string[]=[];
    for (let age=0;age<=6;age++){
      const c:EarlyCtx={age,state,family,parent:"Mak",
        penjaga:care==="datuk-nenek"?"Nenek sebelah Mak":care==="pengasuh"?"pengasuh kau"
          :care==="taska"?(age<4?"cikgu taska kau":"cikgu tadika kau"):"Mak",
        motherAlive:true,fatherAlive:true,
        syifParent:workMak==="syif"?"Mak":workAyah==="syif"?"Ayah":null,
        pejabatParent:workMak==="pejabat"?"Mak":workAyah==="pejabat"?"Ayah":null,
        sibling:siblingCount?`${siblingDiff>=1?"Kakak":"Adik"} Aina`:null,
        siblingDiff,siblingCount,
        datuk:care==="datuk-nenek"||rng()<0.5?"Nenek sebelah Mak":null,
        care,workMak,workAyah,
        place:rPick(rng,["kampung","taman","bandar"] as const),
        personality:[...TRAITS12].sort(()=>rng()-0.5).slice(0,3),
        interest:rPick(rng,INTERESTS),
        tadikaMula:care==="taska"?3:rPick(rng,[4,4,5,5,6]),
        adaKucing:rng()<0.5,milestones};
      const chosen=chooseEarlyYear(c,rng,memory,id=>recordVariantSeen(id,memory));
      counts[age]=counts[age]||{};
      counts[age][chosen.beat.id]=(counts[age][chosen.beat.id]||0)+1;
      eligibleMin[age]=Math.min(eligibleMin[age]??999,chosen.eligibleCount);
      eligibleSum[age]=(eligibleSum[age]||0)+chosen.eligibleCount;
      if (age>=1&&age<=5){
        ids.push(chosen.beat.id);
        if (chosen.moment) ids.push(chosen.moment.id);
      }
      if (BAD.test(chosen.text)||ADULT_REFLECTION_RE.test(chosen.text)){
        violations++; if (badTexts.length<3) badTexts.push(chosen.text.slice(0,80));
      }
      if (age<=1&&/ayat penuh|gabung dua perkataan|tanya[^.]*kenapa/i.test(chosen.text)) violations++;
      if (age===2&&/ayat penuh|cerita semula/i.test(chosen.text)) violations++;
    }
    lifeIds.push(ids);
  }
  let overlapSum=0;
  for (let i=1;i<lifeIds.length;i++){
    const prev=new Set(lifeIds[i-1]);
    const shared=lifeIds[i].filter(id=>prev.has(id)).length;
    overlapSum+=shared/Math.max(1,lifeIds[i].length);
  }
  const avgOverlap=lifeIds.length>1?overlapSum/(lifeIds.length-1):0;
  const perAge=[0,1,2,3,4,5,6].map(age=>{
    const entries=Object.entries(counts[age]||{}).sort((a,b)=>b[1]-a[1]);
    return {age,eligibleMin:eligibleMin[age]||0,
      eligibleAvg:Math.round((eligibleSum[age]||0)/100*10)/10,
      topId:entries[0]?.[0]||"—",topCount:entries[0]?.[1]||0,
      distinct:entries.length};
  });
  const failures:string[]=[];
  for (const row of perAge){
    if (row.age>=1&&row.age<=5&&row.eligibleMin<14)
      failures.push(`Umur ${row.age} beat layak paling sikit ${row.eligibleMin}, bawah 14.`);
    if (row.age>=1&&row.age<=5&&row.topCount>25)
      failures.push(`Umur ${row.age} beat ${row.topId} mendominasi ${row.topCount}/100 hidup.`);
  }
  if (avgOverlap>0.25)
    failures.push(`Pertindihan ayat umur 1–5 hidup berturut-turut ${(avgOverlap*100).toFixed(1)}% terlalu tinggi.`);
  if (violations>0)
    failures.push(`Ayat bawah 7 ada renungan dewasa/label/duit: ${violations} (${badTexts.join(" | ")})`);
  return {lives:100,perAge,avgOverlap,violations,failures,
    pass:failures.length===0};
}

/* Tulis beat tahunan: satu beat utama + paling banyak satu ayat NPC penting. */
function writeAnnualBeat(g:Game, bigFinanceInput:string|string[], npcNote:string){
  const bigFinanceNotes = (Array.isArray(bigFinanceInput)?bigFinanceInput:[bigFinanceInput])
    .filter(Boolean);
  const bigFinance = bigFinanceNotes.join(" ");
  g.seenStoryTemplateIds = g.seenStoryTemplateIds||[];
  g.recentStoryCategories = g.recentStoryCategories||[];
  g.storyBeatHistory = g.storyBeatHistory||[];
  g.recentEventCategories = g.recentEventCategories||[];
  delete g.flags.pack_beat_tahun;
  /* Beat pek: sekali seumur hidup, tidak mengatasi kewangan besar
     atau milestone Tahun 1/Tingkatan 1, dan tidak serentak popup pek. */
  if (!bigFinance && g.age>=2 && g.age!==7 && g.age!==13
      && nextRandom(g)<(g.age<=6?0.30:0.35)){
    const pack=choosePackBeat(g);
    if (pack){
      const support=annualNoteForAge(g.age,npcNote);
      g.seenStoryTemplateIds.push({id:pack.id,age:g.age});
      g.recentStoryCategories.push(pack.cat);
      g.recentStoryCategories=g.recentStoryCategories.slice(-12);
      g.storyBeatHistory.push({age:g.age,cat:pack.cat,templateId:pack.id});
      g.storyBeatHistory=g.storyBeatHistory.slice(-160);
      g.flags.pack_beat_tahun=g.age;
      addLog(g,`Umur ${g.age}`,pack.text+(support?" "+support:""),"tahun");
      return;
    }
  }
  /* umur 0–6: pool perkembangan + momen keluarga, bukan skrip tetap */
  if (g.age<=6){ writeEarlyAnnualBeat(g,npcNote); return; }
  /* milestone masuk Tahun 1 / sekolah menengah: 5 bingkai berbeza,
     anti-ulang rentas hidup — bukan ayat yang sama tiap run */
  if ((g.age===7||g.age===13) && !bigFinance){
    const guardian=guardianLabel(g);
    const frames = g.age===7 ? [
      {id:"pagar",text:`Darjah 1 bermula tahun ni — beg besar, kasut putih, dan kau mula baca ayat mudah sendiri. ${capFirst(guardian)} lambai di pagar sekolah lebih lama daripada perlu.`},
      {id:"kantin",text:`Tahun 1 tahun ni: benda paling besar bukan kelas, tapi kantin. Kau belajar beratur, pegang duit sendiri, dan ingat meja mana yang selalu kosong masa rehat.`},
      {id:"beg-berat",text:`Masuk Tahun 1, beg sekolah kau berat sampai bahu senget sebelah. Dalam kelas kau duduk tegak-tegak, takut cikgu nampak kau tak faham apa-apa.`},
      {id:"kasut-putih",text:`Kasut putih Tahun 1 kau kotor sebelum tengah hari hari pertama. Cikgu kelas kenal nama kau sebab kau orang pertama angkat tangan masa dia tanya siapa dah pandai baca.`},
      {id:"balik-sendiri",text:`Tahun 1 tahun ni kau mula balik sekolah ikut laluan yang sama tiap hari — kedai runcit, pokok besar, rumah jiran yang ada kucing. Dunia kau jadi besar sikit.`},
    ] : [
      {id:"uniform",text:`Tingkatan 1 tahun ni: uniform baharu, sekolah lebih besar, dan senior nampak tinggi-tinggi belaka. Kau sesat cari kelas dua kali minggu pertama.`},
      {id:"lokar",text:`Masuk sekolah menengah, kau dapat tempat letak beg sendiri dan jadual yang kena salin betul-betul. Subjek pun bertambah — beg makin berat, kepala pun sama.`},
      ...(g.friendMet&&g.friend.alive?[{id:"kawan-sama",text:`Tingkatan 1 dan ${g.friendShort} masuk sekolah yang sama — lega betul. Kantin sekolah menengah lebih besar, tapi meja korang tetap meja yang sama tiap rehat.`}]:[]),
      {id:"bas-awal",text:`Sekolah menengah bermula lebih awal pagi. Bas penuh budak besar, kau berdiri pegang tiang dan belajar tidur berdiri lima minit.`},
      {id:"kelab",text:`Tahun pertama sekolah menengah, cikgu suruh pilih kelab dan persatuan. Borang tu kau renung lama — semua nampak seronok, semua nampak menakutkan sikit.`},
    ];
    const frame=milestoneFrame(g,g.age===7?"tahun1":"menengah",frames);
    const support=annualNoteForAge(g.age,npcNote);
    g.seenStoryTemplateIds.push({id:`${g.age===7?"tahun1":"menengah"}:${frame.id}`,age:g.age});
    g.recentStoryCategories.push("sekolah");
    g.recentStoryCategories=g.recentStoryCategories.slice(-12);
    g.storyBeatHistory.push({age:g.age,cat:"sekolah",
      templateId:`${g.age===7?"tahun1":"menengah"}:${frame.id}`});
    addLog(g,`Umur ${g.age}`,frame.text+(support?" "+support:""),"tahun");
    return;
  }
  /* kewangan besar pun ada jarak: kecuali krisis, jangan berturut-turut */
  const financeTooSoon = bigFinance && g.lastFinanceBeatAge!==null
    && g.age-g.lastFinanceBeatAge<2 && !bigFinance.includes("muflis");
  const beat = chooseStoryBeat(storyCtxFromGame(g), g.seenStoryTemplateIds,
    g.recentStoryCategories, ()=>nextRandom(g), financeTooSoon?"":bigFinance);
  const support = annualNoteForAge(g.age, npcNote);
  if (!beat){ addLog(g,`Umur ${g.age}`,support||`Tahun yang perlahan di ${g.state}.`,"tahun"); return; }
  g.seenStoryTemplateIds.push({id:beat.templateId,age:g.age});
  /* pruning biasa tidak buang sejarah unik/pek (sekali seumur hidup) */
  g.seenStoryTemplateIds = g.seenStoryTemplateIds.filter(s=>
    g.age-s.age<=12 || UNIQUE_STORY_IDS.has(s.id) || s.id.startsWith("pk-"));
  g.recentStoryCategories.push(beat.cat);
  g.recentStoryCategories = g.recentStoryCategories.slice(-12);
  g.storyBeatHistory.push({age:g.age,cat:beat.cat,templateId:beat.templateId,bigFinance:beat.bigFinance});
  g.storyBeatHistory = g.storyBeatHistory.slice(-120);
  if (beat.cat==="kewangan") g.lastFinanceBeatAge = g.age;
  /* kesan kecil ikut kategori — cerita bergerak, bukan sekadar ayat */
  if (beat.cat==="keluarga") applyEffects(g,{parent:1});
  else if (beat.cat==="persahabatan"&&g.friend.alive) applyEffects(g,{friend:1});
  else if (beat.cat==="kesihatan") applyEffects(g,{stats:{kesihatan:1}});
  else if (beat.cat==="bakat"||beat.cat==="pencapaian") applyEffects(g,{stats:{kebahagiaan:1}});
  /* kematian orang rapat jadi perenggan sendiri — tidak ditampal
     hujung beat remeh dalam perenggan yang sama */
  const deathSupport = /meninggal dunia/i.test(support)
    && /^(Mak|Ayah|Datuk|Nenek|Abang|Kakak|Adik|Anak|Cucu|Pasangan|Kawan rapat)/i.test(support);
  if (deathSupport){
    addLog(g,`Umur ${g.age}`,beat.text,"tahun");
    addLog(g,`Umur ${g.age}`,support,"peristiwa");
  } else {
    addLog(g,`Umur ${g.age}`,beat.text+(support?" "+support:""),"tahun");
  }
}
/* Audit cerita: 100 kehidupan log ringkas melalui pengarah yang sama. */
function runStoryAudit(seed:number, current?:Game|null){
  const rng=mulberry32(seed^0x57a1);
  const counts:Record<string,number>={}; let total=0, repeats=0, routineFinance=0, bigFinanceCount=0;
  for (let life=0;life<100;life++){
    const seen:{id:string;age:number}[]=[]; const recent:string[]=[];
    const parentDeathAge=rInt(rng,38,62), friendDeathAge=rInt(rng,55,95);
    const hasJob=rng()<0.85, spouseAge=rng()<0.8?rInt(rng,24,36):999;
    const childAge=spouseAge<900&&rng()<0.85?spouseAge+rInt(rng,1,5):999;
    const personality=[...TRAITS12].sort(()=>rng()-0.5).slice(0,3);
    const interest=rPick(rng,INTERESTS), talent=rPick(rng,["Muzik","Sukan","Matematik","Bahasa","Seni lukis","Teknologi"]);
    const state=rPick(rng,STATES);
    for (let age=7;age<=80;age++){ /* umur 0–6 diaudit berasingan di bawah */
      const ctx:StoryCtx={age,state,nameShort:"Watak",friendShort:"Kawan",
        friendAlive:age>=7&&age<friendDeathAge,friendMet:age>=7,motherAlive:age<parentDeathAge,fatherAlive:age<parentDeathAge+3,
        spouseName:age>=spouseAge?"Pasangan":null,childCount:age>=childAge?2:0,
        jobTitle:hasJob&&age>=23&&age<60?"Pekerja":null,studying:age>=18&&age<=22,retired:age>=60,
        interest,talent,personality,siblingName:rng()<0.7?"Adik":null,
        health:age>60?55:80,happy:65};
      const big = (age===24&&rng()<0.3)||(age===35&&rng()<0.2)||age===60
        ? "Peristiwa besar kewangan berlaku tahun ni, dan kesannya terasa pada cara kau tengok masa depan." : "";
      const beat=chooseStoryBeat(ctx,seen,recent,rng,big);
      if (!beat) continue;
      total++; counts[beat.cat]=(counts[beat.cat]||0)+1;
      if (beat.cat==="kewangan"){ if (beat.bigFinance) bigFinanceCount++; else routineFinance++; }
      if (seen.some(s=>s.id===beat.templateId&&age-s.age<=10)) repeats++;
      seen.push({id:beat.templateId,age}); recent.push(beat.cat);
    }
  }
  const pct=(n:number)=>total?n/total*100:0;
  const sorted=Object.entries(counts).sort((a,b)=>b[1]-a[1]);
  const financePct=pct(counts["kewangan"]||0);
  const maxCat=sorted[0]?.[0]||"—", maxPct=pct(sorted[0]?.[1]||0);
  const failures:string[]=[];
  if (financePct>20) failures.push(`Kewangan ${financePct.toFixed(1)}% melebihi sasaran 20% — pengarah terlalu kerap memilih beat duit.`);
  if (maxPct>35) failures.push(`Kategori ${maxCat} ${maxPct.toFixed(1)}% melebihi 35% — cooldown kategori tidak cukup kuat untuk peringkat umur itu.`);
  if (repeats>0) failures.push(`Template berulang dalam 10 tahun: ${repeats} kali — pool template kategori terlibat terlalu kecil.`);
  if (routineFinance>0) failures.push(`Ayat kewangan rutin: ${routineFinance} — kewangan sepatutnya hanya peristiwa besar/krisis.`);
  const currentCounts:Record<string,number>={};
  for (const h of current?.storyBeatHistory||[]) currentCounts[h.cat]=(currentCounts[h.cat]||0)+1;
  const early=runEarlyChildhoodAudit(seed);
  failures.push(...early.failures);
  return {lives:100,total,counts,sorted,financePct,maxCat,maxPct,repeats,routineFinance,
    bigFinanceCount,failures,pass:failures.length===0,currentCounts,early,
    currentTotal:(current?.storyBeatHistory||[]).length};
}

/* ============================== SPM + PATHS ============================== */

const SPM_SUBJECTS = ["Bahasa Melayu","Sejarah","Bahasa Inggeris","Matematik","Sains","Elektif 1","Elektif 2","Elektif 3"];
function gradeOf(mark:number):string {
  return mark>=80?"A":mark>=75?"A−":mark>=70?"B+":mark>=65?"B":mark>=55?"C+":mark>=50?"C":mark>=40?"D":"E";
}
/* Peraturan sebenar yang juga digunakan ujian logik. */
function evaluateSpm(subjects:SpmSubject[], attempts:number):SpmResult {
  const mark = (name:string)=>subjects.find(s=>s.subject===name)?.mark ?? 0;
  const credits = subjects.filter(s=>s.mark>=50).length;
  /* Kiraan A masukkan A−, A dan A+ (markah 75 ke atas). */
  const aCount = subjects.filter(s=>s.mark>=75 || /^A/.test(s.grade||"")).length;
  const cert = mark("Bahasa Melayu")>=40 && mark("Sejarah")>=40;
  let category:SpmCat;
  if (!cert) category="Gagal";
  else if (credits<=3 || mark("Bahasa Melayu")<50) category="Lemah";
  else if (credits>=7 && aCount>=4) category="Cemerlang";
  else if (credits>=6 || aCount>=2) category="Baik";
  else category="Sederhana";
  const score = Math.round(subjects.reduce((a,s)=>a+s.mark,0)/Math.max(1,subjects.length));
  return { category, cert, credits, aCount, score, attempts, subjects };
}
function computeSpm(g:Game, repeat:boolean):SpmResult {
  const attempts = (g.spm?.attempts||0)+1;
  const base = g.stats.kepintaran*0.55 + g.stats.disiplin*0.35 + g.studyBoost*4
    + (g.flags.trial_belajar?4:0) + (repeat?8:0);
  const aptitude:Record<string,number> = {"Bahasa Melayu":4,"Sejarah":2,"Bahasa Inggeris":0,"Matematik":-3,"Sains":-2,"Elektif 1":1,"Elektif 2":0,"Elektif 3":-1};
  const subjects = SPM_SUBJECTS.map(subject=>{
    const mark = Math.max(5, Math.min(98, Math.round(base + (aptitude[subject]||0) + rnd(-14,14))));
    return { subject, mark, grade:gradeOf(mark) };
  });
  return evaluateSpm(subjects, attempts);
}
function spmMark(spm:SpmResult, name:string):number { return spm.subjects?.find(s=>s.subject===name)?.mark ?? 0; }
function spmGrade(spm:SpmResult, name:string):string { return spm.subjects?.find(s=>s.subject===name)?.grade ?? "—"; }
function canDiploma(s:SpmResult):boolean {
  return s.cert && s.credits>=4 && spmMark(s,"Bahasa Melayu")>=50
    && (spmMark(s,"Matematik")>=50 || spmMark(s,"Bahasa Inggeris")>=50);
}
function canStpm(s:SpmResult):boolean {
  return s.cert && s.credits>=4 && spmMark(s,"Bahasa Melayu")>=50;
}
function canMatrik(s:SpmResult):boolean {
  return s.cert && s.credits>=6 && ["Bahasa Melayu","Bahasa Inggeris","Matematik","Sains"].every(n=>spmMark(s,n)>=50);
}
function canTvet(s:SpmResult):boolean { return s.cert && s.credits>=1; }
function diplomaLock(s:SpmResult):string {
  const kurang:string[] = [];
  if (!s.cert) kurang.push(`tiada sijil (Bahasa Melayu gred ${spmGrade(s,"Bahasa Melayu")}, Sejarah gred ${spmGrade(s,"Sejarah")} — kedua-duanya mesti lulus)`);
  if (s.credits<4) kurang.push(`slip kau ${s.credits} kredit`);
  if (spmMark(s,"Bahasa Melayu")<50) kurang.push(`Bahasa Melayu gred ${spmGrade(s,"Bahasa Melayu")} belum kredit`);
  if (spmMark(s,"Matematik")<50 && spmMark(s,"Bahasa Inggeris")<50)
    kurang.push(`Matematik gred ${spmGrade(s,"Matematik")} dan Bahasa Inggeris gred ${spmGrade(s,"Bahasa Inggeris")}`);
  return `Diploma tidak layak. Perlu sijil, sekurang-kurangnya 4 kredit termasuk Bahasa Melayu dan Matematik atau Bahasa Inggeris. Kekurangan slip kau: ${kurang.join("; ")}.`;
}
function stpmLock(s:SpmResult):string {
  const kurang:string[] = [];
  if (!s.cert) kurang.push(`tiada sijil (Bahasa Melayu gred ${spmGrade(s,"Bahasa Melayu")}, Sejarah gred ${spmGrade(s,"Sejarah")})`);
  if (s.credits<4) kurang.push(`slip kau ${s.credits} kredit`);
  if (spmMark(s,"Bahasa Melayu")<50) kurang.push(`Bahasa Melayu gred ${spmGrade(s,"Bahasa Melayu")} belum kredit`);
  return `STPM tidak layak. Perlu sijil, Bahasa Melayu kredit dan sekurang-kurangnya 4 kredit. Kekurangan slip kau: ${kurang.join("; ")}.`;
}
function matrikLock(s:SpmResult):string {
  const lemah = ["Bahasa Melayu","Bahasa Inggeris","Matematik","Sains"].filter(n=>spmMark(s,n)<50)
    .map(n=>`${n} gred ${spmGrade(s,n)}`);
  return `Matrikulasi/Asasi tidak layak. Perlu sekurang-kurangnya 6 kredit dan Bahasa Melayu, Bahasa Inggeris, Matematik serta Sains semuanya kredit. Slip kau ${s.credits} kredit${lemah.length?`; belum kredit: ${lemah.join(", ")}`:""}.`;
}
function offerChance(path:string, s:SpmResult):number {
  if (path==="diploma") return s.credits>=7?0.97:s.credits===6?0.90:s.credits===5?0.75:0.55;
  if (path==="stpm") return s.credits>=5?0.95:0.85;
  if (path==="matrikulasi") return s.category==="Cemerlang"?0.85:s.credits>=7?0.70:0.45;
  return 0.90; /* sijil/TVET & TVET Asas */
}

function spmEvent(g:Game, repeat=false):PendingEvent {
  const r = computeSpm(g, repeat);
  const slip = r.subjects.map(s=>({subject:s.subject, grade:s.grade}));
  const effFlags = { spm_score:r.score, spm_grade:r.category, spm_kategori:r.category,
    spm_sijil:r.cert?"layak":"tidak layak", spm_kredit:r.credits, spm_a:r.aCount,
    spm_subjek:JSON.stringify(r.subjects), spm_percubaan:r.attempts };
  const chain = repeat ? "laluan" : undefined;
  /* Ayat cerita maksimum 2 ayat pendek — gred/kredit/sijil tidak
     diulang di sini, itu kerja chip ringkasan dan slip. */
  const frame=milestoneFrame(g,"spm",[
    {id:"dewan",text:"Dewan sekolah bising dengan suara orang banding slip. Nama kau dipanggil, kau jalan ke depan dengan kaki rasa ringan."},
    {id:"pagar",text:"Slip keputusan dah di tangan kau, tapi kau baca dia tepi pagar sekolah dulu, jauh sikit dari orang ramai."},
    {id:"kawan-mesej",text:"Telefon kau bergetar tak berhenti — kawan-kawan mesej tanya keputusan masing-masing. Kau baca slip sendiri dulu sebelum balas sesiapa."},
    {id:"cikgu-edarkan",text:"Cikgu kelas edarkan slip seorang demi seorang dan berhenti lama sikit depan meja kau sebelum hulur slip tu."},
    ...(aliveParent(g)?[{id:"tunggu-luar",text:`${g.mother.alive?"Mak":"Ayah"} tunggu luar pagar dari tadi. Kau baca slip tu sekali lalu, lepas tu baru jalan keluar jumpa dia.`}]:[]),
  ]);
  return {
    id: repeat?"spm-ulang":"spm",
    category: repeat?`Ulang SPM · Percubaan ${r.attempts}`:"SPM · Peristiwa Wajib",
    title: repeat?"Keputusan Ulang SPM":"Keputusan SPM Keluar",
    text:frame.text,
    slip, slipNote:"Kredit = C ke atas",
    choices:[
      {label:"Terima keputusan",outcome:`Keputusan direkod: ${r.category}, ${r.cert?"sijil layak":"tiada sijil"}, ${r.credits} kredit. Sekarang pilih laluan yang kau memang layak.`,
       eff:{stats:{disiplin:3,kepintaran:1,kebahagiaan:r.cert?3:-2},flags:effFlags,chain}},
      {label:r.cert?"Raikan dengan keluarga":"Tenangkan diri dengan keluarga",outcome:`Apa pun keputusannya (${r.category}), keluarga tetap keluarga. Esok fikir laluan.`,
       eff:{parent:5,stats:{kebahagiaan:r.cert?6:2},flags:effFlags,chain}},
      ...(g.friend.alive&&g.friendMet?[{label:`Lepak dengan ${g.friendShort}`,outcome:`Kau dan ${g.friendShort} banding slip, gelak pasal subjek yang sama-sama sangkut. Lega sikit.`,
       eff:{friend:5,stats:{kebahagiaan:4},flags:effFlags,chain}}]:[]),
    ],
  };
}
/* Ringkasan kad SPM diterbitkan daripada slip semasa render, jadi
   kad lama dalam simpanan pun ringkas tanpa ubah keputusan/gred.
   Peraturan sama: kredit C ke atas, A termasuk A−, sijil hanya bila
   Bahasa Melayu dan Sejarah dua-dua lulus (D ke atas). */
function isSpmCard(ev:PendingEvent):boolean {
  return ev.id==="spm" || ev.id==="spm-ulang";
}
function spmCardSummary(ev:PendingEvent){
  const slip = ev.slip||[];
  const grade = (n:string)=>slip.find(s=>s.subject===n)?.grade||"—";
  const pass = (gr:string)=>!!gr && gr!=="—" && gr!=="E";
  const credit = (gr:string)=>["A+","A","A−","A-","B+","B","C+","C"].includes(gr);
  const bm = grade("Bahasa Melayu"), sj = grade("Sejarah");
  const cert = pass(bm) && pass(sj);
  const credits = slip.filter(s=>credit(s.grade)).length;
  const aCount = slip.filter(s=>/^A/.test(String(s.grade||"").trim())).length;
  const category = !cert ? "Gagal"
    : credits<=3 || !credit(bm) ? "Lemah"
    : credits>=7 && aCount>=4 ? "Cemerlang"
    : credits>=6 || aCount>=2 ? "Baik" : "Sederhana";
  const attempts = Number(/Percubaan\s*(\d+)/.exec(`${ev.title} ${ev.category}`)?.[1]||0);
  return { bm, sj, cert, credits, aCount, category, attempts,
    total:slip.length||8, bmPass:pass(bm), sjPass:pass(sj) };
}
function spmCertLine(ev:PendingEvent):string {
  const s = spmCardSummary(ev);
  return s.cert
    ? `Bahasa Melayu ${s.bm} dan Sejarah ${s.sj}, dua-dua lulus.`
    : `Bahasa Melayu ${s.bm}, ${s.bmPass?"lulus":"tak lulus"}. Sejarah ${s.sj}, ${s.sjPass?"lulus":"tak lulus"}.`;
}
/* Kad lama: ayat panjang gaya laporan diganti 2 ayat pendek.
   Ibu bapa hanya disebut bila masih hidup dalam state. */
function spmCardStory(g:Game, ev:PendingEvent):string {
  if (!/Kategori:|Sijil SPM:|Kredit:/.test(ev.text)) return ev.text;
  const parent = g.mother?.alive ? "Mak" : g.father?.alive ? "Ayah" : null;
  const first = ev.id==="spm-ulang"
    ? "Slip ulang SPM dah di tangan kau."
    : "Cikgu hulur slip depan kelas.";
  return parent
    ? `${first} ${parent} tunggu di luar pagar sekolah.`
    : `${first} Kau baca slip tu perlahan-lahan.`;
}
/* Label butang kad lama dipendekkan masa render; kesan pilihan sama. */
function spmCardChoiceLabel(label:string, cert:boolean):string {
  if (label.startsWith("Terima keputusan")) return "Terima keputusan";
  if (label.includes("dengan keluarga"))
    return cert ? "Raikan dengan keluarga" : "Tenangkan diri dengan keluarga";
  return label.replace(/\s+dulu$/,"");
}

/* Kiraan A masukkan A−, A dan A+ — slip lama yang tersimpan pun
   dibetulkan masa papar, bukan sekadar keputusan baharu. */
function slipACount(slip:{subject:string;grade:string}[]):number {
  return slip.filter(s=>/^A/.test(String(s.grade||"").trim())).length;
}
function fixACountText(text:string, slip:{subject:string;grade:string}[]):string {
  return text.replace(/\b\d+ A\b/, `${slipACount(slip)} A`);
}
function spmACount(s:SpmResult):number {
  return s.subjects?.length
    ? s.subjects.filter(x=>x.mark>=75 || /^A/.test(x.grade||"")).length
    : s.aCount;
}
/* Kad keputusan (SPM/Ulang SPM/STPM/Matrikulasi/Diploma/Ijazah):
   susunan padat ikut ketinggian skrin, butang pin di bawah kad. */
function isResultEvent(ev:PendingEvent):boolean {
  return !!ev.slip || ["tawaran","graduasi","sambung-ijazah","stpm-gagal"].includes(ev.id);
}

const PATH_LABEL:Record<string,string> = {
  matrikulasi:"Matrikulasi / Asasi", diploma:"Diploma", stpm:"STPM",
  tvet:"Sijil / TVET", tvet_asas:"TVET Asas",
};
function studyingFor(path:string):Studying {
  switch(path){
    case "matrikulasi": return {path,label:"Matrikulasi / Asasi",yearsLeft:1,totalYears:1,yearlyLoan:0,yearlyNet:-600};
    case "diploma": return {path,label:"Diploma",yearsLeft:3,totalYears:3,yearlyLoan:8000,yearlyNet:-600};
    case "stpm": return {path,label:"STPM (Tingkatan 6)",yearsLeft:2,totalYears:2,yearlyLoan:0,yearlyNet:-300};
    case "tvet": return {path,label:"Sijil / TVET",yearsLeft:2,totalYears:2,yearlyLoan:0,yearlyNet:-1200};
    case "ijazah": return {path,label:"Ijazah",yearsLeft:3,totalYears:3,yearlyLoan:12000,yearlyNet:-600};
    case "pascasiswazah": return {path,label:"Pascasiswazah",yearsLeft:2,totalYears:2,yearlyLoan:0,yearlyNet:-1200};
    default: return {path:"tvet_asas",label:"TVET Asas",yearsLeft:1,totalYears:1,yearlyLoan:0,yearlyNet:-600};
  }
}
function rejectedPaths(g:Game):string[] {
  return String(g.flags.ditolak_tahun_ini||"").split(",").filter(Boolean);
}
function pathChoices(g:Game, rejected:string[]):Choice[] {
  const spm = g.spm || evaluateSpm(SPM_SUBJECTS.map(subject=>({subject,mark:0,grade:"E"})),1);
  const ulangCost = g.family==="B40"?0:g.family==="M40"?300:600;
  const ulangPay = Math.min(ulangCost, Math.max(0,g.cash));
  const ditolakFlag = rejected.join(",");
  const mohon = (path:string, sub:string, locked?:string):Choice => ({
    label:`Mohon ${PATH_LABEL[path]}`, sub,
    locked: rejected.includes(path)
      ? `${PATH_LABEL[path]} dah menolak permohonan kau tahun ini — tidak boleh mohon semula tahun yang sama. Pilih laluan lain.`
      : locked,
    outcome:`Kau mohon ${PATH_LABEL[path]} dengan slip ${spm.credits} kredit. Layak mohon bukan bermakna terus dapat — tunggu keputusan tawaran.`,
    eff:{flags:{permohonan:path, ditolak_tahun_ini:ditolakFlag}, chain:"tawaran"},
  });
  const choices:Choice[] = [
    mohon("matrikulasi","1 tahun · peluang tawaran ikut kredit · kemudian mohon Ijazah",
      canMatrik(spm)?undefined:matrikLock(spm)),
    mohon("diploma","3 tahun · pembiayaan dipilih kemudian (PTPTN hanya jika ambil)",
      canDiploma(spm)?undefined:diplomaLock(spm)),
    mohon("stpm","2 tahun · kemudian mohon Ijazah jika keputusan STPM layak",
      canStpm(spm)?undefined:stpmLock(spm)),
    mohon("tvet","2 tahun · Sijil Kemahiran · kerja lebih awal",
      canTvet(spm)?undefined:`Sijil/TVET tidak layak. Perlu sijil SPM dan sekurang-kurangnya 1 kredit. Slip kau ${spm.credits} kredit, ${spm.cert?"sijil layak":"tiada sijil (Bahasa Melayu gred "+spmGrade(spm,"Bahasa Melayu")+", Sejarah gred "+spmGrade(spm,"Sejarah")+")"}.`),
  ];
  if (spm.category==="Gagal"||spm.category==="Lemah")
    choices.push(mohon("tvet_asas","1 tahun · Sijil Kemahiran Asas · untuk Gagal/Lemah"));
  if (spm.attempts<2) choices.push({label:"Ulang SPM",
    sub:`1 tahun · kos ${ulangCost===0?"ditanggung bantuan/keluarga":rm(ulangCost)} · percubaan ke-${spm.attempts+1} daripada maksimum 2`,
    outcome:"Kau daftar ulang SPM setahun. Fokus subjek wajib dan kredit — aktiviti Belajar bantu keputusan baharu.",
    eff:{studying:{path:"ulang_spm",label:"Ulang SPM",yearsLeft:1,totalYears:1,yearlyLoan:0,yearlyNet:0},
      cash:-ulangPay, flags:{laluan_selepas_spm:"ulang_spm",ditolak_tahun_ini:ditolakFlag},status:"Mengulang SPM"}});
  choices.push({label:"Cari Kerja",
    sub:`Ikut kelayakan ${spm.cert?"SPM":"tanpa sijil SPM"} di ${g.state} · tiada jaminan jawatan atau gaji`,
    outcome:"Kau mula mencari kerja — hantar permohonan, tunggu panggilan, pergi interview. Belum ada jawatan atau gaji yang dijanjikan.",
    eff:{flags:{laluan_selepas_spm:"kerja",ditolak_tahun_ini:ditolakFlag},
      qualification:spm.cert?"SPM":"Tiada SPM", status:"Mencari kerja", chain:"cari-kerja-awal"}});
  /* Pilihan yang tidak layak ditapis keluar — tidak ditunjuk langsung. */
  return choices.filter(c=>!c.locked);
}
function pathEvent(g:Game):PendingEvent {
  const spm = g.spm || evaluateSpm(SPM_SUBJECTS.map(subject=>({subject,mark:0,grade:"E"})),1);
  const frame=milestoneFrame(g,"aliran",[
    {id:"kaunseling",text:"Dalam bilik kaunseling, cikgu bentang slip kau atas meja dan lukis laluan-laluan yang terbuka dengan pen merah."},
    {id:"meja-dapur",text:"Borang permohonan bersusun atas meja dapur rumah. Semua orang bagi pendapat, tapi yang kena tanda pilihan tu kau."},
    {id:"kawan-banding",text:"Kawan-kawan sibuk banding pilihan masing-masing dalam group chat. Kau senyap baca, lepas tu semak slip sendiri sekali lagi."},
    {id:"hari-terbuka",text:"Hari terbuka kolej dan institusi penuh gerai dan risalah. Kau kumpul risalah sampai beg penuh, balik rumah baru baca betul-betul."},
    {id:"malam-semak",text:"Malam ni kau semak syarat tiap laluan satu-satu depan slip kau. Yang slip kau sokong, yang tu je kau berani mohon."},
  ]);
  return { id:"laluan", category:"Selepas SPM", title:"Mohon Laluan Hidup",
    text:`${frame.text} Slip kau: kategori ${spm.category}, ${spm.cert?"sijil layak":"tiada sijil"}, ${spm.credits} kredit, ${spmACount(spm)} A. Layak mohon bukan bermakna terus dapat tawaran — pilih permohonan yang slip kau memang sokong.`,
    choices: pathChoices(g, rejectedPaths(g)) };
}
function tawaranEvent(g:Game):PendingEvent {
  const spm = g.spm || evaluateSpm(SPM_SUBJECTS.map(subject=>({subject,mark:0,grade:"E"})),1);
  const path = String(g.flags.permohonan||"diploma");
  const label = PATH_LABEL[path]||path;
  const chance = offerChance(path, spm);
  const accepted = Math.random()<chance;
  if (accepted) {
    const st = studyingFor(path);
    const rejected = [...new Set([...rejectedPaths(g), path])].join(",");
    return { id:"tawaran", category:"Keputusan Permohonan", title:`Tawaran ${label} Diterima!`,
      text:`Surat tawaran sampai: permohonan ${label} kau DITERIMA (slip ${spm.credits} kredit, peluang tawaran anggaran ${Math.round(chance*100)}%). Barulah status belajar dan tempoh ${st.totalYears} tahun bermula — jika kau terima.${path==="diploma"?" Pembiayaan dipilih selepas ini; PTPTN hanya jika kau pilih ambil.":""}`,
      choices:[
        path==="diploma"
        ? {label:`Terima tawaran ${label}`, sub:`${st.totalYears} tahun · pilih pembiayaan selepas ini`,
           outcome:`Kau terima tawaran ${label}. Sekarang pilih cara bayar yuran dan sara hidup — PTPTN hanya wujud jika kau pilih ambil.`,
           eff:{flags:{laluan_selepas_spm:path, tawaran_terakhir:`${label} diterima`, pembiayaan_path:"diploma"},
             chain:"pembiayaan", stats:{kebahagiaan:5,reputasi:2}}}
        : {label:`Terima tawaran ${label}`, sub:`${st.totalYears} tahun · status: Pelajar ${st.label}`,
         outcome:`Kau terima tawaran ${label} dan daftar sebagai pelajar. Permohonan dan tawaran direkod — ini hasil slip kau, bukan jaminan automatik.`,
         eff:{studying:st, flags:{laluan_selepas_spm:path, tawaran_terakhir:`${label} diterima`},
           status:path==="matrikulasi"?"Matrikulasi / Asasi":`Pelajar ${st.label}`, stats:{kebahagiaan:5,reputasi:2}}},
        {label:"Tolak tawaran, pilih laluan lain",
         outcome:`Kau tolak tawaran ${label}. Laluan tu tidak dimohon semula tahun ini — pilih fallback lain.`,
         eff:{flags:{ditolak_tahun_ini:rejected, tawaran_terakhir:`${label} ditolak pemain`}, chain:"laluan"}},
      ]};
  }
  const rejected = [...new Set([...rejectedPaths(g), path])];
  const fallback = pathChoices(g, rejected).filter(c=>c.label!==`Mohon ${label}`);
  return { id:"tawaran", category:"Keputusan Permohonan", title:`Permohonan ${label} Ditolak`,
    text:`Keputusan sampai: permohonan ${label} kau DITOLAK tahun ini (slip ${spm.credits} kredit, peluang tawaran anggaran ${Math.round(chance*100)}% — layak mohon tidak menjamin tawaran). ${label} tidak boleh dimohon semula tahun yang sama, tapi kau tidak tersangkut: pilih fallback yang masih layak di bawah.`,
    choices: fallback.map(c=>({...c,
      eff:{...c.eff, flags:{...(c.eff.flags||{}), ditolak_tahun_ini:rejected.join(","),
        tawaran_terakhir:`${label} ditolak`}}})) };
}
function cariKerjaEvent(g:Game):PendingEvent {
  const qual = g.qualification || (g.spm?.cert?"SPM":"Tiada SPM");
  const chance = 0.5 + g.stats.kepintaran/300 + g.stats.reputasi/500;
  if (Math.random()<chance) {
    const job = assignJob(qual, g.state, g.spm?.category);
    const monthly = Math.round(job.salary/12);
    return { id:"cari-kerja-awal", category:"Cari Kerja", title:"Dapat Tawaran Kerja",
      text:`${firstJobFrameText(g)}Selepas beberapa minggu mencari di ${g.state} — hantar permohonan, tunggu, interview — ada tawaran yang sesuai kelayakan ${qual}: ${job.title}, ${rm(monthly)} sebulan (${rm(job.salary)} setahun)${job.formal?", kerja formal dengan KWSP":", kerja tidak formal tanpa KWSP"}. Ini hasil tempoh mencari, bukan jaminan serta-merta.`,
      choices:[
        {label:`Terima: ${job.title}`, sub:`${rm(monthly)}/bulan${job.formal?" · ada KWSP":" · tidak formal, tiada KWSP"}`,
         outcome:`Kau mula kerja sebagai ${job.title} dengan gaji ${rm(monthly)} sebulan di ${g.state}. ${job.formal?"KWSP mula terkumpul.":"Kerja tidak formal — tiada caruman KWSP."}`,
         eff:{job,studying:null,status:job.title,stats:{kebahagiaan:4,reputasi:2}}},
        {label:"Tolak, mohon laluan pendidikan pula",
         outcome:"Kau tolak tawaran tu dan kembali semak laluan pendidikan yang masih layak.",
         eff:{status:"Mencari laluan", chain:"laluan"}},
        {label:"Tolak, terus mencari kerja lain",
         outcome:"Kau terus mencari. Buat masa ni belum ada gaji — guna aktiviti Cari Kerja tahun depan.",
         eff:{job:null,status:"Mencari kerja",stats:{disiplin:2}}},
      ]};
  }
  return { id:"cari-kerja-awal", category:"Cari Kerja", title:"Belum Ada Rezeki Kerja",
    text:`Beberapa minggu mencari kerja di ${g.state} dengan kelayakan ${qual}: permohonan dihantar, ada interview, tapi belum ada tawaran. Cari Kerja memang tidak menjamin jawatan. Kau tidak tersangkut — pilih langkah seterusnya.`,
    choices:[
      {label:"Mohon laluan pendidikan yang layak",
       outcome:"Kau kembali ke senarai permohonan pendidikan ikut slip SPM kau.",
       eff:{status:"Mencari laluan", chain:"laluan"}},
      {label:"Terus mencari kerja",
       outcome:"Kau kekal mencari kerja. Aktiviti Cari Kerja tahun depan bagi peluang baharu.",
       eff:{job:null,status:"Mencari kerja",stats:{disiplin:2,kebahagiaan:-1}}},
    ]};
}

function graduationEvent(g:Game):PendingEvent {
  const qual = g.qualification;
  const jobA = assignJob(qual, g.state, g.spm?.category);
  let jobB = assignJob(qual, g.state, g.spm?.category);
  if (jobB.title===jobA.title) jobB = {...jobB, title:jobA.title+" (dekat rumah)", salary:Math.round(jobA.salary*0.92)};
  return { id:"graduasi", category:"Kerjaya", title:`Tamat ${qual}!`,
    text:`${firstJobFrameText(g)}Hari tamat pengajian. Kelayakan akhir kau: ${qual}. ${g.ptptn>0?`Hutang PTPTN terkumpul ${rm(g.ptptn)} — bayaran balik hanya bermula bila kau bekerja.`:"Tiada hutang PTPTN untuk laluan ni."} Dua tawaran kerja yang sesuai dengan kelayakan ${qual} menunggu di meja kau.`,
    choices:[
      {label:`Terima: ${jobA.title}`, sub:`${rm(jobA.salary)}/tahun${jobA.formal?" · ada KWSP":" · tiada KWSP (tidak formal)"}`,
       outcome:`Kau mula kerja sebagai ${jobA.title}, gaji ${rm(jobA.salary)} setahun. Pengalaman bermula dari sifar — promosi perlukan sekurang-kurangnya 3 tahun.`,
       eff:{job:jobA,studying:null,status:jobA.title,stats:{kebahagiaan:5,reputasi:3},parent:4}},
      {label:`Terima: ${jobB.title}`, sub:`${rm(jobB.salary)}/tahun · dekat dengan rumah`,
       outcome:`Kau pilih ${jobB.title} yang dekat dengan keluarga, gaji ${rm(jobB.salary)} setahun.`,
       eff:{job:jobB,studying:null,status:jobB.title,stats:{kebahagiaan:4},parent:6}},
      {label:"Rehat / cari kerja sendiri dulu", sub:"Belum bekerja — guna aktiviti Cari Kerja",
       outcome:"Kau tangguh terima tawaran dan cari sendiri. Buat masa ni belum ada gaji, KWSP pun tak bergerak.",
       eff:{job:null,studying:null,status:"Mencari kerja",stats:{kebahagiaan:2}}},
      ...(qual==="Ijazah"&&g.stats.kepintaran>=72?[{label:"Sambung Pascasiswazah (2 tahun)",
        sub:"Untuk graduan cemerlang · kelayakan akhir: Pascasiswazah",
        outcome:"Keputusan ijazah kau cukup cemerlang untuk tempat pascasiswazah. Kau sambung belajar dua tahun lagi.",
        eff:{studying:studyingFor("pascasiswazah"),job:null,status:"Pelajar Pascasiswazah",
          flags:{laluan_selepas_spm:"pascasiswazah"},stats:{kepintaran:3}}}]:[]),
    ]};
}

function sambungIjazahEvent(g:Game):PendingEvent {
  const from = g.path==="stpm" ? "STPM" : "Matrikulasi / Asasi";
  const qualNow = g.path==="stpm" ? "STPM" : "Matrikulasi";
  const job = assignJob(qualNow, g.state, g.spm?.category);
  return { id:"sambung-ijazah", category:"Pendidikan", title:`Lulus ${from} — Sambung Ijazah?`,
    text:`Kau lulus ${from}. Tapi ingat: ${from} sahaja bukan ijazah — kerja bertaraf ijazah belum terbuka. Sambung Ijazah 3 tahun (PTPTN ±RM36,000) untuk buka kerja profesional, atau mula kerja peringkat ${qualNow} sekarang.`,
    choices:[
      {label:"Sambung Ijazah (3 tahun)", sub:"Pilih pembiayaan selepas ini · kelayakan akhir: Ijazah",
       outcome:"Kau terima tempat ijazah. Sekarang pilih pembiayaan — PTPTN hanya jika kau pilih ambil.",
       eff:{flags:{laluan_selepas_spm:"ijazah", pembiayaan_path:"ijazah"},chain:"pembiayaan"}},
      {label:`Mula kerja sebagai ${job.title}`, sub:`${rm(job.salary)}/tahun · peringkat ${qualNow}, bukan ijazah`,
       outcome:`Kau mula kerja sebagai ${job.title}. Gaji peringkat ${qualNow} — jujur dengan kelayakan semasa.`,
       eff:{job,studying:null,qualification:qualNow,status:job.title,stats:{kebahagiaan:3}}},
    ]};
}

function stpmGagalEvent(g:Game):PendingEvent {
  const job = assignJob("SPM", g.state, g.spm?.category);
  const from = g.path==="matrikulasi" ? "Matrikulasi / Asasi" : "STPM";
  return { id:"stpm-gagal", category:"Pendidikan", title:`${from} Tak Lepas ke Ijazah`,
    text:`Keputusan ${from} tak cukup untuk tawaran ijazah. Sakit, tapi bukan penamat: ${g.spm&&canDiploma(g.spm)?"diploma masih terbuka sebab slip SPM kau layak, atau ":""}mula kerja peringkat SPM.`,
    choices:[
      {label:"Mohon Diploma (3 tahun)", sub:"PTPTN ±RM24,000 jika tawaran diterima",
       locked: g.spm && !canDiploma(g.spm) ? diplomaLock(g.spm) : undefined,
       outcome:"Kau mohon Diploma. Laluan lebih panjang — tunggu keputusan tawaran dulu.",
       eff:{flags:{permohonan:"diploma"}, chain:"tawaran"}},
      {label:`Mula kerja sebagai ${job.title}`, sub:`${rm(job.salary)}/tahun`,
       outcome:`Kau mula kerja sebagai ${job.title} dengan kelayakan SPM.`,
       eff:{job,studying:null,qualification:"SPM",status:job.title}},
    ].filter(c=>!c.locked)};
}

/* PTPTN hanya wujud jika pemain pilih ambil. */
function fundingEvent(g:Game):PendingEvent {
  const path = String(g.flags.pembiayaan_path||"diploma");
  const st = studyingFor(path);
  const totalLoan = st.yearlyLoan*st.totalYears;
  const mk = (funding:string):Studying => ({...st, funding,
    yearlyLoan: funding==="ptptn" ? st.yearlyLoan : 0});
  return { id:"pembiayaan", category:"Pembiayaan Belajar", title:`Macam Mana Nak Bayar ${st.label}?`,
    text:`Yuran dan sara hidup ${st.label} selama ${st.totalYears} tahun perlu ditanggung seseorang. Ambil PTPTN bermakna hutang PTPTN ±${rm(totalLoan)} wujud dan dibayar balik selepas bekerja. Jika keluarga/biasiswa tanggung atau kau bayar sendiri, tiada hutang PTPTN langsung.`,
    choices:[
      {label:"Ambil PTPTN", sub:`Hutang PTPTN ±${rm(totalLoan)} · bayar balik selepas bekerja`,
       outcome:`Kau ambil PTPTN dan daftar sebagai Pelajar ${st.label}. Hutang PTPTN akan terkumpul tahun demi tahun — dan hanya sebab kau pilih ambil.`,
       eff:{studying:mk("ptptn"),status:`Pelajar ${st.label}`,
         flags:{ambil_ptptn:true,pembiayaan_belajar:"ptptn"},stats:{kebahagiaan:3}}},
      {label:"Keluarga / biasiswa tanggung", sub:"Tiada hutang PTPTN",
       outcome:`Keluarga dan biasiswa kecil tampung kos ${st.label} kau. Kau daftar sebagai pelajar tanpa hutang PTPTN.`,
       eff:{studying:mk("keluarga"),status:`Pelajar ${st.label}`,parent:3,
         flags:{ambil_ptptn:false,pembiayaan_belajar:"keluarga"},stats:{kebahagiaan:4}}},
      {label:"Bayar sendiri dari simpanan", sub:"Perlu tunai sekurang-kurangnya RM4,000 · tiada PTPTN",
       locked: g.cash<4000 ? "tunai tidak cukup" : undefined,
       outcome:`Kau bayar sendiri kos permulaan ${st.label} dari simpanan dan kerja sambilan. Tiada hutang PTPTN.`,
       eff:{studying:mk("sendiri"),status:`Pelajar ${st.label}`,cash:-2400,
         flags:{ambil_ptptn:false,pembiayaan_belajar:"sendiri"},stats:{disiplin:3,kebahagiaan:2}}},
    ].filter(c=>!c.locked)};
}

/* Kerja pertama: bingkai cara tawaran tu sampai, sekali sahaja */
function firstJobFrameText(g:Game):string {
  if (g.flags["varian_kerja-pertama"]) return "";
  const frame=milestoneFrame(g,"kerja-pertama",[
    {id:"interview",text:"Interview terakhir tu panel tanya soalan yang kau tak jangka, tapi kau jawab juga. "},
    {id:"kawan-rekomen",text:"Kawan yang kerja situ yang rekomen nama kau pada bos dia. "},
    {id:"iklan",text:"Iklan jawatan tu kau nampak tampal di papan kenyataan dan dalam telefon serentak minggu yang sama. "},
    {id:"walk-in",text:"Kau masuk tanya sendiri ada kerja kosong tak, bawa sijil dalam fail plastik. "},
    {id:"cikgu-cadang",text:"Cikgu lama kau yang cadangkan nama kau bila dengar tempat tu cari orang. "},
  ]);
  return frame.text;
}
function jobOfferEvent(g:Game):PendingEvent {
  const title = String(g.flags.tawaran_kerja_jawatan||"Pembantu Kedai");
  const salary = Number(g.flags.tawaran_kerja_gaji||20400);
  const job:Job = {title, salary, yearsExp:0, formal:true};
  return { id:"tawaran-kerja", category:"Kerja", title:"Ada Tawaran Kerja",
    text:`${firstJobFrameText(g)}Selepas ${g.unemployedYears>=2?"lebih dua tahun":"beberapa lama"} buat kerja sambilan dan cari peluang, ada tawaran: ${title}, gaji ${rm(Math.round(salary/12))} sebulan di ${g.state}, kerja formal dengan KWSP.`,
    choices:[
      {label:`Terima: ${title}`, sub:`${rm(Math.round(salary/12))}/bulan · ada KWSP`,
       outcome:`Kau dapat kerja sebagai ${title} dengan gaji ${rm(Math.round(salary/12))} sebulan. Akhirnya ada pendapatan tetap.`,
       eff:{job,studying:null,status:title,stats:{kebahagiaan:5,reputasi:2}}},
      {label:"Tolak, kekal kerja sambilan dulu",
       outcome:"Kau tolak tawaran tu dan kekal dengan kerja sambilan. Pendapatan gig masih ada, cuma tak tetap.",
       eff:{financeMode:"gig",stats:{kebahagiaan:1}}},
    ]};
}

function familyPressureEvent(g:Game):PendingEvent {
  const parent = g.mother.alive ? "Mak" : "Ayah";
  return { id:"tekanan-keluarga", category:"Keluarga", title:`${parent} Mula Risau`,
    text:`Dah ${g.unemployedYears} tahun kau belum ada kerja tetap. ${parent} cakap perlahan masa makan: "Sampai bila nak sambilan je? Cuba cari betul-betul." Nada dia risau, bukan marah.`,
    choices:[
      {label:"Janji cari kerja tetap betul-betul", sub:"Peluang tawaran naik tahun depan",
       outcome:`Kau janji pada ${parent} dan mula hantar permohonan tiap minggu.`,
       eff:{financeMode:"cari",parent:4,stats:{disiplin:3}}},
      {label:"Tambah kerja sambilan, bantu belanja rumah",
       outcome:"Kau tambah syif sambilan dan hulur duit belanja rumah. Keluarga nampak usaha kau.",
       eff:{financeMode:"gig",cash:800,parent:5,stats:{kesihatan:-1,disiplin:2}}},
      {label:"Jaga keluarga di rumah sepenuh masa",
       outcome:"Kau pilih jaga keluarga di rumah buat masa ni. Pendapatan sambilan kecil, tapi keluarga sokong makan dan tempat tinggal.",
       eff:{financeMode:"rehat",parent:6,stats:{kebahagiaan:2}}},
    ]};
}

/* ============================== ARC KAWAN & HUTANG ============================== */

function loanAmount(g:Game):number {
  return Math.max(100, Math.min(500, Math.round((Math.max(0,g.cash)*0.5)/50)*50 || 100));
}
function arcSchedule(g:Game, with22:boolean) {
  const base = [{age:g.age+2,id:"arc21"},{age:g.age+10,id:"arc29"},{age:g.age+16,id:"arc35"}];
  if (with22) base.splice(1,0,{age:g.age+3,id:"arc22"});
  return base;
}

function arc19(g:Game):PendingEvent {
  const amt = loanAmount(g);
  return { id:"arc19", category:`Arc Kawan & Hutang · Umur ${g.age}`, title:`${g.friend.name} Mesej Tengah Malam`,
    text:`Pukul 11.47 malam. Mesej dari ${g.friend.name}: "Wei, sorry ganggu. Motor aku rosak, kena baiki esok sebab nak pergi kerja. Boleh pinjam ${rm(amt)} tak? Gaji masuk aku bayar." Kau tengok baki akaun kau: ${rm(g.cash)}. ${g.cash<amt?"Jumlah penuh tu sebenarnya melebihi tunai kau sekarang.":""} Ini kawan sejak zaman sekolah.`,
    choices:[
      {label:`Pinjamkan ${rm(amt)} penuh`, sub:"Percaya kawan",
       outcome:`Kau transfer ${rm(amt)} malam tu juga. ${g.friendShort} balas: "Kau memang kawan sejati. Aku ingat ni." Janji tu kau simpan dalam kepala.`,
       eff:{cash:-amt,friend:6,stats:{kebahagiaan:2,reputasi:2},arcStage:`Pinjaman diberi (umur ${g.age}) — susulan 2 tahun lagi`,
         flags:{pinjaman_umur19:"pinjam_penuh",jumlah_pinjaman:amt},schedule:arcSchedule(g,true)}},
      {label:`Pinjamkan separuh (${rm(amt/2)})`, sub:"Tolong mana mampu, ikut tunai sebenar",
       outcome:`Kau transfer ${rm(amt/2)} dan cakap terus terang itu je mampu sekarang. ${g.friend.name} kata cukup untuk baiki yang penting dulu.`,
       eff:{cash:-amt/2,friend:3,stats:{disiplin:2},arcStage:`Pinjaman separuh diberi (umur ${g.age}) — susulan 2 tahun lagi`,
         flags:{pinjaman_umur19:"pinjam_separuh",jumlah_pinjaman:amt/2},schedule:arcSchedule(g,true)}},
      {label:"Tolak baik-baik", sub:"Kau pun tengah sempit",
       outcome:`Kau tolak dengan baik dan cadangkan dia tanya bengkel bayar ansuran. ${g.friend.name} balas "ok faham" — pendek je mesejnya.`,
       eff:{friend:-4,stats:{disiplin:2,kebahagiaan:-2},arcStage:`Pinjaman ditolak (umur ${g.age}) — susulan 2 tahun lagi`,
         flags:{pinjaman_umur19:"tolak",jumlah_pinjaman:0},
         schedule:[{age:g.age+2,id:"arc21tolak"},{age:g.age+10,id:"arc29"},{age:g.age+16,id:"arc35"}]}},
      {label:"Tanya lebih lanjut dahulu", sub:"Nak faham keadaan sebenar",
       outcome:`Kau telefon ${g.friend.name} dan tanya betul-betul apa jadi. Rupanya bukan motor je — dia juga tertunggak sewa bilik. Dia malu nak cerita mula-mula.`,
       eff:{friend:2,stats:{kepintaran:1},chain:"arc19b",flags:{tanya_dulu_umur19:true}}},
    ]};
}

function arc19b(g:Game):PendingEvent {
  const amt = loanAmount(g);
  return { id:"arc19b", category:`Arc Kawan & Hutang · Umur ${g.age}`, title:"Cerita Sebenar",
    text:`${g.friend.name} mengaku: motor rosak, sewa tertunggak, dan dia dah pinjam dari orang lain bulan lepas. Dia perlukan ${rm(amt)}. Baki kau ${rm(g.cash)}. Sekarang kau tahu gambar penuh — keputusan tetap di tangan kau.`,
    choices:[
      {label:`Pinjamkan ${rm(amt)} juga`, sub:"Dah tahu risiko, tetap tolong",
       outcome:`Kau transfer ${rm(amt)}. "Aku bayar, janji," kata ${g.friendShort}. Kau angguk, tapi dalam hati ada tanda soal besar.`,
       eff:{cash:-amt,friend:5,stats:{reputasi:2},arcStage:`Pinjaman diberi selepas tanya (umur ${g.age}) — susulan 2 tahun lagi`,
         flags:{pinjaman_umur19:"pinjam_penuh",jumlah_pinjaman:amt},schedule:arcSchedule(g,true)}},
      {label:`Bagi ${rm(amt/2)} sebagai bantuan, bukan hutang`, sub:"Tak payah bayar balik",
       outcome:`Kau bagi ${rm(amt/2)} dan kata tak payah bayar. ${g.friend.name} diam lama. "Kau ni lain la."`,
       eff:{cash:-amt/2,friend:7,stats:{kebahagiaan:3,reputasi:3},arcStage:`Bantuan diberi, bukan hutang (umur ${g.age}) — susulan 2 tahun lagi`,
         flags:{pinjaman_umur19:"bantuan",jumlah_pinjaman:amt/2},schedule:arcSchedule(g,true)}},
      {label:"Tolak, tapi tolong cari jalan lain", sub:"Cadang bantuan / ansuran bengkel",
       outcome:`Kau tak bagi duit, tapi tolong dia telefon bengkel dan susun bayaran ansuran. ${g.friend.name} kata terima kasih — nada dia bercampur.`,
       eff:{friend:-1,stats:{disiplin:2,kepintaran:1},arcStage:`Ditolak tapi dibantu cara lain (umur ${g.age}) — susulan 2 tahun lagi`,
         flags:{pinjaman_umur19:"tolak",jumlah_pinjaman:0},
         schedule:[{age:g.age+2,id:"arc21tolak"},{age:g.age+10,id:"arc29"},{age:g.age+16,id:"arc35"}]}},
    ]};
}

function arc21(g:Game):PendingEvent {
  const amt = Number(g.flags.jumlah_pinjaman||300);
  const bantuan = g.flags.pinjaman_umur19==="bantuan";
  return { id:"arc21", category:`Arc Kawan & Hutang · Umur ${g.age}`, title:"Dua Tahun Senyap",
    text: bantuan
      ? `Dua tahun lepas kau bagi ${g.friend.name} ${rm(amt)} dan kata tak payah bayar. Sejak tu dia tak pernah sebut lagi — tapi dia juga makin jarang lepak. Macam ada benda tergantung antara korang.`
      : `Dah dua tahun sejak kau pinjamkan ${g.friend.name} ${rm(amt)} untuk baiki motor. Dia tak pernah sebut pasal bayar balik. Lepak pun makin jarang. Mesej terakhir dia cuma emoji.`,
    choices:[
      {label:"Ungkit baik-baik", sub:"\"Wei, pasal duit hari tu…\"",
       outcome:`Kau mesej elok-elok. ${g.friend.name} balas lambat: "Aku ingat. Bagi aku masa sikit." Sekurang-kurangnya benda ni dah disebut.`,
       eff:{friend:-1,stats:{disiplin:2},arcStage:`Diungkit baik-baik (umur ${g.age}) — hasil tahun depan`,
         flags:{cara_ungkit_umur21:"baik_baik"}}},
      {label:"Ungkit terus terang", sub:"\"Dah dua tahun ni.\"",
       outcome:`Kau cakap terus terang, agak keras. ${g.friend.name} balas pendek: "Okay." Suasana tegang.`,
       eff:{friend:-6,stats:{reputasi:-1},arcStage:`Diungkit terus terang (umur ${g.age}) — hasil tahun depan`,
         flags:{cara_ungkit_umur21:"terus_terang"}}},
      {label:"Diam dan tunggu", sub:"Biar dia ingat sendiri",
       outcome:`Kau diam. Setiap kali nampak dia post gambar makan sedap, hati kau berbunyi sikit. Tapi kau tunggu.`,
       eff:{stats:{kebahagiaan:-2,disiplin:1},arcStage:`Diam dan tunggu (umur ${g.age}) — hasil tahun depan`,
         flags:{cara_ungkit_umur21:"diam_tunggu"}}},
      {label:"Halalkan terus", sub:"Anggap sedekah, tutup buku",
       outcome:`Kau mesej ${g.friend.name}: "Pasal duit hari tu, halal. Jangan fikir lagi." Dia balas dengan voice note yang bunyi macam nak menangis.`,
       eff:{friend:6,stats:{kebahagiaan:4,reputasi:3},arcStage:`Dihalalkan (umur ${g.age}) — hasil tahun depan`,
         flags:{cara_ungkit_umur21:"halalkan"}}},
    ]};
}

function arc21tolak(g:Game):PendingEvent {
  const t = g.friendTrait;
  const text = t==="Setia"
    ? `Dua tahun lepas kau tolak permintaan pinjam ${g.friend.name}. Hari ni dia ajak lepak macam biasa dan kata: "Dulu tu aku faham je. Kau pun tengah susah masa tu." Dia memang ingat — tapi dia tak simpan dendam.`
    : t==="Sensitif"
    ? `Sejak kau tolak pinjamkan duit dulu, ${g.friend.name} makin menjauh. Hari ni terserempak di kedai — dia senyum nipis dan cepat-cepat blah. Benda tu masih terasa bagi dia.`
    : t==="Ambil Kesempatan"
    ? `${g.friend.name} muncul balik lepas dua tahun senyap sejak kau tolak pinjamkan duit. "Lama tak jumpa! Eh, kau sekarang kerja mana? Gaji okay?" Nada dia mesra… terlalu mesra.`
    : `${g.friend.name} mesej gambar motor baharu dia — hasil simpan sendiri lepas kau tolak pinjamkan duit dulu. "Dulu aku marah sikit. Tapi benda tu ajar aku simpan duit." Dia nampak bangga.`;
  return { id:"arc21tolak", category:`Arc Kawan & Hutang · Umur ${g.age}`, title:"Bayang Pinjaman Lama",
    text,
    choices:[
      {label:"Borak dan rapatkan balik",outcome:`Korang borak panjang. Kisah pinjaman lama tu disebut sekali, lepas tu jadi bahan gelak yang pahit sikit.`,eff:{friend:6,stats:{kebahagiaan:3},arcStage:"Hubungan dipulihkan lepas penolakan — callback 8 tahun lagi",flags:{susulan_tolak_umur21:"rapat_balik"}}},
      {label:"Layan biasa-biasa je",outcome:`Kau layan sekadarnya. Hubungan kekal, tapi tak sama macam dulu.`,eff:{friend:1,arcStage:"Hubungan biasa-biasa lepas penolakan — callback 8 tahun lagi",flags:{susulan_tolak_umur21:"biasa"}}},
      {label:"Jaga jarak",outcome:`Kau jaga jarak. Ada kawan yang memang untuk satu musim hidup je.`,eff:{friend:-5,stats:{disiplin:1},arcStage:"Menjauh lepas penolakan — callback 8 tahun lagi",flags:{susulan_tolak_umur21:"menjauh"}}},
    ]};
}

function arc22(g:Game):PendingEvent {
  const amt = Number(g.flags.jumlah_pinjaman||300);
  const cara = String(g.flags.cara_ungkit_umur21||"diam_tunggu");
  const t = g.friendTrait;
  const bantuan = g.flags.pinjaman_umur19==="bantuan";
  let text = ""; let choices:Choice[] = [];
  if (g.flags.bayaran_diterima) {
    text = `${g.friendShort} mesej: "Hutang lama kita dah selesai kan. Aku cuma nak cakap terima kasih sekali lagi." Jumlah ${rm(amt)} tu memang dah dibayar dulu — buku lama tu dah tutup.`;
    choices = [{label:"Balas mesra",outcome:"Korang borak santai. Buku hutang memang dah tutup.",eff:{friend:3,stats:{kebahagiaan:2},flags:{hasil_hutang_umur22:"sudah_selesai"}}}];
  } else if (cara==="halalkan" || bantuan) {
    if (t==="Ambil Kesempatan") {
      text = `Kau halalkan ${rm(amt)} tu. Rupanya ${g.friend.name} tafsir lain: hari ni dia mesej lagi — "Kau kan okay je hari tu. Boleh pinjam ${rm(amt*2)} pula?" Ingatan lama tu dia guna sebagai pintu.`;
      choices = [
        {label:"Letak batas: kali ni tak boleh",outcome:"Kau kata tidak, jelas dan tenang. Dia merajuk seminggu, tapi batas tu penting.",eff:{friend:-3,stats:{disiplin:4,reputasi:2},flags:{hasil_hutang_umur22:"letak_batas"}}},
        {label:`Bagi lagi ${rm(amt*2)}`,outcome:"Kau bagi lagi. Dalam hati kau tahu corak ni takkan berhenti sendiri.",eff:{cash:-amt*2,friend:2,stats:{kebahagiaan:-3,disiplin:-2},flags:{hasil_hutang_umur22:"bagi_lagi"}}},
      ];
    } else {
      text = `${g.friend.name} datang bawa makanan kegemaran kau. "Dulu kau tolong aku, lepas tu kau halalkan pula. Aku tak lupa." Dia hulur sampul — ${rm(amt)} penuh, sama jumlah asal, walaupun kau kata tak payah.`;
      choices = [
        {label:"Terima, peluk kawan lama",outcome:"Kau terima. Duit tu kurang penting dari rasa dihargai tu.",eff:{cash:amt,friend:8,stats:{kebahagiaan:6},flags:{hasil_hutang_umur22:"bayar_walaupun_dihalalkan",bayaran_diterima:true}}},
        {label:"Tolak, suruh simpan untuk dia",outcome:"Kau tolak sampul tu. Dia angguk perlahan. Hormat antara korang naik satu level.",eff:{friend:9,stats:{reputasi:3,kebahagiaan:4},flags:{hasil_hutang_umur22:"tolak_bayaran_halal",bayaran_diterima:true}}},
      ];
    }
  } else if (t==="Setia") {
    text = `Pagi ni akaun kau masuk ${rm(amt)} — dari ${g.friend.name}, sama jumlah yang dipinjam dulu. Mesej menyusul: "Hutang motor dulu tu. Lambat, aku tahu. Terima kasih sebab ${cara==="diam_tunggu"?"sabar tunggu":"percaya aku dulu"}." Siap dia ajak belanja makan.`;
    choices = [
      {label:"Pergi makan, tutup cerita lama",outcome:"Makan malam tu korang gelak pasal motor rosak tu. Hutang selesai, kawan kekal.",eff:{cash:amt,friend:8,stats:{kebahagiaan:5},flags:{hasil_hutang_umur22:"bayar_penuh",bayaran_diterima:true}}},
      {label:"Terima duit, tapi cakap pasal lambatnya",outcome:"Kau terima dan cakap jujur yang senyap dua tahun tu menyakitkan. Dia minta maaf betul-betul.",eff:{cash:amt,friend:4,stats:{disiplin:2},flags:{hasil_hutang_umur22:"bayar_penuh",bayaran_diterima:true}}},
    ];
  } else if (t==="Ambisius") {
    text = `${g.friend.name} mesej gambar kedai kecil dia baru buka — dan transfer ${rm(amt)} sekali, jumlah penuh pinjaman lama. "Dulu motor rosak, sekarang aku ada bisnes sendiri. Kau orang pertama percaya aku."`;
    choices = [
      {label:"Tahniahkan, tanya pasal bisnes",outcome:"Korang borak pasal bisnes dia sampai malam. Siapa tahu, ni benih peluang masa depan.",eff:{cash:amt,friend:7,stats:{kebahagiaan:4,kepintaran:1},flags:{hasil_hutang_umur22:"bayar_penuh_bisnes",bayaran_diterima:true}}},
      {label:"Terima, kekal santai",outcome:"Kau terima dan ucap tahniah. Hubungan korang stabil dan matang.",eff:{cash:amt,friend:5,stats:{kebahagiaan:3},flags:{hasil_hutang_umur22:"bayar_penuh",bayaran_diterima:true}}},
    ];
  } else if (t==="Sensitif") {
    const keras = cara==="terus_terang";
    text = keras
      ? `${g.friend.name} transfer ${rm(amt)} tanpa mesej apa-apa. Lepas tu senyap. Cara kau ungkit terus terang tu masih terasa bagi dia — hutang selesai, tapi ada yang retak.`
      : `${g.friend.name} bayar ${rm(amt)} penuh dengan mesej panjang minta maaf sebab lambat. "Aku malu sebenarnya. Terima kasih sebab ${cara==="baik_baik"?"tanya elok-elok":"tak tekan aku"}." Hutang lama tu akhirnya selesai.`;
    choices = keras ? [
      {label:"Mesej minta maaf pasal cara ungkit",outcome:"Kau minta maaf pasal nada hari tu. Dia balas lambat, tapi balas juga. Retak tu mula bercantum.",eff:{cash:amt,friend:5,stats:{kebahagiaan:2,reputasi:2},flags:{hasil_hutang_umur22:"bayar_tapi_terasa",bayaran_diterima:true}}},
      {label:"Biar je, duit dah dapat",outcome:"Duit dapat, kawan menjauh. Kau tertanya-tanya mana yang lebih mahal.",eff:{cash:amt,friend:-6,stats:{kebahagiaan:-2},flags:{hasil_hutang_umur22:"bayar_tapi_terasa",bayaran_diterima:true}}},
    ] : [
      {label:"Balas mesra, ajak lepak",outcome:"Korang lepak macam dulu-dulu. Beban dua-dua pihak terangkat.",eff:{cash:amt,friend:8,stats:{kebahagiaan:5},flags:{hasil_hutang_umur22:"bayar_penuh",bayaran_diterima:true}}},
      {label:"Terima dengan ringkas",outcome:"Kau ucap terima kasih. Hubungan kekal baik, cuma tak seakrab dulu.",eff:{cash:amt,friend:3,stats:{kebahagiaan:2},flags:{hasil_hutang_umur22:"bayar_penuh",bayaran_diterima:true}}},
    ];
  } else {
    const part = Math.round(amt/3);
    text = `Tiga tahun sejak pinjaman ${rm(amt)}. Hari ni ${g.friend.name} mesej: "Aku boleh bayar ${rm(part)} je sekarang. Eh, alang-alang… boleh tambah ${rm(amt)} lagi tak? Kali ni confirm bayar semua." Coraknya dah jelas sekarang.`;
    choices = [
      {label:`Tegas: ambil ${rm(part)}, tiada tambahan`,outcome:`Kau ambil ${rm(part)} dan kata tiada pinjaman baharu. Baki ${rm(amt-part)} kau anggap pelajaran.`,eff:{cash:part,friend:-5,stats:{disiplin:4},flags:{hasil_hutang_umur22:"culas_sebahagian",bayaran_diterima:true}}},
      {label:"Halalkan baki, tamatkan corak ni",outcome:"Kau halalkan baki dan kata persahabatan ni takkan lagi pasal duit. Dia terkejut — mungkin pertama kali orang letak batas dengan dia.",eff:{friend:-1,stats:{kebahagiaan:2,disiplin:3,reputasi:2},flags:{hasil_hutang_umur22:"culas_dihalalkan",bayaran_diterima:true}}},
      {label:`Tambah lagi ${rm(amt)}, harap dia berubah`,outcome:"Kau tambah lagi. Harapan tu mahal harganya, dan kau tahu sendiri.",eff:{cash:-amt,friend:2,stats:{kebahagiaan:-4,disiplin:-3},flags:{hasil_hutang_umur22:"culas_tambah_lagi"}}},
    ];
  }
  choices = choices.map(c=>({...c, eff:{...c.eff, arcStage:"Hasil hutang selesai — callback besar 7 tahun lagi"}}));
  return { id:"arc22", category:`Arc Kawan & Hutang · Umur ${g.age}`, title:"Hutang Lama, Jawapan Baharu", text, choices };
}

function arc29(g:Game):PendingEvent {
  const amt = Number(g.flags.jumlah_pinjaman||0);
  const hasil = String(g.flags.hasil_hutang_umur22||"");
  const pinjam = String(g.flags.pinjaman_umur19||"");
  const t = g.friendTrait;
  const baik = ["bayar_penuh","bayar_penuh_bisnes","bayar_walaupun_dihalalkan","tolak_bayaran_halal"].includes(hasil);
  let text=""; let choices:Choice[]=[];
  if (pinjam!=="tolak" && t==="Ambil Kesempatan" && !baik) {
    text = `Sepuluh tahun sejak mesej tengah malam tu. ${g.friend.name} muncul lagi — kali ni minta pinjam RM3,000 untuk "peluang bisnes confirm untung". Ayatnya hampir sama macam dulu, cuma jumlahnya jauh lebih besar. Tunai kau sekarang ${rm(g.cash)}.`;
    choices=[
      {label:"Tolak, sebut sejarah lama",outcome:"Kau sebut pinjaman lama dan apa jadi lepas tu. Dia terdiam. Sejarah memang guru yang tegas.",eff:{friend:-4,stats:{disiplin:5,reputasi:2},flags:{callback_umur29:"tolak_pinjaman_besar"}}},
      {label:"Bagi RM500 je, bantuan terakhir",outcome:"Kau bagi sikit dengan syarat jelas: ini terakhir. Dia terima.",eff:{cash:-500,friend:1,stats:{kebahagiaan:-1},flags:{callback_umur29:"bagi_sikit_terakhir"}}},
      {label:"Pinjamkan RM3,000",outcome:"Kau pinjamkan juga. Ada orang belajar dari sejarah, ada yang mengulanginya dengan jumlah lebih besar.",eff:{cash:-3000,friend:3,stats:{kebahagiaan:-3,disiplin:-3},flags:{callback_umur29:"pinjam_besar"}}},
    ];
  } else if (pinjam==="tolak" && (t==="Sensitif"||t==="Ambil Kesempatan") && g.friend.closeness<45) {
    text = `Kau masuk bilik interview untuk jawatan yang sesuai dengan kelayakan kau (${g.qualification}). Orang yang interview kau… ${g.friend.name}. Kawan yang kau tolak pinjamannya dulu. Dia senyum profesional. "Lama tak jumpa. Ceritakan pasal diri awak."`;
    choices=[
      {label:"Profesional, jawab sebaiknya",outcome:"Kau jawab dengan tenang dan jujur. Di hujung sesi dia kata, 'Saya hargai kejujuran awak — dari dulu lagi.'",eff:{stats:{reputasi:5,kepintaran:2,kebahagiaan:3},friend:4,salaryMult:g.job?1.12:1,flags:{callback_umur29:"interview_kawan"}}},
      {label:"Sebut kisah lama, minta maaf",outcome:"Kau sebut kisah pinjaman lama tu dan minta maaf kalau cara kau dulu menyakitkan. Suasana cair.",eff:{friend:8,stats:{kebahagiaan:4,reputasi:2},flags:{callback_umur29:"interview_minta_maaf"}}},
      {label:"Gementar, jawab ala kadar",outcome:"Kau terlalu fikir pasal masa lalu sampai jawapan pun tersangkut. Peluang tu berlalu.",eff:{stats:{kebahagiaan:-4},flags:{callback_umur29:"interview_gagal"}}},
    ];
  } else if (pinjam==="tolak" && t==="Setia") {
    text = `Tahun ni tahun susah untuk kau — belanja besar datang bertimpa. Tiba-tiba ${g.friend.name} muncul bawa barang dapur dan sampul duit. "Dulu kau tak dapat tolong aku, dan aku faham. Sekarang giliran aku." Kawan setia memang macam ni.`;
    choices=[
      {label:"Terima dengan terima kasih",outcome:"Kau terima. Bantuan tu ringan bebannya, berat maknanya.",eff:{cash:1500,friend:9,stats:{kebahagiaan:6},flags:{callback_umur29:"kawan_bantu_masa_susah"}}},
      {label:"Tolak, segan",outcome:"Kau tolak sebab segan. Dia tinggalkan barang dapur juga di depan pintu. Degil yang baik.",eff:{friend:5,stats:{kebahagiaan:2},flags:{callback_umur29:"tolak_bantuan_kawan"}}},
    ];
  } else if (baik || pinjam==="bantuan" || String(g.flags.cara_ungkit_umur21)==="halalkan") {
    text = `${g.friend.name} telefon dengan suara teruja: bisnes dia tengah berkembang dan dia nak kau masuk — jawatan lebih baik yang sesuai kelayakan kau dalam syarikat dia. "Dulu kau orang pertama percaya aku masa motor rosak. Sekarang aku nak balas." Pinjaman ${rm(amt)} tu rupa-rupanya benih.`;
    choices=[
      {label:"Terima peluang tu",outcome:"Kau terima. Kerja lebih baik dengan kawan lama — dan ada orang yang kau percaya di sebelah.",eff:{salaryMult:g.job?1.25:1,cash:g.job?0:3000,friend:7,stats:{reputasi:5,kebahagiaan:6},flags:{callback_umur29:"terima_peluang_kawan"}}},
      {label:"Tolak baik-baik, kekal tempat sekarang",outcome:"Kau tolak sebab selesa, tapi ajak dia makan meraikan kejayaan dia. Persahabatan tak bergantung pada bisnes.",eff:{friend:5,stats:{kebahagiaan:3},flags:{callback_umur29:"tolak_peluang_kawan"}}},
      {label:"Minta masa fikir, semak betul-betul",outcome:"Kau semak tawaran tu macam profesional. Bila kau setuju kemudian, syaratnya jelas dan adil untuk dua-dua.",eff:{salaryMult:g.job?1.18:1,friend:6,stats:{kepintaran:2,disiplin:3,reputasi:3},flags:{callback_umur29:"terima_peluang_disemak"}}},
    ];
  } else {
    text = `Sepuluh tahun sejak kisah pinjaman tu. ${g.friend.name} ajak jumpa — dia sekarang di tempat yang lebih stabil dan nak buka lembaran baharu. "Aku banyak fikir pasal dulu-dulu," katanya.`;
    choices=[
      {label:"Jumpa, dengar cerita dia",outcome:"Perbualan tu matang dan jujur. Ada benda lama yang akhirnya disebut dengan tenang.",eff:{friend:7,stats:{kebahagiaan:4},flags:{callback_umur29:"lembaran_baharu"}}},
      {label:"Jumpa, tapi jaga batas",outcome:"Kau jumpa dan mesra, tapi batas kau jelas. Itu pun satu bentuk kematangan.",eff:{friend:3,stats:{disiplin:3},flags:{callback_umur29:"jumpa_berbatas"}}},
    ];
  }
  choices = choices.map(c=>({...c, eff:{...c.eff, arcStage:"Callback 10 tahun selesai — penutup arc 6 tahun lagi"}}));
  return { id:"arc29", category:`Arc Kawan & Hutang · Callback Umur ${g.age}`, title:"Sepuluh Tahun Kemudian", text, choices };
}

function arc35(g:Game):PendingEvent {
  const t = g.friendTrait;
  const pinjam = String(g.flags.pinjaman_umur19||"tolak");
  const amt = Number(g.flags.jumlah_pinjaman||0);
  const chain = pinjam==="tolak"
    ? `dulu kau tolak pinjamannya, kesannya terasa dua tahun kemudian, sepuluh tahun kemudian dia muncul semula dalam hidup kau`
    : `dulu kau pinjamkan ${rm(amt)}, hutang tu diuji dua-tiga tahun kemudian, sepuluh tahun kemudian dia kembali dengan cara yang tak disangka`;
  let text=""; let choices:Choice[]=[];
  if (t==="Ambisius" || (t==="Setia" && g.friend.closeness>=55)) {
    text = `${g.friend.name} sekarang berjaya — bisnesnya stabil, keluarga pun okay. Majlis kecil di rumah dia, kau antara tetamu pertama dijemput. Dia angkat gelas: "Untuk kawan sejak sekolah." Kau teringat rantaian penuh: ${chain}. Sekarang korang masih di sini.`;
    choices=[
      {label:"Raikan dan kekalkan persahabatan ni",outcome:"Persahabatan yang bertahan belasan tahun ujian duit bukan benda kecil. Korang janji lepak tiap bulan.",eff:{friend:8,stats:{kebahagiaan:7,reputasi:3},flags:{penutup_arc_umur35:"raikan_kekal_rapat"}}},
      {label:"Minta nasihat bisnes/kerjaya dia",outcome:"Dia kongsi semua tanpa kedekut ilmu. Rangkaian kawan lama memang modal yang tak nampak.",eff:{friend:5,stats:{kepintaran:3,reputasi:2},cash:1500,flags:{penutup_arc_umur35:"minta_nasihat"}}},
    ];
  } else if (t==="Ambil Kesempatan") {
    text = `Khabar sampai: ${g.friend.name} tengah jatuh susah — bisnes lingkup, hutang keliling. Dia mesej kau, ayatnya kau kenal sangat sejak dulu. Rantaian ingatan tu jelas: ${chain}. Sekarang dia di titik paling rendah.`;
    choices=[
      {label:"Bantu bukan dengan duit — dengan jalan keluar",outcome:"Kau tolong dia cari kerja dan susun hutang, tapi dompet kau kekal tutup. Bantuan yang bijak, bukan yang mengulang corak.",eff:{friend:6,stats:{reputasi:4,kebahagiaan:3,disiplin:2},flags:{penutup_arc_umur35:"bantu_tanpa_duit"}}},
      {label:"Bagi bantuan RM1,000 sekali terakhir",outcome:"Kau bagi dengan hati terbuka dan tanpa harapan. Kali ni kau yang kawal syaratnya.",eff:{cash:-1000,friend:4,stats:{kebahagiaan:1},flags:{penutup_arc_umur35:"bantuan_terakhir"}}},
      {label:"Jauhkan diri, jaga hidup sendiri",outcome:"Kau pilih untuk tak masuk semula. Bukan benci — cuma kau dah belajar harga corak lama.",eff:{friend:-6,stats:{disiplin:3,kebahagiaan:-1},flags:{penutup_arc_umur35:"jauhkan_diri"}}},
    ];
  } else {
    text = `Kau dan ${g.friend.name} lepak mamak macam zaman sekolah — cuma sekarang borak pasal kerja, keluarga, dan lutut yang mula berbunyi. Kisah lama disebut sambil gelak: ${chain}. Hubungan korang dah matang.`;
    choices=[
      {label:"Cakap terima kasih sebab kekal berkawan",outcome:"Ayat simple tu buat dia diam sekejap, lepas tu senyum. 'Sama-sama la.'",eff:{friend:8,stats:{kebahagiaan:6},flags:{penutup_arc_umur35:"hubungan_matang"}}},
      {label:"Rancang trip kawan-kawan lama",outcome:"Korang rancang trip kecil. Dalam group chat, semua teruja macam umur 16 balik.",eff:{friend:6,cash:-400,stats:{kebahagiaan:5,reputasi:1},flags:{penutup_arc_umur35:"rancang_trip"}}},
    ];
  }
  choices = choices.map(c=>({...c, eff:{...c.eff,
    arcStage:"Arc Kawan & Hutang TAMAT — rantaian pinjaman → 2 thn → 3 thn → 10 thn → 16 thn lengkap",
    flags:{...(c.eff.flags||{}), arc_hutang_tamat:true}}}));
  return { id:"arc35", category:`Arc Kawan & Hutang · Penutup Umur ${g.age}`, title:"Enam Belas Tahun Kemudian", text, choices };
}

/* ===== Kawan pertama: 12 varian popup + 4 varian beat tahunan =====
   Tempat, masa (Tahun 1–3) dan pilihan berbeza tiap varian. Tiada
   pilihan yang sudah pun berlaku dalam teks, tiada janji komitmen
   melampau hari pertama kenal, dan tiap varian ada pilihan pendiam
   tanpa hukuman — hubungan bermula perlahan dan boleh rapat kemudian.
   Cara berkenalan disimpan sekali dan disebut semula bertahun kemudian. */
type FriendVariant = { id:string; label:string; origin:string;
  text:(g:Game,first:string,tahun:number)=>string;
  choices:(g:Game,first:string)=>Choice[] };
const fc=(label:string,sub:string,outcome:string,friend:number,
  stats:Partial<Stats>):Choice=>({label,sub,outcome,eff:{friend,stats}});
const FRIEND_VARIANTS:FriendVariant[]=[
 {id:"kantin",label:"kawan kantin",origin:"korang mula kenal di kantin sekolah",
  text:(g,f,t)=>`Tahun ${t} di ${g.state}. Waktu rehat, kantin penuh dan semua meja ada orang. Seorang budak pegang bekas makanan, tercari-cari tempat duduk — namanya ${g.friend.name}. Meja kau ada satu kerusi kosong. ${f} pandang kerusi tu, lepas tu pandang kau. Kau nak buat apa?`,
  choices:(g,f)=>[
   fc("Tarik kerusi, ajak dia duduk",`"${f} duduk sini je"`,
     `Kau tarik kerusi kosong tu. ${f} duduk, buka bekal, dan korang tukar rasa makanan sikit-sikit. Rehat esoknya dia cari meja yang sama.`,52,{kebahagiaan:4}),
   fc("Tanya nama dia dulu","Borak sikit-sikit masa makan",
     `Kau tanya nama dan kelas dia. ${f} jawab pendek-pendek mula-mula, lepas tu cerita pasal kucing rumah dia sampai loceng berbunyi.`,42,{kebahagiaan:3,kepintaran:1}),
   fc("Senyum je, makan bekal sendiri dulu","Tak payah paksa borak hari ni",
     `Kau senyum dan sambung makan. ${f} duduk juga sebab kerusi tu memang kosong, dan korang makan senyap-senyap sebelah menyebelah. Esok dia senyum dulu.`,24,{kebahagiaan:2,disiplin:1})]},
 {id:"padang",label:"kawan padang",origin:"korang mula kenal di padang masa pendidikan jasmani",
  text:(g,f,t)=>`Masa pendidikan jasmani Tahun ${t}, cikgu suruh berpasangan baling dan tangkap bola getah. Budak yang berdiri paling dekat dengan kau namanya ${g.friend.name}. Bola pertama ${f} baling melantun jauh ke longkang. Dia pandang kau, muka serba salah. Kau nak buat apa?`,
  choices:(g,f)=>[
   fc("Lari ambil bola sama-sama","Gelak dulu, baling kemudian",
     `Korang lari ambil bola di longkang sama-sama. Lepas tu balingan ${f} makin elok, dan cikgu kata pasangan korang paling seronok tengok.`,50,{kebahagiaan:4,kesihatan:2}),
   fc("Tunjuk cara pegang bola","Macam cikgu ajar tadi",
     `Kau tunjuk cara cikgu ajar. ${f} cuba, bola sampai tepat ke tangan kau. Dia jerit seronok sampai cikgu toleh.`,44,{kebahagiaan:3,disiplin:2}),
   fc("Tangkap je apa yang dia baling","Tak payah komen banyak-banyak",
     `Kau tangkap je balingan dia yang senget-senget tu tanpa merungut. Hujung kelas ${f} kata, "Nasib baik pasangan aku kau."`,28,{kebahagiaan:2,kesihatan:1})]},
 {id:"bas",label:"kawan bas sekolah",origin:"korang mula kenal masa tunggu bas sekolah",
  text:(g,f,t)=>`Pagi-pagi di pondok tunggu bas sekolah, hujan renyai dan bangku basah sebelah. Budak yang berdiri pegang beg besar tu namanya ${g.friend.name}. Bas lambat hari ni. ${f} kira kereta yang lalu dengan suara perlahan, seorang diri. Kau nak buat apa?`,
  choices:(g,f)=>[
   fc("Ikut kira kereta sama-sama","Teka warna kereta seterusnya",
     `Kau sambung kiraan dia. Korang teka warna kereta seterusnya sampai bas sampai — dan esok pagi ${f} dah tunggu dengan kiraan baharu.`,48,{kebahagiaan:4,kepintaran:1}),
   fc("Tanya dia turun di mana","Rupanya laluan yang sama",
     `Rupanya rumah ${f} selorong dengan rumah kau. Dalam bas korang duduk dekat-dekat dan borak pasal siapa bangun paling awal.`,44,{kebahagiaan:3}),
   fc("Duduk hujung bangku, dengar je","Kiraan dia jadi latar pagi kau",
     `Kau duduk hujung bangku dan dengar dia kira. Bila bas sampai, ${f} kata "jumpa esok" macam korang dah kenal lama.`,22,{kebahagiaan:2})]},
 {id:"perpustakaan",label:"kawan perpustakaan",origin:"korang mula kenal di perpustakaan sekolah",
  text:(g,f,t)=>`Di perpustakaan sekolah Tahun ${t}, kau nak ambil buku cerita bergambar yang sama dengan seorang budak lain. Namanya ${g.friend.name}. Tangan korang capai buku tu serentak. ${f} tarik tangan balik cepat-cepat. Kau nak buat apa?`,
  choices:(g,f)=>[
   fc("Bagi dia baca dulu, kau baca lepas ni","Janji tukar buku minggu depan",
     `${f} baca buku tu laju-laju sebab tak nak kau tunggu lama. Minggu depan dia sendiri cari kau bawa buku tu, siap cerita bahagian paling best.`,46,{kebahagiaan:3,kepintaran:2}),
   fc("Baca sama-sama tepi rak","Seorang pegang, seorang selak",
     `Korang baca sama-sama tepi rak sampai cikgu perpustakaan tegur suruh duduk. Gambar dalam buku tu korang tengok bergilir-gilir.`,50,{kebahagiaan:4,kepintaran:2}),
   fc("Ambil buku lain, senyum je","Buku lain pun ada gambar haiwan",
     `Kau ambil buku sebelah dan senyum. ${f} duduk meja yang sama juga akhirnya, dan sekali-sekala tunjuk gambar dalam buku dia pada kau.`,24,{kebahagiaan:2,kepintaran:1})]},
 {id:"seni",label:"kawan kelas seni",origin:"korang mula kenal masa kelas seni",
  text:(g,f,t)=>`Kelas seni Tahun ${t}: cikgu suruh lukis rumah impian. Krayon warna hijau kau hilang entah ke mana. Budak di meja sebelah, ${g.friend.name}, ada dua batang hijau. ${f} tengah lukis pokok besar-besar. Kau nak buat apa?`,
  choices:(g,f)=>[
   fc("Minta pinjam krayon hijau dia","Pokok kau pun nak hijau juga",
     `${f} bagi pinjam dan tanya rumah impian kau ada kolam tak. Lukisan korang dua-dua ada pokok besar — cikgu tampal sebelah menyebelah.`,46,{kebahagiaan:4}),
   fc("Tukar krayon biru kau dengan hijau dia","Adil, dua-dua dapat warna",
     `Pertukaran krayon tu jadi perjanjian tetap tiap kelas seni. ${f} siap simpan warna kegemaran kau dalam kotak pensel dia.`,44,{kebahagiaan:3,disiplin:1}),
   fc("Lukis pokok warna lain je","Pokok ungu pun pokok juga",
     `Pokok kau jadi warna ungu. ${f} tengok lama-lama, lepas tu lukis bunga ungu dalam lukisan dia juga. Korang gelak senyap-senyap.`,26,{kebahagiaan:3})]},
 {id:"hujan",label:"kawan masa hujan",origin:"korang mula kenal masa hujan lebat tunggu orang ambil",
  text:(g,f,t)=>`Hujan lebat masa balik sekolah Tahun ${t}. Kau tunggu bawah bumbung kantin dengan seorang budak lain — ${g.friend.name}. Air hujan tempias kena kasut korang. ${f} pegang beg atas kepala macam payung. Kau nak buat apa?`,
  choices:(g,f)=>[
   fc("Kongsi tempat kering yang sikit tu","Berdiri rapat-rapat elak tempias",
     `Korang berdiri rapat di sudut paling kering. Sambil tunggu, ${f} cerita pasal lopak besar depan pagar yang dia pernah pijak. Bila orang ambil kau sampai, dia lambai dulu.`,46,{kebahagiaan:4}),
   fc("Teka siapa kena ambil dulu","Kalah kena cerita lawak",
     `Korang teka siapa kena ambil dulu. ${f} kalah dan cerita lawak yang tak kelakar langsung — itu yang buat kau gelak betul-betul.`,48,{kebahagiaan:4}),
   fc("Tengok hujan je sama-sama","Senyap pun tak apa",
     `Korang tengok hujan turun sama-sama tanpa banyak cakap. Anehnya, senyap tu tak rasa kekok langsung.`,24,{kebahagiaan:2})]},
 {id:"sukaneka",label:"kawan sukaneka",origin:"korang mula kenal masa sukaneka sekolah",
  text:(g,f,t)=>`Sukaneka sekolah Tahun ${t}: acara lari bawa bola pingpong atas sudu, berpasangan sambung bergilir. Pasangan kau budak yang kau tak berapa kenal — ${g.friend.name}. Giliran ${f} dulu, bola dia goyang-goyang atas sudu. Kau tunggu di garisan tengah. Kau nak buat apa?`,
  choices:(g,f)=>[
   fc("Sorak nama dia kuat-kuat","Bagi dia semangat sampai garisan",
     `Kau sorak nama ${f} sampai orang toleh. Dia sampai garisan tengah tanpa jatuhkan bola, hulur sudu pada kau dengan muka bangga.`,50,{kebahagiaan:4,kesihatan:1}),
   fc("Tunggu dengan tangan dah sedia","Fokus, jangan bagi bola jatuh masa tukar",
     `Pertukaran sudu korang paling kemas dalam acara tu. Walaupun tak menang, ${f} kata korang patut masuk lagi tahun depan.`,42,{kebahagiaan:3,disiplin:2}),
   fc("Senyum dan angguk je","Tak payah sorak, dia tengah fokus",
     `Kau senyum dan angguk. ${f} sampai juga, dan masa rehat dia duduk sebelah kau minum air kotak sama-sama.`,26,{kebahagiaan:2})]},
 {id:"kumpulan",label:"kawan kerja kumpulan",origin:"korang mula kenal masa kerja kumpulan dalam kelas",
  text:(g,f,t)=>`Cikgu bahagi kumpulan Tahun ${t} untuk buat poster haiwan. Dalam kumpulan kau ada ${g.friend.name}, yang dari tadi senyap je pegang gunting. Poster korang belum ada tajuk. Kawan lain sibuk berebut nak lukis. Kau nak buat apa?`,
  choices:(g,f)=>[
   fc(`Tanya ${f} nak buat bahagian mana`,"Dia pun ada idea agaknya",
     `Rupanya ${f} pandai lukis haiwan betul-betul. Poster kumpulan korang jadi paling kemas, dan dia mula bercakap banyak lepas tu — dengan kau dulu.`,48,{kebahagiaan:3,kepintaran:2}),
   fc("Bagi dia tugas tulis tajuk poster","Tulisan dia nampak kemas",
     `Tajuk poster tulisan ${f} memang kemas. Dia senyum malu-malu masa cikgu puji kumpulan korang.`,42,{kebahagiaan:3,disiplin:1}),
   fc("Buat bahagian kau, biar dia selesa dulu","Nanti dia masuk sendiri",
     `Kau buat bahagian kau tanpa paksa dia bercakap. Separuh jalan, ${f} hulur gambar haiwan yang dia lukis senyap-senyap. Cantik betul.`,28,{kebahagiaan:2,kepintaran:1})]},
 {id:"pindah",label:"kawan yang baru pindah",origin:"dia baru pindah masuk kelas kau masa tu",
  text:(g,f,t)=>`Pagi ni cikgu bawa masuk budak baharu dalam kelas Tahun ${t}. Namanya ${g.friend.name}, baru pindah ke ${g.state}. Beg dia masih ada tag nama sekolah lama. Waktu rehat, ${f} berdiri tepi pintu kelas, tak tahu nak pergi mana. Kau nak buat apa?`,
  choices:(g,f)=>[
   fc("Ajak dia pergi kantin sama-sama","Tunjuk jalan, tunjuk meja biasa",
     `Kau tunjuk ${f} jalan ke kantin dan meja yang biasa kosong. Dia tanya banyak benda pasal sekolah ni, kau jawab macam pemandu pelancong kecil.`,52,{kebahagiaan:4,reputasi:2}),
   fc("Tanya sekolah lama dia macam mana","Mesti dia rindu kawan lama",
     `${f} cerita pasal sekolah lama dia perlahan-lahan. Lepas tu dia tanya pasal sekolah ni pula. Borak tu sambung sampai loceng.`,44,{kebahagiaan:3,kepintaran:1}),
   fc("Lambai je, biar dia biasa dulu","Hari pertama memang penat",
     `Kau lambai dan senyum. ${f} lambai balik. Esoknya dia yang datang tanya kantin buka pukul berapa — padahal dia dah tahu.`,24,{kebahagiaan:2})]},
 {id:"buaian",label:"kawan taman permainan",origin:"korang mula kenal berebut buaian di taman",
  text:(g,f,t)=>`Petang di taman dekat rumah, buaian tinggal satu yang kosong. Kau sampai serentak dengan seorang budak — ${g.friend.name}. Korang dua-dua pegang rantai buaian yang sama. ${f} pandang kau. Kau pandang dia. Kau nak buat apa?`,
  choices:(g,f)=>[
   fc("Kira sampai sepuluh, gilir-gilir","Adil untuk dua-dua",
     `Korang kira sampai sepuluh bergilir-gilir sampai pening. Lepas tu ${f} tolak buaian untuk kau, kau pula tolak untuk dia. Petang tu jadi panjang.`,48,{kebahagiaan:4,kesihatan:1}),
   fc("Bagi dia naik dulu","Kau tolakkan buaian dia",
     `${f} naik dulu dan kau tolak. Dia jerit seronok, lepas tu turun sendiri bagi giliran kau tanpa disuruh.`,44,{kebahagiaan:4}),
   fc("Pergi gelongsor dulu, buaian kemudian","Gelongsor pun kosong tu",
     `Kau pergi gelongsor dulu. Tak lama lepas tu ${f} datang gelongsor juga, dan korang main kejar-kejar keliling taman sampai orang panggil balik.`,28,{kebahagiaan:3,kesihatan:1})]},
 {id:"tambahan",label:"kawan kelas tambahan",origin:"korang mula kenal di kelas tambahan petang",
  text:(g,f,t)=>`Kelas tambahan petang Tahun ${t}, cikgu bagi latihan matematik yang susah sikit. Budak sebelah meja kau, ${g.friend.name}, dah siap separuh. Kau sangkut soalan ketiga. ${f} perasan kau kira guna jari bawah meja. Kau nak buat apa?`,
  choices:(g,f)=>[
   fc("Tanya dia cara soalan tu","Malu sikit, tapi nak faham",
     `${f} tunjuk cara dia kira, perlahan-lahan. Soalan seterusnya kau siap sendiri dan tunjuk dia — dia angguk macam cikgu kecil.`,46,{kebahagiaan:3,kepintaran:3}),
   fc("Ajak semak jawapan sama-sama lepas siap","Banding jawapan satu-satu",
     `Korang semak jawapan sama-sama. Ada satu soalan dua-dua salah cara yang sama — korang gelak dan betulkan sama-sama.`,44,{kebahagiaan:3,kepintaran:2}),
   fc("Siapkan sendiri dulu, tanya kemudian","Cuba dulu baru tanya",
     `Kau cuba sendiri sampai habis. Masa nak balik ${f} tanya soalan ketiga tu dapat tak — rupanya dia pun sangkut soalan yang sama.`,26,{kebahagiaan:2,disiplin:2})]},
 {id:"sepupu",label:"kawan yang dikenalkan keluarga",origin:"korang dikenalkan melalui keluarga masa tu",
  text:(g,f,t)=>`Hujung minggu ni ada kenduri kecil di rumah saudara. Sepupu kau tarik tangan seorang budak dan kata, "Ni ${g.friend.name}, kawan aku. Korang main sama." ${f} pegang pinggan kuih, senyum malu-malu. Kau nak buat apa?`,
  choices:(g,f)=>[
   fc("Ajak main kejar-kejar di halaman","Budak-budak lain pun ikut",
     `Korang main kejar-kejar di halaman sampai berpeluh. Masa nak balik, ${f} tanya sekolah kau kat mana — rupanya sekolah yang sama.`,48,{kebahagiaan:4,kesihatan:1}),
   fc("Duduk makan kuih sama-sama dulu","Borak pasal sekolah masing-masing",
     `Korang duduk tepi tangga makan kuih dan borak. Rupanya ${f} kelas sebelah je di sekolah kau — selama ni tak pernah tegur.`,44,{kebahagiaan:3}),
   fc("Senyum, duduk dekat sepupu kau dulu","Biar biasa perlahan-lahan",
     `Kau senyum dan duduk dekat sepupu kau. Tak lama lepas tu ${f} hulur kuih paling sedap dalam pinggan dia pada kau.`,24,{kebahagiaan:2})]},
];
const FRIEND_BEAT_VARIANTS:{id:string;label:string;origin:string;
  text:(g:Game,first:string)=>string}[]=[
 {id:"beat-bas",label:"kawan bas sekolah",origin:"korang mula kenal masa tunggu bas sekolah",
  text:(g,f)=>`Tahun ni kau mula rapat dengan ${f} — kawan bas sekolah kau. Pagi-pagi korang kira kereta yang lalu sambil tunggu bas, dan dalam bas korang duduk dekat-dekat borak pasal semalam.`},
 {id:"beat-padang",label:"kawan padang",origin:"korang mula kenal di padang masa pendidikan jasmani",
  text:(g,f)=>`Tahun ni kau mula rapat dengan ${f} — kawan padang kau. Masa pendidikan jasmani korang selalu berpasangan, dan rehat pun korang duduk semeja kongsi jajan.`},
 {id:"beat-taman",label:"kawan taman permainan",origin:"korang mula kenal di taman permainan dekat rumah",
  text:(g,f)=>`Tahun ni kau mula rapat dengan ${f} — kawan taman permainan kau. Petang-petang korang main buaian dan gelongsor bergilir-gilir sampai orang panggil balik.`},
 {id:"beat-kelas",label:"kawan sebelah meja",origin:"korang mula kenal sebab duduk sebelah meja dalam kelas",
  text:(g,f)=>`Tahun ni kau mula rapat dengan ${f} — kawan sebelah meja kau dalam kelas. Mula-mula pinjam pemadam, lepas tu pinjam pembaris, lama-lama borak pun tak berhenti.`},
];
function setFriendOrigin(g:Game, id:string, label:string, origin:string, age:number){
  g.flags.kawan_asal=id;
  g.flags.kawan_asal_label=label;
  g.flags.kawan_asal_ayat=origin;
  g.flags.kawan_kenal_umur=age;
  g.flags.kawan_sifat=g.friendTrait;
}
function friendVariantEligible(g:Game, v:FriendVariant):boolean {
  if (v.id==="sepupu")
    return (g.npcs||[]).some(n=>n.alive&&!n.left
      &&["Sepupu","Adik-beradik","Saudara rapat"].includes(n.relationToPlayer));
  return true;
}
function friendIntro(g:Game):PendingEvent {
  const pool=FRIEND_VARIANTS.filter(v=>friendVariantEligible(g,v));
  const chosenId=pickVariantId(pool.map(v=>`kawan-pertama:${v.id}`),Math.random);
  const v=pool.find(x=>`kawan-pertama:${x.id}`===chosenId)||pool[0];
  noteVariantInGame(g,chosenId);
  setFriendOrigin(g,v.id,v.label,v.origin,g.age);
  const first=g.friendShort;
  return { id:"kawan-pertama", category:"Sekolah Rendah", title:"Kawan Baharu",
    text:v.text(g,first,Math.max(1,Math.min(3,g.age-6))),
    choices:v.choices(g,first) };
}
/* Sebahagian hidup: kawan pertama masuk melalui beat tahunan,
   tanpa popup soalan langsung. */
function introduceFriendByBeat(g:Game, age=g.age):string {
  const chosenId=pickVariantId(FRIEND_BEAT_VARIANTS.map(v=>`kawan-pertama:${v.id}`),Math.random);
  const v=FRIEND_BEAT_VARIANTS.find(x=>`kawan-pertama:${x.id}`===chosenId)
    ||FRIEND_BEAT_VARIANTS[0];
  noteVariantInGame(g,chosenId);
  setFriendOrigin(g,v.id,v.label,v.origin,age);
  g.friendMet=true;
  g.friend.closeness=Math.max(g.friend.closeness||0,36+rnd(0,14));
  g.arcStage="Kawan rapat diperkenalkan — pencetus hutang dijadualkan umur 19";
  return v.text(g,g.friendShort);
}
/* Simpanan lama: popup template bekal lama yang belum dijawab diganti
   varian belum dilihat — kawan yang sama, tiada kawan berganda. */
function repairFriendIntroSave(g:Game){
  try {
    const seenList=JSON.parse(String(g.flags.varian_dilihat||"[]"));
    if (Array.isArray(seenList)) for (const id of seenList)
      if (typeof id==="string"&&!crossLifeVariantMemory[id])
        mergeVariantMemory({[id]:{count:1,lastSeq:crossLifeVariantSeq+1}});
  } catch { /* senarai rosak diabaikan */ }
  const ev=g.pending;
  if (ev?.id==="kawan-pertama"){
    const allText=[ev.text||"",...ev.choices.map(c=>c.label)].join(" ");
    if (/Pemadam dia separuh|Ajak main tiap petang|Duduk sebelah dia dalam kelas/.test(allText)){
      g.pending=friendIntro(g);
      g.friendMet=true;
    }
    return;
  }
  if (!g.friendMet && g.age<16 && !g.flags.kawan_rancang_cara){
    const rng=mulberry32(((g.seed||1)^0xf21e9)>>>0);
    const planAge=g.age<7?7:g.age<=9?g.age:10;
    g.flags.kawan_rancang_umur=planAge;
    g.flags.kawan_rancang_cara=rng()<0.28?"beat":"popup";
    g.scheduled=(g.scheduled||[]).filter(s=>s.id!=="kawan-pertama");
    if (g.flags.kawan_rancang_cara==="popup"&&planAge<=9)
      g.scheduled.push({age:planAge,id:"kawan-pertama"});
  }
  if (!g.friendMet && g.age>=10 && g.age<16) introduceFriendByBeat(g);
  if (g.friendMet && !g.flags.kawan_asal)
    setFriendOrigin(g,"sekolah-rendah","kawan sekolah rendah",
      "korang mula kenal masa sekolah rendah",7);
}

/* death / retirement / sick-parent events */
function parentDeathEvent(g:Game, who:"mother"|"father"):PendingEvent {
  const p = who==="mother"?g.mother:g.father;
  const other = who==="mother"?g.father:g.mother;
  const label = who==="mother" ? "Mak" : "Ayah";
  const otherLabel = who==="mother" ? "Ayah" : "Mak";
  const adult = g.age>=18;
  const cost = adult ? 2000 : 0;
  return { id:"kematian-"+who, category:"Keluarga · Peristiwa Penting",
    title:`${label} Meninggal Dunia`,
    text:`${label} (${p.name}) meninggal dunia pada umur ${p.deathAge}, semasa kau berumur ${g.age}.${p.deathCause?` ${p.deathCause}`:""} ${other.alive?`${otherLabel} ada di sisi, cuba kuat untuk semua orang.`:"Kau uruskan semuanya dengan bantuan saudara-mara."} ${adult?"Urusan pengebumian dan kenduri perlukan belanja — ikut kemampuan kau.":"Kau masih kecil; keluarga yang uruskan semuanya, kau cuma perlu berkabung."}`,
    choices:[
      {label: adult?`Tanggung kos pengebumian (${rm(cost)})`:"Ikut keluarga uruskan semuanya",
       outcome: adult?`Kau tanggung kos urusan terakhir ${label}. Berat, tapi ini bakti terakhir yang kau mampu buat.`:`Keluarga uruskan semuanya. Kau pegang tangan ${other.alive?otherLabel:"saudara"} sepanjang hari tu.`,
       eff:{cash:-cost,stats:{kebahagiaan:-8,reputasi:adult?3:0},...(other.alive?(who==="mother"?{father:6}:{mother:6}):{})}},
      {label: other.alive?`Fokus sokong ${otherLabel}`:"Ambil masa berkabung sendiri",
       outcome: other.alive?`Kau ada di sisi ${otherLabel} berminggu-minggu. Dia kata kehadiran kau yang paling membantu.`:"Kau ambil masa sendiri. Sedih tu datang bergelombang, dan itu normal.",
       eff:{stats:{kebahagiaan:-6},...(other.alive?(who==="mother"?{father:8}:{mother:8}):{})}},
      {label:"Sibukkan diri, jangan fikir sangat",
       outcome:"Kau sibukkan diri. Sedih tu tak hilang — dia cuma tunggu masa yang sunyi untuk datang.",
       eff:{stats:{kebahagiaan:-5,disiplin:1,kesihatan:-2}}},
    ]};
}

function friendDeathEvent(g:Game):PendingEvent {
  return { id:"kematian-kawan", category:"Kawan · Peristiwa Penting",
    title:`${g.friendShort} Meninggal Dunia`,
    text:`Kawan rapat sejak sekolah rendah, ${g.friend.name}, meninggal dunia pada umur ${g.friend.deathAge}. Kau berumur ${g.age}.${g.friend.deathCause?` ${g.friend.deathCause}`:""} Semua cerita lama — termasuk kisah pinjaman dulu — tiba-tiba jadi kenangan yang tak boleh ditambah lagi.`,
    choices:[
      {label:"Pergi ziarah keluarga dia",outcome:"Keluarga dia sambut kau macam anak sendiri. 'Dia selalu cerita pasal awak.'",eff:{stats:{kebahagiaan:-8,reputasi:2}}},
      {label:"Kumpul kawan-kawan lama, kenang dia",outcome:"Korang kumpul dan cerita pasal dia sampai gelak dan menangis silih berganti.",eff:{stats:{kebahagiaan:-5}}},
    ]};
}

function pencenEvent(g:Game):PendingEvent {
  return { id:"pencen", category:`Kerjaya · Umur ${g.age}`, title:"Pencen",
    text:`Umur ${g.age}. ${g.lastJob?`Kerja terakhir kau: ${g.lastJob}. `:""}Mulai sekarang tiada gaji, tiada caruman KWSP baharu, tiada bos. KWSP terkumpul ${rm(g.kwsp)} — kau keluarkan sikit-sikit tiap tahun untuk belanja hidup.`,
    choices:[
      {label:"Terima pencen dengan tenang",outcome:"Pagi tanpa alarm kerja. Badan dan kepala sama-sama lega.",eff:{stats:{kebahagiaan:5,kesihatan:2}}},
      {label:"Rancang hobi dan rutin baharu",outcome:"Kau susun rutin pencen: jalan pagi, hobi, masa dengan orang tersayang.",eff:{stats:{kebahagiaan:4,disiplin:2}}},
    ]};
}

function sickParentEvent(g:Game):PendingEvent|null {
  const candidates = (["mother","father"] as const).filter(w=>{
    const p=g[w]; return p.alive && p.age>=60 && !g.flags["sakit_"+w];
  });
  if (!candidates.length) return null;
  const who = candidates[0];
  const p = g[who];
  const other = who==="mother"?g.father:g.mother;
  const label = who==="mother" ? "Mak" : "Ayah";
  const otherLabel = who==="mother" ? "Ayah" : "Mak";
  const careEff = who==="mother"?{mother:8}:{father:8};
  const moneyEff = who==="mother"?{mother:2}:{father:2};
  return { id:"ibu-bapa-sakit", category:"Keluarga", title:`${label} Masuk Wad`,
    text:`Telefon tengah malam: ${label} (${p.name}, umur ${p.age}) dimasukkan ke wad untuk pemerhatian. ${other.alive?`${otherLabel} di sebelah dia, cuba nampak tenang.`:""} Pilihan menjaga ikut kemampuan masa dan duit kau sekarang (tunai ${rm(g.cash)}).`,
    choices:[
      {label:"Balik segera, jaga bergilir",sub:"Kos perjalanan & belanja ±RM1,000",
       outcome:`Kau balik dan jaga ${label}. Dia keluar wad beberapa hari kemudian, pegang tangan kau lama.`,
       eff:{...careEff,cash:-1000,stats:{kebahagiaan:-2,reputasi:2},flags:{["sakit_"+who]:true}}},
      {label:"Hantar RM2,000, kerja tak boleh tinggal",
       outcome:`Duit sampai, kau tak. ${label} kata faham. Kau harap dia betul-betul faham.`,
       eff:{...moneyEff,cash:-2000,stats:{kebahagiaan:-4},flags:{["sakit_"+who]:true}}},
      {label:"Telefon tiap hari, lawat hujung minggu",
       outcome:`Kau telefon tiap hari dan lawat hujung minggu. ${label} nampak lega dengar suara kau.`,
       eff:{...(who==="mother"?{mother:5}:{father:5}),cash:-300,stats:{kebahagiaan:-1},flags:{["sakit_"+who]:true}}},
      {label:`Telefon ${label}, minta maaf tak dapat balik sekarang`,
       outcome:`Kau telefon ${label} dan cakap terus terang kau tak mampu balik sekarang. Dia kata tak apa, doakan je. Kau letak telefon dengan hati berat.`,
       eff:{...(who==="mother"?{mother:1}:{father:1}),stats:{kebahagiaan:-3},flags:{["sakit_"+who]:true}}},
      {label:"Minta saudara terdekat gilir jaga",
       outcome:`Saudara terdekat setuju gilir jaga ${label} di wad. Kau telefon tiap malam tanya khabar dan ucap terima kasih banyak-banyak.`,
       eff:{...(who==="mother"?{mother:4}:{father:4}),stats:{kebahagiaan:-1,reputasi:1},flags:{["sakit_"+who]:true}}},
      {label:"Pinjam RM500 daripada saudara untuk balik",
       sub:"Jadi Hutang Keluarga RM500",
       outcome:`Kau pinjam RM500 daripada saudara dan balik jaga ${label}. Hutang keluarga tu kau catat — nanti bayar bila mampu.`,
       eff:{...(who==="mother"?{mother:7}:{father:7}),debtFamily:500,stats:{kebahagiaan:-1},flags:{["sakit_"+who]:true}}},
    ]};
}

/* Calon serius: ~85% agama sama, nama/etnik/agama konsisten. */
function makeSeriousCandidate(g:Game, rng:Rng):Character {
  const religion = seriousCandidateReligion(g.religion||"lain-lain", rng);
  const groups = compatibleGroups(religion);
  const playerGroup = familyGroupOf(g);
  const group = religion===(g.religion||"lain-lain") && groups.includes(playerGroup) && rng()<0.45
    ? playerGroup : rPick(rng,groups);
  const gender = g.gender==="Lelaki"?"Perempuan":"Lelaki";
  const used = usedActiveNames(g);
  /* pasangan: nama diberi dan patronimiknya (mentua) tidak sama
     dengan keluarga pemain — tidak nampak macam adik-beradik */
  const name = uniqueNpcName(g,rng,gender,"Pasangan",used,
    {group,religion,forbidden:familyForbiddenNames(g)});
  const cand = makeCharacter(rng,{name,gender,familyBg:group,religion,
    age:Math.max(21,g.age+rInt(rng,-3,3)),state:g.state,birthState:g.state,
    tier:"A",relationToPlayer:"Pasangan",marital:"Hubungan serius",
    closeness:rInt(rng,58,78),trust:rInt(rng,55,75)});
  cand.metAge=g.age; cand.addedVia="peristiwa";
  cand.relations.push({id:"player",kind:"Pasangan",trust:cand.trust,
    closeness:cand.closeness,status:"Hubungan serius",conflicts:0,history:[]});
  return cand;
}
function partnerNpc(g:Game):Character|null {
  const id = g.spouseId || (typeof g.flags.calon_pasangan_id==="string" ? g.flags.calon_pasangan_id : null);
  return (g.npcs||[]).find(n=>n.id===id && n.alive) || null;
}
function familyReactionText(g:Game, cand:Character):string {
  const open = ((g.familyOpenness??50)+(cand.familyOpenness??50))/2;
  if (open>=62) return "Keluarga dua-dua pihak risau, tapi mereka dengar dan hormat keputusan orang dewasa.";
  if (open>=42) return "Ada keluarga yang sokong, ada yang risau dan minta masa untuk faham.";
  return "Keluarga agak bantah sebab risau, jadi perbualan tu perlahan dan penuh air mata.";
}
function agamaBincangEvent(g:Game, cand:Character):PendingEvent {
  const first = cand.name.split(" ")[0];
  const playerMuslim = g.religion==="Islam";
  const mula = (label:string,outcome:string):Choice => ({label,outcome,
    eff:{stats:{kebahagiaan:1,disiplin:2},
      flags:{calon_pasangan_id:cand.id,agama_tindakan:"mula_proses"},
      schedule:[{age:g.age+1,id:"agama-proses"}]}});
  return { id:"agama-bincang", category:"Percintaan",
    title:"Ada Benda Besar Nak Bincang",
    text:`Kau dan ${first} makin serius. Ada benda besar korang kena bincang dulu sebelum fikir soal kahwin.`,
    choices:[
      mula("Bincang dengan keluarga",
        `${familyReactionText(g,cand)} Korang setuju ambil masa setahun untuk belajar dan fikir betul-betul.`),
      mula("Ambil masa",
        playerMuslim
          ? `Kau bagi ${first} masa belajar dan fikir tanpa tekanan. Soal tunang dan kahwin belum dibincang lagi.`
          : "Kau mula belajar asas Islam dan bincang dengan orang yang kau percaya. Keputusan akhir tetap keputusan kau sendiri."),
      {label:"Kekal sebagai kawan",
       outcome:`Korang kekal berkawan dan hormat batas masing-masing. Sedih sikit, tapi jelas dan baik.`,
       eff:{stats:{kebahagiaan:-2,disiplin:2},
         flags:{calon_pasangan_id:cand.id,agama_tindakan:"kekal_kawan",pasangan_tolak_tahun:g.age}}},
      {label:"Putus hubungan",
       outcome:`Korang putus secara baik-baik. Tiada siapa yang jahat — cuma hala tuju hidup berbeza.`,
       eff:{stats:{kebahagiaan:-5},
         flags:{calon_pasangan_id:cand.id,agama_tindakan:"putus",pasangan_tolak_tahun:g.age}}},
    ]};
}
function pasanganSeriusEvent(g:Game):PendingEvent|null {
  const cand = partnerNpc(g);
  if (!cand) return null;
  const rule = marriageRule(g.religion||"lain-lain", cand.religion);
  if (rule.mixedIslam) return agamaBincangEvent(g,cand);
  if (!rule.same) return pasanganMajlisEvent(g,cand);
  const first = cand.name.split(" ")[0];
  return { id:"pasangan-serius", category:"Percintaan", title:"Hubungan Makin Serius",
    text:`Kau dan ${first} makin serius. Keluarga korang dah mula bertanya bila nak kahwin.`,
    choices:[
      {label:`Kahwin dengan ${first}`,
       sub:"Majlis sederhana, lebih kurang RM6,000",
       outcome:`Kau dan ${first} berkahwin. Majlis sederhana, tapi penuh orang tersayang. Lepas kahwin, hidup dan belanja korang berkongsi.`,
       eff:{spouse:"kahwin",cash:-6000,stats:{kebahagiaan:8,reputasi:3},parent:4,
         flags:{calon_pasangan_id:cand.id,majlis_pilihan:rule.kind||""}}},
      {label:"Bertunang dahulu", sub:"Lebih kurang RM1,500",
       outcome:`Kau dan ${first} bertunang. Bila korang bersedia, kahwin boleh dibuat dari bahagian Hubungan.`,
       eff:{spouse:"tunang",cash:-1500,stats:{kebahagiaan:5},
         flags:{calon_pasangan_id:cand.id}}},
      {label:"Belum bersedia",
       outcome:"Kau cakap terus terang belum bersedia. Hubungan tu perlahan-lahan reda.",
       eff:{stats:{kebahagiaan:-2,disiplin:2},
         flags:{calon_pasangan_id:cand.id,agama_tindakan:"calon_tolak",pasangan_tolak_tahun:g.age}}},
    ]};
}
function pasanganMajlisEvent(g:Game, cand:Character):PendingEvent {
  const first = cand.name.split(" ")[0];
  const kahwin = (label:string,cost:number,majlis:string):Choice => ({label,
    sub:`Lebih kurang ${rm(cost)}`,
    outcome:`Korang bincang majlis, makanan, perayaan dan cara besarkan anak nanti, lepas tu berkahwin. ${familyReactionText(g,cand)} Lepas kahwin, hidup dan belanja korang berkongsi.`,
    eff:{spouse:"kahwin",cash:-cost,stats:{kebahagiaan:8,reputasi:3},parent:3,
      flags:{calon_pasangan_id:cand.id,majlis_pilihan:majlis}}});
  return { id:"pasangan-majlis", category:"Percintaan", title:"Hubungan Makin Serius",
    text:`Kau dan ${first} makin serius. Keluarga korang dah mula bertanya bila nak kahwin.`,
    choices:[
      kahwin(`Kahwin dengan ${first}`,4500,"majlis ikut satu pihak"),
      kahwin("Kahwin ringkas sahaja",1500,"pendaftaran sivil sahaja"),
      kahwin("Kahwin, dua majlis kecil",7000,"dua majlis kecil"),
      {label:"Bertunang dahulu", sub:"Lebih kurang RM1,500",
       outcome:`Kau dan ${first} bertunang sambil terus bincang majlis dan hari besar masing-masing.`,
       eff:{spouse:"tunang",cash:-1500,stats:{kebahagiaan:5},
         flags:{calon_pasangan_id:cand.id}}},
      {label:"Belum bersedia",
       outcome:"Kau cakap terus terang belum bersedia. Hubungan tu perlahan-lahan reda.",
       eff:{stats:{kebahagiaan:-2,disiplin:2},
         flags:{calon_pasangan_id:cand.id,agama_tindakan:"calon_tolak",pasangan_tolak_tahun:g.age}}},
    ]};
}
function agamaProsesEvent(g:Game):PendingEvent|null {
  const cand = partnerNpc(g);
  if (!cand) return null;
  const first = cand.name.split(" ")[0];
  if (g.religion!=="Islam" && cand.religion==="Islam"){
    return { id:"agama-proses", category:"Percintaan", title:"Keputusan Tentang Islam",
      text:`Setahun kau belajar dan fikir pasal Islam. ${first} tak pernah paksa — keputusan ni memang di tangan kau.`,
      choices:[
        {label:"Saya memilih masuk Islam",
         outcome:"Kau buat keputusan sendiri selepas belajar dan berbincang dengan keluarga. Etnik dan nama asal kau kekal, hidup kau cuma bertambah satu bab baharu.",
         eff:{stats:{kebahagiaan:5,reputasi:2},chain:"pasangan-serius",
           flags:{calon_pasangan_id:cand.id,agama_tindakan:"masuk_islam_pemain"}}},
        {label:"Terus belajar, belum putuskan",
         outcome:`Kau minta masa setahun lagi. ${first} faham dan korang terus hormat batas masing-masing.`,
         eff:{stats:{disiplin:2},schedule:[{age:g.age+1,id:"agama-proses"}],
           flags:{calon_pasangan_id:cand.id,agama_tindakan:"mula_proses"}}},
        {label:"Saya tidak sanggup masuk Islam",
         outcome:`Kau cakap jujur dengan ${first}. Dia sedih, tapi dia hormat kejujuran kau.`,
         eff:{stats:{kebahagiaan:-3,disiplin:2},chain:"agama-tolak",
           flags:{calon_pasangan_id:cand.id,agama_tindakan:"tolak_islam_pemain"}}},
        {label:"Kekal sebagai kawan",
         outcome:"Korang kekal berkawan dan hormat batas masing-masing.",
         eff:{stats:{kebahagiaan:-2},
           flags:{calon_pasangan_id:cand.id,agama_tindakan:"kekal_kawan",pasangan_tolak_tahun:g.age}}},
      ]};
  }
  if (g.religion==="Islam" && cand.religion!=="Islam"){
    const decision = String(g.flags.agama_keputusan||"perlu_masa");
    if (decision==="sanggup"){
      /* keputusan selesai selepas ≥1 tahun belajar — barulah nikah muncul.
         Etnik/nama asal kekal. */
      cand.religion="Islam";
      cand.practices=practicesFor("Islam",cand.religiosity);
      pushMemory(cand,"Percintaan","Masuk Islam atas keputusan sendiri selepas belajar setahun",3);
      return { id:"agama-proses", category:"Percintaan", title:"Dia Buat Keputusan Sendiri",
        text:`Selepas setahun belajar dan bincang keluarga, ${first} buat keputusan sendiri. Sekarang barulah soal kahwin boleh dibincang.`,
        choices:[
          {label:`Kahwin dengan ${first}`, sub:"Majlis sederhana, lebih kurang RM6,000",
           outcome:`Kau dan ${first} berkahwin. Keluarga dua-dua pihak hadir dan meraikan korang. Lepas kahwin, hidup dan belanja korang berkongsi.`,
           eff:{spouse:"kahwin",cash:-6000,stats:{kebahagiaan:8,reputasi:3},parent:4,
             flags:{calon_pasangan_id:cand.id,majlis_pilihan:"nikah"}}},
          {label:"Bertunang dahulu", sub:"Lebih kurang RM1,500",
           outcome:`Kau dan ${first} bertunang. Bila korang bersedia, kahwin boleh dibuat dari bahagian Hubungan.`,
           eff:{spouse:"tunang",cash:-1500,stats:{kebahagiaan:5},
             flags:{calon_pasangan_id:cand.id}}},
          {label:"Belum bersedia",
           outcome:"Kau cakap terus terang belum bersedia. Hubungan tu perlahan-lahan reda.",
           eff:{stats:{kebahagiaan:-2,disiplin:2},
             flags:{calon_pasangan_id:cand.id,agama_tindakan:"calon_tolak",pasangan_tolak_tahun:g.age}}},
        ]};
    }
    if (decision==="tidak"){
      return { id:"agama-proses", category:"Percintaan", title:"Dia Tak Sanggup",
        text:`${first} dah fikir betul-betul dan dia tidak sanggup masuk Islam. Dia bukan orang jahat — cuma keputusan dia jelas.`,
        choices:[
          {label:"Kekal sebagai kawan",
           outcome:"Korang kekal berkawan dan hormat batas masing-masing. Sedih, tapi baik.",
           eff:{stats:{kebahagiaan:-3,disiplin:2},
             flags:{calon_pasangan_id:cand.id,agama_tindakan:"kekal_kawan",pasangan_tolak_tahun:g.age}}},
          {label:"Putus hubungan",
           outcome:"Korang putus secara baik-baik dan doakan yang terbaik untuk masing-masing.",
           eff:{stats:{kebahagiaan:-5},
             flags:{calon_pasangan_id:cand.id,agama_tindakan:"putus",pasangan_tolak_tahun:g.age}}},
        ]};
    }
    return { id:"agama-proses", category:"Percintaan", title:"Dia Perlukan Masa Lagi",
      text:`${first} masih belajar dan belum boleh buat keputusan. Soal tunang dan kahwin memang belum boleh dibincang.`,
      choices:[
        {label:"Bagi dia masa lagi",
         outcome:`Kau bagi ${first} setahun lagi tanpa tekanan. Keputusan tetap keputusan dia.`,
         eff:{stats:{disiplin:2,kebahagiaan:1},schedule:[{age:g.age+1,id:"agama-proses"}],
           flags:{calon_pasangan_id:cand.id,agama_tindakan:"bagi_masa_lagi"}}},
        {label:"Kekal sebagai kawan",
         outcome:"Korang kekal berkawan dan hormat batas masing-masing.",
         eff:{stats:{kebahagiaan:-2},
           flags:{calon_pasangan_id:cand.id,agama_tindakan:"kekal_kawan",pasangan_tolak_tahun:g.age}}},
        {label:"Putus hubungan",
         outcome:"Korang putus secara baik-baik. Tiada paksaan, tiada dendam.",
         eff:{stats:{kebahagiaan:-5},
           flags:{calon_pasangan_id:cand.id,agama_tindakan:"putus",pasangan_tolak_tahun:g.age}}},
      ]};
  }
  return pasanganSeriusEvent(g);
}
function agamaTolakEvent(g:Game):PendingEvent|null {
  const cand = partnerNpc(g);
  if (!cand) return null;
  return { id:"agama-tolak", category:"Percintaan", title:"Keputusan Dah Jelas",
    text:`Soal kahwin memang tak boleh diteruskan tanpa keputusan masuk Islam. Korang berdua kena pilih hala tuju yang hormat kedua-dua pihak.`,
    choices:[
      {label:"Kekal sebagai kawan",
       outcome:"Korang kekal berkawan dan hormat batas masing-masing.",
       eff:{stats:{kebahagiaan:-2,disiplin:2},
         flags:{calon_pasangan_id:cand.id,agama_tindakan:"kekal_kawan",pasangan_tolak_tahun:g.age}}},
      {label:"Putus hubungan",
       outcome:"Korang putus secara baik-baik dan doakan yang terbaik untuk masing-masing.",
       eff:{stats:{kebahagiaan:-5},
         flags:{calon_pasangan_id:cand.id,agama_tindakan:"putus",pasangan_tolak_tahun:g.age}}},
    ]};
}
function pasanganEvent(g:Game):PendingEvent {
  const rng=mulberry32(((g.rngState||g.seed||1)^0x77aa^(g.age*131))>>>0);
  let cand = partnerNpc(g);
  if (!cand || g.spouseId){
    cand = makeSeriousCandidate(g,rng);
    g.npcs=g.npcs||[]; g.npcs.unshift(cand);
  }
  g.flags.calon_pasangan_id=cand.id;
  const rule = marriageRule(g.religion||"lain-lain", cand.religion);
  if (rule.mixedIslam) return agamaBincangEvent(g,cand);
  if (!rule.same){
    const ev = pasanganMajlisEvent(g,cand);
    return {...ev, title:"Hubungan Makin Serius",
      text:`Kau dan ${cand.name.split(" ")[0]} makin serius. Keluarga korang dah mula bertanya bila nak kahwin.`};
  }
  const ev = pasanganSeriusEvent(g);
  if (ev) return {...ev, id:"pasangan"};
  return agamaBincangEvent(g,cand);
}
function anakEvent(g:Game):PendingEvent {
  const sp=g.npcs?.find(n=>n.id===g.spouseId);
  return { id:"anak", category:"Keluarga", title:"Fikir Pasal Anak",
    text:`Kau dan ${sp?sp.name.split(" ")[0]:"pasangan kau"} berbincang pasal anak${livingChildren(g).length?` lagi (sekarang ${livingChildren(g).length} orang)`:""}. Korang bincang macam mana nak besarkan anak nanti.`,
    choices:[
      {label:"Ya, kami bersedia ada anak", sub:"Belanja permulaan lebih kurang RM3,000",
       outcome:"Sembilan bulan kemudian, anak kau lahir. Tangisan pertama tu ubah semua keutamaan hidup kau.",
       eff:{child:true,cash:-3000,stats:{kebahagiaan:8,kesihatan:-2},parent:5}},
      {label:"Tangguh dahulu", outcome:"Korang tangguh dan fokus kewangan serta kerjaya dahulu.",
       eff:{stats:{disiplin:2},flags:{anak_tangguh_tahun:g.age}}},
    ]};
}

function specialEvent(id:string, g:Game):PendingEvent|null {
  switch(id){
    case "spm": return spmEvent(g,false);
    case "spm-ulang": return spmEvent(g,true);
    case "laluan": return pathEvent(g);
    case "tawaran": return tawaranEvent(g);
    case "cari-kerja-awal": return cariKerjaEvent(g);
    case "graduasi": return graduationEvent(g);
    case "sambung-ijazah": return sambungIjazahEvent(g);
    case "stpm-gagal": return stpmGagalEvent(g);
    case "pembiayaan": return fundingEvent(g);
    case "tawaran-kerja": return jobOfferEvent(g);
    case "tekanan-keluarga": return aliveParent(g)?familyPressureEvent(g):null;
    case "arc19": return g.friend.alive?arc19(g):null;
    case "arc19b": return g.friend.alive?arc19b(g):null;
    case "arc21": return g.friend.alive?arc21(g):null;
    case "arc21tolak": return g.friend.alive?arc21tolak(g):null;
    case "arc22": return g.friend.alive?arc22(g):null;
    case "arc29": return g.friend.alive?arc29(g):null;
    case "arc35": return g.friend.alive?arc35(g):null;
    case "kawan-pertama":
      if (g.flags.kawan_asal) return null; /* kawan sama, sekali sahaja */
      if (g.age>10){ introduceFriendByBeat(g); return null; }
      return friendIntro(g);
    case "kematian-mother": return parentDeathEvent(g,"mother");
    case "kematian-father": return parentDeathEvent(g,"father");
    case "kematian-kawan": return friendDeathEvent(g);
    case "pencen": return g.age>=60?pencenEvent(g):null;
    case "ibu-bapa-sakit": return sickParentEvent(g);
    case "pasangan": return g.spouseId?null:pasanganEvent(g);
    case "pasangan-serius": return pasanganSeriusEvent(g);
    case "pasangan-majlis": { const c=partnerNpc(g); return c?pasanganMajlisEvent(g,c):null; }
    case "agama-bincang": { const c=partnerNpc(g);
      return c&&marriageRule(g.religion||"lain-lain",c.religion).mixedIslam?agamaBincangEvent(g,c):pasanganSeriusEvent(g); }
    case "agama-proses": return agamaProsesEvent(g);
    case "agama-tolak": return agamaTolakEvent(g);
    case "anak": { const sp=g.npcs?.find(n=>n.id===g.spouseId);
      return sp&&sp.marital==="Berkahwin"&&sp.age>=21&&sp.age<=42&&g.age<=41
        &&livingChildren(g).length<5?anakEvent(g):null; }
    case "pilihan-raya-dunia": return g.age>=18?electionEvent(g):null;
    /* event lesen lama dalam giliran/jadual: semak semula sekarang —
       tidak layak dibuang senyap, layak ditulis ikut umur semasa */
    case "lesen-motor": case "lesen-kereta":
      return licenseOfferEligible(g,id as LicenseKind)
        ? licenseEvent(g,id as LicenseKind) : null;
    default: return null;
  }
}

/* priority queue: education > death > arc > others; nothing overwrites */
function priority(id:string):number {
  if (["spm","spm-ulang","laluan","tawaran","cari-kerja-awal","graduasi","sambung-ijazah","stpm-gagal","pembiayaan"].includes(id)) return 0;
  if (id.startsWith("kematian-")) return 1;
  if (id.startsWith("arc")||id==="tawaran-kerja"||id==="tekanan-keluarga"||id.startsWith("pasangan")||id.startsWith("agama-")||id==="anak") return 2;
  if (id==="kawan-pertama") return 2;
  return 3;
}
function popNextPending(g:Game, depth=0):boolean {
  if (depth>50) return false; /* bounded: queue rosak tidak boleh loop */
  const candidates:{id:string;src:"queue"|"sched";idx:number}[] = [];
  g.eventQueue.forEach((id,idx)=>candidates.push({id,src:"queue",idx}));
  g.scheduled.forEach((s,idx)=>{ if (s.age<=g.age) candidates.push({id:s.id,src:"sched",idx}); });
  if (!candidates.length) return false;
  candidates.sort((a,b)=>priority(a.id)-priority(b.id));
  const chosen = candidates[0];
  if (chosen.src==="queue") g.eventQueue.splice(chosen.idx,1);
  else g.scheduled.splice(chosen.idx,1);
  if (chosen.id==="kawan-pertama") { g.friendMet=true; g.arcStage="Kawan rapat diperkenalkan — pencetus hutang dijadualkan umur 19"; }
  const ev = specialEvent(chosen.id,g);
  if (!ev) return popNextPending(g, depth+1);
  g.pending = normalizePending(g, ev);
  if (!g.seen.includes(ev.id)) g.seen.push(ev.id);
  g.lastSeen[ev.id]=g.age;
  return true;
}

/* ============================== ENGINE ============================== */

function applyEffects(g:Game, eff:Effects) {
  if (eff.stats) for (const k of Object.keys(eff.stats) as (keyof Stats)[])
    g.stats[k] = clamp(g.stats[k] + (eff.stats[k]||0));
  if (eff.cash) {
    if (eff.cash>=0) g.cash += eff.cash;
    else payExpense(g, -eff.cash); /* tunai dahulu, hutang keluarga terhad */
  }
  g.cash = Math.max(0, g.cash);
  if (eff.debtFamily) g.debtFamily = Math.max(0, Math.min(DEBT_FAMILY_CAP, (g.debtFamily||0)+eff.debtFamily));
  if (eff.financeMode) g.financeMode = eff.financeMode;
  if (eff.kwsp) g.kwsp = Math.max(0, g.kwsp + eff.kwsp);
  if (eff.ptptn) { g.ptptn = Math.max(0, g.ptptn + eff.ptptn); if (eff.ptptn>0) g.tookPtptn = true; }
  if (eff.friend && g.friend.alive) g.friend.closeness = clamp(g.friend.closeness + eff.friend);
  if (eff.mother && g.mother.alive) g.mother.closeness = clamp(g.mother.closeness + eff.mother);
  if (eff.father && g.father.alive) g.father.closeness = clamp(g.father.closeness + eff.father);
  if (eff.parent) { const p=aliveParent(g); if (p) p.closeness=clamp(p.closeness+eff.parent); }
  if (eff.flags) {
    Object.assign(g.flags, eff.flags);
    if (eff.flags.spm_kategori !== undefined) {
      let subjects:SpmSubject[] = [];
      try { subjects = JSON.parse(String(eff.flags.spm_subjek||"[]")); } catch { subjects = []; }
      g.spm = { category:String(eff.flags.spm_kategori) as SpmCat,
        cert:eff.flags.spm_sijil==="layak",
        credits:Number(eff.flags.spm_kredit||0),
        aCount:Number(eff.flags.spm_a||0),
        score:Number(eff.flags.spm_score||0),
        attempts:Number(eff.flags.spm_percubaan||1), subjects };
      g.studyBoost = 0;
      if (!g.qualification || g.qualification==="Tiada SPM")
        g.qualification = g.spm.cert ? "SPM" : "Tiada SPM";
    }
    if (eff.flags.laluan_selepas_spm !== undefined) g.path = String(eff.flags.laluan_selepas_spm);
  }
  if (eff.schedule) for (const s of eff.schedule)
    if (!g.scheduled.some(x=>x.id===s.id)) g.scheduled.push(s);
  if (eff.arcStage) g.arcStage = eff.arcStage;
  if (eff.status) g.status = eff.status;
  if (eff.job !== undefined) { g.job = eff.job;
    if (eff.job) { g.lastJob = eff.job.title; g.unemployedYears = 0; if (eff.job.formal) g.everFormal = true; } }
  if (eff.studying !== undefined) g.studying = eff.studying;
  if (eff.qualification) g.qualification = eff.qualification;
  if (eff.salaryMult && g.job) g.job = {...g.job, salary: Math.round(g.job.salary*eff.salaryMult)};
  /* Tindakan agama (Draft 3.0.2): proses ambil masa, tiada paksaan */
  const agamaTindakan = typeof eff.flags?.agama_tindakan==="string" ? eff.flags.agama_tindakan : null;
  if (agamaTindakan){
    const cand = partnerNpc(g);
    if (agamaTindakan==="mula_proses" || agamaTindakan==="bagi_masa_lagi"){
      if (cand){
        g.spouseId=cand.id; cand.relationToPlayer="Pasangan"; cand.tier="A";
        if (cand.marital!=="Berkahwin") cand.marital="Hubungan serius";
        g.flags.nama_pasangan=cand.name;
        g.flags.agama_proses="berjalan";
        if (!g.flags.agama_proses_mula) g.flags.agama_proses_mula=g.age;
        if (g.religion==="Islam" && cand.religion!=="Islam")
          g.flags.agama_keputusan=decideConversion(cand,Math.random,
            agamaTindakan==="bagi_masa_lagi"?0.12:0);
      }
    } else if (agamaTindakan==="masuk_islam_pemain"){
      g.religion="Islam"; g.practices=practicesFor("Islam",g.religiosity||50);
      g.flags.agama_sejarah="Masuk Islam atas keputusan sendiri selepas belajar";
      delete g.flags.agama_proses;
      if (cand){ g.spouseId=cand.id; g.flags.nama_pasangan=cand.name; }
    } else if (agamaTindakan==="tolak_islam_pemain"){
      g.flags.agama_keputusan="tidak"; delete g.flags.agama_proses;
    } else if (agamaTindakan==="kekal_kawan" || agamaTindakan==="putus"
        || agamaTindakan==="calon_tolak"){
      if (cand){
        cand.marital="Bujang"; cand.spouseId=null;
        cand.relationToPlayer=agamaTindakan==="kekal_kawan"?"Kawan lama"
          :agamaTindakan==="putus"?"Bekas pasangan":"Kenalan komuniti";
        if (agamaTindakan==="calon_tolak") cand.left=true;
        pushMemory(cand,"Percintaan",agamaTindakan==="kekal_kawan"
          ?"Kekal berkawan, soal agama dihormati":"Hubungan tamat baik-baik",2);
      }
      if (g.spouseId===cand?.id) g.spouseId=null;
      delete g.flags.calon_pasangan_id; delete g.flags.agama_proses;
      delete g.flags.agama_keputusan; delete g.flags.agama_proses_mula;
      delete g.flags.nama_pasangan;
      g.scheduled=g.scheduled.filter(s=>s.id!=="agama-proses");
    }
    delete g.flags.agama_tindakan;
  }
  if (eff.spouse){
    const rng=mulberry32(((g.rngState||g.seed||1)^0x77aa^(g.age*131))>>>0);
    let sp = partnerNpc(g);
    if (!sp){ sp=makeSeriousCandidate(g,rng); g.npcs=g.npcs||[]; g.npcs.unshift(sp); }
    /* Safety net: Islam + bukan Islam tidak boleh tunang/kahwin terus */
    if (marriageRule(g.religion||"lain-lain",sp.religion).mixedIslam){
      g.spouseId=sp.id; sp.relationToPlayer="Pasangan"; sp.marital="Hubungan serius";
      g.flags.calon_pasangan_id=sp.id; g.flags.nama_pasangan=sp.name;
      if (!g.eventQueue.includes("agama-bincang")) g.eventQueue.push("agama-bincang");
    } else {
      sp.tier="A"; sp.relationToPlayer="Pasangan";
      sp.marital=eff.spouse==="kahwin"?"Berkahwin":"Bertunang";
      sp.closeness=clamp(Math.max(sp.closeness,72)); sp.trust=clamp(Math.max(sp.trust,70));
      if (!sp.relations.some(r=>r.id==="player"))
        sp.relations.push({id:"player",kind:"Pasangan",trust:sp.trust,closeness:sp.closeness,status:sp.marital,conflicts:0,history:[]});
      pushMemory(sp,"Percintaan",eff.spouse==="kahwin"?"Berkahwin dengan pemain":"Bertunang dengan pemain",3);
      g.spouseId=sp.id;
      if (eff.spouse==="kahwin") g.everMarried=true;
      g.flags.nama_pasangan=sp.name;
      delete g.flags.agama_proses; delete g.flags.agama_keputusan;
    }
  }
  if (eff.child && g.spouseId){
    const sp0=g.npcs?.find(n=>n.id===g.spouseId);
    if (sp0 && sp0.marital==="Berkahwin"){
      const rng=mulberry32((g.rngState||g.seed||1)^0x1234^(g.childrenCount*999));
      const cg=rng()<0.5?"Lelaki":"Perempuan";
      const kidReligion=childReligionOf(g.religion||"lain-lain",sp0.religion,rng);
      /* patronimik anak tepat nama diberi Ayah; nama diberi anak
         berbeza daripada ibu bapa, datuk nenek dan adik-beradiknya */
      const kidName=uniqueNpcName(g,rng,cg,"Anak",usedActiveNames(g),
        {...familyNpcNameOpts(g,"Anak",cg),religion:kidReligion});
      const group=(familyNpcNameOpts(g,"Anak",cg).group)||familyGroupOf(g);
      const kid=makeCharacter(rng,{name:kidName,age:0,gender:cg,state:g.state,birthState:g.state,tier:"A",
        familyBg:group,religion:kidReligion,
        relationToPlayer:"Anak",closeness:90,trust:90,education:"Belum bersekolah",job:null,salary:0,cash:0,debt:0,ptptn:0,kwsp:0});
      kid.metAge=g.age; kid.addedVia="peristiwa";
      kid.parents=["player",g.spouseId];
      pushMemory(kid,"Keluarga",`Dibesarkan ikut persetujuan agama ibu bapa (${kidReligion})`,2);
      g.npcs=g.npcs||[]; g.npcs.unshift(kid); g.childrenCount=(g.childrenCount||0)+1;
      sp0.children=g.childrenCount;
    }
  }
}

function addLog(g:Game, title:string, text:string, kind:TimelineEntry["kind"]) {
  g.timeline.unshift({age:g.age, title, text, kind});
}

function makePerson(name:string, ageAtBirth:number, playerAge:number, closeness:number,
  profile?:ReligionProfile):Person {
  const p = profile || deterministicProfile(name);
  return { name, ageAtBirth, age:playerAge+ageAtBirth, alive:true,
    health:rnd(82,95), closeness, deathAge:null,
    religion:p.religion, religiosity:p.religiosity,
    familyOpenness:p.familyOpenness, practices:p.practices };
}

function newGame(manualName:string, gender:string, state:string, family:Game["family"], startAge:number, asal:AsalNama="Rawak", bundle?:Identity):Game {
  const fam = bundle ? (manualName.trim() && manualName.trim()!==bundle.playerName
      ? {...bundle, playerName:manualName.trim(), playerShort:manualName.trim().split(" ")[0]}
      : bundle)
    : generateFamily(asal, gender, manualName);
  const name = fam.playerName;
  const merantau = merantauText(fam, state);
  const mother = makePerson(fam.motherName, rnd(24,38), startAge, rnd(65,85),
    religionProfile(fam.motherReligion||fam.religion));
  const father = makePerson(fam.fatherName, rnd(26,42), startAge, rnd(60,82),
    religionProfile(fam.fatherReligion||fam.religion));
  let friendName = randomFriendName(state);
  const familyGivens = new Set([name,mother.name,father.name]
    .map(n=>nameKey(givenPartOf(n))));
  for (let i=0;i<60 && ([name,mother.name,father.name].includes(friendName.full)
      || familyGivens.has(nameKey(givenPartOf(friendName.full))));i++)
    friendName = randomFriendName(state);
  /* sebelum pilihan pertama umur 7, kawan belum berkenalan — nilai ditetapkan oleh pilihan itu */
  const friend = makePerson(friendName.full, 0, startAge, startAge>=16?rnd(62,82):0,
    {religion:friendName.religion,religiosity:friendName.religiosity,
     familyOpenness:friendName.familyOpenness,practices:friendName.practices});
  const startCash = startAge>=16 ? (family==="B40"?120:family==="M40"?350:900) : 0;
  const campuranText = fam.campuran
    ? ` Mak aku datang daripada latar keluarga ${fam.motherGroup} dan ayah aku daripada latar ${fam.fatherGroup}.`
    : "";
  const birthDate = `${rnd(1,28)} ${pick(["Januari","Februari","Mac","April","Mei","Jun","Julai","Ogos","September","Oktober","November","Disember"])}`;
  const merantauAyat = merantau
    ? ` Mak dan ayah aku asal ${originStateOf(fam)} dan merantau ke ${state} untuk kerja sebelum aku lahir.`
    : "";
  const birthText = `Aku lahir sebagai ${gender==="Perempuan"?"perempuan":"lelaki"} di ${state}, Malaysia. Tarikh lahir aku ${birthDate}. Nama aku ${name}. Mak aku ${mother.name}, umur ${mother.ageAtBirth} tahun. Ayah aku ${father.name}, umur ${father.ageAtBirth} tahun.${campuranText}${merantauAyat}`;
  const seed = Math.floor(Math.random()*900000000)+100000000;
  const seedRng = mulberry32(seed);
  /* kawan pertama: Tahun 1–3, sebahagian hidup melalui beat tahunan
     tanpa popup soalan langsung */
  const friendPlanAge = startAge>=16 ? 7
    : 7+(seedRng()<0.5?0:seedRng()<0.6?1:2);
  const friendPlanMode = startAge>=16 ? "beat" : seedRng()<0.28 ? "beat" : "popup";
  const personality = [...TRAITS12].sort(()=>seedRng()-0.5).slice(0,3);
  const talent = rPick(seedRng,["Muzik","Sukan","Matematik","Bahasa","Seni lukis","Teknologi","Memasak","Kepimpinan"]);
  const siblingCount = rInt(seedRng,0,3);
  const siblingUsed = new Set([name,mother.name,father.name,friendName.full]);
  const siblingForbidden = new Set<string>();
  for (const full of [name,mother.name,father.name,friendName.full]){
    const p=parsePersonName(full,fam.fatherGroup);
    reserveNames(siblingForbidden,p.given,p.patronymic,p.surname);
  }
  reserveNames(siblingForbidden,fam.fatherFirst,fam.surname);
  const siblingNames = Array.from({length:siblingCount},()=>{
    const sg = seedRng()<0.5?"Lelaki":"Perempuan";
    const given = pickDistinctName(
      givenPoolFor(fam.fatherGroup,fam.religion,sg),siblingForbidden,seedRng);
    reserveNames(siblingForbidden,given);
    const sibName = childFullName(fam,sg,given);
    siblingUsed.add(sibName);
    const offset = startAge===0 ? rInt(seedRng,1,7) : rInt(seedRng,-5,6);
    return { name:sibName, gender:sg, age:Math.max(0,startAge+offset) };
  });
  const g:Game = {
    version:"3.0.2",
    religion:fam.religion, religiosity:fam.religiosity,
    familyOpenness:fam.familyOpenness, practices:fam.practices,
    worldState:defaultWorldState(seed,state,startAge,0),
    tierCCount:TIER_C_AGGREGATE, npcCounter:0,
    lastFinanceSummary:null,
    seenStoryTemplateIds:[], recentStoryCategories:[], storyBeatHistory:[],
    lastFinanceBeatAge:null, lastFinanceEventAge:null, recentEventCategories:[],
    seed, rngState:seed, startAge, worldYear:0,
    personality, talent, interests:[...INTERESTS].sort(()=>seedRng()-0.5).slice(0,2),
    npcs:createNpcPool(seed,startAge,state,family,siblingNames,fam.fatherGroup,fam.religion),
    transactions:[], openingCash:startCash, txTotal:0,
    spouseId:null, everMarried:false, childrenCount:0,
    npcCounters:{interactions:0,conflicts:0,moves:0,births:0,deaths:0},
    lifeId: Math.random().toString(36).slice(2)+Date.now().toString(36),
    name, nameShort:fam.playerShort, friendShort:friendName.short, birthDate,
    birthYear:new Date().getFullYear()-startAge,
    asalNama:fam.asalLabel, campuran:fam.campuran, friendGender:friendName.gender, merantau:!!merantau,
    gender, state, family, age:startAge,
    status: schoolStatus(startAge),
    /* statistik belum terbentuk bermula di pertengahan dan disembunyikan ikut peringkat umur */
    stats: startAge>=16
      ? { kesihatan:rnd(70,92), kebahagiaan:rnd(60,85), kepintaran:rnd(45,75),
          penampilan:rnd(45,65), disiplin:rnd(40,72), reputasi:rnd(45,60) }
      : { kesihatan:rnd(75,92), kebahagiaan:rnd(65,85), kepintaran:50,
          penampilan:50, disiplin:50, reputasi:50 },
    cash:startCash, kwsp:0, ptptn:0, debtFamily:0, debtCard:0, tookPtptn:false,
    everFormal:false, unemployedYears:0, financeMode:"gig",
    job:null, lastJob:null, retired:false,
    studying:null, path:null, spm:null, qualification:"Tiada SPM", studyBoost:0,
    mother, father, friend,
    friendMet: startAge>=16, friendTrait: pick(TRAITS),
    flags:{kawan_rancang_umur:friendPlanAge,kawan_rancang_cara:friendPlanMode},
    arcStage: startAge>=16 ? "Belum bermula — pencetus dijadualkan umur 19" : "Belum bermula — kawan rapat belum diperkenalkan",
    scheduled: startAge>=16
      ? [{age:17,id:"spm"},{age:18,id:"laluan"},{age:19,id:"arc19"}]
      : [...(friendPlanMode==="popup"?[{age:friendPlanAge,id:"kawan-pertama"}]:[]),
         {age:17,id:"spm"},{age:18,id:"laluan"},{age:19,id:"arc19"}],
    eventQueue:[],
    seen:[], lastSeen:{}, timeline:[], activitiesUsed:[], slotsLeft:2,
    focusLabels:[], activityNotes:[],
    pending:null, dead:false, deathCause:"", deathCauseShort:"",
    peakNetWorth:startCash,
  };
  /* Draft 2.3: populasi awal ikut peringkat umur (Tier C agregat sahaja) */
  ensureNpcPopulation(g, mulberry32(seed^0x9e3779b9), Infinity);
  ensureWorldState(g); /* Draft 3.0: dunia hidup sejak lahir/mula */
  if (startAge===0) {
    addLog(g,"Kelahiran",birthText,"sistem");
  } else {
    const friendBeatText=introduceFriendByBeat(g,7);
    g.timeline = [
      {age:16,title:"Umur 16 · Tingkatan 4",text:`Sekarang aku Tingkatan 4 di ${state}. SPM tahun depan — aktiviti Belajar tahun ni dan tahun depan memang bantu keputusan. Duit poket ${rm(startCash)}. Mak (${mother.name}) umur ${mother.age}, Ayah (${father.name}) umur ${father.age}. Kawan rapat aku ${friend.name}. Tekan + Umur untuk ke tahun SPM.`,kind:"sistem"},
      {age:13,title:"Masuk Sekolah Menengah",text:`Tingkatan 1. Uniform baharu, sekolah lebih besar. ${friendName.short} masuk sekolah yang sama — lega.`,kind:"tahun"},
      {age:7,title:"Kawan Baharu",text:`Di sekolah rendah, kau berkenalan dengan ${friend.name}. ${friendBeatText.replace(/^Tahun ni kau mula rapat dengan [^—]+— /,"Dari situ korang makin rapat — ")}`,kind:"arc"},
      {age:0,title:"Kelahiran",text:birthText,kind:"sistem"},
    ];
    g.seen = ["kawan-pertama"];
  }
  return g;
}

function livingCost(g:Game):number {
  if (HIGH_COST.includes(g.state)) return 19200;
  if (MID_COST.includes(g.state)) return 14400;
  return 11400;
}

function npcDeathRisk(age:number, isFriend:boolean):number {
  if (age>=103) return 1;
  if (age>=100) return 0.65;
  if (age>=95) return 0.35;
  if (age>=90) return 0.20;
  if (age>=80) return 0.09;
  if (age>=70) return 0.035;
  if (age>=60) return 0.012;
  if (age>=50) return 0.004;
  return isFriend ? 0.0005 : 0.001;
}

function ageNpc(g:Game, p:Person, who:"mother"|"father"|"friend") {
  if (!p.alive) return;
  p.age = g.age + p.ageAtBirth;
  if (p.age>55) p.health = clamp(p.health - (p.age>75?rnd(3,7):rnd(1,3)));
  else p.health = clamp(p.health + rnd(-1,1));
  const risk = npcDeathRisk(p.age, who==="friend") * (p.health<35?1.6:1);
  if (Math.random()<risk) {
    p.deathCause = npcDeathCauseFor(p.age,p.health,null,Math.random);
    p.alive = false; p.deathAge = p.age; p.health = 0;
    if (who==="friend") {
      g.scheduled = g.scheduled.filter(s=>!s.id.startsWith("arc"));
      if (!g.flags.arc_hutang_tamat) g.arcStage = `${p.name} meninggal dunia — arc kawan terhenti, tinggal kenangan`;
      g.eventQueue.push("kematian-kawan");
      addLog(g,`${g.friendShort} meninggal dunia`,`Kawan rapat kau ${p.name} meninggal dunia pada umur ${p.deathAge}, semasa kau berumur ${g.age}. ${p.deathCause}`,"arc");
    } else {
      g.eventQueue.push("kematian-"+who);
      addLog(g,`${who==="mother"?"Mak":"Ayah"} meninggal dunia`,`${who==="mother"?"Mak":"Ayah"} (${p.name}) meninggal dunia pada umur ${p.deathAge}, semasa kau berumur ${g.age}. ${p.deathCause}`,"peristiwa");
    }
  }
}

function ageUp(prev:Game):Game {
  /* transaksi tahunan berkategori direkod dalam ageUpCore (Draft 2.1) */
  return ageUpCore(prev);
}
function ageUpCore(prev:Game):Game {
  const g = clone(prev);
  if (g.pending || g.dead) return g;
  const focus = [...g.focusLabels];
  delete g.flags.ditolak_tahun_ini; /* penolakan permohonan hanya untuk tahun itu */
  g.age += 1;
  g.activitiesUsed = []; g.slotsLeft = 2;
  g.focusLabels = []; g.activityNotes = [];
  /* Draft 3.0: dunia tick setahun (4 musim) sebelum kewangan pemain,
     supaya banjir/ekonomi/polisi benar-benar ubah pendapatan & kos.
     Catch-up selepas app ditutup capped: tick ikut tambah umur sahaja,
     bukan simulasi ribuan tahun semasa loading. */
  const worldNote = tickWorldYear(g);
  const story:string[] = [];
  /* ===== Draft 2.1: lejar kewangan tahun ini — setiap ringgit masuk/keluar
     direkod ikut kategori supaya Ringkasan Tahun Lepas reconcile. ===== */
  const fin = { income:0, incomeLabels:[] as string[], expenses:{} as Record<string,number>,
    debtPaid:0, loanIn:0, assetBuy:0, assetSell:0, cashStart:Math.max(0,g.cash) };
  let finStage = "";
  let finNote = "";
  /* Draft 2.2: kewangan hanya jadi cerita bila peristiwa besar/krisis.
     Ayat rutin gaji/belanja/hutang TIDAK masuk log — panel Aset sahaja. */
  let bigFinanceNote = "";
  let importantNote = "";
  const finIncome = (amount:number, label:string) => {
    amount = Math.round(amount); if (amount<=0) return 0;
    g.cash += amount; fin.income += amount;
    if (!fin.incomeLabels.includes(label)) fin.incomeLabels.push(label);
    return amount;
  };
  const finLoan = (amount:number) => { /* pinjaman masuk tunai (cth elaun PTPTN) */
    amount = Math.round(amount); if (amount<=0) return 0;
    g.cash += amount; fin.loanIn += amount; return amount;
  };
  /* Belanja ikut pecahan: tunai dahulu, kekurangan jadi hutang keluarga
     dalam had (jika dibenarkan), selebihnya belanja dipotong. Baki Bank
     tidak sesekali negatif dan hanya belanja yang benar-benar dibayar direkod. */
  const finSpend = (parts:Record<string,number>, allowDebt=true) => {
    const wanted = Math.round(Object.values(parts).reduce((a,b)=>a+b,0));
    if (wanted<=0) return {debtAdded:0, unpaid:0, paid:0};
    const fromCash = Math.min(Math.max(0,g.cash), wanted);
    g.cash -= fromCash;
    let rest = wanted - fromCash;
    let debtAdded = 0;
    if (rest>0 && allowDebt) {
      const room = Math.max(0, DEBT_FAMILY_CAP - (g.debtFamily||0));
      debtAdded = Math.min(rest, room);
      g.debtFamily = (g.debtFamily||0) + debtAdded;
      fin.loanIn += debtAdded;
      rest -= debtAdded;
    }
    const paid = wanted - rest;
    if (paid>0) {
      let allocated = 0;
      const keys = Object.keys(parts).filter(k=>parts[k]>0);
      keys.forEach((k,i)=>{
        const v = i===keys.length-1 ? paid-allocated
          : Math.round(parts[k]/wanted*paid);
        allocated += v;
        if (v>0) fin.expenses[k] = (fin.expenses[k]||0) + v;
      });
    }
    g.cash = Math.max(0,g.cash);
    return {debtAdded, unpaid:rest, paid};
  };
  const finDebtPaid = (amount:number) => {
    amount = Math.min(Math.round(amount), Math.max(0,g.cash));
    if (amount<=0) return 0;
    g.cash -= amount; fin.debtPaid += amount; return amount;
  };
  /* Pecahan belanja asas dewasa daripada jumlah keseluruhan. */
  const livingParts = (total:number, opts:{withParents?:boolean; ownHouse?:boolean;
      retired?:boolean; student?:boolean}={}):Record<string,number> => {
    const p = opts.withParents
      ? {"Rumah / sewa":0.30,"Makan":0.20,"Transport":0.20,"Bil dan telefon":0.10,"Kesihatan":0.05,"Gaya hidup":0.15}
      : opts.student
      ? {"Rumah / sewa":0.25,"Makan":0.34,"Transport":0.10,"Bil dan telefon":0.07,"Pendidikan":0.16,"Gaya hidup":0.08}
      : opts.retired
      ? {"Rumah / sewa":opts.ownHouse?0.12:0.30,"Makan":0.32,"Transport":0.10,"Bil dan telefon":0.08,"Kesihatan":0.14,"Gaya hidup":0.06}
      : {"Rumah / sewa":opts.ownHouse?0.14:0.36,"Makan":0.30,"Transport":0.12,"Bil dan telefon":0.07,"Kesihatan":0.04,"Gaya hidup":0.11};
    const out:Record<string,number> = {};
    for (const k of Object.keys(p)) out[k] = Math.round(total*(p as any)[k]);
    return out;
  };

  ageNpc(g,g.mother,"mother");
  ageNpc(g,g.father,"father");
  if (g.friendMet) ageNpc(g,g.friend,"friend");
  else g.friend.age = g.age;
  /* bonding bayi–ibu bapa berubah automatik dan perlahan, bukan pilihan bayi */
  if (g.age<=2) {
    if (g.mother.alive) g.mother.closeness = clamp(g.mother.closeness+1);
    if (g.father.alive) g.father.closeness = clamp(g.father.closeness+1);
  }

  // natural drift
  if (g.age>50) g.stats.kesihatan = clamp(g.stats.kesihatan - Math.max(1, Math.round((g.age-50)*0.18)) + rnd(-1,1));
  else if (g.age>35) g.stats.kesihatan = clamp(g.stats.kesihatan + rnd(-2,1));
  else g.stats.kesihatan = clamp(g.stats.kesihatan + rnd(-1,2));
  g.stats.kebahagiaan = clamp(g.stats.kebahagiaan + (g.stats.kebahagiaan>62?-1:g.stats.kebahagiaan<45?2:rnd(-2,2)));
  g.stats.penampilan = clamp(g.stats.penampilan + (g.age>45?-1:rnd(-1,1)));
  if (g.mother.alive) g.mother.closeness = clamp(g.mother.closeness + rnd(-2,1));
  if (g.father.alive) g.father.closeness = clamp(g.father.closeness + rnd(-2,1));
  if (g.friendMet && g.friend.alive) g.friend.closeness = clamp(g.friend.closeness + rnd(-2,1));

  if (g.age<=17) g.status = schoolStatus(g.age);

  // retirement at 60 — tangguh jika masih belajar, jangan potong pengajian
  if (g.age>=60 && !g.retired && !g.studying) {
    g.retired = true;
    if (g.job) { g.lastJob = g.job.title; g.job = null; }
    g.status = "Bersara";
    g.eventQueue.push("pencen");
  }

  if (g.age>=7 && g.age<=12) {
    /* Ibu bapa/penjaga tanggung makan, rumah, sekolah dan transport.
       Duit poket hanya belanja peribadi kecil + simpan dalam tabung:
       belanja tidak habiskan hampir semua poket setiap tahun. */
    finStage = "kanak";
    const pocket = g.family==="B40"?420:g.family==="M40"?840:1680;
    finIncome(pocket, aliveParent(g)?"Duit poket ibu bapa":"Duit poket penjaga / keluarga");
    const spend = Math.round(pocket*(0.52+Math.random()*0.16));
    finSpend({"Jajan kantin":Math.round(spend*0.55),
      "Mainan / alat tulis":Math.round(spend*0.30),
      "Lain-lain kecil":spend-Math.round(spend*0.85)}, false);
    if (g.cash>1800) finSpend({"Mainan / alat tulis":Math.round((g.cash-1800)*0.25)}, false);
    g.status = schoolStatus(g.age);
  } else if (g.age>=13 && g.age<=17) {
    /* Tinggal dengan keluarga: asas hidup ibu bapa/penjaga tanggung.
       Duit poket/sambilan kecil untuk jajan, topup, pakaian kecil,
       hiburan dengan kawan — dan sebahagian disimpan. */
    finStage = "remaja";
    const pocket = g.family==="B40"?1080:g.family==="M40"?1920:3840;
    finIncome(pocket, aliveParent(g)?"Duit poket ibu bapa":"Duit poket penjaga / keluarga");
    if (g.age>=16 && Math.random()<0.5) finIncome(rnd(400,1000), "Kerja sambilan kecil");
    const spend = Math.round(fin.income*(0.62+Math.random()*0.14));
    finSpend({"Jajan kantin":Math.round(spend*0.34),
      "Topup / telefon":Math.round(spend*0.18),
      "Keluar dengan kawan / hiburan":Math.round(spend*0.28),
      "Pakaian kecil / barang sendiri":spend-Math.round(spend*0.80)}, false);
    if (g.cash>4500) finSpend({"Keluar dengan kawan / hiburan":Math.round((g.cash-4500)*0.25)}, false);
    g.status = schoolStatus(g.age);
  } else if (g.studying) {
    finStage = "pelajar";
    const st = g.studying;
    g.unemployedYears = 0;
    st.yearsLeft -= 1;
    /* Belanja sara hidup pelajar setahun: sewa bilik/asrama, makan, transport,
       buku/yuran, internet dan keperluan — ditolak setiap tahun. */
    const budget = st.path==="ijazah"||st.path==="pascasiswazah" ? 13200
      : st.path==="diploma" ? 9600 : st.path==="tvet" ? 9000 : 7800;
    if (st.funding==="ptptn" && st.yearlyLoan>0) {
      g.ptptn += st.yearlyLoan; g.tookPtptn = true;
      finLoan(st.yearlyLoan); /* pinjaman PTPTN masuk, yuran+sara hidup keluar */
      finIncome(1200, "Kerja sambilan pelajar");
    } else if (st.funding==="sendiri") {
      finIncome(8400, "Kerja sambilan pelajar");
    } else if (st.funding==="keluarga") {
      finIncome(budget-600, "Elaun keluarga / biasiswa");
      finIncome(1200, "Kerja sambilan pelajar");
    } else {
      finIncome(budget-600, "Sokongan keluarga / pengajian");
      finIncome(600, "Kerja sambilan pelajar");
    }
    const r = finSpend(livingParts(budget,{student:true}));
    if (r.debtAdded>0 && (g.debtFamily||0)>=4500)
      bigFinanceNote = "Tahun ni belanja belajar sampai kena minta tolong keluarga lebih daripada biasa. Kau rasa segan, tapi juga rasa dijaga — dan kau janji dalam hati nak balas jasa ni nanti.";
    g.stats.kepintaran = clamp(g.stats.kepintaran + rnd(1,3));
    if (st.yearsLeft<=0) {
      const path = st.path;
      g.studying = null;
      if (path==="ulang_spm") { g.status="Menunggu keputusan ulang SPM"; g.eventQueue.push("spm-ulang"); }
      else if (path==="matrikulasi" || path==="stpm") {
        const passScore = g.stats.kepintaran*0.6 + g.stats.disiplin*0.4 + g.studyBoost*3;
        g.studyBoost = 0;
        if (passScore>=45) { g.status=`Lulus ${st.label}`; g.eventQueue.push("sambung-ijazah"); }
        else { g.status=`${st.label} tidak lepas`; g.eventQueue.push("stpm-gagal"); }
      } else {
        g.qualification = path==="pascasiswazah"?"Pascasiswazah":path==="ijazah"?"Ijazah":path==="diploma"?"Diploma":path==="tvet"?"Sijil Kemahiran":"Sijil Kemahiran Asas";
        g.status = `Graduan ${g.qualification}`;
        g.eventQueue.push("graduasi");
      }
    } else {
      g.status = `Pelajar ${st.label} · ${st.yearsLeft} tahun lagi`;
    }
  } else if (g.retired) {
    finStage = "pencen";
    const withdraw = Math.min(g.kwsp, 12000);
    g.kwsp -= withdraw;
    finIncome(withdraw, "Pengeluaran KWSP");
    if (adultLivingChildren(g).length>0) finIncome(2400, "Sokongan anak / keluarga");
    else if (aliveParent(g)) finIncome(1200, "Sokongan keluarga");
    const cost = Math.round(rentCost(g)*0.6);
    /* belanja asas, kesihatan dan rumah ditolak; kekurangan dipotong,
       bukan ditambah hutang tanpa sebab */
    const r = finSpend(livingParts(cost,{retired:true,ownHouse:!!g.flags.ada_rumah}), false);
    void r;
    if (g.age===60) bigFinanceNote = "Tahun ni rentak hidup berubah: tiada lagi pagi tergesa-gesa ke tempat kerja. Mula-mula rasa pelik, lepas tu kau sedar masa sekarang milik kau sendiri.";
    g.status = "Bersara";
  } else if (g.job) {
    finStage = "kerja";
    g.unemployedYears = 0;
    g.job = {...g.job, salary: Math.round(g.job.salary*1.03), yearsExp: g.job.yearsExp+1};
    const salary = g.job.salary;
    const withParents = !!aliveParent(g) && g.age<=25;
    const cost = withParents ? 12000 : rentCost(g);
    const kwspIn = g.job.formal ? Math.round(salary*0.24) : 0;
    if (g.job.formal) g.everFormal = true;
    const ptptnDue = (g.ptptn>0 && g.tookPtptn) ? Math.min(g.ptptn, Math.max(1200, Math.round(salary*0.04))) : 0;
    g.kwsp += kwspIn;
    const tax = salary>ECON.cukaiAmbang ? Math.round((salary-ECON.cukaiAmbang)*ECON.cukaiKadar) : 0;
    const spouse = g.spouseId ? g.npcs?.find(n=>n.id===g.spouseId) : null;
    /* pendapatan pasangan (gaji bulanan NPC × 12) masuk isi rumah —
       dan belanja pasangan/anak di bawah keluar semula */
    const spouseContrib = spouseContribution(spouse);
    finIncome(Math.round(salary*worldIncomeMult(g)), "Gaji");
    if (spouseContrib>0) finIncome(spouseContrib, "Pendapatan pasangan");
    const kwspPekerja = g.job.formal ? Math.round(salary*ECON.kwspPekerja) : 0;
    if (kwspPekerja+tax>0) finSpend({"KWSP & cukai":kwspPekerja+tax}, false);
    const childCost = Math.min(dependentChildren(g).length,5)*3300;
    const familyCost = (spouse?.alive&&spouse.marital==="Berkahwin"?4800:0) + childCost;
    const parts = livingParts(cost,{withParents,ownHouse:!!g.flags.ada_rumah});
    if (familyCost>0) parts["Keluarga / anak"] = familyCost;
    if (g.flags.ada_kereta) parts["Transport"] += 2400;
    const r = finSpend(parts);
    const ptptnPay = finDebtPaid(ptptnDue);
    g.ptptn -= ptptnPay;
    /* gaya hidup hanya daripada lebihan selepas belanja asas + buffer */
    const surplus = g.cash - ECON.bufferTunai;
    if (surplus>4000){ finSpend({"Gaya hidup":Math.round(surplus*0.18)}, false);
      g.stats.kebahagiaan=clamp(g.stats.kebahagiaan+2); }
    const repaidDue = (g.debtFamily||0)>0 ? Math.min(g.debtFamily, Math.max(0,g.cash-1500), 3600) : 0;
    const repaid = finDebtPaid(repaidDue);
    if (repaid>0) g.debtFamily -= repaid;
    if (ptptnPay>0 && g.ptptn<=0)
      bigFinanceNote = "Hutang belajar yang lama kau tanggung akhirnya selesai tahun ni. Bukan jumlahnya yang kau ingat, tapi rasa ringan bila fikir masa depan tanpa beban lama tu.";
    else if (repaid>0 && g.debtFamily<=0)
      bigFinanceNote = "Tahun ni kau akhirnya langsai hutang dengan keluarga. Masa serahkan bayaran terakhir, rasa segan bertahun-tahun tu bertukar jadi lega.";
    else if (r.debtAdded>0 && (g.debtFamily||0)>=4500)
      bigFinanceNote = "Tahun ni hidup terasa sempit sampai kena minta tolong keluarga lagi. Kau tak suka rasa bergantung tu, dan benda tu buat kau fikir panjang pasal hala tuju hidup.";
    g.status = g.job.title;
  } else if (g.age>=18) {
    /* Dewasa tiada kerja tetap: gig lalai + sokongan keluarga terhad +
       peluang tawaran kerja. Tiada overdraft bank tanpa had. */
    finStage = "gig";
    g.unemployedYears += 1;
    const withParents = !!aliveParent(g); /* menganggur: balik tinggal dengan keluarga */
    const monthly = gigMonthly(g);
    const gigYear = monthly*12;
    g.flags.gig_terakhir = monthly;
    finIncome(gigYear, "Pendapatan gig / sambilan");
    const spouseU = g.spouseId ? g.npcs?.find(n=>n.id===g.spouseId) : null;
    const spouseContribU = spouseContribution(spouseU);
    if (spouseContribU>0) finIncome(spouseContribU, "Pendapatan pasangan");
    const expense = withParents ? 6000 : Math.round(rentCost(g)*0.65);
    const familyCostU = (spouseU?.alive&&spouseU.marital==="Berkahwin"?3600:0)
      + Math.min(dependentChildren(g).length,5)*3300;
    /* urutan kekurangan: tunai → sokongan keluarga kecil → hutang keluarga
       dalam had RM5,000 → belanja dipotong */
    let familyCover = 0;
    const shortfallAfterCash = (expense+familyCostU) - Math.min(g.cash, expense+familyCostU);
    if (shortfallAfterCash>0 && withParents) {
      familyCover = Math.min(shortfallAfterCash, 3000);
      finIncome(familyCover, "Sokongan keluarga");
    }
    const partsU = livingParts(expense,{withParents,ownHouse:!!g.flags.ada_rumah});
    if (familyCostU>0) partsU["Keluarga / anak"] = familyCostU;
    const spendU = finSpend(partsU);
    const debtAdded = spendU.debtAdded;
    const shortfall = spendU.unpaid;
    const repaidDueU = (g.debtFamily||0)>0 ? Math.min(g.debtFamily, Math.max(0,g.cash-1500), 2400) : 0;
    const repaid = finDebtPaid(repaidDueU);
    if (repaid>0) g.debtFamily -= repaid;
    void familyCover;
    if (shortfall>0 || (debtAdded>0 && (g.debtFamily||0)>=4500))
      bigFinanceNote = "Tahun ni memang tahun sempit — sampai keluarga pun dah tak mampu tampung lebih. Kau duduk lama fikir apa yang perlu berubah, bukan sekadar bertahan bulan ke bulan.";
    else if (repaid>0 && g.debtFamily<=0)
      bigFinanceNote = "Tahun ni kau akhirnya langsai hutang dengan keluarga. Rasa lega tu lebih besar daripada apa-apa angka dalam akaun.";
    g.status = "Kerja sambilan / gig";
    /* Laluan kerja: aktif cari > pasif gig > rehat. Selepas 2 tahun,
       tawaran kerja apa saja jadi jauh lebih mungkin. */
    const active = g.financeMode==="cari";
    const chance = active ? jobOfferChance(g)
      : g.financeMode==="rehat" ? 0.05
      : g.unemployedYears>=2 ? 0.35 : jobOfferChance(g)*0.25;
    if (Math.random()<chance && !g.eventQueue.includes("tawaran-kerja")) {
      const job = g.unemployedYears>=2 ? assignAnyJob(g) : assignJob(g.qualification, g.state, g.spm?.category);
      g.flags.tawaran_kerja_jawatan = job.title;
      g.flags.tawaran_kerja_gaji = job.salary;
      g.eventQueue.push("tawaran-kerja");
    } else if (g.unemployedYears===3 && aliveParent(g) && !g.flags.tekanan_keluarga) {
      g.flags.tekanan_keluarga = true;
      g.eventQueue.push("tekanan-keluarga");
    }
  }
  g.cash = Math.max(0, g.cash);

  /* Draft 2.0: dunia NPC bergerak sendiri setiap tahun (Tier A/B/C) */
  if (!g.npcs) { g.npcs=[]; g.npcCounters={interactions:0,conflicts:0,moves:0,births:0,deaths:0}; }
  const npcNotes = tickWorldNpcs(g);
  importantNote = npcNotes[0]||"";
  if (!importantNote && g.age>=5 && Math.random()<0.16)
    importantNote = festivalNote(g)||"";
  /* pasangan meninggal / cerai dikesan daripada NPC pasangan */
  if (g.spouseId){
    const sp=g.npcs.find(n=>n.id===g.spouseId);
    if (sp && !sp.alive){ g.spouseId=null; importantNote=`Pasangan kau, ${firstNameOf(sp.name)}, meninggal dunia tahun ni.${sp.deathCause?` ${sp.deathCause}`:""} Rumah terasa sunyi lain macam.`; }
  }
  /* peluang pasangan & anak melalui barisan peristiwa (tidak menimpa peristiwa lain) */
  if (!g.spouseId && g.age>=23 && g.age<=40 && !g.studying && Math.random()<0.30
      && !g.eventQueue.includes("pasangan") && Number(g.flags.pasangan_tolak_tahun||0)<g.age-1)
    g.eventQueue.push("pasangan");
  const spouseNpc = g.spouseId ? g.npcs.find(n=>n.id===g.spouseId) : null;
  if (spouseNpc && spouseNpc.marital==="Berkahwin" && g.age>=24 && g.age<=41
      && spouseNpc.age>=21 && spouseNpc.age<=42 && livingChildren(g).length<5 && Math.random()<0.34
      && !g.eventQueue.includes("anak") && Number(g.flags.anak_tangguh_tahun||0)<g.age-1)
    g.eventQueue.push("anak");
  /* bisnes & pelaburan pemain: pulangan tidak dijamin */
  if (g.flags.ada_bisnes && g.age<ECON.umurPencen){
    const profit=Math.round(rNormal(Math.random,7000,11000)*worldIncomeMult(g)
      *(0.85+(g.worldState?.economy.businessHealth||50)/330));
    if (profit>=0) finIncome(profit,"Untung perniagaan");
    else finSpend({"Perniagaan":-profit});
    if (profit>=15000) bigFinanceNote = "Perniagaan kau menjadi besar tahun ni — pelanggan makin ramai dan orang mula kenal nama kedai kau. Kau bangga, tapi juga takut nak kekalkan momentum ni.";
    else if (profit<=-15000) bigFinanceNote = "Perniagaan kau jatuh teruk tahun ni. Ada malam kau duduk dalam kedai yang dah tutup, fikir sama ada nak teruskan atau lepaskan.";
  }
  if (Number(g.flags.pelaburan||0)>0){
    const gain=Math.round(Number(g.flags.pelaburan)*(Math.random()*0.22-0.07));
    const income=applyInvestmentResult(g,gain); /* rugi kurangkan pokok */
    if (income>0) finIncome(income,"Pulangan pelaburan");
    /* pulangan pelaburan rutin: panel Aset sahaja, bukan cerita */
  }
  /* bankrap: hutang keluarga di had + tunai kosong berpanjangan → penstrukturan */
  if ((g.debtFamily||0)>=DEBT_FAMILY_CAP && g.cash<=0 && g.age>=18 && !g.flags.bankrap){
    g.flags.bankrap=true; g.debtFamily=Math.round(g.debtFamily/2);
    g.stats.reputasi=clamp(g.stats.reputasi-10); g.stats.kebahagiaan=clamp(g.stats.kebahagiaan-6);
    bigFinanceNote = "Tahun ni kau terpaksa akui hutang dah tak tertanggung dan isytihar muflis. Malu dan lega datang sekali — sekurang-kurangnya sekarang kau boleh mula semula dengan mata terbuka.";
  }

  /* Draft 3.0: kos haiwan peliharaan dewasa masuk lejar (reconcile kekal);
     kanak-kanak ditanggung keluarga. Subsidi dunia ringankan kos. */
  if (g.age>=18){
    const pets=(g.worldState?.entities||[]).filter(e=>e.alive&&e.owner==="player");
    if (pets.length){
      const perPet=Math.round(750*(1-(g.worldState.politics.subsidy||50)/400));
      finSpend({"Haiwan peliharaan":perPet*pets.length}, false);
    }
  }
  /* ===== Draft 2.1: simpan Ringkasan Tahun Lepas + ayat log sepadan angka ===== */
  if (g.age>=7) {
    const totalExpenses = Object.values(fin.expenses).reduce((a,b)=>a+b,0);
    const cashEnd = Math.max(0,g.cash);
    const cashChange = cashEnd - fin.cashStart;
    if (finStage==="kanak")
      finNote = `${aliveParent(g)?"Mak/Ayah":"Penjaga/keluarga"} tanggung makan, sekolah dan transport. Duit poket ${rm(fin.income)} masuk tahun ni untuk jajan kantin dan mainan/alat tulis kecil (${rm(totalExpenses)}), selebihnya kau simpan dalam tabung. Baki tabung sekarang ${rm(cashEnd)}.`;
    else if (finStage==="remaja")
      finNote = `${aliveParent(g)?"Mak/Ayah":"Penjaga/keluarga"} tanggung makan dan tempat tinggal. Duit poket untuk jajan, topup, pakaian kecil dan keluar dengan kawan — belanja ${rm(totalExpenses)} daripada ${rm(fin.income)} yang masuk, sebahagian lagi kau simpan. Baki sekarang ${rm(cashEnd)}.`;
    else if (finStage==="pelajar")
      finNote = cashChange<0
        ? `Elaun cukup-cukup untuk makan dan sewa bilik, tapi hujung semester duit memang ketat — belanja ${rm(totalExpenses)} tahun ni${fin.loanIn>0&&g.tookPtptn?", sebahagiannya pinjaman PTPTN":""}.`
        : `Elaun cukup untuk makan, sewa bilik, transport dan buku — belanja ${rm(totalExpenses)}, masih dapat simpan ${rm(Math.max(0,cashChange))}.`;
    else if (finStage==="kerja")
      finNote = fin.loanIn>0
        ? `Gaji masuk tiap bulan, tapi sewa, makan dan transport makan sebahagian besar. Belanja ${rm(totalExpenses)} tahun ni, hutang dengan keluarga naik ${rm(fin.loanIn)}.`
        : aliveParent(g)&&g.age<=25
        ? `Kau bagi duit dapur dan bayar transport sendiri. Belanja ${rm(totalExpenses)} masih terkawal sebab tinggal dengan mak ayah — tahun ni kau simpan ${rm(Math.max(0,cashChange))}.`
        : `Gaji masuk tiap bulan, tapi sewa, makan dan transport makan sebahagian besar. Tahun ni kau simpan ${rm(Math.max(0,cashChange))} selepas belanja ${rm(totalExpenses)}.`;
    else if (finStage==="gig")
      finNote = fin.loanIn>0
        ? `Belanja tahun ni (${rm(totalExpenses)}) lebih daripada pendapatan gig. Hutang dengan keluarga naik ${rm(fin.loanIn)}.`
        : `Pendapatan gig ${rm(fin.income)} cukup tampung belanja ${rm(totalExpenses)} tahun ni${cashChange>0?`, siap simpan ${rm(cashChange)}`:""}.`;
    else if (finStage==="pencen")
      finNote = `Belanja pencen tahun ni ${rm(totalExpenses)} — rumah, makan dan kesihatan yang paling besar. Baki tunai sekarang ${rm(cashEnd)}.`;
    /* Draft 2.2: finNote kekal dalam panel Aset (Ringkasan Tahun Lepas)
       sahaja — TIDAK lagi ditambah sebagai ayat log tahunan. */
    g.lastFinanceSummary = {
      age:g.age, income:fin.income, incomeLabel:fin.incomeLabels.join(" + ")||"—",
      expenses:fin.expenses, totalExpenses, debtPaid:fin.debtPaid, loanIn:fin.loanIn,
      assetBuy:fin.assetBuy, assetSell:fin.assetSell,
      cashChange, cashStart:fin.cashStart, cashEnd, note:finNote,
    };
    /* transaksi tahunan berkategori untuk reconciliation */
    if (fin.income>0) recordTx(g,`Pendapatan umur ${g.age} (${fin.incomeLabels.join(" + ")})`,fin.income,"Pendapatan");
    for (const [cat,amt] of Object.entries(fin.expenses))
      if (amt>0) recordTx(g,`Belanja ${cat.toLowerCase()} umur ${g.age}`,-amt,cat);
    if (fin.debtPaid>0) recordTx(g,`Bayar hutang umur ${g.age}`,-fin.debtPaid,"Bayar hutang");
    if (fin.loanIn>0) recordTx(g,`Pinjaman masuk umur ${g.age}`,fin.loanIn,"Pinjaman");
  }

  /* kematian pemain: punca ditentukan sekali ikut umur/konteks dan
     disimpan — usia tua/penyakit dominan, mati mengejut/kemalangan
     minoriti kecil berkonteks (rider, kerja berisiko, air, banjir) */
  updatePeakNetWorth(g);
  if (g.stats.kesihatan<=0)
    return finalizePlayerDeath(g,pickIllnessDeathCause(g,Math.random));
  if (g.age>=103)
    return finalizePlayerDeath(g,{kind:"tenang",short:"Meninggal dengan tenang",
      long:"Meninggal dunia dengan tenang pada usia yang sangat lanjut."});
  const sudden = pickAnnualSuddenDeath(g,Math.random);
  if (sudden) return finalizePlayerDeath(g,sudden);
  if (g.age>60) {
    const risk = Math.pow((g.age-60)/40,2) * (g.stats.kesihatan<40?0.55:0.2);
    if (Math.random()<risk)
      return finalizePlayerDeath(g,pickIllnessDeathCause(g,Math.random));
  }

  void focus; void story;
  /* Draft 2.2: pengarah cerita pilih satu beat utama tahun ni.
     Peralihan besar (sekolah, SPM, graduasi, pencen, kematian) tetap
     datang melalui popup/barisan peristiwa, bukan laporan sistem. */
  /* kawan pertama melalui beat tahunan — tiada popup soalan */
  const friendBeatNote = (!g.friendMet && g.age>=7 && g.age<=9
    && g.flags.kawan_rancang_cara==="beat"
    && g.age>=Number(g.flags.kawan_rancang_umur||7))
    ? introduceFriendByBeat(g) : "";
  writeAnnualBeat(g, bigFinanceNote,
    [friendBeatNote,worldNote,importantNote].filter(Boolean)
      .map(n=>annualNoteForAge(g.age,n as string)).find(Boolean)||"");

  // mandatory / queued first — sequential, never overwritten
  if (popNextPending(g)) return g;

  // parent sick: alive, 60+, once each — director may queue it
  const sick = sickParentEvent(g);
  if (sick && Math.random()<0.35) {
    g.pending = normalizePending(g, sick);
    if (!g.seen.includes(sick.id)) g.seen.push(sick.id);
    return g;
  }

  /* Draft 2.2: popup rotate kategori; peristiwa duit cooldown ≥4 tahun
     kecuali krisis kewangan sebenar (hutang keluarga hampir had). */
  const MONEY_EVENT_IDS = new Set(["skim-pelaburan","sewa-naik","deposit-rumah","telefon-rosak",
    "tolong-ibu-bapa-duit","kursus-naik","sambilan-cuti"]);
  const financeCrisis = (g.debtFamily||0)>=4000;
  const moneyCooldown = g.lastFinanceEventAge!==null && g.lastFinanceEventAge!==undefined
    && g.age-g.lastFinanceEventAge<4 && !financeCrisis;
  const recentEventCats = g.recentEventCategories||[];
  const eligible = eligibleEvents(g).filter(e=>!(moneyCooldown&&MONEY_EVENT_IDS.has(e.id)));
  const chance = g.age<7 ? 0 : 0.72;
  if (eligible.length && Math.random()<chance) {
    /* pemberat: kategori popup baru-baru ini & peristiwa duit diturunkan */
    const weighted = eligible.map(e=>{
      let w = 1;
      if (recentEventCats[recentEventCats.length-1]===e.cat) w*=0.15;
      if (recentEventCats.slice(-3).filter(c=>c===e.cat).length>=2) w*=0.3;
      if (MONEY_EVENT_IDS.has(e.id)) w*=0.35;
      if (["Komuniti","Alam","Ingatan","Budaya","Persahabatan","Anak","Cinta"].includes(e.cat)) w*=1.6;
      return {e,w};
    });
    let roll = Math.random()*weighted.reduce((s,x)=>s+x.w,0);
    let def = weighted[weighted.length-1].e;
    for (const x of weighted){ roll-=x.w; if (roll<=0){ def=x.e; break; } }
    let choices:Choice[] = def.choices.map(c=>({label:fill(c.label,g), sub:c.sub, outcome:fill(c.outcome,g), eff:JSON.parse(JSON.stringify(c.eff))}));
    if (!g.friend.alive||!g.friendMet) choices = choices.filter(c=>!c.label.includes(g.friend.name)&&!c.label.includes(g.friendShort));
    if (def.id==="interview" && !g.job) {
      const job = assignJob(g.qualification, g.state, g.spm?.category);
      choices[0] = {...choices[0],
        outcome:`Interview berjalan lancar — kau diterima sebagai ${job.title}. Rasa lega dan bangga tu susah nak cerita; ini kerja tetap pertama yang kau usahakan sendiri.`,
        eff:{...choices[0].eff, job, status:job.title}};
    }
    if (def.id==="interview" && g.job) {
      choices[0] = {...choices[0], eff:{...choices[0].eff, salaryMult:1.08},
        outcome:"Interview berjalan lancar dan tempat baharu nampak lebih sesuai dengan hidup kau sekarang. Kau terima dan mula bab baharu."};
    }
    if (choices.length) {
      /* lesen: teks/pilihan dijana semula ikut umur & duit semasa */
      g.pending = normalizePending(g, (def.id==="lesen-motor"||def.id==="lesen-kereta")
        ? licenseEvent(g,def.id as LicenseKind)
        : { id:def.id, category:def.cat, title:fill(def.title,g), text:fill(def.text,g), choices });
      if (!g.seen.includes(def.id)) g.seen.push(def.id);
      g.lastSeen[def.id]=g.age;
      g.recentEventCategories = [...recentEventCats, def.cat].slice(-8);
      if (MONEY_EVENT_IDS.has(def.id)) g.lastFinanceEventAge = g.age;
      return g;
    }
  }
  /* Tiada peristiwa tahun ini: entri tahun di atas sudah cukup — jangan tambah pengisi. */
  return g;
}

function choiceLockReason(g:Game, c:Choice):string|null {
  if (c.locked) return c.locked;
  if (c.eff.cash && c.eff.cash<0 && g.cash + c.eff.cash < 0)
    return `tunai tidak cukup: perlu ${rm(-c.eff.cash)}, tunai ${rm(g.cash)}`;
  return null;
}
/* Pilihan tidak layak / tidak mampu ditapis keluar sebelum render.
   Setiap popup wajib ada sekurang-kurangnya 2 pilihan terbuka, 1 percuma. */
function normalizePending(g:Game, ev:PendingEvent):PendingEvent {
  const open = ev.choices.filter(c=>!choiceLockReason(g,c));
  const hasFree = open.some(c=>!(c.eff.cash&&c.eff.cash<0));
  if (!hasFree) open.push({label:"Teruskan hidup seperti biasa",
    outcome:"Kau teruskan hidup seperti biasa tahun ini.",eff:{stats:{disiplin:1}}});
  if (open.length<2) open.push({label:"Minta nasihat orang terdekat",
    outcome:"Kau minta nasihat orang terdekat dan fikir masak-masak sebelum buat keputusan besar.",
    eff:{stats:{kepintaran:1,kebahagiaan:1}}});
  /* popup dunia: maksimum 4 pilihan, tetapi pilihan percuma tidak
     boleh terbuang oleh pemotongan; minimum 2 terbuka kekal. */
  if (ev.category==="Dunia" && open.length>4){
    const kept=open.slice(0,4);
    const isFree=(c:Choice)=>!(c.eff.cash&&c.eff.cash<0);
    if (!kept.some(isFree)){
      const free=open.slice(4).find(isFree);
      if (free) kept[3]=free;
      else kept[3]={label:"Teruskan hidup seperti biasa",
        outcome:"Kau teruskan hidup seperti biasa tahun ini.",eff:{stats:{disiplin:1}}};
    }
    return {...ev, choices:kept};
  }
  return {...ev, choices:open};
}

function choose(prev:Game, idx:number):Game {
  const before=prev.cash; const g=chooseCore(prev,idx);
  if (g!==prev) recordTx(g,`Pilihan peristiwa umur ${g.age}`,g.cash-before);
  return g;
}
function chooseCore(prev:Game, idx:number):Game {
  const g = clone(prev);
  if (!g.pending) return g;
  const ev = g.pending;
  const choice = ev.choices[idx];
  if (!choice || choiceLockReason(g,choice)) return prev;
  g.pending = null;
  applyEffects(g, choice.eff);
  const kind = ev.id.startsWith("arc")||ev.id==="kawan-pertama"||ev.id==="kematian-kawan" ? "arc" : "peristiwa";
  if (ev.id==="pilihan-raya-dunia"){
    /* satu ayat keputusan sahaja dalam log */
    const vote=String(choice.eff.flags?.undi_terakhir||"tidak_mengundi");
    addLog(g,ev.title,resolvePlayerElection(g,vote),kind);
  } else {
    addLog(g,`${ev.title} — kau pilih: ${choice.label}`,choice.outcome,kind);
  }
  if (g.stats.kesihatan<=0 && !g.dead) {
    /* punca sepadan kejadian/pilihan yang menjatuhkan kesihatan —
       kemalangan hanya jika kejadian itu sendiri kemalangan */
    return finalizePlayerDeath(g,pickIllnessDeathCause(g,Math.random,
      `${ev.title} ${ev.text} ${choice.label} ${choice.outcome}`));
  }
  updatePeakNetWorth(g);
  if (choice.eff.chain) {
    const next = specialEvent(choice.eff.chain, g);
    if (next) {
      g.pending = normalizePending(g, next);
      if (!g.seen.includes(next.id)) g.seen.push(next.id);
      return g;
    }
  }
  // resolve any other important event due this same year, one by one
  popNextPending(g);
  return g;
}

/* ===== Saat Terakhir: kad kematian identiti HidupKuMY =====
   Penanda versi reka bentuk — flag kad versi sebelum ini (v4 kad
   ungu template contoh; v3 gambar roh; v2 merpati) tidak menghalang
   kad baharu keluar sekali pada muatan pertama versi ini untuk
   simpanan yang wataknya sudah meninggal. Penanda hanya ditulis
   bila pengguna sendiri tutup kad atau tekan butang dalam kad;
   lepas tu muat semula tidak paksa lagi. */
const DEATH_CARD_FLAG = "saat_terakhir_hidupku_dilihat_v5";

/* ===== Punca kematian: ditentukan SEKALI masa meninggal, disimpan
   (deathCause ayat penuh + deathCauseShort label kad), dan ayat yang
   sama dipakai kad, log terakhir dan Ringkasan. Render tidak pernah
   rawak semula. Kebarangkalian ikut umur dan konteks hidup sebenar:
   usia tua/penyakit dominan; mati mengejut dan kemalangan minoriti
   kecil yang berpunca daripada kerja, kenderaan, air atau banjir
   yang memang ada dalam hidup watak. Diagnosis spesifik (kanser,
   buah pinggang, komplikasi kencing manis) hanya jika penyakit itu
   memang pernah direkod dalam log/flag watak sendiri. */
type DeathCausePick = {kind:string; short:string; long:string};
function humanDeathCauseForAge(age:number):string {
  if (age>=85) return "Kesihatannya makin merosot pada usia yang sangat lanjut, dan tahun ni badannya akhirnya tak mampu bertahan lagi.";
  if (age>=65) return "Kesihatannya makin merosot pada usia tua, dan tahun ni badannya akhirnya tak mampu bertahan lagi.";
  if (age>=50) return "Kesihatannya merosot teruk sejak kebelakangan ni, dan tahun ni badannya akhirnya tak mampu bertahan lagi.";
  if (age>=18) return "Kesihatannya jatuh mendadak tahun ni, dan dia meninggal dunia sebelum sempat pulih.";
  return "Kesihatannya merosot teruk, dan dia meninggal dunia pada usia yang masih muda.";
}
function deathShortFromLong(long:string, age:number):string {
  const c = String(long||"");
  if (/serangan jantung/i.test(c)) return "Serangan jantung mengejut";
  if (/strok/i.test(c)) return "Strok";
  if (/jangkitan paru-paru|radang paru-paru|pneumonia/i.test(c)) return "Jangkitan paru-paru";
  if (/kemalangan motosikal/i.test(c)) return "Kemalangan motosikal";
  if (/kemalangan.*tempat kerja|kemalangan di (kilang|bengkel|ladang|kebun)/i.test(c)) return "Kemalangan tempat kerja";
  if (/kemalangan jalan|dilnggar|dilanggar/i.test(c)) return "Kemalangan jalan raya";
  if (/lemas|bot.*terbalik/i.test(c)) return "Lemas";
  if (/banjir/i.test(c)) return "Banjir";
  if (/jatuh dari tempat tinggi/i.test(c)) return "Jatuh dari tempat tinggi";
  if (/\bjatuh\b/i.test(c)) return "Jatuh";
  if (/komplikasi selepas pembedahan|komplikasi pembedahan/i.test(c)) return "Komplikasi pembedahan";
  if (/kanser/i.test(c)) return "Kanser";
  if (/buah pinggang/i.test(c)) return "Kegagalan buah pinggang";
  if (/kencing manis|diabetes/i.test(c)) return "Komplikasi kencing manis";
  if (/penyakit jantung/i.test(c)) return "Penyakit jantung";
  if (/darah tinggi/i.test(c)) return "Komplikasi darah tinggi";
  if (/dengan tenang|sangat lanjut/i.test(c)) return "Meninggal dengan tenang";
  if (/sakit lama|sakit berpanjangan/i.test(c)) return "Sakit berpanjangan";
  if (age>=65) return "Kesihatan merosot pada usia tua";
  if (age>=50) return "Kesihatan makin merosot";
  if (age>=18) return "Kesihatan merosot teruk";
  return "Meninggal pada usia muda";
}
function storedDeathCauseInvalid(g:Pick<Game,"age"|"deathCause">):boolean {
  const c = String(g.deathCause||"").trim();
  if (!c || /sifar|jatuh ke|statistik|skor|rawak/i.test(c)) return true;
  if (/usia tua|sangat lanjut/i.test(c) && g.age<55) return true;
  if (/dengan tenang/i.test(c) && g.age<70) return true;
  return false;
}
function humanDeathCause(g:Game):string {
  /* ayat tersimpan dipakai apa adanya — kad, log dan ringkasan sama */
  if (storedDeathCauseInvalid(g)) return humanDeathCauseForAge(g.age);
  return naturalText(String(g.deathCause).trim());
}
function deathCauseShort(g:Game):string {
  const stored = String(g.deathCauseShort||"").trim();
  if (stored && !storedDeathCauseInvalid(g)) return stored;
  return deathShortFromLong(humanDeathCause(g), g.age);
}
/* Ayat log/flag pasal watak sendiri sahaja — penyakit Mak/Ayah/kawan
   tidak dijadikan diagnosis watak. */
function ownRecordSentences(g:Game):string[] {
  const out:string[] = [];
  for (const e of g.timeline||[]){
    for (const s of String(e.text||"").split(/(?<=[.!?])\s+/)){
      if (/\b(Mak|Ayah|kawan|pasangan|jiran|anak kau|sepupu|datuk|nenek)\b/i.test(s)
          && !/\bkau\b/i.test(s)) continue;
      out.push(s);
    }
  }
  out.push(Object.entries(g.flags||{}).map(([k,v])=>`${k} ${v}`).join(" "));
  out.push((g.interests||[]).join(" "));
  return out;
}
function recordedChronicCauses(g:Game):DeathCausePick[] {
  const text = ownRecordSentences(g).join(" ");
  const defs:[RegExp,DeathCausePick][] = [
    [/kanser/i,{kind:"kanser",short:"Kanser",
      long:"Kanser yang lama dirawatnya akhirnya tidak dapat dikawal lagi, dan dia meninggal dunia tahun ni."}],
    [/buah pinggang/i,{kind:"buah-pinggang",short:"Kegagalan buah pinggang",
      long:"Kegagalan buah pinggang yang lama dihidapnya akhirnya meragut nyawanya tahun ni."}],
    [/kencing manis|diabetes/i,{kind:"kencing-manis",short:"Komplikasi kencing manis",
      long:"Komplikasi kencing manis yang lama dihidapnya makin teruk, dan tahun ni badannya tidak mampu bertahan lagi."}],
    [/penyakit jantung|jantung lemah/i,{kind:"jantung-kronik",short:"Penyakit jantung",
      long:"Penyakit jantung yang lama dihidapnya akhirnya meragut nyawanya tahun ni."}],
    [/darah tinggi/i,{kind:"darah-tinggi",short:"Komplikasi darah tinggi",
      long:"Komplikasi darah tinggi yang lama dihidapnya akhirnya meragut nyawanya tahun ni."}],
    [/asma|penyakit paru-paru/i,{kind:"paru-paru-kronik",short:"Penyakit paru-paru",
      long:"Penyakit paru-paru yang lama dihidapnya makin teruk, dan tahun ni dia tidak sempat pulih."}],
  ];
  return defs.filter(([re])=>re.test(text)).map(([,p])=>p);
}
function deathRiskFactorMult(g:Game):number {
  const text = ownRecordSentences(g).join(" ");
  let m = 1;
  if (/merokok|rokok/i.test(text)) m += 0.5;
  if (/mabuk|alkohol|arak/i.test(text)) m += 0.35;
  if (/obesiti|berat badan naik|berat naik/i.test(text)) m += 0.35;
  if (/darah tinggi|kencing manis|diabetes|penyakit jantung/i.test(text)) m += 0.5;
  if (Number(g.flags?.kerja_keras||0)>=3) m += 0.3; /* tekanan kerja melampau */
  const familyText = (g.timeline||[]).map(e=>e.text).join(" ");
  if (/(Mak|Ayah)[^.]{0,60}(jantung|strok)/i.test(familyText)) m += 0.35;
  return Math.min(2.6,m);
}
function workRiskLevel(title:string|null|undefined):"tinggi"|"sederhana"|null {
  const t = String(title||"");
  if (/rider|penghantar|pemandu|nelayan|petani|kilang|mekanik|pendawai|juruteknik|pembinaan|gudang|tentera|polis/i.test(t))
    return "tinggi";
  if (/chef|pengawal|jururawat|doktor|pembantu dapur|pembersihan/i.test(t)) return "sederhana";
  return null; /* pejabat/guru/peguam dll: tiada kemalangan tempat kerja berat */
}
function roadDeathPick(g:Game):DeathCausePick {
  const job = g.retired ? "" : String(g.job?.title||"");
  if (/rider|penghantar/i.test(job))
    return {kind:"jalan",short:"Kemalangan motosikal",
      long:"Kemalangan motosikal dalam perjalanan pulang kerja meragut nyawanya tahun ni."};
  if (/pemandu/i.test(job))
    return {kind:"jalan",short:"Kemalangan jalan raya",
      long:"Kemalangan jalan raya semasa dia memandu untuk kerja meragut nyawanya tahun ni."};
  if (g.flags?.ada_motor || g.flags?.lesen_motor || g.flags?.lesen_b || g.flags?.lesen_b_penuh)
    return {kind:"jalan",short:"Kemalangan motosikal",
      long:"Kemalangan motosikal dalam perjalanan pulang meragut nyawanya tahun ni."};
  if (g.flags?.ada_kereta || g.flags?.lesen_kereta || g.flags?.lesen_d)
    return {kind:"jalan",short:"Kemalangan jalan raya",
      long:"Kemalangan jalan raya semasa dia memandu pulang meragut nyawanya tahun ni."};
  /* tidak memandu/menunggang: penumpang atau pejalan kaki sahaja */
  if (g.age<13)
    return {kind:"jalan",short:"Kemalangan jalan raya",
      long:"Dia dilanggar kenderaan semasa melintas jalan berhampiran rumah dan tidak sempat diselamatkan."};
  return {kind:"jalan",short:"Kemalangan jalan raya",
    long:"Dia terlibat dalam kemalangan jalan raya sebagai penumpang dan tidak sempat diselamatkan."};
}
function workDeathPick(g:Game):DeathCausePick {
  const t = String(g.job?.title||"");
  const long = /kilang/i.test(t) ? "Kemalangan di tempat kerja di kilang meragut nyawanya tahun ni."
    : /nelayan/i.test(t) ? "Kemalangan semasa bekerja di laut meragut nyawanya tahun ni."
    : /petani/i.test(t) ? "Kemalangan semasa bekerja di kebun meragut nyawanya tahun ni."
    : /mekanik|bengkel/i.test(t) ? "Kemalangan di tempat kerja di bengkel meragut nyawanya tahun ni."
    : /pendawai|elektrik/i.test(t) ? "Kemalangan semasa kerja pendawaian elektrik meragut nyawanya tahun ni."
    : /juruteknik|pembinaan/i.test(t) ? "Dia jatuh dari tempat tinggi semasa bekerja dan kecederaannya terlalu berat untuk pulih."
    : "Kemalangan di tempat kerja meragut nyawanya tahun ni.";
  return {kind:"kerja",short:long.includes("jatuh dari")?"Jatuh dari tempat tinggi":"Kemalangan tempat kerja",long};
}
function waterContextOf(g:Game):"nelayan"|"memancing"|"berenang"|"bot"|null {
  const job = g.retired ? "" : String(g.job?.title||"");
  if (/nelayan/i.test(job)) return "nelayan";
  const text = ownRecordSentences(g).join(" ");
  if (/memancing/i.test(text)) return "memancing";
  if (/berenang|kolam renang/i.test(text)) return "berenang";
  if (/\bbot\b|perahu|jeti/i.test(text)) return "bot";
  return null;
}
function floodContextOf(g:Game):boolean {
  const w:any = g.worldState;
  return !!(w?.floodThisYear
    || (w?.activeEvents||[]).some((e:any)=>e.defId==="banjir"));
}
/* Risiko tahunan mati mengejut/kemalangan — kecil dan berkonteks.
   Orang muda sihat: serangan jantung sangat jarang. Rider/pemandu
   ada peluang jalan yang munasabah; pejabat tiada risiko kerja berat;
   lemas hanya ada konteks air/banjir; jatuh maut warga emas/ketinggian. */
function playerDeathRisks(g:Game):(DeathCausePick&{prob:number})[] {
  const risks:(DeathCausePick&{prob:number})[] = [];
  const health = g.stats.kesihatan;
  const job = g.retired ? "" : String(g.job?.title||"");
  if (g.age>=7){
    const roadProb = /rider|penghantar/i.test(job) ? 0.0009
      : /pemandu/i.test(job) ? 0.0005
      : (g.flags?.ada_motor||g.flags?.lesen_motor) ? (g.age>=70?0.00015:0.00035)
      : (g.flags?.ada_kereta||g.flags?.lesen_kereta) ? (g.age>=75?0.00008:0.00018)
      : g.age<13 ? 0.00002 : 0.000035;
    risks.push({...roadDeathPick(g),prob:roadProb});
  }
  const wr = g.retired ? null : workRiskLevel(job);
  if (wr && !/rider|penghantar|pemandu/i.test(job))
    risks.push({...workDeathPick(g),prob:wr==="tinggi"?0.00035:0.00006});
  if (floodContextOf(g))
    risks.push({kind:"banjir",short:"Banjir",prob:0.0006,
      long:"Air banjir naik terlalu cepat di kawasan rumahnya dan dia tidak sempat keluar ke tempat selamat."});
  else {
    const water = waterContextOf(g);
    if (water) risks.push({kind:"lemas",short:"Lemas",
      prob:water==="nelayan"?0.0003:0.00012,
      long:water==="nelayan" ? "Botnya terbalik di laut dan dia lemas sebelum bantuan sempat sampai."
        : water==="memancing" ? "Dia lemas semasa memancing di sungai dan tidak sempat diselamatkan."
        : water==="berenang" ? "Dia lemas semasa berenang dan tidak sempat diselamatkan."
        : "Dia lemas apabila perahu yang dinaikinya terbalik dan tidak sempat diselamatkan."});
  }
  if (g.age>=65)
    risks.push({kind:"jatuh",short:"Jatuh",
      prob:g.age>=85?0.0012:g.age>=75?0.0006:0.00025,
      long:"Dia jatuh di rumah dan kecederaannya terlalu berat untuk pulih."});
  if (g.age>=18){
    const base = g.age<35 ? 0.00002 : g.age<50 ? 0.00012 : g.age<65 ? 0.00045
      : g.age<80 ? 0.001 : 0.0016;
    const prob = base*deathRiskFactorMult(g)*(health<40?1.8:health>75?0.6:1);
    risks.push({kind:"jantung-mengejut",short:"Serangan jantung mengejut",prob,
      long:"Serangan jantung mengejut di rumah meragut nyawanya sebelum bantuan sempat sampai."});
  }
  return risks;
}
function weightedDeathPick(pool:(DeathCausePick&{weight:number})[], rng:()=>number):DeathCausePick {
  const usable = pool.filter(p=>p.weight>0);
  let roll = rng()*usable.reduce((s,p)=>s+p.weight,0);
  for (const p of usable){ roll-=p.weight; if (roll<=0) return p; }
  return usable[usable.length-1];
}
/* Kematian kerana kesihatan jatuh / usia tua: penyakit dan kemerosotan
   dominan. Kemalangan hanya jika kejadian tahun itu/pilihan itu sendiri
   memang kemalangan — bukan tiba-tiba tanpa kejadian. */
function pickIllnessDeathCause(g:Game, rng:()=>number, eventText=""):DeathCausePick {
  const ev = String(eventText||"");
  if (/kemalangan motosikal|motor.*(langgar|terbabas|jatuh)/i.test(ev)) return roadDeathPick(g);
  if (/kemalangan jalan|dilanggar|melintas jalan/i.test(ev)) return roadDeathPick(g);
  if (/lemas|tenggelam|bot terbalik|perahu terbalik/i.test(ev))
    return {kind:"lemas",short:"Lemas",long:"Dia lemas dan tidak sempat diselamatkan walaupun orang sekeliling cuba membantu."};
  if (/banjir/i.test(ev) && floodContextOf(g))
    return {kind:"banjir",short:"Banjir",long:"Air banjir naik terlalu cepat di kawasan rumahnya dan dia tidak sempat keluar ke tempat selamat."};
  if (/jatuh dari|jatuh.*tempat tinggi/i.test(ev))
    return {kind:"jatuh",short:"Jatuh dari tempat tinggi",long:"Dia jatuh dari tempat tinggi dan kecederaannya terlalu berat untuk pulih."};
  if (/kemalangan.*tempat kerja|kemalangan di (kilang|bengkel)/i.test(ev) && workRiskLevel(g.job?.title))
    return workDeathPick(g);
  if (/pembedahan|operate/i.test(ev))
    return {kind:"pembedahan",short:"Komplikasi pembedahan",
      long:"Komplikasi selepas pembedahan membuatkan keadaannya merosot dan dia tidak sempat pulih."};
  if (g.age>=103)
    return {kind:"tenang",short:"Meninggal dengan tenang",
      long:"Meninggal dunia dengan tenang pada usia yang sangat lanjut."};
  const health = g.stats.kesihatan;
  const riskMult = deathRiskFactorMult(g);
  const surgeryRecent = (g.timeline||[]).some(e=>e.age>=g.age-1
    && /pembedahan|operate/i.test(e.text));
  const pool:(DeathCausePick&{weight:number})[] = [
    {kind:"usia-tua",short:g.age>=65?"Kesihatan merosot pada usia tua":"Kesihatan makin merosot",
      long:humanDeathCauseForAge(g.age),
      weight:g.age>=85?58:g.age>=75?52:g.age>=65?36:g.age>=50?12:0},
    {kind:"sakit-lama",short:"Sakit berpanjangan",
      long:g.age<18
        ? "Sakit yang dialaminya makin teruk, dan dia meninggal dunia pada usia yang masih muda."
        : "Kesihatannya makin lemah selepas sakit lama, dan tahun ni badannya akhirnya tidak mampu bertahan lagi.",
      weight:health<25?30:18},
    {kind:"paru-paru",short:"Jangkitan paru-paru",
      long:"Jangkitan paru-paru yang dialaminya makin teruk dan akhirnya badannya tidak mampu bertahan.",
      weight:(g.age>=65?14:g.age>=50?7:3)*(health<40?1.5:1)},
    {kind:"strok",short:"Strok",
      long:"Dia kena strok dan tidak sempat pulih walaupun dibawa ke hospital.",
      weight:(g.age>=65?10:g.age>=50?6:g.age>=35?2:0.3)*riskMult},
    {kind:"jantung-mengejut",short:"Serangan jantung mengejut",
      long:"Serangan jantung mengejut di rumah meragut nyawanya sebelum bantuan sempat sampai.",
      weight:(g.age>=65?9:g.age>=50?7:g.age>=35?3:g.age>=18?0.6:0.1)*riskMult*(health>75&&g.age<35?0.4:1)},
    ...(g.age>=75?[{kind:"jatuh",short:"Jatuh",
      long:"Dia jatuh di rumah dan kecederaannya terlalu berat untuk pulih.",weight:5}]
      :g.age>=65?[{kind:"jatuh",short:"Jatuh",
      long:"Dia jatuh di rumah dan kecederaannya terlalu berat untuk pulih.",weight:2}]:[]),
    ...(surgeryRecent?[{kind:"pembedahan",short:"Komplikasi pembedahan",
      long:"Komplikasi selepas pembedahan membuatkan keadaannya merosot dan dia tidak sempat pulih.",weight:9}]:[]),
    ...recordedChronicCauses(g).map(p=>({...p,weight:16})),
  ];
  return weightedDeathPick(pool,rng);
}
function pickAnnualSuddenDeath(g:Game, rng:()=>number):DeathCausePick|null {
  for (const r of playerDeathRisks(g)) if (rng()<r.prob) return r;
  return null;
}
/* NPC penting: punca ikut umur/kesihatan/kerja, disimpan pada rekod. */
function npcDeathCauseFor(age:number, health:number, job:string|null, rng:()=>number):string {
  const wr = age<65 ? workRiskLevel(job) : null;
  const pool:(DeathCausePick&{weight:number})[] = [
    {kind:"usia-tua",short:"",long:humanDeathCauseForAge(age),
      weight:age>=85?58:age>=75?52:age>=65?36:age>=50?12:0},
    {kind:"sakit-lama",short:"",
      long:age<18 ? "Sakit yang dialaminya makin teruk, dan dia meninggal dunia pada usia yang masih muda."
        : "Kesihatannya makin lemah selepas sakit lama, dan tahun ni badannya akhirnya tidak mampu bertahan lagi.",
      weight:health<25?30:18},
    {kind:"paru-paru",short:"",
      long:"Jangkitan paru-paru yang dialaminya makin teruk dan akhirnya badannya tidak mampu bertahan.",
      weight:age>=65?14:age>=50?7:3},
    {kind:"strok",short:"",
      long:"Dia kena strok dan tidak sempat pulih walaupun dibawa ke hospital.",
      weight:age>=65?10:age>=50?6:age>=35?2:0.3},
    {kind:"jantung-mengejut",short:"",
      long:"Serangan jantung mengejut di rumah meragut nyawanya sebelum bantuan sempat sampai.",
      weight:age>=65?9:age>=50?7:age>=35?3:age>=18?0.6:0.1},
    ...(age>=75?[{kind:"jatuh",short:"",
      long:"Dia jatuh di rumah dan kecederaannya terlalu berat untuk pulih.",weight:5}]:[]),
    ...(/rider|penghantar/i.test(String(job||""))&&age<65
      ? [{kind:"jalan",short:"",
          long:"Kemalangan motosikal dalam perjalanan pulang kerja meragut nyawanya tahun ni.",weight:2}]
      : age>=13&&age<=60
      ? [{kind:"jalan",short:"",
          long:"Dia terlibat dalam kemalangan jalan raya sebagai penumpang dan tidak sempat diselamatkan.",weight:0.5}]
      : []),
    ...(wr&&!/rider|penghantar/i.test(String(job||""))
      ? [{kind:"kerja",short:"",
          long:"Kemalangan di tempat kerja meragut nyawanya tahun ni.",
          weight:wr==="tinggi"?1.5:0.4}] : []),
  ];
  return weightedDeathPick(pool,rng).long;
}
/* Satu-satunya tempat watak pemain ditanda meninggal: punca + label
   pendek + nilai tertinggi disimpan, log terakhir ayat yang sama. */
function finalizePlayerDeath(g:Game, pick:DeathCausePick):Game {
  g.dead = true; g.pending = null;
  g.deathCause = pick.long;
  g.deathCauseShort = pick.short || deathShortFromLong(pick.long,g.age);
  const peak = updatePeakNetWorth(g);
  addLog(g,`Umur ${g.age} · Pengakhiran`,
    `${pick.long} Hidup ${g.name} tamat pada umur ${g.age}. Nilai Bersih Tertinggi sepanjang hidupnya ialah ${rm(peak)}.`,"sistem");
  return g;
}
/* Migrasi simpanan lama: punca munasabah dikekalkan apa adanya
   (cth Muhammad Amir umur 76 kesihatan merosot pada usia tua);
   kosong/jelas tidak logik sahaja ditetapkan sekali lalu disimpan.
   Nilai tertinggi lama tiada rekod → nilai bersih akhir jadi lantai. */
function normalizeDeathRecord(g:Game){
  updatePeakNetWorth(g);
  if (!g.dead) return;
  if (storedDeathCauseInvalid(g)){
    const pick = g.age>=103
      ? {kind:"tenang",short:"Meninggal dengan tenang",
          long:"Meninggal dunia dengan tenang pada usia yang sangat lanjut."}
      : {kind:"usia-tua",short:deathShortFromLong(humanDeathCauseForAge(g.age),g.age),
          long:humanDeathCauseForAge(g.age)};
    g.deathCause = pick.long; g.deathCauseShort = pick.short;
  } else if (!String(g.deathCauseShort||"").trim()){
    g.deathCauseShort = deathShortFromLong(String(g.deathCause),g.age);
  }
  const peak = peakNetWorthOf(g);
  const entry = (g.timeline||[]).find(e=>/Pengakhiran/.test(e.title||"")
    || new RegExp(`Hidup .* tamat pada umur ${g.age}`).test(e.text||""));
  if (entry && !/Nilai Bersih Tertinggi/.test(entry.text))
    entry.text = `${entry.text.trim()} Nilai Bersih Tertinggi sepanjang hidupnya ialah ${rm(peak)}.`;
}
function lifeYearsLabel(g:Game):string {
  const by = Number.isFinite(Number(g.birthYear)) && Number(g.birthYear)>1800
    ? Math.floor(Number(g.birthYear)) : new Date().getFullYear()-g.age;
  return `${by} – ${by+g.age}`;
}
/* Status kerja akhir ikut data sebenar: dah pencen jangan tulis
   seolah-olah masih bekerja; masih bekerja pada usia tua kekalkan. */
function finalWorkLabel(g:Game):string {
  const last = g.lastJob || g.job?.title || "";
  if (g.retired || g.status==="Bersara" || g.status==="Pencen")
    return last ? `Pencen, bekas ${last}` : "Pencen";
  if (g.job) return g.age>=60 ? `${g.job.title} — masih bekerja pada umur ${g.age}` : g.job.title;
  if (g.studying) return `Pelajar ${g.studying.label}`;
  if (g.age<3) return "Bayi";
  if (g.age<7) return "Tadika";
  if (g.age<13) return "Sekolah Rendah";
  if (g.age<=17) return "Sekolah Menengah";
  if (last) return `Bekas ${last}`;
  return "Kerja sambilan / gig";
}
function spouseNpcOf(g:Game):Character|null {
  return (g.npcs||[]).find(n=>n.id===g.spouseId) || null;
}
function legacyText(g:Game):string {
  const parts:string[] = [];
  const spouse = spouseNpcOf(g);
  if ((g.childrenCount||0)>0)
    parts.push(`Dia meninggalkan ${g.childrenCount} orang anak${spouse&&spouse.alive?` dan pasangannya, ${firstNameOf(spouse.name)}`:""} yang membesar dengan cerita-cerita dia.`);
  else if (spouse && spouse.alive)
    parts.push(`Pasangannya, ${firstNameOf(spouse.name)}, ialah orang yang paling rapat dalam hidupnya.`);
  if (g.flags.arc_hutang_tamat)
    parts.push("Hutang lama dengan kawan rapatnya akhirnya selesai dengan baik, dan persahabatan itu kekal sampai ke hujung hidupnya.");
  else if (g.friendMet && g.friend.alive && g.friend.closeness>=60)
    parts.push(`${g.friendShort} kekal jadi kawan rapatnya sejak kecil sampai ke akhir.`);
  if (g.flags.ada_bisnes) parts.push("Perniagaan kecil yang dia bina sendiri pernah jadi sumber rezeki orang sekelilingnya.");
  else if (g.flags.ada_rumah) parts.push(`Rumah sendiri di ${g.state} ialah antara hasil kerja kerasnya yang paling dia banggakan.`);
  if (!parts.length && (g.qualification==="Ijazah"||g.qualification==="Diploma"))
    parts.push(`Dia tamat belajar sampai ${g.qualification}, sesuatu yang dia usahakan sendiri bertahun-tahun.`);
  if (!parts.length)
    parts.push(`Yang tinggal ialah cerita hidupnya di ${g.state} dan orang-orang yang pernah rapat dengannya.`);
  return parts.slice(0,2).join(" ");
}
function lastMomentText(g:Game):string {
  const cause = humanDeathCause(g);
  const spouse = spouseNpcOf(g);
  const dekat = (g.childrenCount||0)>0 && spouse&&spouse.alive
    ? " Anak-anaknya dan pasangannya ialah orang yang paling rapat dalam hidupnya."
    : (g.childrenCount||0)>0 ? " Anak-anaknya ialah orang yang paling rapat dalam hidupnya."
    : spouse&&spouse.alive ? ` Pasangannya, ${firstNameOf(spouse.name)}, ialah orang yang paling rapat dalam hidupnya.`
    : g.mother.alive||g.father.alive
      ? ` ${g.mother.alive&&g.father.alive?"Mak dan Ayah":g.mother.alive?"Mak":"Ayah"} masih ada untuk meratapi pemergiannya.`
    : g.friendMet&&g.friend.alive&&g.friend.closeness>=55
      ? ` ${g.friendShort}, kawan rapatnya sejak kecil, antara yang paling terasa kehilangan dia.` : "";
  const tenang = g.stats.kebahagiaan>=70
    ? " Walaupun badan makin lemah, dia masih nampak tenang dan banyak senyum sampai ke hujungnya." : "";
  if (g.age<18)
    return `Hidupnya di ${g.state} baru sahaja bermula, penuh dengan rutin sekolah dan orang rumah yang sayangkan dia. ${cause}${dekat}`;
  if (g.retired || g.status==="Bersara" || g.status==="Pencen")
    return `Tahun-tahun terakhirnya di ${g.state} berjalan perlahan — rutin pencen yang dia susun sendiri, orang sekeliling yang dah lama kenal, dan hari-hari yang tak lagi dikejar masa. ${cause}${tenang}${dekat}`;
  if (g.job)
    return `Dia masih bekerja sebagai ${g.job.title} di ${g.state} sampai ke tahun terakhirnya, menjalani rutin yang sama macam bertahun-tahun sebelum ni. ${cause}${tenang}${dekat}`;
  if (g.studying)
    return `Dia masih belajar di ${g.state} dan tengah membina masa depan yang dia rancangkan. ${cause}${dekat}`;
  return `Hari-harinya di ${g.state} diisi dengan kerja sambilan dan urusan hidup yang biasa-biasa sahaja, macam kebanyakan orang. ${cause}${tenang}${dekat}`;
}
function lifeTitle(g:Game):string {
  const wealth = g.cash + g.kwsp - g.ptptn;
  if (wealth>=500000) return "Jutawan Senyap";
  if (g.family==="B40" && wealth>=150000) return "Berjaya Dari Bawah";
  /* keluarga dominan mesti ada bukti rapat sebenar — ibu bapa yang
     dah lama meninggal bukan bukti, dan gelaran ikut peringkat umur */
  const familyDominant = (g.childrenCount||0)>0 || g.everMarried
    || g.mother.closeness>=72 || g.father.closeness>=68;
  if (familyDominant) {
    if (g.age>=60) return "Tiang Keluarga";
    if (g.age>=40) return "Tonggak Keluarga";
    if (g.age>=25) return "Anak yang Berbakti";
    return "Anak Keluarga";
  }
  if (g.stats.reputasi>=78 && g.age>=40) return "Dihormati Orang Sekeliling";
  if (g.stats.kebahagiaan>=72) return "Hidup Tenang";
  return "Hidup Penuh Cerita";
}

const FLAG_LABELS: Record<string,string> = {
  pinjaman_umur19:"Keputusan pinjaman kawan", jumlah_pinjaman:"Jumlah pinjaman (RM)",
  tanya_dulu_umur19:"Tanya dulu sebelum pinjam", cara_ungkit_umur21:"Cara ungkit hutang",
  hasil_hutang_umur22:"Hasil hutang", susulan_tolak_umur21:"Susulan penolakan pinjaman",
  callback_umur29:"Kawan lama hubungi semula", penutup_arc_umur35:"Penutup kisah kawan",
  arc_hutang_tamat:"Hutang kawan lama selesai", bayaran_diterima:"Bayaran hutang diterima",
  spm_score:"Skor SPM", spm_grade:"Kategori SPM", spm_kategori:"Kategori SPM",
  spm_sijil:"Sijil SPM", spm_kredit:"Kredit SPM", spm_percubaan:"Percubaan SPM",
  laluan_selepas_spm:"Laluan selepas SPM", permohonan:"Permohonan terakhir",
  tawaran_terakhir:"Keputusan tawaran terakhir", ditolak_tahun_ini:"Ditolak tahun ini",
  spm_a:"Bilangan A SPM", spm_subjek:"Subjek SPM",
  lesen_motor:"Lesen motor", lesen_kereta:"Lesen kereta",
  lesen_motor_tak_perlu:"Tak perlu lesen motor", lesen_kereta_tak_perlu:"Tak perlu lesen kereta",
  lesen_motor_tangguh_umur:"Umur tangguh lesen motor", lesen_kereta_tangguh_umur:"Umur tangguh lesen kereta",
  pernah_kena_skim:"Pernah kena skim pelaburan", anak_berbakti:"Anak berbakti",
  pernah_naik_pangkat:"Pernah naik pangkat", ada_rumah:"Ada rumah sendiri", simpan_deposit:"Menyimpan deposit rumah",
  kerja_keras:"Kali aktiviti Kerja Keras", trial_belajar:"Belajar masa trial SPM",
  sakit_mother:"Mak pernah masuk wad", sakit_father:"Ayah pernah masuk wad",
  ambil_ptptn:"Ambil PTPTN", pembiayaan_belajar:"Pembiayaan belajar", pembiayaan_path:"Laluan pembiayaan",
  gig_terakhir:"Pendapatan gig terakhir (RM/bulan)", tekanan_keluarga:"Keluarga pernah risau pasal kerja",
  tawaran_kerja_jawatan:"Tawaran kerja terakhir", tawaran_kerja_gaji:"Gaji tawaran terakhir (RM/tahun)",
  nama_pasangan:"Nama pasangan", pasangan_tolak_tahun:"Tahun tolak pasangan", anak_tangguh_tahun:"Tahun tangguh anak",
  ada_bisnes:"Ada perniagaan", pelaburan:"Pelaburan mudah (RM)", bankrap:"Pernah muflis", ada_kereta:"Ada kereta", ada_motor:"Ada motor",
  saat_terakhir_dilihat_v2:"Kad Saat Terakhir versi lama telah dilihat",
  saat_terakhir_roh_dilihat_v3:"Kad Saat Terakhir telah dilihat",
};
const SCHEDULE_LABELS: Record<string,string> = {
  spm:"Keputusan SPM", laluan:"Mohon laluan selepas SPM", tawaran:"Keputusan tawaran",
  "cari-kerja-awal":"Hasil cari kerja", arc19:"Kawan minta pinjam duit",
  arc21:"Kawan senyap pasal hutang", arc21tolak:"Susulan penolakan pinjaman",
  arc22:"Hasil hutang (ikut sifat kawan)", arc29:"Callback besar kawan", arc35:"Penutup arc kawan",
  "kawan-pertama":"Berkenalan dengan kawan rapat", graduasi:"Graduasi & tawaran kerja",
  "spm-ulang":"Keputusan ulang SPM", "sambung-ijazah":"Sambung ijazah?", "stpm-gagal":"STPM tidak lepas",
  pencen:"Pencen", "kematian-mother":"Kematian ibu", "kematian-father":"Kematian bapa", "kematian-kawan":"Kematian kawan",
  pembiayaan:"Pilih pembiayaan belajar", "tawaran-kerja":"Tawaran kerja", "tekanan-keluarga":"Keluarga risau pasal kerja",
  pasangan:"Hubungan pasangan serius", anak:"Keputusan ada anak",
  "pilihan-raya-dunia":"Hari Mengundi",
};

function eligibilityText(g:Game):string {
  if (!g.spm) return "SPM belum diambil — kelayakan semasa: tiada lagi";
  const s = g.spm;
  const layak = [
    canMatrik(s)?"Mohon Matrikulasi/Asasi":null,
    canDiploma(s)?"Mohon Diploma":null,
    canStpm(s)?"Mohon STPM":null,
    canTvet(s)?"Mohon Sijil/TVET":null,
    (s.category==="Gagal"||s.category==="Lemah")?"Mohon TVET Asas":null,
    s.attempts<2?"Ulang SPM":null, "Cari Kerja",
  ].filter(Boolean).join(", ");
  return `Slip: ${s.category}, ${s.credits} kredit, ${s.aCount} A, ${s.cert?"sijil layak":"tiada sijil"}. Layak: ${layak}. Layak mohon ≠ terus dapat tawaran.`;
}

/* Statistik yang dipaparkan ikut peringkat hidup — yang belum terbentuk disembunyikan. */
function visibleStats(g:Game):{key:keyof Stats;label:string;icon:any;color:string}[] {
  return STAT_META.filter(m=>{
    if (m.key==="kesihatan"||m.key==="kebahagiaan") return true;
    if (m.key==="kepintaran") return g.age>=3;
    if (m.key==="disiplin") return g.age>=7;
    return g.age>=12; /* penampilan & reputasi */
  }).map(m=> m.key==="kepintaran" && g.age<=6 ? {...m,label:"Perkembangan"} : m);
}

/* ============================== UJIAN LOGIK (peraturan sebenar) ============================== */

type LogicTest = { name:string; violations:number; detail:string };
function runLogicTests(current:Game):LogicTest[] {
  const tests:LogicTest[] = [];
  // 1. 1,000 identiti rawak: nama-jantina bercanggah = 0
  let v1=0;
  for (let i=0;i<1000;i++){
    const asal = pick(ASAL_OPTIONS);
    const gender = Math.random()<0.5?"Lelaki":"Perempuan";
    const id = generateFamily(asal, gender, "");
    if (nameGenderMismatch(id.fatherGroup, gender, id.given)) v1++;
    const swapped = identityWithGender(id, gender==="Lelaki"?"Perempuan":"Lelaki");
    if (nameGenderMismatch(swapped.fatherGroup, swapped.gender, swapped.given)) v1++;
  }
  tests.push({name:"1,000 identiti: nama–jantina bercanggah", violations:v1, detail:"termasuk tukar jantina"});
  // 2. Sabah/Sarawak lahir negeri lain tanpa konteks merantau = 0
  let v2=0, luar=0;
  for (const asal of ["Sabah","Sarawak"] as NamaKumpulan[]){
    for (let i=0;i<500;i++){
      const id = generateFamily(asal, Math.random()<0.5?"Lelaki":"Perempuan", "");
      const state = pickBirthState(id);
      if (state!==asal){ luar++; if (!merantauText(id,state).includes("merantau")) v2++; }
    }
  }
  tests.push({name:"Sabah/Sarawak lahir negeri lain tanpa konteks merantau", violations:v2, detail:`${luar}/1,000 lahir negeri lain, semua ada konteks`});
  // 3. Tepat 3 kredit: Diploma/STPM terbuka = 0
  let v3=0, kes3=0;
  for (let i=0;i<3000;i++){
    const subjects = SPM_SUBJECTS.map(subject=>{
      const mark = rnd(20,95); return {subject, mark, grade:gradeOf(mark)};
    });
    const s = evaluateSpm(subjects,1);
    if (s.credits===3){ kes3++; if (canDiploma(s)) v3++; if (canStpm(s)) v3++;
      if (s.category==="Sederhana") v3++; }
  }
  // kes tepat 3 kredit yang disengajakan (termasuk gagal subjek wajib)
  const crafted = evaluateSpm(SPM_SUBJECTS.map((subject,i)=>{
    const mark = [60,55,52,45,44,43,42,41][i]; return {subject,mark,grade:gradeOf(mark)};
  }),1);
  if (crafted.credits===3 && (canDiploma(crafted)||canStpm(crafted))) v3++;
  tests.push({name:"SPM tepat 3 kredit: Diploma/STPM terbuka", violations:v3, detail:`${kes3} kes 3 kredit dijana + 1 kes disengajakan`});
  // 4. Bayi 0–2 tiada aktiviti
  let v4=0;
  for (const age of [0,1,2]){ const g=clone(current); g.age=age; v4+=activitiesFor(g).length; }
  tests.push({name:"Bayi umur 0–2 ada aktiviti pilihan sendiri", violations:v4, detail:"aktiviti umur 0,1,2 disemak"});
  // 5. Peristiwa ibu tidak muncul jika ibu meninggal
  let v5=0;
  { const g=clone(current); g.age=40; g.mother.alive=false; g.mother.deathAge=70;
    g.father.alive=true; g.father.age=72; g.father.ageAtBirth=32; delete g.flags.sakit_father;
    const ev = sickParentEvent(g);
    if (ev && ev.title.includes("Mak")) v5++;
    const g2=clone(current); g2.mother.alive=false; g2.father.alive=false;
    if (eligibleEvents(g2).some(e=>e.needParent)) v5++;
  }
  tests.push({name:"Peristiwa ibu muncul walau ibu meninggal", violations:v5, detail:"wad ibu + peristiwa ibu bapa disemak"});
  // 6. Peristiwa bos tidak muncul jika belajar
  let v6=0;
  { const g=clone(current); g.age=21; g.studying=studyingFor("diploma");
    g.job={title:"Kerani Pentadbiran",salary:21600,yearsExp:2,formal:true}; g.retired=false;
    if (eligibleEvents(g).some(e=>e.id==="bos-overtime")) v6++;
  }
  tests.push({name:"Peristiwa bos muncul walau pemain belajar", violations:v6, detail:"bos-overtime semasa Diploma"});
  // 7. Pilihan berbayar terkunci jika duit tidak cukup
  let v7=0;
  { const g=clone(current); g.cash=100;
    if (!choiceLockReason(g,{label:"x",outcome:"",eff:{cash:-500}})) v7++;
    if (choiceLockReason(g,{label:"x",outcome:"",eff:{cash:-50}})) v7++;
  }
  tests.push({name:"Pilihan berbayar tidak terkunci bila duit tak cukup", violations:v7, detail:"RM500 dengan tunai RM100"});
  // 8. Gaji formal bawah RM1,700 = 0
  let v8=0;
  for (let i=0;i<2000;i++){
    const job = assignJob(pick(["Ijazah","Diploma","Sijil Kemahiran","Sijil Kemahiran Asas","STPM","Matrikulasi","SPM","Tiada SPM"]),
      pick(STATES), pick(["Gagal","Lemah","Sederhana","Baik","Cemerlang"]));
    if (job.formal && job.salary/12<1700) v8++;
  }
  tests.push({name:"Gaji formal mula bawah RM1,700/bulan", violations:v8, detail:"2,000 jawatan semua kelayakan & negeri"});
  // 9. Ibu bapa tidak hidup melebihi 103
  let v9=0;
  for (let i=0;i<500;i++){
    const g=clone(current); g.age=60; g.eventQueue=[]; g.timeline=[];
    g.mother={...g.mother, alive:true, ageAtBirth:43, age:103, health:50, deathAge:null};
    ageNpc(g,g.mother,"mother");
    if (g.mother.alive) v9++;
  }
  tests.push({name:"Ibu bapa hidup melebihi umur 103", violations:v9, detail:"500 simulasi umur 103"});
  // 10. Bayaran hutang kawan tidak melebihi pinjaman & tidak dua kali
  let v10=0;
  for (const trait of TRAITS) for (const cara of ["baik_baik","terus_terang","diam_tunggu","halalkan"]){
    const g=clone(current); g.age=22; g.friend.alive=true; g.friendMet=true; g.friendTrait=trait;
    g.flags={jumlah_pinjaman:300, pinjaman_umur19:"pinjam_penuh", cara_ungkit_umur21:cara};
    for (const c of arc22(g).choices) if ((c.eff.cash||0)>300) v10++;
    g.flags={...g.flags, bayaran_diterima:true};
    for (const c of arc22(g).choices) if ((c.eff.cash||0)>0) v10++;
  }
  tests.push({name:"Bayaran hutang kawan melebihi pinjaman / dibayar dua kali", violations:v10, detail:"semua sifat kawan × cara ungkit"});
  /* ===== Draft 1.5: ujian kewangan & pilihan ===== */
  const simBase = ():Game => { const g=clone(current);
    g.timeline=[]; g.pending=null; g.eventQueue=[]; g.scheduled=[]; g.dead=false;
    g.cash=0; g.kwsp=0; g.ptptn=0; g.debtFamily=0; g.debtCard=0;
    g.tookPtptn=false; g.everFormal=false; g.retired=false; g.financeMode="gig";
    g.mother={...g.mother,alive:true,ageAtBirth:28,age:g.age+28,health:80,deathAge:null};
    g.father={...g.father,alive:true,ageAtBirth:30,age:g.age+30,health:80,deathAge:null};
    g.friend={...g.friend,alive:true,age:g.age,health:85,deathAge:null};
    g.friendMet=true; return g; };
  // 11. Baki Bank negatif dalam simulasi menganggur/bekerja/belajar/pasif
  let v11=0, v14=0, v15=0;
  for (const mode of ["menganggur","bekerja","belajar","pasif"]){
    for (let i=0;i<40;i++){
      let g=simBase(); g.age=24; g.unemployedYears=0;
      g.stats={...g.stats,kesihatan:80,disiplin:60};
      if (mode==="bekerja"){ g.job={title:"Kerani Pentadbiran",salary:21600,yearsExp:1,formal:true}; g.studying=null; }
      else if (mode==="belajar"){ g.job=null; g.studying={...studyingFor("diploma"),funding:i%2?"keluarga":"ptptn",yearlyLoan:i%2?0:8000}; }
      else { g.job=null; g.studying=null; if (mode==="pasif") g.financeMode="gig"; }
      for (let y=0;y<12;y++){
        g.pending=null; g.eventQueue=[]; g.scheduled=[];
        if (mode==="belajar" && !g.studying) g.studying={...studyingFor("diploma"),funding:"keluarga",yearlyLoan:0};
        if (mode!=="bekerja" && mode!=="belajar") { g.job=null; g.studying=null; }
        g=ageUp(g);
        if (g.cash<0) v11++;
        if ((g.debtFamily||0)>DEBT_FAMILY_CAP) v14++;
        if ((mode==="menganggur"||mode==="pasif") && Number(g.flags.gig_terakhir||0)<=0) v15++;
        if (g.dead) break;
      }
    }
  }
  tests.push({name:"Baki Bank negatif (menganggur/bekerja/belajar/pasif)", violations:v11, detail:"40 simulasi × 4 keadaan × 12 tahun"});
  tests.push({name:"Hutang keluarga melebihi had RM5,000", violations:v14, detail:"simulasi sama"});
  tests.push({name:"Dewasa sihat menganggur tanpa pendapatan gig", violations:v15, detail:"gig_terakhir disemak tiap tahun"});
  // 12/13. Baris PTPTN & KWSP RM0 tidak dipaparkan
  let v12=0, v13=0;
  { const g=simBase(); g.age=30;
    if (assetRows(g).some(r=>r[0].includes("PTPTN"))) v12++;
    if (assetRows(g).some(r=>r[0].includes("KWSP"))) v13++;
    g.ptptn=0; g.tookPtptn=true;
    if (assetRows(g).some(r=>r[0].includes("PTPTN"))) v12++;
    g.ptptn=5000; g.tookPtptn=false;
    if (assetRows(g).some(r=>r[0].includes("PTPTN"))) v12++;
    g.kwsp=0; g.everFormal=false;
    if (assetRows(g).some(r=>r[0].includes("KWSP"))) v13++;
  }
  tests.push({name:"Baris PTPTN dipapar walau RM0 / tidak ambil PTPTN", violations:v12, detail:"assetRows sebenar"});
  tests.push({name:"Baris KWSP dipapar walau RM0 & belum kerja formal", violations:v13, detail:"assetRows sebenar"});
  // 16/17. Pilihan lock dipapar & event <2 pilihan terbuka
  let v16=0, v17=0;
  { const g=simBase(); g.age=30; g.cash=0;
    for (const def of EVENTS){
      const ev=normalizePending(g,{id:def.id,category:def.cat,title:def.title,text:def.text,
        choices:def.choices.map(c=>({label:c.label,sub:c.sub,outcome:c.outcome,eff:c.eff}))});
      v16 += ev.choices.filter(c=>choiceLockReason(g,c)).length;
      if (ev.choices.length<2) v17++;
      if (!ev.choices.some(c=>!(c.eff.cash&&c.eff.cash<0))) v17++;
    }
  }
  tests.push({name:"Pilihan lock yang dipaparkan", violations:v16, detail:"semua peristiwa rawak, tunai RM0"});
  tests.push({name:"Event kurang 2 pilihan terbuka / tiada pilihan percuma", violations:v17, detail:"semua peristiwa rawak, tunai RM0"});
  // 18. Mak Masuk Wad tunai RM0 + hutang sedia ada
  let v18=0;
  { const g=simBase(); g.age=35; g.cash=0; g.debtFamily=2000;
    g.mother={...g.mother,alive:true,age:65,ageAtBirth:30}; delete g.flags.sakit_mother;
    const ev=sickParentEvent(g);
    const open=ev?normalizePending(g,ev).choices:[];
    if (open.length<2) v18++;
    v18 += open.filter(c=>choiceLockReason(g,c)).length;
  }
  tests.push({name:"Mak Masuk Wad (tunai RM0) kurang 2 pilihan terbuka", violations:v18, detail:"kes disengajakan"});
  // 19. SPM 4 kredit, Bahasa Melayu gred D
  let v19=0;
  { const g=simBase(); g.age=18;
    const marks=[45,60,60,60,60,30,30,30];
    g.spm=evaluateSpm(SPM_SUBJECTS.map((subject,i)=>({subject,mark:marks[i],grade:gradeOf(marks[i])})),1);
    const labels=pathEvent(g).choices.map(c=>c.label);
    v19 += labels.filter(l=>/Matrikulasi|Diploma|STPM/.test(l)).length;
    if (labels.length<2) v19++;
  }
  tests.push({name:"SPM 4 kredit BM gred D: kad Matrikulasi/Diploma/STPM dipapar", violations:v19, detail:"fallback terbuka mesti ≥2"});
  /* ===== Draft 2.1: ujian belanja nampak ===== */
  const reconcileOk=(g:Game)=>{
    const f=g.lastFinanceSummary; if(!f) return false;
    const expected=f.cashStart+f.income+f.loanIn-f.totalExpenses-f.debtPaid-f.assetBuy+f.assetSell;
    return Math.abs(expected-f.cashEnd)<=1 && f.cashEnd===Math.max(0,g.cash) && g.cash>=0;
  };
  let vBelanja=0, vRecon=0, vSummary=0;
  { /* kanak-kanak 6→12 dan remaja 13→17: belanja >0, tunai kekal kecil */
    let g=simBase(); g.age=6; g.cash=0; g.job=null; g.studying=null;
    for(let y=0;y<11;y++){ g.pending=null; g.eventQueue=[]; g.scheduled=[];
      g=ageUp(g);
      if(!g.lastFinanceSummary) vSummary++;
      else { if(g.lastFinanceSummary.totalExpenses<=0) vBelanja++;
        if(!reconcileOk(g)) vRecon++; }
      if(g.age<=12 && g.cash>2600) vBelanja++;
      if(g.age<=17 && g.cash>8000) vBelanja++;
    }
  }
  { /* dewasa bekerja & gig & pelajar: belanja asas >0 dan reconcile */
    for(const mode of ["kerja","gig","pelajar-ptptn","pelajar-keluarga","pencen"]){
      let g=simBase(); g.age=mode==="pencen"?61:29; g.cash=3000;
      g.stats={...g.stats,kesihatan:80,disiplin:60};
      if(mode==="kerja"){ g.job={title:"Guru",salary:38400,yearsExp:2,formal:true}; g.studying=null; }
      else if(mode.startsWith("pelajar")){ g.age=20; g.job=null;
        g.studying={...studyingFor("diploma"),funding:mode==="pelajar-ptptn"?"ptptn":"keluarga",
          yearlyLoan:mode==="pelajar-ptptn"?8000:0}; }
      else if(mode==="pencen"){ g.job=null; g.studying=null; g.retired=true; g.kwsp=60000; }
      else { g.job=null; g.studying=null; g.financeMode="gig"; }
      for(let y=0;y<4;y++){ g.pending=null; g.eventQueue=[]; g.scheduled=[];
        if(mode.startsWith("pelajar")&&!g.studying)
          g.studying={...studyingFor("diploma"),funding:mode==="pelajar-ptptn"?"ptptn":"keluarga",yearlyLoan:mode==="pelajar-ptptn"?8000:0};
        if(mode==="gig"){ g.job=null; g.studying=null; }
        g=ageUp(g);
        const f=g.lastFinanceSummary;
        if(!f){ vSummary++; continue; }
        if(f.totalExpenses<=0) vBelanja++;
        if(mode==="kerja"&&!(f.expenses["Rumah / sewa"]>0&&f.expenses["Makan"]>0
          &&f.expenses["Transport"]>0&&f.expenses["Bil dan telefon"]>0)) vBelanja++;
        if(mode==="pelajar-ptptn"&&f.loanIn<=0) vBelanja++;
        if(mode==="pelajar-keluarga"&&(f.loanIn>0||!f.incomeLabel.includes("keluarga"))) vBelanja++;
        if(!reconcileOk(g)) vRecon++;
        if(g.dead) break;
      }
    }
  }
  tests.push({name:"Umur 7+ berpendapatan tetapi belanja tahunan RM0 / tunai kanak-kanak melampau", violations:vBelanja, detail:"kanak-kanak, remaja, kerja, gig, pelajar PTPTN/keluarga, pencen"});
  tests.push({name:"Perubahan tunai tahunan tidak reconcile (toleransi RM1)", violations:vRecon, detail:"tunai akhir = awal + pendapatan + pinjaman − belanja − bayar hutang − beli aset + jual aset"});
  tests.push({name:"Ringkasan Tahun Lepas tiada selepas tick kewangan pertama umur 7+", violations:vSummary, detail:"lastFinanceSummary disemak tiap tahun simulasi"});
  let vNpcCash=0, vNpcSalary=0, vNpcSpend=0;
  { const rng=mulberry32(20261225);
    for(let i=0;i<2000;i++){ const c=makeCharacter(rng,{});
      if(c.cash>npcCashCap(c.age)) vNpcCash++;
      if(c.job&&c.salary>npcSalaryCap(c.job)) vNpcSalary++;
    }
    const counters={interactions:0,conflicts:0,moves:0,births:0,deaths:0};
    for(let i=0;i<300;i++){ const c=makeCharacter(rng,{age:rInt(rng,8,70)});
      tickNpc(c,rng,counters,false);
      if(c.alive&&c.cash>npcCashCap(c.age)) vNpcCash++;
      if(c.alive&&c.job&&c.salary>npcSalaryCap(c.job)) vNpcSalary++;
      if(c.alive&&c.age>=7&&Object.values(c.lastExpenses||{}).reduce((a,b)=>a+b,0)<=0) vNpcSpend++;
    }
  }
  tests.push({name:"Tunai kanak-kanak NPC melebihi had duit poket", violations:vNpcCash, detail:"2,000 NPC dijana + 300 tick tahunan"});
  tests.push({name:"Gaji bulanan NPC melebihi had munasabah pekerjaan", violations:vNpcSalary, detail:"gaji NPC disimpan bulanan, had = 2× gaji mula pekerjaan"});
  tests.push({name:"NPC umur 7+ tiada belanja tahunan direkod", violations:vNpcSpend, detail:"lastExpenses NPC selepas tick"});
  /* ===== Draft 2.3: ujian populasi & butang + NPC ===== */
  { let vPop=0; const details:string[]=[];
    const contexts:{age:number;studying?:boolean;job?:boolean;retired?:boolean}[]=[
      {age:3},{age:9},{age:15},{age:20,studying:true},{age:30,job:true},{age:30},{age:68,retired:true}];
    for (const ctx of contexts){
      const g=simBase(); g.age=ctx.age; g.npcs=[]; g.spouseId=null; g.childrenCount=0;
      g.tierCCount=TIER_C_AGGREGATE; g.npcCounter=0; g.timeline=[]; g.transactions=[];
      g.studying=ctx.studying?studyingFor("diploma"):null;
      g.job=ctx.job?{title:"Guru",salary:38400,yearsExp:3,formal:true}:null;
      g.retired=!!ctx.retired; g.friendMet=ctx.age>=7; g.friend.age=ctx.age;
      g.mother={...g.mother,age:ctx.age+30,ageAtBirth:30};
      g.father={...g.father,age:ctx.age+32,ageAtBirth:32};
      ensureNpcPopulation(g,mulberry32(2300+ctx.age),Infinity);
      const v=validateNpcPopulation(g); vPop+=v.violations;
      details.push(`umur ${ctx.age}: ${v.detail}`);
      if (ctx.age<13&&g.npcs.some(n=>npcActive(n)&&["Rakan sekerja","Bos","Pasangan"].includes(n.relationToPlayer))) vPop++;
      if (ctx.age<=6&&g.npcs.some(n=>npcActive(n)&&n.relationToPlayer==="Kawan sekolah")) vPop++;
    }
    tests.push({name:"Populasi NPC ikut umur: ID/nama unik, umur hubungan masuk akal, cap Tier A/B",
      violations:vPop, detail:details.join(" · ")});
  }
  { let vBtn=0; let g=simBase(); g.age=30; g.npcs=[]; g.spouseId=null; g.childrenCount=0;
    g.tierCCount=TIER_C_AGGREGATE; g.npcCounter=0; g.timeline=[]; g.transactions=[];
    g.studying=null; g.retired=false;
    g.job={title:"Guru",salary:38400,yearsExp:3,formal:true};
    ensureNpcPopulation(g,mulberry32(777),Infinity);
    let lastId="";
    for (let i=0;i<90;i++){ const res=addNpcByButton(g); g=res.g; lastId=res.id;
      if (!g.npcs.some(n=>n.id===lastId&&npcActive(n))) vBtn++; }
    const v=validateNpcPopulation(g); vBtn+=v.violations;
    const saved=savedGameForSave(g);
    if (!saved.npcs.some(n=>n.id===lastId)) vBtn++;            /* kekal dalam save */
    if (saved.npcs.some(n=>n.tier==="C")) vBtn++;              /* Tier C agregat sahaja */
    const reloaded=migrateSave(JSON.parse(JSON.stringify(saved)));
    if (!reloaded.npcs.some(n=>n.id===lastId)) vBtn++;         /* kekal selepas tutup/buka */
    vBtn+=validateNpcPopulation(reloaded).violations;
    tests.push({name:"Butang + NPC ×90: NPC sah, cap tidak melebihi, kekal dalam save",
      violations:vBtn, detail:`${v.detail} · save ${Math.round(JSON.stringify(saved).length/1024)}KB`});
  }
  { const raw:any=JSON.parse(JSON.stringify(current));
    raw.npcs=[...(raw.npcs||[]).filter((n:any)=>n.tier!=="C"),
      ...Array.from({length:160},(_,i)=>({id:"lama-c-"+i,name:"Penduduk Lama "+i,age:40,alive:true,tier:"C"}))];
    const t0=performance.now();
    const loaded=migrateSave(raw);
    const ms=Math.round(performance.now()-t0);
    let vBoot=0;
    if (loaded.npcs.some(n=>n.tier==="C")) vBoot++;
    if (loaded.npcs.filter(npcActive).length>TIER_A_CAP+TIER_B_CAP) vBoot++;
    if (ms>500) vBoot++;
    if (loaded.name!==current.name||loaded.age!==current.age) vBoot++; /* hidup tidak direset */
    tests.push({name:"Boot/migrasi save lama: tiada audit/ribuan NPC, hidup tidak direset",
      violations:vBoot, detail:`migrateSave ${ms}ms · rekod NPC ${loaded.npcs.length} · Tier C agregat ±${loaded.tierCCount}`});
  }
  /* ===== Audit umur & kaitan cerita ===== */
  { let v=0;
    const ctxAt=(age:number):StoryCtx=>({age,state:"Sarawak",nameShort:"Watak",
      friendShort:"Kawan",friendAlive:false,friendMet:false,motherAlive:true,fatherAlive:true,
      spouseName:null,childCount:0,jobTitle:null,studying:false,retired:false,
      interest:"Muzik",talent:"Muzik",personality:[],siblingName:null,health:80,happy:70});
    const gigi=STORY_TEMPLATES.find(t=>t.text.includes("gigi susu kau mula longgar"));
    if(!gigi) v++;
    else { if(templateEligible(gigi,ctxAt(2))) v++;
      if(!templateEligible(gigi,ctxAt(6))) v++;
      if(!templateEligible(gigi,ctxAt(7))) v++; }
    for(const age of [0,1,2]){
      const bad=STORY_TEMPLATES.filter(t=>templateEligible(t,ctxAt(age))
        &&(["kerja","cinta","teknologi","persahabatan","sekolah","anak"].includes(t.cat)
          ||/mesej|telefon|lepak mamak|rakan sekerja|gigi susu.*cabut/i.test(t.text)));
      v+=bad.length;
      if(!STORY_TEMPLATES.some(t=>templateEligible(t,ctxAt(age)))) v++;
    }
    tests.push({name:"Template gigi susu eligible umur 2 / tiada template dewasa umur 0–2",
      violations:v, detail:"gigi longgar 6–9 tahun; pool bayi ikut tangga perkembangan"});
  }
  { let v=0;
    const ctxAt=(age:number):StoryCtx=>({age,state:"Sarawak",nameShort:"Watak",
      friendShort:"Kawan",friendAlive:false,friendMet:false,motherAlive:true,fatherAlive:true,
      spouseName:null,childCount:0,jobTitle:null,studying:false,retired:false,
      interest:"Muzik",talent:"Muzik",personality:[],siblingName:null,health:80,happy:70});
    const find=(s:string)=>STORY_TEMPLATES.find(t=>t.text.includes(s));
    const onlyAt=(s:string,age:number)=>{
      const t=find(s); if(!t){ v++; return; }
      if(!templateEligible(t,ctxAt(age))) v++;
      for(const a of [0,1,2,3,4,5,6]) if(a!==age&&templateEligible(t,ctxAt(a))) v++;
    };
    /* perkataan pertama: umur 1 sahaja, satu perkataan, tiada ayat/tanya */
    onlyAt("Perkataan pertama kau",1);
    const perkataan=find("Perkataan pertama kau");
    if(perkataan&&/\bayat\b|\btanya\b/i.test(perkataan.text)) v++;
    onlyAt("gabung dua perkataan",2);
    onlyAt("Langkah pertama kau",1);
    /* ayat pendek + tanya kenapa: umur 3 ke atas sahaja */
    const ayatPendek=find("Ayat pendek tiga empat perkataan");
    if(!ayatPendek) v++;
    else { if(templateEligible(ayatPendek,ctxAt(2))) v++;
      if(!templateEligible(ayatPendek,ctxAt(3))) v++;
      if(!/kenapa/i.test(ayatPendek.text)) v++; }
    /* gigi pertama tumbuh: 0–1 sahaja */
    const gigiPertama=find("Gigi pertama kau");
    if(!gigiPertama) v++;
    else { if(!templateEligible(gigiPertama,ctxAt(0))) v++;
      if(!templateEligible(gigiPertama,ctxAt(1))) v++;
      if(templateEligible(gigiPertama,ctxAt(2))) v++; }
    /* milestone umur 0 tidak muncul semula pada umur 2 */
    for(const t of STORY_TEMPLATES.filter(t=>t.min===0&&t.max===0))
      if(templateEligible(t,ctxAt(2))) v++;
    for(const s of ["kenal suara dan muka","berguling, duduk, merangkak"]){
      const t=find(s); if(!t||templateEligible(t,ctxAt(2))) v++; }
    /* pool tepat-umur 0–5 tidak kosong */
    for(const age of [0,1,2,3,4,5])
      if(STORY_TEMPLATES.filter(t=>templateEligible(t,ctxAt(age))).length<3) v++;
    /* kawan maghrib minimum 7, berani minimum 6 */
    const maghrib=find("main sampai azan maghrib");
    if(!maghrib||maghrib.min<7) v++;
    const berani=find("naik basikal jauh sikit");
    if(!berani||berani.min<6) v++;
    /* nota gotong-royong generik dibuang pada umur 1 dan 5, semua laluan */
    const gotong="Gotong-royong kawasan tahun ni meriah — longkang bersih, jiran yang lama tak bertegur pun duduk makan semeja.";
    for(const age of [1,5]){
      if(worldNoteForPlayer(age,gotong)) v++;
      if(annualNoteForAge(age,gotong)) v++;
      if(cleanSavedTimelineText(age,gotong)) v++;
    }
    if(worldNoteForPlayer(10,gotong)) v++; /* 7–12 generik pun dibuang */
    if(!annualNoteForAge(10,"Kau tolong kutip sampah dengan Mak masa gotong-royong kawasan.")) v++;
    /* simpanan lama umur 1: ayat bug dibetulkan, gotong-royong dibuang */
    const lama=cleanSavedTimelineText(1,
      "Perkataan pertama kau keluar tahun ni, dan orang rumah ulang ayat tu berkali-kali macam lagu. Lepas tu kau mula tunjuk semua benda dan tanya dengan bunyi sendiri. "+gotong);
    if(!/satu perkataan je/.test(lama)) v++;
    if(/ulang ayat tu|tanya dengan bunyi sendiri|gotong-royong|longkang/i.test(lama)) v++;
    tests.push({name:"Tangga perkembangan 0–6 melompat peringkat / nota gotong-royong pada bayi",
      violations:v, detail:"perkataan pertama=1, gabung dua perkataan=2, ayat pendek+kenapa=3+, gigi pertama 0–1, langkah pertama=1, gotong-royong generik dibuang umur 1 & 5"});
  }
  { let v=0; const g=simBase(); g.age=5; g.friendMet=false;
    const jiran=makeCharacter(mulberry32(5),{name:"Jiran Jauh",age:60,relationToPlayer:"Jiran",
      tier:"B",closeness:20,trust:40});
    const datuk=makeCharacter(mulberry32(6),{name:"Datuk Rapat",age:70,relationToPlayer:"Datuk/Nenek",
      tier:"A",closeness:75,trust:80});
    if(npcNoteRelevant(g,jiran)) v++;
    if(!npcNoteRelevant(g,datuk)) v++;
    const g10=simBase(); g10.age=10;
    if(npcNoteRelevant(g10,jiran)) v++;
    /* kematian: orang asing/komuniti tidak diceritakan, datuk rapat ya */
    const jiranMati={...jiran,alive:false,deathAge:60,closeness:90};
    if(npcNoteRelevant(g10,jiranMati)) v++;
    if(npcDeathNoteRelevant(g10,jiranMati)) v++;
    const datukMati={...datuk,alive:false,deathAge:70};
    if(!npcDeathNoteRelevant(g10,datukMati)) v++;
    const kawanMati=makeCharacter(mulberry32(9),{name:"Kawan Sekolah Rapat",age:10,
      relationToPlayer:"Kawan sekolah",tier:"B",closeness:85,trust:85});
    kawanMati.alive=false; kawanMati.deathAge=10; kawanMati.metAge=7;
    if(!npcDeathNoteRelevant(g10,kawanMati)) v++;
    const samaNama={...datukMati,name:g10.name};
    if(npcDeathNoteRelevant(g10,samaNama)) v++;
    if(annualNoteForAge(5,"Jais mula berkebun dan hantar gambar pokok dia.")) v++;
    /* nama penuh kosong tanpa hubungan mesti dibuang pada semua umur */
    if(annualNoteForAge(10,"Muhammad Faiz bin Zakaria meninggal dunia pada umur 60.")) v++;
    if(annualNoteForAge(40,"Muhammad Faiz bin Zakaria meninggal dunia pada umur 60.")) v++;
    if(!annualNoteForAge(10,"Datuk/Nenek kau, Datuk Rapat, meninggal dunia pada umur 70.")) v++;
    /* frasa abstrak sistem: bawah 18 langsung tiada, dewasa pun label dibuang */
    for(const age of [4,5,10,17])
      for(const note of ["Fokus kawasan tahun ni: subsidi dan harga barang.",
          "Subsidi naik tahun ni.","Polisi baharu diumumkan.","Ekonomi kawasan perlahan.",
          "Politik tempatan berubah."])
        if(worldNoteForPlayer(age,note)||annualNoteForAge(age,note)) v++;
    if(worldNoteForPlayer(30,"Fokus kawasan tahun ni: subsidi dan harga barang.",
        {job:true,renting:true})) v++;
    if(!worldNoteForPlayer(30,"Harga barang dapur naik terasa masa kau beli keperluan rumah bulan ni.",
        {job:true,renting:true})) v++;
    /* banjir generik negeri untuk kanak-kanak dibuang; versi rutin kekal */
    if(worldNoteForPlayer(4,"Banjir kilat di Sarawak. Jalan bertakung dan kedai tutup awal.")) v++;
    if(annualNoteForAge(4,"Banjir kilat di Sarawak. Jalan bertakung dan kedai tutup awal.")) v++;
    const g4=simBase(); g4.age=4; g4.state="Sarawak";
    const banjirKonkrit=concreteWorldNoteForPlayer(g4,
      "Banjir kilat di Sarawak. Jalan bertakung dan kedai tutup awal.");
    if(!banjirKonkrit||!/tadika/.test(banjirKonkrit)) v++;
    tests.push({name:"Ayat dunia abstrak / banjir generik / kematian orang asing masuk log",
      violations:v, detail:"bawah 18 tiada subsidi/polisi/ekonomi/politik; kematian hanya orang rapat disebut hubungan"});
  }
  { let v=0;
    /* NPC baharu tidak bernama sama pemain/ibu bapa/kawan; simpanan lama ditukar nama */
    for(const age of [5,10,15,30]){
      const g=simBase(); g.age=age; g.npcs=[]; g.spouseId=null; g.childrenCount=0;
      g.tierCCount=TIER_C_AGGREGATE; g.npcCounter=0;
      g.job=age===30?{title:"Guru",salary:38400,yearsExp:3,formal:true}:null;
      g.studying=null; g.retired=false;
      ensureNpcPopulation(g,mulberry32(3100+age),Infinity);
      const reserved=reservedPersonNames(g);
      if(g.npcs.some(n=>npcActive(n)&&reserved.has(n.name))) v++;
      v+=validateNpcPopulation(g).violations;
    }
    const g=simBase(); g.age=10;
    const dup=makeCharacter(mulberry32(11),{name:g.name,age:60,relationToPlayer:"Jiran",
      tier:"B",closeness:20,trust:40});
    g.npcs=[dup];
    if(validateNpcPopulation(g).violations===0) v++;
    ensureNpcPopulation(g,mulberry32(12),0);
    if(dup.name===g.name) v++;
    tests.push({name:"NPC bernama sama pemain/ibu bapa/kawan rapat",
      violations:v, detail:"penjanaan populasi umur 5/10/15/30 + nama pendua simpanan lama ditukar"});
  }
  { let v=0; const g=simBase();
    g.age=2; const keys2=visibleStats(g).map(m=>m.key).sort().join(",");
    if(keys2!=="kebahagiaan,kesihatan") v++;
    g.age=5; const s5=visibleStats(g);
    if(!s5.some(m=>m.label==="Perkembangan")) v++;
    if(s5.some(m=>m.key==="penampilan"||m.key==="disiplin")) v++;
    g.age=10; const s10=visibleStats(g);
    if(!s10.some(m=>m.key==="disiplin")) v++;
    if(s10.some(m=>m.key==="penampilan")) v++;
    tests.push({name:"visibleStats umur 2 bukan hanya Bahagia + Kesihatan",
      violations:v, detail:"Perkembangan 3–6, Disiplin 7+, Rupa 12+"});
  }
  { let v=0; const g=simBase(); g.age=20; g.job={title:"Guru",salary:38400,yearsExp:2,formal:true};
    g.seen=["lesen-motor","lesen-kereta"]; g.lastSeen={"lesen-motor":18,"lesen-kereta":18};
    delete g.flags.lesen_motor; delete g.flags.lesen_kereta;
    if(!eligibleEvents(g).some(e=>e.id==="lesen-motor")) v++;
    g.lastSeen={"lesen-motor":19};
    if(eligibleEvents(g).some(e=>e.id==="lesen-motor")) v++;
    g.age=40; g.lastSeen={};
    if(!eligibleEvents(g).some(e=>e.id==="lesen-motor")) v++;
    g.age=50;
    if(!eligibleEvents(g).some(e=>e.id==="lesen-kereta")) v++;
    g.flags.lesen_motor=true;
    if(eligibleEvents(g).some(e=>e.id==="lesen-motor")) v++;
    tests.push({name:"Lesen tidak muncul semula selepas tangguh / had umur terlalu pendek",
      violations:v, detail:"cooldown 2 tahun, motor sampai 45, kereta sampai 55"});
  }
  { let v=0; const g=simBase(); g.age=30; g.job={title:"Guru",salary:38400,yearsExp:5,formal:true};
    g.cash=20000; g.lastSeen={}; g.seen=[];
    g.flags.ada_rumah=true;
    if(tinggalMenyewa(g)) v++;
    if(eligibleEvents(g).some(e=>e.id==="sewa-naik")) v++;
    delete g.flags.ada_rumah; g.mother.alive=false; g.father.alive=false;
    if(!eligibleEvents(g).some(e=>e.id==="sewa-naik")) v++;
    /* dating & bila-kahwin bila sudah ada pasangan */
    const sp=makeCharacter(mulberry32(7),{name:"Pasangan Ujian",age:29,relationToPlayer:"Pasangan",
      tier:"A",closeness:80,marital:"Bertunang",salary:3000});
    g.npcs=[sp]; g.spouseId=sp.id; g.mother.alive=true;
    if(eligibleEvents(g).some(e=>e.id==="dating"||e.id==="bila-kahwin")) v++;
    if(spouseContribution(sp)!==0) v++;
    sp.marital="Berkahwin";
    if(spouseContribution(sp)<=0) v++;
    /* soalan anak: anak dewasa/meninggal tidak kira */
    g.childrenCount=1;
    const kid=makeCharacter(mulberry32(8),{name:"Anak Ujian",age:25,relationToPlayer:"Anak",tier:"A",closeness:80});
    g.npcs=[sp,kid];
    if(eligibleEvents(g).some(e=>e.id==="anak-soalan")) v++;
    kid.age=8;
    if(!eligibleEvents(g).some(e=>e.id==="anak-soalan")) v++;
    tests.push({name:"Guard sewa-naik/dating/bila-kahwin/soalan anak & pendapatan tunang",
      violations:v, detail:"rumah sendiri, pasangan sedia ada, anak tanggungan hidup bawah 18"});
  }
  { let v=0; const g=simBase(); g.age=35; g.cash=0; g.debtFamily=0;
    g.flags.pelaburan=5000;
    const inc=applyInvestmentResult(g,-700);
    if(inc!==0||Number(g.flags.pelaburan)!==4300||g.debtFamily!==0||g.cash!==0) v++;
    if(applyInvestmentResult(g,300)!==300||Number(g.flags.pelaburan)!==4300) v++;
    tests.push({name:"Kerugian pelaburan jadi hutang keluarga, bukan kurangkan pokok",
      violations:v, detail:"pokok RM5,000 − RM700 = RM4,300, hutang kekal RM0"});
  }
  { let v=0;
    for(const startAge of [11,14]){
      const g=simBase(); g.age=startAge; g.cash=0; g.job=null; g.studying=null;
      g.pending=null; g.eventQueue=[]; g.scheduled=[];
      const after=ageUp(g); const f=after.lastFinanceSummary;
      if(!f) v++;
      else { for(const k of ["Makan","Pendidikan","Transport","Gaya hidup","Rumah / sewa"])
          if(f.expenses[k]) v++;
        if(!f.expenses["Jajan kantin"]) v++;
        if(f.totalExpenses>=f.income) v++; /* mesti ada ruang simpan */
        if(!/tanggung/.test(f.note)||!/simpan|tabung/.test(f.note)) v++;
        if(!reconcileOk(after)) v++; }
    }
    /* ringkasan lama gaya screenshot dipetakan semula, jumlah kekal */
    const lama=sanitizeChildFinanceSummary({age:12,income:420,
      incomeLabel:"Duit poket ibu bapa",
      expenses:{"Makan":203,"Pendidikan":78,"Gaya hidup":70,"Transport":39},
      totalExpenses:390,debtPaid:0,loanIn:0,assetBuy:0,assetSell:0,
      cashChange:30,cashStart:0,cashEnd:30,note:"lama"},true);
    if(lama.totalExpenses!==390) v++;
    for(const k of ["Makan","Pendidikan","Transport","Gaya hidup"])
      if(lama.expenses[k]) v++;
    if(!lama.expenses["Jajan kantin"]||!lama.expenses["Mainan / alat tulis"]) v++;
    tests.push({name:"Belanja duit poket 7–17 dilabel makan/sekolah/transport sendiri / habis semua",
      violations:v, detail:"ibu bapa tanggung asas; poket untuk jajan/barang kecil + simpan; ringkasan lama dipetakan"});
  }
  { let v=0; const g=simBase(); g.age=30; g.cash=100000;
    const ev=normalizePending(g,{id:"dunia-ujian",category:"Dunia",title:"Ujian",text:"Ujian",
      choices:[1,2,3,4].map(i=>({label:"Bayar "+i,outcome:"",eff:{cash:-100}}))
        .concat([{label:"Percuma",outcome:"",eff:{stats:{disiplin:1}}}])});
    if(ev.choices.length!==4) v++;
    if(!ev.choices.some(c=>!(c.eff.cash&&c.eff.cash<0))) v++;
    let g2=simBase(); g2.age=59; g2.cash=5000; g2.job=null; g2.retired=false;
    g2.studying={...studyingFor("ijazah"),funding:"keluarga",yearsLeft:2};
    g2.stats={...g2.stats,kesihatan:90};
    g2.pending=null; g2.eventQueue=[]; g2.scheduled=[];
    g2=ageUp(g2);
    if(g2.age!==60||g2.retired||!g2.studying) v++;
    tests.push({name:"Popup Dunia buang pilihan percuma / pencen potong pengajian umur 60",
      violations:v, detail:"maksimum 4 pilihan dengan 1 percuma; pencen tunggu tamat belajar"});
  }
  { let v=0;
    /* peraturan nama log: orang pinggiran peranan sahaja tanpa nama,
       orang rapat teras peranan + nama pertama sahaja */
    const g=simBase(); g.age=8; g.spouseId=null;
    const jiran=makeCharacter(mulberry32(21),{name:"Adam Syahmi bin Zakaria",age:38,
      relationToPlayer:"Jiran",tier:"B",closeness:90,trust:80});
    for(const note of ["Adam Syahmi bin Zakaria berpindah dari Perak ke Pahang",
        "Adam Syahmi bin Zakaria berkahwin","Adam Syahmi bin Zakaria bercerai",
        "Adam Syahmi bin Zakaria dapat anak ke-2","Adam Syahmi bin Zakaria naik pangkat/gaji sebagai Guru",
        "Adam Syahmi bin Zakaria beli rumah di Pahang"])
      if(npcNotableStory(g,jiran,note)) v++;
    const entry=npcEntryStory(g,jiran);
    if(entry!=="Ada jiran baharu berpindah masuk dekat rumah kau tahun ni.") v++;
    if(/Adam|Syahmi|Zakaria|bin/.test(entry)) v++;
    const cikgu=makeCharacter(mulberry32(22),{name:"Siti Mariam binti Hassan",age:58,
      relationToPlayer:"Cikgu",tier:"B",closeness:80,trust:80});
    if(npcNotableStory(g,cikgu,"Siti Mariam binti Hassan berkahwin")) v++;
    const cikguBersara=npcNotableStory(g,cikgu,"Siti Mariam binti Hassan bersara daripada kerja Guru");
    if(!cikguBersara||!/^Cikgu kau bersara/.test(cikguBersara)||/Siti|Mariam|binti/.test(cikguBersara)) v++;
    const kenalan=makeCharacter(mulberry32(23),{name:"Wei Jie bin Abdullah",age:30,
      relationToPlayer:"Kenalan gig",tier:"B",closeness:85,trust:80});
    const g30=simBase(); g30.age=30; g30.spouseId=null;
    if(npcNotableStory(g30,kenalan,"Wei Jie bin Abdullah berpindah dari Perak ke Pahang")) v++;
    if(/Wei|Jie|Abdullah|bin/.test(npcEntryStory(g30,kenalan))) v++;
    /* orang rapat teras: nama pertama sahaja, tiada bin/binti */
    const sepupu=makeCharacter(mulberry32(24),{name:"Aina Sofea binti Rosli",age:24,
      relationToPlayer:"Sepupu",tier:"A",closeness:80,trust:80});
    const sepupuAnak=npcNotableStory(g,sepupu,"Aina Sofea binti Rosli dapat anak ke-1");
    if(!sepupuAnak||!/^Mak cerita sepupu kau, Aina, baru dapat anak/.test(sepupuAnak)) v++;
    if(sepupuAnak&&/Sofea|Rosli|binti/.test(sepupuAnak)) v++;
    const sepupuPindah=npcNotableStory(g30,sepupu,"Aina Sofea binti Rosli berpindah dari Perak ke Pahang");
    if(!sepupuPindah||!/^Sepupu kau, Aina, berpindah ke Pahang/.test(sepupuPindah)) v++;
    const kawan=makeCharacter(mulberry32(25),{name:"Hakim bin Rosli",age:30,
      relationToPlayer:"Kawan lama",tier:"B",closeness:85,trust:85});
    const kawanKahwin=npcNotableStory(g30,kawan,"Hakim bin Rosli berkahwin");
    if(!kawanKahwin||!/^Kawan rapat kau, Hakim, baru berkahwin/.test(kawanKahwin)) v++;
    if(kawanKahwin&&/Rosli|bin/.test(kawanKahwin)) v++;
    /* pool ayat: kawan sebaya kanak-kanak tiada ayat penat/kurang sihat,
       jiran dewasa peranan sahaja tanpa nama */
    const sebaya=makeCharacter(mulberry32(26),{name:"Hakim bin Rosli",age:9,
      relationToPlayer:"Kawan sekolah",tier:"B",closeness:80,trust:80});
    const poolSebaya=npcLifePool(g,sebaya).join(" ");
    if(/kurang sihat|nampak penat|jaga makan/.test(poolSebaya)) v++;
    if(/Rosli|bin/.test(poolSebaya)) v++;
    const poolJiran=npcLifePool(g30,jiran).join(" ");
    if(/Adam|Syahmi|Zakaria|bin/.test(poolJiran)) v++;
    if(!/Jiran sebelah kau/.test(poolJiran)) v++;
    tests.push({name:"Nota NPC jiran/kenalan/cikgu ada nama atau bin/binti dalam log",
      violations:v, detail:"pinggiran peranan sahaja; sepupu/kawan rapat nama pertama; berita keluarga kanak-kanak melalui Mak"});
  }
  { let v=0;
    /* event kenduri umur 8: ikut Mak/Ayah, tiada kos/buah tangan/
       ucap tahniah tergantung, outcome bawa konteks kenduri sendiri */
    const g=simBase(); g.age=8; g.seen=[]; g.lastSeen={};
    const kanak=EVENTS.find(e=>e.id==="jiran-kenduri-kanak");
    const dewasa=EVENTS.find(e=>e.id==="jiran-kenduri");
    if(!kanak||!dewasa) v++;
    else {
      if(kanak.min!==8||kanak.max!==12) v++;
      if(dewasa.min<13) v++;
      if(!eligibleEvents(g).some(e=>e.id==="jiran-kenduri-kanak")) v++;
      if(eligibleEvents(g).some(e=>e.id==="jiran-kenduri")) v++;
      for(const c of kanak.choices){
        if(c.eff.cash&&c.eff.cash<0) v++;
        if(/buah tangan|ucap tahniah/i.test(c.label+" "+c.outcome)) v++;
        const out=fill(c.outcome,g);
        if(!/kenduri/i.test(out)) v++;
        if(!/Mak|Ayah/.test(out)) v++;
      }
      for(const c of dewasa.choices)
        if(!/kenduri/i.test(c.outcome)) v++;
    }
    tests.push({name:"Event kenduri umur 8 ada kos tunai/buah tangan/ucap tahniah tergantung",
      violations:v, detail:"8–12 ikut Mak/Ayah tanpa kos; outcome sebut kenduri + Mak/Ayah; versi 13+ kekal"});
  }
  { let v=0;
    /* simpanan lama gaya screenshot dibersihkan, log kelahiran kekal */
    const lama=cleanSavedTimelineText(8,
      "Mak cerita kisah zaman muda dia masa makan malam. Adam Syahmi bin Zakaria berpindah dari Perak ke Pahang. Kau singgah, ucap tahniah dan borak sikit. Jiran tu nampak gembira kau datang.");
    if(/Adam|Syahmi|Zakaria|bin|berpindah dari/.test(lama)) v++;
    if(!/Mak cerita kisah zaman muda/.test(lama)) v++;
    if(!/kenduri jiran/.test(lama)) v++;
    const lahir=cleanSavedTimelineText(0,"Nama aku Adam Syahmi bin Zakaria. Mak dukung kau sepanjang hari.");
    if(!/Nama aku Adam Syahmi bin Zakaria/.test(lahir)) v++;
    const jiranLama=cleanSavedTimelineText(8,
      "Kau berkenalan dengan Adam Syahmi bin Zakaria, jiran baharu di Pahang.");
    if(jiranLama!=="Ada jiran baharu berpindah masuk dekat rumah kau tahun ni.") v++;
    if(annualNoteForAge(8,"Adam Syahmi bin Zakaria berpindah dari Perak ke Pahang.")) v++;
    tests.push({name:"Log lama laporan nama penuh bin/binti kekal dalam simpanan",
      violations:v, detail:"ayat berpindah/berkahwin nama penuh tanpa hubungan dibuang; Nama aku... kekal"});
  }
  { /* 120 hidup baharu sampai umur 10: agihan varian kawan pertama */
    let v=0; const rng=mulberry32(20260707);
    const memory:VariantMemory={}; const counts:Record<string,number>={};
    let noPopup=0;
    const popupIds=FRIEND_VARIANTS.map(x=>`kawan-pertama:${x.id}`);
    const beatIds=FRIEND_BEAT_VARIANTS.map(x=>`kawan-pertama:${x.id}`);
    for (let life=0;life<120;life++){
      const state=rPick(rng,STATES);
      const beat=rng()<0.28;
      const id=pickVariantId(beat?beatIds:popupIds,rng,memory);
      recordVariantSeen(id,memory);
      counts[id]=(counts[id]||0)+1;
      if (beat) noPopup++;
      const fn=randomFriendName(state);
      if (/\s(Anak|ak)\s/.test(fn.full)&&state!=="Sarawak") v++;
      if (state==="Sabah"&&/\s(Anak|ak)\s/.test(fn.full)) v++;
    }
    const maxCount=Math.max(...Object.values(counts));
    if (maxCount/120>0.2) v++;
    if (noPopup/120<0.15||noPopup/120>0.45) v++;
    if (Object.keys(counts).length<14) v++;
    /* audit pilihan: tiada ulang keadaan teks / komitmen melampau,
       tiap varian ada pilihan pendiam tanpa hukuman stat */
    const dummy=clone(current);
    for (const variant of FRIEND_VARIANTS){
      const choices=variant.choices(dummy,"Kawan");
      if (choices.length<3) v++;
      for (const c of choices)
        if (/tiap(-tiap)? petang|duduk sebelah dia dalam kelas|kongsi bekal/i.test(c.label)) v++;
      const quiet=choices[choices.length-1];
      if (Object.values(quiet.eff.stats||{}).some(x=>(x as number)<0)) v++;
      if ((quiet.eff.friend||0)<=0||(quiet.eff.friend||0)>=40) v++;
    }
    const dist=Object.entries(counts).sort((a,b)=>b[1]-a[1])
      .map(([id,n])=>`${id.replace("kawan-pertama:","")}:${n}`).join(" ");
    tests.push({name:"120 hidup: varian kawan pertama mendominasi / template bekal lama / nama tak selaras negeri",
      violations:v,
      detail:`tiada popup ${noPopup}/120 · maks ${maxCount}/120 · ${dist}`});
  }
  { /* Kad Saat Terakhir emoji orang mati: simpanan gaya screenshot
       (meninggal 79, pencen, ayat sistem lama) mesti jadi ayat manusia
       + gelaran/status logik. Popup versi gambar roh cahaya (v3) dan
       merpati (v2) yang sudah ditutup tidak menghalang kad emoji
       keluar sekali; lepas ditanda versi baharu, muat semula tidak
       paksa popup lagi. */
    let v=0; const g=simBase();
    g.age=79; g.dead=true; g.retired=true; g.job=null; g.lastJob="Rider Tetap";
    g.status="Bersara"; g.deathCause="Kesihatan jatuh ke sifar.";
    g.stats={...g.stats,kesihatan:0,kebahagiaan:95};
    g.mother={...g.mother,alive:false,closeness:40};
    g.father={...g.father,alive:false,closeness:35};
    g.childrenCount=0; g.everMarried=false; g.spouseId=null;
    g.flags={...g.flags,arc_hutang_tamat:true,saat_terakhir_dilihat_v2:true,
      saat_terakhir_roh_dilihat_v3:true};
    delete g.flags[DEATH_CARD_FLAG];
    if (DEATH_CARD_FLAG==="saat_terakhir_dilihat_v2"
      || DEATH_CARD_FLAG==="saat_terakhir_roh_dilihat_v3") v++;
    const tertinggi=STAT_META.map(m=>({label:m.label,value:g.stats[m.key]}))
      .sort((a,b)=>b.value-a.value)[0];
    if (tertinggi.label!=="Kebahagiaan"||tertinggi.value!==95) v++;
    if (/sifar/i.test(humanDeathCause(g))) v++;
    if (!/usia tua/.test(humanDeathCause(g))) v++;
    if (lifeTitle(g)==="Anak Keluarga") v++;
    const gFam=clone(g); gFam.childrenCount=2;
    if (lifeTitle(gFam)!=="Tiang Keluarga") v++;
    if (finalWorkLabel(g)!=="Pencen, bekas Rider Tetap") v++;
    const gWork=clone(g); gWork.retired=false; gWork.status="Rider Tetap";
    gWork.job={title:"Rider Tetap",salary:24000,yearsExp:5,formal:true};
    if (!/masih bekerja pada umur 79/.test(finalWorkLabel(gWork))) v++;
    if (/Kisah hutang|Selesai/.test(legacyText(g))) v++;
    if (!/Hutang lama dengan kawan rapatnya akhirnya selesai dengan baik/.test(legacyText(g))) v++;
    if (/sifar/i.test(lastMomentText(g))) v++;
    const loaded=migrateSave(JSON.parse(JSON.stringify(g)));
    if (!loaded.dead || loaded.flags[DEATH_CARD_FLAG]) v++; /* kad mesti keluar sekali */
    loaded.flags[DEATH_CARD_FLAG]=true;
    const reloaded=migrateSave(JSON.parse(JSON.stringify(loaded)));
    if (!reloaded.flags[DEATH_CARD_FLAG]) v++; /* tutup + muat semula: tak paksa lagi */
    if (!/^\d{4} – \d{4}$/.test(lifeYearsLabel(loaded))) v++;
    tests.push({name:"Kad Saat Terakhir emoji orang mati simpanan lama: popup emoji sekali walau versi gambar roh dah ditutup, ayat/gelaran/pencen logik",
      violations:v, detail:`${lifeYearsLabel(loaded)} · ${deathCauseShort(g)} · ${lifeTitle(g)} · ${finalWorkLabel(g)} · tertinggi ${tertinggi.label} ${tertinggi.value}%`});
  }
  return tests;
}

/* ============================== API ============================== */

async function api(action:string, args:any):Promise<any> {
  const res = await fetch("actions", {
    method:"POST", headers:{"content-type":"application/json"},
    body: JSON.stringify({action, args}),
  });
  const json = await res.json().catch(()=>({}));
  if (!res.ok || json.error) throw new Error(json.error || ("HTTP "+res.status));
  return json.data;
}

/* ================= DRAFT 2.2.1 LOADING FIX: MIGRATION DEFENSIVE =================
   Save lama / separuh rosak tidak boleh throw dan sangkutkan boot.
   Semua field baharu & lama diberi default selamat; NPC dihadkan
   kepada bilangan selamat telefon dan Tier C TIDAK di-tick bertahun-
   tahun semasa boot (itu punca loading berat sebelum ini). */
const isObj = (v:any) => !!v && typeof v==="object" && !Array.isArray(v);
const asNum = (v:any, d=0) => Number.isFinite(Number(v)) ? Number(v) : d;
const asArr = (v:any):any[] => Array.isArray(v) ? v : [];
const asStrArr = (v:any):string[] => asArr(v).filter(x=>typeof x==="string");
function safePerson(v:any, fallbackName:string, playerAge:number, defaultAgeAtBirth:number):Person {
  const p = isObj(v) ? v : {};
  const ageAtBirth = Math.max(0, Math.min(90, asNum(p.ageAtBirth, defaultAgeAtBirth)));
  const name = typeof p.name==="string" && p.name.trim() ? p.name : fallbackName;
  const det = deterministicProfile(name);
  const religion:Religion = RELIGIONS.includes(p.religion) ? p.religion : det.religion;
  const religiosity = clamp(asNum(p.religiosity, det.religiosity));
  return {
    name, ageAtBirth,
    age: Math.max(0, Math.min(120, asNum(p.age, playerAge+ageAtBirth))),
    alive: typeof p.alive==="boolean" ? p.alive : true,
    health: clamp(asNum(p.health, 80)),
    closeness: clamp(asNum(p.closeness, 60)),
    deathAge: Number.isFinite(Number(p.deathAge)) && p.deathAge!==null && p.deathAge!==undefined
      ? Number(p.deathAge) : null,
    religion, religiosity,
    familyOpenness: clamp(asNum(p.familyOpenness, det.familyOpenness)),
    practices: asStrArr(p.practices).length ? asStrArr(p.practices)
      : practicesFor(religion,religiosity),
  };
}
/* Simpanan lama: betulkan hanya bahagian patronimik/datuk yang
   bertembung (cth "Rosli bin Rosli" + "Salmah binti Rosli"), secara
   deterministik ikut seed supaya muat semula tidak berubah lagi.
   Nama diberi watak/Mak/Ayah tidak ditukar. Teks log/memori yang
   menyebut nama penuh lama dikemas kini sekali. */
function deterministicNameReplacement(pool:string[], forbidden:Set<string>, seedKey:string):string {
  let h=0; for (let i=0;i<seedKey.length;i++) h=(h*31+seedKey.charCodeAt(i))>>>0;
  for (let i=0;i<pool.length;i++){
    const cand=pool[(h+i)%pool.length];
    if (!forbidden.has(nameKey(cand))) return cand;
  }
  return `${pool[h%pool.length]} ${pool[(h+1)%pool.length]}`;
}
function repairFamilyNames(g:any){
  if (!g || typeof g.name!=="string" || !g.mother || !g.father) return;
  const groups=familyGroupsOf(g as Game);
  const replacements:[string,string][]=[];
  const forbidden=new Set<string>();
  const playerParsed=parsePersonName(g.name,groups.father);
  const motherParsed=parsePersonName(g.mother.name||"",groups.mother);
  const fatherParsed=parsePersonName(g.father.name||"",groups.father);
  reserveNames(forbidden,playerParsed.given,motherParsed.given,fatherParsed.given);
  const setPatronymic=(person:any,parsed:ParsedName,newPat:string)=>{
    const old=person.name;
    person.name=`${parsed.given} ${parsed.connector} ${newPat}`;
    if (old!==person.name) replacements.push([old,person.name]);
    parsed.patronymic=newPat;
  };
  const repairParent=(person:any,parsed:ParsedName,group:NamaKumpulan,role:string)=>{
    if (parsed.patronymic){
      if (forbidden.has(nameKey(parsed.patronymic))){
        const pool=fatherFirstPool(group,person.religion||g.religion||"lain-lain");
        setPatronymic(person,parsed,deterministicNameReplacement(pool,forbidden,
          `${g.seed||0}|${role}|${person.name}`));
      }
      reserveNames(forbidden,parsed.patronymic);
    } else if (parsed.surname){
      reserveNames(forbidden,parsed.surname);
    }
  };
  /* Ayah dahulu: patronimiknya tidak boleh sama nama diberinya,
     Mak atau watak. Kemudian Mak: patronimiknya tidak boleh sama
     Ayah (nampak adik-beradik), datuk sebelah Ayah, Mak atau watak. */
  repairParent(g.father,fatherParsed,groups.father,"ayah");
  repairParent(g.mother,motherParsed,groups.mother,"mak");
  if ((groups.mother==="Cina"||groups.mother==="Sabah")
      && motherParsed.surname && fatherParsed.surname
      && nameKey(motherParsed.surname)===nameKey(fatherParsed.surname)){
    const pool=surnamePool(groups.mother);
    const next=deterministicNameReplacement(pool,forbidden,`${g.seed||0}|mak-surname|${g.mother.name}`);
    const old=g.mother.name;
    g.mother.name=groups.mother==="Cina"
      ? `${next} ${motherParsed.given}` : `${motherParsed.given} ${next}`;
    replacements.push([old,g.mother.name]);
    motherParsed.surname=next; reserveNames(forbidden,next);
  }
  const spouse=(g.npcs||[]).find((n:any)=>n.id===g.spouseId);
  const fatherOfChildGiven=g.gender==="Lelaki" ? playerParsed.given
    : spouse ? givenPartOf(spouse.name,spouse.familyBg) : "";
  for (const n of g.npcs||[]){
    if (!n || typeof n.name!=="string") continue;
    const group=(NAMA_KUMPULAN as string[]).includes(n.familyBg)
      ? n.familyBg as NamaKumpulan : groups.father;
    const parsed=parsePersonName(n.name,group);
    const rel=n.relationToPlayer;
    if (rel==="Datuk/Nenek" && n.gender==="Lelaki"){
      const side=n.grandparentSide==="Ayah" ? "Ayah" : "Mak";
      const parentParsed=side==="Ayah" ? fatherParsed : motherParsed;
      if (parentParsed.patronymic && nameKey(parsed.given)!==nameKey(parentParsed.patronymic)){
        /* datuk ikut patronimik tersimpan, bukan nama janaan lain */
        const old=n.name;
        let pat=parsed.patronymic;
        if (!pat || nameKey(pat)===nameKey(parentParsed.patronymic)
            || forbidden.has(nameKey(pat))){
          const forb=new Set(forbidden); reserveNames(forb,parentParsed.patronymic);
          pat=deterministicNameReplacement(
            fatherFirstPool(group,n.religion||g.religion||"lain-lain"),forb,
            `${g.seed||0}|datuk-${side}|${old}`);
        }
        n.name=`${parentParsed.patronymic} ${parsed.connector||"bin"} ${pat}`;
        replacements.push([old,n.name]);
        continue;
      }
      if (parentParsed.surname && parsed.surname
          && nameKey(parsed.surname)!==nameKey(parentParsed.surname)){
        const old=n.name;
        n.name=group==="Cina" ? `${parentParsed.surname} ${parsed.given}`
          : `${parsed.given} ${parentParsed.surname}`;
        replacements.push([old,n.name]);
        continue;
      }
    }
    if (!parsed.patronymic) continue;
    const mustFather=(rel==="Anak" && fatherOfChildGiven)
      || rel==="Adik-beradik" ? (rel==="Anak" ? fatherOfChildGiven : fatherParsed.given) : "";
    if (mustFather && nameKey(parsed.patronymic)!==nameKey(mustFather)){
      setPatronymic(n,parsed,mustFather);
    } else if (nameKey(parsed.patronymic)===nameKey(parsed.given)
        || ((rel==="Pasangan"||g.spouseId===n.id)
          && (nameKey(parsed.patronymic)===nameKey(fatherParsed.given)
            || nameKey(parsed.patronymic)===nameKey(playerParsed.given)))){
      const forb=new Set(forbidden); reserveNames(forb,parsed.given);
      setPatronymic(n,parsed,deterministicNameReplacement(
        fatherFirstPool(group,n.religion||g.religion||"lain-lain"),forb,
        `${g.seed||0}|${rel}|${n.name}`));
    }
  }
  if (!replacements.length) return;
  const sorted=[...new Map(replacements).entries()]
    .sort((a,b)=>b[0].length-a[0].length);
  const walk=(obj:any,key:string)=>{
    if (!obj || typeof obj!=="object") return;
    for (const k of Object.keys(obj)){
      if (["id","spouseId","lifeId","calon_pasangan_id"].includes(k)) continue;
      const v=obj[k];
      if (typeof v==="string"){
        let next=v;
        for (const [oldName,newName] of sorted)
          if (next.includes(oldName)) next=next.split(oldName).join(newName);
        if (next!==v) obj[k]=next;
      } else walk(v,k);
    }
    void key;
  };
  walk(g,"");
  if (spouse && typeof g.flags?.nama_pasangan==="string")
    g.flags.nama_pasangan=spouse.name;
}
function migrateSave(raw:any):Game {
  if (!isObj(raw) || typeof raw.name!=="string" || !raw.name.trim())
    throw new Error("Save lama tidak dapat dibaca");
  const g:any = {...raw};
  g.version = "3.0";
  g.tierCCount = Math.max(240, Math.min(360, asNum(g.tierCCount, TIER_C_AGGREGATE) || TIER_C_AGGREGATE));
  g.npcCounter = Math.max(0, asNum(g.npcCounter, 0));
  g.age = Math.max(0, Math.min(120, asNum(g.age, 0)));
  g.nameShort = typeof g.nameShort==="string" && g.nameShort ? g.nameShort : g.name.split(" ")[0];
  g.friendShort = typeof g.friendShort==="string" && g.friendShort ? g.friendShort : "Kawan";
  g.birthDate = typeof g.birthDate==="string" ? g.birthDate : "";
  /* simpanan lama tiada tahun lahir: anggarkan dari umur semasa sekali,
     lepas tu kekal dalam simpanan (untuk baris tahun pada kad Saat Terakhir) */
  g.birthYear = Number.isFinite(Number(g.birthYear)) && Number(g.birthYear)>1800
    ? Math.floor(Number(g.birthYear)) : new Date().getFullYear()-g.age;
  g.asalNama = typeof g.asalNama==="string" ? g.asalNama : "Campuran";
  /* Draft 3.0.2: agama save lama diinfer dari nama/asal, etnik tidak diubah */
  if (!RELIGIONS.includes(g.religion)){
    const groupHint = (NAMA_KUMPULAN as string[]).includes(g.asalNama) ? g.asalNama : undefined;
    const det = deterministicProfile(g.name, groupHint);
    g.religion = det.religion;
    if (!Number.isFinite(Number(g.religiosity))) g.religiosity = det.religiosity;
    if (!Number.isFinite(Number(g.familyOpenness))) g.familyOpenness = det.familyOpenness;
  }
  g.religiosity = clamp(asNum(g.religiosity,50));
  g.familyOpenness = clamp(asNum(g.familyOpenness,50));
  g.practices = asStrArr(g.practices).length ? asStrArr(g.practices)
    : practicesFor(g.religion,g.religiosity);
  g.campuran = !!g.campuran; g.merantau = !!g.merantau;
  g.friendGender = g.friendGender==="Perempuan" ? "Perempuan" : "Lelaki";
  g.gender = g.gender==="Perempuan" ? "Perempuan" : "Lelaki";
  g.state = STATES.includes(g.state) ? g.state : "Selangor";
  g.family = ["B40","M40","T20"].includes(g.family) ? g.family : "M40";
  g.status = typeof g.status==="string" ? g.status : schoolStatus(g.age);
  g.qualification = typeof g.qualification==="string" ? g.qualification : "Tiada SPM";
  g.arcStage = typeof g.arcStage==="string" ? g.arcStage : "Belum bermula";
  g.deathCause = typeof g.deathCause==="string" ? g.deathCause : "";
  g.talent = typeof g.talent==="string" ? g.talent : "Bakat";
  g.lifeId = typeof g.lifeId==="string" && g.lifeId ? g.lifeId
    : Math.random().toString(36).slice(2)+Date.now().toString(36);
  const rawStats = isObj(g.stats) ? g.stats : {};
  g.stats = {
    kesihatan:clamp(asNum(rawStats.kesihatan,75)), kebahagiaan:clamp(asNum(rawStats.kebahagiaan,65)),
    kepintaran:clamp(asNum(rawStats.kepintaran,50)), penampilan:clamp(asNum(rawStats.penampilan,50)),
    disiplin:clamp(asNum(rawStats.disiplin,50)), reputasi:clamp(asNum(rawStats.reputasi,50)),
  };
  for (const k of ["cash","kwsp","ptptn","debtFamily","debtCard","unemployedYears",
      "studyBoost","openingCash","txTotal","childrenCount"])
    g[k] = Math.max(0, asNum(g[k], 0));
  g.tookPtptn = !!g.tookPtptn; g.everFormal = !!g.everFormal;
  g.retired = !!g.retired; g.friendMet = !!g.friendMet; g.dead = !!g.dead;
  g.everMarried = !!g.everMarried;
  g.financeMode = typeof g.financeMode==="string" ? g.financeMode : "gig";
  g.lastJob = typeof g.lastJob==="string" ? g.lastJob : null;
  g.path = typeof g.path==="string" ? g.path : null;
  g.spouseId = typeof g.spouseId==="string" ? g.spouseId : null;
  g.seed = asNum(g.seed, 20261225) || 20261225;
  g.rngState = asNum(g.rngState, g.seed) || g.seed;
  g.startAge = Math.max(0, Math.min(120, asNum(g.startAge, 0)));
  g.worldYear = Math.max(0, asNum(g.worldYear, 0));
  g.slotsLeft = Math.max(0, Math.min(2, asNum(g.slotsLeft, 2)));
  g.mother = safePerson(g.mother, "Mak", g.age, 30);
  g.father = safePerson(g.father, "Ayah", g.age, 32);
  g.friend = safePerson(g.friend, g.friendShort, g.age, 0);
  g.friendTrait = TRAITS.includes(g.friendTrait) ? g.friendTrait : "Setia";
  g.flags = isObj(g.flags) ? {...g.flags} : {};
  g.lastSeen = isObj(g.lastSeen) ? {...g.lastSeen} : {};
  const rawCounters = isObj(g.npcCounters) ? g.npcCounters : {};
  g.npcCounters = { interactions:asNum(rawCounters.interactions), conflicts:asNum(rawCounters.conflicts),
    moves:asNum(rawCounters.moves), births:asNum(rawCounters.births), deaths:asNum(rawCounters.deaths) };
  /* field cerita / kewangan baharu — default kosong, bukan throw */
  g.seenStoryTemplateIds = asArr(g.seenStoryTemplateIds)
    .filter((s:any)=>isObj(s) && typeof s.id==="string")
    .map((s:any)=>({id:s.id, age:asNum(s.age)})).slice(-60);
  g.recentStoryCategories = asStrArr(g.recentStoryCategories).slice(-12);
  g.storyBeatHistory = asArr(g.storyBeatHistory).filter(isObj).slice(-120);
  g.recentEventCategories = asStrArr(g.recentEventCategories).slice(-12);
  g.lastFinanceSummary = isObj(g.lastFinanceSummary)
    ? sanitizeChildFinanceSummary(g.lastFinanceSummary, g.mother.alive||g.father.alive)
    : null;
  g.lastFinanceBeatAge = Number.isFinite(Number(g.lastFinanceBeatAge)) && g.lastFinanceBeatAge!==null
    && g.lastFinanceBeatAge!==undefined ? Number(g.lastFinanceBeatAge) : null;
  g.lastFinanceEventAge = Number.isFinite(Number(g.lastFinanceEventAge)) && g.lastFinanceEventAge!==null
    && g.lastFinanceEventAge!==undefined ? Number(g.lastFinanceEventAge) : null;
  g.transactions = asArr(g.transactions).filter(isObj).slice(-120);
  g.eventQueue = asStrArr(g.eventQueue).slice(0,50);
  g.scheduled = asArr(g.scheduled)
    .filter((s:any)=>isObj(s) && typeof s.id==="string")
    .map((s:any)=>({age:asNum(s.age), id:s.id})).slice(0,50);
  g.seen = asStrArr(g.seen);
  g.timeline = asArr(g.timeline)
    .filter((e:any)=>isObj(e) && typeof e.text==="string")
    .map((e:any)=>({...e, text:cleanSavedTimelineText(asNum(e.age), e.text)}))
    .filter((e:any)=>e.text.trim()).slice(0,400);
  g.activitiesUsed = asStrArr(g.activitiesUsed);
  g.focusLabels = asStrArr(g.focusLabels);
  g.activityNotes = asStrArr(g.activityNotes);
  g.personality = asStrArr(g.personality).slice(0,6);
  g.interests = asStrArr(g.interests).slice(0,6);
  g.job = isObj(g.job) && typeof g.job.title==="string"
    ? {...g.job, salary:Math.max(0,asNum(g.job.salary)), yearsExp:Math.max(0,asNum(g.job.yearsExp)),
       formal:!!g.job.formal}
    : null;
  g.studying = isObj(g.studying) && typeof g.studying.label==="string"
    ? {...g.studying, yearsLeft:Math.max(0,asNum(g.studying.yearsLeft,1)),
       totalYears:Math.max(1,asNum(g.studying.totalYears,1)),
       yearlyLoan:Math.max(0,asNum(g.studying.yearlyLoan)), yearlyNet:asNum(g.studying.yearlyNet)}
    : null;
  g.spm = isObj(g.spm) && Array.isArray(g.spm.subjects) ? g.spm : null;
  g.pending = isObj(g.pending) && Array.isArray(g.pending.choices) && g.pending.choices.length
    && g.pending.choices.every((c:any)=>isObj(c) && typeof c.label==="string")
    ? g.pending : null;
  /* NPC: sanitasi ringan + had selamat telefon (Tier A/B + pasangan
     diutamakan, Tier C maksimum 160). Lebihannya jadi ringkasan. */
  const rawNpcs = asArr(g.npcs).filter(isObj).map((n:any)=>{
    const npc:any = {...n};
    npc.id = typeof npc.id==="string" && npc.id ? npc.id
      : "npc-"+Math.random().toString(36).slice(2);
    npc.name = typeof npc.name==="string" && npc.name ? npc.name : "Penduduk";
    npc.entityKind = "human"; npc.species = "Manusia"; /* Draft 3.0 universal NPC */
    npc.age = Math.max(0, Math.min(120, asNum(npc.age, 30)));
    npc.alive = typeof npc.alive==="boolean" ? npc.alive : true;
    npc.tier = ["A","B","C"].includes(npc.tier) ? npc.tier : "C";
    npc.personality = asStrArr(npc.personality);
    npc.interests = asStrArr(npc.interests);
    npc.assets = asStrArr(npc.assets);
    npc.parents = asStrArr(npc.parents);
    npc.siblings = asStrArr(npc.siblings);
    npc.relations = asArr(npc.relations).filter(isObj).slice(0,20);
    npc.memory = asArr(npc.memory).filter(isObj).slice(-40);
    npc.history = asStrArr(npc.history).slice(-30);
    npc.children = Math.max(0, asNum(npc.children));
    npc.debt = Math.max(0, asNum(npc.debt));
    npc.ptptn = Math.max(0, asNum(npc.ptptn));
    npc.kwsp = Math.max(0, asNum(npc.kwsp));
    npc.salary = Math.max(0, asNum(npc.salary));
    if (npc.job && npc.salary>npcSalaryCap(npc.job)) npc.salary = Math.round(npc.salary/12);
    npc.cash = Math.min(npcCashCap(npc.age), Math.max(0, asNum(npc.cash)));
    npc.trust = clamp(asNum(npc.trust,50)); npc.closeness = clamp(asNum(npc.closeness,0));
    npc.relationToPlayer = typeof npc.relationToPlayer==="string" ? npc.relationToPlayer : "Penduduk latar";
    npc.marital = typeof npc.marital==="string" ? npc.marital : "Bujang";
    npc.education = typeof npc.education==="string" ? npc.education : "SPM";
    npc.state = STATES.includes(npc.state) ? npc.state : g.state;
    npc.left = !!npc.left;
    npc.metAge = Number.isFinite(Number(npc.metAge)) ? Number(npc.metAge) : undefined;
    npc.addedVia = typeof npc.addedVia==="string" ? npc.addedVia : undefined;
    npc.gender = npc.gender==="Perempuan" ? "Perempuan" : "Lelaki";
    npc.birthState = STATES.includes(npc.birthState) ? npc.birthState : npc.state;
    npc.familyBg = typeof npc.familyBg==="string" ? npc.familyBg : "Melayu";
    npc.familyEcon = ["B40","M40","T20"].includes(npc.familyEcon) ? npc.familyEcon : g.family;
    for (const k of ["bahagia","kesihatan","pintar","rupa","disiplin","ambisi","sosial","pemurah","berani","prestasi"])
      npc[k] = clamp(asNum(npc[k], 55));
    npc.job = typeof npc.job==="string" && npc.job ? npc.job : null;
    npc.formal = !!npc.formal; npc.business = !!npc.business; npc.retired = !!npc.retired;
    npc.yearsExp = Math.max(0, asNum(npc.yearsExp)); npc.friendCount = Math.max(0, asNum(npc.friendCount));
    npc.spmCredits = Math.max(0, asNum(npc.spmCredits)); npc.bmCredit = !!npc.bmCredit;
    npc.goal = typeof npc.goal==="string" ? npc.goal : "Hidup tenang";
    if (!RELIGIONS.includes(npc.religion)){
      const det=deterministicProfile(npc.name,npc.familyBg);
      npc.religion=det.religion; npc.religiosity=det.religiosity;
      npc.familyOpenness=det.familyOpenness; npc.practices=det.practices;
    }
    npc.religiosity=clamp(asNum(npc.religiosity,50));
    npc.familyOpenness=clamp(asNum(npc.familyOpenness,50));
    npc.practices=asStrArr(npc.practices).length?asStrArr(npc.practices)
      :practicesFor(npc.religion,npc.religiosity);
    npc.religionProcess=isObj(npc.religionProcess)?npc.religionProcess:null;
    npc.spouseId = typeof npc.spouseId==="string" ? npc.spouseId : null;
    npc.deathAge = Number.isFinite(Number(npc.deathAge)) && npc.deathAge!==null && npc.deathAge!==undefined
      ? Number(npc.deathAge) : null;
    return npc;
  });
  /* Draft 2.3: Tier C lama (rekod berat) dibuang jadi agregat ±300;
     Tier A/B sedia ada dikekalkan, dan populasi ditambah hanya jika
     terlalu sikit untuk peringkat umur — hidup pengguna tidak direset,
     tiada tick/audit semasa boot. */
  const tierCLama = rawNpcs.filter((n:any)=>n.tier==="C" && n.id!==g.spouseId).length;
  if (tierCLama>0) g.flags = {...g.flags, tier_c_ringkasan:TIER_C_AGGREGATE};
  g.npcs = rawNpcs.filter((n:any)=>n.tier!=="C" || n.id===g.spouseId);
  for (const n of g.npcs) if (n.id===g.spouseId) n.tier="A";
  try {
    ensureNpcPopulation(g as Game,
      mulberry32(((g.seed||1)^0x23add^(g.age*7919))>>>0), 14);
  } catch { /* populasi sedia ada kekal; boot tidak boleh sangkut */ }
  /* Draft 3.0: save lama tiada worldState → default ikut negeri & umur,
     hidup tidak direset, tiada catch-up ribuan tahun semasa boot. */
  try { ensureWorldState(g as Game); }
  catch { g.worldState = defaultWorldState(g.seed||1,g.state,g.age,g.worldYear||0); }
  /* Draft 3.0.1: popup mengundi lama yang panjang diganti versi ringkas;
     bawah 18 atau dah undi tahun sama — popup dibuang, tak berulang. */
  g.eventQueue=[...new Set(g.eventQueue as string[])];
  if (g.age<18){
    g.eventQueue=g.eventQueue.filter((id:string)=>id!=="pilihan-raya-dunia");
    if (g.pending?.id==="pilihan-raya-dunia") g.pending=null;
    if (g.worldState?.politics) g.worldState.politics.electionPending=false;
  } else if (g.pending?.id==="pilihan-raya-dunia"){
    g.pending=electionEvent(g as Game);
    g.eventQueue=g.eventQueue.filter((id:string)=>id!=="pilihan-raya-dunia");
  }
  /* popup milestone lama (cth lesen "cukup 16" tersimpan sampai umur
     28) dibetulkan ikut umur semasa atau dibuang sebelum dipapar */
  try { repairFriendIntroSave(g as Game); } catch { /* kawan asal kekal */ }
  try { revalidatePending(g as Game); } catch { /* popup asal kekal */ }
  /* nilai bersih tertinggi + punca kematian simpanan lama: punca
     munasabah dikekalkan, rekod nilai tertinggi lantai nilai akhir */
  g.peakNetWorth = Number.isFinite(Number(g.peakNetWorth)) ? Number(g.peakNetWorth) : undefined;
  g.deathCauseShort = typeof g.deathCauseShort==="string" ? g.deathCauseShort : "";
  try { normalizeDeathRecord(g as Game); } catch { /* simpanan asal kekal */ }
  g.version="3.0.1";
  return g as Game;
}

/* Save ramping: NPC Tier A/B sahaja (termasuk yang ditambah butang + NPC),
   Tier C hanya nombor agregat. Memori/hubungan dipangkas supaya rekod
   save kekal kecil dan autosave tidak gagal bila populasi besar. */
function savedGameForSave(game:Game):Game {
  const w = game.worldState ? sanitizeWorldState(game.worldState,game.seed||1,game.state,game.age,game.worldYear||0) : undefined;
  return {...game, version:"3.0.1",
    /* simpanan mati lama tanpa field ini: jangan kira/jana nilai baharu masa tulis */
    peakNetWorth:game?.dead && game?.peakNetWorth==null ? undefined : peakNetWorthOf(game),
    worldState: w ? {...w, history:w.history.slice(-24),
      entities:w.entities.map(e=>({...e,memory:e.memory.slice(-6),history:e.history.slice(-6),
        relationships:e.relationships.slice(0,8)}))} : game.worldState,
    tierCCount:game.tierCCount||TIER_C_AGGREGATE, npcCounter:game.npcCounter||0,
    npcs:(game.npcs||[]).filter(n=>n.tier!=="C").map(n=>{
      const {lastIncome,lastExpenses,...rest}=n;
      void lastIncome; void lastExpenses;
      return {...rest, memory:(n.memory||[]).slice(-6),
        history:(n.history||[]).slice(-6), relations:(n.relations||[]).slice(0,10)};
    }),
    transactions:(game.transactions||[]).slice(-80),
    timeline:(game.timeline||[]).slice(0,300)};
}

/* ============================== UI HELPERS (Draft 1.4) ============================== */

function avatarEmoji(g:Game):string {
  const f = g.gender==="Perempuan";
  if (g.age<3) return "👶";
  if (g.age<7) return f?"👧":"👦";
  if (g.age<13) return f?"👧🏽":"👦🏽";
  if (g.age<18) return f?"🧑‍🎓":"🧑‍🎓";
  if (g.age<60) return f?"👩":"👨";
  return f?"👵":"👴";
}
function displayStatus(g:Game):string {
  if (g.retired) return "Pencen";
  if (g.job) return g.job.title;
  if (g.studying) return `Pelajar ${g.studying.label}`;
  if (g.age<3) return "Bayi";
  if (g.age<7) return "Tadika";
  if (g.age<13) return "Sekolah Rendah";
  if (g.age<=17) return "Sekolah Menengah";
  if (g.age>=18) return "Kerja sambilan / gig";
  return g.status;
}
/* Status pendek untuk strip profil — muat satu baris, tidak berulang. */
function profileStatus(g:Game):string {
  if (g.retired) return `Pencen · ${g.age} tahun`;
  if (g.job) return g.job.title;
  if (g.studying) {
    const short:Record<string,string> = {matrikulasi:"Matrikulasi",diploma:"Diploma",stpm:"STPM",
      tvet:"Sijil / TVET",tvet_asas:"TVET Asas",ijazah:"Ijazah",ulang_spm:"Ulang SPM"};
    return `Pelajar ${short[g.studying.path]||g.studying.label}`;
  }
  if (g.age<=17) return `${displayStatus(g)} · ${g.age} tahun`;
  return displayStatus(g);
}
function stageLabel(g:Game):string {
  if (g.retired) return "Pencen";
  if (g.age<3) return "Bayi";
  if (g.age<7) return "Tadika";
  if (g.age<=17) return "Sekolah";
  if (g.studying) return "Belajar";
  return "Kerja";
}
function moneyLabel(g:Game):string {
  if (g.age<7) return "Baki";
  if (g.age<=17) return "Duit Poket";
  return "Baki Bank";
}
function moneyShown(g:Game):number { return g.age<7 ? 0 : Math.max(0,g.cash); }
function statBarColor(v:number):string {
  return v>=40 ? "#22a355" : v>=20 ? "#f59e0b" : "#e0453a";
}
const NO_SURPRISE = ["spm","spm-ulang","laluan","tawaran","cari-kerja-awal","graduasi",
  "sambung-ijazah","stpm-gagal","kawan-pertama","pencen","pembiayaan","tawaran-kerja","tekanan-keluarga","pasangan","anak","pilihan-raya-dunia",
  "lesen-motor","lesen-kereta","deposit-rumah","kursus-naik","skim-pelaburan"];
function canSurprise(ev:PendingEvent):boolean {
  if (NO_SURPRISE.includes(ev.id)) return false;
  if (ev.id.startsWith("arc")||ev.id.startsWith("kematian-")) return false;
  /* pilihan rawak tidak boleh daftar/beli/komitmen besar bagi pihak
     pemain dan belanjakan duitnya tanpa dia pilih sendiri */
  if (ev.choices.some(c=>(c.eff.cash??0)<=-500
      ||c.eff.flags?.lesen_motor||c.eff.flags?.lesen_kereta
      ||c.eff.flags?.ada_rumah||c.eff.flags?.ada_motor
      ||c.eff.flags?.ada_kereta||c.eff.flags?.ada_bisnes)) return false;
  return ev.choices.length>1;
}
function eventIcon(cat:string):string {
  const c = cat.toLowerCase();
  if (c.includes("sekolah")||c.includes("spm")||c.includes("pendidikan")) return "🎓";
  if (c.includes("keluarga")) return "🏠";
  if (c.includes("kawan")) return "🤝";
  if (c.includes("kerja")||c.includes("kerjaya")) return "💼";
  if (c.includes("kewangan")) return "💰";
  if (c.includes("kesihatan")) return "❤️";
  if (c.includes("kanak")) return "🧸";
  if (c.includes("sosial")) return "🎉";
  return "⭐";
}

/* Tindakan yang layak sahaja ditunjuk — tiada pilihan lock dalam UI. */
function npcActionsFor(g:Game, npc:Character):[string,string][] {
  if (!npcActive(npc) || g.pending || g.dead) return [];
  const rel=npc.relations.find(r=>r.id==="player");
  const family=FAMILY_RELATIONS.includes(npc.relationToPlayer);
  const giftCost=g.age<18?10:50;
  const acts:[string,string,boolean][]=[
    ["main","Main Bersama",g.age<=12&&(npc.age<=14||family)],
    ["berbual","Berbual",g.age>=3],
    ["belajar","Belajar Bersama",(g.age>=7&&g.age<=17)||!!g.studying],
    ["lepak","Lepak",g.age>=13&&npc.age>=13],
    ["aktiviti","Aktiviti Bersama",g.age>12&&npc.age>12],
    ["hadiah",`Bagi Hadiah Kecil RM${giftCost}`,g.age>=7&&g.cash>=giftCost],
    ["bantu","Bantu",g.age>=10],
    ["bergaduh","Bergaduh",g.age>=7&&!["Cikgu","Pensyarah","Bos","Datuk/Nenek"].includes(npc.relationToPlayer)],
    ["berdamai","Berdamai",(rel?.conflicts||0)>0||npc.trust<45],
    ["bercinta","Bercinta",!g.spouseId&&g.age>=18&&npc.age>=18&&npc.marital==="Bujang"&&!family&&npc.closeness>=30],
    ["kahwin","Kahwin RM6,000",g.spouseId===npc.id&&npc.marital!=="Berkahwin"&&g.cash>=6000],
    ["putuskan",g.spouseId===npc.id?"Berpisah":"Putuskan",
      !["Anak","Adik-beradik","Sepupu","Saudara rapat","Datuk/Nenek","Cucu","Cikgu","Pensyarah","Bos"].includes(npc.relationToPlayer)],
  ];
  return acts.filter(([, ,ok])=>ok).map(([k,l])=>[k,l] as [string,string]);
}
/* Interaksi pemain–NPC: respons ikut personaliti, memori, trust, closeness, keadaan NPC. */
function interactNpc(prev:Game, npcId:string, kind:string):Game {
  const g=clone(prev); const before=g.cash;
  const npc=(g.npcs||[]).find(n=>n.id===npcId);
  if (!npc||!npc.alive||g.pending||g.dead) return prev;
  const rng=mulberry32((g.rngState||g.seed||1)^npcId.length*7919^g.age*131^kind.length*17);
  const warm=(npc.personality.includes("Peramah")?0.2:0)+(npc.personality.includes("Pemalu")?-0.15:0)
    +(npc.trust-50)/250+(npc.closeness-40)/300;
  let text="";
  const rel=npc.relations.find(r=>r.id==="player")
    || (npc.relations.push({id:"player",kind:npc.relationToPlayer,trust:npc.trust,closeness:npc.closeness,status:"Kenalan",conflicts:0,history:[]}),
        npc.relations[npc.relations.length-1]);
  const bump=(trust:number,close:number)=>{ npc.trust=clamp(npc.trust+trust); npc.closeness=clamp(npc.closeness+close);
    rel.trust=npc.trust; rel.closeness=npc.closeness; };
  switch(kind){
    case "main": {
      bump(3,6); g.stats.kebahagiaan=clamp(g.stats.kebahagiaan+4);
      g.stats.kesihatan=clamp(g.stats.kesihatan+1);
      text=`Kau main dengan ${npc.name} sampai penat dan gelak. Masa kecil macam ni yang orang ingat lama.`;
      pushMemory(npc,"Interaksi Pemain","Main bersama pemain",2); break; }
    case "belajar": {
      bump(3,4); g.stats.kepintaran=clamp(g.stats.kepintaran+3);
      g.stats.disiplin=clamp(g.stats.disiplin+1); g.studyBoost=(g.studyBoost||0)+1;
      text=`Kau belajar bersama ${npc.name}. Ada benda yang tiba-tiba jadi faham bila diterangkan kawan.`;
      pushMemory(npc,"Interaksi Pemain","Belajar bersama pemain",2); break; }
    case "lepak": {
      const cost=Math.min(20,g.cash); g.cash-=cost; bump(3,6);
      g.stats.kebahagiaan=clamp(g.stats.kebahagiaan+4);
      text=`Kau lepak dengan ${npc.name} dan borak pasal ${npc.interests[0]||"hidup"}${npc.kesihatan<40?" — dia nampak kurang sihat, jadi korang lepak santai je":npc.bahagia<40?", dan dia nampak lega dapat luah sikit":""}.`;
      pushMemory(npc,"Interaksi Pemain","Lepak dengan pemain",2); break; }
    case "berbual": {
      const ok=rng()<0.75+warm; bump(ok?3:0,ok?4:1);
      g.stats.kebahagiaan=clamp(g.stats.kebahagiaan+(ok?2:0));
      text=ok?`Kau berbual lama dengan ${npc.name} pasal ${npc.interests[0]||"hidup"}. Dia nampak selesa dan makin rapat.`
        :`Kau cuba berbual dengan ${npc.name}, tapi dia nampak penat dan jawab pendek-pendek.`;
      pushMemory(npc,"Interaksi Pemain","Berbual dengan pemain",1); break; }
    case "hadiah": {
      const giftCost=g.age<18?10:50;
      if (g.cash<giftCost) return prev; g.cash-=giftCost;
      npc.cash=Math.min(npcCashCap(npc.age),npc.cash+giftCost); bump(4,5);
      npc.bahagia=clamp(npc.bahagia+4);
      text=`Kau bagi hadiah kecil kepada ${npc.name}. Dia terkejut dan ucap terima kasih banyak kali.`;
      pushMemory(npc,"Pemain pernah membantu","Pemain bagi hadiah",2); break; }
    case "bantu": {
      bump(6,5); npc.bahagia=clamp(npc.bahagia+3);
      if (npc.debt>0) npc.debt=Math.max(0,npc.debt-200);
      g.stats.kebahagiaan=clamp(g.stats.kebahagiaan+2); g.stats.reputasi=clamp(g.stats.reputasi+1);
      text=`Kau bantu ${npc.name} selesaikan urusan dia${npc.debt>0?" dan ringankan hutang dia sikit":""}. Dia kata jasa ni dia ingat.`;
      pushMemory(npc,"Pemain pernah membantu","Pemain membantu masa susah",3); break; }
    case "aktiviti": {
      const cost=Math.min(40,g.cash); g.cash-=cost; bump(3,6);
      g.stats.kebahagiaan=clamp(g.stats.kebahagiaan+3);
      text=`Kau dan ${npc.name} buat aktiviti bersama — ${npc.interests[0]||"lepak santai"}. Masa yang baik untuk dua-dua.`;
      pushMemory(npc,"Interaksi Pemain","Aktiviti bersama pemain",2); break; }
    case "bergaduh": {
      rel.conflicts++; bump(-8,-6); npc.bahagia=clamp(npc.bahagia-5);
      g.stats.kebahagiaan=clamp(g.stats.kebahagiaan-3); g.npcCounters.conflicts++;
      text=`Kau bergaduh dengan ${npc.name}. Ayat yang terkeluar masa marah memang susah ditarik balik.`;
      pushMemory(npc,"Pemain pernah menyakiti","Bergaduh dengan pemain",3); break; }
    case "berdamai": {
      const ok=rng()<0.55+warm+(npc.memory.some(m=>m.type==="Pemain pernah membantu")?0.2:0);
      if (ok){ rel.conflicts=0; bump(7,5); text=`Kau minta maaf dan berdamai dengan ${npc.name}. Dia terima — hubungan korang pulih perlahan-lahan.`;
        pushMemory(npc,"Memori","Berdamai dengan pemain",2); }
      else { bump(1,0); text=`Kau cuba berdamai dengan ${npc.name}, tapi dia kata perlukan masa lagi.`; }
      break; }
    case "bercinta": {
      if (g.spouseId||g.age<18||npc.age<18||npc.marital!=="Bujang"
        ||FAMILY_RELATIONS.includes(npc.relationToPlayer)) return prev;
      const ok=rng()<0.45+warm+npc.closeness/250;
      if (ok){ npc.relationToPlayer="Pasangan"; npc.tier="A"; npc.marital="Bertunang";
        rel.kind="Pasangan"; rel.status="Bertunang"; g.spouseId=npc.id; bump(5,10);
        text=`Kau dan ${npc.name} setuju bercinta serius dan bertunang. Kahwin boleh dibuat dari panel Hubungan.`;
        pushMemory(npc,"Pernah bercinta","Bertunang dengan pemain",3); }
      else { bump(-2,-3); text=`${npc.name} tolak baik-baik. "Kita kawan je la." Pedih sikit, tapi jelas.`; }
      break; }
    case "kahwin": {
      if (g.spouseId!==npcId||g.cash<6000) return prev;
      g.cash-=6000; npc.marital="Berkahwin"; rel.status="Berkahwin"; g.everMarried=true; bump(5,8);
      g.stats.kebahagiaan=clamp(g.stats.kebahagiaan+8);
      text=`Kau dan ${npc.name} berkahwin. Majlis sederhana tapi penuh orang tersayang.`;
      pushMemory(npc,"Percintaan","Berkahwin dengan pemain",3); break; }
    case "putuskan": {
      const wasSpouse=g.spouseId===npcId;
      if (wasSpouse){ g.spouseId=null; npc.marital="Bercerai"; npc.relationToPlayer="Bekas pasangan"; rel.status="Bercerai"; }
      else { npc.relationToPlayer="Bekas kenalan"; rel.status="Putus"; }
      bump(-10,-15); g.stats.kebahagiaan=clamp(g.stats.kebahagiaan-5);
      text=wasSpouse?`Kau dan ${npc.name} berpisah secara rasmi. Berat, tapi keputusan dah dibuat.`
        :`Kau putuskan hubungan dengan ${npc.name}. Kadang-kadang itu yang paling sihat.`;
      pushMemory(npc,"Memori","Hubungan diputuskan pemain",3); break; }
    default: return prev;
  }
  rel.history.push(`Umur pemain ${g.age}: ${kind}`); if(rel.history.length>12)rel.history.shift();
  g.npcCounters.interactions++;
  addLog(g,`Hubungan: ${npc.name}`,text,"peristiwa");
  recordTx(g,`Interaksi: ${kind} (${npc.name})`,g.cash-before);
  return g;
}
/* Tindakan kerjaya & aset pemain — hanya dipanggil bila pilihan terbuka. */
function careerAction(prev:Game, kind:string):Game {
  const g=clone(prev); const before=g.cash;
  if (g.pending||g.dead) return prev;
  if (g.retired && ["naik","tukar","berhenti"].includes(kind)) return prev;
  let text="";
  if (kind==="naik"&&g.job&&g.job.yearsExp>=3){
    const ok=Math.random()<0.45+g.stats.disiplin/300+g.stats.reputasi/400;
    if (ok){ g.job={...g.job,salary:Math.round(g.job.salary*1.15),yearsExp:0};
      g.flags.pernah_naik_pangkat=true; g.stats.reputasi=clamp(g.stats.reputasi+4);
      text=`Kau naik pangkat sebagai ${g.job.title}. Orang mula pandang kau sebagai orang yang boleh diharap.`; }
    else { g.stats.kebahagiaan=clamp(g.stats.kebahagiaan-2);
      text="Permohonan naik pangkat belum berjaya tahun ini. Bos kata cuba lagi lepas projek besar."; }
  } else if (kind==="tukar"&&g.job){
    const nj=assignJob(g.qualification,g.state,g.spm?.category);
    nj.salary=Math.max(nj.salary,Math.round(g.job.salary*1.05));
    text=`Kau tukar kerja: ${g.job.title} → ${nj.title}. Tempat baharu, muka baharu, dan rasa mula semula yang mendebarkan.`;
    g.job=nj; g.lastJob=nj.title; g.status=nj.title; if(nj.formal)g.everFormal=true;
  } else if (kind==="berhenti"&&g.job){
    text=`Kau berhenti kerja sebagai ${g.job.title}. Lepas ni pendapatan gig dan cari kerja baharu.`;
    g.job=null; g.status="Kerja sambilan / gig"; g.financeMode="gig";
  } else if (kind==="bisnes"&&!g.flags.ada_bisnes&&g.cash>=ECON.modalBisnes){
    g.cash-=ECON.modalBisnes; g.flags.ada_bisnes=true;
    text=`Kau mulakan perniagaan kecil sendiri. Hari pertama buka kedai, tangan kau menggigil sikit masa susun barang.`;
  } else if (kind==="labur"&&g.cash>=5000){
    g.cash-=5000; g.flags.pelaburan=Number(g.flags.pelaburan||0)+5000;
    text="Kau mula labur sikit untuk masa depan. Angkanya kau semak dalam panel Aset — hidup kau tak berputar keliling dia.";
  } else if (kind==="motor"&&!g.flags.ada_motor&&g.flags.lesen_motor&&g.cash>=9000){
    g.cash-=9000; g.flags.ada_motor=true;
    text=milestoneFrame(g,"beli-motor",[
      {id:"angin-pagi",text:"Kau beli motor pertama sendiri. Angin pagi masa ride pertama tu rasa macam kebebasan."},
      {id:"kedai-motor",text:"Di kedai motor kau pusing keliling motor tu tiga kali sebelum setuju. Balik rumah, kau parking dia elok-elok dan tengok dari pintu dua kali."},
      {id:"kawan-teman",text:"Kawan teman kau pergi tengok motor dan tolong dengar bunyi enjin. Motor pertama kau lulus ujian telinga dia."},
      {id:"simpanan",text:"Motor ni hasil simpanan yang kau kumpul sikit-sikit. Masa bayar, tangan kau rasa berat — lepas start enjin, rasa tu hilang."},
    ]).text;
  } else if (kind==="kereta"&&!g.flags.ada_kereta&&g.flags.lesen_kereta&&g.cash>=25000){
    g.cash-=25000; g.flags.ada_kereta=true;
    text=milestoneFrame(g,"beli-kereta",[
      {id:"keluarga-jalan",text:"Kau beli kereta pertama. Kali pertama bawa keluarga jalan jauh dengan kereta sendiri, semua orang senyum."},
      {id:"test-drive",text:"Masa test drive tangan kau ketat pegang stereng. Lepas sain kertas, kau duduk dalam kereta tu senyap sekejap sebelum start enjin."},
      {id:"hujan-pertama",text:"Kereta pertama kau sampai rumah masa hujan renyai. Kau duduk dalam dia dengar bunyi hujan atas bumbung, tak nak keluar lagi."},
      {id:"parking-sendiri",text:"Kau beli kereta pertama dan malam pertama kau parking dia bawah lampu jalan supaya senang nampak dari tingkap."},
    ]).text;
  } else if (kind==="rumah"&&!g.flags.ada_rumah&&g.cash>=ECON.depositRumah){
    g.cash-=ECON.depositRumah; g.flags.ada_rumah=true;
    text=milestoneFrame(g,"beli-rumah",[
      {id:"ruang-kosong",text:`Kunci rumah sendiri di ${g.state} akhirnya di tangan kau. Kau berdiri lama di ruang kosong tu, bayangkan hidup yang akan jadi di sini.`},
      {id:"tengok-rumah",text:`Rumah ni kau tengok tiga kali sebelum setuju — pagi, petang, lepas hujan. Kunci dia sekarang dalam poket kau.`},
      {id:"dekat-keluarga",text:`Rumah sendiri di ${g.state}, tak jauh dari orang tersayang. Kau buka pintu dia perlahan-lahan macam takut bunyi kunci tu mimpi.`},
      {id:"lantai-pertama",text:`Malam pertama dalam rumah sendiri kau makan atas lantai ruang tamu sebab perabot belum ada. Sedapnya lain macam.`},
    ]).text;
  } else return prev;
  addLog(g,"Keputusan hidup",text,"peristiwa");
  recordTx(g,`Tindakan: ${kind}`,g.cash-before,
    ["bisnes","labur","motor","kereta","rumah"].includes(kind)?"Beli aset":"Pendapatan");
  return g;
}

/* ============================== UI ============================== */

/* Draft 2.2.1: error boundary ringkas — render error tidak jadi
   loading kosong; pengguna ada jalan keluar dalam Bahasa Melayu. */
class AppErrorBoundary extends Component<
  {children:any; onRetry:()=>void; onNewLife:()=>void}, {failed:boolean}> {
  state = {failed:false};
  static getDerivedStateFromError(){ return {failed:true}; }
  componentDidCatch(){ /* ralat render ditangkap; UI pemulihan di bawah */ }
  render(){
    if (!this.state.failed) return this.props.children;
    return (
      <div className="h-[100dvh] overflow-x-clip pt-4"
        style={{boxSizing:"border-box", background:"var(--bg)"}}>
        <div className="mx-auto flex h-full w-full max-w-[480px] items-center px-4">
          <div className="w-full rounded-3xl bg-white p-6 text-center shadow-sm" style={{border:"1px solid var(--line)"}}>
            <p className="text-4xl" aria-hidden>🛠️</p>
            <h1 className="mt-3 text-lg font-extrabold">Ada masalah semasa buka app</h1>
            <p className="mt-2 text-sm leading-relaxed" style={{color:"var(--muted)"}}>
              Jangan risau — kau tidak terperangkap. Cuba lagi, atau mula hidup baharu.
            </p>
            <button onClick={this.props.onRetry}
              className="mt-5 w-full rounded-2xl py-3.5 text-sm font-extrabold text-white active:scale-[0.98]"
              style={{background:"var(--blue)"}}>Cuba Lagi</button>
            <button onClick={this.props.onNewLife}
              className="mt-2 w-full rounded-2xl py-3.5 text-sm font-extrabold text-white active:scale-[0.98]"
              style={{background:"var(--green-btn)"}}>Mula Hidup Baharu</button>
            <p className="mt-4 text-[11px]" style={{color:"var(--muted)"}}>Versi 3.0.1</p>
          </div>
        </div>
      </div>
    );
  }
}

/* Draft 3.0 UI Dunia — ayat manusia + indikator ringkas, bukan dashboard angka semata */
function WorldIndicator({label,value,suffix=""}:{label:string;value:number;suffix?:string}) {
  const v=Math.max(0,Math.min(100,Math.round(value)));
  return (
    <div className="grid grid-cols-[118px_minmax(0,1fr)_44px] items-center gap-2 text-xs">
      <span className="font-bold leading-tight">{label}</span>
      <span className="h-2.5 overflow-hidden rounded-full" style={{background:"#e6ecf4"}}>
        <span className="block h-full rounded-full" style={{width:v+"%",background:statBarColor(v)}}/>
      </span>
      <b className="mono text-right">{v}{suffix}</b>
    </div>
  );
}
function WorldEntitySection({game,setGame,filter,selectedEntityId,setSelectedEntityId}:
  {game:Game;setGame:any;filter:"haiwan"|"organisasi"|"mesin";selectedEntityId:string|null;
   setSelectedEntityId:(id:string|null)=>void}) {
  const w=game.worldState;
  const entities=(w?.entities||[]).filter(e=>filter==="haiwan"
    ? ANIMAL_KINDS.includes(e.kind)
    : filter==="mesin" ? e.kind==="autonomous" : e.kind==="organization")
    .sort((a,b)=>Number(b.alive)-Number(a.alive)||Number(b.owner==="player")-Number(a.owner==="player"));
  const selected=entities.find(e=>e.id===selectedEntityId)||null;
  return (
    <div className="mt-3">
      {filter==="haiwan" && eligibleAnimalKinds(game).length>0 && (
        <button onClick={()=>{const res=addAnimalByButton(game); setGame(res.g);
            if(res.id) setSelectedEntityId(res.id);}}
          className="mb-3 rounded-full px-4 py-2.5 text-sm font-extrabold text-white shadow-sm active:scale-95"
          style={{background:"var(--green-btn)"}}>+ Haiwan</button>
      )}
      {selected && (
        <div className="pop mb-3 rounded-2xl p-4" style={{background:"var(--gold-soft)",border:"1.5px solid var(--gold)"}}>
          <div className="flex items-start justify-between gap-2">
            <p className="min-w-0 text-base font-extrabold leading-snug [overflow-wrap:anywhere]">
              {entityEmoji(selected)} {selected.name}
              <span className="block text-xs font-bold" style={{color:"var(--muted)"}}>
                {ENTITY_KIND_LABEL[selected.kind]} · {selected.species} · umur {Math.round(selected.age)} tahun
                {selected.owner==="player"?" · haiwan peliharaan kau":""} · {selected.status}
              </span>
            </p>
            <button onClick={()=>setSelectedEntityId(null)} aria-label="Tutup"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full active:scale-95"
              style={{background:"#fff",border:"1.5px solid var(--line)"}}><X size={15}/></button>
          </div>
          <ul className="mt-2 space-y-1 text-[13px] leading-relaxed">
            <li><b>Sifat:</b> {selected.personality.join(", ")}</li>
            <li><b>Tempat dia:</b> {selected.location} · {naturalText(selected.habitat)} · {naturalText(selected.movement)}</li>
            <li><b>Hari-hari dia:</b> {naturalText(selected.lastAction||selected.routine)}</li>
            {selected.kind==="organization" && <li><b>Pekerja</b> {selected.workers} orang · <b>Ahli/pelanggan</b> {selected.members} orang</li>}
            {selected.kind==="autonomous" && <li><b>Bateri</b> {Math.round(selected.battery)}% · <b>Keadaan</b> {selected.condition>=60?"baik":selected.condition>=35?"sederhana":"perlu dibaiki"}</li>}
            {selected.memory.length>0 && <li><b>Kenangan terakhir:</b> {naturalText(selected.memory[selected.memory.length-1])}</li>}
          </ul>
          <div className="mt-2 space-y-1.5">
            {Object.entries(selected.needs).map(([k,v])=>(
              <WorldIndicator key={k} label={({lapar:"Lapar",tenaga:"Tenaga",kesihatan:"Kesihatan",
                kasihSayang:"Kasih sayang",kebersihan:"Kebersihan",sumber:"Duit dan barang",
                pekerja:"Pekerja cukup",pelanggan:"Pelanggan",reputasi:"Nama baik",
                bateri:"Bateri",penyelenggaraan:"Dijaga elok",keadaan:"Keadaan"} as Record<string,string>)[k]
                || k} value={v}/>
            ))}
          </div>
          {entityActionsFor(game,selected).length>0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {entityActionsFor(game,selected).map(([kind,label])=>(
                <button key={kind} onClick={()=>setGame((g:Game|null)=>g?interactWorldEntity(g,selected.id,kind):g)}
                  className="rounded-full px-3 py-2 text-xs font-extrabold active:scale-95"
                  style={{background:"#fff",border:"1.5px solid var(--line)",color:"var(--blue-dark)"}}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="space-y-1.5">
        {entities.map(e=>(
          <button key={e.id} onClick={()=>setSelectedEntityId(e.id)}
            className={`flex w-full items-center gap-2.5 rounded-2xl p-3 text-left active:scale-[0.99] ${e.alive?"":"opacity-60"}`}
            style={{background:selectedEntityId===e.id?"var(--blue-soft)":"var(--surface2)",
              border:`1.5px solid ${selectedEntityId===e.id?"var(--blue)":"var(--line)"}`}}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-base"
              style={{border:"1px solid var(--line)"}} aria-hidden>{entityEmoji(e)}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-extrabold leading-snug [overflow-wrap:anywhere]">{e.name}</span>
              <span className="block text-xs leading-snug" style={{color:"var(--muted)"}}>
                {ENTITY_KIND_LABEL[e.kind]} · {e.species} · umur {Math.round(e.age)}
                {e.owner==="player"?" · peliharaan kau":""} · {e.alive?e.status:"telah mati/bubar"}
              </span>
              <span className="block truncate text-xs" style={{color:"var(--muted)"}}>{naturalText(e.lastAction||e.routine)}</span>
            </span>
          </button>
        ))}
        {!entities.length && <p className="text-sm" style={{color:"var(--muted)"}}>Belum ada di sini buat masa ni.</p>}
      </div>
    </div>
  );
}
function DuniaPanel({game,setGame,selectedEntityId,setSelectedEntityId,onClose}:
  {game:Game;setGame:any;selectedEntityId:string|null;
   setSelectedEntityId:(id:string|null)=>void;onClose:()=>void}) {
  const w=game.worldState;
  const [showDetail,setShowDetail]=useState(false);
  if(!w) return null;
  const section=(title:string,body:any)=>(
    <section className="mt-4 rounded-2xl p-4" style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>
      <h3 className="text-sm font-extrabold" style={{color:"var(--navy)"}}>{title}</h3>
      <div className="mt-2 space-y-2">{body}</div>
    </section>
  );
  const sentence=(text:string)=><p className="text-[13px] leading-relaxed" style={{color:"#3c4a5a"}}>{naturalText(text)}</p>;
  /* Draft 3.0.1: panel mula dengan 4 ayat senang; angka hanya dalam detail */
  const statusOf=(score:number)=>score>=62?"Baik":score>=42?"Sederhana":"Perlu perhatian";
  const cards:{icon:string;title:string;status:string;text:string}[]=[
    {icon:"🌦️",title:"Cuaca",
     status:["banjir","hujan lebat","jerebu","gelombang haba","ribut petir"].includes(w.weather)
       ?"Perlu perhatian":w.weather==="hujan"?"Sederhana":"Baik",
     text:w.weather==="banjir"||w.weather==="hujan lebat"
       ?`Hujan lebat di ${game.state}. Jalan sesak dan aktiviti luar terganggu.`
       :w.weather==="jerebu"?`Jerebu di ${game.state}. Kurangkan aktiviti luar buat masa ni.`
       :w.weather==="gelombang haba"?`Cuaca sangat panas di ${game.state}. Minum air dan cari teduh.`
       :w.weather==="hujan"?`Hujan di ${game.state}. Aktiviti luar mungkin terganggu.`
       :`Cuaca panas di ${game.state}. Hari biasa untuk urusan luar.`},
    {icon:"🏘️",title:"Kawasan",status:statusOf((w.area.safety+(100-w.area.traffic))/2),
     text:`Kawasan kau ${w.area.safety>65?"agak selamat":w.area.safety>45?"sederhana selamat":"kurang selamat"}, tetapi trafik ${w.area.traffic>65?"makin teruk":w.area.traffic>45?"sederhana sesak":"masih lancar"}.`},
    {icon:"🛒",title:"Ekonomi",status:statusOf((100-w.economy.costIndex+w.economy.jobOpportunities)/2),
     text:`Harga barang ${w.economy.costIndex>62?"naik dan terasa menekan":w.economy.costIndex>48?"naik sikit":"lebih terkawal"}. Peluang kerja ${w.economy.jobOpportunities>58?"masih banyak":w.economy.jobOpportunities>42?"masih ada":"makin terhad"}.`},
    {icon:"🌿",title:"Alam",status:statusOf(w.area.habitat),
     text:w.area.habitat<45?"Habitat makin berkurang. Haiwan liar lebih kerap masuk kawasan perumahan."
       :w.area.habitat>60?"Habitat masih baik. Haiwan ada ruang untuk hidup."
       :"Habitat sederhana. Alam perlu dijaga supaya tak makin sempit."},
  ];
  return (
    <div>
      <p className="mt-1 text-[13px]" style={{color:"var(--muted)"}}>{w.season} di {game.state}.</p>
      <div className="mt-3 space-y-2.5">
        {cards.map(c=>(
          <section key={c.title} className="rounded-2xl p-4" style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-extrabold" style={{color:"var(--navy)"}}>{c.icon} {c.title}</h3>
              <span className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-extrabold"
                style={{background:c.status==="Baik"?"#e2f4e8":c.status==="Sederhana"?"var(--gold-soft)":"#fde8e4",
                  color:c.status==="Baik"?"var(--emerald)":c.status==="Sederhana"?"#7a5b00":"var(--danger)"}}>{c.status}</span>
            </div>
            <p className="mt-1.5 text-[14px] leading-relaxed">{c.text}</p>
          </section>
        ))}
      </div>
      <button onClick={()=>setShowDetail(v=>!v)}
        className="mt-3 w-full rounded-2xl py-3 text-sm font-extrabold active:scale-[0.98]"
        style={{background:"var(--blue-soft)",color:"var(--blue-dark)",border:"1.5px solid var(--line)"}}>
        {showDetail?"Sembunyikan detail":"Tengok detail"}
      </button>
      {showDetail && (<>
      <button onClick={()=>setGame((g:Game|null)=>g&&!g.pending&&!g.dead?tickWorldSeasonOnly(g):g)}
        disabled={!!game.pending||game.dead}
        className="mt-3 rounded-full px-4 py-2.5 text-sm font-extrabold text-white active:scale-95 disabled:opacity-50"
        style={{background:"var(--emerald)"}}>▶ Musim seterusnya</button>
      {section("🌦️ Cuaca",<>
        {sentence(`Sekarang ${w.weather}, ${w.temperature}°C dan kelembapan ${w.humidity}%. ${w.climateNote}`)}
        {w.activeEvents.filter(e=>["banjir","jerebu","gelombang-haba","bencana-alam","gangguan-elektrik"].includes(e.defId))
          .map(e=><p key={e.id} className="text-[13px] font-bold" style={{color:"var(--danger)"}}>
            {e.title}: {e.note} ({e.remainingSeasons} musim lagi)</p>)}
      </>)}
      {section("🏘️ Kawasan",<>
        {sentence(`${w.area.name} ${w.area.density>65?"padat dan sibuk":w.area.density>45?"sederhana sibuk":"lebih tenang"}. Jalan dan kemudahan ${w.area.infrastructure>60?"agak baik":"perlu dibaiki"}, tempat haiwan hidup ${w.area.habitat>55?"masih ada ruang":"makin sempit"}.`)}
        <WorldIndicator label="Jalan dan kemudahan" value={w.area.infrastructure}/>
        <WorldIndicator label="Trafik" value={w.area.traffic}/>
        <WorldIndicator label="Pencemaran" value={w.area.pollution}/>
        <WorldIndicator label="Kebersihan" value={w.area.cleanliness}/>
        <WorldIndicator label="Keselamatan" value={w.area.safety}/>
        <WorldIndicator label="Perumahan" value={w.area.housing}/>
        <WorldIndicator label="Kemudahan awam" value={w.area.facilities}/>
        <WorldIndicator label="Sumber alam" value={w.area.resources}/>
        <WorldIndicator label="Tempat haiwan hidup" value={w.area.habitat}/>
        <WorldIndicator label="Kualiti air" value={w.area.waterQuality}/>
      </>)}
      {section("🏛️ Kerajaan dan Ekonomi",<>
        {sentence(`${w.politics.government} fokus pada ${w.politics.policy}.`)}
        {sentence(`Harga barang ${w.economy.costIndex>62?"terasa menekan":w.economy.costIndex<45?"lebih lega":"sederhana"}. Peluang kerja ${w.economy.jobOpportunities>58?"banyak":"terhad"}.`)}
        <WorldIndicator label="Harga barang" value={w.economy.costIndex}/>
        <WorldIndicator label="Peluang kerja" value={w.economy.jobOpportunities}/>
        <WorldIndicator label="Perniagaan" value={w.economy.businessHealth}/>
        <WorldIndicator label="Sekolah" value={w.economy.education}/>
        <WorldIndicator label="Klinik dan hospital" value={w.economy.publicHealth}/>
        <WorldIndicator label="Komuniti" value={w.economy.community}/>
        <WorldIndicator label="Jenayah" value={w.economy.crime}/>
      </>)}
      {section("🌿 Alam dan Haiwan",<>
        {sentence(`Alam sekitar ${w.ecosystem.balance>60?"agak seimbang":w.ecosystem.balance>42?"tertekan tapi bertahan":"rapuh"}. Haiwan sekeliling lebih kurang: kucing ${w.ecosystem.cat}, anjing ${w.ecosystem.dog}, burung ${w.ecosystem.bird}, haiwan liar ${w.ecosystem.wild}, ternakan ${w.ecosystem.farm}, ikan dan udang ${w.ecosystem.aquatic}.`)}
        <WorldEntitySection game={game} setGame={setGame} filter="haiwan"
          selectedEntityId={selectedEntityId} setSelectedEntityId={setSelectedEntityId}/>
      </>)}
      {section("🏢 Organisasi, Mesin dan Sistem",<>
        {sentence("Sekolah, klinik, kedai dan mesin kawasan bergerak sendiri. Mereka boleh berkembang, buat program, rosak atau tutup.")}
        <WorldEntitySection game={game} setGame={setGame} filter="organisasi"
          selectedEntityId={selectedEntityId} setSelectedEntityId={setSelectedEntityId}/>
      </>)}
      {section("📰 Peristiwa Dunia",<>
        {w.activeEvents.length
          ? w.activeEvents.map(e=>(
            <p key={e.id} className="text-[13px] leading-relaxed">
              <b>{naturalText(e.title)}</b> — {naturalText(e.note)}
            </p>))
          : sentence("Tiada peristiwa besar sekarang. Hidup di kawasan ni tetap berjalan.")}
        {[...w.history].slice(-6).reverse().map((h,i)=>(
          <p key={i} className="text-xs leading-relaxed" style={{color:"var(--muted)"}}>{naturalText(h.replace(/^Tahun dunia \d+ · /,""))}</p>))}
      </>)}
      </>)}
      <button onClick={onClose} className="mt-4 w-full rounded-2xl py-3.5 text-sm font-extrabold text-white active:scale-[0.98]" style={{background:"var(--blue)"}}>Tutup</button>
    </div>
  );
}

function AppInner({skipSave=false}:{skipSave?:boolean}) {
  const [game, setGame] = useState<Game|null>(null);
  /* App buka pada welcome page dahulu. Hidup tersimpan dimuat di
     belakang welcome; "Sambung Hidup" hanya masuk permainan bila
     ditekan, dan "Mula Hidup Baharu" hanya ke Cipta Watak — hidup
     lama tidak disentuh selagi hidup baharu belum disahkan/dimulakan.
     skipSave (pemulihan ralat, pengguna dah pilih hidup baharu)
     terus ke Cipta Watak macam sebelum ini. */
  const [screen, setScreen] = useState<"welcome"|"create"|"game">(skipSave?"create":"welcome");
  const [confirmStartAge, setConfirmStartAge] = useState<number|null>(null);
  const [loading, setLoading] = useState(true);
  const [bootStep, setBootStep] = useState("Buka permainan");
  const [saveSlow, setSaveSlow] = useState(false);
  const [saveRetrying, setSaveRetrying] = useState(false);
  const [corruptSave, setCorruptSave] = useState(false);
  const [saveNote, setSaveNote] = useState("");
  const [oldSave, setOldSave] = useState(false);
  const [showMemory, setShowMemory] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [panel, setPanel] = useState<null|"stage"|"aset"|"hubungan"|"aktiviti"|"profil"|"dunia">(null);
  /* Kad Saat Terakhir: null = ikut penanda simpanan (keluar sendiri
     bila watak baru meninggal / simpanan lama belum pernah tutup kad
     versi ini); true = dibuka semula oleh pengguna; false = ditutup. */
  const [deathCardOpen, setDeathCardOpen] = useState<boolean|null>(null);
  const [summaryChosen, setSummaryChosen] = useState(false);
  const [selectedNpcId, setSelectedNpcId] = useState<string|null>(null);
  const [selectedEntityId, setSelectedEntityId] = useState<string|null>(null);
  const [relFilter, setRelFilter] = useState<"manusia"|"haiwan"|"organisasi"|"mesin">("manusia");
  const [worldTestResults, setWorldTestResults] = useState<Record<string,{title:string;rows:[string,string][];failures?:string[]}>>({});
  const [worldTestRun, setWorldTestRun] = useState<{kind:string;progress:number}|null>(null);
  const worldTestCancelRef = useRef(false);
  const [tutorialStep, setTutorialStep] = useState<number|null>(null);
  const logRef = useRef<HTMLDivElement|null>(null);
  const saveIdRef = useRef<string|null>(null);
  const savingRef = useRef(false);
  const loadedRef = useRef(false);
  const bootSeqRef = useRef(0);
  /* Simpanan sudah meninggal dimuat apa adanya: autosave/migration
     tidak jalan sendiri sebelum pengguna buat apa-apa. */
  const deadSaveLoadedRef = useRef(false);

  const [identity, setIdentity] = useState<Identity>(()=>generateFamily("Rawak","Lelaki",""));
  const [name, setName] = useState(()=>identity.playerName);
  const [nameAuto, setNameAuto] = useState(true);
  const [gender, setGender] = useState("Lelaki");
  const [stateSel, setStateSel] = useState(()=>pickBirthState(identity));
  const [family, setFamily] = useState<Game["family"]>("M40");
  const [asalSel, setAsalSel] = useState<AsalNama>("Rawak");
  const [logicTests, setLogicTests] = useState<LogicTest[]|null>(null);
  const [storyAudit, setStoryAudit] = useState<ReturnType<typeof runStoryAudit>|null>(null);
  const [testSeed, setTestSeed] = useState(20261225);
  const [engineRun, setEngineRun] = useState<{kind:string;progress:number}|null>(null);
  const [engineResults, setEngineResults] = useState<Record<string,{title:string;rows:[string,string][];failures?:string[]}>>({});
  const runEngineTest = async (kind:"registry"|"lives"|"npcs") => {
    if (engineRun) return;
    const seed=testSeed||20261225; const t0=performance.now();
    setEngineRun({kind,progress:0});
    const tick=()=>new Promise(r=>setTimeout(r,0));
    if (kind==="registry"){
      await tick();
      const r=runRegistryTests(seed);
      const old=game?runLogicTests(game):[];
      const oldFail=old.filter(t=>t.violations>0).length;
      setEngineResults(prev=>({...prev,registry:{title:`Ujian Logik Registry — seed ${seed}`,
        rows:[["Logik dalam registry",String(r.total)],["PASS",String(r.pass)],["FAIL",String(r.fail)],
          ["Skipped",String(r.skipped)],["ID berulang",String(r.dup)],
          ["Ujian invariant lama",`${old.length-oldFail}/${old.length} lulus`],
          ["Masa run",`${r.ms} ms`]],
        failures:r.failures}}));
    } else if (kind==="lives"){
      const s=initLifeSim(seed,10000);
      while(s.done<s.target){ stepLifeSim(s,500); setEngineRun({kind,progress:Math.round(s.done/s.target*100)}); await tick(); }
      const pct=(n:number)=>`${(n/s.done*100).toFixed(1)}%`;
      setEngineResults(prev=>({...prev,lives:{title:`10,000 Hidup — seed ${seed}`,
        rows:[["Hidup disimulasi",String(s.done)],
          ["Purata umur kematian",avg(s.deathAges).toFixed(1)],
          ["Median umur kematian",String(median(s.deathAges))],
          ["Pendidikan",Object.entries(s.edu).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${k} ${pct(v)}`).join(" · ")],
          ["Pernah kerja tetap",pct(s.everWorked)],
          ["Median gaji maksimum",rm(median(s.maxSalaries))+"/tahun"],
          ["Median tunai akhir",rm(median(s.finalCash))],
          ["Hutang akhir",pct(s.debtEnd)],["PTPTN akhir",pct(s.ptptnEnd)],
          ["Pernah kahwin",pct(s.everMarried)],
          ["Purata anak",(s.childrenTotal/s.done).toFixed(2)],
          ["Rumah",pct(s.house)],["Kereta",pct(s.car)],
          ["Pelanggaran invariant",String(s.violations)],
          ["Masa run",`${Math.round(performance.now()-t0)} ms`]]}}));
    } else {
      const s=initNpcSim(seed,10000,60);
      while(s.year<s.years){ stepNpcSim(s,2); setEngineRun({kind,progress:Math.round(s.year/s.years*100)}); await tick(); }
      const alive=s.npcs.filter(c=>c.alive);
      const pctA=(n:number)=>alive.length?`${(n/alive.length*100).toFixed(1)}%`:"—";
      setEngineResults(prev=>({...prev,npcs:{title:`10,000 NPC × 60 tahun — seed ${seed}`,
        rows:[["NPC dicipta",String(s.npcs.length)],["Masih aktif",String(alive.length)],
          ["Meninggal dunia",String(s.npcs.length-alive.length)],
          ["Purata umur aktif",alive.length?avg(alive.map(c=>c.age)).toFixed(1):"—"],
          ["Bekerja",pctA(alive.filter(c=>c.job).length)],
          ["Berkahwin",pctA(alive.filter(c=>c.marital==="Berkahwin").length)],
          ["Purata anak",alive.length?avg(alive.map(c=>c.children)).toFixed(2):"—"],
          ["Purata kawan",alive.length?avg(alive.map(c=>c.friendCount)).toFixed(1):"—"],
          ["Jumlah interaksi",s.counters.interactions.toLocaleString()],
          ["Konflik",s.counters.conflicts.toLocaleString()],
          ["Kelahiran anak NPC",s.counters.births.toLocaleString()],
          ["Berpindah negeri",s.counters.moves.toLocaleString()],
          ["Median tunai aktif",rm(median(alive.map(c=>c.cash)))],
          ["Berhutang",pctA(alive.filter(c=>c.debt>0).length)],
          ["Memori maksimum",String(Math.max(0,...s.npcs.map(c=>c.memory.length)))],
          ["Pelanggaran invariant",String(s.violations)],
          ["Masa run",`${Math.round(performance.now()-t0)} ms`]]}}));
    }
    setEngineRun(null);
  };
  /* Draft 3.0: ujian dunia hanya run bila ditekan; 10k dunia chunked + batal */
  const runWorldTest = async (kind:"scenarios"|"criteria"|"systems") => {
    if (worldTestRun) return;
    const seed=testSeed||20261225; const t0=performance.now();
    worldTestCancelRef.current=false;
    setWorldTestRun({kind,progress:0});
    const tick=()=>new Promise(r=>setTimeout(r,0));
    if (kind==="scenarios"){
      const s=initWorldScenarioSim(seed,10000,30);
      while(s.done<s.target&&!worldTestCancelRef.current){
        stepWorldScenarioSim(s,200,seed);
        setWorldTestRun({kind,progress:Math.round(s.done/s.target*100)});
        await tick();
      }
      const cancelled=worldTestCancelRef.current&&s.done<s.target;
      setWorldTestResults(prev=>({...prev,scenarios:{
        title:`10,000 Dunia × 30 tahun — seed ${seed}${cancelled?" (dibatalkan)":""}`,
        rows:[["Dunia disimulasi",`${s.done.toLocaleString()} / 10,000`],
          ["Median infrastruktur",median(s.infra).toFixed(1)],
          ["Median habitat",median(s.habitat).toFixed(1)],
          ["Median kos sara hidup",median(s.cost).toFixed(1)],
          ["Median peluang kerja",median(s.job).toFixed(1)],
          ["Median pengangguran",median(s.unemp).toFixed(1)+"%"],
          ["Median perniagaan",median(s.biz).toFixed(1)],
          ["Median kesihatan awam",median(s.health).toFixed(1)],
          ["Organisasi tutup (jumlah)",s.orgClosed.toLocaleString()],
          ["Organisasi baharu (jumlah)",s.orgOpened.toLocaleString()],
          ["Banjir (jumlah)",`${s.floods.toLocaleString()} / ${(s.done*30).toLocaleString()} tahun-dunia`],
          ["Pilihan raya (jumlah)",s.elections.toLocaleString()],
          ["Pelanggaran invariant",String(s.violations)],
          ["Masa run",`${Math.round(performance.now()-t0)} ms`]],
        failures:s.violations?[`${s.violations} pelanggaran invariant — semak clamp/cap dunia`]:undefined}}));
    } else if (kind==="criteria"){
      await tick();
      const crit=runWorldCriteria(seed);
      setWorldTestRun({kind,progress:55}); await tick();
      const beh=runBehaviourCases(seed);
      setWorldTestResults(prev=>({...prev,criteria:{
        title:`Kriteria & Behaviour Dunia — seed ${seed}`,
        rows:[["Validation criteria (registry sebenar)",String(VALIDATION_CRITERIA.length)],
          ["Criteria PASS",String(crit.pass)],["Criteria FAIL",String(crit.fail)],
          ["NPC behaviour test cases","1,000 (manusia, kucing, anjing, burung, liar, ternakan, akuatik, organisasi, autonomous)"],
          ["Behaviour PASS",String(beh.pass)],["Behaviour FAIL",String(beh.fail)],
          ["Test coverage","10 sistem × 10 invariant × 10 konteks; 9 jenis entiti"],
          ["Masa run",`${crit.ms+beh.ms} ms`]],
        failures:[...crit.failures,...beh.failures]}}));
    } else {
      await tick();
      const r=runWorldSystemTests(seed,game);
      setWorldTestResults(prev=>({...prev,systems:{
        title:`Ujian Sistem Dunia — seed ${seed}`,
        rows:[["Pass / fail",`${r.pass}/${r.total}`],...r.rows,
          ["Masa run",`${Math.round(performance.now()-t0)} ms`]],
        failures:r.failures.length?r.failures:undefined}}));
    }
    setWorldTestRun(null);
  };

  /* Draft 2.2.1 boot: fetch save dengan timeout race 2.5 saat,
     setLoading(false) dalam finally untuk semua laluan, dan hasil
     lambat diabaikan (seq) supaya tidak menimpa hidup fallback. */
  const loadSave = async (isRetry=false):Promise<void> => {
    const seq = ++bootSeqRef.current;
    setBootStep("Buka permainan");
    if (!isRetry) setLoading(true);
    try {
      const data = await Promise.race([
        api("records.list", {collection:"life_saves", limit:20}),
        new Promise((_,reject)=>setTimeout(()=>reject(new Error("timeout")), 2500)),
      ]);
      if (seq!==bootSeqRef.current) return;
      setBootStep("Sediakan cerita kau");
      const records = Array.isArray(data?.records) ? data.records : [];
      const latest = records.length
        ? [...records].sort((a:any,b:any)=>String(b?.updated_at||"").localeCompare(String(a?.updated_at||"")))[0]
        : null;
      if (!latest?.value?.game) {
        setSaveSlow(false);
        if (isRetry) setSaveNote("Tiada hidup lama dijumpai — mula hidup baharu di bawah.");
      } else {
        saveIdRef.current = latest.id;
        const compatible = [latest.value.version, latest.value.game.version]
          .some((v:any)=>["2.0","2.1","2.2","2.2.1","2.3","3.0","3.0.1"].includes(v));
        if (!compatible) {
          setOldSave(true); setSaveSlow(false);
        } else if (latest.value.game?.dead) {
          /* Sudah meninggal: guna data tersimpan dahulu apa adanya.
             Tiada migration, punca baharu, kiraan nilai tertinggi
             atau variant_memory sebelum render pertama. */
          deadSaveLoadedRef.current = true;
          setGame(latest.value.game);
          setCorruptSave(false); setOldSave(false); setSaveSlow(false);
          setSaveNote("Hidup lama kau disambung.");
        } else {
          /* memori varian rentas hidup — kegagalan tidak sekat boot */
          try {
            const vdata = await api("records.list", {collection:"variant_memory", limit:1});
            const vrec = Array.isArray(vdata?.records) ? vdata.records[0] : null;
            if (vrec?.id){ variantRecordId=vrec.id; mergeVariantMemory(vrec.value?.memory); }
          } catch { /* memori dalam sesi ini sahaja */ }
          if (seq!==bootSeqRef.current) return;
          try {
            const loaded = migrateSave(latest.value.game);
            if (seq!==bootSeqRef.current) return;
            setGame(loaded);
            setCorruptSave(false); setOldSave(false); setSaveSlow(false);
            setSaveNote("Hidup lama kau disambung.");
          } catch {
            /* save rosak: jangan sangkut — mesej + pilihan di skrin cipta */
            setCorruptSave(true); setSaveSlow(false);
            setSaveNote("Hidup lama tidak dapat dibuka.");
          }
        }
      }
      setBootStep("Siap");
    } catch {
      if (seq!==bootSeqRef.current) return;
      setSaveSlow(true);
      setSaveNote("Permainan lambat dibuka — kau boleh teruskan. Cuba lagi dalam Kenangan.");
    } finally {
      if (seq===bootSeqRef.current) {
        loadedRef.current = true;
        setLoading(false);
      }
    }
  };
  const retryLoad = () => {
    if (saveRetrying) return;
    setSaveRetrying(true);
    loadSave(true).finally(()=>setSaveRetrying(false));
  };

  useEffect(()=>{
    if (skipSave) { loadedRef.current = true; setLoading(false); return; }
    loadSave(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[]);

  /* Watchdog: overlay loading maksimum ~3 saat walau apa pun berlaku.
     Butang Terus Masuk / Mula Hidup Baharu pula sentiasa nampak. */
  useEffect(()=>{
    if (!loading) return;
    const t = setTimeout(()=>{
      bootSeqRef.current++;
      loadedRef.current = true;
      setSaveSlow(true);
      setSaveNote("Permainan lambat dibuka — kau boleh teruskan. Cuba lagi dalam Kenangan.");
      setLoading(false);
    }, 3000);
    return ()=>clearTimeout(t);
  },[loading]);

  useEffect(()=>{
    if (!loadedRef.current || !game) return;
    /* simpanan mati yang dimuat apa adanya tidak ditulis semula
       (migration) sendiri; kegagalan tulis pun tidak jatuhkan app */
    if (deadSaveLoadedRef.current && game.dead) return;
    const t = setTimeout(async()=>{
      if (savingRef.current) return;
      savingRef.current = true;
      try {
        const savedGame = savedGameForSave(game);
        if (saveIdRef.current) {
          await api("records.replace", {collection:"life_saves", id:saveIdRef.current, value:{version:"3.0.1", game:savedGame}});
        } else {
          const rec = await api("records.create", {collection:"life_saves", value:{version:"3.0.1", game:savedGame}, idempotency_key:"life-"+game.lifeId});
          if (rec?.id) saveIdRef.current = rec.id;
        }
        if (variantMemoryDirty){
          const value={memory:crossLifeVariantMemory,seq:crossLifeVariantSeq};
          if (!variantRecordId){
            const vdata=await api("records.list",{collection:"variant_memory",limit:1});
            variantRecordId=vdata?.records?.[0]?.id||null;
          }
          if (variantRecordId)
            await api("records.replace",{collection:"variant_memory",id:variantRecordId,value});
          else {
            const rec=await api("records.create",{collection:"variant_memory",value,
              idempotency_key:"variant-memory-v1"});
            if (rec?.id) variantRecordId=rec.id;
          }
          variantMemoryDirty=false;
        }
        setSaveNote("Hidup kau tersimpan ✓");
      } catch {
        /* simpanan gagal tidak sekat permainan — notis kecil sahaja */
        setSaveNote("Hidup kau belum tersimpan buat masa ni — permainan diteruskan, cuba lagi nanti.");
      } finally { savingRef.current = false; }
    }, 700);
    return ()=>clearTimeout(t);
  },[game]);

  const randomize = () => {
    /* Satu bundle coherent: asal → jantina → nama → ibu bapa → negeri lahir. */
    const asal = pick(ASAL_OPTIONS);
    const g = Math.random()<0.5?"Lelaki":"Perempuan";
    const id = generateFamily(asal, g, "");
    setIdentity(id); setName(id.playerName); setNameAuto(true);
    setAsalSel(asal); setGender(g);
    setStateSel(pickBirthState(id));
    setFamily(pick(["B40","M40","T20"] as Game["family"][]));
  };
  const changeGender = (g:string) => {
    setGender(g);
    if (nameAuto) { const id = identityWithGender(identity, g); setIdentity(id); setName(id.playerName); }
  };
  const changeAsal = (a:AsalNama) => {
    setAsalSel(a);
    const id = generateFamily(a, gender, nameAuto ? "" : name.trim());
    setIdentity(id);
    if (nameAuto) setName(id.playerName);
  };

  const start = (age:number) => {
    /* Hidup baharu benar-benar bermula di sini — barulah hidup lama
       diganti. Muat simpanan yang masih berjalan diabaikan supaya
       ia tidak menimpa hidup baharu yang baru dimulakan. */
    bootSeqRef.current++;
    loadedRef.current = true;
    setLoading(false);
    setConfirmStartAge(null);
    setConfirmReset(false);
    setOldSave(false); setCorruptSave(false);
    setPanel(null); setMenuOpen(false);
    setDeathCardOpen(null); setSummaryChosen(false);
    setTutorialStep(age===0 ? 0 : null);
    setScreen("game");
    setGame(newGame(nameAuto ? "" : name.trim(), gender, stateSel, family, age, asalSel, identity));
  };
  /* Dari Cipta Watak: kalau ada hidup tersimpan di belakang, minta
     pengesahan dahulu sebelum hidup lama diganti. */
  const requestStart = (age:number) => {
    if (game) setConfirmStartAge(age);
    else start(age);
  };
  const finishTutorial = () => {
    setTutorialStep(null);
    setGame(g=> g ? {...g, flags:{...g.flags, tutorial_selesai:true}} : g);
  };

  /* log auto-scroll ke entri terbaharu */
  useEffect(()=>{
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  },[game?.age, game?.timeline.length, game?.pending?.id]);

  const jumpToSchool = () => setGame(g=>{
    if (!g) return g;
    let cur = g;
    while (cur.age<7 && !cur.pending && !cur.dead) cur = ageUp(cur);
    return cur;
  });

  const resetLife = async () => {
    deadSaveLoadedRef.current = false;
    const id = saveIdRef.current;
    saveIdRef.current = null;
    setScreen("create"); setConfirmStartAge(null);
    setGame(null); setConfirmReset(false); setShowMemory(false); setOldSave(false);
    setDeathCardOpen(null); setSummaryChosen(false);
    setCorruptSave(false); setSaveSlow(false);
    setSaveNote("");
    if (id) { try { await api("records.delete", {collection:"life_saves", id}); } catch {} }
  };

  /* Penanda kad Saat Terakhir HANYA ditulis di sini — bila pengguna
     sendiri tutup kad atau tekan butang dalam kad. Bukan semasa
     render, bukan semasa simpanan dimuat, bukan semasa ringkasan
     dibuka. Terus simpan supaya tutup + muat semula tak paksa
     popup keluar lagi. */
  const closeDeathCard = (goSummary:boolean) => {
    /* ringkasan/tutup mesti jadi walau penulisan penanda gagal */
    setDeathCardOpen(false);
    if (goSummary) setSummaryChosen(true);
    try {
      if (game && !game.flags?.[DEATH_CARD_FLAG]) {
        const updated = {...game, flags:{...(game.flags||{}), [DEATH_CARD_FLAG]:true}};
        setGame(updated);
        if (saveIdRef.current) {
          api("records.replace", {collection:"life_saves", id:saveIdRef.current,
            value:{version:"3.0.1", game:savedGameForSave(updated)}}).catch(()=>{});
        }
      }
    } catch { /* penanda gagal ditulis; kad tetap tertutup */ }
  };

  const initials = useMemo(()=>{
    if (!game) return "?";
    return game.name.split(" ").slice(0,2).map(w=>w[0]).join("").toUpperCase();
  },[game]);

  /* Cangkerang luar: jalur safe area atas diwarnakan hijau gelap yang
     sama dengan bahagian atas header (#073d2c), jadi status bar/notch
     nampak satu permukaan dengan header — bukan jalur berasingan.
     Padding atas guna inset hos (--safe-area-inset-top, yang ikut
     env(safe-area-inset-top) iOS), supaya kandungan tidak tertutup
     notch/Dynamic Island; Android/desktop tanpa notch kekal 0. */
  const shell = (children:any, full=false) => (
    <div data-safe-area-inset-root className="h-[100dvh] overflow-x-clip"
      style={{boxSizing:"border-box", paddingTop:"var(--safe-area-inset-top)",
        background:"linear-gradient(180deg,var(--header-top) 0,var(--header-top) max(var(--safe-area-inset-top),env(safe-area-inset-top,0px)),var(--bg) max(var(--safe-area-inset-top),env(safe-area-inset-top,0px)))"}}>
      <div className={`mx-auto h-full w-full max-w-[480px] ${full?"overflow-hidden":"overflow-y-auto"} sm:shadow-[0_0_40px_rgba(18,41,77,0.25)]`}
        style={full
          ? {background:"#fff"}
          : {background:"transparent",
              paddingLeft:"max(1rem, env(safe-area-inset-left, 0px))",
              paddingRight:"max(1rem, env(safe-area-inset-right, 0px))",
              paddingBottom:"calc(2.5rem + env(safe-area-inset-bottom, 0px))"}}>{children}</div>
    </div>
  );

  /* ---------- WELCOME PAGE ---------- */
  if (screen==="welcome") return shell(
    <div className="pt-0">
      {/* Hero hijau gelap merebak masuk kawasan notch; logo dan teks
          kekal di bawah safe area atas melalui padding cangkerang. */}
      <div className="songket bleed-x py-8 text-center text-white shadow-md"
        style={{background:"var(--header-bg)"}}>
        <div className="flex justify-center">
          <BrandMark className="h-[118px] w-[118px]"/>
        </div>
        <p className="mt-1"><BrandWordmark className="text-[42px]"/></p>
        <h1 className="mt-2 text-[17px] font-extrabold leading-snug" style={{color:"var(--gold)"}}>
          Satu hidup, seribu pilihan
        </h1>
        <p className="mx-auto mt-2 max-w-[340px] text-sm leading-relaxed text-white/85">
          Jalani satu hidup penuh di Malaysia — dari kecil sampai tua.
          Setiap pilihan kecil boleh ubah cerita kau.
        </p>
      </div>

      <div className="pt-5">
        {loading && !game && (
          <p className="rounded-2xl px-4 py-3.5 text-center text-sm font-bold"
            style={{background:"var(--surface2)",border:"1px solid var(--line)",color:"var(--muted)"}}>
            Sedang semak hidup tersimpan… ({bootStep})
          </p>
        )}

        {game ? (<>
          <div className="rounded-3xl bg-white p-5 shadow-sm" style={{border:"1px solid var(--line)"}}>
            <p className="text-xs font-extrabold tracking-wide" style={{color:"var(--muted)"}}>
              {game.dead ? "HIDUP TERAKHIR KAU" : "HIDUP TERSIMPAN"}
            </p>
            <p className="mt-1.5 text-xl font-extrabold leading-tight [overflow-wrap:anywhere]">{game.name}</p>
            <p className="mt-1 text-sm leading-relaxed" style={{color:"var(--muted)"}}>
              Umur {game.age} tahun{game.state ? ` · ${game.state}` : ""}
              {game.dead ? " · hidup ini telah tamat" : game.status ? ` · ${game.status}` : ""}
            </p>
          </div>
          <button onClick={()=>setScreen("game")}
            className="mt-3 w-full rounded-2xl py-4 text-base font-extrabold text-white shadow-md active:scale-[0.98]"
            style={{background:"var(--green-btn)"}}>
            Sambung Hidup
          </button>
          <button onClick={()=>{ setConfirmStartAge(null); setScreen("create"); }}
            className="mt-2.5 w-full rounded-2xl py-4 text-base font-extrabold active:scale-[0.98]"
            style={{background:"#fff",border:"1.5px solid var(--line)",color:"var(--navy)"}}>
            Mula Hidup Baharu
          </button>
        </>) : !loading && (<>
          {(oldSave || corruptSave || saveSlow) && (
            <div className="mb-3 rounded-3xl p-4" style={{background:"var(--gold-soft)",border:"1.5px solid var(--gold)"}}>
              <p className="text-sm leading-relaxed">
                {oldSave
                  ? "Hidup lama tu terlalu lama untuk disambung. Kau boleh mula hidup baharu di bawah."
                  : corruptSave
                  ? "Hidup lama yang dijumpai tidak lengkap, jadi ia tidak dibuka. Cuba lagi, atau mula hidup baharu."
                  : "Permainan lambat dibuka — hidup tersimpan belum dijumpai buat masa ni. Kau boleh cuba lagi, atau mula hidup baharu."}
              </p>
              {!oldSave && (
                <button onClick={retryLoad} disabled={saveRetrying}
                  className="mt-2.5 rounded-full px-4 py-2.5 text-sm font-extrabold text-white active:scale-95 disabled:opacity-60"
                  style={{background:"var(--blue)"}}>{saveRetrying?"Sedang cuba…":"Cuba Lagi"}</button>
              )}
            </div>
          )}
          <button onClick={()=>{ setConfirmStartAge(null); setScreen("create"); }}
            className="w-full rounded-2xl py-4 text-base font-extrabold text-white shadow-md active:scale-[0.98]"
            style={{background:"var(--green-btn)"}}>
            Mula Hidup Baharu
          </button>
        </>)}

        {loading && !game && (
          <button onClick={()=>{ setConfirmStartAge(null); setScreen("create"); }}
            className="mt-2.5 w-full rounded-2xl py-4 text-base font-extrabold active:scale-[0.98]"
            style={{background:"#fff",border:"1.5px solid var(--line)",color:"var(--navy)"}}>
            Mula Hidup Baharu
          </button>
        )}

        <div className="mt-5 rounded-3xl bg-white p-5 shadow-sm" style={{border:"1px solid var(--line)"}}>
          <h2 className="text-sm font-extrabold">Cara main</h2>
          <ol className="mt-3 space-y-3">
            {[
              "Cipta watak ikut gaya kau.",
              "Buat pilihan bila cerita bergerak.",
              "Tekan Umur untuk tahun seterusnya, sampai akhir hayat.",
            ].map((step,i)=>(
              <li key={step} className="flex items-start gap-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[13px] font-extrabold text-white"
                  style={{background:"var(--emerald)"}}>{i+1}</span>
                <span className="pt-0.5 text-sm leading-relaxed">{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );

  /* ---------- CREATE SCREEN ---------- */
  if (screen==="create" || !game) return shell(
    <div className="pt-0">
      <div className="songket bleed-x py-5 text-white shadow-md" style={{background:"var(--header-bg)"}}>
        <button onClick={()=>{ setConfirmStartAge(null); setScreen("welcome"); }}
          className="rounded-full px-3.5 py-2 text-[13px] font-extrabold text-white active:scale-95"
          style={{background:"rgba(255,255,255,0.16)",border:"1.5px solid rgba(255,255,255,0.35)"}}>
          ← Kembali
        </button>
        <div className="mt-2 flex items-center gap-2">
          <BrandMark className="h-[84px] w-[84px]"/>
          <div className="min-w-0">
            <p><BrandWordmark className="text-[34px]"/></p>
            <p className="mt-1.5 text-sm leading-snug text-white/85">Satu hidup, seribu pilihan</p>
          </div>
        </div>
        <h1 className="mt-4 text-lg font-extrabold">Cipta Watak</h1>
        {game && (
          <p className="mt-1 text-sm leading-relaxed text-white/85">
            Hidup lama kau ({game.name}, umur {game.age} tahun) masih tersimpan
            selagi hidup baharu belum dimulakan.
          </p>
        )}
      </div>

      {oldSave && (
        <div className="mt-4 rounded-3xl p-5" style={{background:"#fdf0ec",border:"1.5px solid #e5b4a8"}}>
          <p className="text-sm font-extrabold" style={{color:"var(--danger)"}}>Hidup lama tidak dapat disambung</p>
          <p className="mt-1 text-sm leading-relaxed">
            Hidup lama tu terlalu lama untuk disambung. Mula hidup baharu di bawah.
          </p>
        </div>
      )}

      {corruptSave && (
        <div className="mt-4 rounded-3xl p-5" style={{background:"#fdf0ec",border:"1.5px solid #e5b4a8"}}>
          <p className="text-sm font-extrabold" style={{color:"var(--danger)"}}>Hidup lama tidak dapat dibuka</p>
          <p className="mt-1 text-sm leading-relaxed">
            Hidup lama yang dijumpai tidak lengkap, jadi ia tidak dibuka.
            Cuba lagi, atau mula hidup baharu di bawah.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button onClick={retryLoad} disabled={saveRetrying}
              className="rounded-full px-4 py-2.5 text-sm font-extrabold text-white active:scale-95 disabled:opacity-60"
              style={{background:"var(--blue)"}}>{saveRetrying?"Sedang cuba…":"Cuba Lagi"}</button>
            <button onClick={()=>setCorruptSave(false)}
              className="rounded-full px-4 py-2.5 text-sm font-extrabold text-white active:scale-95"
              style={{background:"var(--green-btn)"}}>Mula Hidup Baharu</button>
          </div>
        </div>
      )}

      {saveSlow && !corruptSave && (
        <div className="mt-4 rounded-3xl p-5" style={{background:"var(--gold-soft)",border:"1.5px solid var(--gold)"}}>
          <p className="text-sm font-extrabold">Permainan lambat dibuka</p>
          <p className="mt-1 text-sm leading-relaxed">
            Kau boleh mula hidup baharu di bawah, atau cuba lagi sekarang.
          </p>
          <button onClick={retryLoad} disabled={saveRetrying}
            className="mt-3 rounded-full px-4 py-2.5 text-sm font-extrabold text-white active:scale-95 disabled:opacity-60"
            style={{background:"var(--blue)"}}>{saveRetrying?"Sedang cuba…":"Cuba lagi"}</button>
        </div>
      )}

      <div className="mt-5 rounded-3xl bg-white p-5 shadow-sm" style={{border:"1px solid var(--line)"}}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-base font-extrabold">Watak Kau</h2>
          <button onClick={randomize} className="flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold text-white active:scale-95"
            style={{background:"var(--blue)"}}>
            <Shuffle size={14}/> Rawak
          </button>
        </div>

        <label className="mt-4 block text-xs font-bold" style={{color:"var(--muted)"}}>NAMA</label>
        <input value={name} onChange={e=>{setName(e.target.value); setNameAuto(false);}} placeholder="cth. Aina Sofea"
          className="mt-1 w-full rounded-xl px-3 py-3 text-base outline-none"
          style={{border:"1.5px solid var(--line)",background:"var(--surface2)"}} />

        <label className="mt-4 block text-xs font-bold" style={{color:"var(--muted)"}}>JANTINA</label>
        <div className="mt-1 grid grid-cols-2 gap-2">
          {["Lelaki","Perempuan"].map(g=>(
            <button key={g} onClick={()=>changeGender(g)}
              className="rounded-xl py-3 text-sm font-bold active:scale-[0.98]"
              style={gender===g
                ? {background:"var(--emerald)",color:"#fff"}
                : {background:"var(--surface2)",border:"1.5px solid var(--line)",color:"var(--ink)"}}>
              {g}
            </button>
          ))}
        </div>

        <label className="mt-4 block text-xs font-bold" style={{color:"var(--muted)"}}>NEGERI KELAHIRAN</label>
        <select value={stateSel} onChange={e=>setStateSel(e.target.value)}
          className="mt-1 w-full rounded-xl px-3 py-3 text-base outline-none"
          style={{border:"1.5px solid var(--line)",background:"var(--surface2)"}}>
          {STATES.map(s=><option key={s} value={s}>{s}</option>)}
        </select>
        {merantauText(identity,stateSel) && (
          <p className="mt-1 text-xs" style={{color:"var(--muted)"}}>{merantauText(identity,stateSel).trim()}</p>
        )}
        <p className="mt-1 text-xs" style={{color:"var(--muted)"}}>
          Mak: {identity.motherName} · Ayah: {identity.fatherName}
        </p>

        <label className="mt-4 block text-xs font-bold" style={{color:"var(--muted)"}}>LATAR KELUARGA</label>
        <div className="mt-1 grid grid-cols-3 gap-2">
          {(["B40","M40","T20"] as const).map(f=>(
            <button key={f} onClick={()=>setFamily(f)}
              className="rounded-xl py-3 text-sm font-extrabold active:scale-[0.98]"
              style={family===f
                ? {background:"var(--gold)",color:"#2a2103"}
                : {background:"var(--surface2)",border:"1.5px solid var(--line)",color:"var(--ink)"}}>
              {f}
            </button>
          ))}
        </div>


        <label className="mt-4 block text-xs font-bold" style={{color:"var(--muted)"}}>ASAL NAMA KELUARGA</label>
        <div className="mt-1 flex flex-wrap gap-2">
          {ASAL_OPTIONS.map(a=>(
            <button key={a} onClick={()=>changeAsal(a)}
              className="rounded-full px-3.5 py-2.5 text-sm font-bold active:scale-[0.97]"
              style={asalSel===a
                ? {background:"var(--emerald)",color:"#fff"}
                : {background:"var(--surface2)",border:"1.5px solid var(--line)",color:"var(--ink)"}}>
              {a}
            </button>
          ))}
        </div>


        {confirmStartAge!==null && game ? (
          <div className="mt-6 rounded-3xl p-5" style={{background:"var(--gold-soft)",border:"1.5px solid var(--gold)"}}>
            <p className="text-sm font-extrabold">Ganti hidup lama?</p>
            <p className="mt-1 text-sm leading-relaxed">
              Hidup {game.name} (umur {game.age} tahun) akan diganti dengan hidup baharu
              bermula umur {confirmStartAge} tahun. Kalau kau batal, hidup lama kekal tersimpan.
            </p>
            <button onClick={()=>start(confirmStartAge)}
              className="mt-3 w-full rounded-2xl py-3.5 text-[15px] font-extrabold text-white shadow-md active:scale-[0.98]"
              style={{background:"var(--green-btn)"}}>
              Ya, Mula Hidup Baharu
            </button>
            <button onClick={()=>setConfirmStartAge(null)}
              className="mt-2 w-full rounded-2xl py-3.5 text-[15px] font-extrabold active:scale-[0.98]"
              style={{background:"#fff",border:"1.5px solid var(--line)",color:"var(--navy)"}}>
              Batal, Kekalkan Hidup Lama
            </button>
          </div>
        ) : (<>
        <button onClick={()=>requestStart(16)}
          className="mt-6 w-full rounded-2xl py-4 text-base font-extrabold text-white shadow-md active:scale-[0.98]"
          style={{background:"var(--blue)"}}>
          ⚡ Mula Umur 16
        </button>
        <p className="mt-1 text-center text-xs" style={{color:"var(--muted)"}}>
          Terus ke Tingkatan 4. SPM tahun depan.
        </p>
        <button onClick={()=>requestStart(0)}
          className="mt-3 w-full rounded-2xl py-4 text-base font-extrabold text-white shadow-md active:scale-[0.98]"
          style={{background:"var(--green-btn)"}}>
          👶 Mula Dari Lahir — Umur 0
        </button>
        </>)}
        {saveNote && !game && <p className="mt-4 text-center text-xs" style={{color:"var(--muted)"}}>{naturalText(saveNote)}</p>}
      </div>
    </div>
  );

  /* ---------- KEMATIAN: kad Saat Terakhir dahulu, ringkasan kemudian ----------
     Watak baru meninggal / simpanan lama yang belum tutup kad versi
     ini: benda pertama pengguna nampak ialah SATU kad besar modal
     dengan latar digelapkan — bukan skrin Ringkasan Hidup. */
  if (game.dead) {
    const deathCardSeen = !!game?.flags?.[DEATH_CARD_FLAG];
    const showDeathCard = deathCardOpen===true || (deathCardOpen===null && !deathCardSeen);
    const showSummary = summaryChosen || deathCardSeen;
    /* Kad ringkas selamat: nilai tersimpan sahaja, optional chaining
       + fallback untuk semua nilai; tiada punca/nilai dijana di sini. */
    const safeAge = Number.isFinite(Number(game?.age)) ? Number(game?.age) : 0;
    const birthYear = game?.birthYear!=null && Number.isFinite(Number(game?.birthYear))
      && Number(game?.birthYear)>1800 ? Math.floor(Number(game?.birthYear)) : null;
    const yearsLabel = birthYear!==null ? `${birthYear} – ${birthYear+safeAge}`
      : "Tahun lahir – tahun meninggal tidak direkod";
    const storedCause = String(game?.deathCauseShort||"").trim()
      || String(game?.deathCause||"").trim() || "Punca kematian tidak direkod";
    const netWorth = Math.round((Number(game?.cash)||0)+(Number(game?.kwsp)||0)
      -((Number(game?.ptptn)||0)+(Number(game?.debtFamily)||0)+(Number(game?.debtCard)||0)));
    const peakNetWorth = game?.peakNetWorth!=null && game?.peakNetWorth!==""
      && Number.isFinite(Number(game?.peakNetWorth)) ? Number(game?.peakNetWorth) : netWorth;
    const happiness = Number.isFinite(Number(game?.stats?.kebahagiaan))
      ? Number(game?.stats?.kebahagiaan) : 0;
    /* Kad Saat Terakhir emoji: satu emoji orang mati 💀 besar di
       tengah atas kad ungu indigo — tiada gambar, merpati, kubur
       atau simbol lain. Glow ungu/putih sangat halus di belakang
       emoji dan animasi terapung perlahan (berhenti bila reduced
       motion, lihat index.css). Overlay penuh skrin ini yang skrol
       bila skrin pendek, jadi skrin belakang tidak boleh ditekan
       semasa popup terbuka. */
    const deathCard = showDeathCard ? (
      <div className="fadein fixed inset-0 z-50 overflow-y-auto px-4 pb-6 pt-[max(1rem,var(--safe-area-inset-top))]"
        role="dialog" aria-modal="true" aria-label="Saat Terakhir"
        style={{background:"rgba(18,41,77,0.55)"}}>
        <div className="flex min-h-full items-center justify-center">
          <div className="pop relative w-full max-w-[448px] rounded-3xl text-center shadow-2xl"
            style={{background:"var(--surface)",color:"var(--ink)",border:"1px solid var(--line)"}}>
            <div className="flex items-center justify-center px-6 pb-1 pt-8">
              <span role="img" aria-label="Orang mati" className="block text-6xl leading-none">💀</span>
            </div>
            <button onClick={()=>closeDeathCard(false)} aria-label="Tutup kad Saat Terakhir"
              className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full active:scale-95"
              style={{background:"var(--surface2)",color:"var(--ink)",border:"1px solid var(--line)"}}>
              <X size={18}/>
            </button>
            <div className="relative mt-3 px-6 pb-6">
              <h2 className="text-[clamp(1.7rem,8vw,2.4rem)] font-extrabold leading-tight [overflow-wrap:anywhere]">{game?.name || "Watak"}</h2>
              <p className="mt-1.5 text-[15px] leading-relaxed [overflow-wrap:anywhere]" style={{color:"var(--muted)"}}>
                {yearsLabel} · {storedCause}
              </p>
              <div className="mt-5 grid grid-cols-2 gap-3">
                {([
                  ["Umur", `${safeAge} tahun`],
                  ["Nilai Bersih", rm(netWorth)],
                  ["Kebahagiaan", `${happiness}%`],
                  ["Nilai Bersih Tertinggi", rm(peakNetWorth)],
                ] as [string,string][]).map(([label,value])=>(
                  <div key={label} className="rounded-2xl px-3 py-3.5"
                    style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>
                    <p className="text-xs font-bold" style={{color:"var(--muted)"}}>{label}</p>
                    <p className="mt-1 text-[17px] font-extrabold leading-snug [overflow-wrap:anywhere]">{value}</p>
                  </div>
                ))}
              </div>
              <button onClick={resetLife}
                className="mt-5 w-full rounded-2xl py-4 text-base font-extrabold text-white active:scale-[0.98]"
                style={{background:"var(--green-btn)"}}>
                Mula Hidup Baharu
              </button>
              <button onClick={()=>closeDeathCard(true)}
                className="mt-2 px-3 py-2 text-sm font-bold underline underline-offset-4 active:scale-[0.98]"
                style={{color:"var(--blue)"}}>
                Lihat Ringkasan
              </button>
            </div>
          </div>
        </div>
      </div>
    ) : null;
    /* Kad ditutup tanpa pilih ringkasan: ringkasan belum dibuka —
       pengguna pilih sendiri bila nak tengok. */
    if (!showSummary) return shell(
      <>
      <div className="pt-8">
        <div className="songket bleed-x py-6 text-white shadow-md" style={{background:"linear-gradient(135deg,#2e2560,#171233)"}}>
          <h1 className="text-[clamp(1.5rem,7vw,2rem)] font-extrabold leading-tight [overflow-wrap:anywhere]">
            Hidup {game?.name || "Watak"} telah tamat
          </h1>
          <p className="mt-1 text-sm text-white/85">
            {yearsLabel} · meninggal pada umur {safeAge} tahun{game?.state ? ` di ${game.state}` : ""}
          </p>
        </div>
        <button onClick={()=>setSummaryChosen(true)}
          className="mt-6 w-full rounded-2xl py-4 text-base font-extrabold text-white shadow-md active:scale-[0.98]"
          style={{background:"var(--blue)"}}>
          Lihat Ringkasan Hidup
        </button>
        <button onClick={()=>setDeathCardOpen(true)}
          className="mt-3 w-full rounded-2xl py-3.5 text-[15px] font-extrabold active:scale-[0.98]"
          style={{background:"#fff",border:"1.5px solid var(--line)",color:"var(--navy)"}}>
          Saat Terakhir
        </button>
        <button onClick={resetLife}
          className="mt-3 w-full rounded-2xl py-4 text-base font-extrabold uppercase tracking-wide active:scale-[0.98]"
          style={{background:"linear-gradient(180deg,#ffe45c,#ffc400)",color:"#2a2103",boxShadow:"0 6px 0 #c99300"}}>
          Mula Hidup Baharu
        </button>
        <div className="mt-4 h-[420px] overflow-hidden rounded-3xl bg-white shadow-sm" style={{border:"1px solid var(--line)"}}>
          <StoryLog game={game} onOpenDeathCard={()=>setDeathCardOpen(true)}/>
        </div>
      </div>
      {deathCard}
      </>
    );
    return shell(
    <>
    <div className="pt-8">
      <div className="songket bleed-x py-6 text-white shadow-md" style={{background:"linear-gradient(135deg,var(--navy),var(--navy2))"}}>
        <p className="text-[11px] font-bold tracking-[0.2em]" style={{color:"var(--gold)"}}>RINGKASAN HIDUP</p>
        <h1 className="mt-2 text-[clamp(1.6rem,7vw,2.2rem)] font-extrabold leading-tight [overflow-wrap:anywhere]">{game?.name || "Watak"}</h1>
        <p className="mt-1 text-sm text-white/85">{yearsLabel} · meninggal pada umur {safeAge}{game?.state ? ` · ${game.state}` : ""}</p>
        <p className="mt-1 text-sm leading-relaxed text-white/70 [overflow-wrap:anywhere]">{storedCause}</p>
        <div className="mt-4 inline-block rounded-full px-4 py-2 text-sm font-extrabold" style={{background:"var(--gold)",color:"#2a2103"}}>
          🏆 Gelaran: {lifeTitle(game)}
        </div>
        <p className="mt-3 text-sm leading-relaxed text-white/80 [overflow-wrap:anywhere]">{legacyText(game)}</p>
      </div>
      <button onClick={()=>setDeathCardOpen(true)}
        className="mt-4 w-full rounded-2xl py-3.5 text-[15px] font-extrabold text-white shadow-md active:scale-[0.98]"
        style={{background:"linear-gradient(165deg,#2e2560,#171233)",border:"1px solid rgba(255,255,255,0.20)"}}>
        Saat Terakhir
      </button>

      <div className="mono mt-5 rounded-3xl bg-white p-5 text-sm shadow-sm" style={{border:"1px solid var(--line)"}}>
        {[
          ["Tunai akhir", rm(Math.max(0,game.cash))],
          ...(game.kwsp>0?[["KWSP terkumpul", rm(game.kwsp)]]:[]),
          ...(game.ptptn>0&&game.tookPtptn?[["Hutang PTPTN", rm(game.ptptn)]]:[]),
          ...((game.debtFamily||0)>0?[["Hutang Keluarga", rm(game.debtFamily)]]:[]),
          ["Nilai bersih", rm(game.cash+game.kwsp-totalDebt(game))],
          ["Kelayakan akhir", game.age<17 && game.qualification==="Tiada SPM"
            ? "Belum tamat sekolah" : game.qualification],
          ["SPM", game.spm ? `${game.spm.category} · ${game.spm.cert?"dapat sijil":"tiada sijil"} · ${game.spm.credits} kredit`
            : game.age<17 ? "Belum sempat ambil SPM" : "Tiada rekod SPM"],
          ["Status kerja akhir", finalWorkLabel(game)],
        ].map(([k,v])=>(
          <div key={k} className="flex items-start justify-between gap-3 border-b border-dashed py-2 last:border-0" style={{borderColor:"var(--line)"}}>
            <span style={{color:"var(--muted)"}}>{k}</span>
            <span className="text-right font-bold [overflow-wrap:anywhere]">{v}</span>
          </div>
        ))}
      </div>

      <div className="mt-5 rounded-3xl bg-white p-5 shadow-sm" style={{border:"1px solid var(--line)"}}>
        <h2 className="text-sm font-extrabold">Keadaan di Hujung Hidup</h2>
        <div className="mt-3 space-y-2">
          {visibleStats(game).map(m=>(
            <div key={m.key} className="flex items-center gap-2 text-xs">
              <span className="w-24 shrink-0 font-bold">{m.label}</span>
              <div className="h-2.5 flex-1 rounded-full" style={{background:"var(--line)"}}>
                <div className="h-full rounded-full" style={{width:game.stats[m.key]+"%",background:m.color}}/>
              </div>
              <span className="mono w-8 text-right font-bold">{game.stats[m.key]}</span>
            </div>
          ))}
        </div>
        <h2 className="mt-5 text-sm font-extrabold">Hubungan Penting</h2>
        <p className="mt-2 text-sm leading-relaxed [overflow-wrap:anywhere]" style={{color:"var(--muted)"}}>
          Mak ({game.mother.name}): {healthLabel(game.mother).toLowerCase()}{game.mother.alive?` (umur ${game.mother.age})`:""} ·{" "}
          Ayah ({game.father.name}): {healthLabel(game.father).toLowerCase()}{game.father.alive?` (umur ${game.father.age})`:""} ·{" "}
          {game.friendMet
            ? `${game.friend.name}, kawan rapat sejak kecil: ${healthLabel(game.friend).toLowerCase()}.`
            : "Kawan rapat: belum sempat berkenalan."}
        </p>
      </div>

      <button onClick={resetLife}
        className="mt-6 w-full rounded-2xl py-4 text-base font-extrabold text-white shadow-md active:scale-[0.98]"
        style={{background:"var(--green-btn)"}}>
        Mula Hidup Baharu
      </button>
      <div className="mt-4 h-[420px] overflow-hidden rounded-3xl bg-white shadow-sm" style={{border:"1px solid var(--line)"}}>
        <StoryLog game={game} onOpenDeathCard={()=>setDeathCardOpen(true)}/>
      </div>
    </div>
    {deathCard}
    </>
    );
  }

  /* ---------- MAIN GAME ---------- */
  const acts = activitiesFor(game);
  const usedCount = 2 - game.slotsLeft;

  return shell(
    <div className="relative grid h-full min-h-0 overflow-hidden bg-white"
      style={{gridTemplateRows:"auto auto minmax(0,1fr) auto auto"}}>
      {/* 1 · header hijau tua dengan logo rasmi */}
      <header className="songket flex h-[58px] items-center gap-1.5 text-white"
        style={{gridRow:1,background:"var(--header-bg)",
          paddingLeft:"max(0.625rem, env(safe-area-inset-left, 0px))",
          paddingRight:"max(0.625rem, env(safe-area-inset-right, 0px))"}}>
        <button onClick={()=>setMenuOpen(true)} aria-label="Menu"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full active:scale-95"
          style={{background:"rgba(255,255,255,0.14)"}}>
          <Menu size={19}/>
        </button>
        <p className="flex min-w-0 flex-1 items-center gap-1 overflow-hidden">
          <BrandMark className="h-10 w-10"/>
          <BrandWordmark className="text-[16px] sm:text-[18px]"/>
        </p>
        <button onClick={()=>setPanel(panel==="dunia"?null:"dunia")}
          className="shrink-0 rounded-full px-2.5 py-2 text-[13px] font-extrabold text-white active:scale-95"
          style={{background:panel==="dunia"?"var(--emerald2)":"rgba(255,255,255,0.16)",
            border:"1.5px solid rgba(255,255,255,0.35)"}}>🌍 Dunia</button>
        {!confirmReset ? (
          <button onClick={()=>setConfirmReset(true)}
            className="shrink-0 rounded-full px-2.5 py-2 text-[12px] font-extrabold active:scale-95 sm:px-3.5 sm:text-[13px]"
            style={{background:"rgba(255,255,255,0.14)",color:"var(--gold)",border:"1.5px solid rgba(242,183,5,0.55)"}}>
            Hidup Baharu
          </button>
        ) : (
          <span className="flex shrink-0 gap-1.5">
            <button onClick={resetLife} className="rounded-full px-3 py-2 text-xs font-extrabold text-white active:scale-95" style={{background:"var(--danger)"}}>
              Tamatkan hidup ini?
            </button>
            <button onClick={()=>setConfirmReset(false)} className="rounded-full px-3 py-2 text-xs font-bold text-white active:scale-95" style={{background:"rgba(255,255,255,0.2)"}}>
              Batal
            </button>
          </span>
        )}
      </header>

      {/* 2 · strip profil */}
      <div className="grid grid-cols-[54px_minmax(0,1fr)_98px] items-center gap-2.5 py-2.5"
        style={{gridRow:2,background:"var(--profile-bg)",borderBottom:"1px solid var(--line)",
          paddingLeft:"max(0.75rem, env(safe-area-inset-left, 0px))",
          paddingRight:"max(0.75rem, env(safe-area-inset-right, 0px))"}}>
        <div className="flex h-[54px] w-[54px] items-center justify-center rounded-full bg-white text-[32px] leading-none shadow-sm"
          style={{border:"2px solid #fff"}} aria-hidden>{avatarEmoji(game)}</div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span aria-hidden className="shrink-0 text-[13px] leading-none">🇲🇾</span>
            <h1 className="min-w-0 truncate font-extrabold leading-tight underline decoration-2 underline-offset-2"
              style={{color:"var(--blue)",fontSize:`clamp(13px,${Math.min(5.4,95/Math.max(12,game.name.length))}vw,20px)`}}
              title={game.name}>{game.name}</h1>
            <button onClick={()=>setPanel("profil")} aria-label="Info profil"
              className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full text-white active:scale-95"
              style={{background:"var(--blue)"}}>
              <Info size={11}/>
            </button>
          </div>
          <p className="mt-0.5 truncate text-[13px]" style={{color:"var(--muted)"}} title={profileStatus(game)}>
            {profileStatus(game)}
          </p>
        </div>
        <div className="min-w-0 text-right">
          {(() => {
            const debt = totalDebt(game);
            const showDebt = game.age>=18 && moneyShown(game)<=0 && debt>0;
            const amount = showDebt ? debt : Math.max(0, moneyShown(game));
            const text = rm(amount);
            return (<>
              <p className="mono whitespace-nowrap font-extrabold leading-none tabular-nums"
                style={{color:showDebt?"var(--danger)":"var(--blue)",
                  fontSize:text.length>10?"13px":text.length>8?"15px":"18px"}}>{text}</p>
              <p className="mt-1 whitespace-nowrap text-[11px] font-bold" style={{color:showDebt?"var(--danger)":"var(--muted)"}}>
                {showDebt?"Hutang":moneyLabel(game)}
              </p>
              {game.age>=7 && game.lastFinanceSummary && (
                <p className="mono mt-0.5 whitespace-nowrap text-[9px] font-bold tabular-nums"
                  style={{color:game.lastFinanceSummary.cashChange>=0?"var(--emerald)":"var(--danger)"}}>
                  {(game.lastFinanceSummary.cashChange>=0?"+":"−")+rm(Math.abs(game.lastFinanceSummary.cashChange))} tahun lepas
                </p>)}
            </>);
          })()}
        </div>
      </div>

      {/* 5 · panel statistik — dalam aliran grid, latar putih solid, bukan overlay */}
      {/* Panel paling bawah: latar putihnya merebak masuk kawasan home
          indicator, kandungan statistik kekal di atas safe area bawah. */}
      <div className="relative bg-white pt-[22px]"
        style={{gridRow:5,borderTop:"1.5px solid var(--line)",
          paddingLeft:"max(1rem, env(safe-area-inset-left, 0px))",
          paddingRight:"max(1rem, env(safe-area-inset-right, 0px))",
          paddingBottom:"calc(0.75rem + env(safe-area-inset-bottom, 0px))"}}>
        {visibleStats(game).map(m=>{
          const short:Record<string,string>={kebahagiaan:"Bahagia",kesihatan:"Kesihatan",
            kepintaran:game.age<=6?"Perkembangan":"Pintar",penampilan:"Rupa",
            disiplin:"Disiplin",reputasi:"Reputasi"};
          const s={label:short[m.key]||m.label, icon:m.icon, v:game.stats[m.key]};
          const Icon = s.icon;
          return (
            <div key={s.label} className="grid h-[28px] grid-cols-[88px_18px_minmax(0,1fr)_50px] items-center gap-2">
              <span className="text-right text-[12px] font-bold leading-none">{s.label}</span>
              <Icon size={16} style={{color:"var(--blue)"}}/>
              <div className="h-[15px] min-w-0 overflow-hidden rounded-full" style={{background:"#e6ecf4"}}>
                <div className="h-full rounded-full transition-all duration-500"
                  style={{width:s.v+"%",background:statBarColor(s.v)}}/>
              </div>
              <span className="rounded-md py-0.5 text-center text-[12px] font-extrabold tabular-nums"
                style={{background:"var(--blue-soft)",color:"var(--blue-dark)"}}>{s.v}%</span>
            </div>
          );
        })}
      </div>

      {/* panel Hubungan */}
      {panel==="hubungan" && (
      <div className="fadein fixed inset-0 z-40 overflow-y-auto px-4 pb-8 pt-[max(1rem,var(--safe-area-inset-top))]" style={{background:"rgba(10,22,40,0.66)"}}>
       <div className="flex min-h-full items-end justify-center sm:items-center">
        <div className="pop w-full max-w-[448px] rounded-3xl bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-extrabold"><Users size={19} style={{color:"var(--blue)"}}/> Hubungan</h2>
          <button onClick={()=>setPanel(null)} aria-label="Tutup" className="flex h-9 w-9 items-center justify-center rounded-full active:scale-95" style={{background:"var(--surface2)",border:"1.5px solid var(--line)"}}><X size={18}/></button>
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {([["manusia","👥 Manusia"],["haiwan","🐾 Haiwan"],["organisasi","🏢 Organisasi"],["mesin","🤖 Mesin dan Sistem"]] as const).map(([f,label])=>(
            <button key={f} onClick={()=>setRelFilter(f)}
              className="rounded-full px-3.5 py-2 text-[13px] font-extrabold active:scale-95"
              style={relFilter===f
                ? {background:"var(--blue)",color:"#fff"}
                : {background:"var(--surface2)",border:"1.5px solid var(--line)",color:"var(--ink)"}}>
              {label}
            </button>
          ))}
        </div>
        {relFilter!=="manusia" && (
          <WorldEntitySection game={game} setGame={setGame} filter={relFilter}
            selectedEntityId={selectedEntityId} setSelectedEntityId={setSelectedEntityId}/>
        )}
        {relFilter==="manusia" && (<>
        <div className="mt-3 space-y-3">
          {[
            {label:"Mak", p:game.mother, emoji:"👩"},
            {label:"Ayah", p:game.father, emoji:"👨"},
            {label:"Kawan Rapat", p:game.friend, emoji:game.friendGender==="Perempuan"?"👩":"👨"},
          ].map(({label,p,emoji})=>{
            const isFriend = label==="Kawan Rapat";
            if (isFriend && !game.friendMet) return (
              <div key={label} className="flex items-center gap-3 text-sm" style={{color:"var(--muted)"}}>
                <span className="text-xl">❓</span>
                <span><b>Kawan Rapat</b> — belum berkenalan. Mungkin di sekolah rendah nanti…</span>
              </div>
            );
            if (!p.alive) return (
              <div key={label} className="flex items-center gap-3 opacity-70">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg grayscale" style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>{emoji}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold [overflow-wrap:anywhere]">{label}: {p.name}</p>
                  <p className="text-xs" style={{color:"var(--muted)"}}>🕊️ Meninggal dunia pada umur {p.deathAge}</p>
                </div>
              </div>
            );
            return (
              <div key={label} className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg" style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>{emoji}</span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold leading-snug [overflow-wrap:anywhere]">{label}: {p.name}</p>
                  <p className="text-xs leading-snug" style={{color:"var(--muted)"}}>
                    {isFriend && p.closeness<=5 ? "Baru berkenalan" : `Umur ${p.age} · ${healthLabel(p)}`}
                  </p>
                  <div className="mt-1 h-2 rounded-full" style={{background:"var(--line)"}}>
                    <div className="h-full rounded-full transition-all duration-500" style={{width:p.closeness+"%",background:"var(--blue)"}}/>
                  </div>
                </div>
                <span className="mono shrink-0 text-xs font-bold">{p.closeness}</span>
              </div>
            );
          })}
        </div>
        {(()=>{ const active=(game.npcs||[]).filter(npcActive);
          const aCount=active.filter(n=>n.tier==="A").length;
          const bCount=active.filter(n=>n.tier==="B").length;
          const selected=(game.npcs||[]).find(n=>n.id===selectedNpcId)||null;
          const groups=["Keluarga","Kawan","Jiran","Sekolah / Kerja","Kenalan"];
          return (<>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold">Orang Sekeliling Kau</h3>
          <button onClick={()=>{ const res=addNpcByButton(game); setGame(res.g); setSelectedNpcId(res.id); }}
            className="rounded-full px-4 py-2.5 text-sm font-extrabold text-white shadow-sm active:scale-95"
            style={{background:"var(--green-btn)"}}>+ Kenalan</button>
        </div>
        <p className="mt-1 text-xs leading-relaxed" style={{color:"var(--muted)"}}>
          {active.length} orang sekeliling kau di {game.state}. Mereka membesar, bekerja dan berpindah sendiri setiap tahun.
        </p>
        {selected && (
          <div className="pop mt-3 rounded-2xl p-4" style={{background:"var(--gold-soft)",border:"1.5px solid var(--gold)"}}>
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 text-base font-extrabold leading-snug [overflow-wrap:anywhere]">
                {selected.name}
                <span className="block text-xs font-bold" style={{color:"var(--muted)"}}>
                  {selected.relationToPlayer} · umur {selected.age} · {selected.gender} · {npcStatusText(selected)}
                </span>
              </p>
              <button onClick={()=>setSelectedNpcId(null)} aria-label="Tutup"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full active:scale-95"
                style={{background:"#fff",border:"1.5px solid var(--line)"}}><X size={15}/></button>
            </div>
            <ul className="mt-2 space-y-1 text-[13px] leading-relaxed">
              <li><b>Sifat:</b> {selected.personality.join(", ")||"—"} · <b>Minat:</b> {selected.interests.join (", ")||"—"}</li>
              <li><b>Tinggal di:</b> {selected.state} · <b>Sekolah:</b> {selected.education}
                {selected.job?<> · <b>Kerja:</b> {selected.job}</>:""}</li>
              <li>{selected.marital}{selected.children?` · ${selected.children} anak`:""}
                {selected.metAge!==undefined?` · berkenalan masa kau umur ${selected.metAge}`:""}</li>
              <li><b>Percaya pada kau</b> {selected.trust} · <b>Rapat</b> {selected.closeness}</li>
              {selected.memory.length>0 && (
                <li><b>Kenangan terakhir:</b> {naturalText(selected.memory[selected.memory.length-1].text)}</li>)}
              {selected.relations.filter(r=>r.id!=="player").length>0 && (
                <li><b>Kenalan dia:</b> {selected.relations.filter(r=>r.id!=="player").slice(0,4).map(r=>{
                  const other=(game.npcs||[]).find(n=>n.id===r.id);
                  return other?`${other.name.split(" ")[0]} (${r.kind.toLowerCase()})`:null;
                }).filter(Boolean).join(", ")||"—"}</li>)}
            </ul>
            <div className="mt-2 h-2 rounded-full" style={{background:"#fff"}}>
              <div className="h-full rounded-full transition-all duration-500"
                style={{width:selected.closeness+"%",background:"var(--blue)"}}/>
            </div>
            {npcActionsFor(game,selected).length>0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {npcActionsFor(game,selected).map(([kind,label])=>(
                  <button key={kind} onClick={()=>setGame(g=>g?interactNpc(g,selected.id,kind):g)}
                    className="rounded-full px-3 py-2 text-xs font-extrabold active:scale-95"
                    style={{background:"#fff",border:"1.5px solid var(--line)",color:"var(--blue-dark)"}}>
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
        {groups.map(group=>{
          const members=active.filter(n=>npcGroupOf(n)===group)
            .sort((x,y)=>y.closeness-x.closeness);
          if (!members.length) return null;
          return (
          <div key={group} className="mt-4">
            <h4 className="text-[13px] font-extrabold" style={{color:"var(--navy)"}}>
              {group} <span style={{color:"var(--muted)"}}>({members.length})</span>
            </h4>
            <div className="mt-1.5 space-y-1.5">
              {members.map(npc=>(
                <button key={npc.id} onClick={()=>setSelectedNpcId(npc.id)}
                  className="flex w-full items-center gap-2.5 rounded-2xl p-3 text-left active:scale-[0.99]"
                  style={{background:selectedNpcId===npc.id?"var(--blue-soft)":"var(--surface2)",
                    border:`1.5px solid ${selectedNpcId===npc.id?"var(--blue)":"var(--line)"}`}}>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-base"
                    style={{border:"1px solid var(--line)"}} aria-hidden>
                    {npc.age<7?"🧒":npc.age<13?"🎒":npc.age<=17?"🧑‍🎓":npc.age>=60?"👴":npc.gender==="Perempuan"?"👩":"👨"}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-extrabold leading-snug [overflow-wrap:anywhere]">
                      {npc.name}
                    </span>
                    <span className="block text-xs leading-snug" style={{color:"var(--muted)"}}>
                      {npc.relationToPlayer} · umur {npc.age} · {npcStatusText(npc)}
                    </span>
                  </span>
                  <span className="mono shrink-0 text-right text-[11px] font-bold leading-tight" style={{color:"var(--muted)"}}>
                    percaya {npc.trust}<br/>rapat {npc.closeness}
                  </span>
                </button>
              ))}
            </div>
          </div>);
        })}
        {(game.npcs||[]).some(n=>!npcActive(n)) && (
          <p className="mt-4 text-xs leading-relaxed" style={{color:"var(--muted)"}}>
            Telah pergi: {(game.npcs||[]).filter(n=>!npcActive(n)).slice(0,8)
              .map(n=>`${n.name} (${n.alive?"berpindah":"meninggal umur "+n.deathAge})`).join(" · ")}
          </p>
        )}
          </>); })()}
        </>)}
        <button onClick={()=>setPanel(null)} className="mt-4 w-full rounded-2xl py-3.5 text-sm font-extrabold text-white active:scale-[0.98]" style={{background:"var(--blue)"}}>Tutup</button>
        </div>
       </div>
      </div>
      )}

      {/* panel Dunia — Draft 3.0 Living World */}
      {panel==="dunia" && (
      <div className="fadein fixed inset-0 z-40 overflow-y-auto px-4 pb-8 pt-[max(1rem,var(--safe-area-inset-top))]" style={{background:"rgba(10,22,40,0.66)"}}>
       <div className="flex min-h-full items-end justify-center sm:items-center">
        <div className="pop w-full max-w-[448px] rounded-3xl bg-white p-5 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold">🌍 Dunia</h2>
            <button onClick={()=>setPanel(null)} aria-label="Tutup" className="flex h-9 w-9 items-center justify-center rounded-full active:scale-95" style={{background:"var(--surface2)",border:"1.5px solid var(--line)"}}><X size={18}/></button>
          </div>
          <DuniaPanel game={game} setGame={setGame}
            selectedEntityId={selectedEntityId} setSelectedEntityId={setSelectedEntityId}
            onClose={()=>setPanel(null)}/>
        </div>
       </div>
      </div>
      )}

      {/* panel Aktiviti */}
      {panel==="aktiviti" && (
      <div className="fadein fixed inset-0 z-40 overflow-y-auto px-4 pb-8 pt-[max(1rem,var(--safe-area-inset-top))]" style={{background:"rgba(10,22,40,0.66)"}}>
       <div className="flex min-h-full items-end justify-center sm:items-center">
        <div className="pop w-full max-w-[448px] rounded-3xl bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold">Aktiviti</h2>
          <button onClick={()=>setPanel(null)} aria-label="Tutup" className="flex h-9 w-9 items-center justify-center rounded-full active:scale-95" style={{background:"var(--surface2)",border:"1.5px solid var(--line)"}}><X size={18}/></button>
        </div>
      {game.age<=2 ? (
        <div className="mt-3 text-center">
          <p className="text-5xl" aria-hidden>👶</p>
          <p className="mt-3 text-[15px] leading-relaxed">
            Kau masih bayi. Aktiviti akan terbuka apabila kau membesar.
          </p>
          <p className="mt-2 text-sm leading-relaxed" style={{color:"var(--muted)"}}>
            {game.age===0 && "Baru lahir. Tidur, menyusu, kenal suara dan muka Mak dan Ayah, dan senyum bila diagah."}
            {game.age===1 && "Langkah pertama jatuh bangun, perkataan pertama satu perkataan, dan tunjuk benda yang kau nak."}
            {game.age===2 && "Lari kecil, gabung dua perkataan macam 'nak susu', dan mula makan sendiri dengan sudu."}
          </p>
        </div>
      ) : (
      <div className="mt-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold">Aktiviti tahun ini {usedCount}/2</h3>
          <span className="mono rounded-full px-2.5 py-1 text-[11px] font-bold" style={{background:"var(--gold-soft)",color:"#5c4a12"}}>
            {game.slotsLeft} lagi boleh pilih
          </span>
        </div>
        {(() => {
          const open = game.pending || game.slotsLeft<=0 ? []
            : acts.filter(a=>!game.activitiesUsed.includes(a.id));
          if (!open.length) return (
            <p className="mt-3 rounded-xl px-3 py-2.5 text-sm" style={{background:"var(--surface2)",border:"1px solid var(--line)",color:"var(--muted)"}}>
              {game.pending ? "Selesaikan peristiwa dahulu." : "Aktiviti tahun ini dah penuh."}
            </p>);
          return (
        <div className="mt-3 grid grid-cols-2 gap-2">
          {open.map(act=>{
            const Icon = act.icon;
            return (
              <button key={act.id} onClick={()=>setGame(g=>g?doActivity(g,act):g)}
                className="rounded-2xl p-3 text-left active:scale-[0.97]"
                style={{background:"var(--surface2)",border:"1.5px solid var(--line)"}}>
                <Icon size={18} style={{color:"var(--emerald)"}}/>
                <p className="mt-1 text-[13px] font-extrabold leading-tight">{act.label}</p>
                <p className="mt-0.5 text-[11px] leading-tight" style={{color:"var(--muted)"}}>{act.desc}</p>
              </button>
            );
          })}
        </div>);
        })()}
        {game.activityNotes.length>0 && (
          <ul className="mt-3 space-y-1.5">
            {game.activityNotes.map((n,i)=>(
              <li key={i} className="rounded-xl px-3 py-2 text-xs leading-relaxed [overflow-wrap:anywhere]"
                style={{background:"var(--gold-soft)",color:"#5c4a12"}}>✓ {n}</li>
            ))}
          </ul>
        )}
        {game.slotsLeft===0 && <p className="mt-2 text-xs" style={{color:"var(--muted)"}}>Slot habis — tambah umur untuk tahun baharu.</p>}
      </div>
      )}
        <button onClick={()=>setPanel(null)} className="mt-4 w-full rounded-2xl py-3.5 text-sm font-extrabold text-white active:scale-[0.98]" style={{background:"var(--blue)"}}>Tutup</button>
        </div>
       </div>
      </div>
      )}

      {/* 3 · log cerita (satu-satunya kawasan scroll, berhenti di atas bar tab) */}
      <div className="min-h-0" style={{gridRow:3}}>
        <StoryLog game={game} logRef={logRef}/>
      </div>

      {/* 4 · bar tab biru solid + butang bulat Umur di lajur tengah */}
      <nav className="relative h-[76px]" style={{gridRow:4,background:"linear-gradient(180deg,#1f6fd6,#1859ad)",
        paddingLeft:"env(safe-area-inset-left, 0px)",
        paddingRight:"env(safe-area-inset-right, 0px)"}}>
        <div className="grid h-full grid-cols-5">
          {([
            {id:"stage" as const, label:stageLabel(game), icon:game.age<3?Baby:game.age<=17?School:game.studying?GraduationCap:Briefcase, bg:"var(--orange)"},
            {id:"aset" as const, label:"Aset", icon:WalletIcon, bg:"var(--teal)"},
            null,
            {id:"hubungan" as const, label:"Hubungan", icon:Heart, bg:"var(--teal)"},
            {id:"aktiviti" as const, label:"Aktiviti", icon:MoreHorizontal, bg:"var(--teal)"},
          ]).map((t,i)=> t===null ? <span key={i}/> : (
            <button key={t.id} onClick={()=>setPanel(panel===t.id?null:t.id)}
              className="flex min-w-0 flex-col items-center justify-center gap-1 active:scale-95"
              style={{background:panel===t.id?"rgba(255,255,255,0.22)":"transparent"}}>
              <span className="flex h-[44px] w-[44px] items-center justify-center rounded-full text-white" style={{background:t.bg}}>
                <t.icon size={21}/>
              </span>
              <span className="whitespace-nowrap text-[12px] font-bold leading-none text-white">{t.label}</span>
            </button>
          ))}
        </div>
        <button onClick={()=>setGame(g=>g?ageUp(g):g)} disabled={!!game.pending || tutorialStep!==null}
          aria-label={`Umur — naik ke ${game.age+1} tahun`}
          className="absolute left-1/2 top-1/2 z-10 flex h-[92px] w-[92px] -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full text-white shadow-xl active:scale-95 disabled:opacity-60"
          style={{background:"radial-gradient(circle at 35% 30%,#2fbf63,var(--green-btn) 65%)",border:"5px solid #fff"}}>
          <Plus size={40} strokeWidth={3.5} className="-mb-1"/>
          <span className="text-[15px] font-extrabold leading-none">Umur</span>
        </button>
      </nav>

      {/* panel peringkat hidup / Aset / profil */}
      {(panel==="stage"||panel==="aset"||panel==="profil") && (
      <div className="fadein fixed inset-0 z-40 overflow-y-auto px-4 pb-8 pt-[max(1rem,var(--safe-area-inset-top))]" style={{background:"rgba(10,22,40,0.66)"}}>
       <div className="flex min-h-full items-end justify-center sm:items-center">
        <div className="pop w-full max-w-[448px] rounded-3xl bg-white p-5 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-extrabold">
              {panel==="stage"?stageLabel(game):panel==="aset"?"Aset":"Profil"}
            </h2>
            <button onClick={()=>setPanel(null)} aria-label="Tutup" className="flex h-9 w-9 items-center justify-center rounded-full active:scale-95" style={{background:"var(--surface2)",border:"1.5px solid var(--line)"}}><X size={18}/></button>
          </div>
          {panel==="aset" && game.age<7 && (
            <div className="mt-3 text-center">
              <p className="text-5xl" aria-hidden>🐷</p>
              <p className="mt-3 text-[15px] leading-relaxed">Kau belum ada aset. Makan, pakaian dan penjagaan kau ditanggung Mak dan Ayah.</p>
              <p className="mt-2 text-sm" style={{color:"var(--muted)"}}>Baki: {rm(Math.max(0,game.cash))}</p>
              <p className="mt-1 text-xs" style={{color:"var(--muted)"}}>Ringkasan belanja duit poket akan muncul dari umur 7 tahun.</p>
            </div>
          )}
          {panel==="aset" && game.age>=7 && (
            <>
            <ul className="mt-3 space-y-1.5 text-sm">
              {assetRows(game).map(([k,v])=>(
                <li key={k} className="flex justify-between gap-3 rounded-xl px-3 py-2.5" style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>
                  <span>{k}</span><b className="text-right">{v}</b>
                </li>
              ))}
              {Number(game.flags.pelaburan||0)>0 && (
                <li className="flex justify-between gap-3 rounded-xl px-3 py-2.5" style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>
                  <span>Pelaburan mudah</span><b>{rm(Number(game.flags.pelaburan))}</b>
                </li>)}
              {!!game.flags.ada_bisnes && (
                <li className="flex justify-between gap-3 rounded-xl px-3 py-2.5" style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>
                  <span>Aset</span><b>Perniagaan sendiri</b>
                </li>)}
            </ul>
            {!game.pending && game.age>=18 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {([
                  ["bisnes","Mula Perniagaan RM10,000",!game.flags.ada_bisnes&&game.cash>=10000],
                  ["labur","Labur RM5,000",game.cash>=5000],
                  ["motor","Beli Motor RM9,000",!game.flags.ada_motor&&!!game.flags.lesen_motor&&game.cash>=9000],
                  ["kereta","Beli Kereta RM25,000",!game.flags.ada_kereta&&!!game.flags.lesen_kereta&&game.cash>=25000],
                  ["rumah","Deposit Rumah RM15,000",!game.flags.ada_rumah&&game.cash>=15000],
                  /* pemain buka pilihan lesen sendiri — popup tidak
                     perlu ganggu setiap tahun untuk ini */
                  ["lesen-motor","Ambil Lesen Motor (B2) RM650",!hasLicense(game,"lesen-motor")&&game.cash>=650],
                  ["lesen-kereta","Ambil Lesen Kereta (D) RM1,300",!hasLicense(game,"lesen-kereta")&&game.cash>=1300],
                ] as [string,string,boolean][]).filter(([, ,ok])=>ok).map(([kind,label])=>(
                  <button key={kind} onClick={()=>{
                      if (kind==="lesen-motor"||kind==="lesen-kereta"){
                        setPanel(null);
                        setGame(g=>g?openLicenseEvent(g,kind as LicenseKind):g);
                      } else setGame(g=>g?careerAction(g,kind):g);
                    }}
                    className="rounded-full px-3 py-2 text-xs font-extrabold text-white active:scale-95" style={{background:"var(--blue)"}}>
                    {label}
                  </button>
                ))}
              </div>
            )}
            <h3 className="mt-4 text-sm font-extrabold">Ringkasan Tahun Lepas{game.lastFinanceSummary?` (umur ${game.lastFinanceSummary.age})`:""}</h3>
            {!game.lastFinanceSummary
              ? <p className="mt-1 rounded-xl px-3 py-2.5 text-sm" style={{background:"var(--surface2)",border:"1px solid var(--line)",color:"var(--muted)"}}>
                  Ringkasan belanja akan muncul selepas kau tambah umur.
                </p>
              : (()=>{ const f=game.lastFinanceSummary;
                  const simpan=f.income-f.totalExpenses-f.debtPaid;
                  const signed=(n:number)=>(n>=0?"+":"−")+rm(Math.abs(n));
                  const rows:[string,string,boolean?][]=[
                    [game.age<=17?`Duit poket diterima (${f.incomeLabel})`
                      :`Pendapatan (${f.incomeLabel})`,signed(f.income)],
                    [game.age<=17?"Belanja duit poket":"Belanja","−"+rm(f.totalExpenses)],
                    ...Object.entries(f.expenses).filter(([,v])=>v>0)
                      .sort((a,b)=>b[1]-a[1]).map(([k,v]):[string,string,boolean]=>[k,"−"+rm(v),true]),
                    ...(f.debtPaid>0?[["Bayar hutang","−"+rm(f.debtPaid)] as [string,string]]:[]),
                    [game.age<=17?"Baki duit poket disimpan"
                      :"Simpan bersih (pendapatan − belanja − bayar hutang)",signed(simpan)],
                    ...(f.loanIn>0?[["Pinjaman masuk",signed(f.loanIn)] as [string,string]]:[]),
                    ...(f.assetBuy>0?[["Beli aset","−"+rm(f.assetBuy)] as [string,string]]:[]),
                    ...(f.assetSell>0?[["Jual aset",signed(f.assetSell)] as [string,string]]:[]),
                    ["Perubahan tunai tahun lepas",signed(f.cashChange)],
                    ["Baki akhir",rm(f.cashEnd)],
                  ];
                  return (<>
                    <ul className="mt-2 space-y-1.5 text-sm">
                      {rows.map(([k,v,sub])=>(
                        <li key={k} className={`flex justify-between gap-3 rounded-xl px-3 ${sub?"ml-4 py-1.5 text-[13px]":"py-2.5"}`}
                          style={{background:sub?"#fff":"var(--surface2)",border:"1px solid var(--line)",color:sub?"var(--muted)":"inherit"}}>
                          <span className="[overflow-wrap:anywhere]">{k}</span>
                          <b className="mono shrink-0">{v}</b>
                        </li>))}
                    </ul>
                    {f.note && <p className="mt-2 text-xs leading-relaxed" style={{color:"var(--muted)"}}>{naturalText(f.note)}</p>}
                  </>); })()}
            <h3 className="mt-4 text-sm font-extrabold">Duit Masuk dan Keluar Terakhir</h3>
            {(game.transactions||[]).length===0
              ? <p className="mt-1 text-sm" style={{color:"var(--muted)"}}>Belum ada lagi.</p>
              : <ul className="mono mt-2 space-y-1 text-xs">
                  {[...(game.transactions||[])].slice(-15).reverse().map((t,i)=>(
                    <li key={i} className="flex justify-between gap-3 rounded-lg px-2.5 py-1.5" style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>
                      <span className="[overflow-wrap:anywhere]">Umur {t.age} · {naturalText(t.label)}</span>
                      <b className="shrink-0" style={{color:t.amount>=0?"var(--emerald)":"var(--danger)"}}>{t.amount>=0?"+":""}{rm(t.amount)}</b>
                    </li>))}
                </ul>}
            </>
          )}
          {panel!=="aset" && (
            <ul className="mt-3 space-y-1.5 text-sm">
              {(panel==="profil"
                ? [["Nama",game.name],["Jantina",game.gender],["Umur",`${game.age} tahun`],
                   ["Tarikh lahir",game.birthDate||"—"],["Negeri lahir",game.state],
                   ["Asal keluarga",game.asalNama],["Latar keluarga",game.family],
                   ["Sifat",(game.personality||[]).join(", ")||"—"],["Bakat",game.talent||"—"],
                   ["Minat",(game.interests||[]).join(", ")||"—"],
                   ["Pasangan",String(game.flags.nama_pasangan||"Tiada")],["Anak",String(game.childrenCount||0)],
                   ["Sekolah / kelayakan",game.age<17&&!game.spm?displayStatus(game):game.qualification],
                   ["Pekerjaan",game.job?game.job.title:displayStatus(game)],
                   ...(game.age>=7?[["Disiplin",String(game.stats.disiplin)]]:[]),
                   ...(game.age>=12?[["Reputasi",String(game.stats.reputasi)]]:[])]
                : [["Umur",`${game.age} tahun`],["Peringkat",stageLabel(game)],
                   ["Status",displayStatus(game)],
                   ...(game.studying?[["Pengajian",`${game.studying.label} · ${game.studying.yearsLeft} tahun lagi`]]:[]),
                   ...(game.spm?[["SPM",`${game.spm.category} · ${game.spm.credits} kredit · ${game.spm.cert?"dapat sijil":"tiada sijil"}`]]:[]),
                   ["Kelayakan",game.age<17&&!game.spm?"Masih bersekolah":game.qualification],
                   ...(game.job?[["Pekerjaan",game.job.title],["Gaji",`${rm(game.job.salary)}/tahun`]]:[]),
                   ["Keluarga",`Mak ${game.mother.alive?`umur ${game.mother.age}`:"telah meninggal"} · Ayah ${game.father.alive?`umur ${game.father.age}`:"telah meninggal"}`],
                  ]).map(([k,v])=>(
                <li key={k} className="flex justify-between gap-3 rounded-xl px-3 py-2.5" style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>
                  <span className="shrink-0">{k}</span><b className="text-right [overflow-wrap:anywhere]">{v}</b>
                </li>
              ))}
            </ul>
          )}
          {panel==="stage" && game.job && !game.retired && !game.pending && (
            <div className="mt-4">
              <h3 className="text-sm font-extrabold">Tindakan Kerjaya</h3>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {([
                  ["naik","Minta Naik Pangkat",game.job.yearsExp>=3],
                  ["tukar","Tukar Kerja",true],["berhenti","Berhenti Kerja",true],
                ] as [string,string,boolean][]).filter(([, ,ok])=>ok).map(([kind,label])=>(
                  <button key={kind} onClick={()=>setGame(g=>g?careerAction(g,kind):g)}
                    className="rounded-full px-3 py-2 text-xs font-extrabold text-white active:scale-95" style={{background:"var(--blue)"}}>
                    {label}
                  </button>
                ))}
              </div>
              {game.job.yearsExp<3 && <p className="mt-1 text-xs" style={{color:"var(--muted)"}}>Kerja dulu beberapa tahun, baru senang minta naik pangkat.</p>}
            </div>
          )}
          {panel==="stage" && game.age>=18 && !game.job && !game.studying && !game.retired && (
            <div className="mt-4">
              <h3 className="text-sm font-extrabold">Cara kau cari pendapatan sekarang</h3>
              <div className="mt-2 space-y-2">
                {([
                  ["cari","Cari Kerja Tetap","Peluang tawaran ikut kelayakan tiap tahun"],
                  ["gig","Buat Kerja Sambilan / Gig","Pendapatan sambilan RM200–RM1,600 sebulan"],
                  ["rehat","Rehat / Jaga Keluarga","Pendapatan kecil, keluarga sokong tempat tinggal"],
                ] as const).map(([mode,label,desc])=>(
                  <button key={mode}
                    onClick={()=>setGame(g=>g?{...g,financeMode:mode}:g)}
                    className="w-full rounded-2xl p-3 text-left active:scale-[0.98]"
                    style={game.financeMode===mode
                      ? {background:"var(--blue)",color:"#fff"}
                      : {background:"var(--surface2)",border:"1.5px solid var(--line)",color:"var(--ink)"}}>
                    <span className="block text-sm font-extrabold">{label}{game.financeMode===mode?" ✓":""}</span>
                    <span className="mt-0.5 block text-xs" style={{color:game.financeMode===mode?"rgba(255,255,255,0.85)":"var(--muted)"}}>{desc}</span>
                  </button>
                ))}
              </div>
              {game.unemployedYears>=2 && (
                <p className="mt-2 text-xs leading-relaxed" style={{color:"var(--muted)"}}>
                  Dah {game.unemployedYears} tahun tiada kerja tetap — peluang tawaran kerja apa saja kini jauh lebih tinggi.
                </p>
              )}
            </div>
          )}
          {panel==="stage" && game.age<=2 && (
            <button onClick={()=>{setPanel(null); jumpToSchool();}} disabled={!!game.pending}
              className="mt-4 w-full rounded-2xl py-3.5 text-sm font-extrabold active:scale-[0.98] disabled:opacity-50"
              style={{background:"var(--gold-soft)",border:"1.5px solid var(--gold)",color:"#5c4a12"}}>
              ⏩ Lompat ke Sekolah Rendah (umur 7)
            </button>
          )}
          <button onClick={()=>setPanel(null)} className="mt-4 w-full rounded-2xl py-3.5 text-sm font-extrabold text-white active:scale-[0.98]" style={{background:"var(--blue)"}}>Tutup</button>
        </div>
       </div>
      </div>
      )}

      {/* menu hamburger */}
      {menuOpen && (
      <div className="fadein fixed inset-0 z-40 overflow-y-auto px-4 pb-8 pt-[max(1rem,var(--safe-area-inset-top))]" style={{background:"rgba(10,22,40,0.66)"}}>
       <div className="flex min-h-full items-start justify-center">
        <div className="pop w-full max-w-[448px] rounded-3xl bg-white p-5 shadow-2xl">
          <div className="flex items-center justify-between gap-3">
            <p className="text-lg font-extrabold" style={{color:"var(--navy)"}}>Hidup<span style={{color:"var(--gold)"}}>Ku</span> MY</p>
            <button onClick={()=>setMenuOpen(false)} aria-label="Tutup menu" className="flex h-9 w-9 items-center justify-center rounded-full active:scale-95" style={{background:"var(--surface2)",border:"1.5px solid var(--line)"}}><X size={18}/></button>
          </div>
          {saveNote && <p className="mt-1 text-xs" style={{color:"var(--muted)"}}>{naturalText(saveNote)}</p>}
          <div className="mt-4 space-y-2">
            <button onClick={()=>{setMenuOpen(false); setShowMemory(true);}}
              className="flex w-full items-center gap-2 rounded-2xl p-3.5 text-left text-[15px] font-extrabold text-white active:scale-[0.98]" style={{background:"var(--blue)"}}>
              <Brain size={18}/> Kenangan
            </button>
            <button onClick={()=>{setMenuOpen(false); setShowMemory(true);}}
              className="flex w-full items-center gap-2 rounded-2xl p-3.5 text-left text-[15px] font-extrabold active:scale-[0.98]"
              style={{background:"var(--surface2)",border:"1.5px solid var(--line)",color:"var(--ink)"}}>
              <Play size={18}/> Semak Permainan
            </button>
            <button onClick={()=>{setMenuOpen(false); setConfirmReset(true);}}
              className="flex w-full items-center gap-2 rounded-2xl p-3.5 text-left text-[15px] font-extrabold active:scale-[0.98]"
              style={{background:"var(--surface2)",border:"1.5px solid var(--line)",color:"var(--danger)"}}>
              <RotateCcw size={18}/> Hidup Baharu
            </button>
          </div>
        </div>
       </div>
      </div>
      )}

      {/* tutorial hidup baharu (umur 0 sahaja) */}
      {tutorialStep!==null && (
      <div className="fadein absolute inset-0 z-30" style={{background:"rgba(8,18,34,0.62)"}}>
        <div className="pointer-events-none absolute rounded-2xl"
          style={tutorialStep===0
            ? {top:56,left:6,right:6,height:150,border:"3px solid var(--gold)",boxShadow:"0 0 0 4px rgba(242,183,5,0.35)"}
            : tutorialStep===1
            ? {bottom:"calc(2px + env(safe-area-inset-bottom, 0px))",left:6,right:6,height:150,border:"3px solid var(--gold)",boxShadow:"0 0 0 4px rgba(242,183,5,0.35)"}
            : {bottom:"calc(126px + env(safe-area-inset-bottom, 0px))",left:"50%",width:112,height:112,transform:"translateX(-50%)",borderRadius:999,border:"3px solid #ff5a4e",boxShadow:"0 0 0 4px rgba(255,90,78,0.35)"}}/>
        <div className="absolute left-0 right-0 text-center"
          style={{top:tutorialStep===0?"46%":tutorialStep===1?"30%":"24%",
            paddingLeft:"max(1.5rem, env(safe-area-inset-left, 0px))",
            paddingRight:"max(1.5rem, env(safe-area-inset-right, 0px))"}}>
          <p className="text-[clamp(1.15rem,5.5vw,1.45rem)] font-extrabold leading-snug" style={{color:"var(--gold)",textShadow:"0 2px 10px rgba(0,0,0,0.6)"}}>
            {tutorialStep===0 && "Hidup baharu kau bermula. Ini cerita hidup kau, setiap tahun akan ditulis di sini."}
            {tutorialStep===1 && `Kau ${game.stats.kebahagiaan>=60?"ceria":game.stats.kebahagiaan>=40?"okay je":"agak muram"} dan ${game.stats.kesihatan>=60?"sihat":"kurang sihat"}. Itu dua benda yang paling penting masa bayi — yang lain akan terbentuk bila kau membesar.`}
            {tutorialStep===2 && "Tekan Umur untuk membesar setahun. Buat pilihan sepanjang jalan dan tengok hidup kau jadi apa."}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <button onClick={finishTutorial}
              className="rounded-full px-5 py-3 text-sm font-extrabold text-white active:scale-95"
              style={{background:"rgba(255,255,255,0.22)",border:"1.5px solid rgba(255,255,255,0.6)"}}>
              Langkau
            </button>
            <button onClick={()=>tutorialStep>=2?finishTutorial():setTutorialStep(tutorialStep+1)}
              className="rounded-full px-6 py-3 text-sm font-extrabold text-white shadow-lg active:scale-95"
              style={{background:"var(--green-btn)"}}>
              {tutorialStep>=2?"Mula Hidup":"Seterusnya"}
            </button>
          </div>
          <p className="mono mt-3 text-[11px] font-bold tracking-widest text-white/80">{tutorialStep+1} / 3</p>
        </div>
      </div>
      )}

      {/* event modal */}
      {game.pending && (
        <div className={isResultEvent(game.pending)
            ? "fadein result-overlay fixed inset-0 z-40 overflow-y-auto backdrop-blur-sm"
            : "fadein fixed inset-0 z-40 overflow-y-auto px-4 pb-8 pt-[max(1rem,var(--safe-area-inset-top))] backdrop-blur-sm"}
          style={{background:"rgba(12,22,17,0.82)"}}>
          <div className={isResultEvent(game.pending)
            ? "flex h-full items-center justify-center"
            : "flex min-h-full items-center justify-center"}>
            <div className={isResultEvent(game.pending)
                ? "pop result-card relative flex w-full max-w-[448px] flex-col overflow-hidden rounded-3xl shadow-2xl"
                : "pop relative w-full max-w-[448px] overflow-hidden rounded-3xl p-5 pt-7 shadow-2xl"}
              style={{background:"#fffdf4",border:"2px solid var(--gold)"}}>
              {/* Kad SPM: badge kecil di atas tengah, tidak bertindih tajuk. */}
              <p className={isSpmCard(game.pending)
                  ? "mx-auto mb-1 shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white"
                  : isResultEvent(game.pending)
                  ? "absolute right-0 top-0 rounded-bl-2xl px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wide text-white"
                  : "absolute right-0 top-0 rounded-bl-2xl px-3.5 py-1.5 text-[11px] font-extrabold uppercase tracking-wide text-white"}
                style={{background:"var(--orange)"}}>
                {isSpmCard(game.pending)
                  ? (game.pending.id==="spm-ulang" ? "Ulang SPM" : "SPM")
                  : naturalText(game.pending.category.replace(/^(?:Arc|Kisah) Kawan & Hutang · /,"").replace(/^(?:Arc|Kisah) /,""))}
              </p>
              {/* Kad keputusan: isi/slip dalam kawasan ini sahaja yang
                  boleh skrol dalaman bila skrin sangat rendah. */}
              <div className={isResultEvent(game.pending) ? "result-scroll" : ""}>
              <p className={isResultEvent(game.pending)
                  ? "result-icon text-center"
                  : "text-center text-5xl leading-none"} aria-hidden>{eventIcon(game.pending.category)}</p>
              <h2 className={isResultEvent(game.pending)
                  ? "result-title text-center font-extrabold"
                  : "mt-2 text-center text-[clamp(1.3rem,6vw,1.6rem)] font-extrabold leading-tight"}>{naturalText(isSpmCard(game.pending)
                  ? game.pending.title.replace(/\s*\(Percubaan\s*\d+\)\s*/,"")
                  : game.pending.title)}</h2>
              <p className={isResultEvent(game.pending)
                  ? "result-text text-center"
                  : "mt-2 text-center text-[15px] leading-relaxed"}>{isSpmCard(game.pending)
                  ? naturalText(spmCardStory(game, game.pending))
                  : game.pending.slip
                  ? fixACountText(naturalText(game.pending.text), game.pending.slip)
                  : naturalText(game.pending.text)}</p>
              {isSpmCard(game.pending) && game.pending.slip && (()=>{ const s=spmCardSummary(game.pending);
                const chips=[s.category, s.cert?"Sijil layak":"Tiada sijil",
                  `${s.credits}/${s.total} kredit`, `${s.aCount} A`,
                  ...(game.pending.id==="spm-ulang" ? [`Percubaan ${s.attempts||2}`] : [])];
                return (<>
                  <div className="mt-2 flex flex-wrap justify-center gap-1.5">
                    {chips.map((chip,i)=>(
                      <span key={chip} className="rounded-full px-2.5 py-1 text-[11px] font-extrabold leading-none"
                        style={i===0
                          ? {background:s.category==="Gagal"||s.category==="Lemah" ? "#fde8e4"
                              : s.category==="Sederhana" ? "var(--gold-soft)" : "#e2f4e6",
                             color:s.category==="Gagal"||s.category==="Lemah" ? "var(--danger)"
                              : s.category==="Sederhana" ? "#7a5b00" : "#0e6b4f"}
                          : {background:"var(--surface2)",color:"var(--navy)",border:"1px solid var(--line)"}}>{chip}</span>
                    ))}
                  </div>
                  <p className="mt-1.5 text-center text-[12px] font-semibold leading-snug"
                    style={{color:"var(--muted)"}}>{spmCertLine(game.pending)}</p>
                </>); })()}

              {game.pending.slip && (
                <div className="mono result-slip rounded-2xl" style={{background:"var(--surface2)",border:"1.5px dashed #b9c8ba"}}>
                  <p className="result-slip-head">
                    <Landmark size={12}/> SLIP KEPUTUSAN SPM · {game.name.toUpperCase()}
                  </p>
                  <div className="result-slip-grid">
                    {game.pending.slip.map(s=>(
                      <div key={s.subject} className="result-slip-row">
                        <span>{s.subject}</span><b className="text-right">{s.grade}</b>
                      </div>
                    ))}
                  </div>
                  {game.pending.slipNote && <p className="result-slip-note">{isSpmCard(game.pending)
                    ? "Kredit = C ke atas"
                    : fixACountText(naturalText(game.pending.slipNote), game.pending.slip)}</p>}
                </div>
              )}
              </div>

              {/* Pilihan terkunci tidak ditunjukkan langsung — hanya yang boleh dipilih. */}
              <div className={isResultEvent(game.pending) ? "result-choices" : "mt-4 space-y-2"}>
                {game.pending.choices
                  .map((c,i)=>({c,i}))
                  .filter(({c})=>!choiceLockReason(game,c))
                  .map(({c,i})=>(
                    <button key={i} onClick={()=>setGame(g=>g?choose(g,i):g)}
                      className={isResultEvent(game.pending)
                        ? "result-choice flex w-full shrink-0 items-center justify-center rounded-2xl text-center shadow-sm active:scale-[0.98]"
                        : "flex min-h-[52px] w-full items-center justify-center rounded-2xl px-4 py-3 text-center shadow-sm active:scale-[0.98]"}
                      style={{background:"linear-gradient(180deg,#2b7de0,var(--blue))",color:"#fff"}}>
                      <span className="min-w-0">
                        <span className={isResultEvent(game.pending)
                          ? "result-choice-label block font-extrabold"
                          : "block text-[15px] font-extrabold leading-snug"}>{isSpmCard(game.pending)
                          ? spmCardChoiceLabel(naturalText(c.label), spmCardSummary(game.pending).cert)
                          : naturalText(c.label)}</span>
                        {c.sub && <span className={isResultEvent(game.pending)
                          ? "result-choice-sub mt-0.5 block text-white/85"
                          : "mt-0.5 block text-xs text-white/85"}>{naturalText(c.sub)}</span>}
                      </span>
                    </button>
                  ))}
                {game.pending.choices.every(c=>choiceLockReason(game,c)) && (
                  <button onClick={()=>setGame(g=>{
                      if (!g || !g.pending) return g;
                      const ng = clone(g); const ev = ng.pending!;
                      ng.pending = null;
                      addLog(ng, ev.title, "Kau tak mampu buat apa-apa sekarang dan terpaksa teruskan hidup.", "peristiwa");
                      popNextPending(ng);
                      return ng;
                    })}
                    className={isResultEvent(game.pending)
                      ? "result-choice flex w-full shrink-0 items-center justify-center rounded-2xl text-center shadow-sm active:scale-[0.98]"
                      : "flex min-h-[52px] w-full items-center justify-center rounded-2xl px-4 py-3 text-center shadow-sm active:scale-[0.98]"}
                    style={{background:"linear-gradient(180deg,#2b7de0,var(--blue))",color:"#fff"}}>
                    <span className={isResultEvent(game.pending)
                      ? "result-choice-label font-extrabold"
                      : "text-[15px] font-extrabold leading-snug"}>Tak mampu buat apa-apa sekarang — teruskan</span>
                  </button>
                )}
              </div>
              {canSurprise(game.pending) && game.pending.choices.some(c=>!choiceLockReason(game,c)) && (
                <button onClick={()=>{
                    const open = game.pending!.choices.map((c,i)=>choiceLockReason(game,c)?-1:i).filter(i=>i>=0);
                    const pickIdx = open[Math.floor(Math.random()*open.length)];
                    setGame(g=>g?choose(g,pickIdx):g);
                  }}
                  className={isResultEvent(game.pending)
                    ? "mx-auto mt-2 flex shrink-0 items-center gap-1.5 text-sm font-extrabold underline underline-offset-4 active:scale-95"
                    : "mx-auto mt-4 flex items-center gap-1.5 text-sm font-extrabold underline underline-offset-4 active:scale-95"}
                  style={{color:"var(--blue)"}}>
                  <Dices size={17}/> Kejutkan aku
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* memory engine panel */}
      {showMemory && (
        <div className="fadein fixed inset-0 z-40 overflow-y-auto px-4 pb-8 pt-[max(1rem,var(--safe-area-inset-top))]"
          style={{background:"rgba(18,28,22,0.72)"}}>
          <div className="flex min-h-full items-start justify-center">
            <div className="pop w-full max-w-[440px] rounded-3xl bg-white p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-lg font-extrabold"><Brain size={20} style={{color:"var(--emerald)"}}/> Kenangan</h2>
                  <p className="text-xs" style={{color:"var(--muted)"}}>Rekod hidup kau dan semakan permainan, semua dalam bahasa biasa. Versi 3.0.1.</p>
                </div>
                <button onClick={()=>setShowMemory(false)} aria-label="Tutup"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full active:scale-95"
                  style={{background:"var(--surface2)",border:"1.5px solid var(--line)"}}>
                  <X size={18}/>
                </button>
              </div>

              <div className="mt-4 rounded-2xl p-4" style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>
                <p className="text-sm font-extrabold">Hidup kau tersimpan sendiri</p>
                <p className="mt-1 text-xs leading-relaxed" style={{color:"var(--muted)"}}>
                  {naturalText(saveNote) || "Hidup kau tersimpan sendiri sambil kau main."}
                  {saveSlow ? " Permainan lambat dibuka tadi." : ""}
                </p>
                <button onClick={retryLoad} disabled={saveRetrying}
                  className="mt-2 rounded-full px-4 py-2.5 text-sm font-extrabold text-white active:scale-95 disabled:opacity-60"
                  style={{background:"var(--blue)"}}>
                  {saveRetrying?"Sedang cuba…":"Cuba lagi"}
                </button>
              </div>

              <div className="mt-4 rounded-2xl p-4" style={{background:"#0b4f3a",color:"#fff"}}>
                <p className="text-[10px] font-bold tracking-[0.2em]" style={{color:"var(--gold)"}}>KISAH KAWAN & HUTANG</p>
                <p className="mt-1 text-sm font-bold leading-relaxed">{naturalText(game.arcStage)}</p>
                <p className="mt-2 text-xs text-white/80">
                  Sifat {game.friend.name}: <b style={{color:"var(--gold)"}}>{game.friendTrait}</b> — {TRAIT_DESC[game.friendTrait]}
                </p>
                <p className="mt-1 text-xs text-white/80">Asal nama keluarga: <b style={{color:"var(--gold)"}}>{game.asalNama}</b></p>
              </div>

              <h3 className="mt-5 text-sm font-extrabold">Sekolah dan Kelayakan</h3>
              <ul className="mt-2 space-y-1.5 text-sm">
                {[
                  ["Kategori SPM", game.spm?game.spm.category:"Belum diambil"],
                  ["Sijil SPM", game.spm?(game.spm.cert?"Dapat sijil":"Tiada sijil"):"—"],
                  ["Bilangan kredit", game.spm?String(game.spm.credits):"—"],
                  ["Percubaan SPM", game.spm?`${game.spm.attempts}/2`:"0/2"],
                  ["Kelayakan semasa", (!game.spm && game.age<17) ? "Belum ada (masih bersekolah)" : game.qualification],
                  ["Status pendidikan/kerja", game.studying?`${game.studying.label} · ${game.studying.yearsLeft} tahun lagi`:game.status],
                  ["Pengalaman kerja", game.job?`${game.job.yearsExp} tahun`:"—"],
                ].map(([k,v])=>(
                  <li key={k} className="flex justify-between gap-3 rounded-xl px-3 py-2" style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>
                    <span>{k}</span><b className="text-right [overflow-wrap:anywhere]">{v}</b>
                  </li>
                ))}
              </ul>
              <p className="mt-2 rounded-xl px-3 py-2 text-xs leading-relaxed" style={{background:"var(--gold-soft)",color:"#5c4a12"}}>
                {naturalText(eligibilityText(game))}
              </p>

              <h3 className="mt-5 text-sm font-extrabold">Duit Kau</h3>
              <ul className="mt-2 space-y-1.5 text-sm">
                {[
                  ["Baki Bank / tunai", rm(Math.max(0,game.cash))],
                  ["Hutang PTPTN", game.tookPtptn ? rm(game.ptptn) : "Tidak ambil PTPTN"],
                  ["Hutang Keluarga", rm(game.debtFamily||0)],
                  ["KWSP", game.kwsp>0 ? rm(game.kwsp) : "Belum ada"],
                  ["Tahun tiada kerja tetap", String(game.unemployedYears||0)],
                  ["Cara cari duit sekarang", game.financeMode==="cari"?"Cari kerja tetap":game.financeMode==="rehat"?"Rehat / jaga keluarga":"Kerja sambilan / gig"],
                ].map(([k,v])=>(
                  <li key={k} className="flex justify-between gap-3 rounded-xl px-3 py-2" style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>
                    <span>{k}</span><b className="text-right [overflow-wrap:anywhere]">{v}</b>
                  </li>
                ))}
              </ul>
              <h3 className="mt-5 text-sm font-extrabold">Orang Paling Rapat</h3>
              <ul className="mt-2 space-y-1.5 text-sm">
                {[
                  ["Mak", game.mother], ["Ayah", game.father], ["Kawan rapat", game.friend],
                ].map(([label,p]:any)=>(
                  <li key={label} className="flex justify-between gap-3 rounded-xl px-3 py-2" style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>
                    <span>{label}: {p.name}</span>
                    <b className="text-right">{p.alive?`Hidup · umur ${p.age} · ${healthLabel(p)}`:`Meninggal umur ${p.deathAge}`}</b>
                  </li>
                ))}
              </ul>
              <h3 className="mt-5 text-sm font-extrabold">Peristiwa Akan Datang</h3>
              {game.scheduled.length===0 && game.eventQueue.length===0
                ? <p className="mt-1 text-sm" style={{color:"var(--muted)"}}>Tiada yang tertentu. Hidup tetap ada kejutan.</p>
                : <ul className="mt-2 space-y-1.5">
                    {game.eventQueue.map((id,i)=>(
                      <li key={"q"+i} className="flex justify-between gap-3 rounded-xl px-3 py-2 text-sm" style={{background:"var(--gold-soft)",border:"1px solid var(--line)"}}>
                        <span>{naturalText(SCHEDULE_LABELS[id]||id)}</span><b className="shrink-0">tidak lama lagi</b>
                      </li>
                    ))}
                    {[...game.scheduled].sort((a,b)=>a.age-b.age).map((s,i)=>(
                      <li key={i} className="flex justify-between gap-3 rounded-xl px-3 py-2 text-sm" style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>
                        <span>{naturalText(SCHEDULE_LABELS[s.id]||s.id)}</span>
                        <b className="shrink-0">umur {s.age}</b>
                      </li>
                    ))}
                  </ul>}

              <h3 className="mt-5 text-sm font-extrabold">Semak Permainan</h3>
              <p className="mt-1 text-xs leading-relaxed" style={{color:"var(--muted)"}}>
                Semakan ini hanya jalan bila kau tekan butang. Orang rapat {(game.npcs||[]).filter(n=>n.tier==="A"&&npcActive(n)).length} orang,
                kenalan {(game.npcs||[]).filter(n=>n.tier==="B"&&npcActive(n)).length} orang,
                orang sekeliling lebih kurang {game.tierCCount||TIER_C_AGGREGATE} orang.
              </p>
              <label className="mt-3 block text-xs font-bold" style={{color:"var(--muted)"}}>NOMBOR SEMAKAN</label>
              <input type="number" value={testSeed} onChange={e=>setTestSeed(Number(e.target.value)||20261225)}
                className="mono mt-1 w-full rounded-xl px-3 py-2.5 text-sm outline-none"
                style={{border:"1.5px solid var(--line)",background:"var(--surface2)"}}/>
              <div className="mt-2 space-y-2">
                {([["registry","▶ Semak kelakuan orang"],
                   ["lives","▶ Semak 10,000 hidup"],["npcs","▶ Semak 10,000 orang"]] as const).map(([kind,label])=>(
                  <button key={kind} onClick={()=>runEngineTest(kind)} disabled={!!engineRun}
                    className="w-full rounded-2xl py-3.5 text-sm font-extrabold text-white active:scale-[0.98] disabled:opacity-60"
                    style={{background:"var(--emerald)"}}>
                    {engineRun?.kind===kind?`Sedang semak… ${engineRun.progress}%`:label}
                  </button>
                ))}
              </div>
              {(["registry","lives","npcs"] as const).map(kind=>{
                const r=engineResults[kind];
                return (
                  <div key={kind} className="mt-3 rounded-2xl p-3" style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>
                    <p className="text-sm font-extrabold">{r?naturalText(r.title):
                      kind==="registry"?"Kelakuan orang":kind==="lives"?"10,000 hidup":"10,000 orang"}</p>
                    {!r && <p className="mt-1 text-xs" style={{color:"var(--muted)"}}>Belum disemak.</p>}
                    {r && <ul className="mt-2 space-y-1 text-[13px]">
                      {r.rows.map(([k,v])=>(
                        <li key={k} className="flex justify-between gap-3">
                          <span style={{color:"var(--muted)"}}>{naturalText(k)}</span>
                          <b className="text-right [overflow-wrap:anywhere]">{naturalText(v)}</b>
                        </li>))}
                    </ul>}
                    {r?.failures && r.failures.length>0 && (
                      <p className="mt-2 text-xs" style={{color:"var(--danger)"}}>Masalah yang jumpa: {naturalText(r.failures.join("; "))}</p>)}
                  </div>
                );
              })}
              <h3 className="mt-5 text-sm font-extrabold">Semak Cerita</h3>
              <p className="mt-1 text-xs leading-relaxed" style={{color:"var(--muted)"}}>
                Semak 100 hidup supaya cerita tak asyik pasal duit dan tak berulang benda yang sama.
              </p>
              <button onClick={()=>setStoryAudit(runStoryAudit(testSeed||20261225, game))}
                className="mt-2 w-full rounded-2xl py-3.5 text-sm font-extrabold text-white active:scale-[0.98]"
                style={{background:"var(--emerald)"}}>
                ▶ Semak cerita 100 hidup
              </button>
              {storyAudit && (
                <div className="mt-3 rounded-2xl p-3" style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>
                  <p className="rounded-xl px-3 py-2 text-sm font-extrabold"
                    style={{background:storyAudit.pass?"#e4f2e7":"#fdf0ec",
                      color:storyAudit.pass?"var(--emerald)":"var(--danger)"}}>
                    {storyAudit.pass?"✅ Cerita lulus":"❌ Cerita gagal"} — {storyAudit.lives} hidup disemak
                  </p>
                  <ul className="mt-2 space-y-1 text-[13px]">
                    {storyAudit.sorted.map(([cat,n])=>(
                      <li key={cat} className="flex justify-between gap-3">
                        <span style={{color:"var(--muted)"}}>{cat}</span>
                        <b className="mono">{(n/storyAudit.total*100).toFixed(1)}% ({n})</b>
                      </li>))}
                    <li className="flex justify-between gap-3 border-t pt-1" style={{borderColor:"var(--line)"}}>
                      <span style={{color:"var(--muted)"}}>Kewangan (peristiwa besar sahaja)</span>
                      <b className="mono">{storyAudit.financePct.toFixed(1)}%</b></li>
                    <li className="flex justify-between gap-3">
                      <span style={{color:"var(--muted)"}}>Cerita paling kerap</span>
                      <b className="mono">{storyAudit.maxCat} {storyAudit.maxPct.toFixed(1)}%</b></li>
                    <li className="flex justify-between gap-3">
                      <span style={{color:"var(--muted)"}}>Ayat berulang dalam 10 tahun</span>
                      <b className="mono">{storyAudit.repeats}</b></li>
                    <li className="flex justify-between gap-3">
                      <span style={{color:"var(--muted)"}}>Cerita duit biasa-biasa</span>
                      <b className="mono">{storyAudit.routineFinance}</b></li>
                    {storyAudit.early.perAge.map(row=>(
                      <li key={row.age} className="flex justify-between gap-3">
                        <span style={{color:"var(--muted)"}}>Umur {row.age}: beat layak (paling sikit–purata) · paling kerap</span>
                        <b className="mono text-right">{row.eligibleMin}–{row.eligibleAvg} · {row.topCount}/100</b></li>))}
                    <li className="flex justify-between gap-3">
                      <span style={{color:"var(--muted)"}}>Pertindihan ayat umur 1–5, hidup berturut-turut</span>
                      <b className="mono">{(storyAudit.early.avgOverlap*100).toFixed(1)}%</b></li>
                    <li className="flex justify-between gap-3">
                      <span style={{color:"var(--muted)"}}>Ayat bawah 7 tahun ada renungan dewasa/label</span>
                      <b className="mono">{storyAudit.early.violations}</b></li>
                    {storyAudit.currentTotal>0 && (
                      <li className="flex justify-between gap-3">
                        <span style={{color:"var(--muted)"}}>Cerita hidup kau setakat ni</span>
                        <b className="text-right">{Object.entries(storyAudit.currentCounts).sort((a,b)=>b[1]-a[1]).map(([c,n])=>`${c} ${n}`).join(" · ")}</b></li>)}
                  </ul>
                  {storyAudit.failures.map((f,i)=>(
                    <p key={i} className="mt-1.5 text-xs leading-relaxed" style={{color:"var(--danger)"}}>• {naturalText(f)}</p>))}
                </div>
              )}
              <button onClick={()=>setLogicTests(runLogicTests(game))}
                className="mt-3 w-full rounded-2xl py-3 text-sm font-extrabold active:scale-[0.98]"
                style={{background:"var(--surface2)",border:"1.5px solid var(--line)",color:"var(--ink)"}}>
                Semak peraturan permainan
              </button>
              {logicTests && (
                <div className="mt-3">
                  <p className="rounded-xl px-3 py-2 text-sm font-extrabold"
                    style={{background:logicTests.every(t=>t.violations===0)?"#e4f2e7":"#fdf0ec",
                      color:logicTests.every(t=>t.violations===0)?"var(--emerald)":"var(--danger)"}}>
                    Semakan: {logicTests.filter(t=>t.violations===0).length}/{logicTests.length} lulus
                    {logicTests.some(t=>t.violations>0) && ` · ${logicTests.filter(t=>t.violations>0).length} gagal`}
                  </p>
                  <ul className="mt-2 space-y-1.5">
                    {logicTests.map(t=>(
                      <li key={t.name} className="rounded-xl px-3 py-2 text-sm" style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>
                        <span className="flex justify-between gap-3">
                          <span>{t.violations===0?"✅":"❌"} {naturalText(t.name)}</span>
                          <b className="shrink-0" style={{color:t.violations===0?"var(--emerald)":"var(--danger)"}}>
                            {t.violations===0?"lulus":`${t.violations} masalah`}
                          </b>
                        </span>
                        <span className="mt-0.5 block text-xs" style={{color:"var(--muted)"}}>{naturalText(t.detail)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <h3 className="mt-5 text-sm font-extrabold">Perkara yang Diingati</h3>
              {Object.keys(game.flags).length===0
                ? <p className="mt-1 text-sm" style={{color:"var(--muted)"}}>Belum ada. Buat pilihan besar dulu — contohnya umur 19 nanti.</p>
                : <ul className="mt-2 space-y-1.5">
                    {Object.entries(game.flags).map(([k,v])=>(
                      <li key={k} className="flex justify-between gap-3 rounded-xl px-3 py-2 text-sm" style={{background:"var(--surface2)",border:"1px solid var(--line)"}}>
                        <span>{naturalText(FLAG_LABELS[k]||"Perkara lain")}</span>
                        <b className="shrink-0 text-right [overflow-wrap:anywhere]">{naturalText(String(v)==="true"?"ya":String(v)==="false"?"tidak":String(v))}</b>
                      </li>
                    ))}
                  </ul>}

              <button onClick={()=>setShowMemory(false)}
                className="mt-4 w-full rounded-2xl py-3.5 text-sm font-extrabold text-white active:scale-[0.98]"
                style={{background:"var(--emerald)"}}>
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>, true
  );
}

/* Log cerita biasa: kronologi lama → baharu, satu tajuk biru setiap umur,
   bawahnya ayat cerita sahaja. Data lama disimpan terbaharu di atas,
   jadi terbalikkan semasa render dan kumpulkan mengikut umur menaik;
   dalam umur yang sama, susunan kejadian asal dikekalkan. */
function StoryLog({game, logRef, onOpenDeathCard}:
  {game:Game; logRef?:any; onOpenDeathCard?:()=>void}) {
  const groups = new Map<number,{text:string;death:boolean}[]>();
  for (const e of [...game.timeline].reverse()) {
    if (e.title==="Tahun yang senyap") continue; /* pengisi lama — jangan tunjuk */
    const text = naturalText(e.text.replace(/^Umur \d+\.\s*/,"").trim());
    if (!text) continue;
    /* entri kematian terakhir boleh ditekan untuk buka kad Saat Terakhir */
    const death = !!game.dead && e.age===game.age
      && (/Pengakhiran/.test(e.title||"") || text.includes(`Hidup ${game.name} tamat`));
    if (!groups.has(e.age)) groups.set(e.age, []);
    groups.get(e.age)!.push({text,death});
  }
  const ages = [...groups.keys()].sort((a,b)=>a-b);
  return (
    <div ref={logRef} className="log-scroll h-full min-h-0 overflow-y-auto bg-white px-5 py-4">
      {ages.map(age=>(
        <section key={age} className="mb-5 last:mb-1">
          <h2 className="text-[17px] font-extrabold leading-tight" style={{color:"var(--blue)"}}>
            Umur: {age} tahun
          </h2>
          {groups.get(age)!.map((entry,i)=> entry.death && onOpenDeathCard ? (
            <button key={i} onClick={onOpenDeathCard}
              className="mt-2 block w-full rounded-2xl px-4 py-3 text-left text-[15px] leading-relaxed text-white active:scale-[0.99] [overflow-wrap:anywhere]"
              style={{background:"linear-gradient(165deg,#2e2560,#171233)"}}>
              🕊️ {entry.text}
              <span className="mt-1 block text-xs font-extrabold tracking-wide" style={{color:"var(--gold)"}}>
                TEKAN UNTUK SAAT TERAKHIR
              </span>
            </button>
          ) : (
            <p key={i} className="mt-1 text-[15px] leading-relaxed [overflow-wrap:anywhere]" style={{color:"#3c4a5a"}}>
              {entry.text}
            </p>
          ))}
        </section>
      ))}
    </div>
  );
}

/* Wrapper: error boundary + remount bersih untuk Cuba Lagi /
   Mula Hidup Baharu (skipSave = terus ke skrin cipta watak). */
export default function App() {
  const [epoch, setEpoch] = useState(0);
  const [skipSave, setSkipSave] = useState(false);
  useEffect(()=>{
    document.title = "hidupku MY";
    let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) { link = document.createElement("link"); document.head.appendChild(link); }
    link.rel = "icon"; link.type = "image/png"; link.href = logoUrl;
    /* theme-color sama dengan bahagian atas header hijau gelap
       (#073d2c), supaya jalur status bar tidak jadi hijau terang
       berasingan. viewport-fit=cover + status bar lut sinar iOS
       benarkan latar header merebak masuk kawasan notch, dengan
       kandungan dijaga oleh safe area dalam app. */
    const setMeta = (name:string, content:string) => {
      let meta = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
      if (!meta) { meta = document.createElement("meta"); meta.name = name; document.head.appendChild(meta); }
      meta.content = content;
      return meta;
    };
    setMeta("theme-color", "#073d2c");
    setMeta("apple-mobile-web-app-capable", "yes");
    setMeta("mobile-web-app-capable", "yes");
    setMeta("apple-mobile-web-app-status-bar-style", "black-translucent");
    const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (viewport && !/viewport-fit/.test(viewport.content))
      viewport.content = `${viewport.content}, viewport-fit=cover`;
    else if (!viewport)
      setMeta("viewport", "width=device-width, initial-scale=1, viewport-fit=cover");
  },[]);
  return (
    <AppErrorBoundary key={epoch}
      onRetry={()=>{ setSkipSave(false); setEpoch(e=>e+1); }}
      onNewLife={()=>{ setSkipSave(true); setEpoch(e=>e+1); }}>
      <AppInner key={epoch} skipSave={skipSave}/>
    </AppErrorBoundary>
  );
}
