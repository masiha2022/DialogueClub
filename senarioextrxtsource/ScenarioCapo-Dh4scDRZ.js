import{I as x}from"./InfoBox-sWM07VQK.js";import{_ as y,c as p,d as r,b as n,w as B,e as _,r as s,o as i,a,F as k,m as v,k as w}from"./app-cQfrc8k2.js";const S={name:"ScenarioCapo",components:{InfoBox:x},setup(){_({title:"سناریو کاپو | اپ مافیا",meta:[{name:"description",content:"سناریو کاپو - سناریو کاپو با سیستم رای‌گیری منحصر به فرد و انتخاب معتمد شهر. مناسب برای بازی مافیا با نقش‌های متنوع."},{name:"keywords",content:"سناریو کاپو,بازی مافیا کاپو,نقش‌های سناریو کاپو,اپلیکیشن مافیا"},{property:"og:title",content:"سناریو کاپو | اپ مافیا"},{property:"og:description",content:"سناریو کاپو - یکی از سناریوهای بازی مافیا"},{property:"og:type",content:"article"},{property:"og:url",content:"https://mafia.farid.one/scenario-capo"},{property:"twitter:title",content:"سناریو کاپو"},{property:"twitter:description",content:"سناریو کاپو - یکی از سناریوهای بازی مافیا"}],link:[{rel:"canonical",href:"https://mafia.farid.one/scenario-capo"}]})},computed:{getRoles(){const t=JSON.parse(JSON.stringify(this.Roles)),o=[];return t.forEach(e=>{e.mafia&&e.scenario.includes("کاپو")&&o.push(e)}),t.forEach(e=>{!e.mafia&&!e.solo&&e.scenario.includes("کاپو")&&o.push(e)}),t.forEach(e=>{!e.mafia&&e.solo&&e.scenario.includes("کاپو")&&o.push(e)}),console.log(o),o}}},I={class:"how-to-play"};function N(t,o,e,T,b,c){const l=s("ScenarioPageHeader"),d=s("InfoBox"),f=s("PageBox"),m=s("BackToTop");return i(),p("div",I,[r(l),o[4]||(o[4]=n()),r(f,null,{default:B(()=>[o[0]||(o[0]=a("br",null,null,-1)),o[1]||(o[1]=n()),o[2]||(o[2]=a("div",{class:"scenario-description"},[a("p",null,`
          مدل رای‌گیری روز اول با سناریوهای دیگر متفاوت است. به جای رای‌گیری
          برای تمام بازیکن‌ها، ابتدا باید معتمد شهر (دارای تفنگ کاپو) انتخاب
          شود. از سر صحبت رای‌گیری انجام می‌شود. کسی که بیشترین رای را بیاورد،
          به عنوان معتمد انتخاب می‌شود. معتمد صحبت می‌کند و بعد دو نفر را به
          عنوان تارگت مشخص می‌کند. بلافاصله شب موقت صورت می‌گیرد. تیم مافیا
          بیدار می‌شوند و به دستور دان مافیا یک گلوله مشقی و یک گلوله جنگی در
          تفنگ معتمد (با تعیین اولویت: اولین تیر جنگی یا دومین تیر جنگی) قرار
          می‌دهند. دو نفری که وارد دفاعیه شدند، دفاع می‌کنند (تارگت کاوری وجود
          ندارد) و بعد معتمد تصمیم می‌گیرد تیر را شلیک کند. می‌تواند هر کدام از
          تیرهایش را که خواست هوایی شلیک کند. اگر تیر اول مشقی بود، می‌تواند تیر
          دوم را شلیک کند، اما نمی‌تواند به یک نفر دوبار شلیک کند. ساید کسی که
          تفنگ جنگی خورده است توسط گرداننده خوانده می‌شود. هنگام گان زدن معتمد،
          اکت ممنوع است.
        `)],-1)),o[3]||(o[3]=n()),a("div",null,[(i(!0),p(k,null,v(c.getRoles,(u,g)=>(i(),w(d,{key:g,class:"static",role:u},null,8,["role"]))),128))])]),_:1}),o[5]||(o[5]=n()),r(m,{bottom:"20px",right:"20px",visibleoffset:"600"})])}const P=y(S,[["render",N],["__scopeId","data-v-68627ed6"]]);export{P as default};
