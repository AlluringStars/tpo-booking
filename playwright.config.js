const {defineConfig}=require('playwright/test');
const port=process.env.TEST_PORT||3100;
module.exports=defineConfig({testDir:'./tests',workers:2,timeout:30000,reporter:[['list'],['./evidence-reporter.js'],['html',{open:'never'}],['json',{outputFile:'results.json'}]],use:{baseURL:'http://127.0.0.1:'+port,browserName:'chromium',headless:true,screenshot:'only-on-failure',trace:'retain-on-failure',viewport:{width:1440,height:1000},...(process.env.BROWSER_PATH?{launchOptions:{executablePath:process.env.BROWSER_PATH,args:['--disable-crash-reporter','--disable-breakpad']}}:{})},webServer:{command:'node server.js',url:'http://127.0.0.1:'+port+'/api/health',reuseExistingServer:false,env:{PORT:String(port)}}});

