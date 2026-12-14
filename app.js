(() => {
  'use strict';
  const DATA = window.OPTIONS_QUANTLAB_DATA || {chapters:[],appendices:[],glossary:[],notebooks:[]};
  const $ = (s, r=document) => r.querySelector(s);
  const $$ = (s, r=document) => [...r.querySelectorAll(s)];
  const esc = (v='') => String(v).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt = (n, d=2) => Number(n).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
  const signed = (n, d=2) => `${n>=0?'+':''}${fmt(n,d)}`;
  const completeKey='options-quantlab-completed-v1';
  const prefsKey='options-quantlab-prefs-v1';
  const storageGet=(key,fallback)=>{try{const v=localStorage.getItem(key);return v===null?fallback:JSON.parse(v);}catch(_){return fallback;}};
  const storageSet=(key,value)=>{try{localStorage.setItem(key,JSON.stringify(value));}catch(_){/* storage may be disabled in private/file contexts */}};
  let completed = new Set(storageGet(completeKey,[]));
  let prefs = storageGet(prefsKey,{});
  let currentChapter = 1;
  let currentView = 'academy';
  let activeAsset = prefs.asset || 'GC';
  let activeSide = 'roadmap';
  let activeLab = 'payoff';
  let glossaryFilter = '';
  let chapterFilter = '';

  const assetDefaults = {
    GC:{name:'Gold COMEX',label:'GC',f0:3663,settle:3725,strike:3705,premium:52.4,mult:100,step:25,min:3300,max:4050},
    NQ:{name:'E-mini Nasdaq-100',label:'NQ',f0:21000,settle:21125,strike:21100,premium:88,mult:20,step:50,min:19000,max:23200}
  };
  const appendicesTitle='TÀI LIỆU BỔ SUNG';
  const chapterById=id=>DATA.chapters.find(c=>c.id===id)||DATA.chapters[0];

  function savePrefs(){ storageSet(prefsKey,{...prefs,asset:activeAsset}); }
  function updateProgress(){
    const count=completed.size; const pct=Math.round(count/33*100);
    $('#progressPct').textContent=pct+'%'; $('#progressBar').style.width=pct+'%';
    $('#completedCount').textContent=`${count} / 33 bài hoàn thành`;
    $('#mobileProgress').textContent=pct+'%';
  }
  function renderChapterNav(){
    const target=$('#chapterNav');
    const filtered=DATA.chapters.filter(c=>`${c.number} ${c.title} ${c.subtitle}`.toLowerCase().includes(chapterFilter));
    const groups=[['NỀN TẢNG · CHƯƠNG 01–20',filtered.filter(c=>c.id<=20)],['VOLATILITY SURFACE · CHƯƠNG 21–30',filtered.filter(c=>c.id>=21&&c.id<=30)],['RESEARCH & STRATEGIES · CHƯƠNG 31–33',filtered.filter(c=>c.id>=31)]];
    target.innerHTML=groups.map(([label,items])=>items.length?`<div class="chapter-group-label">${label}</div>${items.map(c=>`<button class="chapter-link ${c.id===currentChapter?'active':''}" data-chapter="${c.id}"><span class="chapter-number">${c.number}</span><span class="chapter-title">${esc(c.title)}</span>${completed.has(c.id)?'<span class="done-mark">✓</span>':''}</button>`).join('')}`:'').join('') || '<div class="empty-toc">Không tìm thấy chương phù hợp.</div>';
    $$('.chapter-link',target).forEach(b=>b.addEventListener('click',()=>selectChapter(Number(b.dataset.chapter))));
    const extras=$('#appendixNav');
    extras.innerHTML=`<div class="chapter-group-label">${appendicesTitle}</div>${DATA.appendices.map((a,i)=>`<a class="appendix-link" href="${esc(a.file)}" target="_blank" rel="noopener">↗ ${esc(a.title)}</a>`).join('')}`;
  }
  function setSideMode(mode){
    activeSide=mode;
    $$('.side-tab').forEach(b=>b.classList.toggle('active',b.dataset.side===mode));
    $('#roadmapPane').classList.toggle('active',mode==='roadmap');
    $('#tocPane').classList.toggle('active',mode==='toc');
  }
  function renderTOC(){
    const headings=$$('.paper-content h2, .paper-content h3');
    const nav=$('#tocNav');
    const items=headings.filter(h=>h.dataset.toc!=='false');
    if(!items.length){nav.innerHTML='<div class="empty-toc">Bài này chưa có mục lục trích xuất.</div>';return;}
    nav.innerHTML=items.map(h=>`<button class="toc-link" data-target="${h.id}">${esc(h.textContent)}</button>`).join('');
    $$('.toc-link',nav).forEach(b=>b.addEventListener('click',()=>{
      const el=document.getElementById(b.dataset.target); if(el) el.scrollIntoView({behavior:'smooth',block:'start'});
      $$('.toc-link',nav).forEach(x=>x.classList.toggle('active',x===b));
      if(window.innerWidth<=800) setSideMode('toc');
    }));
  }
  // Formula renderer v0.4: separate prose from equations and normalize calculus notation.
  // MathJax is bundled locally, so all equations render offline.
  function splitFormulaParts(raw){
    return String(raw||'').replace(/\s+/g,' ').trim()
      .split(/;\s+|(?<=[.!?])\s+(?=[\p{Lu}0-9])/u)
      .map(x=>x.trim()).filter(Boolean);
  }
  function texEscapeText(s){
    return String(s).replace(/\\/g,'\\textbackslash{}').replace(/([{}%&#_$])/g,'\\$1');
  }
  function mathTokenize(source){
    let x=String(source||'').trim();
    // Protect semantic labels before translating symbols and operators.
    x=x.replace(/P\/L/g,'@@PL@@')
       .replace(/σsvi/gi,'\\sigma_{\\mathrm{svi}}')
       .replace(/\bF0T\b/g,'F_{0,T}')
       .replace(/e⁻ʳᵀ/g,'e^{-rT}')
       .replace(/d₁/g,'d_1').replace(/d₂/g,'d_2');

    // Parse balanced root delimiters so nested expressions such as √((k-m)^2+σ_svi^2)
    // remain one radical instead of a small root symbol followed by unrelated text.
    const rootize = input => {
      let out='';
      for(let i=0;i<input.length;i++){
        if(input[i]!=='√'){out+=input[i];continue;}
        let j=i+1; while(j<input.length && /\s/.test(input[j]))j++;
        const open=input[j], close=open==='('?')':(open==='['?']':null);
        if(close){
          let depth=1,k=j+1;
          for(;k<input.length && depth>0;k++){
            if(input[k]===open)depth++;
            else if(input[k]===close)depth--;
          }
          if(depth===0){out+='\\sqrt{'+input.slice(j+1,k-1)+'}';i=k-1;continue;}
        }
        const m=input.slice(j).match(/^[A-Za-z0-9_.]+/);
        if(m){out+='\\sqrt{'+m[0]+'}';i=j+m[0].length-1;}else out+='√';
      }
      return out;
    };
    x=rootize(x);
    // Protect prime marks until fraction normalization has completed.
    x=x.replace(/([A-Za-z]+)″/g,'$1@@DPRIME@@').replace(/([A-Za-z]+)′/g,'$1@@PRIME@@');

    // Derivatives written in Unicode in the source curriculum.
    // Apply higher-order and model-specific forms before the simpler first derivatives.
    x=x.replace(/∂²C\s*\/\s*∂K²/g,'\\frac{\\partial^2 C}{\\partial K^2}')
       .replace(/∂C\s*\/\s*∂K/g,'\\frac{\\partial C}{\\partial K}')
       .replace(/∂tθt/g,'\\frac{\\partial \\theta_t}{\\partial t}')
       .replace(/∂θ(?=\s*\[)/g,'\\partial_\\theta ')
       .replace(/∂²V\s*\/\s*\(∂S∂σ\)/g,'\\frac{\\partial^2 V}{\\partial S\\,\\partial \\sigma}')
       .replace(/∂²V\s*\/\s*∂S²/g,'\\frac{\\partial^2 V}{\\partial S^2}')
       .replace(/∂²V\s*\/\s*∂σ²/g,'\\frac{\\partial^2 V}{\\partial \\sigma^2}')
       .replace(/∂V\s*\/\s*∂S/g,'\\frac{\\partial V}{\\partial S}')
       .replace(/∂V\s*\/\s*∂σ/g,'\\frac{\\partial V}{\\partial \\sigma}')
       .replace(/∂V\s*\/\s*∂t/g,'\\frac{\\partial V}{\\partial t}')
       .replace(/∂Delta\s*\/\s*∂t/g,'\\frac{\\partial \\Delta}{\\partial t}')
       .replace(/∂Gamma\s*\/\s*∂S/g,'\\frac{\\partial \\Gamma}{\\partial S}');

    const greek={
      'α':'\\alpha','β':'\\beta','γ':'\\gamma','δ':'\\delta','Δ':'\\Delta',
      'ε':'\\epsilon','ζ':'\\zeta','η':'\\eta','θ':'\\theta','Θ':'\\Theta',
      'κ':'\\kappa','λ':'\\lambda','μ':'\\mu','ν':'\\nu','ξ':'\\xi',
      'π':'\\pi','ρ':'\\rho','σ':'\\sigma','τ':'\\tau','φ':'\\phi',
      'ψ':'\\psi','ω':'\\omega','Γ':'\\Gamma','Σ':'\\sum','Ω':'\\Omega',
      '∂':'\\partial','∞':'\\infty','∀':'\\forall','∃':'\\exists'
    };
    x=x.replace(/[αβγδεζηθΘκλμνξπρστφψωΔΓΣΩ∂∞∀∃]/g,ch=>greek[ch]||ch);

    // Named Greek variables and standard option sensitivities.
    x=x.replace(/(?<!\\)\bDelta\b/g,'\\Delta')
       .replace(/(?<!\\)\bGamma\b/g,'\\Gamma')
       .replace(/(?<!\\)\bTheta\b/g,'\\Theta')
       .replace(/\b(Vega|Volga|Vanna|Charm|Speed|Zomma|Color)\b/g,'\\mathrm{$1}')
       .replace(/\b(MAE|RMSE|QLIKE)\b/g,'\\operatorname{$1}')
       .replace(/\bVar\s*(?=\()/g,'\\operatorname{Var}')
       .replace(/\bSD\s*(?=\()/g,'\\operatorname{SD}')
       .replace(/\bmean\s*(?=\()/g,'\\operatorname{mean}')
       .replace(/\bcorr\s*(?=\()/g,'\\operatorname{corr}');

    // Mathematical operators and roots. The square-bracket root case is important for SVI/SSVI.
    x=x.replace(/−/g,'-').replace(/½/g,'\\frac{1}{2}').replace(/¼/g,'\\frac{1}{4}')
       .replace(/×/g,'\\times ').replace(/·/g,'\\cdot ')
       .replace(/≤/g,'\\leq ').replace(/≥/g,'\\geq ').replace(/≈/g,'\\approx ')
       .replace(/≠/g,'\\ne ').replace(/∝/g,'\\propto ').replace(/→/g,'\\to ')
       .replace(/∈/g,'\\in ')


    // Functions and common compact notation.
    x=x.replace(/\bmax\s*\(([^()]*)\)/g,'\\max\\left($1\\right)')
       .replace(/\bmin\s*\(([^()]*)\)/g,'\\min\\left($1\\right)')
       .replace(/\bln\s*\(([^()]*)\)/g,'\\ln\\left($1\\right)')
       .replace(/\blog\s*\(([^()]*)\)/g,'\\log\\left($1\\right)')
       .replace(/\bsqrt\s*\(([^()]*)\)/g,'\\sqrt{$1}')
       .replace(/\bexp\s*\(([^()]*)\)/g,'\\exp\\left($1\\right)')
       .replace(/\bd([12])\b/g,'d_{$1}')
       .replace(/\b([SPKTdW])([0-9]+)\b/g,'$1_{$2}')
       .replace(/\b([A-Za-z])_([A-Za-z0-9]+)\b/g,'$1_{$2}')
       .replace(/([A-Za-z0-9])\^\(([^()]*)\)/g,'$1^{$2}')
       .replace(/([A-Za-z])\^([0-9]+)/g,'$1^{$2}')
       .replace(/²/g,'^{2}').replace(/³/g,'^{3}')
       .replace(/₀/g,'_{0}').replace(/₁/g,'_{1}').replace(/₂/g,'_{2}')
       .replace(/₃/g,'_{3}').replace(/₄/g,'_{4}').replace(/₅/g,'_{5}')
       .replace(/₆/g,'_{6}').replace(/₇/g,'_{7}').replace(/₈/g,'_{8}').replace(/₉/g,'_{9}')
       .replace(/(\\(?:alpha|beta|gamma|delta|Delta|epsilon|theta|Theta|kappa|lambda|mu|nu|xi|rho|sigma|tau|phi|psi|omega|Gamma|Sigma|Omega))_([A-Za-z0-9]+)/g,'$1_{$2}')
       .replace(/\bP_\{?([0-9t]+)\}?\s*\/\s*P_\{?([0-9t-]+)\}?/g,'\\frac{P_{$1}}{P_{$2}}')
       .replace(/\[\(([^\]]+)\)\/([^\]]+)\]/g,'\\frac{($1)}{$2}')
       .replace(/(\[[^\]]+\])\s*\/\s*\(([^()]*)\)/g,'\\frac{$1}{$2}')
       .replace(/([A-Za-z0-9_{}@]+(?:\^\{[^}]+\})?)\s*\/\s*\(([^()]*)\)/g,'\\frac{$1}{$2}')
       .replace(/\b([A-Za-z0-9_{}@]+(?:\^\{[^}]+\})?)\s*\/\s*([A-Za-z0-9_{}@]+(?:\^\{[^}]+\})?)\b/g,'\\frac{$1}{$2}')
       .replace(/@@PL@@/g,'\\text{P/L}')
       .replace(/\s+/g,'\\, ');
    x=x.replace(/@@PRIME@@/g,'\\prime').replace(/@@DPRIME@@/g,'\\prime\\prime');
    return x;
  }
  function inlineMathHTML(raw){
    const s=String(raw||'');
    const re=/(?:[A-Za-zΔΓΘσρμ][A-Za-z0-9_{}]*(?:\s*(?:=|≈|≤|≥|<|>)\s*[A-Za-z0-9_{}.+−\-]+)|\b(?:S_T|S_0|F_t|P_t|d1|d2|IV|RV)\b)/g;
    let out='', last=0, m;
    while((m=re.exec(s))){out+=esc(s.slice(last,m.index))+`\\(${mathTokenize(m[0])}\\)`;last=re.lastIndex;}
    return out+esc(s.slice(last));
  }
  function noteHTML(s){return `<p class="formula-note">${inlineMathHTML(s)}</p>`;}
  function isProseLead(s){return /^(?:Gọi|Khi|Nếu|Giả sử|Trong|Với|Đối với|Mô hình|Ví dụ|Đây|Sau đó|Tính|Giữ|Tăng|Giảm|Cần|Phải|Kết quả|Một|Nhiều|Trên|Ở|Từ|Theo|Lưu ý|Điều kiện|Bởi vì|Chọn|Cho|Đặt|Tại|Đối chiếu|Kiểm tra|Xấp xỉ|Nguyên tắc|Công thức|Bước|Người học|Để|Khi đó)\b/i.test(s.trim());}
  function equationHTML(segment){
    const s=String(segment||'').replace(/[.]$/,'').trim();
    const op=s.match(/(≈|=|≤|≥|<|>)/);
    if(!op) return noteHTML(s);
    let left=s.slice(0,op.index).trim(), right=s.slice(op.index+op[0].length).trim(), context='';
    // Text before a colon is a label/lead, not part of the mathematical expression.
    const colon=left.lastIndexOf(':');
    if(colon>=0){context=left.slice(0,colon).trim();left=left.slice(colon+1).trim();}
    const lead=left.match(/\b(?:có|là|gồm|theo|bằng|thỏa|được tính bằng)\s+(.+)$/i);
    if(lead && (isProseLead(left) || left.split(/\s+/).length>4)){
      context=(context?context+' ':'')+left.slice(0,lead.index).trim();left=lead[1].trim();
    }
    // If the left-hand side is a sentence rather than a symbol/label, keep the whole item readable prose.
    if(isProseLead(left) || left.split(/\s+/).length>7 || right.split(/\s+/).length>26) return noteHTML(s);

    // Do not feed Vietnamese explanatory clauses to TeX. Keep them as a note below the equation.
    let trailing='';
    const tail=right.match(/,\s*((?:khi|nếu|với|theo|được|là|và|trong|nghĩa là|do đó|cần|phải|nên|tức|bởi vì|để)\b.*)$/i);
    if(tail){trailing=tail[1];right=right.slice(0,tail.index).trim();}
    const englishNote=right.match(/\s+\(([^()]*(?:assumption|convention|distribution|simplified|common form)[^()]*)\)$/i);
    if(englishNote){trailing=englishNote[1];right=right.slice(0,englishNote.index).trim();}
    if(!right) return noteHTML(s);

    const isTextLabel=/^[\p{L}\p{M}\s()/'-]+$/u.test(left);
    const lhsTex=isTextLabel?`\\text{${texEscapeText(left)}}`:mathTokenize(left);
    const eq=`\\[${lhsTex} ${op[0]} ${mathTokenize(right)}\\]`;
    return `${context?`<div class="formula-context">${esc(context)}</div>`:''}<div class="formula-equation">${eq}</div>${trailing?noteHTML(trailing):''}`;
  }
  function formulaHTML(raw,cls='formula-box',chapter=currentChapter,index=-1){
    // The payoff identities in Chapter 02 are deliberately laid out as paired equations.
    // This avoids treating explanatory fragments from PDF text extraction as equations.
    const ch2={
      3:{label:'LONG CALL PAYOFF',note:'S_T là giá underlying khi đáo hạn; K là strike.',tex:String.raw`\text{Payoff}_{call}=\max(S_T-K,0)`},
      4:{label:'LONG PUT PAYOFF',note:'Put payoff tăng khi underlying giảm xuống dưới strike.',tex:String.raw`\text{Payoff}_{put}=\max(K-S_T,0)`},
      7:{label:'LONG OPTION — P/L & BREAK-EVEN',tex:String.raw`\begin{aligned}\text{Long call P/L} &= \max(S_T-K,0)-c\\[4pt]S_{BE,call} &= K+c\\[4pt]\text{Long put P/L} &= \max(K-S_T,0)-p\\[4pt]S_{BE,put} &= K-p\end{aligned}`},
      14:{label:'LONG CALL',tex:String.raw`\begin{aligned}\text{Payoff} &= \max(S_T-K,0)\\[4pt]\text{P/L} &= \max(S_T-K,0)-c\end{aligned}`},
      15:{label:'LONG PUT',tex:String.raw`\begin{aligned}\text{Payoff} &= \max(K-S_T,0)\\[4pt]\text{P/L} &= \max(K-S_T,0)-p\end{aligned}`},
      16:{label:'SHORT OPTIONS',tex:String.raw`\begin{aligned}\text{Short Call P/L} &= c-\max(S_T-K,0)\\[4pt]\text{Short Put P/L} &= p-\max(K-S_T,0)\end{aligned}`},
      17:{label:'BREAK-EVEN AT EXPIRY',tex:String.raw`\begin{aligned}S_{BE,\,call} &= K+c\\[4pt]S_{BE,\,put} &= K-p\end{aligned}`},
      19:{label:'NUMERICAL EXAMPLE',note:'Giả sử K = 100, call premium c = 4 và put premium p = 3. Bỏ qua phí và chi phí giao dịch.',tex:String.raw`\begin{aligned}S_T=110:\quad &\text{Long call P/L}=+6,\quad \text{Long put P/L}=-3\\[4pt]S_T=95:\quad &\text{Long call P/L}=-4,\quad \text{Long put P/L}=+2\end{aligned}`},
      20:{skip:true},
      21:{skip:true}
    };
    if(chapter===2 && ch2[index]){
      const item=ch2[index]; if(item.skip) return '';
      return `<div class="${cls} formula-polished"><div class="formula-caption">CÔNG THỨC / QUAN HỆ ĐỊNH LƯỢNG</div><div class="formula-context">${item.label}</div>${item.note?noteHTML(item.note):''}<div class="formula-equation">\\[${item.tex}\\]</div></div>`;
    }
    const parts=splitFormulaParts(raw);
    const inner=parts.map(part=>equationHTML(part)).join('');
    return `<div class="${cls}"><div class="formula-caption">CÔNG THỨC / QUAN HỆ ĐỊNH LƯỢNG</div>${inner}</div>`;
  }
  function typesetMath(root){
    if(!window.MathJax || !window.MathJax.startup) return;
    window.MathJax.startup.promise.then(()=>window.MathJax.typesetPromise(root?[root]:undefined)).catch(()=>{});
  }
  function blockHTML(block,i){
    const type=block.type||'paragraph', txt=esc(block.text||'');
    if(type==='skip') return '';
    if(type==='heading'){
      const isNum=/^\d{1,2}\.\s/.test(block.text||'');
      return isNum?`<h2 id="lesson-section-${i}">${txt}</h2>`:`<h3 id="lesson-section-${i}">${txt}</h3>`;
    }
    if(type==='bullet') return `<li>${txt}</li>`;
    if(type==='formula') return formulaHTML(block.text||'','formula-box',currentChapter,i);
    if(type==='paragraph' && currentChapter===2 && i===5) return `<p>${esc(String(block.text||'').replace(/^thấp hơn strike\.\s*/i,''))}</p>`;
    if(type==='paragraph' && currentChapter===2 && i===8) return `<p>${esc(String(block.text||'').replace(/^break-even K−p\.\s*/i,''))}</p>`;
    if(type==='paragraph' && currentChapter===2 && i===21) return '';
    return `<p>${txt}</p>`;
  }
  function renderBlocks(blocks){
    let html='', listOpen=false;
    (blocks||[]).forEach((b,i)=>{
      if(b.type==='bullet'){
        if(!listOpen){html+='<ul>';listOpen=true;}
        html+=blockHTML(b,i);
      }else{
        if(listOpen){html+='</ul>';listOpen=false;}
        html+=blockHTML(b,i);
      }
    });
    if(listOpen) html+='</ul>';
    return html;
  }
  function labTypeFor(ch){
    if([2,16,32].includes(ch)) return 'payoff';
    if([3,21,22].includes(ch)) return 'moneyness';
    if([4,7,12,15,29].includes(ch)) return 'greeks';
    if([11,24,25,26,27,28,30,31].includes(ch)) return 'surface';
    if([8,9,10,17,18,19,20,33].includes(ch)) return 'surface';
    return 'payoff';
  }
  function labTeaser(type){
    const labels={payoff:['PAYOFF & P/L LAB','Điều chỉnh giá đáo hạn, strike, premium và multiplier để xem P/L thay đổi trực tiếp.'],moneyness:['STRIKE & MONEYNESS LAB','Kéo giá underlying để theo dõi ITM / ATM / OTM và Delta theo strike.'],greeks:['OPTION PRICING & GREEKS LAB','Điều chỉnh volatility, thời gian và giá forward để quan sát premium và các Greeks.'],surface:['VOLATILITY SURFACE LAB','Thay đổi ATM IV, skew và curvature để quan sát bề mặt volatility giả lập.']};
    const [a,b]=labels[type];
    return `<div class="lab-teaser"><div><strong>${a}</strong><span>${b}</span></div><button data-open-lab="${type}">MỞ LAB RIÊNG ↗</button></div><div class="lab-shell lesson-lab-shell" id="lessonSimulation"></div>`;
  }
  function selectChapter(id){
    currentChapter=id; currentView='academy';
    renderChapterNav(); renderLesson(); showView('academy'); setSideMode('roadmap');
    closeMobileSidebar();
    window.scrollTo({top:0,behavior:'smooth'});
  }
  function renderLesson(){
    const c=chapterById(currentChapter); if(!c)return;
    const pct=c.id<=20?'NỀN TẢNG OPTIONS':(c.id<=30?'VOLATILITY SURFACE':'QUANT RESEARCH');
    const title=c.title;
    const type=labTypeFor(c.id);
    $('#academyView').innerHTML=`
      <div class="hero">
        <div class="eyebrow">DÒNG OPTION · ${pct} · BÀI ${c.number}</div>
        <h1>${esc(title)}</h1>
        <p>${esc(c.subtitle||'Options & Quant Finance — lý thuyết, công thức, ví dụ và thực hành định lượng.')}</p>
        <div class="hero-meta"><span class="meta-chip">CHƯƠNG ${c.number} / 33</span><span class="meta-chip">${esc(c.group)}</span><span class="meta-chip">${(c.blocks||[]).length} KHỐI NỘI DUNG</span></div>
      </div>
      <div class="lesson-toolbar"><a class="small-action" href="${esc(c.pdf)}" target="_blank" rel="noopener">↗ Xem PDF gốc</a><button id="lessonComplete" class="complete-btn ${completed.has(c.id)?'done':''}">${completed.has(c.id)?'✓ Đã hoàn thành':'✓ Đánh dấu hoàn thành'}</button></div>
      <article class="paper">
        <h2>1. Mục tiêu học tập</h2>
        ${c.objectives&&c.objectives.length?`<ol class="objective-list">${c.objectives.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`:'<p>Đọc mục tiêu học tập trong tài liệu gốc để xác định kiến thức và kỹ năng của chương.</p>'}
        <div class="source-note">Nội dung bên dưới được trích xuất từ PDF gốc trong bộ Options & Quant Finance. Một số bảng, hình hoặc công thức trình bày đặc biệt có thể xem nguyên bản trong PDF.</div>
        <div class="paper-content">${renderBlocks(c.blocks)}</div>
        ${labTeaser(type)}
        <div class="source-note">Ví dụ số và công cụ tương tác trong QuantLab là mô phỏng học tập. Kiểm tra specification, multiplier, settlement, timestamp và market convention trước khi sử dụng dữ liệu thực.</div>
      </article>`;
    $('#lessonComplete').addEventListener('click',()=>{
      if(completed.has(c.id)) completed.delete(c.id); else completed.add(c.id);
      storageSet(completeKey,[...completed]); updateProgress(); renderChapterNav(); renderLesson();
    });
    $$('[data-open-lab]').forEach(b=>b.addEventListener('click',()=>{openLabs(b.dataset.openLab);}));
    const lessonSim=$('#lessonSimulation');
    if(lessonSim){
      if(type==='payoff')renderPayoffLab(lessonSim);
      else if(type==='moneyness')renderMoneynessLab(lessonSim);
      else if(type==='greeks')renderGreeksLab(lessonSim);
      else renderSurfaceLab(lessonSim);
    }
    const headings=$$('.paper-content h2, .paper-content h3');
    headings.forEach((h,i)=>{if(!h.id)h.id=`lesson-section-auto-${i}`;});
    renderTOC();
    typesetMath($('#academyView'));
  }
  function showView(name){
    currentView=name;
    const ids={academy:'academyView',labs:'labsView',glossary:'glossaryView',notebooks:'notebooksView'};
    Object.entries(ids).forEach(([key,id])=>$('#'+id).classList.toggle('active',key===name));
    $$('.main-tab').forEach(b=>b.classList.toggle('active',b.dataset.view===name));
    $('#topContext').textContent=name.toUpperCase();
    window.scrollTo({top:0,behavior:'smooth'});
    if(name==='academy' && [11,24,25,26,27,28,30,31,8,9,10,17,18,19,20,33].includes(currentChapter)) requestAnimationFrame(()=>{const el=$('#lessonSimulation');if(el){renderSurfaceLab(el);typesetMath(el);}});
  }
  function openLabs(type){
    activeLab=type||'payoff'; renderLabs(); showView('labs');
    if(activeLab==='surface') requestAnimationFrame(()=>{const el=$('#globalSurface');if(el){renderSurfaceLab(el);typesetMath(el);}});
  }

  // ---------- Math helpers used by all live simulators ----------
  function normPDF(x){return Math.exp(-0.5*x*x)/Math.sqrt(2*Math.PI);}
  function normCDF(x){
    const sign=x<0?-1:1; x=Math.abs(x); const t=1/(1+0.2316419*x);
    const d=0.3989423*Math.exp(-x*x/2);
    const p=1-d*t*(0.3193815+t*(-0.3565638+t*(1.781478+t*(-1.821256+t*1.330274))));
    return sign===1?p:1-p;
  }
  function black76(F,K,sigma,T,r=0.04,type='call'){
    if(T<=0)return type==='call'?Math.max(F-K,0):Math.max(K-F,0);
    sigma=Math.max(0.0001,sigma); const vol=sigma*Math.sqrt(T);
    const d1=(Math.log(F/K)+0.5*sigma*sigma*T)/vol, d2=d1-vol, disc=Math.exp(-r*T);
    return type==='call'?disc*(F*normCDF(d1)-K*normCDF(d2)):disc*(K*normCDF(-d2)-F*normCDF(-d1));
  }
  function blackGreeks(F,K,sigma,T,r=0.04,type='call'){
    sigma=Math.max(.0001,sigma); T=Math.max(T,1/3650);
    const root=Math.sqrt(T), vol=sigma*root, d1=(Math.log(F/K)+.5*sigma*sigma*T)/vol, d2=d1-vol, disc=Math.exp(-r*T);
    const delta=type==='call'?disc*normCDF(d1):disc*(normCDF(d1)-1);
    const gamma=disc*normPDF(d1)/(F*vol);
    const vega=disc*F*normPDF(d1)*root;
    const price=black76(F,K,sigma,T,r,type);
    const shorter=Math.max(0,T-1/365);
    const thetaDay=black76(F,K,sigma,shorter,r,type)-price;
    return {price,delta,gamma,vega,thetaDay,d1,d2};
  }
  function simHeader(tag,title,desc,formula){
    return `<span class="lab-badge">${tag}</span><h3 class="lab-title">${title}</h3><p class="lab-desc">${desc}</p>${formula?formulaHTML(formula,'formula-strip formula-compact'):''}`;
  }
  function controlRange(id,label,min,max,step,value,suffix='',digits=2){
    return `<div class="control"><label for="${id}"><span>${label}</span><b id="${id}Val">${fmt(value,digits)}${suffix}</b></label><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}"></div>`;
  }
  function metric(label,id){return `<div class="metric"><span>${label}</span><b id="${id}">—</b></div>`;}

  // ---------- Payoff / P&L simulator ----------
  function renderPayoffLab(root){
    const a=assetDefaults[activeAsset];
    root.innerHTML=`${simHeader('MÔ PHỎNG 01','Future vs Long Option: đường thẳng và đường gãy khúc','Thay đổi giá tại đáo hạn để so sánh P/L tuyến tính của future với payoff phi tuyến của option. Tất cả số liệu bên dưới là giả định.', 'P/L Future = (S − F₀) × multiplier  |  Long Call = [max(S − K, 0) − premium] × multiplier')}
      <div class="lab-controls">
        <div class="control"><label for="payAsset"><span>Sản phẩm</span><b>${activeAsset}</b></label><select id="payAsset"><option value="GC" ${activeAsset==='GC'?'selected':''}>GC · Gold</option><option value="NQ" ${activeAsset==='NQ'?'selected':''}>NQ · Nasdaq-100</option></select></div>
        <div class="control"><label for="paySide"><span>Vị thế option</span><b>POSITION</b></label><select id="paySide"><option value="long-call">Long Call</option><option value="long-put">Long Put</option><option value="short-call">Short Call</option><option value="short-put">Short Put</option></select></div>
        <div class="control"><label for="payF0"><span>Giá vào Future (F₀)</span><b id="payF0Val">${fmt(a.f0,2)}</b></label><input id="payF0" type="number" value="${a.f0}" step="1"></div>
        <div class="control"><label for="payStrike"><span>Strike (K)</span><b id="payStrikeVal">${fmt(a.strike,2)}</b></label><input id="payStrike" type="number" value="${a.strike}" step="1"></div>
        <div class="control"><label for="payPremium"><span>Premium</span><b id="payPremiumVal">${fmt(a.premium,2)}</b></label><input id="payPremium" type="number" value="${a.premium}" step="0.1" min="0"></div>
        <div class="control"><label for="payQty"><span>Số hợp đồng</span><b id="payQtyVal">1</b></label><input id="payQty" type="number" value="1" min="1" max="100" step="1"></div>
        ${controlRange('paySpot','Giá tại đáo hạn',a.min,a.max,1,a.settle,'',2)}
        <div class="control"><label><span>Contract multiplier</span><b id="payMult">${a.mult}</b></label><div class="formula-strip" style="margin:0;padding:9px">${a.label} · ${a.mult} USD / point</div></div>
      </div>
      <svg id="payoffSvg" class="sim-chart" viewBox="0 0 1000 360" role="img" aria-label="Biểu đồ P/L Future và Option"></svg>
      <div class="chart-legend"><span><i class="legend-line" style="background:#256da9"></i>Long Future</span><span><i class="legend-line" style="background:#39a6ce"></i>Option P/L</span><span><i class="legend-line" style="background:#111"></i>Giá đáo hạn hiện tại</span><span><i class="legend-line" style="background:#7d8790;border-top:1px dashed"></i>Strike / Break-even</span></div>
      <div class="metrics">${metric('Lãi / lỗ Future','payFuturePnl')}${metric('Lãi / lỗ Option','payOptionPnl')}${metric('Strike / Break-even','payBreakEven')}${metric('Premium × multiplier × qty','payCapital')}</div>
      <div class="sim-foot">Giá trị hợp đồng = giá yết × multiplier × số hợp đồng. P/L của option là payoff tại đáo hạn trừ premium (hoặc cộng premium đối với vị thế short); chưa tính phí, bid-ask, margin và các điều khoản settlement.</div>`;
    const get=id=>$('#'+id,root);
    const update=()=>{
      const asset=get('payAsset').value, d=assetDefaults[asset], F0=Number(get('payF0').value)||d.f0, K=Number(get('payStrike').value)||d.strike, prem=Math.max(0,Number(get('payPremium').value)||0), qty=Math.max(1,Number(get('payQty').value)||1), S=Number(get('paySpot').value), side=get('paySide').value;
      get('payF0Val').textContent=fmt(F0,2);get('payStrikeVal').textContent=fmt(K,2);get('payPremiumVal').textContent=fmt(prem,2);get('payQtyVal').textContent=qty;get('paySpotVal').textContent=fmt(S,2);get('payMult').textContent=d.mult;
      const mult=d.mult*qty;
      const intrinsic=(side.includes('call')?Math.max(S-K,0):Math.max(K-S,0));
      const optionPnl=(side.startsWith('short')?prem-intrinsic:intrinsic-prem)*mult;
      const futurePnl=(S-F0)*mult;
      const be=side.includes('call')?(side.startsWith('short')?K+prem:K+prem):(side.startsWith('short')?K-prem:K-prem);
      get('payFuturePnl').textContent=signed(futurePnl,0)+' USD';get('payFuturePnl').className=futurePnl>=0?'positive':'';
      get('payOptionPnl').textContent=signed(optionPnl,0)+' USD';get('payOptionPnl').className=optionPnl>=0?'positive':'negative';
      get('payBreakEven').textContent=`${fmt(K,2)} / ${fmt(be,2)}`;
      get('payCapital').textContent=fmt(prem*d.mult*qty,0)+' USD';
      const svg=get('payoffSvg'), W=1000,H=360,L=65,R=25,T=18,B=47;
      const xmin=d.min, xmax=d.max;
      const calc=(x,which)=>which==='future'?(x-F0)*mult:(side.startsWith('short')?prem-(side.includes('call')?Math.max(x-K,0):Math.max(K-x,0)):(side.includes('call')?Math.max(x-K,0):Math.max(K-x,0))-prem)*mult;
      let vals=[];for(let i=0;i<=100;i++){const x=xmin+(xmax-xmin)*i/100;vals.push(calc(x,'future'),calc(x,'option'));}
      const ymin=Math.min(0,...vals), ymax=Math.max(0,...vals);const pad=(ymax-ymin)*.1||1000;const y0=ymin-pad,y1=ymax+pad;
      const X=x=>L+(x-xmin)/(xmax-xmin)*(W-L-R), Y=y=>T+(y1-y)/(y1-y0)*(H-T-B);
      let out='';
      for(let i=0;i<=5;i++){const y=y0+(y1-y0)*i/5, py=Y(y);out+=`<line x1="${L}" y1="${py}" x2="${W-R}" y2="${py}" stroke="#e7edf1"/><text x="${L-10}" y="${py+4}" text-anchor="end" font-size="11" fill="#72808b">${Math.round(y/1000*10)/10}k</text>`;}
      for(let i=0;i<=6;i++){const x=xmin+(xmax-xmin)*i/6, px=X(x);out+=`<line x1="${px}" y1="${T}" x2="${px}" y2="${H-B}" stroke="#edf1f4"/><text x="${px}" y="${H-17}" text-anchor="middle" font-size="11" fill="#72808b">${Math.round(x).toLocaleString('en-US')}</text>`;}
      out+=`<line x1="${L}" y1="${Y(0)}" x2="${W-R}" y2="${Y(0)}" stroke="#5d6871" stroke-width="1.2"/><line x1="${X(K)}" y1="${T}" x2="${X(K)}" y2="${H-B}" stroke="#7d8790" stroke-dasharray="5 5"/><text x="${X(K)+5}" y="${T+12}" font-size="10" fill="#65717c">K</text><line x1="${X(be)}" y1="${T}" x2="${X(be)}" y2="${H-B}" stroke="#7d8790" stroke-dasharray="5 5"/><text x="${X(be)+5}" y="${T+27}" font-size="10" fill="#65717c">BE</text><line x1="${X(S)}" y1="${T}" x2="${X(S)}" y2="${H-B}" stroke="#111827" stroke-width="1.8"/>`;
      const pathFor=which=>{let pts=[];for(let i=0;i<=100;i++){const x=xmin+(xmax-xmin)*i/100;pts.push(`${i?'L':'M'}${X(x).toFixed(1)},${Y(calc(x,which)).toFixed(1)}`);}return pts.join(' ');};
      out+=`<path d="${pathFor('future')}" fill="none" stroke="#286eaa" stroke-width="3" stroke-linejoin="round"/><path d="${pathFor('option')}" fill="none" stroke="#37a7cc" stroke-width="3" stroke-linejoin="round"/><circle cx="${X(S)}" cy="${Y(futurePnl)}" r="5" fill="#286eaa"/><circle cx="${X(S)}" cy="${Y(optionPnl)}" r="5" fill="#37a7cc"/><text x="${W-R}" y="${H-3}" text-anchor="end" font-size="11" fill="#64717b">Giá tại đáo hạn</text>`;
      svg.innerHTML=out;
    };
    get('payAsset').addEventListener('change',()=>{activeAsset=get('payAsset').value;savePrefs();renderPayoffLab(root);});
    ['paySide','payF0','payStrike','payPremium','payQty','paySpot'].forEach(id=>get(id).addEventListener('input',update));
    update();
  }

  // ---------- Strike / moneyness simulator ----------
  function renderMoneynessLab(root){
    const a=assetDefaults[activeAsset];
    root.innerHTML=`${simHeader('MÔ PHỎNG 02','Bảng strike & Delta theo tâm lý giá','Kéo giá forward để theo dõi các strike dịch chuyển từ OTM → ATM → ITM; Delta được ước lượng bằng Black-76 với IV phẳng giả định.','d₁ = [ln(F/K) + 0.5σ²T] / (σ√T)  |  ΔCall = e⁻ʳᵀN(d₁)  |  ΔPut = e⁻ʳᵀ[N(d₁) − 1]')}
      <div class="lab-controls">
        ${controlRange('monForward','Giá Future / Forward',a.min,a.max,1,a.settle,'',2)}
        ${controlRange('monIV','Implied Volatility',5,80,0.5,22,'%',1)}
        ${controlRange('monDays','Thời gian còn lại',1,180,1,15,' ngày',0)}
        <div class="control"><label><span>Strike step</span><b>${a.step}</b></label><div class="formula-strip" style="margin:0;padding:9px">${activeAsset} · ${a.mult} USD / point</div></div>
      </div>
      <div class="sim-table-wrap"><table class="sim-table"><thead><tr><th>CALL</th><th>DELTA CALL</th><th style="text-align:center">STRIKE</th><th>DELTA PUT</th><th>PUT</th></tr></thead><tbody id="moneynessRows"></tbody></table></div>
      <div class="sim-foot">Delta là độ nhạy cục bộ theo mô hình, không phải xác suất chắc chắn option kết thúc ITM. Kết quả thay đổi theo volatility, thời gian, rate, forward và product convention.</div>`;
    const get=id=>$('#'+id,root);
    const update=()=>{
      const F=Number(get('monForward').value),iv=Number(get('monIV').value)/100,T=Number(get('monDays').value)/365,step=a.step;
      get('monForwardVal').textContent=fmt(F,2);get('monIVVal').textContent=fmt(iv*100,1)+'%';get('monDaysVal').textContent=get('monDays').value+' ngày';
      let rows='';
      for(let offset=5;offset>=-5;offset--){
        const K=Math.round((F+offset*step)/step)*step;
        const g=blackGreeks(F,K,iv,T,.04,'call');
        const call=g.delta, put=call-Math.exp(-.04*T);
        const isATM=Math.abs(F-K)<=step*.51;
        const callM=F>K+step*.12?'ITM':(F<K-step*.12?'OTM':'ATM');
        const putM=F<K-step*.12?'ITM':(F>K+step*.12?'OTM':'ATM');
        const tag=x=>x==='ITM'?'tag-itm':(x==='ATM'?'tag-atm':'tag-otm');
        rows+=`<tr class="${isATM?'atm-row':''}"><td class="${tag(callM)}">${callM}</td><td><div class="delta-track"><span style="width:${Math.max(0,Math.min(100,Math.abs(call)*100))}%"></span></div><small>${fmt(call,2)}</small></td><td style="text-align:center;font-weight:900;color:#26343e">${fmt(K,2)} ${isATM?'<small class="tag-atm">← ATM</small>':''}</td><td><div class="delta-track put"><span style="width:${Math.max(0,Math.min(100,Math.abs(put)*100))}%"></span></div><small>${fmt(put,2)}</small></td><td class="${tag(putM)}">${putM}</td></tr>`;
      }
      get('moneynessRows').innerHTML=rows;
    };
    ['monForward','monIV','monDays'].forEach(id=>get(id).addEventListener('input',update)); update();
  }

  // ---------- Pricing and Greeks simulator ----------
  function renderGreeksLab(root){
    const a=assetDefaults[activeAsset];
    root.innerHTML=`${simHeader('MÔ PHỎNG 03','Option Pricing & Greeks','Thay đổi forward, strike, IV và thời gian để xem premium, Delta, Gamma, Vega, Theta thay đổi. Bộ tính dùng Black-76 để minh họa option trên futures.','C = e⁻ʳᵀ[F N(d₁) − K N(d₂)]  |  P = e⁻ʳᵀ[K N(−d₂) − F N(−d₁)]')}
      <div class="lab-controls">
        ${controlRange('greekF','Giá Future / Forward',a.min,a.max,1,a.settle,'',2)}
        <div class="control"><label for="greekK"><span>Strike (K)</span><b id="greekKVal">${fmt(a.strike,2)}</b></label><input id="greekK" type="number" value="${a.strike}" step="1"></div>
        ${controlRange('greekIV','Implied Volatility',5,100,.5,22,'%',1)}
        ${controlRange('greekDays','Days to Expiry',1,365,1,30,' ngày',0)}
        <div class="control"><label for="greekType"><span>Option type</span><b>VANILLA</b></label><select id="greekType"><option value="call">Call</option><option value="put">Put</option></select></div>
        ${controlRange('greekRate','Risk-free rate',0,10,.1,4,'% ',1)}
        <div class="control"><label><span>Multiplier</span><b>${a.mult}</b></label><div class="formula-strip" style="margin:0;padding:9px">USD / point</div></div>
      </div>
      <div class="metrics">${metric('Premium / contract','greekPrice')}${metric('Delta','greekDelta')}${metric('Gamma','greekGamma')}${metric('Vega / +1 vol point','greekVega')}${metric('Theta / ngày','greekTheta')}${metric('d₁ / d₂','greekD12')}</div>
      ${formulaHTML("Xấp xỉ thay đổi premium: ΔV ≈ Delta·ΔF + ½·Gamma·(ΔF)² + Vega·ΔIV + Theta·Δt",'formula-strip formula-compact')}
      <div class="sim-foot">Greeks là độ nhạy cục bộ theo mô hình và đơn vị được hiển thị. Gamma/Vega/Theta có quy ước scale; full revaluation có thể khác xấp xỉ Taylor khi biến động lớn.</div>`;
    const get=id=>$('#'+id,root);
    const update=()=>{
      const F=Number(get('greekF').value),K=Number(get('greekK').value)||a.strike,iv=Number(get('greekIV').value)/100,T=Number(get('greekDays').value)/365,r=Number(get('greekRate').value)/100,type=get('greekType').value;
      const g=blackGreeks(F,K,iv,T,r,type),mult=a.mult;
      get('greekFVal').textContent=fmt(F,2);get('greekKVal').textContent=fmt(K,2);get('greekIVVal').textContent=fmt(iv*100,1)+'%';get('greekDaysVal').textContent=get('greekDays').value+' ngày';get('greekRateVal').textContent=fmt(r*100,1)+'%';
      get('greekPrice').textContent=fmt(g.price*mult,2)+' USD';
      get('greekDelta').textContent=fmt(g.delta,4)+' / point';
      get('greekGamma').textContent=fmt(g.gamma,6)+' / point²';
      get('greekVega').textContent=fmt(g.vega*mult/100,2)+' USD';
      get('greekTheta').textContent=fmt(g.thetaDay*mult,2)+' USD';
      get('greekD12').textContent=`${fmt(g.d1,3)} / ${fmt(g.d2,3)}`;
    };
    ['greekF','greekK','greekIV','greekDays','greekType','greekRate'].forEach(id=>get(id).addEventListener('input',update)); update();
  }

  // ---------- Synthetic volatility surface simulator ----------
  function drawSurface(canvas,atm,skew,curvature){
    const rect=canvas.getBoundingClientRect(); const dpr=Math.min(2,window.devicePixelRatio||1);
    const w=Math.max(640,rect.width||900), h=Math.max(260,rect.height||360);
    canvas.width=Math.floor(w*dpr); canvas.height=Math.floor(h*dpr);
    const ctx=canvas.getContext('2d');ctx.scale(dpr,dpr);ctx.clearRect(0,0,w,h);
    const ks=Array.from({length:13},(_,i)=>-.30+i*.05), days=[7,14,30,60,90];
    const grid=days.map((d,j)=>ks.map(k=>{
      // Synthetic term structure; not calibrated to market quotes.
      const term=0.012*Math.log(1+d/7);
      return Math.max(.04,atm+term+skew*k+curvature*k*k);
    }));
    const left=72,baseY=h-42,stepX=(w-205)/(ks.length-1),depthX=24,depthY=17,volScale=390;
    const project=(i,j,v)=>({x:left+i*stepX+j*depthX,y:baseY-j*depthY-(v-.10)*volScale});
    ctx.strokeStyle='#e5ebef';ctx.lineWidth=1;
    for(let t=0;t<5;t++){const y=baseY-t*52;ctx.beginPath();ctx.moveTo(48,y);ctx.lineTo(w-25,y);ctx.stroke();}
    for(let j=days.length-1;j>=0;j--){
      for(let i=0;i<ks.length-1;i++){
        const v=(grid[j][i]+grid[j][i+1]+grid[Math.min(j+1,days.length-1)][i]+grid[Math.min(j+1,days.length-1)][i+1])/4;
        const pts=[project(i,j,grid[j][i]),project(i+1,j,grid[j][i+1]),project(i+1,Math.min(j+1,days.length-1),grid[Math.min(j+1,days.length-1)][i+1]),project(i,Math.min(j+1,days.length-1),grid[Math.min(j+1,days.length-1)][i])];
        const hue=205-(v-.14)*650;ctx.beginPath();ctx.moveTo(pts[0].x,pts[0].y);pts.slice(1).forEach(p=>ctx.lineTo(p.x,p.y));ctx.closePath();ctx.fillStyle=`hsl(${Math.max(8,Math.min(210,hue))},55%,${Math.max(45,Math.min(72,67-(v-.2)*130))}%)`;ctx.fill();ctx.strokeStyle='rgba(31,66,86,.45)';ctx.lineWidth=.7;ctx.stroke();
      }
    }
    // Surface rows and expiry labels.
    days.forEach((d,j)=>{
      ctx.beginPath();ks.forEach((k,i)=>{const p=project(i,j,grid[j][i]);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y);});ctx.strokeStyle=j===2?'#1f5d8a':'rgba(36,89,116,.55)';ctx.lineWidth=j===2?2:1.2;ctx.stroke();
      const p=project(0,j,grid[j][0]);ctx.fillStyle='#63717b';ctx.font='10px system-ui';ctx.fillText(`${d}D`,p.x-27,p.y+4);
    });
    ctx.fillStyle='#60717d';ctx.font='10px system-ui';
    ks.forEach((k,i)=>{if(i%2===0){const p=project(i,0,grid[0][i]);ctx.fillText(k===0?'ATM':`${Math.round(k*100)}%`,p.x-12,baseY+20);}});
    ctx.fillText('Moneyness  (K/F − 1)',w-150,h-9);ctx.save();ctx.translate(17,h/2);ctx.rotate(-Math.PI/2);ctx.fillText('Implied volatility',0,0);ctx.restore();
    ctx.fillStyle='#1e303b';ctx.font='bold 11px system-ui';ctx.fillText('SYNTHETIC IV SURFACE',left,18);
    return grid;
  }
  function renderSurfaceLab(root){
    root.innerHTML=`${simHeader('MÔ PHỎNG 04','Volatility Surface Builder','Điều chỉnh ATM IV, skew và curvature để quan sát mặt IV theo moneyness và expiry. Đây là surface giả lập để học hình dạng, không phải dữ liệu market hay kết quả SVI calibration.','IV(k,T) = ATM + term(T) + skew·k + curvature·k²  |  k ≈ log(K/F)')}
      <div class="lab-controls">
        ${controlRange('surfATM','ATM Implied Volatility',5,70,.5,20,'%',1)}
        ${controlRange('surfSkew','Skew coefficient',-45,45,.5,-18,'',1)}
        ${controlRange('surfCurv','Curvature coefficient',0,100,1,45,'',0)}
        <div class="control"><label><span>Surface grid</span><b>13 × 5</b></label><div class="formula-strip" style="margin:0;padding:9px">13 moneyness × 5 expiries</div></div>
      </div>
      <canvas id="surfaceCanvas" class="surface-canvas" aria-label="3D synthetic volatility surface"></canvas>
      <div class="surface-legend"><span>IV thấp</span><span class="surface-gradient"></span><span>IV cao</span><span style="margin-left:auto">K/F − 1 · Expiry 7D–90D</span></div>
      <div class="metrics">${metric('ATM IV · 30 ngày','surfAtmRead')}${metric('25Δ-like put wing','surfPutWing')}${metric('25Δ-like call wing','surfCallWing')}${metric('Skew coefficient','surfSkewRead')}</div>
      <div class="sim-foot">Mô phỏng dùng một hàm smile đơn giản. Chưa có quote cleaning, forward construction, delta-to-strike inversion, SVI/SSVI calibration hoặc static-arbitrage guarantee. Không dùng surface này để định giá hay đặt lệnh.</div>`;
    const get=id=>$('#'+id,root);
    const update=()=>{
      const atm=Number(get('surfATM').value)/100,skew=Number(get('surfSkew').value)/100,curv=Number(get('surfCurv').value)/100;
      get('surfATMVal').textContent=fmt(atm*100,1)+'%';get('surfSkewVal').textContent=fmt(skew,2);get('surfCurvVal').textContent=fmt(curv,2);
      const grid=drawSurface(get('surfaceCanvas'),atm,skew,curv);
      const calc=k=>atm+.012*Math.log(1+30/7)+skew*k+curv*k*k;
      get('surfAtmRead').textContent=fmt(calc(0)*100,2)+'%';get('surfPutWing').textContent=fmt(calc(-.25)*100,2)+'%';get('surfCallWing').textContent=fmt(calc(.25)*100,2)+'%';get('surfSkewRead').textContent=fmt(skew,2);
    };
    ['surfATM','surfSkew','surfCurv'].forEach(id=>get(id).addEventListener('input',update));update();
  }

  function activateLabModule(type){
    activeLab=type;
    $$('.lab-tab').forEach(b=>b.classList.toggle('active',b.dataset.lab===type));
    $$('.lab-module').forEach(m=>m.classList.toggle('active',m.dataset.module===type));
    if(type==='surface') requestAnimationFrame(()=>{const el=$('#globalSurface');if(el){renderSurfaceLab(el);typesetMath(el);}});
  }
  function renderLabs(){
    $('#labsView').innerHTML=`<div class="lab-page-header"><div class="eyebrow">OPTIONS QUANTLAB · INTERACTIVE RESEARCH</div><h1>QUANT LAB</h1><p>Bộ công cụ thực hành định lượng. Mỗi mô phỏng có input điều chỉnh trực tiếp; các con số được tạo từ giả định minh họa, không phải market feed.</p></div>
      <div class="lab-tabs"><button class="lab-tab ${activeLab==='payoff'?'active':''}" data-lab="payoff">Payoff & P/L</button><button class="lab-tab ${activeLab==='moneyness'?'active':''}" data-lab="moneyness">Strike & Moneyness</button><button class="lab-tab ${activeLab==='greeks'?'active':''}" data-lab="greeks">Pricing & Greeks</button><button class="lab-tab ${activeLab==='surface'?'active':''}" data-lab="surface">Volatility Surface</button></div>
      <div class="lab-module ${activeLab==='payoff'?'active':''}" data-module="payoff"><div class="lab-shell" id="globalPayoff"></div></div>
      <div class="lab-module ${activeLab==='moneyness'?'active':''}" data-module="moneyness"><div class="lab-shell" id="globalMoneyness"></div></div>
      <div class="lab-module ${activeLab==='greeks'?'active':''}" data-module="greeks"><div class="lab-shell" id="globalGreeks"></div></div>
      <div class="lab-module ${activeLab==='surface'?'active':''}" data-module="surface"><div class="lab-shell" id="globalSurface"></div></div>
      <div class="data-note"><strong>Ranh giới của bản dựng:</strong> chưa kết nối dữ liệu options chain, broker hay API market data. Volatility Surface hiện là synthetic surface có thể điều chỉnh; SVI/SSVI calibration, quote filters và arbitrage diagnostics sẽ là các module nghiên cứu tiếp theo.</div>`;
    $$('.lab-tab').forEach(b=>b.addEventListener('click',()=>activateLabModule(b.dataset.lab)));
    renderPayoffLab($('#globalPayoff'));renderMoneynessLab($('#globalMoneyness'));renderGreeksLab($('#globalGreeks'));renderSurfaceLab($('#globalSurface')); typesetMath($('#labsView'));
  }

  function renderGlossary(){
    const extra=[
      ['Underlying','Tài sản hoặc biến số tham chiếu mà giá trị phái sinh phụ thuộc vào.'],['Strike','Mức giá thực hiện được ghi trong hợp đồng quyền chọn.'],['Premium','Giá quyền chọn; số tiền thực tế mỗi hợp đồng còn phụ thuộc multiplier.'],['Expiry','Ngày hoặc thời điểm hết hạn của hợp đồng.'],['Multiplier','Hệ số quy đổi giá yết thành giá trị tiền tệ của hợp đồng.'],['Exercise','Hành động người mua thực hiện quyền theo điều khoản hợp đồng.'],['Assignment','Việc phân bổ nghĩa vụ cho người bán option.'],['Open Interest (OI)','Số hợp đồng còn mở tại thời điểm thống kê; khác với volume trong kỳ.'],['Implied Volatility (IV)','Volatility được suy ra từ giá option theo một mô hình và quy ước cụ thể.'],['Realized Volatility (RV)','Độ biến động tính từ chuỗi biến động giá đã quan sát trong một khoảng thời gian.'],['Volatility Smile','Hình dạng IV thay đổi theo strike hoặc moneyness tại một expiry.'],['Volatility Skew','Sự bất đối xứng của IV giữa các vùng strike.'],['Term Structure','Cấu trúc IV hoặc variance theo các kỳ hạn đáo hạn.'],['Risk Reversal (RR)','Chênh lệch IV giữa call và put ở cùng delta theo convention được nêu rõ.'],['Butterfly (BF)','Thước đo curvature của smile quanh ATM; công thức phụ thuộc market convention.'],['Forward Variance','Phần variance hàm ý nằm giữa hai kỳ hạn, suy ra từ total variance.'],['Vanna','Đạo hàm chéo của giá option theo spot/forward và volatility.'],['Charm','Tốc độ thay đổi Delta theo thời gian, theo quy ước dấu và đơn vị cụ thể.'],['Gamma Exposure (GEX)','Cách tổng hợp gamma theo vị thế/giả định dealer positioning; không phải dữ liệu trực tiếp về danh tính người nắm giữ.'],['Static Arbitrage','Những quan hệ giá vi phạm có thể tạo danh mục payoff không âm với chi phí bất hợp lý dưới giả định phù hợp.'],['SVI','Stochastic Volatility Inspired: họ tham số hóa total implied variance theo log-moneyness.'],['SSVI','Surface SVI: cách tham số hóa surface qua ATM total variance, skew correlation và shape function.'],['Breeden-Litzenberger','Quan hệ dùng đạo hàm bậc hai của giá call theo strike để suy ra risk-neutral density.'],['Delta Hedging','Điều chỉnh vị thế underlying để giảm độ nhạy Delta của danh mục option.'],['Variance Risk Premium','Chênh lệch giữa variance được định giá hàm ý và variance thực hiện, cần nêu rõ convention.']
    ];
    let items=(DATA.glossary||[]).map(x=>({term:x.term,definition:x.definition,chapter:x.chapter}));
    const seen=new Set(items.map(x=>x.term.toLowerCase()));
    extra.forEach(([term,definition])=>{if(!seen.has(term.toLowerCase()))items.push({term,definition,chapter:null});});
    items.sort((a,b)=>a.term.localeCompare(b.term,'vi'));
    $('#glossaryView').innerHTML=`<div class="glossary-header"><div class="eyebrow">OPTIONS QUANTLAB · KNOWLEDGE BASE</div><h1>GLOSSARY</h1><p>Từ điển thuật ngữ Options, Volatility và Quant Finance. Nội dung trích xuất từ glossary trong các chương được ưu tiên; các mục nền tảng bổ sung được đánh dấu là thuật ngữ tham khảo.</p></div>
      <input id="glossarySearch" class="search-large" type="search" placeholder="Tìm thuật ngữ: Delta, skew, forward variance...">
      <div id="glossaryResults" class="glossary-grid"></div>`;
    const draw=()=>{
      const q=$('#glossarySearch').value.trim().toLowerCase();
      const filtered=items.filter(x=>`${x.term} ${x.definition}`.toLowerCase().includes(q));
      $('#glossaryResults').innerHTML=filtered.slice(0,250).map(x=>`<article class="glossary-item"><strong>${esc(x.term)}</strong><p>${esc(x.definition)}</p><small>${x.chapter?`CHƯƠNG ${String(x.chapter).padStart(2,'0')}`:'THUẬT NGỮ THAM KHẢO'}</small></article>`).join('')||'<div class="empty-toc">Không tìm thấy thuật ngữ phù hợp.</div>';
    };
    $('#glossarySearch').addEventListener('input',draw);draw();
  }
  function renderNotebooks(){
    $('#notebooksView').innerHTML=`<div class="notebook-header"><div class="eyebrow">OPTIONS QUANTLAB · REPRODUCIBLE RESEARCH</div><h1>NOTEBOOK LIBRARY</h1><p>Notebook Python gốc trong bộ tài liệu. Mở hoặc tải file .ipynb để chạy bằng Jupyter Notebook / JupyterLab / Google Colab.</p></div>
      <div class="notebook-list">${(DATA.notebooks||[]).map((n,i)=>`<article class="notebook-card"><strong>${esc(n.title)}</strong><p>Notebook thực hành từ bộ Options & Quant Finance. Cần Python 3.10+ và các package theo README đi kèm.</p><a href="${esc(n.file)}" download>↓ TẢI NOTEBOOK</a></article>`).join('')}</div>
      <div class="data-note"><strong>Dataset capstone:</strong> <a class="dataset-link" href="assets/data/capstone_synthetic_iv_rv.csv" download>Tải capstone_synthetic_iv_rv.csv</a> <a class="dataset-link" href="assets/data/DATA_DICTIONARY.txt" target="_blank" rel="noopener">Data Dictionary</a><p>Dataset này là dữ liệu synthetic với seed cố định. Dùng để kiểm tra pipeline và code; không chứng minh edge dự báo trên dữ liệu thị trường thực.</p></div>
      <div class="data-note"><strong>Yêu cầu môi trường:</strong> Python 3.10+, NumPy, Pandas, SciPy, Matplotlib và Scikit-learn. Có thể dùng Jupyter trên máy cá nhân hoặc Colab. File README và Validation Report được lưu trong thư mục assets.</div>
      <div style="margin-top:12px"><a class="small-action" href="assets/README.txt" target="_blank" rel="noopener">Đọc README</a> <a class="small-action" href="assets/VALIDATION_REPORT.txt" target="_blank" rel="noopener">Validation Report</a></div>`;
  }

  function closeMobileSidebar(){ $('#sidebar').classList.remove('open');$('#mobileScrim').classList.remove('show'); }
  function init(){
    renderChapterNav();updateProgress();renderLesson();renderLabs();renderGlossary();renderNotebooks();
    $$('.side-tab').forEach(b=>b.addEventListener('click',()=>setSideMode(b.dataset.side)));
    $('#chapterSearch').addEventListener('input',e=>{chapterFilter=e.target.value.toLowerCase();renderChapterNav();});
    $$('.main-tab').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.view)));
    $$('.asset-toggle').forEach(b=>b.addEventListener('click',()=>{
      activeAsset=b.dataset.asset;savePrefs();$$('.asset-toggle').forEach(x=>x.classList.toggle('active',x===b));
      if(currentView==='labs')renderLabs();
      if(currentView==='academy'&&$('#lessonSimulation'))renderLesson();
    }));
    $('#themeToggle').addEventListener('click',()=>document.body.classList.toggle('light-mode'));
    $('#openSidebar').addEventListener('click',()=>{$('#sidebar').classList.add('open');$('#mobileScrim').classList.add('show');});
    $('#closeSidebar').addEventListener('click',closeMobileSidebar);
    $('#mobileScrim').addEventListener('click',closeMobileSidebar);
    if(activeAsset==='NQ'){$$('.asset-toggle').forEach(b=>b.classList.toggle('active',b.dataset.asset==='NQ'));}
    if(prefs.theme==='light')document.body.classList.add('light-mode');
    // Keep current lesson's TOC in sync when the user switches to it.
    if(DATA.chapters.length){const first=chapterById(currentChapter);if(first)document.title=`${first.title} — Options QuantLab v0.4`;}
  }
  init();
})();
