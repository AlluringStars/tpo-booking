const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Krasnoyarsk'});
function validPhone(value){return /^(?:8|\+7)[\d ()-]+$/.test(value)&&value.replace(/\D/g,'').length===11}
function validate(data,rooms){
  const errors={}; if(!data||typeof data!=='object'||Array.isArray(data))return {name:'Заполните обязательные поля'};
  const v=k=>typeof data[k]==='string'?data[k].trim():'';
  const required=['name','phone','group','organization','room','event','responsible','responsiblePhone','date','start','end'];
  for(const key of required)if(!v(key))errors[key]='Обязательное поле';
  for(const key of ['phone','responsiblePhone'])if(v(key)&&!validPhone(v(key)))errors[key]='Ошибка формата телефона: требуется 11 цифр, начало 8 или +7';
  for(const key of ['name','group','organization','event','responsible','participants'])if(/[<>]/.test(v(key)))errors[key]='Недопустимые символы';
  if(v('room')&&!rooms.some(r=>r.id===v('room')))errors.room='Выберите аудиторию из списка';
  const date=v('date');
  if(date){const d=new Date(date+'T00:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||isNaN(d)||d.toISOString().slice(0,10)!==date)errors.date='Некорректная дата';else if(date<today())errors.date='Дата в прошлом';}
  const time=/^(?:[01]\d|2[0-3]):[0-5]\d$/;
  for(const key of ['start','end'])if(v(key)){if(!time.test(v(key)))errors[key]='Ошибка формата времени';else if(v(key)<'08:00'||v(key)>'22:00')errors[key]='Время вне диапазона 08:00–22:00';}
  if(!errors.start&&!errors.end&&v('start')>=v('end'))errors.end='Время окончания должно быть позже начала';
  return errors;
}
module.exports={validate,today};
