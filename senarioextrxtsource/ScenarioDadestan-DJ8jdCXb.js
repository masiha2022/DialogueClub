import{I as g}from"./InfoBox-sWM07VQK.js";import _ from"./characters-BwLNsjrS.js";import{_ as x,c as l,d as s,b as t,w as B,e as k,r,o as c,a as o,F as w,m as y,k as b}from"./app-cQfrc8k2.js";const h={name:"ScenarioDadestan",components:{InfoBox:g},setup(){const n="سناریو دادستان | اپ مافیا",e="راهنمای دادستان وین کامپلکس برای ۱۰ بازیکن با ۳ مافیا و ۷ شهروند، توانایی نقش‌ها، ترتیب شب و قوانین دفاعیه‌ی روز اول.",a="https://mafia.farid.one/scenario-dadestan";k({title:n,meta:[{name:"description",content:e},{property:"og:type",content:"article"},{property:"og:title",content:n},{property:"og:description",content:e},{property:"og:url",content:a},{name:"twitter:title",content:n},{name:"twitter:description",content:e}],link:[{rel:"canonical",href:a}]})},computed:{getRoles(){return _.filter(n=>n.scenario.includes("دادستان")).sort((n,e)=>Number(e.mafia)-Number(n.mafia))}}},v={class:"how-to-play"};function I(n,e,a,N,T,p){const d=r("ScenarioPageHeader"),m=r("InfoBox"),u=r("PageBox"),f=r("BackToTop");return c(),l("div",v,[s(d),e[2]||(e[2]=t()),s(u,null,{default:B(()=>[e[0]||(e[0]=o("div",{class:"scenario-description"},[o("p",null,`
          دادستان، سناریوی ده‌نفره‌ی وین کامپلکس، با ۳ مافیا و ۷ شهروند بازی می‌شود.
          دو نفر از شهروندها نقش «شهر ساده» دارند.
        `),t(),o("h2",null,"نیمروز اول و دفاعیه"),t(),o("p",null,`
          در پایان روز اول، پیش از رای‌گیری، دادستان یک نفر را برای دفاع انتخاب می‌کند.
          سپس تردست می‌تواند به یک بازیکن غیر از خودش امان‌نامه بدهد.
          اگر هر دو یک نفر را انتخاب کنند، امان‌نامه اثر انتخاب دادستان را خنثی می‌کند.
        `),t(),o("p",null,`
          در رای‌گیری عادی روز اول، ۵ رای یا بیشتر برای ورود به دفاعیه کافی است.
          اگر خود دادستان به دفاعیه برود، انتخابش لغو می‌شود. اگر هدف او با رای عادی
          به دفاعیه برسد، گرداننده انتخاب دادستان را اعلام نمی‌کند. در غیر این صورت،
          اگر انتخاب هنوز معتبر باشد، گرداننده هدف را هم به دفاعیه می‌فرستد.
        `),t(),o("h2",null,"اجرای شب"),t(),o("p",null,`
          پناه‌بان پیش از تیم مافیا بیدار می‌شود تا بازیکنی که پناه را پذیرفته،
          همان شب از توانایی خودش استفاده نکند. گرداننده انتخاب تردست را پیش از
          پاسخ به کارآگاه و پناه و نجات دکتر را پیش از اعلام نتیجه‌ی شلیک‌ها در نظر می‌گیرد.
        `),t(),o("a",{href:"https://www.youtube.com/watch?v=HiJRI7zdJJ4",target:"_blank",rel:"noopener noreferrer"},"آموزش سناریوی دادستان از وین کامپلکس")],-1)),e[1]||(e[1]=t()),(c(!0),l(w,null,y(p.getRoles,i=>(c(),b(m,{key:i.id,class:"static",role:i},null,8,["role"]))),128))]),_:1}),e[3]||(e[3]=t()),s(f,{bottom:"20px",right:"20px",visibleoffset:"600"})])}const J=x(h,[["render",I]]);export{J as default};
