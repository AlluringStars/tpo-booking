const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const {randomUUID,randomBytes,timingSafeEqual} = require('node:crypto');
const {validate,today} = require('./validation');
const rooms=[{id:'301',name:'Аудитория 301',capacity:30,equipment:'Проектор, доска'},{id:'302',name:'Аудитория 302',capacity:20,equipment:'Телевизор, доска'},{id:'401',name:'Аудитория 401',capacity:50,equipment:'Проектор, микрофон'}];
const bookings=new Map(),tokens=new Map(),duplicates=new Set();
const credentials={username:'moderator',password:process.env.DEMO_PASSWORD||'BookingDemo123'};
const send=(res,status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
const assets={'/':'index.html','/styles.css':'styles.css','/app.js':'app.js','/api-demo':'api-demo.html','/api-demo.js':'api-demo.js','/api-demo.css':'api-demo.css'};
async function readJson(req){let body='';for await(const chunk of req){body+=chunk;if(Buffer.byteLength(body)>20000)throw Object.assign(new Error('Слишком большой запрос'),{status:413});}try{return JSON.parse(body);}catch{throw Object.assign(new Error('Некорректный JSON'),{status:400});}}
function authorized(req){const match=/^Bearer (.+)$/.exec(req.headers.authorization||'');if(!match)return false;const expires=tokens.get(match[1]);if(!expires||expires<Date.now()){tokens.delete(match[1]);return false;}return true;}
function same(a,b){if(typeof a!=='string')return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
const fields=['name','phone','group','organization','room','event','responsible','responsiblePhone','participants','date','start','end'];
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost'),route=url.pathname,method=req.method;
  try{
    if(method==='GET'&&assets[route]){
      const file=assets[route],type=file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'text/javascript';
      res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'; base-uri 'none'"});return res.end(fs.readFileSync(path.join(__dirname,'public',file)));
    }
    if(route==='/api/health'&&method==='GET')return send(res,200,{status:'ok'});
    if(route==='/api/rooms'&&method==='GET')return send(res,200,{rooms,today:today()});
    if(route==='/api/login'&&method==='POST'){
      const data=await readJson(req);
      if(!data||typeof data!=='object'||!same(data.username,credentials.username)||!same(data.password,credentials.password))return send(res,401,{message:'Неверный логин или пароль'});
      const token=randomBytes(32).toString('hex');tokens.set(token,Date.now()+3600000);
      return send(res,200,{token,tokenType:'Bearer',expiresIn:3600,role:'moderator'});
    }
    if(route==='/api/bookings'&&method==='POST'){
      const data=await readJson(req),errors=validate(data,rooms);
      if(Object.keys(errors).length)return send(res,422,{errors});
      const clean=Object.fromEntries(fields.map(k=>[k,String(data[k]??'').trim()]));
      const signature=JSON.stringify([clean.phone.replace(/\D/g,''),clean.room,clean.date,clean.start,clean.end,clean.event.toLowerCase()]);
      if(duplicates.has(signature))return send(res,409,{message:'Такая заявка уже существует'});
      const booking={id:randomUUID(),...clean,status:'Отправлена'};
      duplicates.add(signature);bookings.set(booking.id,booking);
      return send(res,201,{booking,message:'Заявка успешно отправлена на рассмотрение! Ожидайте ответа от администратора'});
    }
    const match=/^\/api\/bookings\/([^/]+)(\/status)?$/.exec(route);
    if((route==='/api/bookings'&&method==='GET')||(match&&((!match[2]&&method==='GET')||(match[2]&&method==='PATCH')))){
      if(!authorized(req))return send(res,401,{message:'Требуется действительный токен Bearer'});
      if(!match)return send(res,200,{bookings:[...bookings.values()],count:bookings.size});
      const booking=bookings.get(match[1]);if(!booking)return send(res,404,{message:'Заявка не найдена'});
      if(method==='GET')return send(res,200,{booking});
      const body=await readJson(req),allowed={'Отправлена':['На рассмотрении','Отменена'],'На рассмотрении':['Одобрена','Отклонена'],'Одобрена':[],'Отклонена':[],'Отменена':[]};
      if(!body||!allowed[booking.status]?.includes(body.status))return send(res,409,{message:'Недопустимый переход статуса'});
      booking.status=body.status;return send(res,200,{booking});
    }
    if(['/api/health','/api/rooms','/api/login','/api/bookings'].includes(route)||match)return send(res,405,{message:'Метод не поддерживается'});
    return send(res,404,{message:'Не найдено'});
  }catch(e){if(!res.headersSent)return send(res,e.status||500,{message:e.status?e.message:'Внутренняя ошибка'});res.end();}
});
server.listen(Number(process.env.PORT||3000),'127.0.0.1',()=>console.log('Стенд: http://127.0.0.1:'+server.address().port));
