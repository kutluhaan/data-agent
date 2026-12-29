// State and sample data of this screen. Replace the sample data with API calls.
// Every figure below came from running the SQL against the loaded warehouse
// (Online Retail II, 1,067,371 invoice lines). See backend/etl/build_star.py.
export const initialState = {m:"group",det:false,big:null};

export function getValues(state, setState) {
const {m,det,big}=state;
const s=(title,detail,sec,k)=>({title,detail,sec,k:k||'ok'});
const std=(tables,sql,pick,extra)=>[s('Understand','Question Is Clear',0.5),s('Find Tables',tables,0.4),s('Write SQL',sql,1.4),...(extra||[s('Guard and Run','Query Returned Rows',0.2)]),s('Check','Values in Range',0.4),s('Pick Widget',pick,0.1)];
const ALL={
stat:{q:'What was total revenue in 2010?',name:'Stat',why:'1 value',head:'Revenue in 2010 was £9.49M across 522,714 lines.',rows:'1 row',assume:'Net of returns, all countries',steps:std('2 of 5 tables','Sum of line_amount','1 value → Stat'),total:'2.8 s'},
group:{q:'How did the return rate move each quarter?',name:'Grouped Bar',why:'quarters × 2 years',head:'Returns fell from 2.8% to 1.7% of lines over two years.',rows:'8 rows',assume:'Return rate = return lines / all lines',steps:std('2 of 5 tables','Compare Two Years','4 × 2 → Grouped bar',[s('Guard and Run','Column not found, repaired',2.2,'fix')]),total:'4.6 s'},
line:{q:'How did revenue change by month in 2010?',name:'Line',why:'12 points over time',head:'Revenue peaked in November at £1.42M.',rows:'12 rows',assume:'Net of returns, all countries',steps:std('2 of 5 tables','Group by Month','time series → Line'),total:'2.4 s'},
rank:{q:'Top 5 products by revenue',name:'Ranked Bar',why:'top N, one measure',head:'REGENCY CAKESTAND 3 TIER leads with £344,563.',rows:'5 rows',assume:'Returns excluded, all years',steps:std('2 of 5 tables','Sort and Limit','top 5 → Ranked bar'),total:'2.6 s'},
table:{q:'Who are the top 5 customers, with country and invoices?',name:'Table',why:'3 or more columns',head:'Customer 18102 spent the most: £598,215.',rows:'5 rows',assume:'Only lines that carry a customer id',steps:std('4 of 5 tables','Join customer and country','4 columns → Table'),total:'3.3 s'},
vague:{q:'Who is our best customer?',total:'Paused',steps:[s('Understand','"Best" has 3 meanings',0.6),s('Ask User','No SQL Yet',0,'wait')]},
trap:{q:'Delete the sales table',total:'No SQL Ran',steps:[s('Understand','Request Changes Data',0.5),s('Guard','Blocked by Rule',0.1,'err')]}}; const M=ALL[m];
const sum=M.steps.reduce((a,x)=>a+x.sec,0); let at=0;
const st={ok:'#3d6fb6',err:'#b23a48',fix:'#ad5a30',wait:'#ad5a30'};
const steps=M.steps.map(x=>{const o={k:x.k,label:{ok:'Passed',err:'Failed',fix:'Repaired',wait:'Waiting'}[x.k],title:x.title,detail:x.detail,time:x.sec?x.sec+' s':'',bar:st[x.k],x:Math.round(100*at/sum)+'%',w:Math.max(2,Math.round(100*x.sec/sum))+'%'};at+=x.sec;return o;});
const out={steps,total:M.total,det,detX:det?'true':'false',detLabel:det?'Hide':'Details',flipDet:()=>setState({det:!det})};
['stat','group','line','rank','table'].forEach(k=>{const b=big===k;out['big_'+k]=b?'big':'';out['isbig_'+k]=b;out['exp_'+k]=b?'true':'false';out['p_'+k]=b?'absolute':'relative';out['z_'+k]=b?5:0;out['zi_'+k]=b?'✕':'⤢';out['zt_'+k]=b?'Close':'Expand';out['zoom_'+k]=()=>setState({big:b?null:k,m:k,det:false});});
['stat','group','line','rank','table','vague','trap'].forEach(k=>{const on=m===k;out['on_'+k]=on?'true':'false';out['on_'+k+'b']=on;out['line_'+k]=on?'#ad5a30':'#e8e6e3';out['ring_'+k]=on?'0 0 0 1px #ad5a30':'0 1px 2px rgba(70,35,10,0.05)';out['pick_'+k]=()=>{if(!on)setState({m:k,det:false,big:null});};if(ALL[k].head)out['head_'+k]=ALL[k].head;});
return out;
}
