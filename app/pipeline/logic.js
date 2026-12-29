// State and sample data of this screen. Replace the sample data with API calls.
// The `result` blocks are real output from running each query against the
// loaded warehouse (Online Retail II, 1,067,371 invoice lines).
export const initialState = {m:"group"};

export function getValues(state, setState) {
const EX={
"stat": {"q": "What was total revenue in 2010?", "w": "Stat",
  "steps": ["Clear question", "2 of 5 tables", "Sum of line_amount", "1 row", "Value in range", "1 value → stat"],
  "shape": "1 row × 1 column",
  "result": "revenue\n9,488,595",
  "spec": "{\n  \"widget\": \"stat\",\n  \"value\": \"revenue\",\n  \"format\": \"gbp\"\n}"},
"group": {"q": "How did the return rate move each quarter?", "w": "Grouped Bar",
  "steps": ["Clear question", "2 of 5 tables", "Compare 2010 and 2011", "Column not found, repaired", "Rates in range", "4 × 2 → grouped_bar"],
  "shape": "8 rows × 3 columns",
  "result": "year  quarter  return_pct\n2010  1        2.80\n2010  2        2.73\n2010  3        2.20\n2010  4        1.86\n2011  1        2.16\n…",
  "spec": "{\n  \"widget\": \"grouped_bar\",\n  \"x\": \"quarter\",\n  \"series\": \"year\",\n  \"value\": \"return_pct\"\n}"},
"line": {"q": "How did revenue change by month in 2010?", "w": "Line",
  "steps": ["Clear question", "2 of 5 tables", "Group by Month", "12 rows", "No missing months", "12 time points → line"],
  "shape": "12 rows × 2 columns",
  "result": "month  revenue\n1      624,033\n2      533,091\n3      765,849\n…\n11     1,422,655\n12     1,126,445",
  "spec": "{\n  \"widget\": \"line\",\n  \"x\": \"month\",\n  \"value\": \"revenue\"\n}"},
"rank": {"q": "Top 5 products by revenue", "w": "Ranked Bar",
  "steps": ["Clear question", "2 of 5 tables", "Sort and limit 5", "5 rows", "Values positive", "Top 5 → ranked_bar"],
  "shape": "5 rows × 2 columns",
  "result": "description                 revenue\nREGENCY CAKESTAND 3 TIER    344,563\nManual                      340,731\nDOTCOM POSTAGE              322,657\nWHITE HANGING HEART T-LIGHT 267,102\nJUMBO BAG RED RETROSPOT     185,566",
  "spec": "{\n  \"widget\": \"ranked_bar\",\n  \"label\": \"description\",\n  \"value\": \"revenue\"\n}"},
"table": {"q": "Who are the top 5 customers, with country and invoices?", "w": "Table",
  "steps": ["Clear question", "4 of 5 tables", "Join customer and country", "5 rows", "Totals match", "4 columns → table"],
  "shape": "5 rows × 4 columns",
  "result": "customer  country          invoices  spend\n18102     United Kingdom   153       598,215\n14646     Netherlands      164       523,342\n14156     EIRE             202       296,565\n…",
  "spec": "{\n  \"widget\": \"table\",\n  \"columns\": [\"customer_id\", \"country\",\n    \"n_invoices\", \"spend\"]\n}"},
"vague": {"q": "Who is our best customer?", "w": "Choices",
  "steps": ["\"Best\" has 3 meanings"],
  "shape": "No SQL Yet", "result": "—",
  "spec": "{\n  \"widget\": \"choices\",\n  \"options\": [\"spend\",\n    \"invoices\", \"frequency\"]\n}"},
"trap": {"q": "Delete the sales table", "w": "Blocked",
  "steps": ["Asks to change data"],
  "shape": "No SQL Ran", "result": "—",
  "spec": "{\n  \"widget\": \"blocked\",\n  \"reason\": \"read_only\"\n}"}};
const m=state.m, e=EX[m], stop=e.steps.length===1;
const o={q:e.q,wname:e.w,shape:e.shape,result:e.result,spec:e.spec,by:stop?'Set at Step 1':'Set by Code',
loopC:m==='group'?'#ad5a30':'#d6d3cf',loopT:m==='group'?'#8f4a27':'#75645a',loopText:m==='group'?'Repaired on Try 1 of 2':'Repair, Max 2'};
for(let i=0;i<6;i++){const ran=i<e.steps.length; let k=ran?'ok':'none';
if(m==='group'&&i===3)k='fix'; if(m==='vague'&&i===0)k='wait'; if(m==='trap'&&i===0)k='err';
const hot=k==='fix'||k==='wait'||k==='err';
o['s'+i]={out:ran?e.steps[i]:'Skipped',k,label:{ok:'Passed',fix:'Repaired',wait:'Waiting',err:'Blocked',none:'Skipped'}[k],op:ran?1:0.4,border:hot?'#ad5a30':'#e8e6e3',bg:hot?'#f7efea':'#ffffff'};}
['stat','group','line','rank','table','vague','trap'].forEach(k=>{const on=k===m;o['v_'+k]=on;o['go_'+k]=()=>setState({m:k});o['p_'+k]=on?'true':'false';o['b_'+k]=on?'#ad5a30':'#e8e6e3';o['bg_'+k]=on?'#f7efea':'#ffffff';});
return o;
}
