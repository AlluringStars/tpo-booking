const id=x=>document.getElementById(x);
let token='',bookingId='',bookingBody=null,selection=0;
function fresh(){return {name:'Иванов Иван Иванович',phone:'89123456789',group:'БПА23-01',organization:'Студенческое объединение',room:'301',event:'Ручная проверка '+Date.now(),responsible:'Петров Пётр',responsiblePhone:'+7(912)345-67-89',participants:'',date:new Date(Date.now()+86400000).toLocaleDateString('sv-SE',{timeZone:'Asia/Krasnoyarsk'}),start:'14:00',end:'16:30'};}
const cases=[
 ['Получение аудиторий','GET','/api/rooms',null,false,200],
 ['Вход модератора','POST','/api/login',()=>({username:'moderator',password:'BookingDemo123'}),false,200],
 ['Создание заявки','POST','/api/bookings',()=>fresh(),false,201],
 ['Дубликат заявки','POST','/api/bookings',()=>bookingBody||fresh(),false,409],
 ['Некорректный телефон','POST','/api/bookings',()=>({...fresh(),phone:'8912345678'}),false,422],
 ['Вход с неверным паролем','POST','/api/login',()=>({username:'moderator',password:'incorrect'}),false,401],
 ['Заявки без токена','GET','/api/bookings',null,false,401],
 ['Заявки с неверным токеном','GET','/api/bookings',null,'fake-token',401],
 ['Пустая заявка','POST','/api/bookings',()=>({}),false,422],
 ['Границы времени','POST','/api/bookings',()=>({...fresh(),start:'08:00',end:'22:00'}),false,201],
 ['Список заявок с токеном','GET','/api/bookings',null,true,200],
 ['Заявка по ID','GET',()=>'/api/bookings/'+(bookingId||'missing'),null,true,200],
 ['Начать рассмотрение','PATCH',()=>'/api/bookings/'+(bookingId||'missing')+'/status',()=>({status:'На рассмотрении'}),true,200],
 ['Запрещённый переход','PATCH',()=>'/api/bookings/'+(bookingId||'missing')+'/status',()=>({status:'Отправлена'}),true,409],
 ['Неизвестный endpoint','GET','/api/unknown',null,false,404],
 ['Недопустимый метод','DELETE','/api/rooms',null,false,405]
];
function select(i){selection=i;const [name,method,path,body,auth,status]=cases[i];id('scenario').textContent=name;id('description').textContent='Ожидаемый HTTP-статус: '+status+(auth===true?' · выполните вход модератора сначала':'')+(i===3?' · сначала создайте заявку':'');id('method').value=method;id('url').value=typeof path==='function'?path():path;id('body').value=body?JSON.stringify(body(),null,2):'';id('authorization').value=auth===true?token:auth||'';document.querySelectorAll('.case').forEach((el,j)=>el.classList.toggle('active',i===j));}
cases.forEach((c,i)=>{const b=document.createElement('button');b.className='case';const m=document.createElement('span');m.textContent=c[1];m.className='method '+c[1];const t=document.createElement('span');t.textContent=(i+1)+'. '+c[0];b.append(m,t);b.addEventListener('click',()=>select(i));id('requests').append(b);});
id('request-form').addEventListener('submit',async e=>{e.preventDefault();const url=id('url').value;if(!url.startsWith('/api/')){id('result').textContent='Допустимы только локальные пути /api/...';return;}const method=id('method').value,headers={};if(id('authorization').value)headers.Authorization='Bearer '+id('authorization').value;const body=id('body').value;if(body&&['POST','PATCH'].includes(method))headers['Content-Type']='application/json';const start=performance.now();try{const r=await fetch(url,{method,headers,...(body&&['POST','PATCH'].includes(method)?{body}:{})});const data=await r.json();const st=id('status');st.textContent=r.status+' '+(r.statusText||'')+' · '+Math.round(performance.now()-start)+' мс';st.className=r.status<400?'ok':'error';id('result').textContent=JSON.stringify(data,null,2);if(r.ok&&data.token)token=data.token;if(r.status===201&&data.booking){bookingId=data.booking.id;bookingBody=JSON.parse(body);}}catch(err){id('result').textContent=String(err);}});
select(0);