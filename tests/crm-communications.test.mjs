import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html=readFileSync(new URL('../crm/client.html',import.meta.url),'utf8');
const src=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1];
const a=src.indexOf('let pendingComm='),b=src.indexOf('const {data:followStaff}',a);assert(a>=0&&b>a);
const handler=src.slice(a,b);
function fixture({failTask=false,failLast=false,lostActivity=false,forbid=false,newer=false}={}){
 const els=Object.fromEntries(['commType','commOutcome','commNote','commFollow','followAssignee','callClient','textClient','emailClient','logComm','email','phone','lastContact','first','last'].map(k=>[k,{value:'',disabled:false,textContent:'',onclick:null}]));
 Object.assign(els.commType,{value:'Email'});Object.assign(els.commOutcome,{value:'Completed / sent'});els.email.value='example@example.test';els.phone.value='(555) 555-0100';els.commNote.value='synthetic note';els.commFollow.value='2027-01-06T10:00';els.followAssignee.value='staff-va';els.first.value='Example';els.last.value='Client';const records={activities:[],tasks:[]},alerts=[],location={href:''};let last=newer?'2099-01-01T00:00:00Z':null,updates=0,checks=0;
 const db={from(table){return {async insert(row){if(forbid)return{error:{message:'not authorized',code:'42501'}};if(table==='tasks'&&failTask){failTask=false;return{error:{message:'task unavailable'}};}if(records[table].some(x=>x.id===row.id))return{error:{message:'duplicate',code:'23505'}};records[table].push(row);if(table==='activities'&&lostActivity){lostActivity=false;return{error:{message:'response lost'}};}return{error:null};},update(payload){return{eq(){return{async or(){if(failLast){failLast=false;return{error:{message:'update unavailable'}};}if(!last||Date.parse(last)<Date.parse(payload.last_contact_at)){updates++;last=payload.last_contact_at;}return{error:null};}};}}},select(){let key=null;const chain={eq(k,v){if(k==='id')key=v;return chain;},async maybeSingle(){checks++;return{data:table==='contacts'?{last_contact_at:last}:records[table].find(x=>x.id===key)||null,error:null};}};return chain;}}}};
 new Function('$','sb','id','p','location','alert','loadNotes','loadTasks','dt',handler)(k=>els[k],db,'contact-example',{id:'staff-owner'},location,v=>alerts.push(v),async()=>{},async()=>{},v=>v);
 return {els,records,alerts,location,click:()=>els.logComm.onclick(),get last(){return last},get updates(){return updates},get checks(){return checks}};
}
{
 const f=fixture({failTask:true});f.els.emailClient.onclick();assert.match(f.location.href,/^mailto:/);assert.equal(f.records.activities.length,0);await f.click();assert.equal(f.records.activities.length,1);assert.equal(f.updates,1);assert.equal(f.records.tasks.length,0);assert.equal(f.els.logComm.textContent,'Retry remaining save');const initial=f.last;await f.click();assert.equal(f.records.activities.length,1);assert.equal(f.updates,1);assert.equal(f.last,initial);assert.equal(f.records.tasks.length,1);assert.equal(f.records.tasks[0].assigned_to,'staff-va');await f.click();assert.equal(f.records.activities.length,1);
}
{
 const f=fixture({failLast:true});await f.click();assert.equal(f.records.activities.length,1);assert.equal(f.updates,0);await f.click();assert.equal(f.records.activities.length,1);assert.equal(f.updates,1);assert.equal(f.records.tasks.length,1);
}
{
 const f=fixture({lostActivity:true});await f.click();assert.equal(f.records.activities.length,1);assert.equal(f.updates,0);await f.click();assert.equal(f.records.activities.length,1);assert.equal(f.updates,1);assert.equal(f.records.tasks.length,1);
}
for(const outcome of ['Attempted / no answer','Cancelled / not sent']){
 const f=fixture();f.els.commOutcome.value=outcome;f.els.commFollow.value='';await f.click();assert.equal(f.records.activities.length,1);assert.match(f.records.activities[0].body,new RegExp(outcome));assert.equal(f.updates,0);assert.equal(f.records.tasks.length,0);
}
{
 const f=fixture({forbid:true});await f.click();assert.equal(f.records.activities.length,0);assert.equal(f.updates,0);assert.equal(f.records.tasks.length,0);assert.equal(f.alerts.length,1);
}
{
 const f=fixture({newer:true});await f.click();assert.equal(f.last,'2099-01-01T00:00:00Z');assert.equal(f.updates,0);assert.equal(f.records.tasks.length,1);
}
{
 const f=fixture();f.els.email.value='bad';f.els.emailClient.onclick();assert.equal(f.location.href,'');f.els.callClient.onclick();assert.equal(f.location.href,'tel:5555550100');f.els.textClient.onclick();assert.equal(f.location.href,'sms:5555550100');assert.equal(f.records.activities.length,0);await Promise.all([f.click(),f.click()]);assert.equal(f.records.activities.length,1);assert.equal(f.records.tasks.length,1);
}
console.log('PASS: launch without writes, missing email, calls/text, duplicate click, task failure retry, last-contact failure retry, lost activity response, attempted/cancelled, denied access, newer timestamp, assigned VA.');
