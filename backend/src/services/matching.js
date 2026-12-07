const days=['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
function minutes(t){if(typeof t!=='string'||!/^([01]\d|2[0-3]):[0-5]\d$/.test(t))throw Error('Times must use HH:MM');const [h,m]=t.split(':').map(Number);return h*60+m;}
function validate(p,driver){if(!p||typeof p.id!=='string'||!p.id.trim()||!days.includes(p.day)||typeof p.area!=='string'||!p.area.trim())throw Error('Each trip needs id, day and area');if(driver){if(!Number.isInteger(p.seats)||p.seats<1||p.seats>8)throw Error('Seats must be 1–8');minutes(p.arrival);}else{if(minutes(p.earliestArrival)>minutes(p.latestArrival))throw Error('Invalid passenger arrival window');}}
export function match(body){
 const {drivers,passengers}=body??{};
 if(!Array.isArray(drivers)||!Array.isArray(passengers)||drivers.length>200||passengers.length>500)throw Error('Provide drivers and passengers arrays (max 200/500)');
 drivers.forEach(p=>validate(p,true));passengers.forEach(p=>validate(p,false));
 const ids=[...drivers,...passengers].map(p=>p.id);if(new Set(ids).size!==ids.length)throw Error('Trip IDs must be unique');
 const groups=drivers.map(d=>({driverId:d.id,day:d.day,arrival:d.arrival,seats:d.seats,passengers:[]}));
 const candidates=passengers.map(p=>({p,options:drivers.map((d,i)=>({d,i})).filter(({d})=>d.day===p.day&&d.area.trim().toLowerCase()===p.area.trim().toLowerCase()&&minutes(d.arrival)>=minutes(p.earliestArrival)&&minutes(d.arrival)<=minutes(p.latestArrival)).sort((a,b)=>minutes(b.d.arrival)-minutes(a.d.arrival)||a.d.id.localeCompare(b.d.id))})).sort((a,b)=>a.options.length-b.options.length||a.p.id.localeCompare(b.p.id));
 const unmatched=[];
 for(const {p,options} of candidates){const option=options.find(({i})=>groups[i].passengers.length<groups[i].seats);if(!option)unmatched.push(p.id);else groups[option.i].passengers.push(p.id);}
 return {algorithm:'greedy-baseline',groups,unmatched,matchedCount:passengers.length-unmatched.length};
}
