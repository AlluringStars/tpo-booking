const {test,expect}=require('playwright/test');
const {BookingPage}=require('../pages/BookingPage');
let booking;
test.beforeEach(async({page})=>{booking=new BookingPage(page);await booking.open();});
test('TC-01 Smoke: корректная заявка',async({page},info)=>{await booking.fill();await booking.submit();await booking.expectSuccess();await page.screenshot({path:info.outputPath('success.png'),fullPage:true});});
const cases=[
 ['TC-02 Negative: пустой телефон',{phone:''},'phone','Обязательное поле'],
 ['TC-03 Boundary: телефон 10 цифр',{phone:'8912345678'},'phone','Ошибка формата телефона'],
 ['TC-04 Boundary: телефон 12 цифр',{phone:'891234567890'},'phone','Ошибка формата телефона'],
 ['TC-05 Negative: буквы в телефоне',{phone:'8912abc6789'},'phone','Ошибка формата телефона'],
 ['TC-06 Negative: неверное начало телефона',{phone:'91234567890'},'phone','Ошибка формата телефона'],
 ['TC-07 Negative: дата в прошлом',{date:'2020-01-01'},'date','Дата в прошлом'],
 ['TC-08 Boundary: время начала 07:59',{start:'07:59'},'start','Время вне диапазона'],
 ['TC-09 Negative: начало позже окончания',{start:'16:00',end:'14:00'},'end','Время окончания должно быть позже начала'],
 ['TC-10 Boundary: окончание 22:01',{end:'22:01'},'end','Время вне диапазона'],
 ['TC-13 Negative: пустое название мероприятия',{event:''},'event','Обязательное поле']
];
for(const [name,values,field,message] of cases)test(name,async({page},info)=>{await booking.fill(values);await booking.submit();await booking.expectError(field,message);if(field==='phone'&&values.phone==='8912345678')await page.screenshot({path:info.outputPath('validation.png'),fullPage:true});});
test('TC-11 Boundary: время 08:00–22:00',async()=>{await booking.fill({start:'08:00',end:'22:00'});await booking.submit();await booking.expectSuccess();});
test('TC-12 Positive: время 08:01–21:59',async()=>{await booking.fill({start:'08:01',end:'21:59'});await booking.submit();await booking.expectSuccess();});
test('TC-14 Security: попытка XSS в названии',async({page})=>{await booking.fill({event:'<img src=x onerror=alert(1)>'});await booking.submit();await booking.expectError('event','Недопустимые символы');await expect(page.locator('img')).toHaveCount(0);});
