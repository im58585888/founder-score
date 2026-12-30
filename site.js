// Public inputs are snapshots. Never send illustrative profile scores to the index.
const valuationDate='2026-12-28'
const rules={minCap:0,minVolume:0}
const statsLink=t=>'https://stockanalysis.com/stocks/'+t.toLowerCase()+'/statistics/'
const usd=(x)=>'$'+(x>=1e12?(x/1e12).toFixed(3)+'T':x>=1e9?(x/1e9).toFixed(2)+'B':(x/1e6).toFixed(1)+'M')

function screen(rows,limits){
 const seen=new Set()
 return rows.filter(r=>r.ff>0&&r.liquid>0&&r.ff>=limits.minCap*1e9&&r.liquid>=limits.minVolume*1e6)
 .sort((a,b)=>b.ff-a.ff||a.ticker.localeCompare(b.ticker))
 .filter(r=>!seen.has(r.ticker)&&seen.add(r.ticker)).slice(0,50)
}
function rating(r,cutoff){
 const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
 if(!validDate(cutoff))throw Error('Invalid cutoff')
 // Keep every vintage. Only the latest approved version of each dimension at cutoff counts.
 const verified=weights.map((w,i)=>r.assessments.filter(x=>x.metric===i&&Number.isInteger(x.version)&&x.version>0&&x.approved===true&&validDate(x.published)&&x.published<=cutoff)
 .sort((a,b)=>b.published.localeCompare(a.published)||b.version-a.version)[0])
 .map(x=>Array.isArray(x?.sources)&&x.sources.some(u=>typeof u==='string'&&u.trim())&&x.rationale?.trim()&&validDate(x.resolved)&&x.resolved<=x.published&&(!x.due||validDate(x.due)&&x.due<=x.published)&&Number.isFinite(x.score)&&x.score>=0&&x.score<=100?x:null)
 const coverage=verified.reduce((s,x,i)=>s+(x?weights[i]:0),0)
 const eligible=r.roleApproved===true&&coverage>=80&&!!verified[2]
 return {coverage,execution:!!verified[2],score:eligible?verified.reduce((s,x,i)=>s+(x?x.score*weights[i]:0),0)/coverage:null}
}
function construct(rows,cutoff){
 const reviewed=rows.map(r=>({...r,...rating(r,cutoff)}))
 const qualified=reviewed.filter(r=>r.score!==null).sort((a,b)=>b.score-a.score)
 const boundaryTie=qualified.length>20&&qualified[19].score===qualified[20].score
 const allocate=a=>a.slice(0,20).map(r=>({...r,weight:0.05}))
 const unique=rows.length===50&&new Set(rows.map(r=>r.ticker)).size===50&&new Set(rows.map(r=>r.issuerId||r.company||r.ticker)).size===50
 const poolReady=unique&&rows.every(r=>r.roleApproved===true&&r.ff>0&&r.liquid>0)
 const portfolio=poolReady&&qualified.length>=20&&!boundaryTie?allocate(qualified):[]
 const control=unique?allocate([...rows].sort((a,b)=>b.ff-a.ff)):[]
 return {reviewed,qualified,portfolio,control,boundaryTie,poolReady}
}
function exposure(rows){
 const totals=new Map()
 for(const r of rows)totals.set(r.name,(totals.get(r.name)||0)+r.weight)
 return [...totals].sort((a,b)=>b[1]-a[1])
}
const universe=screen(pool,rules)

function indexPage(){
 main.innerHTML=`<div class="row heading"><div>${kicker('AI 科技胖　 /　 Independent index research')}<h1>Founder Score <span class=mint>20</span></h1><p>Can founder quality improve on a size-based portfolio?</p></div><small>PRE-LAUNCH</small></div>
 <section class="panel indexHero"><div><h2>From 50 companies to 20 holdings</h2><p>Rank the eligible businesses by founder quality. Reset every position to 5% at each semiannual review.</p>
 <div class=statstrip>${list([['50','Universe target'],['80%','Evidence floor'],['20','Holdings'],['5%','Initial weight']],([v,n])=>`<div><strong>${v}</strong><span class=sub>${n}</span></div>`)}</div></div>
 <div class=wheel><svg viewBox="0 0 212 212" role=img aria-label="20 equal target allocations of 5 percent">${list(Array.from({length:20}),(_,i)=>`<circle cx="106" cy="106" r="87" fill="none" stroke="${i?'#317966':'#70ffd1'}" stroke-width="23" pathLength="100" stroke-dasharray="4.55 95.45" transform="rotate(${18*i-90} 106 106)"/>`)}</svg><div><b>1 / 20</b><span class=sub>Target allocation</span></div></div></section>
 <div class=tabline>${list(['Construction','Watchlist','Market Cap 20','Performance'],(x,i)=>`<button onclick="showIndex(${i})">${x}</button>`)}</div><div id=indexBody></div>`
 showIndex(0)
}
function previewTable(a,weighted=false){
 return `<section class="panel scroll"><table><thead><tr><th>#</th><th>Issuer</th><th>Founder</th><th>Float cap</th><th>20D liquidity proxy</th><th>${weighted?'Weight':'Verified'}</th><th>${weighted?'Founder total':'Execution'}</th></tr></thead><tbody>${list(a,(r,i)=>`<tr><td>${i+1}</td><td><a class=mint href="${r.route}">${r.ticker} →</a></td><td>${r.name}</td><td>${usd(r.ff)}</td><td>${usd(r.liquid)}</td><td>${weighted?'5':r.coverage}%</td><td>${weighted?Math.round(new Map(exposure(a)).get(r.name)*100)+'%':r.execution?'Reviewed':'Pending'}</td></tr>`)}</tbody></table></section>`
}
function showIndex(n){
 document.querySelectorAll('.tabline button').forEach((b,i)=>b.setAttribute('aria-pressed',n===i))
 const out=$('#indexBody'),m=construct(universe,valuationDate)
 if(n===0){
 out.innerHTML=(typeof selectionAudit==='function'?selectionAudit():'')+`<div class="grid indexGrid"><div class="panel pad steps">${kicker('Selection process')}${list([
 ['Founder-led screening','One living founder with current operating authority per US-listed issuer. Prefer CEO, then an active chair. Screen market value and liquidity before ranking by float cap.'],
 ['Founder-Led 50','Select the 50 largest qualifying issuers by estimated free-float value. Keep separate records for each company a founder runs.'],
 ['Founder Score','Evaluate eight dimensions. Delivery asks whether the commitment was met, on time and sustained.'],
 ['Evidence verification','Require at least 80% verified weight and a reviewed execution score. Exclude future promises. Preserve sources and dated versions. Unresolved cases stay on watch.'],
 ['Founder Score 20','Select the 20 highest approved scores and equal-weight at 5%. Flag shared founder exposure. Hold publication if the cutoff is tied.'],
 ['Semiannual review','Refresh roles, rescore and rebalance every six months. Compare total returns against FDRTR, QQQ and the size control.']
 ],([title,body],i)=>`<div class=step><b>0${i+1}</b><div><h3>${title}</h3><p>${body}</p></div></div>`)}<a class="mint more" href="#methodology">Full scoring methodology →</a></div>
 <div><section class="panel pad">${kicker('Screen simulator · 28 Dec 2026')}<h2>Test eligibility limits</h2><p>Blank limits are unset. Changes affect this preview only.</p>
 <div class=limits><label>Min. float cap ($B)<input type=number min=0 step=any placeholder="Unset" id=capFloor></label><label>Min. daily proxy ($M)<input type=number min=0 step=any placeholder="Unset" id=volFloor></label></div><div id=preview></div><button class="mint more" onclick="showIndex(0)">Reset limits</button></section>
 <section class="panel pad">${kicker('Scoring model')}<h2>Eight dimensions</h2>${list(metrics,(x,i)=>`<div class=metric><div class=row>${x}<b>${weights[i]}%</b></div><div class=track><div style="width:${weights[i]*5}%"></div></div></div>`)}<p>Execution is mandatory. Ownership informs alignment without automatic points.</p></section></div></div>`
 const refresh=()=>{
 const a=screen(pool,{minCap:Math.max(0,+$('#capFloor').value),minVolume:Math.max(0,+$('#volFloor').value)})
 $('#preview').innerHTML=`<div class=math>${a.length} / 50 companies<p>${a.length?'Last included · '+a.at(-1).ticker+' · '+usd(a.at(-1).ff):'No matching candidates'}</p></div><details><summary>View sample members</summary><p>${a.map(r=>r.ticker).join(' · ')}</p></details>`
 }
 $('.limits').oninput=refresh;refresh()
 }else if(n===1){
 out.innerHTML=`<section class="panel pad intro"><h2>${m.qualified.length} / 20 approved for selection</h2><p>All 50 candidates await formal evidence review. Research notes carry no verified weight until reviewed. The index remains unpublished until the universe and at least 20 ratings are approved.</p><a class="more mint" href="#companies">View ownership and sources →</a></section>${previewTable(m.reviewed)}`
 }else if(n===2){
 const shared=exposure(m.control).filter(([,w])=>w>.05)
 out.innerHTML=`<section class="panel pad intro"><h2>Founder Market Cap 20 · provisional</h2><p>The 20 largest estimated float caps in the same screened 50. Each starts at 5%. This control ignores founder quality and uses the same review dates and trading cost assumptions as the score portfolio.</p>${list(shared,([name,w])=>`<div class=math>${name} · ${Math.round(w*100)}% combined<p>${m.control.filter(r=>r.name===name).map(r=>r.company+' 5%').join(' + ')}. Monitor aggregate exposure. No automatic cap.</p></div>`)} </section>${previewTable(m.control,true)}`
 }else{
 out.innerHTML=`<section class="panel pad intro"><h2>Does founder quality add value?</h2><p>Compare Founder Score 20 with Founder Market Cap 20 first. Hold the candidate universe, equal weights, rebalance dates, return window and transaction costs constant.</p></section>
 <section class="panel scroll"><table><thead><tr><th>Portfolio</th><th>Selection</th><th>Holdings</th><th>Weighting</th><th>1Y</th><th>3Y</th><th>5Y</th><th>10Y</th></tr></thead><tbody>${list([['Founder Score 20','Verified score','20','Equal'],['Founder Market Cap 20','Free-float size','20','Equal'],['<a class=mint href="https://www.solactive.com/index/DE000SL0RUV2/" target=_blank rel=noopener>FDRTR ↗</a>','Founder-led','50','Float cap'],['<a class=mint href="https://www.invesco.com/qqq-etf/en/about.html" target=_blank rel=noopener>QQQ ↗</a>','Nasdaq-100','~100','Index weights']],row=>'<tr>'+list(row,x=>'<td>'+x+'</td>')+'<td>—</td>'.repeat(4)+'</tr>')}</tbody></table></section>
 <section class="panel pad intro"><h2>Publication requirements</h2><p>Use point-in-time leadership, float and evidence snapshots, including delistings. Apply identical costs to both custom baskets. Align USD total-return periods and disclose dividends, fees and benchmark conventions. FDRTR is a quarterly rebalanced gross total return index. QQQ is an ETF.</p><p>Show full-period and ex-2020 results side by side when historical records are available. Dashes indicate unavailable comparisons. No return is inferred from today’s ranks.</p></section>`
 }
}

const signalNames=['Technical thesis','Strategy · sales growth','Delivery','Capital allocation','Innovation','Leadership','Adaptability','Alignment · EPS']
function preliminaryOf(r){return archive[r?.ticker]?.preliminary}
function scoreLabel(r){return preliminaryOf(r)?.score?.toFixed(1)??'—'}
function byScore(a,b){return preliminaryOf(b).score-preliminaryOf(a).score||b.ff-a.ff}
function shortScore(r){
 const p=preliminaryOf(r)
 return p?`<span class=scoreCell><b>${scoreLabel(r)}</b></span>`:'<span>—</span>'
}
function scoreBreakdown(r){
 const p=preliminaryOf(r)
 if(!p)return ''
 const rows=archive[r.ticker].researchReview.signals.filter(x=>x.draft!==null)
 return `<section class="panel pad block scorePanel"><div class=scoreBox>
 <div>${kicker('Preliminary Founder Score')}<div class=scoreValue>${scoreLabel(r)}<small> / 100</small></div>
 <b>${r.company}</b><p>${p.asOf} · Editorial estimate</p><p>Previous partial score · ${archive[r.ticker].researchReview.previousScore.toFixed(1)}<br>Coverage changed, so the two scores are not directly comparable.</p></div>
 <div class=scoreParts>${list(rows,x=>`<div><button class=jumpFactor data-factor="${metrics.indexOf(x.metric)}">${signalNames[metrics.indexOf(x.metric)]||x.metric} · ${x.weight}% ↘</button><b>${x.draft.toFixed(1)}</b><progress max="100" value="${x.draft}" aria-label="${x.metric}"></progress></div>`)}
 <p>(${rows.map(x=>x.draft.toFixed(1)+' × '+x.weight).join(' + ')}) ÷ ${p.weight} = <b class=mint>${scoreLabel(r)}</b></p></div></div>
 <p>All eight estimates contribute to the score. Company results and management participation are indirect evidence. The separate index review remains open.</p>
 <a href="#review" class=mint>Compare founder scores →</a></section>`
}

function recordHTML(c){
 const x=c.illustration
 return `<article class="caseItem"><div class=sub>${c.kind}　/　${c.speaker}</div><h3>${c.title}　<span class=mint>${c.status}</span></h3><p>${c.observation}</p>
 ${x?`<div class="signalBox"><b>Illustrative case · ${x.total}/100 · Excluded from index</b><div class=statstrip>${list(x.parts,(v,i)=>stat(v+' / '+[40,25,20,15][i],['Outcome','Timing','Scale','Persistence'][i]))}</div><p>${x.note}</p></div>`:''}
 <div class=caseSources>${list(c.records,([label,u])=>ext(u,label))}</div></article>`
}
function trackPanel(v){
 return v.cases?.length?panel('Commitment record',list(v.cases,recordHTML)+'<a class="more mint" href="#ledger">All reviewed cases →</a>'):''
}
function ledgerPage(){
 const entries=universe.flatMap(r=>archive[r.ticker].researchReview.cases.map(c=>({r,c})))
 const reports=universe.map(r=>archive[r.ticker].researchReview).filter(v=>v.companyCase)
 main.innerHTML=title('Review · 29 Dec 2026','Commitment record','Follow each forecast from the original statement to the reported outcome. Company guidance and personal commitments are assessed separately.','<a class=btn href="#review">Score review →</a>')+
 `<div class="panel pad statstrip">${stat(entries.length,'Cases')}${stat(reports.length,'Guidance speakers checked')}${stat(entries.filter(x=>x.c.status==='Open').length,'Open cases')}</div>
 <div class="tools filterCases"><label for=caseType>Show</label><select id=caseType><option value=all>All cases</option><option value=founder>Founder statements</option><option value=open>Open cases</option><option value=company>Company guidance</option></select><span class=dim id=caseCount></span></div>
 <div id=caseRows></div>`+panel('Quarterly guidance attribution',`<p>These names come from the transcript labels. Each target was communicated by someone other than the selected founder. No founder score is awarded.</p><div class=scroll><table><thead><tr><th>Issuer</th><th>Speaker</th><th>Guidance date</th><th>Period</th><th>Metric · USD M</th><th>Target</th><th>Actual</th></tr></thead><tbody>${list(reports,v=>{
 const c=v.companyCase,a=c.attribution
 return `<tr><td><a class=mint href="#holding/${v.ticker}">${v.ticker}</a></td><td>${a.speaker}</td><td>${ext(a.source,a.date)}</td><td>${c.period}</td><td>${c.metric}</td><td>${fmt(c.lower)}${c.upper===c.lower?'':'–'+fmt(c.upper)}</td><td>${ext(c.records[1][2],fmt(c.result))}</td></tr>`
 })}</tbody></table></div>`)
 function update(){
 const key=$('#caseType').value
 const subset=entries.filter(({c})=>key==='all'||(key==='open'?c.status==='Open':key==='company'?c.kind==='Company guidance':c.kind!=='Company guidance'))
 $('#caseCount').textContent=subset.length+' cases'
 $('#caseRows').innerHTML=list(subset,({r,c})=>`<section class="panel pad block"><a class=mint href="${r.route}">${r.ticker} · ${r.company} →</a>${recordHTML(c)}</section>`)
 }
 $('#caseType').onchange=update;update()
}

const evidenceRule=()=>panel('Eight-factor preliminary score · 30 Dec 2026',`<p>Multiply each score by its original percentage weight, sum and divide by 100. Round the total once to one decimal. All 50 company files now include eight estimates. Earlier partial scores used different denominators. A change between editions does not establish a performance change.</p>
<p><b>Technical competence · 15%</b>　Editorial judgment on the demonstrated capability. Integration of existing tools generally earns 65–75, differentiated platforms 80–85 and specialized engineering 90–95. Product results do not establish individual authorship.</p>
<p><b>Strategic vision · 15%</b>　Up to 50 points for the share of fiscal years showing revenue growth and 50 for annualized revenue growth scaled from 0% to 25%. Includes acquisitions.</p>
<p><b>Execution · 20%</b>　Where a quarterly issuer target is matched, award 80 if the lower bound was met, otherwise 50. Add 5 for exceeding the upper bound and 5 if the following quarter also clears the original floor. This tests one company outcome, not a personal promise. Elsewhere, use the completed milestones described on each profile. Open targets earn no credit.</p>
<p><b>Capital allocation · 15%</b>　Up to 50 points each for the share of positive free cash flow years and latest free cash flow margin scaled from 0% to 20%. For financial and treasury businesses, use 60 times the fraction of profitable years plus 40 times the fraction of rising net income intervals. These are proxies for allocation quality.</p>
<p><b>Innovation · 10% and adaptability · 10%</b>　Review product adoption and response to change separately. For these and milestone-based execution, 60–65 indicates mixed outcomes or a response without measured impact, 70–75 implementation, 80–85 observable commercial uptake, and 90 demonstrated scale. Within each band, broader evidence supports the higher value. These are editorial assessments.</p>
<p><b>Leadership · 10%</b>　For up to six recent calls, start at 55 and add 5 per substantive appearance by the most frequent other executive, capped at four. Add 5 for another executive on at least three calls. A qualifying appearance requires at least 100 words and business discussion. This narrow proxy cannot measure succession, retention or culture. For Anthropic, two announced senior hires support a limited editorial estimate of 65.</p>
<p><b>Alignment · 5%</b>　With a positive starting EPS and nonnegative endpoint, scale annual EPS growth from −10% to +25% across 0–100. A move from losses to nonnegative EPS receives 75. For continuing losses use 50 + 25 × change in EPS ÷ larger absolute loss. Cap linear scales at their endpoints. Voting rights and dilution need separate review.</p>
<p>These thresholds are research choices, not calibrated predictors. No preliminary score passes into the formal portfolio. The original execution case rubric below is reserved for independently checked personal commitments.</p>`)
function workingScores(){
 const rows=[...founderRows].sort(byScore).map(r=>archive[r.ticker].researchReview)
 main.innerHTML=title('Evidence ledger　 /　 30 Dec 2026','Score review','Preliminary Founder Scores · Highest first · Musk’s score is based on SpaceX','<a class=btn href="#index">Selection audit →</a>')+
 `<section class="panel pad"><div class=statstrip>${stat(rows.length,'Founder profiles')}${stat(rows.filter(r=>r.mentions.length).length,'Founder call matches')}${stat(rows.filter(r=>r.companyCase).length,'Quarterly checks')}${stat(series.qualified.length,'Index eligible')}</div><a class="more mint" href="#ledger">Check statements and guidance speakers →</a><p>Follow a ticker to the dated evidence. Values below are working signals, not personal ratings. Delivery uses an issuer outcome or assessed milestone. See each profile for the basis.</p></section>
 <section class="panel scroll block"><table><thead><tr><th>Company</th><th>Score / 100</th><th>Founder</th>${list(['Tech','Strategy','Delivery','Capital','Innovation','Leadership','Adaptability','Alignment'],(m,i)=>'<th>'+m+'<br>'+weights[i]+'%</th>')}</tr></thead><tbody>${list(rows,r=>`<tr><td><a class=mint href="#holding/${r.ticker}">${r.ticker} ↗</a></td><td class=mint><b>${scoreLabel(r)}</b></td><td>${r.founder}</td>${list(r.signals,(x,i)=>'<td>'+x.draft.toFixed(1)+'</td>')}</tr>`)}</tbody></table></section>`+evidenceRule()
}
function signal(r,i){
 const v=archive[r?.ticker]?.researchReview
 if(!v)return ''
 const s=v.signals[i]
 return `<p><b>${s.basis+' · '+s.draft.toFixed(1)+' / 100'}</b><br>${s.excerpt?`<span class=sub>${s.speaker} · ${s.callDate} · Earnings call transcript</span>“${s.excerpt}”<br>`:''}${s.reason}</p>${i===0&&v.mentions.length?list(v.mentions,([d,n,u])=>'<p>'+d+'　'+ext(u,n)+'</p>'):list(s.sources,(u,k)=>ext(u,s.sourceDates[k]||'Source '+(k+1))+'　')}`
}
function selectionAudit(){
 const all=series.reviewed
 return panel('Eligibility audit · 29 Dec 2026',`<div class=statstrip>${stat(all.filter(r=>r.roleApproved).length+'/50','Mandates approved')}${stat(all.filter(r=>r.coverage>=80).length+'/50','At least 80%')}${stat(all.filter(r=>r.execution).length+'/50','Delivery approved')}${stat(series.portfolio.length+'/20','Positions')}</div><p>SEC role records are on file. The full market and liquidity screen and individual authority reviews are open. No positions have been selected. The size control is provisional. Its two Musk-led companies combine to a 10% starting exposure.</p><a class=mint href="#review">Inspect the 50-company review →</a>`)
}

function portrait(r,cls){
 const p=portraits[r.ticker]
 const initials=r.name.split(' ').map(x=>x[0]).slice(0,2).join('')
 return `<span aria-hidden="true" class="face ${cls} f${r.ticker}">${p?`<img alt="" referrerpolicy="no-referrer" onerror="this.parentElement.classList.add('missing');this.remove()" src="${p.src}">`:''}<i>${initials}</i></span>`
}
function credit(r){
 const p=portraits[r.ticker]
 return p?`<p>${ext(p.file,r.name)} · ${p.author} · ${ext(p.license,p.label)}</p>`:''
}
function credits(){
 main.innerHTML=title('Commons · issuers · events','Portrait credits','Resized, cropped and displayed in grayscale. External portraits load from their source hosts. All rights remain with the respective owners. Shared founders use the same portrait.')+panel('Authors & licenses',list(pool.filter(r=>r.ticker!=='SPCX'),credit))
}
function dossier(r){
 const v=archive[r.ticker]
 if(!v)return ''
 const {annual,calls,authority,delivery}=v
 return trackPanel(v.researchReview)+casePanel(v.researchReview)+panel('Decision authority',`<p>${authority.scope}</p><p>${ext(authority.url,'SEC record')} · Reviewed ${authority.checked}</p>${credit(r)}`)+
 (delivery.length?panel('Guidance vs. outcome',list(delivery,d=>`<h3>${d.period} · ${d.label} (${d.unit})</h3><p>${ext(d.target,'Company target')}　${fmt(d.lower)}${d.upper!==d.lower?' – '+fmt(d.upper):''}　 →　 ${ext(d.actual,'Reported')}　${fmt(d.result)}</p><p>${d.result>d.upper?'Above target':d.result<d.lower?'Below target':'Within target'} for the period. Personal responsibility and sustained delivery remain open.</p>`)):'')+
 panel('Financial history',`<p>USD millions · Fiscal year ending · ${ext(v.annualSource,'Stock Analysis')} · ${annual.length} of 5 years available</p><div class=scroll><table><thead><tr><th>Period end</th><th>Revenue</th><th>Operating profit</th><th>Net income</th><th>Operating cash flow</th><th>Free cash flow</th></tr></thead><tbody>${list(annual,a=>`<tr><td>${a.end}</td>${list(['revenue','operating','income','ocf','fcf'],k=>'<td>'+fmt(a[k])+'</td>')}</tr>`)}</tbody></table></div>`)+
 panel('Calls & appearances',`<p>Source links through 28 Dec 2026. Speaker attribution requires transcript review. Some sources require access.</p>${calls.length?'<details><summary>'+calls.length+' indexed events</summary><div class=meetingList>'+list(calls,([date,label,url])=>'<p>'+date+'　'+ext(url,label)+'</p>')+'</div></details>':'<p>No matching events indexed yet.</p>'}`)
}
function connect(){
 const endpoint='https://yxktmlywzsiqsoyeegir.supabase.co/functions/v1/founder-score-mcp'
 main.innerHTML=title('Developer access','Founder Score MCP','Explore the public research snapshot in ChatGPT or Claude. Read-only · Streamable HTTP · No sign-in to this server.')+
 panel('Server URL',`<p style="overflow-wrap:anywhere"><code>${endpoint}</code></p><button class=btn id=copyEndpoint>Copy URL</button><p>In ChatGPT developer mode, create an app. In Claude, add a custom connector. Use the URL above with no authentication. Availability depends on your plan and workspace settings.</p>`)+
 panel('Try a question','<p>Compare NVIDIA and Tesla guidance with reported results. Cite the original documents and flag anything we cannot attribute to the founder.</p><p>List the latest earnings calls for META with links.</p>')+
 panel('Public tools','<p>search · fetch · founder_profile · founder_meetings · founder_universe · founder_score_20</p><p>Research only. The screen is provisional. No accounts, trading or private data access.</p><a href="research.json" class=mint>View public JSON ↗</a>')
 $('#copyEndpoint').onclick=async e=>{const b=e.currentTarget;try{await navigator.clipboard.writeText(endpoint);b.textContent='Copied'}catch{b.textContent='Select the URL above to copy'}}
}
function casePanel(v){
 const c=v.companyCase
 if(!c)return ''
 return panel('Quarterly guidance check',`<div class=sub>${c.metric} · ${c.unit} · ${c.period}</div><div class=statstrip>${stat(c.lower===c.upper?fmt(c.lower):fmt(c.lower)+' – '+fmt(c.upper),'Target')}${stat(fmt(c.result),'Reported')}${stat(fmt(c.following),'Next quarter')}</div><p>Guidance speaker · ${c.attribution.speaker} · ${c.attribution.date} (transcript label)</p><p>${c.scope}</p>${list(c.records,([dt,label,u])=>'<p>'+dt+'　'+ext(u,label)+'</p>')}`)
}

const $=s=>document.querySelector(s),main=$('main'),list=(a,f)=>a.map(f).join('')
const fmt=n=>n?.toLocaleString('en-US')??'—'
const kicker=s=>'<div class=kicker>'+s+'</div>'
const ext=(url,label)=>`<a class=mint href="${url}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`
const title=(tag,name,desc,action='')=>`<div class="row heading"><div>${kicker(tag)}<h1>${name}</h1><p>${desc}</p></div>${action}</div>`
const stat=(v,k)=>`<div><strong>${v}</strong><span class=sub>${k}</span></div>`
const panel=(name,body)=>`<section class="panel pad block"><h2>${name}</h2>${body}</section>`
const sec=r=>r.url?ext(r.url,'SEC filing'):'Pending'
const series=construct(universe,valuationDate)
// Company-level index inputs remain intact. Founder views use the primary issuer.
const secondary=universe.find(r=>r.ticker==='TSLA')
const primary=universe.find(r=>r.ticker==='SPCX')
const linked=primary && secondary && primary.name===secondary.name
const founderRows=universe.filter(r=>!linked||r!==secondary)
const companion=r=>linked&&r===primary?secondary:null
const primaryTicker=t=>linked&&t===secondary.ticker?primary.ticker:t
const founderRank=r=>founderRows.includes(r)?founderRows.indexOf(r)+1:pool.indexOf(r)+1
const story=universe.filter(r=>r.events.length)
const selectLink=r=>`<a class=btn href="#compare/${r.ticker}/${r.ticker==='NVDA'?'META':'NVDA'}">Compare →</a>`
function home(){
 main.innerHTML=title('US equities　 /　 28 Dec 2026','Founder-Led 50','Explore 50 companies led by 49 founders. Ordered by float cap. All eight dimensions are scored using editorial estimates and company data.','<a class=btn href="#companies">Explore all founders →</a>')+
 `<section class=podium>${list(founderRows.slice(0,3),(r,i)=>`<a class="card leader" style="--glow:${['#1c5b4c','#284a76','#583c36'][i]}" href="${r.route}">${portrait(r,'heroPhoto')}<div class=sub>0${i+1}　 /　 ${r.ticker}</div><div><h2>${r.name}</h2><span class=dim>${r.company} · ${r.role}</span></div><div class=row><b class=big>${scoreLabel(r)}<small class=scoreMax> / 100</small></b><span class="sub heroScore">Preliminary ↗</span></div></a>`)}</section>
 <a class="panel researchLink" href="#index"><span>Founder Score 20　·　20 equal positions　·　Semiannual review</span><b>Explore the index →</b></a>
 <a class="panel researchLink" href="#review"><span>50 companies　·　Eight dimensions　·　Quarterly guidance checks</span><b>Score review →</b></a>
 <a class="panel researchLink" href="#ledger"><span>Commitment record　·　Forecasts, speakers and outcomes</span><b>Check cases →</b></a>
 <div class="row heading"><h2>Research notes</h2><span class=dim>10 source records</span></div>
 <section class="panel notes">${list(story,r=>`<a class="row pad" href="${r.route}"><b>${r.ticker}</b><div><h3>${r.events[0][0]}</h3><p>${r.events[r.ticker==='NVDA'?1:r.events.length-1][3]}</p></div><span class=mint>↗</span></a>`)}</section>
 <div class="row heading"><h2>Largest by float cap</h2><a class=mint href="#companies">See all →</a></div>${table(founderRows.slice(0,10))}
`
}
function table(rows,order="size"){
 const ranking=r=>order!=='size'?1+founderRows.filter(x=>preliminaryOf(x).score>preliminaryOf(r).score).length:founderRank(r)
 return `<section class="panel records"><div class="record caption"><span>${order!=='size'?'Rank':'Size #'}</span><span>Issuer · Float cap</span><span>Founder · Role</span><span>Ownership</span><span>Shares / units</span><span>As of</span><span>Draft / 100</span></div>
 ${list(rows,r=>`<a class=record href="${r.route}"><span class=dim>#${ranking(r)}</span><span><b>${r.company}</b>${companion(r)?' · Tesla':''}<span class=sub>${r.ticker} · ${usd(r.ff)}</span></span><span>${portrait(r,'mini')}${r.name}<span class=sub>${r.role}</span></span><span class=mint>${r.percent||'—'}<span class=sub>${r.basis||'Pending'}</span></span><span>${fmt(r.shares)}</span><span class=dim>${r.date||'—'}</span>${shortScore(r)}</a>`)||'<div class=pad>No matches. <button class=mint onclick="directory()">Reset filters</button></div>'}</section>`
}
function directory(){
 main.innerHTML=title('Provisional universe　 /　 28 Dec 2026','Founder-Led 50','49 founders across 50 companies. Elon Musk’s score, ownership and market data here refer to SpaceX. His profile also covers Tesla. Select a row for the calculation and supporting evidence.','<button class=btn id=download>Export CSV ↓</button>')+
 panel('Reading the table','<a class=mint href="#review">Review founder scores →</a><p>These 50 are the largest by estimated float cap among 55 researched candidates. Market coverage is incomplete and liquidity limits are open. Each estimate includes eight dimensions. The methodology explains how company outcomes and editorial judgments are used. Equal scores share a rank. The other views show float-cap rank.</p><p>Ownership is dated and may cover one class or partnership units. Compare only like denominators. A reported percentage can differ from economic interest or voting power.</p>')+
 `<div class="tools universeTools"><h2>Coverage <span class=count></span></h2><input type=search aria-label="Search companies" placeholder="Founder, company or ticker"><select aria-label="Research filter"><option value=all>All 49 founders</option><option value=notes>With research notes</option><option value=class>Class-specific</option><option value=reserve>Below cutoff</option></select><select id=scoreOrder aria-label="Sort companies"><option value=score>Score · high to low</option><option value=size>Float cap · high to low</option><option value=low>Score · low to high</option></select></div><div id=records></div>`
 function update(){
 const q=$('input').value.trim().toLowerCase(),filter=$('select').value
 const rows=(filter==='reserve'?pool.slice(50):founderRows).filter(r=>[r.name,r.company,r.ticker,r.role,companion(r)?.company,companion(r)?.ticker].join(' ').toLowerCase().includes(q)&&({all:true,notes:r.events.length||companion(r)?.events.length,class:/only/.test(r.basis),reserve:true})[filter])
 const order=$('#scoreOrder').value
 $('#scoreOrder').disabled=filter==='reserve'
 if(filter!=='reserve'&&order!=='size')rows.sort(order==='score'?byScore:(a,b)=>byScore(b,a))
 $('.count').textContent=rows.length
 $('#records').innerHTML=table(rows,filter==='reserve'?'size':order)
 $('#download').disabled=!rows.length
 $('#download').onclick=()=>exportCSV(rows)
 }
 $('.tools').oninput=update;update()
}
function profile(r){
 const a=rating(r,valuationDate),other=companion(r)
 main.innerHTML='<a href="#companies" class=back>←　Founder-Led 50</a>'+title(r.company+'　 /　 '+r.ticker+(other?'　·　Tesla / TSLA':''),portrait(r,'headshot')+r.name,r.role+' · '+(preliminaryOf(r)?'Preliminary score '+scoreLabel(r)+'/100':'Outside the 50')+ (a.score===null?' · Index review open':' · Index score '+a.score.toFixed(1)),selectLink(r))+
 (other?'<p>Score based on SpaceX. Tesla records are included for context.</p><button class=mint id=toTesla>Tesla holdings and research ↓</button>':'')+
 scoreBreakdown(r)+companyFacts(r)+
 panel('Score evidence',`<p>An approved execution score and at least 80% verified weight are required. Open any dimension for its calculation, evidence and limitations.</p>${dimensions(r)}<a class="mint more" href="#methodology">Review methodology →</a>`)+
 (other?'<section id=teslaResearch style="scroll-margin-top:100px"><h2>Tesla · TSLA</h2><p>Additional company records · '+other.role+'</p>'+companyFacts(other)+'</section>':'')
 if(other)$('#toTesla').onclick=()=>$('#teslaResearch').scrollIntoView()
}
function companyFacts(r){
 return  `<div class=grid>${panel('Reported ownership',r.url?`<div class=statstrip>${stat(r.percent,r.basis)}${stat(fmt(r.shares),r.basis==='Partnership units'?'Units':'Shares')}</div><p>As of ${r.date} · ${sec(r)}</p><p>${r.detail}</p>`:'<p>No matched disclosure yet. Unknown ownership is not zero.</p>')}
 ${panel('Market snapshot',`<div class=statstrip>${stat(usd(r.ff),'Estimated float cap')}${stat(usd(r.liquid),'Daily liquidity proxy')}</div><p>$${r.close.toFixed(2)} close × ${fmt(r.float)} float shares</p><p>20-day average volume · ${fmt(r.volume)} shares</p><p>28 Dec 2026 · ${ext(r.market,'Stock Analysis')}</p>`)}</div>`+
 panel('Leadership & attribution',`<p>${r.name} · ${r.role} · ${ext(r.source,'Leadership record')}</p><p>Role and operating mandate are subject to review. Beneficial holdings may include shared voting control, trusts and exercisable rights.</p>`)+
 dossier(r)+
 (r.events.length?panel(r.events[0][0],list(r.events,([,when,label,body,url])=>`<div class=event><div class=sub>${when}</div>${ext(url,label)}<p>${body}</p></div>`)):'')+
 (r.ticker==='TSLA'?panel('Worked example · Model 3',`<p>Historical illustration outside the current five-year file. Corporate case only. No points enter the founder rating.</p><div class=statstrip>${stat('40 / 40','Eventual attainment')}${stat('0 / 25','On time')}</div><p>5,031 units in seven days cleared the 5,000 target in Q2 2018. The original deadline was December 2017.</p><div class=statstrip>${stat('Open / 20','Commercial scale')}${stat('0 / 15','Sustained rate')}</div><p>Production alone cannot establish sell-through or economics. The following quarter averaged about 4,300 per week excluding planned shutdowns. With scale unresolved, the case remains incomplete.</p>`):'')
}
function dimensions(r){
 return list(metrics,(m,i)=>{
 const x=r?.assessments.filter(a=>a.metric===i).sort((a,b)=>b.published.localeCompare(a.published)||b.version-a.version)[0]
 return `<details id="factor-${i}"><summary>${m} · ${weights[i]}% ${r?' · '+(x?.score??(archive[r.ticker]?.researchReview.signals[i].draft!=null?'Draft '+archive[r.ticker].researchReview.signals[i].draft:'Open')):''}</summary>${signal(r,i)}<h3>${rubric[i][0]}</h3><p>${rubric[i][1]}</p><p>${rubric[i][2]}</p>${x?`<p>${x.rationale} · ${x.published}</p>${list(x.sources,(u,j)=>ext(u,'Source '+(j+1)))}`:''}</details>`
 })
}
function comparison(){
 const ids=[...new Set(location.hash.split('/').slice(1).map(primaryTicker))],rows=ids.map(t=>founderRows.find(r=>r.ticker===t)).filter(Boolean).slice(0,4)
 while(rows.length<2)rows.push(founderRows.find(r=>!rows.includes(r)))
 const choices=founderRows.filter(r=>!rows.includes(r))
 main.innerHTML=title('Company-specific research','Compare founders','Choose two to four founders. Musk’s figures refer to SpaceX. Each holding is shown on its own filing basis.')+
 `<div class=choices>${list(rows,(r,i)=>`<select aria-label="Company ${i+1}">${list([r,...choices],c=>`<option value="${c.ticker}">${c.ticker} · ${c.name}</option>`)}${rows.length>2?'<option value="">Remove</option>':''}</select>`)}${rows.length<4?'<button class=mint id=add>＋ Add company</button>':''}</div>
 <div class="panel scroll block"><table><thead><tr><th>Measure</th>${list(rows,r=>`<th><a class=mint href="${r.route}">${r.company} ↗</a></th>`)}</tr></thead><tbody>
 ${list(['Founder','Role','Float cap','Liquidity proxy','Beneficial stake','Shares / units','Basis','Ownership date','Filing','Verified weight','Preliminary score / 100'],(label,i)=>`<tr><td>${label}</td>${list(rows,r=>`<td>${[r.name,r.role,usd(r.ff),usd(r.liquid),r.percent,fmt(r.shares),r.basis,r.date,sec(r),rating(r,valuationDate).coverage+'%',scoreLabel(r)][i]}</td>`)}</tr>`)}</tbody></table></div><p>Class percentages and issuer-wide ownership use different denominators. Review the linked disclosures before comparing.</p>`
 const go=a=>location.hash='#compare/'+a.filter(Boolean).join('/')
 $('.choices').onchange=()=>go([...document.querySelectorAll('.choices select')].map(s=>s.value))
 if($('#add'))$('#add').onclick=()=>go([...rows,choices[0]].map(r=>r.ticker))
}
function methodology(){
 main.innerHTML=title('Research handbook　 /　 Preliminary v2','Methodology','Follow the evidence from the original decision to the portfolio review.')+
 panel('01　Founder-led screening','<p>Review one living founder per US-listed company. Prefer the CEO, then a chair with documented responsibility for strategic decisions. Former leaders and honorary titles are excluded. Check company and SEC records for operating authority. Elon Musk has one profile. SpaceX determines his displayed score and rank. Tesla provides additional context. The index tracks both securities individually.</p><p>Estimate float cap from closing price times reported float. Estimate daily liquidity from that price times average volume over 20 sessions. Rounded vendor float and share-class treatment can affect ordering. Minimum size and liquidity thresholds have yet to be set.</p>')+
 panel('02　Eight dimensions',dimensions())+evidenceRule()+
 panel('03　Case review','<p>Save the source, speaker, publication date, original target and deadline. Compare like units and record missed targets. Interviews inform context. Reconcile earnings calls with filings and product milestones. Count each event once. No early credit for promises still outstanding.</p><p>For execution, evaluate outcome (40 points), timing (25), commercial scale (20) and sustained delivery (15). A single production peak cannot establish sustained output. Document uncertainty and require a second review for contested attribution.</p><a href="#holding/TSLA" class="more mint">Read the Tesla case →</a>')+
 panel('04　Evidence and scoring','<p>Proposed rubric: average the five latest resolved material cases per dimension. A reviewer must approve the dimension and its evidence. Preserve dated revisions. The index requires at least 80% verified weight including execution. Missing dimensions remain unrated.</p><div class=math>Score = Σ (approved score × weight) ÷ Σ approved weights</div><p>For verified index scores, normalize approved weights only. Never assign a zero to an unresolved commitment. Only information published by the cutoff is eligible. Public preliminary scores use draft indicators. They remain separate from verified scores.</p>')+
 panel('05　Portfolio review','<p>Rank the 50 eligible issuers by approved score. Select 20 at 5% each and review every six months. Monitor combined exposures by founder. A tie at the selection boundary requires resolution before publication. Preserve the portfolio and source vintages for each period.</p><p>Compare against QQQ, FDRTR and an equal-weight size control from the same universe. Align trading costs and dates for the two custom portfolios. No retrospective selections based on current ranks.</p><a class="more mint" href="#index">Explore Founder Score 20 →</a>')
}
function about(){
 main.innerHTML=title('AI 科技胖','Sources & disclosures','Independent founder research · Beta release 29 Dec 2026')+
 panel('Data provenance','<p>The initial company search used '+ext('https://companiesmarketcap.com/usa/largest-companies-in-the-usa-by-market-cap/','CompaniesMarketCap')+'. Candidate selection is incomplete. Closing prices, rounded float and average volume come from individual Stock Analysis statistics pages. Each company page links to its inputs and leadership record.</p><p>Ownership records come from dated SEC filings, including proxies, annual reports and prospectuses. Some represent a share class, offering assumption or partnership interest. Later trades may have changed the position.</p>')+
 panel('Editorial policy','<p>This site publishes dated snapshots. Updates require a new review and publication. Index rules remain under development. No portfolio has launched. This independent research is not affiliated with the issuers or benchmark providers.</p><p>Information is for research and education only. It is not a recommendation to buy or sell any security.</p>')+
 panel('Privacy','<p>This edition uses no advertising trackers, login or custom analytics. GitHub Pages serves the site and may log requests under its own '+ext('https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement','privacy statement')+'. External sources have separate policies.</p>')
}
function render(){
 if(linked&&location.hash===secondary.route)history.replaceState(null,'',primary.route)
 const page=location.hash.split('/')[0]||'#home',r=pool.find(x=>x.route===location.hash)
 if(r)profile(r);else ({'#companies':directory,'#index':indexPage,'#compare':comparison,'#methodology':methodology,'#about':about,'#connect':connect,'#credits':credits,'#ledger':ledgerPage,'#review':workingScores}[page]||home)()
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.hash===(r?'#companies':page)))
 if(r)main.querySelectorAll('.jumpFactor').forEach(b=>b.onclick=()=>{
 const detail=document.getElementById('factor-'+b.dataset.factor)
 detail.open=true;detail.querySelector('summary').focus({preventScroll:true});detail.scrollIntoView({block:'center'})
 })
 document.title=(r?.name||$('h1').textContent)+' · Founder Score'
 scrollTo(0,0)
}
onhashchange=render;render()
function exportCSV(a){
 const csv=[['Float cap rank','Company','Ticker','Founder','Role','Leadership source','Price date','Close USD','Float shares est','Float cap USD est','Avg volume 20d','Liquidity USD proxy','Market source','Ownership','Shares','Basis','As of','Filing notes','SEC source','Verified weight %','Preliminary Founder Score / 100','Related company','Related ticker','Status'],...a.map(r=>[founderRank(r),r.company,r.ticker,r.name,r.role,r.source,valuationDate,r.close,r.float,Math.round(r.ff),r.volume,Math.round(r.liquid),statsLink(r.ticker),r.percent,r.shares,r.basis,r.date,r.detail,r.url,rating(r,valuationDate).coverage,preliminaryOf(r)?.score,companion(r)?.company,companion(r)?.ticker,preliminaryOf(r)?'Preliminary':'Outside the 50'])].map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n')
 const el=document.createElement('a')
 el.href=URL.createObjectURL(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}))
 el.download='Founder-Led-50-2026-12-28.csv'
 el.click()
 setTimeout(()=>URL.revokeObjectURL(el.href),3000)
}
