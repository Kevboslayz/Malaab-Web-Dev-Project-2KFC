import { chromium } from 'playwright-core'
const FE='https://malaab-web-dev-project-2-kfc.vercel.app', API='https://malaab-api.onrender.com'
const b=await chromium.launch({executablePath:'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',headless:true,args:['--no-sandbox']})
const p=await b.newPage({viewport:{width:1280,height:900}})
const errs=[],calls=new Set()
p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,180))})
p.on('request',r=>{if(r.url().startsWith(API))calls.add(new URL(r.url()).pathname)})
const out=[];const say=(n,ok,d='')=>out.push(`${ok?'PASS':'FAIL'}  ${n}${d?' :: '+d:''}`)
async function open(path){const r=await p.goto(FE+path,{waitUntil:'domcontentloaded',timeout:120000});await p.locator('main').first().waitFor({state:'visible',timeout:60000});await p.waitForTimeout(1200);return r}
async function signIn(email,next='/'){
  await open(`/signin?next=${encodeURIComponent(next)}`)
  await p.getByLabel('University email').fill(email);await p.getByLabel('Password').fill('malaab2026')
  await p.getByRole('button',{name:'Sign in',exact:true}).click()
  await p.waitForURL(u=>!u.pathname.startsWith('/signin'),{timeout:60000})
}
async function signOut(){const btn=p.getByRole('button',{name:'Sign out'});if(await btn.count())await btn.click()}

await open('/');say('home cards',(await p.locator('li.group').count())>=1)
await open('/games');say('browse 5 games',(await p.locator('li.group').count())===5)
say('browser calls API',calls.size>0,[...calls].slice(0,5).join(', '))
await open('/venues/v1');say('venue loads',(await p.locator('h1').innerText()).toUpperCase().includes('DEKWANEH'))
say('venue games',(await p.locator('li.group').count())>=1)

await open('/games/g1')
say('game detail roster',(await p.locator('main').innerText()).toUpperCase().includes('THE ROSTER'))
say('signed-out action',await p.getByRole('link',{name:'Sign in',exact:true}).last().count()>0)

await signIn('demo.player@lau.edu','/games/g1')
await p.getByRole('heading',{name:'The roster'}).waitFor({state:'visible'})
say('full game join queue action',await p.getByRole('button',{name:'Join the queue'}).count()>0)
await p.getByRole('button',{name:'Join the queue'}).click();await p.waitForTimeout(1200)
say('queue notice',(await p.locator('[role="status"]').innerText()).toUpperCase().includes('QUEUE'))
say('own slot marked',(await p.locator('main').innerText()).toUpperCase().includes('YOU'))
await p.getByRole('button',{name:'Leave the queue'}).click()
await p.getByRole('dialog').getByRole('button',{name:'Leave queue'}).click();await p.waitForTimeout(1200)
say('leave queue notice',(await p.locator('[role="status"]').innerText()).toUpperCase().includes('LEFT THE QUEUE'))

await open('/games/g6')
await p.getByRole('button',{name:'Join this game'}).click();await p.waitForTimeout(1200)
say('confirmed join',(await p.locator('main').innerText()).toUpperCase().includes('YOU ARE PLAYING'))
await p.getByRole('button',{name:'Drop out'}).click()
await p.getByRole('dialog').getByRole('button',{name:'Drop out'}).click();await p.waitForTimeout(1200)
say('drop out notice',(await p.locator('[role="status"]').innerText()).toUpperCase().includes('DROPPED OUT'))

await signOut();await signIn('christian.nehman@lau.edu','/games/g1')
await p.getByRole('heading',{name:'The roster'}).waitFor({state:'visible'})
say('owner edit link',await p.getByRole('link',{name:'Edit game'}).count()>0)
say('owner remove controls',await p.getByRole('button',{name:/Remove .* from the roster/}).count()>0)
await p.getByRole('link',{name:'My games',exact:true}).first().click();await p.waitForURL('**/my-games/playing');await p.waitForTimeout(1500)
say('playing loads',(await p.locator('main').innerText()).toUpperCase().includes('MY GAMES'))

for(const code of [400,401,403,404,500,503]){await open(`/error/${code}`);say(`status ${code}`,(await p.locator('main').innerText()).includes(code))}
await open('/no-such-page');say('404 screen',(await p.locator('main').innerText()).toUpperCase().includes('NOTHING ON THIS PITCH'))
await p.setViewportSize({width:390,height:844});await open('/games')
say('390px no overflow',!(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth+2)))
say('no console errors',errs.length===0,errs.slice(0,3).join(' | '))
console.log(out.join('\n'))
await b.close()
