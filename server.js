import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import Database from 'better-sqlite3';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

let databaseFile = process.env.DB_FILE || 'tailer.sqlite';
if(databaseFile!==':memory:'){try{fs.mkdirSync(path.dirname(path.resolve(databaseFile)),{recursive:true})}catch(error){const requested=databaseFile;databaseFile=path.join(path.dirname(fileURLToPath(import.meta.url)),'tailer.sqlite');console.warn(`[storage] Cannot access DB_FILE ${requested} (${error.code}); using temporary app-local SQLite at ${databaseFile}. Data can be lost on restart or deploy.`)}}
const db = new Database(databaseFile);
db.pragma('journal_mode = WAL');
db.exec(`CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, is_demo INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS studio(user_id INTEGER PRIMARY KEY, seller_name TEXT NOT NULL DEFAULT '', vat_no TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT 'Dubai', currency TEXT NOT NULL DEFAULT 'AED', invoice_prefix TEXT NOT NULL DEFAULT 'INV', next_seq INTEGER NOT NULL DEFAULT 0, default_paper TEXT NOT NULL DEFAULT 'T80', FOREIGN KEY(user_id) REFERENCES users(id));
CREATE TABLE IF NOT EXISTS receipts(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, number TEXT NOT NULL, name TEXT NOT NULL, phone TEXT NOT NULL, garment TEXT NOT NULL, item TEXT NOT NULL, email TEXT NOT NULL DEFAULT '', quantity INTEGER NOT NULL DEFAULT 1, measurements TEXT NOT NULL DEFAULT '{}', total REAL NOT NULL, paid REAL NOT NULL DEFAULT 0, status TEXT NOT NULL, created_at TEXT NOT NULL, delivery TEXT NOT NULL DEFAULT '', payment TEXT NOT NULL DEFAULT 'Cash', vat REAL NOT NULL DEFAULT 0, notes TEXT NOT NULL DEFAULT '', bill_type TEXT NOT NULL DEFAULT 'Receipt', currency TEXT NOT NULL DEFAULT '', finalized INTEGER NOT NULL DEFAULT 0, finalized_at TEXT NOT NULL DEFAULT '', extras TEXT NOT NULL DEFAULT '{}', FOREIGN KEY(user_id) REFERENCES users(id), UNIQUE(user_id, number));
CREATE TABLE IF NOT EXISTS payments(id INTEGER PRIMARY KEY, receipt_id INTEGER NOT NULL, user_id INTEGER NOT NULL, amount REAL NOT NULL, method TEXT NOT NULL, paid_at TEXT NOT NULL, FOREIGN KEY(receipt_id) REFERENCES receipts(id), FOREIGN KEY(user_id) REFERENCES users(id));`);
try{db.exec("ALTER TABLE users ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0")}catch{}
try{db.exec("ALTER TABLE receipts ADD COLUMN email TEXT NOT NULL DEFAULT ''")}catch{}
try{db.exec("ALTER TABLE receipts ADD COLUMN measurements TEXT NOT NULL DEFAULT '{}'")}catch{}
try{db.exec("ALTER TABLE receipts ADD COLUMN quantity INTEGER NOT NULL DEFAULT 1")}catch{}
try{db.exec("ALTER TABLE studio ADD COLUMN invoice_prefix TEXT NOT NULL DEFAULT 'INV'")}catch{}
try{db.exec("ALTER TABLE studio ADD COLUMN next_seq INTEGER NOT NULL DEFAULT 0")}catch{}
try{db.exec("ALTER TABLE studio ADD COLUMN default_paper TEXT NOT NULL DEFAULT 'T80'")}catch{}
try{db.exec("ALTER TABLE receipts ADD COLUMN bill_type TEXT NOT NULL DEFAULT 'Receipt'")}catch{}
try{db.exec("ALTER TABLE receipts ADD COLUMN currency TEXT NOT NULL DEFAULT ''")}catch{}
try{db.exec("ALTER TABLE receipts ADD COLUMN finalized INTEGER NOT NULL DEFAULT 0")}catch{}
try{db.exec("ALTER TABLE receipts ADD COLUMN finalized_at TEXT NOT NULL DEFAULT ''")}catch{}
try{db.exec("ALTER TABLE receipts ADD COLUMN extras TEXT NOT NULL DEFAULT '{}'")}catch{}
const app=express();app.use(cors());app.use(express.json({limit:'1mb'}));
if(process.env.NODE_ENV==='production'&&!process.env.JWT_SECRET)throw new Error('Set JWT_SECRET in production environment variables');
const secret=process.env.JWT_SECRET || (()=>{const f=' .tailer-secret'.trim();try{return (awaitlessRead(f))}catch{const key=randomBytes(48).toString('hex');requireWrite(f,key);return key}})();
function awaitlessRead(f){return (globalThis.__fs||(globalThis.__fs=process.getBuiltinModule('node:fs'))).readFileSync(f,'utf8')}
function requireWrite(f,v){(globalThis.__fs||(globalThis.__fs=process.getBuiltinModule('node:fs'))).writeFileSync(f,v,{mode:0o600})}
const sendError=(res,status,message)=>res.status(status).json({error:message});
const auth=(req,res,next)=>{try{const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'');if(!token) return sendError(res,401,'Please sign in');req.user=jwt.verify(token,secret);next()}catch{return sendError(res,401,'Session expired. Please sign in again')}};
const hasOwner=()=>db.prepare('SELECT COUNT(*) n FROM users WHERE is_demo=0').get().n>0;
const hasDemo=()=>db.prepare('SELECT COUNT(*) n FROM users WHERE is_demo=1').get().n>0;
const VAT_RATES={AED:5,SAR:15,BHD:10};
const CURRENCY_SYMBOL={AED:'AED',SAR:'SAR',BHD:'BHD'};
const ALLOWED_GARMENTS=['Ghazali / غزالي','Kuwaiti / كويتي','Hijazi / حجازي','Abaya','Dress','Suit','Jalabiya','Alterations','Other'];
const vatFor=(total,rate)=>Number((Number(total||0)*Number(rate||0)/(100+Number(rate||0))).toFixed(2));
const INV_NUMBER_RE=/^[A-Za-z0-9][A-Za-z0-9\-_/]{1,23}$/;
const studioRow=id=>db.prepare('SELECT * FROM studio WHERE user_id=?').get(id)||{};
const suggestNumber=(userId,prefix,year)=>{const p=String(prefix||'INV').slice(0,10)||'INV';const rows=db.prepare('SELECT number FROM receipts WHERE user_id=? AND number LIKE ?').all(userId,`${p}-${year}-%`);const dbMax=Math.max(0,...rows.map(r=>Number(String(r.number).split('-').pop())||0));const hint=Number(studioRow(userId).next_seq||0);const seq=Math.max(dbMax+1,hint>0?hint:0);return `${p}-${year}-${String(seq).padStart(4,'0')}`};
const normalizeNumber=(raw,userId)=>{let n=String(raw||'').trim();const st=studioRow(userId),prefix=String(st.invoice_prefix||'INV').slice(0,10)||'INV',year=new Date().getFullYear();if(!n)return suggestNumber(userId,prefix,year);if(/^\d{1,8}$/.test(n))return `${prefix}-${year}-${n.padStart(4,'0')}`;return n};
const sanitizeExtras=x=>{const s={};if(x&&typeof x==='object'){for(const k of ['spareButtons','lace','embroidery'])if(x[k])s[k]=true}return s};
const INVOICE_SELECT='SELECT number AS id,name,phone,email,garment,item,quantity,measurements,total,paid,status,created_at AS date,delivery,payment,vat,notes,bill_type AS billType,currency,finalized,finalized_at AS finalizedAt,extras FROM receipts';
if(process.env.DEMO_EMAIL&&process.env.DEMO_PASSWORD){const email=process.env.DEMO_EMAIL.trim().toLowerCase(),password=process.env.DEMO_PASSWORD;if(password.length<10)throw new Error('DEMO_PASSWORD must be at least 10 characters');const hash=await bcrypt.hash(password,12);const ensureDemo=db.transaction(()=>{let user=db.prepare('SELECT id,is_demo FROM users WHERE email=?').get(email);if(user&&user.is_demo!==1)throw new Error('DEMO_EMAIL is already registered to a non-demo account');if(user)db.prepare('UPDATE users SET name=?,password_hash=? WHERE id=?').run('Demo Owner',hash,user.id);else{const result=db.prepare('INSERT INTO users(name,email,password_hash,is_demo) VALUES(?,?,?,1)').run('Demo Owner',email,hash);user={id:result.lastInsertRowid}}db.prepare('INSERT OR IGNORE INTO studio(user_id,seller_name,city,currency,invoice_prefix) VALUES(?,?,?,?,?)').run(user.id,'Noor Atelier','Dubai','AED','INV');
if(!db.prepare('SELECT COUNT(*) n FROM receipts WHERE user_id=?').get(user.id).n){
  const now=new Date(),date=now.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});
  const dateIn=days=>{const d=new Date(now);d.setDate(d.getDate()+days);return d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'})};
  const add=db.prepare(`INSERT INTO receipts(user_id,number,name,phone,email,garment,item,quantity,measurements,total,paid,status,created_at,delivery,payment,vat,notes,bill_type,currency,extras)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  const year=now.getFullYear();
  const samples=[
    [`INV-${year}-0051`,'Fatima Al Nuaimi','+971 50 821 4490','fatima.nuaimi@email.com','Ghazali / غزالي','Premium crepe · black',1,JSON.stringify({length:'148',shoulder:'46',chest:'54',neck:'38',sleeve:'62',cuff:'24',collar:'40'}),1250,800,'In progress',dateIn(3),'Card','Black crepe, pearl cuff detailing','Receipt',0,{spareButtons:true}],
    [`INV-${year}-0052`,'Mariam Hassan','+971 55 302 1186','mariam.h@email.com','Kuwaiti / كويتي','Silk satin · navy',1,JSON.stringify({length:'142',shoulder:'44',chest:'52',neck:'37',sleeve:'60'}),860,860,'Ready for pickup',dateIn(1),'Cash','Navy blue, fitted waist','Simplified Tax Invoice',1,{lace:true}],
    [`INV-${year}-0053`,'Aisha Al Mazrouei','+971 52 447 0921','aisha.m@email.com','Hijazi / حجازي','Linen · sand',2,JSON.stringify({length:'150',shoulder:'47',chest:'56',sleeve:'63',hem:'72',trouser:'104'}),1740,1000,'In progress',dateIn(6),'Bank transfer','Sand tone, relaxed fit','Receipt',0,{}],
    [`INV-${year}-0054`,'Noor Khalid','+971 56 118 7340','noor.k@email.com','Abaya','Nida fabric · forest green',1,JSON.stringify({length:'154',shoulder:'45',chest:'58',neck:'36',sleeve:'58',cuff:'23',collar:'39',hem:'78'}),980,980,'Completed',dateIn(-1),'Card','Forest green, concealed buttons','Simplified Tax Invoice',1,{spareButtons:true,embroidery:true}]
  ];
  for(const x of samples){
    const [num,name,phone,email,garment,item,quantity,measurements,total,paid,status,delivery,payment,notes,billType,finalized,extras]=x;
    const result=add.run(user.id,num,name,phone,email,garment,item,quantity,measurements,total,paid,status,date,delivery,payment,vatFor(total,5),notes,billType,'AED',JSON.stringify(extras));
    if(finalized)db.prepare('UPDATE receipts SET finalized=1,finalized_at=? WHERE id=?').run(now.toISOString(),result.lastInsertRowid);
    if(paid>0)db.prepare('INSERT INTO payments(receipt_id,user_id,amount,method,paid_at) VALUES(?,?,?,?,?)').run(result.lastInsertRowid,user.id,paid,payment,now.toISOString());
  }
}});ensureDemo()}
app.get('/api/auth/status',(req,res)=>res.json({needsSetup:!hasOwner(),demoAvailable:hasDemo()}));
app.post('/api/auth/setup',async(req,res)=>{const{name,email,password,studioName}=req.body||{};if(!name||!email||!password||String(password).length<10)return sendError(res,400,'Name, email, and a password of at least 10 characters are required');try{const result=await bcrypt.hash(String(password),12);const create=db.transaction(()=>{if(hasOwner())throw new Error('OWNER_EXISTS');const info=db.prepare('INSERT INTO users(name,email,password_hash) VALUES(?,?,?)').run(String(name).trim(),String(email).trim().toLowerCase(),result);db.prepare('INSERT INTO studio(user_id,seller_name) VALUES(?,?)').run(info.lastInsertRowid,String(studioName||'').trim());return {id:info.lastInsertRowid,name:String(name).trim(),email:String(email).trim().toLowerCase()}});const user=create();res.status(201).json({token:jwt.sign(user,secret,{expiresIn:'12h'}),user})}catch(e){sendError(res,e.message==='OWNER_EXISTS'?403:e.code==='SQLITE_CONSTRAINT_UNIQUE'?409:500,e.message==='OWNER_EXISTS'?'Owner account is already set up':e.code==='SQLITE_CONSTRAINT_UNIQUE'?'Email is already registered':'Could not create account')}});
app.post('/api/auth/login',async(req,res)=>{const{email,password}=req.body||{};const row=db.prepare('SELECT * FROM users WHERE email=?').get(String(email||'').trim().toLowerCase());if(!row||!await bcrypt.compare(String(password||''),row.password_hash))return sendError(res,401,'Email or password is incorrect');const user={id:row.id,name:row.name,email:row.email};res.json({token:jwt.sign(user,secret,{expiresIn:'12h'}),user})});
app.get('/api/auth/me',auth,(req,res)=>res.json({user:req.user}));
app.get('/api/receipts',auth,(req,res)=>res.json(db.prepare(INVOICE_SELECT+' WHERE user_id=? ORDER BY receipts.rowid DESC').all(req.user.id)));
app.post('/api/receipts',auth,(req,res)=>{const d=req.body||{};
  const total=Number(d.total),paid=Number(d.paid||0),quantity=(d.quantity===undefined||d.quantity===''||d.quantity===null)?1:Number(d.quantity);
  const st=studioRow(req.user.id),prefix=String(st.invoice_prefix||'INV').slice(0,10)||'INV';
  if(!String(d.name||'').trim()||!String(d.phone||'').trim())return sendError(res,400,'Customer name and mobile number are required');
  if(String(d.item||'').trim().length<2)return sendError(res,400,'Fabric type is required');
  if(!Number.isFinite(total)||total<=0)return sendError(res,400,'Total order amount must be greater than zero');
  if(!Number.isFinite(paid)||paid<0||paid>total)return sendError(res,400,'Payment received cannot exceed the total amount');
  if(!Number.isInteger(quantity)||quantity<1)return sendError(res,400,'Number of pieces must be a whole number of at least 1');
  const currency=VAT_RATES[d.currency]?d.currency:(VAT_RATES[st.currency]?st.currency:'AED');
  const rate=VAT_RATES[currency];
  const billType=d.billType==='Simplified Tax Invoice'?'Simplified Tax Invoice':'Receipt';
  const garment=ALLOWED_GARMENTS.includes(d.garment)?d.garment:'Other';
  let number=normalizeNumber(d.number,req.user.id);
  if(!INV_NUMBER_RE.test(number))return sendError(res,400,'Invoice number may use letters, numbers and - _ / (2–24 characters)');
  if(db.prepare('SELECT 1 FROM receipts WHERE user_id=? AND number=?').get(req.user.id,number))return sendError(res,409,`Invoice ${number} already exists. Choose another number.`);
  const today=new Date();
  const short=today.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'});
  const status=paid>=total?'Ready for pickup':'In progress';
  const info=db.prepare(`INSERT INTO receipts(user_id,number,name,phone,email,garment,item,quantity,measurements,total,paid,status,created_at,delivery,payment,vat,notes,bill_type,currency,extras)
    VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(req.user.id,number,String(d.name).trim(),String(d.phone).trim(),String(d.email||'').trim(),garment,String(d.item).trim(),quantity,JSON.stringify(d.measurements||{}),total,paid,status,short,d.delivery||'—',d.payment||'Cash',vatFor(total,rate),String(d.notes||''),billType,currency,JSON.stringify(sanitizeExtras(d.extras)));
  if(paid>0)db.prepare('INSERT INTO payments(receipt_id,user_id,amount,method,paid_at) VALUES(?,?,?,?,?)').run(info.lastInsertRowid,req.user.id,paid,d.payment||'Cash',new Date().toISOString());
  res.status(201).json(db.prepare(INVOICE_SELECT+' WHERE id=?').get(info.lastInsertRowid))});
app.put('/api/receipts/:number',auth,(req,res)=>{const d=req.body||{};
  const current=db.prepare('SELECT * FROM receipts WHERE user_id=? AND number=?').get(req.user.id,req.params.number);
  if(!current)return sendError(res,404,'Invoice not found');
  const total=Number(d.total),quantity=(d.quantity===undefined||d.quantity===''||d.quantity===null)?1:Number(d.quantity);
  if(!String(d.name||'').trim()||!String(d.phone||'').trim())return sendError(res,400,'Customer name and mobile number are required');
  if(String(d.item||'').trim().length<2)return sendError(res,400,'Fabric type is required');
  if(!Number.isFinite(total)||total<=0||total<current.paid)return sendError(res,400,'Invoice total must cover payments already received');
  if(!Number.isInteger(quantity)||quantity<1)return sendError(res,400,'Number of pieces must be a whole number of at least 1');
  const delivery=d.delivery?new Date(d.delivery+'T00:00:00').toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}):'—';
  const status=current.status==='Completed'?'Completed':current.paid>=total?'Ready for pickup':'In progress';
  const currency=VAT_RATES[current.currency]?current.currency:'AED';
  const billType=current.finalized?(current.bill_type||'Receipt'):(d.billType==='Simplified Tax Invoice'?'Simplified Tax Invoice':'Receipt');
  const garment=ALLOWED_GARMENTS.includes(d.garment)?d.garment:'Other';
  db.prepare(`UPDATE receipts SET name=?,phone=?,email=?,garment=?,item=?,quantity=?,measurements=?,total=?,delivery=?,notes=?,status=?,vat=?,bill_type=?,extras=? WHERE user_id=? AND number=?`)
    .run(String(d.name).trim(),String(d.phone).trim(),String(d.email||'').trim(),garment,String(d.item).trim(),quantity,JSON.stringify(d.measurements||{}),total,delivery,String(d.notes||''),status,vatFor(total,VAT_RATES[currency]),billType,JSON.stringify(sanitizeExtras(d.extras)),req.user.id,req.params.number);
  res.json(db.prepare(INVOICE_SELECT+' WHERE user_id=? AND number=?').get(req.user.id,req.params.number))});
app.post('/api/receipts/:number/payments',auth,(req,res)=>{const amount=Number(req.body?.amount),method=String(req.body?.method||'Cash');const r=db.prepare('SELECT * FROM receipts WHERE user_id=? AND number=?').get(req.user.id,req.params.number);if(!r)return sendError(res,404,'Receipt not found');if(!Number.isFinite(amount)||amount<=0||amount>r.total-r.paid+0.00001)return sendError(res,400,'Payment must be greater than zero and no more than the balance due');const tx=db.transaction(()=>{db.prepare('INSERT INTO payments(receipt_id,user_id,amount,method,paid_at) VALUES(?,?,?,?,?)').run(r.id,req.user.id,amount,method,new Date().toISOString());const paid=Number((r.paid+amount).toFixed(2));db.prepare('UPDATE receipts SET paid=?,payment=?,status=? WHERE id=? AND user_id=?').run(paid,method,paid>=r.total?'Ready for pickup':r.status,r.id,req.user.id)});tx();res.json(db.prepare(INVOICE_SELECT+' WHERE id=? AND user_id=?').get(r.id,req.user.id))});
app.post('/api/receipts/:number/finalize',auth,(req,res)=>{const r=db.prepare('SELECT id,finalized FROM receipts WHERE user_id=? AND number=?').get(req.user.id,req.params.number);if(!r)return sendError(res,404,'Invoice not found');if(!r.finalized)db.prepare('UPDATE receipts SET finalized=1,finalized_at=? WHERE id=?').run(new Date().toISOString(),r.id);res.json(db.prepare(INVOICE_SELECT+' WHERE id=?').get(r.id))});
const PAPERS_ALLOWED=['A5','A4','T80'];
app.get('/api/settings',auth,(req,res)=>{const st=studioRow(req.user.id);const currency=VAT_RATES[st.currency]?st.currency:'AED';const prefix=String(st.invoice_prefix||'INV').slice(0,10)||'INV';res.json({sellerName:st.seller_name||'',vatNo:st.vat_no||'',city:st.city||'Dubai',currency,vatRate:VAT_RATES[currency],invoicePrefix:prefix,nextSeq:Number(st.next_seq||0),nextNumber:suggestNumber(req.user.id,prefix,new Date().getFullYear()),defaultPaper:PAPERS_ALLOWED.includes(st.default_paper)?st.default_paper:'T80'})});
app.put('/api/settings',auth,(req,res)=>{const d=req.body||{};const currency=VAT_RATES[d.currency]?d.currency:'AED';const prefix=String(d.invoicePrefix||'INV').replace(/[^A-Za-z0-9]/g,'').slice(0,10)||'INV';const nextSeq=Math.max(0,Math.floor(Number(d.nextSeq)||0));const defaultPaper=PAPERS_ALLOWED.includes(d.defaultPaper)?d.defaultPaper:'T80';db.prepare('UPDATE studio SET seller_name=?,vat_no=?,city=?,currency=?,invoice_prefix=?,next_seq=?,default_paper=? WHERE user_id=?').run(String(d.sellerName||''),String(d.vatNo||''),String(d.city||'Dubai'),currency,prefix,nextSeq,defaultPaper,req.user.id);res.json({ok:true,currency,vatRate:VAT_RATES[currency],invoicePrefix:prefix,nextSeq,defaultPaper,nextNumber:suggestNumber(req.user.id,prefix,new Date().getFullYear())})});
app.get('/api/health',(req,res)=>res.json({ok:true}));
if(process.env.NODE_ENV==='production'){const here=path.dirname(fileURLToPath(import.meta.url));app.use(express.static(path.join(here,'dist')));app.use((req,res)=>{if(req.path.startsWith('/api/'))return res.status(404).json({error:'Not found'});res.sendFile(path.join(here,'dist','index.html'))})}
const port=Number(process.env.PORT||3001);app.listen(port,'0.0.0.0',()=>console.log(`Tailer API listening on http://localhost:${port}`));
