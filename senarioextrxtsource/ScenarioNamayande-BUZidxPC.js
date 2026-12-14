import{I as g}from"./InfoBox-sWM07VQK.js";import{_ as x,c as i,d as r,b as e,w as B,e as _,r as s,o as l,a as o,F as k,m as N,k as v}from"./app-cQfrc8k2.js";const w={name:"ScenarioNamayande",components:{InfoBox:g},setup(){_({title:"سناریو نماینده | اپ مافیا",meta:[{name:"description",content:"سناریو نماینده - سناریو نماینده با انتخاب نمایندگان و رای‌گیری ویژه. مناسب برای بازی مافیا با نقش‌های متنوع."},{name:"keywords",content:"سناریو نماینده,بازی مافیا نماینده,نقش‌های سناریو نماینده,اپلیکیشن مافیا"},{property:"og:title",content:"سناریو نماینده | اپ مافیا"},{property:"og:description",content:"سناریو نماینده - یکی از سناریوهای بازی مافیا"},{property:"og:type",content:"article"},{property:"og:url",content:"https://mafia.farid.one/scenario-namayande"},{property:"twitter:title",content:"سناریو نماینده"},{property:"twitter:description",content:"سناریو نماینده - یکی از سناریوهای بازی مافیا"}],link:[{rel:"canonical",href:"https://mafia.farid.one/scenario-namayande"}]})},computed:{getRoles(){const a=JSON.parse(JSON.stringify(this.Roles)),n=[];return a.forEach(t=>{t.mafia&&t.scenario.includes("نماینده")&&n.push(t)}),a.forEach(t=>{!t.mafia&&!t.solo&&t.scenario.includes("نماینده")&&n.push(t)}),a.forEach(t=>{!t.mafia&&t.solo&&t.scenario.includes("نماینده")&&n.push(t)}),console.log(n),n}}},S={class:"how-to-play"};function b(a,n,t,I,T,p){const c=s("ScenarioPageHeader"),d=s("InfoBox"),u=s("PageBox"),f=s("BackToTop");return l(),i("div",S,[r(c),n[4]||(n[4]=e()),r(u,null,{default:B(()=>[n[0]||(n[0]=o("br",null,null,-1)),n[1]||(n[1]=e()),n[2]||(n[2]=o("div",{class:"scenario-description"},[o("p",null,`
          تیم مافیا (مختص به رئیس نیست) یک‌بار در طول بازی می‌تواند به جای شات،
          ناتویی کند. نکته مهم این است که اگر شخصی که ناتویی می‌شود مین جلویش
          باشد و تیم مافیا خنثی‌سازی نکنند، مین منفجر خواهد شد. پس هنگام ناتویی،
          تیم مافیا باید در مورد خنثی‌سازی تصمیم‌گیری کند.
        `),e(),o("p",null,`
          یک‌بار هم به همراه شاتی که می‌زنند می‌توانند عملیات خنثی‌سازی بمب را
          انجام دهند (باز هم مختص به رئیس نیست) و اگر درست باشد، دیگر بمب منفجر
          نمی‌شود. اگر درست نباشد، یکی از افراد تیم مافیا به انتخاب خودشان فدا
          می‌شود.
        `),e(),o("br"),e(),o("p",null,`
          مدل رای‌گیری روز اول با سناریوهای دیگر متفاوت است. به جای رای‌گیری
          برای تمام بازیکن‌ها، ابتدا باید دو نماینده انتخاب شوند.
        `),e(),o("p",null,`
          از سر صحبت، هر شخص یک نماینده انتخاب می‌کند. کسی که تعداد رای بیشتری
          بیاورد به عنوان نماینده اول انتخاب می‌شود. رای‌گیری دوباره از انتهای
          صحبت انجام می‌گیرد و نماینده دوم انتخاب می‌شود.
        `),e(),o("p",null,`
          نکته: اگر دو نفر رای یکسان بیاورند، هر دو نماینده شده و رای‌گیری دور
          دوم انجام نمی‌شود.
        `),e(),o("p",null,`
          خواب نیم‌روزی برای مشورت تیم مافیا و اعمال رای خیانت رئیس مافیا انجام
          می‌شود.
        `),e(),o("p",null,`
          رئیس مافیا می‌تواند رای یک نفر را برای یکی از تارگت‌های یکی از
          نماینده‌ها زیاد یا کم کند.
        `),e(),o("p",null,`
          رئیس مافیا اگر خودش نماینده باشد روی خودش نمی‌تواند رای خیانت بگذارد.
        `),e(),o("p",null,`
          هر نماینده یک اتهام مشخص می‌کند و بیست ثانیه صحبت می‌کند و آن شخص باید
          از خود دفاع کند. شخص متهم می‌تواند یک نفر را برای دفاع از خود مشخص
          کند.
        `),e(),o("p",null,`
          ابتدا کاور تارگت‌ها صحبت می‌کنند، سپس خود تارگت‌های نماینده‌ها صحبت
          می‌کنند.
        `),e(),o("p",null,`
          سپس رای‌گیری انجام می‌شود و گرداننده رای خیانت را نیز پس از رای‌گیری
          اعمال می‌کند. کسی که حداقل تعداد رای، یعنی ۴ رای در دک ۱۰ نفره (با
          احتساب رای خیانت مثبت یا منفی)، را بیاورد، بدون خواندن سایدش از بازی
          خارج می‌شود.
        `)],-1)),n[3]||(n[3]=e()),o("div",null,[(l(!0),i(k,null,N(p.getRoles,(m,y)=>(l(),v(d,{key:y,class:"static",role:m},null,8,["role"]))),128))])]),_:1}),n[5]||(n[5]=e()),r(f,{bottom:"20px",right:"20px",visibleoffset:"600"})])}const R=x(w,[["render",b],["__scopeId","data-v-6282cdfe"]]);export{R as default};
