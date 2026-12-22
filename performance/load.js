import http from 'k6/http';
import { check } from 'k6';
import exec from 'k6/execution';

const mode = __ENV.PROFILE || 'load';
if (!['load', 'stress', 'smoke'].includes(mode)) throw new Error('Unknown profile');
const base = __ENV.BASE_URL;
if (!/^http:\/\/127\.0\.0\.1:[0-9]+$/.test(base || '')) throw new Error('Only local test server allowed');
const load = [[15,50],[180,50],[15,0]];
const stress = [[15,50],[20,50],[15,100],[20,100],[15,200],[30,200],[10,0]];
const profile = mode === 'smoke' ? [[2,5],[5,5],[2,0]] : mode === 'load' ? load : stress;
function scenario(fn, fraction) {
  return {executor:'ramping-arrival-rate', exec:fn, startRate:0, timeUnit:'1s',
    preAllocatedVUs: fn === 'rooms' ? 30 : 15, maxVUs: fn === 'rooms' ? 160 : 80,
    stages: profile.map(([seconds,rate])=>({duration:seconds+'s',target:Math.round(rate*fraction)})),
    gracefulStop:'5s'};
}
export const options = {
  scenarios:{rooms:scenario('rooms',.8),booking:scenario('booking',.2)},
  thresholds:{
    http_req_duration:['p(95)<2000'],
    'http_req_duration{scenario:rooms}':['p(95)<2000'],
    'http_req_duration{scenario:booking}':['p(95)<2000'],
    http_req_failed:['rate<0.01'],
    checks:['rate>0.99'],
    dropped_iterations:['count==0'],
  },
  summaryTrendStats:['avg','min','med','max','p(95)','p(99)'],
  discardResponseBodies:false,
};
export function rooms() {
  const r=http.get(base+'/api/rooms',{tags:{name:'GET /api/rooms'},timeout:'5s'});
  check(r,{'GET status 200':x=>x.status===200,'GET rooms nonempty':x=>{try{return Array.isArray(x.json('rooms'))&&x.json('rooms').length>0;}catch{return false;}}});
}
export function booking() {
  const event='Load '+exec.scenario.iterationInTest;
  const data={name:'Test User',phone:'89123456789',group:'TEST-01',organization:'Test group',room:'301',event,
    responsible:'Test Manager',responsiblePhone:'89123456789',participants:'',date:new Date(Date.now()+3*86400000).toISOString().slice(0,10),start:'14:00',end:'16:30'};
  const r=http.post(base+'/api/bookings',JSON.stringify(data),{headers:{'Content-Type':'application/json'},tags:{name:'POST /api/bookings'},timeout:'5s'});
  check(r,{'POST status 201':x=>x.status===201,'POST booking id and status':x=>{try{return !!x.json('booking.id')&&x.json('booking.status')==='Отправлена';}catch{return false;}}});
}
export function handleSummary(data) {
  return {[__ENV.SUMMARY_PATH]:JSON.stringify(data,null,2),stdout:JSON.stringify({metrics:data.metrics},null,2)+'\n'};
}
