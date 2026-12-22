const {expect}=require('playwright/test');
class BookingPage {
  constructor(page){this.page=page;this.result=page.getByTestId('result');}
  async open(){await this.page.goto('/');await expect(this.page.getByRole('option',{name:'Аудитория 301'})).toBeAttached();}
  field(name){return this.page.getByTestId(name);}
  error(name){return this.page.getByTestId('error-'+name);}
  async fill(overrides={}){const tomorrow=new Date(Date.now()+86400000).toLocaleDateString('sv-SE',{timeZone:'Asia/Krasnoyarsk'});const values={name:'Иванов Иван Иванович',phone:'89123456789',group:'БПА23-01, ИИТК',organization:'Студенческое объединение',room:'301',event:'Рабочая встреча',responsible:'Петров Пётр Петрович',responsiblePhone:'+7(912)345-67-89',participants:'',date:tomorrow,start:'14:00',end:'16:30',...overrides};for(const [key,value] of Object.entries(values)){if(key==='room')await this.field(key).selectOption(value);else await this.field(key).fill(value);}}
  async submit(){await this.page.getByRole('button',{name:'Отправить заявку'}).click();}
  async expectSuccess(){await expect(this.result).toContainText('Заявка успешно отправлена на рассмотрение');await expect(this.result).toContainText('Статус: Отправлена');}
  async expectError(field,message){await expect(this.error(field)).toContainText(message);await expect(this.result).toHaveText('Проверьте данные заявки');}
}
module.exports={BookingPage};