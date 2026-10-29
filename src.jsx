import React,{useState,useEffect,useRef} from 'react';
import {createRoot} from 'react-dom/client';
import QRCode from 'qrcode';
import html2canvas from 'html2canvas';
import {jsPDF} from 'jspdf';
import {
  LayoutDashboard,ReceiptText,Users,Settings,Plus,Search,ArrowLeft,Bell,ChevronDown,
  Scissors,ArrowUpRight,Clock3,CheckCircle2,Shirt,CalendarDays,Download,Printer,Globe,
  X,Wallet,Sparkles,PackageCheck,Menu,FileCheck2,Hash,ShieldCheck,Loader2,ChevronRight,Tag
} from 'lucide-react';
import './style.css';

/* ------------------------------------------------------------------ *
 *  API
 * ------------------------------------------------------------------ */
const API='/api';
async function request(url,options={}){
  const token=localStorage.getItem('tailerToken');
  const res=await fetch(API+url,{...options,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(options.headers||{})}});
  const data=await res.json().catch(()=>({}));
  if(!res.ok)throw new Error(data.error||'Request failed');
  return data;
}

/* ------------------------------------------------------------------ *
 *  Business constants
 * ------------------------------------------------------------------ */
const CURRENCIES={
  AED:{code:'AED',ar:'د.إ',en:'AED',rate:5,label:'AED — UAE Dirham'},
  SAR:{code:'SAR',ar:'ر.س',en:'SAR',rate:15,label:'SAR — Saudi Riyal'},
  BHD:{code:'BHD',ar:'.د.ب',en:'BHD',rate:10,label:'BHD — Bahraini Dinar'},
};
const GARMENTS=[
  {value:'Ghazali / غزالي',en:'Ghazali',ar:'غزالي'},
  {value:'Kuwaiti / كويتي',en:'Kuwaiti',ar:'كويتي'},
  {value:'Hijazi / حجازي',en:'Hijazi',ar:'حجازي'},
  {value:'Abaya',en:'Abaya',ar:'عباية'},
  {value:'Dress',en:'Dress',ar:'فستان'},
  {value:'Suit',en:'Suit',ar:'بدلة'},
  {value:'Jalabiya',en:'Jalabiya',ar:'جلابية'},
  {value:'Alterations',en:'Alterations',ar:'تعديلات'},
  {value:'Other',en:'Other',ar:'أخرى'},
];
const THOBE=['Ghazali / غزالي','Kuwaiti / كويتي','Hijazi / حجازي'];
const EXTRAS=[
  {key:'spareButtons',en:'Spare buttons',ar:'أزرار احتياطية'},
  {key:'lace',en:'Lace detailing',ar:'دانتيل'},
  {key:'embroidery',en:'Embroidery',ar:'تطريز'},
];
const DIMENSIONS=[
  ['length','Length','الطول'],['shoulder','Shoulder','الكتف'],['chest','Chest','الصدر'],
  ['stomach','Stomach','البطن'],['width','Width','الوسع'],['neck','Neck','الرقبة'],
  ['sleeve','Sleeve','اليد'],['sleeveWidth','Sleeve width','وسع اليد'],['hips','Hips','الورك'],
];
const SMALL_MEASURES=[
  ['cuff','Cuff','قياس الكم'],['hem','Hem','قياس الإزار'],
  ['collar','Collar','قياس الياقة'],['trouser','Trouser','قياس البنطلون'],
];
const DESIGN_GROUPS=[
  {kind:'collar',title:'Collar / الياقة',field:'collarStyle',options:[['French','French','فرنسي'],['Classic','Classic','كلاسيكي'],['Mandarin','Mandarin','قائم'],['Custom','Custom','خاص']]},
  {kind:'cuff',title:'Cuff finish / الكم',field:'cuffStyle',options:[['Plain','Plain','سادة'],['Button cuff','Button','أزرار'],['French cuff','French','فرنسي'],['Custom','Custom','خاص']]},
  {kind:'pocket',title:'Pocket / الجيب',field:'pocketStyle',options:[['Plain','Plain','سادة'],['Flap','Flap','غطاء'],['Patch','Patch','رقعة'],['Custom','Custom','خاص']]},
  {kind:'placket',title:'Front placket / الكبك',field:'placketStyle',options:[['Concealed','Concealed','مخفي'],['Standard buttons','Buttons','أزرار'],['Decorative','Decorative','مزخرف'],['Custom','Custom','خاص']]},
];
const PAYMENTS=['Cash','Card','Bank transfer','Apple Pay','Other'];
const BILL_TYPES=[{value:'Receipt',en:'Receipt',ar:'أمر تشغيل'},{value:'Simplified Tax Invoice',en:'Simplified Tax invoice',ar:'فاتورة ضريبية مبسطة'}];
const PAPERS={A5:{w:148,h:210,label:'A5'},A4:{w:210,h:297,label:'A4'},T80:{w:80,h:null,label:'80 mm'}};
const INV_RE=/^[A-Za-z0-9][A-Za-z0-9\-_/]{1,23}$/;
const ALL_MEASURES=[...DIMENSIONS,...SMALL_MEASURES];

/* ------------------------------------------------------------------ *
 *  Tailor reference symbols (mirrors the shop's paper form)
 * ------------------------------------------------------------------ */
function TailorSymbol({kind='cut',variant='classic'}){
  const stroke={fill:'none',stroke:'currentColor',strokeWidth:2.3,strokeLinecap:'round',strokeLinejoin:'round'};
  return <svg className={'tailor-symbol symbol-'+kind} viewBox="0 0 64 64" aria-hidden="true">
    {kind==='cut'?<><path {...stroke} d="M23 8h18l4 7 12 7-7 10-6-4v27H20V28l-6 4-7-10 12-7z"/><path {...stroke} d="M23 8l9 11 9-11M32 19v36"/>{THOBE.includes(variant)?variant.startsWith('Ghazali')?<path {...stroke} d="M27 23h10M29 28h6M29 34h6M29 40h6"/>:variant.startsWith('Kuwaiti')?<path {...stroke} d="M26 24h12v27H26zM29 28h6M29 33h6M29 38h6"/>:<path {...stroke} d="M28 23h8v29h-8zM28 31h8M28 39h8"/>:null}</>
    :kind==='collar'?<><path {...stroke} d="M12 17h40v31H12zM23 17l9 14 9-14M23 17l-3 14 12 8 12-8-3-14"/>{variant==='French'?<path {...stroke} d="M20 31l12 14 12-14M20 31l-6-4M44 31l6-4"/>:variant==='Mandarin'?<path {...stroke} d="M23 17v9h18v-9"/>:<path {...stroke} d="M27 31l5 5 5-5"/>}</>
    :kind==='cuff'?<><path {...stroke} d="M13 11h27v25H13zM40 18h12v25H40zM13 36l12 13h27V43"/>{String(variant).toLowerCase().includes('button')&&<><circle cx="46" cy="25" r="1.5" fill="currentColor"/><circle cx="46" cy="31" r="1.5" fill="currentColor"/></>}{String(variant).toLowerCase().includes('french')&&<path {...stroke} d="M40 30h12"/>}</>
    :kind==='pocket'?<><path {...stroke} d="M15 10h34v44H15zM23 18h18v19l-9 7-9-7z"/>{variant==='Flap'&&<path {...stroke} d="M23 18h18l-2 7H25z"/>}{variant==='Patch'&&<path {...stroke} d="M21 16h22v23H21z"/>}</>
    :<><path {...stroke} d="M21 7h22v50H21zM32 9v46"/>{variant==='Concealed'?<path {...stroke} d="M26 16h12M26 24h12M26 32h12M26 40h12M26 48h12"/>:<><circle cx="32" cy="16" r="1.4" fill="currentColor"/><circle cx="32" cy="25" r="1.4" fill="currentColor"/><circle cx="32" cy="34" r="1.4" fill="currentColor"/><circle cx="32" cy="43" r="1.4" fill="currentColor"/></>}</>}
  </svg>;
}
function SymbolChoices({kind,title,options,value,onChange}){
  return <fieldset className="symbol-choice-field"><legend>{title}</legend>
    <div className={'symbol-choice-grid '+kind}>
      {options.map(o=><button key={o[0]} type="button" className={'symbol-choice '+(value===o[0]?'active':'')} aria-pressed={value===o[0]} onClick={()=>onChange(value===o[0]?'':o[0])}>
        <TailorSymbol kind={kind} variant={o[0]}/><span>{o[1]}</span>{o[2]&&<small>{o[2]}</small>}
      </button>)}
    </div>
  </fieldset>;
}

/* ------------------------------------------------------------------ *
 *  Helpers
 * ------------------------------------------------------------------ */
const parseJSON=(v,fallback={})=>{try{return typeof v==='string'?JSON.parse(v||'{}'):(v||{})}catch{return fallback}};
const measurementMap=x=>parseJSON(x.measurements,{});
const extrasMap=x=>parseJSON(x.extras,{});
const shortNo=id=>String(id||'').split('-').pop()||id;
const prettyDelivery=value=>{if(!value||value==='—')return 'Not scheduled';const d=new Date(value);return Number.isNaN(d.getTime())?value:d.toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'})};
const isoToday=()=>new Date().toISOString().slice(0,10);
function buildTLV(seller,vatNo,stamp,total,vat){
  const parts=[[1,seller||''],[2,vatNo||''],[3,stamp||''],[4,Number(total||0).toFixed(2)],[5,Number(vat||0).toFixed(2)]];
  const chunks=parts.map(([tag,val])=>{const bytes=new TextEncoder().encode(String(val));return new Uint8Array([tag,bytes.length&255,...bytes])});
  const len=chunks.reduce((a,v)=>a+v.length,0),out=new Uint8Array(len);let off=0;
  chunks.forEach(v=>{out.set(v,off);off+=v.length});
  let bin='';out.forEach(b=>{bin+=String.fromCharCode(b)});
  return btoa(bin);
}
const initials=name=>String(name||'').split(' ').map(v=>v[0]).slice(0,2).join('').toUpperCase();
const emptyMeasurements=()=>Object.fromEntries(ALL_MEASURES.map(([k])=>[k,'']));
function emptyForm(){
  return {number:'',billType:'Receipt',currency:'AED',name:'',phone:'',email:'',item:'',total:'',paid:'',
    delivery:'',payment:'Cash',notes:'',garment:'Ghazali / غزالي',quantity:'1',
    extras:{spareButtons:false,lace:false,embroidery:false},measurements:emptyMeasurements()};
}

/* ------------------------------------------------------------------ *
 *  App
 * ------------------------------------------------------------------ */
function App(){
  const [lang,L]=useState(()=>localStorage.getItem('uiLanguage')==='ar'?'ar':'en');
  const [page,P]=useState('Overview');
  const [orders,O]=useState([]);
  const [query,Q]=useState('');
  const [session,Session]=useState(null);
  const [authReady,AuthReady]=useState(false);
  const [authMode,AuthMode]=useState('login');
  const [ownerSetupAvailable,OwnerSetupAvailable]=useState(false);
  const [demoAccountAvailable,DemoAccountAvailable]=useState(false);
  const [authError,AuthError]=useState('');
  const [authBusy,AuthBusy]=useState(false);
  const [settings,SettingsState]=useState({sellerName:'',vatNo:'',city:'Dubai',currency:'AED',vatRate:5,invoicePrefix:'INV',nextSeq:0,nextNumber:'INV-2026-0001',defaultPaper:'T80'});
  const [modal,M]=useState(false);
  const [editing,Editing]=useState(null);
  const [form,F]=useState(()=>emptyForm());
  const [errors,Errors]=useState({});
  const [formBusy,FormBusy]=useState(false);
  const [menu,MenuS]=useState(()=>!window.matchMedia('(max-width:960px)').matches);
  const [narrow,Narrow]=useState(()=>window.matchMedia('(max-width:960px)').matches);
  useEffect(()=>{
    const mq=window.matchMedia('(max-width:960px)');
    const on=e=>Narrow(e.matches);
    mq.addEventListener('change',on);
    return()=>mq.removeEventListener('change',on);
  },[]);
  const [toast,T]=useState('');
  const [selected,S]=useState(null);
  const [docOpen,DocOpen]=useState(false);
  const [docTab,DocTab]=useState('receipt');
  const [paper,Paper]=useState('T80');
  const [afterCreate,AfterCreate]=useState(null);
  const [pendingAction,PendingAction]=useState('');
  const [qr,QR]=useState('');
  const [docBusy,DocBusy]=useState('');
  const [payFor,PayFor]=useState(null);
  const [payAmount,PayAmount]=useState('');
  const [payMethod,PayMethod]=useState('Cash');
  const [invoiceFilter,InvoiceFilter]=useState('All');
  const [customerQuery,CustomerQuery]=useState('');
  const [selectedCustomer,SelectedCustomer]=useState(null);
  const [scale,Scale]=useState(1);
  const stageRef=useRef(null);

  const ar=lang==='ar';
  const t=(en,arText)=>ar?arText:en;
  const changeLanguage=value=>{L(value);localStorage.setItem('uiLanguage',value)};
  const notify=s=>{T(s);setTimeout(()=>T(''),2800)};

  const cur=settings.currency&&CURRENCIES[settings.currency]?settings.currency:'AED';
  const vatRate=CURRENCIES[cur].rate;
  const money=(n,c)=>{
    const code=c&&CURRENCIES[c]?c:cur;
    const num=Number(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
    return ar?`${num} ${CURRENCIES[code].ar}`:`${code} ${num}`;
  };

  /* ---------- bootstrap ---------- */
  useEffect(()=>{(async()=>{
    try{
      const st=await request('/auth/status');
      OwnerSetupAvailable(st.needsSetup);
      DemoAccountAvailable(st.demoAvailable);
      AuthMode(st.needsSetup&&!st.demoAvailable?'setup':'login');
      const tok=localStorage.getItem('tailerToken');
      if(tok){
        try{
          const me=await request('/auth/me');
          Session(me.user);
          const [list,sett]=await Promise.all([request('/receipts'),request('/settings')]);
          O(list);SettingsState(sett);
        }catch{localStorage.removeItem('tailerToken')}
      }
    }catch{AuthError('Cannot connect to billing service. Start the app with npm run dev.')}
    finally{AuthReady(true)}
  })()},[]);

  /* ---------- paper preview scaling (screen only) ---------- */
  useEffect(()=>{
    if(!docOpen)return;
    const fit=()=>{
      const stage=stageRef.current;if(!stage)return;
      const p=PAPERS[paper];
      const px=p.w*3.7795+40;
      Scale(Math.min(1,(stage.clientWidth-8)/px));
    };
    fit();
    window.addEventListener('resize',fit);
    return()=>window.removeEventListener('resize',fit);
  },[docOpen,paper,selected,docTab]);

  /* ---------- @page rule for the chosen paper ---------- */
  useEffect(()=>{
    if(!docOpen)return;
    const p=PAPERS[paper];
    let el=document.getElementById('page-rule');
    if(!el){el=document.createElement('style');el.id='page-rule';document.head.appendChild(el)}
    el.textContent=`@page{size:${p.w}mm ${p.h?p.h+'mm':'auto'};margin:0}`;
    return()=>{const x=document.getElementById('page-rule');if(x)x.remove()};
  },[docOpen,paper]);

  /* ---------- derived ---------- */
  const statusClass=s=>s==='Completed'?'green':s==='Ready for pickup'?'amber':'blue';
  const paymentState=x=>x.paid>=x.total?'Paid':x.paid>0?'Partially paid':'Unpaid';
  const paymentClass=x=>x.paid>=x.total?'green':x.paid>0?'amber':'red';
  const typeLabel=x=>x.billType==='Simplified Tax Invoice'?t('Tax invoice','فاتورة ضريبية'):(x.finalized?t('Tax invoice','فاتورة ضريبية'):t('Receipt','أمر تشغيل'));
  const filtered=orders.filter(x=>(x.name+x.id+x.item).toLowerCase().includes(query.toLowerCase()));
  const totals=orders.reduce((a,x)=>a+x.total,0);
  const received=orders.reduce((a,x)=>a+x.paid,0);
  const outstandingTotal=orders.reduce((a,x)=>a+Math.max(0,x.total-x.paid),0);
  const billingRows=orders.filter(x=>(x.name+' '+x.id+' '+x.item).toLowerCase().includes(query.toLowerCase())
    &&(invoiceFilter==='All'||(invoiceFilter==='Unpaid'&&x.paid<x.total)||(invoiceFilter==='Paid'&&x.paid>=x.total)||(invoiceFilter==='Finalized'&&x.finalized)));
  const customerList=[...new Set(orders.map(x=>x.name))].map(name=>{
    const invoices=orders.filter(x=>x.name===name).sort((a,b)=>b.id.localeCompare(a.id));
    return{name,last:invoices[0],invoices};
  }).filter(c=>(c.name+' '+c.invoices.map(x=>x.id).join(' ')).toLowerCase().includes(customerQuery.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name));
  const customerInvoices=selectedCustomer?orders.filter(x=>x.name===selectedCustomer).sort((a,b)=>b.id.localeCompare(a.id)):[];
  const deliveryRows=orders.filter(x=>x.status!=='Completed'&&x.delivery&&x.delivery!=='—').map(x=>({...x,deliveryAt:new Date(x.delivery)})).filter(x=>!Number.isNaN(x.deliveryAt.getTime())).sort((a,b)=>a.deliveryAt-b.deliveryAt);
  const deliveryDistance=x=>{const today=new Date();today.setHours(0,0,0,0);return Math.ceil((x.deliveryAt-today)/86400000)};
  const deliveryMessage=x=>{const n=deliveryDistance(x);return n<0?`${Math.abs(n)} ${t('days overdue','يوم تأخير')}`:n===0?t('Due today','استلام اليوم'):n===1?t('Due tomorrow','استلام غداً'):`${t('In','خلال')} ${n} ${t('days','يوم')}`};

  /* ---------- auth ---------- */
  const submitAuth=async e=>{
    e.preventDefault();AuthBusy(true);AuthError('');
    try{
      const endpoint=authMode==='setup'?'/auth/setup':'/auth/login';
      const result=await request(endpoint,{method:'POST',body:JSON.stringify({
        name:document.getElementById('authName')?.value,
        email:document.getElementById('authEmail').value,
        password:document.getElementById('authPassword').value,
        studioName:document.getElementById('authStudio')?.value,
      })});
      localStorage.setItem('tailerToken',result.token);
      Session(result.user);
      const [list,sett]=await Promise.all([request('/receipts'),request('/settings')]);
      O(list);SettingsState(sett);
    }catch(e){AuthError(e.message)}
    finally{AuthBusy(false)}
  };
  const logout=()=>{localStorage.removeItem('tailerToken');Session(null);O([]);DocOpen(false);S(null);P('Overview')};

  /* ---------- invoice form ---------- */
  const refreshSettings=()=>request('/settings').then(SettingsState).catch(()=>{});
  const openNew=prefill=>{
    Errors({});F({...emptyForm(),number:settings.nextNumber||'',currency:cur,...prefill});Editing(null);M(true);
  };
  const closeReceiptForm=()=>{M(false);Editing(null);Errors({});F(emptyForm())};
  const beginEdit=x=>{
    const date=x.delivery&&x.delivery!=='—'?new Date(x.delivery):null;
    const delivery=date&&!Number.isNaN(date.getTime())?`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`:'';
    F({
      number:x.id,billType:x.billType||'Receipt',currency:CURRENCIES[x.currency]?x.currency:cur,
      name:x.name||'',phone:x.phone||'',email:x.email||'',item:x.item||'',total:String(x.total||''),
      paid:String(x.paid||0),delivery,payment:x.payment||'Cash',notes:x.notes||'',
      garment:GARMENTS.some(g=>g.value===x.garment)?x.garment:'Other',quantity:String(x.quantity||1),
      extras:{spareButtons:false,lace:false,embroidery:false,...extrasMap(x)},
      measurements:{...emptyMeasurements(),...measurementMap(x)},
    });
    Editing(x);Errors({});M(true);DocOpen(false);
  };
  const setField=(key,value)=>{F(prev=>({...prev,[key]:value}));Errors(prev=>{if(!prev[key])return prev;const n={...prev};delete n[key];return n})};
  const setMeasure=(key,value)=>{F(prev=>({...prev,measurements:{...prev.measurements,[key]:value}}));Errors(prev=>{const k='m_'+key;if(!prev[k])return prev;const n={...prev};delete n[k];return n})};

  const validateForm=()=>{
    const e={};
    const num=String(form.number||'').trim();
    if(!INV_RE.test(num))e.number='Use letters, numbers and - _ / only (2–24 characters)';
    else if(orders.some(o=>o.id.toLowerCase()===num.toLowerCase())&&!(editing&&editing.id===num))e.number='This invoice number already exists';
    if(!String(form.name).trim())e.name='Customer name is required';
    if(String(form.phone).replace(/\D/g,'').length<7)e.phone='Enter a valid mobile number';
    if(form.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))e.email='Enter a valid email address';
    if(!GARMENTS.some(g=>g.value===form.garment))e.garment='Choose a clothes type from the list';
    if(String(form.item).trim().length<2)e.item='Fabric type is required';
    const total=Number(form.total);
    if(!Number.isFinite(total)||total<=0)e.total='Enter a valid order amount';
    const paid=Number(form.paid||0);
    if(!Number.isFinite(paid)||paid<0)e.paid='Amount cannot be negative';
    else if(Number.isFinite(total)&&paid>total)e.paid='Amount cannot exceed the total';
    const qty=Number(form.quantity);
    if(!Number.isInteger(qty)||qty<1)e.quantity='Pieces must be a whole number of 1 or more';
    if(!CURRENCIES[form.currency])e.currency='Choose a valid currency';
    if(!BILL_TYPES.some(b=>b.value===form.billType))e.billType='Choose a bill type';
    for(const [k] of ALL_MEASURES){const v=form.measurements[k];if(v!==''&&(!Number.isFinite(Number(v))||Number(v)<0))e['m_'+k]='Enter a number'}
    return e;
  };
  const makeOrder=async e=>{
    e.preventDefault();
    const errs=validateForm();Errors(errs);
    if(Object.keys(errs).length){notify(t('Fix the highlighted fields','راجع الحقول المحددة'));document.querySelector('.workspace-form .invalid')?.scrollIntoView({block:'center',behavior:'smooth'});return}
    FormBusy(true);
    try{
      const body={...form,number:String(form.number).trim()};
      const x=await request(editing?'/receipts/'+encodeURIComponent(editing.id):'/receipts',{method:editing?'PUT':'POST',body:JSON.stringify(body)});
      O(editing?orders.map(o=>o.id===x.id?x:o):[x,...orders]);
      closeReceiptForm();
      if(editing)notify(t('Invoice updated','تم تحديث الفاتورة'));
      else{AfterCreate(x);refreshSettings()}
    }catch(err){
      if(/already exists/i.test(err.message))Errors({number:err.message});
      notify(err.message);
    }finally{FormBusy(false)}
  };

  /* ---------- payments ---------- */
  const updatePaid=async(x,amount,method)=>{
    try{
      const updated=await request('/receipts/'+encodeURIComponent(x.id)+'/payments',{method:'POST',body:JSON.stringify({amount,method})});
      O(orders.map(o=>o.id===updated.id?updated:o));
      if(selected&&selected.id===updated.id)S(updated);
      notify(t('Payment recorded','تم تسجيل الدفعة'));
    }catch(e){notify(e.message)}
  };
  const openPay=x=>{PayFor(x);PayAmount(String(Number((x.total-x.paid).toFixed(2))));PayMethod(x.payment||'Cash')};
  const submitPay=async e=>{
    e.preventDefault();
    const amount=Number(payAmount);
    if(!Number.isFinite(amount)||amount<=0){notify(t('Enter a valid amount','أدخل مبلغاً صحيحاً'));return}
    await updatePaid(payFor,amount,payMethod.trim()||'Cash');
    PayFor(null);
  };
  /* one-click: record the whole remaining balance as paid */
  const markBalancePaid=async()=>{
    const balance=Number((Number(form.total)-Number(form.paid||0)).toFixed(2));
    if(!(balance>0)||!editing)return;
    await updatePaid(editing,balance,form.payment||'Cash');
    F(prev=>({...prev,paid:String(form.total)}));
    Editing(prev=>prev?{...prev,paid:Number(form.total),status:'Ready for pickup'}:prev);
  };
  /* one-click from the document viewer: settle total − already paid */
  const markSelectedPaid=async()=>{
    if(!selected||docBusy)return;
    const balance=Number((Number(selected.total)-Number(selected.paid||0)).toFixed(2));
    if(!(balance>0))return;
    DocBusy('pay');
    try{await updatePaid(selected,balance,selected.payment||'Cash')}
    finally{DocBusy('')}
  };

  /* ---------- documents: QR, print, PDF ---------- */
  const openDoc=x=>{S(x);DocOpen(true);DocTab(x.finalized?'invoice':'receipt');QR('');Paper(PAPERS[settings.defaultPaper]?settings.defaultPaper:'T80')};
  const closeDoc=()=>{DocOpen(false);S(null);QR('')};
  const qrStamp=x=>x.finalizedAt?new Date(x.finalizedAt).toISOString():new Date().toISOString();
  const makeQR=async x=>{
    const stamp=qrStamp(x);
    const value=buildTLV(settings.sellerName||'Your Tailoring Studio',settings.vatNo||'',stamp,x.total,x.vat||0);
    const dataURL=await QRCode.toDataURL(value,{width:300,margin:1,color:{dark:'#12211a',light:'#ffffff'}});
    QR(dataURL);
    return value;
  };
  const ensureFinal=async()=>{
    if(selected.finalized)return selected;
    const x=await request('/receipts/'+encodeURIComponent(selected.id)+'/finalize',{method:'POST'});
    O(orders.map(o=>o.id===x.id?x:o));S(x);
    notify(t('Invoice finalized — ZATCA QR added','تم اعتماد الفاتورة — أضيف رمز QR'));
    return x;
  };
  useEffect(()=>{
    if(docOpen&&docTab==='invoice'&&selected&&selected.finalized&&selected.id){
      makeQR(selected).catch(()=>{});
    }
    if(docTab==='receipt')QR('');
  },[docOpen,docTab,selected?.id,selected?.finalized]);

  /* run a queued print/pdf action once the document viewer has rendered.
     NOTE: clear pendingAction inside the timer — clearing it in the effect body
     would re-run this effect and its cleanup would cancel the timer. */
  useEffect(()=>{
    if(!docOpen||!selected||!pendingAction)return;
    const act=pendingAction;
    const id=setTimeout(()=>{
      PendingAction('');
      if(act==='print')printDoc();else if(act==='pdf')savePDF();
    },450);
    return()=>clearTimeout(id);
  },[docOpen,selected,pendingAction]);

  const printDoc=async()=>{
    if(!selected)return;
    DocBusy('print');
    try{
      let inv=selected;
      if(docTab==='invoice'){inv=await ensureFinal();if(!qr)await makeQR(inv)}
      await new Promise(r=>setTimeout(r,220));
      window.print();
    }catch(e){notify(e.message)}
    finally{DocBusy('')}
  };
  const savePDF=async()=>{
    if(!selected)return;
    DocBusy('pdf');
    try{
      let inv=selected;
      if(docTab==='invoice'){inv=await ensureFinal();if(!qr)await makeQR(inv)}
      await new Promise(r=>setTimeout(r,260));
      const node=document.getElementById('paper-node');
      if(!node)throw new Error('Preview not ready');
      const wrap=node.closest('.paper-scale');
      const prev=wrap&&wrap.style.transform;
      if(wrap)wrap.style.transform='none';
      const canvas=await html2canvas(node,{scale:2,backgroundColor:'#ffffff',logging:false,useCORS:true});
      if(wrap)wrap.style.transform=prev;
      const p=PAPERS[paper];
      const wMM=p.w;
      const hMM=p.h||Math.round(wMM*canvas.height/canvas.width);
      const pdf=new jsPDF({unit:'mm',format:[wMM,hMM],orientation:'portrait',compress:true});
      pdf.addImage(canvas.toDataURL('image/jpeg',0.92),'JPEG',0,0,wMM,hMM);
      pdf.save(`${inv.id}-${docTab==='invoice'?'Tax-Invoice':'Receipt'}.pdf`);
      notify(t('Saved as PDF','تم الحفظ كملف PDF'));
    }catch(e){notify(t('Could not save PDF: ','تعذر الحفظ: ')+e.message)}
    finally{DocBusy('')}
  };
  const changeTab=tab=>{DocTab(tab);if(tab==='receipt')QR('')};

  /* ---------- settings ---------- */
  const [settingsDraft,SettingsDraft]=useState(null);
  const sd=settingsDraft||{sellerName:settings.sellerName,vatNo:settings.vatNo,city:settings.city,currency:settings.currency,invoicePrefix:settings.invoicePrefix,nextSeq:String(settings.nextSeq||shortNo(settings.nextNumber)||'1').replace(/\D/g,''),defaultPaper:settings.defaultPaper||'T80'};
  const saveSettings=async e=>{
    e.preventDefault();
    try{
      const res=await request('/settings',{method:'PUT',body:JSON.stringify({...sd,nextSeq:Number(sd.nextSeq)||0})});
      SettingsState({...settings,...res,sellerName:sd.sellerName,vatNo:sd.vatNo,city:sd.city});
      SettingsDraft(null);
      notify(t('Business details saved','تم حفظ بيانات النشاط'));
    }catch(err){notify(err.message)}
  };

  /* ---------- misc ---------- */
  const openInvoiceOr=x=>openDoc(x);
  const goUnpaid=()=>{P('Receipts & invoices');InvoiceFilter('Unpaid')};

  if(!authReady)return <div className="auth-screen"><div className="auth-card"><div className="brand-icon"><Scissors/></div><p>Connecting to your secure workspace…</p></div></div>;

  if(!session)return <div className="auth-screen">
    <form className="auth-card" onSubmit={submitAuth}>
      <div className="auth-brand"><div className="brand-icon"><Scissors/></div><div><b>thimble</b><span>ATELIER SUITE</span></div></div>
      <div className="eyebrow">{authMode==='setup'?'YOUR STUDIO STARTS HERE':'WELCOME BACK'}</div>
      <h1>{authMode==='setup'?'Create your owner account':'Sign in to your studio'}</h1>
      <p className="auth-intro">{authMode==='setup'?'Set up secure access for your tailoring business.':'Your workspace and invoices are protected.'}</p>
      {authMode==='login'&&demoAccountAvailable&&<div className="demo-login"><div><b>Demo account</b><span>Email: demo@nooratelier.ae<br/>Password: DemoTailor2026!</span></div><button type="button" onClick={()=>{document.getElementById('authEmail').value='demo@nooratelier.ae';document.getElementById('authPassword').value='DemoTailor2026!'}}>Use demo login</button></div>}
      {authMode==='setup'&&<><label>Your name<input id="authName" required autoComplete="name" placeholder="Studio owner"/></label><label>Studio name<input id="authStudio" autoComplete="organization" placeholder="Noor Atelier"/></label></>}
      <label>Email address<input id="authEmail" required type="email" autoComplete="email" placeholder="you@example.com"/></label>
      <label>Password<input id="authPassword" required type="password" minLength={authMode==='setup'?10:1} autoComplete={authMode==='setup'?'new-password':'current-password'} placeholder={authMode==='setup'?'At least 10 characters':'Your password'}/></label>
      {authError&&<div className="auth-error">{authError}</div>}
      <button className="primary auth-submit" disabled={authBusy}>{authBusy?'Please wait…':authMode==='setup'?'Create owner account':'Sign in'}</button>
      {authMode==='setup'&&<small className="auth-security">Use a unique password with at least 10 characters. This creates your private owner account.</small>}
      {ownerSetupAvailable&&<button type="button" className="auth-mode-link" onClick={()=>{AuthError('');AuthMode(authMode==='setup'?'login':'setup')}}>{authMode==='setup'?'Back to demo sign in':'Create owner account'}</button>}
    </form>
  </div>;

  const Err=({k})=>errors[k]?<em className="field-error">{errors[k]}</em>:null;
  const cls=k=>errors[k]?' invalid':'';

  return <div className={(ar?'app arabic':'app')+(menu?' nav-open':' nav-closed')} dir={ar?'rtl':'ltr'}>

    {/* ---------------- Sidebar ---------------- */}
    <aside className={'sidebar '+(menu?'show':'')}>
      <div className="brand">
        <div className="brand-icon"><Scissors size={19}/></div>
        <div><b>thimble</b><span>ATELIER SUITE</span></div>
        <button className="close-menu" onClick={()=>MenuS(false)}><X/></button>
      </div>
      <div className="shop-switch">
        <div className="shop-avatar">{initials(settings.sellerName||session.name)}</div>
        <div className="shop-label"><b>{settings.sellerName||session.name+'’s Studio'}</b><span>{settings.city||'Dubai'} · {cur}</span></div>
        <ChevronDown size={15}/>
      </div>
      <small className="nav-caption">{t('WORKSPACE','مساحة العمل')}</small>
      {[[ 'Overview',LayoutDashboard],['Receipts & invoices',ReceiptText],['Customers',Users]].map(([a,I])=>
        <button key={a} className={'nav-item '+(page===a?'active':'')} onClick={()=>{P(a);MenuS(!narrow);SelectedCustomer(null)}}>
          <I size={18}/><span>{t(a,a==='Overview'?'نظرة عامة':a==='Receipts & invoices'?'الإيصالات والفواتير':'العملاء')}</span>
          {a==='Receipts & invoices'&&<i>{orders.length}</i>}
        </button>)}
      <small className="nav-caption second">{t('MANAGE','الإدارة')}</small>
      <button className={'nav-item '+(page==='Settings'?'active':'')} onClick={()=>{P('Settings');MenuS(!narrow)}}><Settings size={18}/><span>{t('Settings','الإعدادات')}</span></button>
      <div className="sidebar-bottom">
        <div className="upgrade">
          <div className="spark"><Sparkles size={15}/></div>
          <b>{t('Your studio, in sync.','متجرك متصل.')}</b>
          <p>{t('Every invoice, payment and pickup in one calm place.','كل الفواتير والمدفوعات والاستلامات في مكان واحد.')}</p>
          <button onClick={()=>P('Settings')}>{t('Explore settings','الإعدادات')} <ArrowUpRight size={14}/></button>
        </div>
        <div className="user-row">
          <div className="user-avatar">{initials(session.name)}</div>
          <div><b>{session.name}</b><span>{t('Studio owner · ','صاحب المتجر · ')}<button className="logout-link" onClick={logout}>{t('Sign out','خروج')}</button></span></div>
        </div>
      </div>
    </aside>
    {menu&&<div className="side-scrim" onClick={()=>MenuS(false)} aria-hidden="true"/>}

    {/* ---------------- Main ---------------- */}
    <main className="main">
      <header className="topbar">
        <div className="top-left">
          <button className="hamb" onClick={()=>MenuS(!menu)}><Menu/></button>
          <span>{t('Studio','المتجر')}</span><span className="slash">/</span><b>{page==='Overview'?t('Overview','نظرة عامة'):page==='Receipts & invoices'?t('Invoices','الفواتير'):page==='Customers'?t('Customers','العملاء'):t('Settings','الإعدادات')}</b>
        </div>
        <div className="top-actions">
          <div className="currency-pill" title={t('Active currency','العملة النشطة')}><span>{cur}</span><small>{vatRate}% {t('VAT','ضريبة')}</small></div>
          <div className="language-switch" role="group" aria-label="Choose language"><Globe size={16}/>
            <button type="button" className={lang==='en'?'selected':''} aria-pressed={lang==='en'} onClick={()=>changeLanguage('en')}>English</button>
            <span className="language-divider"/>
            <button type="button" className={lang==='ar'?'selected':''} aria-pressed={lang==='ar'} onClick={()=>changeLanguage('ar')}>العربية</button>
          </div>
          <button className="icon-button" onClick={()=>notify(t('No new notifications','لا توجد إشعارات جديدة'))}><Bell size={18}/><i/></button>
          <div className="top-profile">{initials(session.name)}</div>
        </div>
      </header>

      {/* ---------------- Settings ---------------- */}
      {page==='Settings'&&<section className="content">
        <div className="page-heading">
          <div><div className="eyebrow">{t('STUDIO PROFILE','بيانات المتجر')}</div>
            <h1>{t('Settings & compliance','الإعدادات والامتثال')}</h1>
            <p>{t('Business details, currency, VAT and invoice numbering.','بيانات النشاط والعملة والضريبة وترقيم الفواتير.')}</p></div>
        </div>
        <form className="settings-grid" onSubmit={saveSettings}>
          <div className="settings-card">
            <div className="settings-card-head"><span className="settings-icon"><ShieldCheck size={17}/></span><div><h3>{t('Business details','بيانات النشاط')}</h3><p>{t('Used on invoices and inside the QR payload.','تظهر على الفواتير وداخل رمز QR.')}</p></div></div>
            <label>{t('Legal seller name','اسم البائع القانوني')}<input value={sd.sellerName} onChange={e=>SettingsDraft({...sd,sellerName:e.target.value})} placeholder={t('As registered with the tax authority','كما هو مسجل لدى الهيئة')}/></label>
            <label>{t('VAT registration number','الرقم الضريبي')}<input value={sd.vatNo} onChange={e=>SettingsDraft({...sd,vatNo:e.target.value})} placeholder="15-digit tax number" maxLength={15}/></label>
            <label>{t('City','المدينة')}<input value={sd.city} onChange={e=>SettingsDraft({...sd,city:e.target.value})} placeholder="Dubai"/></label>
          </div>
          <div className="settings-card">
            <div className="settings-card-head"><span className="settings-icon"><Wallet size={17}/></span><div><h3>{t('Currency & VAT','العملة والضريبة')}</h3><p>{t('Applies to new invoices. VAT is included in totals.','تطبق على الفواتير الجديدة. الضريبة مشمولة بالمبالغ.')}</p></div></div>
            <label>{t('Currency','العملة')}
              <div className="currency-options">
                {Object.values(CURRENCIES).map(c=><button type="button" key={c.code} className={'currency-option '+(sd.currency===c.code?'active':'')} onClick={()=>SettingsDraft({...sd,currency:c.code})}>
                  <b>{c.code}</b><span>{c.ar}</span><small>{c.rate}% {t('VAT','ضريبة')}</small>
                </button>)}
              </div>
            </label>
            <div className="rate-note">{t('VAT included at','الضريبة المشمولة')} <b>{CURRENCIES[sd.currency||cur].rate}%</b> — {t('e.g.','مثال')} {money(115,sd.currency||cur)} = {t('net','صافي')} {money(100,sd.currency||cur)} + {t('VAT','ضريبة')} {money(15,sd.currency||cur)}</div>
          </div>
          <div className="settings-card">
            <div className="settings-card-head"><span className="settings-icon"><Hash size={17}/></span><div><h3>{t('Invoice numbering','ترقيم الفواتير')}</h3><p>{t('Manual numbers with automatic next suggestion.','أرقام يدوية مع اقتراح تلقائي للرقم التالي.')}</p></div></div>
            <div className="settings-two">
              <label>{t('Number prefix','بادئة الرقم')}<input value={sd.invoicePrefix} onChange={e=>SettingsDraft({...sd,invoicePrefix:e.target.value.replace(/[^A-Za-z0-9]/g,'').slice(0,10)})} placeholder="INV"/></label>
              <label>{t('Next number starts at','الرقم التالي يبدأ من')}<input type="number" min="0" step="1" value={sd.nextSeq} onChange={e=>SettingsDraft({...sd,nextSeq:e.target.value})}/></label>
            </div>
            <div className="rate-note"><Hash size={14}/> {t('Next invoice will suggest','سيقترح الرقم التالي')} <b>{settings.nextNumber}</b></div>
          </div>
          <div className="settings-card">
            <div className="settings-card-head"><span className="settings-icon"><Printer size={17}/></span><div><h3>{t('Default paper','الورق الافتراضي')}</h3><p>{t('Paper pre-selected when opening the print preview.','يُختار تلقائياً عند فتح معاينة الطباعة.')}</p></div></div>
            <div className="currency-options">
              {Object.entries(PAPERS).map(([k,p])=><button type="button" key={k} className={'currency-option '+(sd.defaultPaper===k?'active':'')} onClick={()=>SettingsDraft({...sd,defaultPaper:k})}>
                <b>{p.label}</b><span>{k==='T80'?t('Thermal','حراري'):k==='A5'?t('Booklet','كتيبي'):t('Full sheet','ورقة كاملة')}</span><small>{k==='T80'?t('receipt slips','إيصالات'):k==='A5'?t('A5 invoice','فاتورة A5'):'A4 invoice'}</small>
              </button>)}
            </div>
            <div className="rate-note"><Printer size={14}/> {t('New invoices open with','الفواتير الجديدة تفتح ب')} <b>{PAPERS[sd.defaultPaper||'T80'].label}</b></div>
          </div>
          <div className="settings-actions">
            <button className="primary" type="submit"><CheckCircle2 size={17}/> {t('Save details','حفظ البيانات')}</button>
          </div>
        </form>
        <div className="compliance-note">
          <b>{t('About the invoice QR (ZATCA)','عن رمز QR للفاتير (ZATCA)')}</b>
          <p>{t('The QR carries the five-field Base64 TLV structure documented for ZATCA phase-one simplified invoices: seller name, VAT number, ISO-8601 timestamp, invoice total and VAT total. This is not a tax-authority integration or certification. Confirm the applicable rules for your country (KSA ZATCA, UAE FTA, Bahrain NBR) before issuing tax invoices.',
          'يحمل رمز QR البنية الخمسة بصيغة Base64 TLV الموثقة للفواتير المبسطة في المرحلة الأولى لدى ZATCA: اسم البائع، الرقم الضريبي، الطابع الزمني ISO-8601، الإجمالي، وإجمالي الضريبة. هذا ليس اتصالاً أو اعتماداً من هيئة الضرائب. تحقق من القواعد المعمول بها في بلدك قبل إصدار الفواتير الضريبية.')}</p>
        </div>
      </section>}

      {/* ---------------- Invoices page ---------------- */}
      {page==='Receipts & invoices'&&<section className="content billing-page">
        <div className="page-heading">
          <div><div className="eyebrow">{t('ACCOUNTS RECEIVABLE','الفواتير والمدفوعات')}</div>
            <h1>{t('Invoices & payments','الفواتير والمدفوعات')}</h1>
            <p>{t('What you’ve billed, what’s collected, what remains due.','ما تم فرقه، ما تم تحصيله، وما متبقٍ.')}</p></div>
          <button className="primary" onClick={()=>openNew()}><Plus size={17}/> {t('New invoice','فاتورة جديدة')}</button>
        </div>
        <div className="billing-summary">
          <div className="billing-summary-card"><span>{t('Total billed','إجمالي الفواتير')}</span><b>{money(totals)}</b><small>{orders.length} {t('invoices issued','فاتورة')}</small></div>
          <div className="billing-summary-card paid"><span>{t('Collected','المحصّل')}</span><b>{money(received)}</b><small>{t('Payments recorded','مدفوعات مسجلة')}</small></div>
          <div className="billing-summary-card due"><span>{t('Outstanding','المتبقي')}</span><b>{money(outstandingTotal)}</b><small>{orders.filter(x=>x.paid<x.total).length} {t('invoices with a balance','فاتورة برصيد')}</small></div>
        </div>
        <div className="panel invoice-list-panel">
          <div className="invoice-toolbar">
            <div><h2>{t('Invoice register','سجل الفواتير')}</h2><p>{t('Open an invoice to print its receipt or final tax invoice.','افتح الفاتورة لطباعة الإيصال أو الفاتورة الضريبية.')}</p></div>
            <div className="invoice-filters">{['All','Unpaid','Paid','Finalized'].map(f=><button key={f} className={invoiceFilter===f?'selected':''} onClick={()=>InvoiceFilter(f)}>{t(f,f==='All'?'الكل':f==='Unpaid'?'غير مدفوعة':f==='Paid'?'مدفوعة':'معتمدة')}</button>)}</div>
          </div>
          <div className="invoice-search"><Search size={17}/><input value={query} onChange={e=>Q(e.target.value)} placeholder={t('Search invoice number or customer','ابحث برقم الفاتورة أو العميل')}/></div>
          <div className="invoice-mobile-cards">{billingRows.map(x=>
            <button className="invoice-mobile-card" key={x.id} onClick={()=>openDoc(x)}>
              <div className="invoice-mobile-card-top"><span><b>{x.id}</b><small>{x.name}</small></span>
                <span className={'status '+paymentClass(x)}><i/>{paymentState(x)}</span></div>
              <div className="invoice-mobile-card-values">
                <span><small>{t('Total','الإجمالي')}</small><b>{money(x.total,x.currency)}</b></span>
                <span><small>{t('Paid','المدفوع')}</small><b>{money(x.paid,x.currency)}</b></span>
                <span className="balance-value"><small>{t('Due','المتبقي')}</small><b>{money(Math.max(0,x.total-x.paid),x.currency)}</b></span></div>
              <div className="invoice-mobile-card-bottom"><span className={'type-tag '+(x.finalized?'final':'draft')}>{typeLabel(x)}</span><span>· {prettyDelivery(x.delivery)}</span><ArrowUpRight size={16}/></div>
            </button>)}
          </div>
          <div className="invoice-table-wrap">
            <table className="invoice-table">
              <thead><tr><th>{t('INVOICE','الفاتورة')}</th><th>{t('CUSTOMER','العميل')}</th><th>{t('DELIVERY','التسليم')}</th><th>{t('TOTAL','الإجمالي')}</th><th>{t('PAID','المدفوع')}</th><th>{t('BALANCE','المتبقي')}</th><th>{t('STATE','الحالة')}</th></tr></thead>
              <tbody>{billingRows.map(x=><tr key={x.id} onClick={()=>openDoc(x)}>
                <td><b className="invoice-id">{x.id}</b><span className={'type-tag '+(x.finalized?'final':'draft')}>{typeLabel(x)}</span></td>
                <td><b>{x.name}</b><small>{x.phone}</small></td>
                <td>{prettyDelivery(x.delivery)}</td>
                <td><b>{money(x.total,x.currency)}</b></td>
                <td>{money(x.paid,x.currency)}</td>
                <td><b className={x.paid<x.total?'balance-value':''}>{money(Math.max(0,x.total-x.paid),x.currency)}</b></td>
                <td><span className={'status '+paymentClass(x)}><i/>{paymentState(x)}</span><small className="order-state">{x.status}</small></td>
              </tr>)}</tbody>
            </table>
          </div>
          {billingRows.length===0&&<div className="empty-invoices"><ReceiptText size={28}/><b>{t('No invoices found','لا توجد فواتير')}</b><span>{t('Try another search or create a new invoice.','جرّب بحثاً آخر أو أنشئ فاتورة جديدة.')}</span></div>}
        </div>
      </section>}

      {/* ---------------- Customers ---------------- */}
      {page==='Customers'&&<section className="content customers-page">
        {!selectedCustomer?<>
          <div className="page-heading">
            <div><div className="eyebrow">{t('CUSTOMER DIRECTORY','دليل العملاء')}</div>
              <h1>{t('Customers','العملاء')}</h1>
              <p>{t('Search by name or receipt number to find billing history.','ابحث بالاسم أو رقم الفاتورة لعرض السجل.')}</p></div>
            <button className="primary" onClick={()=>openNew()}><Plus size={17}/> {t('New invoice','فاتورة جديدة')}</button>
          </div>
          <div className="customer-search-box"><Search size={19}/><input value={customerQuery} onChange={e=>CustomerQuery(e.target.value)} placeholder={t('Search customer name or receipt number…','ابحث باسم العميل أو رقم الفاتورة…')}/><span>{customerList.length} {t('customers','عميل')}</span></div>
          <div className="customer-directory">{customerList.map(c=>
            <button className="customer-directory-row" key={c.name} onClick={()=>SelectedCustomer(c.name)}>
              <span className="customer-avatar">{initials(c.name)}</span>
              <span className="customer-directory-main"><b>{c.name}</b><small>{c.last.phone} · {t('Latest','الأحدث')}: {c.last.id}</small></span>
              <span className="customer-directory-meta"><b>{c.invoices.length} {t('invoices','فاتورة')}</b><small>{money(c.invoices.reduce((s,x)=>s+x.total,0))} {t('billed','إجمالي')}</small></span>
              <ArrowUpRight size={17}/>
            </button>)}
            {customerList.length===0&&<div className="customer-empty"><Users size={28}/><b>{t('No matching customers','لا يوجد عملاء مطابقون')}</b><span>{t('Try a different name or receipt number.','جرّب اسماً أو رقماً آخر.')}</span></div>}
          </div>
        </>:<>
          <div className="customer-profile-heading">
            <button className="customer-back" onClick={()=>SelectedCustomer(null)}><ArrowLeft size={17}/> {t('All customers','كل العملاء')}</button>
            <div className="customer-profile-title"><div className="customer-avatar">{initials(selectedCustomer)}</div>
              <div><div className="eyebrow">{t('CUSTOMER BILLING HISTORY','سجل فواتير العميل')}</div><h1>{selectedCustomer}</h1><p>{customerInvoices[0]?.phone||''}</p></div></div>
            <button className="primary" onClick={()=>openNew({name:selectedCustomer,phone:customerInvoices[0]?.phone||''})}><Plus size={17}/> {t('New invoice','فاتورة جديدة')}</button>
          </div>
          <div className="customer-billing-summary">
            <div><span>{t('Invoices issued','عدد الفواتير')}</span><b>{customerInvoices.length}</b></div>
            <div><span>{t('Total billed','إجمالي الفواتير')}</span><b>{money(customerInvoices.reduce((a,x)=>a+x.total,0))}</b></div>
            <div><span>{t('Paid','المدفوع')}</span><b>{money(customerInvoices.reduce((a,x)=>a+x.paid,0))}</b></div>
            <div><span>{t('Balance due','المتبقي')}</span><b>{money(customerInvoices.reduce((a,x)=>a+Math.max(0,x.total-x.paid),0))}</b></div>
          </div>
          <div className="panel customer-invoice-panel">
            <div className="invoice-toolbar"><div><h2>{t('Invoices for','فواتير')} {selectedCustomer}</h2></div></div>
            <div className="customer-invoices-list">{customerInvoices.map(x=>
              <button className="customer-invoice-row" key={x.id} onClick={()=>openDoc(x)}>
                <span className="customer-invoice-id"><b>{x.id}</b><small>{t('Issued','صدرت')} {x.date}</small></span>
                <span className="customer-invoice-delivery"><small>{t('DELIVERY','التسليم')}</small><b>{prettyDelivery(x.delivery)}</b></span>
                <span className="customer-invoice-total"><small>{t('TOTAL','الإجمالي')}</small><b>{money(x.total,x.currency)}</b></span>
                <span className="customer-invoice-due"><small>{t('DUE','المتبقي')}</small><b>{money(Math.max(0,x.total-x.paid),x.currency)}</b></span>
                <span className={'status '+paymentClass(x)}><i/>{paymentState(x)}</span>
                <ArrowUpRight size={16}/>
              </button>)}
              {customerInvoices.length===0&&<div className="customer-empty"><ReceiptText size={27}/><b>{t('No invoices yet','لا توجد فواتير')}</b><span>{t('Create a new invoice for this customer.','أنشئ فاتورة جديدة لهذا العميل.')}</span></div>}
            </div>
          </div>
        </>}
      </section>}

      {/* ---------------- Overview ---------------- */}
      {page==='Overview'&&<section className="content">
        <div className="page-heading">
          <div><div className="eyebrow">{new Date().toLocaleDateString('en-GB',{weekday:'long',day:'2-digit',month:'long',year:'numeric'}).toUpperCase()} <span className="live-dot"/></div>
            <h1>{t('Your billing,','فواتيرك')}<br/><em>{t('beautifully organized.','مرتبة بوضوح.')}</em></h1>
            <p>{t('Here’s what’s happening at your studio today.','هذه أحدث مستجدات متجرك اليوم.')}</p></div>
          <button className="primary" onClick={()=>openNew()}><Plus size={17}/>{t('New invoice / receipt','فاتورة / إيصال جديد')}</button>
        </div>
        <div className="stat-grid">
          <div className="stat-card">
            <div className="stat-head">{t('TOTAL INVOICES','إجمالي الفواتير')}<span className="stat-icon lilac"><ReceiptText size={17}/></span></div>
            <div className="stat-num">{orders.length}</div>
            <div className="stat-sub">{t('Orders in your studio','طلبات متجرك')} <span>{t('all time','كل الوقت')}</span></div>
            <div className="sparkline"><svg viewBox="0 0 200 38" preserveAspectRatio="none"><path d="M0 30 C20 28 24 19 42 23 S68 13 83 19 S111 27 127 12 S153 23 169 9 S187 15 200 3"/></svg></div>
          </div>
          <div className="stat-card">
            <div className="stat-head">{t('PAID TO DATE','المحصّل حتى تاريخه')}<span className="stat-icon peach"><Wallet size={17}/></span></div>
            <div className="stat-num amount">{money(received)}</div>
            <div className="stat-sub">{t('Of','من')} <b>{money(totals)}</b></div>
            <div className="progress"><i style={{width:`${totals?received/totals*100:0}%`}}/></div>
          </div>
          <div className="stat-card">
            <div className="stat-head">{t('OUTSTANDING','المتبقي')}<span className="stat-icon mint"><Wallet size={17}/></span></div>
            <div className="stat-num amount">{money(outstandingTotal)}</div>
            <div className="stat-sub">{t('Across','عبر')} <b>{orders.filter(x=>x.paid<x.total).length}</b> {t('open balances','أرصدة مفتوحة')}</div>
            <button className="stat-link" onClick={goUnpaid}>{t('Review unpaid','مراجعة غير المدفوع')} <ArrowUpRight size={14}/></button>
          </div>
          <div className="stat-card">
            <div className="stat-head">{t('READY FOR COLLECTION','جاهز للاستلام')}<span className="stat-icon yellow"><PackageCheck size={17}/></span></div>
            <div className="stat-num">{orders.filter(x=>x.status==='Ready for pickup').length}<span className="stat-caption">{t('orders','طلب')}</span></div>
            <div className="stat-sub">{t('Ready for fitting or pickup','جاهز للتجربة أو الاستلام')}</div>
            <div className="delivery-next"><CalendarDays size={14}/>{orders.find(x=>x.status==='Ready for pickup')?.delivery||t('No pickups due','لا يوجد استلام')}</div>
          </div>
        </div>
        <div className="overview-grid">
          <div className="panel orders-panel">
            <div className="panel-head"><div><h2>{t('Recent invoices','أحدث الفواتير')}</h2><p>{t('Latest receipts and payment balances.','أحدث الإيصالات وأرصدة الدفع.')}</p></div>
              <button className="view-all" onClick={()=>P('Receipts & invoices')}>{t('View all','عرض الكل')} <ArrowUpRight size={15}/></button></div>
            <div className="table-tools"><div className="search"><Search size={16}/><input value={query} onChange={e=>Q(e.target.value)} placeholder={t('Find an order or client...','ابحث عن طلب أو عميل…')}/></div></div>
            <div className="table-wrap">
              <table><thead><tr><th>{t('ORDER','الفاتورة')}</th><th>{t('CLIENT','العميل')}</th><th>{t('PIECE','القطعة')}</th><th>{t('DELIVERY','التسليم')}</th><th>{t('AMOUNT','المبلغ')}</th><th>{t('STATUS','الحالة')}</th></tr></thead>
                <tbody>{filtered.slice(0,5).map(x=><tr key={x.id} onClick={()=>openDoc(x)}>
                  <td><b className="order-id">{x.id}</b><small>{x.date}</small></td>
                  <td><div className="client-cell"><div className="small-avatar">{initials(x.name)}</div><b>{x.name}</b></div></td>
                  <td>{x.item}</td>
                  <td>{prettyDelivery(x.delivery)}</td>
                  <td><b>{money(x.total,x.currency)}</b><small>{money(Math.max(0,x.total-x.paid),x.currency)} {t('due','متبقٍ')}</small></td>
                  <td><span className={'status '+statusClass(x.status)}><i/>{x.status}</span></td>
                </tr>)}</tbody>
              </table>
            </div>
            <button className="mobile-all" onClick={()=>P('Receipts & invoices')}>{t('View all invoices','عرض كل الفواتير')}</button>
          </div>
          <div className="right-stack">
            <div className="panel delivery-panel">
              <div className="panel-head"><div><h2>{t('Upcoming deliveries','التسليمات القادمة')}</h2><p>{t('Closest due dates first','الأقرب موعداً أولاً')}</p></div><CalendarDays size={19} className="muted-icon"/></div>
              {deliveryRows.length?deliveryRows.slice(0,5).map(x=>
                <button className="delivery-row" key={x.id} onClick={()=>openDoc(x)}>
                  <span className="delivery-date"><b>{prettyDelivery(x.delivery)}</b><small>{deliveryMessage(x)}</small></span>
                  <span className="delivery-info"><b>{x.id}</b><small>{x.name} · {x.item.split('·')[0].trim()}</small></span>
                  <ArrowUpRight size={15}/>
                </button>):<div className="no-deliveries">{t('No upcoming deliveries. Add a delivery date when creating an invoice.','لا توجد تسليمات قادمة. أضف تاريخ التسليم عند إنشاء الفاتورة.')}</div>}
            </div>
            <div className="note-card">
              <div className="note-stamp"><Sparkles size={16}/></div>
              <div><b>{t('A note for your day','ملاحظة ليومك')}</b><p>“{t('Great things are done by a series of small things brought together.','تُنجَز الأعمال العظيمة من سلسلة أشياء صغيرة.')}”</p><span>{t('Keep creating.','واصل الإبداع.')} ✨</span></div>
            </div>
          </div>
        </div>
      </section>}
    </main>

    {/* ---------------- Invoice form workspace ---------------- */}
    {modal&&<div className="receipt-workspace">
      <header className="receipt-workspace-header">
        <div className="receipt-workspace-brand">
          <div className="brand-icon"><Scissors size={19}/></div>
          <div><b>{editing?t('Edit invoice','تعديل الفاتورة'):t('Create new invoice','فاتورة جديدة')}</b><span>{editing?t('UPDATE CLIENT · GARMENT · BILLING DETAILS','تعديل البيانات'):t('NEW CLIENT · TAILORING WORK ORDER','طلب عميل جديد · تفصيل')}</span></div>
        </div>
        <div className="workspace-header-actions">
          <span className="draft-indicator"><i/> {t('Draft in progress','مسودة قيد الإدخال')}</span>
          <button className="workspace-close" type="button" onClick={closeReceiptForm}><X size={20}/><span>{t('Close','إغلاق')}</span></button>
        </div>
      </header>
      <form className="receipt-workspace-form workspace-form" onSubmit={makeOrder} noValidate>
        <div className="receipt-workspace-main">
          <div className="workspace-title">
            <div className="eyebrow">{editing?t('EDIT BILLING DETAILS','تعديل بيانات الفاتورة'):t('CLIENT ORDER','طلب العميل')}</div>
            <h1>{editing?t('Update this invoice','حدّث الفاتورة'):<> {t('Let’s make something','لنصنع شيئاً')} <em>{t('beautiful.','جميلاً.')}</em></>}</h1>
            <p>{editing?t('Update customer, tailoring, amount, or delivery. Payments stay in history.','حدّث العميل والتفصيل والمبلغ والتسليم. المدفوعات محفوظة في السجل.'):t('Capture the client, garment, fit, payment and delivery details.','سجّل بيانات العميل والثوب والمقاسات والدفع والتسليم.')}</p>
          </div>

          <section className="workspace-section">
            <div className="section-title"><span className="section-number">01</span><div><h2>{t('Invoice details','بيانات الفاتورة')}</h2><p>{t('Number, bill type and currency.','الرقم ونوع الفاتورة والعملة.')}</p></div></div>
            <div className="workspace-fields three-col">
              <label className={'invoice-number-field'+cls('number')}>{t('Invoice number','رقم الفاتورة')} <b>*</b>
                <input className={cls('number')} value={form.number} onChange={e=>setField('number',e.target.value)} disabled={!!editing} placeholder="INV-2026-0055"/>
                <small className="field-hint">{editing?t('Numbers are locked after saving.'):t('Auto-suggested','مقترح تلقائي')}: <b>{settings.nextNumber}</b> — {t('editable','قابل للتعديل')}</small>
                <Err k="number"/>
              </label>
              <div className={'bill-type-field'+cls('billType')}>
                <span className="field-label">{t('Bill type','نوع الفاتورة')} <b>*</b></span>
                <div className="bill-type-picker">
                  {BILL_TYPES.map(b=><button type="button" key={b.value} className={'bill-type-option '+(form.billType===b.value?'active':'')} onClick={()=>setField('billType',b.value)}>
                    <span className="bill-type-icon">{b.value==='Receipt'?<ReceiptText size={16}/>:<FileCheck2 size={16}/>}</span>
                    <span><b>{t(b.en,b.ar)}</b><small>{b.value==='Receipt'?t('First print · no QR','طباعة أولى بدون QR'):t('Final print · with ZATCA QR','طباعة نهائية مع QR')}</small></span>
                  </button>)}
                </div>
                <Err k="billType"/>
              </div>
              <label className={cls('currency')}>{t('Currency','العملة')} <b>*</b>
                <select className={cls('currency')} value={form.currency} onChange={e=>setField('currency',e.target.value)}>
                  {Object.values(CURRENCIES).map(c=><option key={c.code} value={c.code}>{c.label}</option>)}
                </select>
                <small className="field-hint">{t('VAT included at','الضريبة المشمولة')} {CURRENCIES[form.currency]?.rate||5}%</small>
                <Err k="currency"/>
              </label>
            </div>
          </section>

          <section className="workspace-section">
            <div className="section-title"><span className="section-number">02</span><div><h2>{t('Customer details','بيانات العميل')}</h2><p>{t('Who are we creating this piece for?','لمن نفصّل هذا الطلب؟')}</p></div></div>
            <div className="workspace-fields two-col">
              <label className={cls('name')}>{t('Customer full name','اسم العميل الكامل')} <b>*</b>
                <input className={cls('name')} autoFocus value={form.name} onChange={e=>setField('name',e.target.value)} placeholder={t('e.g. Amina Hassan','مثال: أمينة حسن')}/>
                <Err k="name"/></label>
              <label className={cls('phone')}>{t('Mobile / WhatsApp','الجوال / واتساب')} <b>*</b>
                <input className={cls('phone')} type="tel" value={form.phone} onChange={e=>setField('phone',e.target.value)} placeholder="+971 50 000 0000"/>
                <Err k="phone"/></label>
              <label className={'wide-field'+cls('email')}>{t('Email address','البريد الإلكتروني')} <span className="optional">{t('OPTIONAL','اختياري')}</span>
                <input className={cls('email')} type="email" value={form.email} onChange={e=>setField('email',e.target.value)} placeholder="client@email.com"/>
                <Err k="email"/></label>
            </div>
          </section>

          <section className="workspace-section">
            <div className="section-title"><span className="section-number">03</span><div><h2>{t('Garment & measurements','الثوب والمقاسات')}</h2><p>{t('Record the design and fit specifications.','سجّل التصميم والمقاسات.')}</p></div></div>
            <div className="workspace-fields reference-garment-layout">
              <div className="reference-garment-options">
                <SymbolChoices kind="cut" title={t('Thobe style / نوع الثوب','نوع الثوب')} value={THOBE.includes(form.garment)?form.garment:''}
                  options={GARMENTS.filter(g=>THOBE.includes(g.value)).map(g=>[g.value,g.en,g.ar])}
                  onChange={value=>setField('garment',value)}/>
                <label className={'other-garment-select'+cls('garment')}>{t('Other garment / نوع آخر','نوع آخر')}
                  <select className={cls('garment')} value={THOBE.includes(form.garment)?'':form.garment} onChange={e=>e.target.value&&setField('garment',e.target.value)}>
                    <option value="">{t('Choose a clothes type','اختر نوع الثوب')}</option>
                    {GARMENTS.filter(g=>!THOBE.includes(g.value)).map(g=><option key={g.value} value={g.value}>{t(g.en,g.ar)}</option>)}
                  </select>
                  <Err k="garment"/></label>
              </div>
              <label className={cls('item')}>{t('Fabric type / نوع القماش','نوع القماش')} <b>*</b>
                <input className={cls('item')} value={form.item} onChange={e=>setField('item',e.target.value)} placeholder={t('e.g. Premium crepe, black','مثال: كريب فاخر، أسود')}/>
                <Err k="item"/></label>
            </div>

            <div className="extras-row">
              <span className="field-label">{t('Extras / الملحقات','الملحقات')}</span>
              <div className="extras-grid">
                {EXTRAS.map(x=><label key={x.key} className={'extra-check '+(form.extras[x.key]?'checked':'')}>
                  <input type="checkbox" checked={!!form.extras[x.key]} onChange={e=>F({...form,extras:{...form.extras,[x.key]:e.target.checked}})}/>
                  <span className="check-box"><CheckCircle2 size={14}/></span>
                  <span>{t(x.en,x.ar)}</span>
                </label>)}
              </div>
            </div>

            <div className="measurements-heading"><div><h3>{t('Measurements','المقاسات')}</h3><span>{t('Enter in centimetres','بالسنتيمتر')}</span></div><span className="optional">{t('OPTIONAL','اختياري')}</span></div>
            <div className="measurement-grid">
              {DIMENSIONS.map(([key,en,arLabel])=>
                <label key={key} className={cls('m_'+key)}>{t(en,arLabel)}
                  <div className={'measurement-input'+cls('m_'+key)}>
                    <input type="number" min="0" step="0.5" value={form.measurements[key]} onChange={e=>setMeasure(key,e.target.value)} placeholder="—"/><span>cm</span>
                  </div>
                  <Err k={'m_'+key}/>
                </label>)}
            </div>
            <div className="measure-grid small-grid">
              {SMALL_MEASURES.map(([key,en,arLabel])=>
                <label key={key} className={cls('m_'+key)}>{t(en,arLabel)} <small>{arLabel}</small>
                  <div className={'measurement-input'+cls('m_'+key)}>
                    <input type="number" min="0" step="0.5" value={form.measurements[key]} onChange={e=>setMeasure(key,e.target.value)} placeholder="—"/><span>cm</span>
                  </div>
                  <Err k={'m_'+key}/>
                </label>)}
            </div>

            <div className="measurements-heading design-heading"><div><h3>{t('Finish & design options','خيارات التصميم')}</h3><span>{t('Choose from the reference sheet','اختر من نشرة التصميم')}</span></div><span className="optional">{t('OPTIONAL','اختياري')}</span></div>
            <div className="reference-symbol-groups">
              {DESIGN_GROUPS.map(g=><SymbolChoices key={g.kind} kind={g.kind} title={g.title} value={form.measurements[g.field]} options={g.options}
                onChange={value=>F({...form,measurements:{...form.measurements,[g.field]:value}})}/>)}
            </div>
          </section>

          <section className="workspace-section">
            <div className="section-title"><span className="section-number">04</span><div><h2>{t('Pricing & payment','الأسعار والدفع')}</h2><p>{t('Agreed amount and any deposit received.','المبلغ المتفق عليه والدفعة المقدمة.')}</p></div></div>
            <div className="workspace-fields two-col">
              <label className={cls('quantity')}>{t('Number of pieces / عدد الثياب','عدد القطع')}
                <input className={cls('quantity')} type="number" min="1" step="1" value={form.quantity} onChange={e=>setField('quantity',e.target.value)} placeholder="1"/>
                <Err k="quantity"/></label>
              <label className={cls('total')}>{t('Total order amount','إجمالي الطلب')} ({form.currency}) <b>*</b>
                <div className={'currency-input'+cls('total')}><span>{form.currency}</span>
                  <input className={cls('total')} type="number" min="0.01" step="0.01" value={form.total} onChange={e=>setField('total',e.target.value)} placeholder="0.00"/></div>
                <Err k="total"/></label>
              <label className={cls('paid')}>{editing?t('Already paid (recorded)','المدفوع مسبقاً (مسجل)'):t('Payment received now','الدفعة المقدمة الآن')}
                <div className={'currency-input'+cls('paid')}><span>{form.currency}</span>
                  <input className={cls('paid')} type="number" min="0" max={form.total||undefined} step="0.01" value={form.paid} disabled={!!editing} onChange={e=>setField('paid',e.target.value)} placeholder="0.00"/></div>
                <Err k="paid"/></label>
              <label>{t('Payment method','طريقة الدفع')}
                <select value={form.payment} onChange={e=>setField('payment',e.target.value)}>{PAYMENTS.map(a=><option key={a}>{a}</option>)}</select></label>
            </div>
            {editing&&Number(form.total)>0&&Number(form.paid||0)<Number(form.total)&&<button type="button" className="mark-paid" onClick={markBalancePaid}>
              <Wallet size={15}/>{t(`Record pending ${money(Number(form.total)-Number(form.paid||0),form.currency)} as paid now`,`تسجيل المتبقي ${money(Number(form.total)-Number(form.paid||0),form.currency)} كمدفوع الآن`)}
              <small>{t('One click — marks this bill fully paid','نقرة واحدة — تحصيل كامل المتبقي')}</small>
            </button>}
          </section>

          <section className="workspace-section">
            <div className="section-title"><span className="section-number">05</span><div><h2>{t('Fitting & delivery','التجربة والتسليم')}</h2><p>{t('Set the promised collection date.','حدد موعد الاستلام المتفق عليه.')}</p></div></div>
            <div className="workspace-fields two-col">
              <label>{t('Delivery date','تاريخ التسليم')}<input type="date" value={form.delivery} onChange={e=>setField('delivery',e.target.value)}/></label>
              <label>{t('Order status','حالة الطلب')}
                <select value={Number(form.paid)>=Number(form.total)&&Number(form.total)>0?'Ready for pickup':'In progress'} disabled><option>In progress</option><option>Ready for pickup</option></select></label>
            </div>
            <label className="workspace-notes">{t('Design notes & special instructions','ملاحظات التصميم والتعليمات')}
              <textarea value={form.notes} onChange={e=>setField('notes',e.target.value)} placeholder={t('Colour, preferred fit, embellishments, alteration notes…','اللون، القصة، التطريز، ملاحظات التعديل…')}/></label>
          </section>
        </div>

        <aside className="receipt-workspace-aside">
          <div className="summary-card">
            <div className="summary-heading"><span className="summary-icon"><ReceiptText size={18}/></span>
              <div><b>{t('Invoice summary','ملخص الفاتورة')}</b><span>{t('Live order overview','نظرة حية على الطلب')}</span></div></div>
            <div className="summary-placeholder">
              {form.name?<><div className="summary-client-avatar">{initials(form.name)}</div>
                <b className="summary-client-name">{form.name}</b>
                <span className="summary-client-phone">{form.phone||t('Phone number not added','لم يُضف رقم الهاتف')}</span></>
                :<div className="summary-empty"><Users size={23}/><span>{t('Customer details will','سيظهر العميل')}<br/>{t('appear here','هنا')}</span></div>}
            </div>
            <div className="summary-lines">
              <div><span>{t('Number','الرقم')}</span><b>{form.number||'—'}</b></div>
              <div><span>{t('Type','النوع')}</span><b>{t(BILL_TYPES.find(b=>b.value===form.billType)?.en||'',BILL_TYPES.find(b=>b.value===form.billType)?.ar||'')}</b></div>
              <div><span>{t('Garment','الثوب')}</span><b>{form.garment||'—'} · {form.quantity||1} {t('pc','قطعة')}</b></div>
              <div><span>{t('Delivery','التسليم')}</span><b>{form.delivery?new Date(form.delivery+'T00:00:00').toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}):t('Not scheduled','غير محدد')}</b></div>
              <div><span>{t('Order total','الإجمالي')}</span><b>{money(form.total,form.currency)}</b></div>
              <div><span>{t('Paid today','المدفوع اليوم')}</span><b>{money(form.paid,form.currency)}</b></div>
              <div><span>{t('VAT included','الضريبة المشمولة')}</span><b>{money(Number(form.total||0)-Number(form.total||0)/(1+(CURRENCIES[form.currency]?.rate||5)/100),form.currency)}</b></div>
            </div>
            <div className="summary-balance"><span>{t('Balance due','المتبقي')}</span><b>{money(Math.max(0,Number(form.total||0)-Number(form.paid||0)),form.currency)}</b></div>
            <div className="summary-status">
              <span className={'status '+(Number(form.total)>0&&Number(form.paid)>=Number(form.total)?'amber':'blue')}><i/>{Number(form.total)>0&&Number(form.paid)>=Number(form.total)?t('Ready for pickup','جاهز للاستلام'):t('In progress','قيد التنفيذ')}</span>
              <small>{t('Payment can be split across visits.','يمكن تقسيم الدفع على أكثر من زيارة.')}</small>
            </div>
            <div className="summary-hint"><Clock3 size={16}/><span>{t('Next invoice number will be suggested automatically.','سيقترح رقم الفاتورة التالية تلقائياً.')}</span></div>
          </div>
          <div className="workspace-help"><Sparkles size={16}/><span>{t('Take your time with measurements — you can reopen the invoice later.','لا تستعجل في المقاسات — يمكنك إعادة فتح الفاتورة لاحقاً.')}</span></div>
        </aside>

        <footer className="receipt-workspace-footer">
          <div><span className="footer-save-dot"/>{editing?t('Invoice changes will be saved','سيتم حفظ التعديلات'):t('A receipt number is set for you','رقم الإيصال محدد لك')}</div>
          <div>
            <button className="secondary" type="button" onClick={closeReceiptForm}>{t('Cancel','إلغاء')}</button>
            <button className="primary" type="submit" disabled={formBusy}>
              {formBusy?<><Loader2 size={17} className="spin"/> {t('Saving…','جارٍ الحفظ…')}</>:<><ReceiptText size={17}/> {editing?t('Save invoice changes','حفظ التعديلات'):t('Create receipt','إنشاء الإيصال')}</>}
            </button>
          </div>
        </footer>
      </form>
    </div>}

    {/* ---------------- Document viewer (print / PDF) ---------------- */}
    {docOpen&&selected&&<div className="doc-overlay">
      <div className="doc-shell">
        <div className="doc-bar no-print">
          <div className="doc-bar-left">
            <button className="doc-close" onClick={closeDoc}><X size={18}/><span>{t('Close','إغلاق')}</span></button>
            <div className="doc-id"><b>{selected.id}</b>
              <span className={'type-tag '+(selected.finalized?'final':'draft')}>{selected.finalized?t('Finalized','معتمدة'):t('Draft','مسودة')}</span></div>
          </div>
          <div className="doc-tabs" role="tablist">
            <button className={'doc-tab '+(docTab==='receipt'?'active':'')} role="tab" aria-selected={docTab==='receipt'} onClick={()=>changeTab('receipt')}>
              <ReceiptText size={15}/>{t('Receipt','الإيصال')}<small>{t('no QR','بدون QR')}</small></button>
            <button className={'doc-tab '+(docTab==='invoice'?'active':'')} role="tab" aria-selected={docTab==='invoice'} onClick={()=>changeTab('invoice')}>
              <FileCheck2 size={15}/>{t('Tax invoice','فاتورة ضريبية')}<small>{t('with QR','مع QR')}</small></button>
          </div>
          <div className="doc-bar-right">
            <div className="paper-picker">{Object.entries(PAPERS).map(([k,p])=><button key={k} className={paper===k?'active':''} onClick={()=>Paper(k)}>{p.label}</button>)}</div>
            <button className="primary" onClick={printDoc} disabled={!!docBusy}>
              {docBusy==='print'?<Loader2 size={16} className="spin"/>:<Printer size={16}/>}
              {docTab==='receipt'?t('Print receipt','طباعة الإيصال'):t('Print invoice','طباعة الفاتورة')}</button>
            <button className="secondary" onClick={savePDF} disabled={!!docBusy}>
              {docBusy==='pdf'?<Loader2 size={16} className="spin"/>:<Download size={16}/>}
              {t('Save PDF','حفظ PDF')}</button>
          </div>
        </div>

        {docTab==='invoice'&&!selected.finalized&&<div className="finalize-banner no-print">
          <div><b>{t('Not finalized yet','لم تُعتمد بعد')}</b>
            <span>{t('Print or save the tax invoice to finalize it — the ZATCA QR (Base64 TLV) will be stamped at the bottom.','اطبع أو احفظ الفاتورة الضريبية لاعتمادها — سيُختم رمز QR أسفل الصفحة.')}</span></div>
          <button className="primary" onClick={async()=>{try{const x=await ensureFinal();await makeQR(x)}catch(e){notify(e.message)}}}>
            <ShieldCheck size={16}/>{t('Finalize & add QR','اعتماد وإضافة QR')}</button>
        </div>}

        <div className="paper-stage" ref={stageRef}>
          <div className="paper-scale" style={{transform:`scale(${scale})`}}>
            <PaperDocument inv={selected} tab={docTab} settings={settings} qr={qr} money={money} ar={ar} paper={paper}/>
          </div>
        </div>

        <div className="doc-foot no-print">
          <div className="doc-foot-actions">
            <button onClick={()=>beginEdit(selected)}><Settings size={14}/>{t('Edit invoice','تعديل')}</button>
            <button onClick={()=>openPay(selected)} disabled={selected.paid>=selected.total}><Plus size={14}/>{t('Record payment','تسجيل دفعة')}</button>
            {Number(selected.total)>0&&Number(selected.paid)<Number(selected.total)&&<button className="doc-mark-paid" onClick={markSelectedPaid} disabled={!!docBusy}>
              <Wallet size={14}/>{docBusy==='pay'?<><Loader2 size={14} className="spin"/>{t('Recording…','جارٍ التسجيل…')}</>:
              t(`Mark paid ${money(Number(selected.total)-Number(selected.paid),selected.currency||settings.currency)}`,`تحصيل المتبقي ${money(Number(selected.total)-Number(selected.paid),selected.currency||settings.currency)}`)}
            </button>}
            <span className="doc-foot-note">{docTab==='receipt'?t('First print — receipt without QR.','الطباعة الأولى — إيصال بدون QR.'):t('Final print — invoice with QR at the bottom.','الطباعة النهائية — فاتورة مع QR أسفل الصفحة.')}</span>
          </div>
          <div className="doc-foot-legal">{t('Paper','الورق')}: {PAPERS[paper].label} · {docTab==='invoice'?t('ZATCA phase-1 TLV QR','QR حسب المرحلة الأولى من ZATCA'):t('No QR on receipts','لا يوجد QR على الإيصال')}</div>
        </div>
      </div>
    </div>}

    {/* ---------------- Payment modal ---------------- */}
    {payFor&&<div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&PayFor(null)}>
      <form className="pay-modal" onSubmit={submitPay}>
        <div className="pay-head"><div><div className="eyebrow">{t('RECORD PAYMENT','تسجيل دفعة')}</div><h3>{payFor.id}</h3><p>{payFor.name} · {t('Balance','الرصيد')} {money(payFor.total-payFor.paid,payFor.currency)}</p></div>
          <button type="button" className="x-button" onClick={()=>PayFor(null)}><X/></button></div>
        <label>{t('Amount','المبلغ')}
          <div className="currency-input"><span>{payFor.currency||cur}</span>
            <input autoFocus type="number" min="0.01" step="0.01" max={payFor.total-payFor.paid} value={payAmount} onChange={e=>PayAmount(e.target.value)}/></div></label>
        <label>{t('Payment method','طريقة الدفع')}<select value={payMethod} onChange={e=>PayMethod(e.target.value)}>{PAYMENTS.map(a=><option key={a}>{a}</option>)}</select></label>
        <div className="pay-actions"><button type="button" className="secondary" onClick={()=>PayFor(null)}>{t('Cancel','إلغاء')}</button>
          <button className="primary" type="submit"><CheckCircle2 size={16}/>{t('Record payment','تسجيل الدفعة')}</button></div>
      </form>
    </div>}

    {/* ---------------- After create: print / download prompt ---------------- */}
    {afterCreate&&<div className="overlay" onMouseDown={e=>e.target===e.currentTarget&&AfterCreate(null)}>
      <div className="done-modal">
        <div className="done-icon"><CheckCircle2 size={26}/></div>
        <div className="eyebrow">{t('INVOICE CREATED','تم إنشاء الفاتورة')}</div>
        <h3>{afterCreate.id}</h3>
        <p>{t('Print the receipt now, or save it as a PDF file?','اطبع الإيصال الآن، أو احفظه كملف PDF؟')}</p>
        <div className="done-actions">
          <button className="primary" onClick={()=>{const x=afterCreate;AfterCreate(null);openDoc(x);PendingAction('print')}}><Printer size={16}/>{t('Print receipt','طباعة الإيصال')}</button>
          <button className="secondary" onClick={()=>{const x=afterCreate;AfterCreate(null);openDoc(x);PendingAction('pdf')}}><Download size={16}/>{t('Save PDF','حفظ PDF')}</button>
        </div>
        <button className="done-skip" onClick={()=>{const x=afterCreate;AfterCreate(null);openDoc(x)}}>{t('View invoice only','عرض الفاتورة فقط')}</button>
      </div>
    </div>}

    {toast&&<div className="toast"><CheckCircle2 size={17}/>{toast}</div>}
  </div>;
}

/* ------------------------------------------------------------------ *
 *  The printed document — mirrors the shop's carbon-copy order form
 * ------------------------------------------------------------------ */
function PaperDocument({inv,tab,settings,qr,money,ar,paper}){
  const t=(en,arText)=>ar?arText:en;
  const cur=inv.currency&&CURRENCIES[inv.currency]?inv.currency:(settings.currency&&CURRENCIES[settings.currency]?settings.currency:'AED');
  const rate=CURRENCIES[cur].rate;
  const mm=measurementMap(inv);
  const ex=extrasMap(inv);
  const hasMeasure=DIMENSIONS.some(([k])=>String(mm[k]||'').trim());
  const designs=DESIGN_GROUPS.filter(g=>String(mm[g.field]||'').trim());
  const hasExtras=EXTRAS.filter(x=>ex[x.key]);
  const subtotal=Number(inv.total||0)-Number(inv.vat||0);
  const balance=Math.max(0,Number(inv.total||0)-Number(inv.paid||0));
  const isInvoice=tab==='invoice';
  const garment=GARMENTS.find(g=>g.value===inv.garment);
  const paperClass='paper '+(paper==='A4'?'paper--a4':paper==='T80'?'paper--thermal':'paper--a5');
  const statusText=inv.status==='Ready for pickup'?t('Ready for pickup','جاهز للاستلام'):inv.status==='Completed'?t('Completed','مكتمل'):t('In progress','قيد التنفيذ');

  return <div className={paperClass} id="paper-node" dir={ar?'rtl':'ltr'}>
    <header className="paper-head">
      <div className="paper-brand">
        <div className="paper-logo"><Scissors size={16}/></div>
        <div><b>{settings.sellerName||'Your Tailoring Studio'}</b>
          <span>{settings.city||'Dubai'}{settings.vatNo?` · ${settings.vatNo}`:''}</span></div>
      </div>
      <div className="paper-title">
        <b>{isInvoice?t('SIMPLIFIED TAX INVOICE','فاتورة ضريبية مبسطة'):t('WORK ORDER · RECEIPT','أمر تشغيل / إيصال')}</b>
        <span>{isInvoice?t('ISSUED ELECTRONICALLY','SIMPLIFIED TAX INVOICE'):t('FIRST COPY · NO QR','WORK ORDER · RECEIPT')}</span>
      </div>
      <div className="paper-no">
        <small>{isInvoice?t('INVOICE NO.','رقم الفاتورة'):t('ORDER NO.','رقم الأمر')}</small>
        <b>{shortNo(inv.id)}</b>
        <span>{inv.id}</span>
      </div>
    </header>

    <div className="paper-meta">
      <span><small>{t('DATE','التاريخ / DATE')}</small><b dir="ltr">{inv.date}</b></span>
      <span><small>{t('DELIVERY','التسليم / DELIVERY')}</small><b dir="ltr">{inv.delivery&&inv.delivery!=='—'?prettyDelivery(inv.delivery):'—'}</b></span>
      <span><small>{t('STATUS','الحالة / STATUS')}</small><b>{statusText}</b></span>
      <span><small>{t('PAYMENT','الدفع / PAYMENT')}</small><b>{inv.payment||'Cash'}</b></span>
      <span><small>{t('CURRENCY','العملة / CURRENCY')}</small><b>{cur} · {rate}% VAT</b></span>
    </div>

    <div className="paper-fields">
      <div className="paper-field wide"><small>{t('CUSTOMER / MOBILE','العميل / جوال — CUSTOMER / MOBILE')}</small><b>{inv.name}</b><span>{inv.phone}{inv.email?` · ${inv.email}`:''}</span></div>
      <div className="paper-field"><small>{t('FABRIC','نوع القماش — FABRIC')}</small><b>{inv.item}</b></div>
      <div className="paper-field"><small>{t('GARMENT','نوع الثوب — GARMENT')}</small><b>{garment?(ar?garment.ar:garment.en):inv.garment}{inv.quantity>1?` · ${inv.quantity} ${t('pcs','قطعة')}`:''}</b></div>
    </div>

    {hasExtras.length>0&&<div className="paper-extras">
      <small>{t('EXTRAS','الملحقات / EXTRAS')}</small>
      <div>{hasExtras.map(x=><span key={x.key} className="paper-chip">{ar?`${x.ar} · ${x.en}`:x.en}</span>)}</div>
    </div>}

    {hasMeasure&&<div className="paper-section">
      <div className="paper-section-title"><b>{t('MEASUREMENTS','المقاسات')}</b><span>BODY MEASUREMENTS · cm</span></div>
      <div className="paper-measures">
        {DIMENSIONS.filter(([k])=>String(mm[k]||'').trim()).map(([k,en,arL])=>
          <div className="paper-measure" key={k}><small>{ar?`${arL} / ${en}`:en}</small><b>{mm[k]}<i>cm</i></b></div>)}
      </div>
    </div>}

    <div className="paper-small-cells">
      {SMALL_MEASURES.map(([k,en,arL])=>
        <div key={k} className={String(mm[k]||'').trim()?'':'empty'}><small>{ar?arL:en}</small><b>{String(mm[k]||'').trim()?<span dir="ltr">{mm[k]} cm</span>:'—'}</b></div>)}
    </div>

    {designs.length>0&&<div className="paper-section">
      <div className="paper-section-title"><b>{t('DESIGN DETAILS','تفاصيل التصميم')}</b><span>{t('SELECTED OPTIONS','DESIGN DETAILS')}</span></div>
      <div className="paper-designs">
        {designs.map(g=><div className="paper-design" key={g.kind}>
          <TailorSymbol kind={g.kind} variant={mm[g.field]}/>
          <span><small>{ar?(g.title.split(' / ')[1]||g.title):g.title.split(' / ')[0]}</small><b>{mm[g.field]}</b></span>
        </div>)}
        {THOBE.includes(inv.garment)&&<div className="paper-design"><TailorSymbol kind="cut" variant={inv.garment}/><span><small>{t('GARMENT STYLE','نوع الثوب')}</small><b>{garment?(ar?garment.ar:garment.en):inv.garment}</b></span></div>}
      </div>
    </div>}

    <div className="paper-totals">
      <div><span>{t('SUBTOTAL','المجموع قبل الضريبة / SUBTOTAL')}</span><b>{money(subtotal,cur)}</b></div>
      <div><span>{t(`VAT ${rate}%`,`ضريبة القيمة المضافة ${rate}% / VAT`)}</span><b>{money(inv.vat||0,cur)}</b></div>
      <div className="grand"><span>{t('TOTAL','الإجمالي / TOTAL')}</span><b>{money(inv.total,cur)}</b></div>
      <div><span>{t(`PAID · ${inv.payment||'Cash'}`,`المدفوع / PAID · ${inv.payment||'Cash'}`)}</span><b>{money(inv.paid,cur)}</b></div>
      {balance>0&&<div className="due"><span>{t('BALANCE DUE','المتبقي / BALANCE DUE')}</span><b>{money(balance,cur)}</b></div>}
    </div>

    <div className="paper-sign-row">
      <div><small>{t('CUSTOMER SIGNATURE','توقيع العميل / CUSTOMER SIGNATURE')}</small></div>
      <div><small>{t('RECEIVED BY','استلمت بواسطة / RECEIVED BY')}</small></div>
      <div><small>{t('NOTES','ملاحظات / NOTES')}</small><span>{inv.notes||'—'}</span></div>
    </div>

    <footer className="paper-foot">
      {isInvoice?<>
        {qr?<div className="paper-qr">
            <img src={qr} alt="Invoice QR"/>
            <div><b>{t('INVOICE QR','رمز الفاتورة')}</b></div>
          </div>
          :<div className="qr-placeholder"><b>QR</b><span>{t('Appears after finalization','يظهر بعد اعتماد الفاتورة')}<br/><small>{t('Finalize to stamp the QR code','اعتمد الفاتورة لختم رمز QR')}</small></span></div>}
        <p className="paper-legal">{t('Simplified tax invoice issued electronically. The QR code carries the five fields (seller name, VAT number, ISO-8601 timestamp, invoice total and VAT total) in Base64 TLV format per ZATCA phase-one guidance — this is not an official certification by the tax authority.',
        'فاتورة ضريبية مبسطة صادرة إلكترونياً. رمز QR يحمل الحقول الخمسة (اسم البائع، الرقم الضريبي، الطابع الزمني، الإجمالي، الضريبة) بصيغة Base64 TLV وفق إرشادات المرحلة الأولى لدى ZATCA — لا يمثل اعتماداً رسمياً من الهيئة.')}</p>
      </>:<>
        <div className="paper-thanks"><b>{t('Thank you for your business','شكراً لتعاملكم معنا')}</b><span>{t('THIS IS NOT A TAX INVOICE','THANK YOU · THIS IS NOT A TAX INVOICE')}</span></div>
        <p className="paper-legal">{t('First copy — work order receipt without QR. Upon finalization a simplified tax invoice with QR is printed at the bottom of the page.',
        'نسخة أولى — إيصال تشغيل بدون رمز QR. عند الاعتماد تُطبع فاتورة ضريبية مبسطة مع رمز QR أسفل الصفحة.')}</p>
      </>}
    </footer>
  </div>;
}

createRoot(document.getElementById('root')).render(<App/>);
