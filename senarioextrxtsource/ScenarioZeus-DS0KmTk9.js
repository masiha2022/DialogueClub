import{I as g}from"./InfoBox-sWM07VQK.js";import _ from"./characters-BwLNsjrS.js";import{_ as x,c as i,d as a,b as e,w as B,e as w,r,o as l,a as t,F as k,m as y,k as b}from"./app-cQfrc8k2.js";const h={name:"ScenarioZeus",components:{InfoBox:g},setup(){const o="سناریو زئوس | اپ مافیا",n="راهنمای زئوس مافیا لجندری برای ۱۰ بازیکن با توضیح نقش‌ها، انتخاب زوج دفاع، رای خبیث و گان زئوس.",s="https://mafia.farid.one/scenario-zeus";w({title:o,meta:[{name:"description",content:n},{property:"og:type",content:"article"},{property:"og:title",content:o},{property:"og:description",content:n},{property:"og:url",content:s},{name:"twitter:title",content:o},{name:"twitter:description",content:n}],link:[{rel:"canonical",href:s}]})},computed:{getRoles(){return _.filter(o=>o.scenario.includes("زئوس")).sort((o,n)=>Number(n.mafia)-Number(o.mafia))}}},v={class:"how-to-play"};function N(o,n,s,S,T,p){const u=r("ScenarioPageHeader"),m=r("InfoBox"),d=r("PageBox"),f=r("BackToTop");return l(),i("div",v,[a(u),n[2]||(n[2]=e()),a(d,null,{default:B(()=>[n[0]||(n[0]=t("div",{class:"scenario-description"},[t("p",null,`
          در نسخه‌ی آزمایشی زئوس از مافیا لجندری، ۳ مافیا مقابل ۷ شهروند بازی می‌کنند.
          دو نفر «شهر ساده» هستند و رئیس مافیا می‌تواند یکی از آن‌ها را با یاکوزا جذب کند.
        `),e(),t("h2",null,"چه کسانی در روز اول دفاع می‌کنند؟"),e(),t("p",null,`
          پس از صحبت‌های روز اول، شیطان و فرشته هر کدام جداگانه دو بازیکن را برای دفاع
          معرفی می‌کنند و ترتیب شروع رای‌گیری را به گرداننده می‌گویند. گرداننده هر دو
          زوج را به ترتیب نوبت صحبت روز به زئوس نشان می‌دهد. نام پیشنهاددهنده و
          ترتیب رای‌گیری نزد گرداننده می‌ماند. زئوس زوجی را که فکر می‌کند فرشته
          پیشنهاد کرده برای دفاع انتخاب می‌کند.
        `),e(),t("p",null,`
          اگر شیطان و فرشته هر دو همان زوج را معرفی کنند، آن دو نفر به دفاع می‌روند.
          گرداننده بدون معرفی صاحبان پیشنهادها از زئوس می‌خواهد یکی را کنار بگذارد.
          پیشنهاد باقی‌مانده تعیین می‌کند رای‌گیری از چه کسی شروع شود.
        `),e(),t("h2",null,"دفاع، رای و گان زئوس"),e(),t("p",null,`
          مدافعان طبق ترتیب صحبت روز شروع می‌کنند و هر کدام دو نوبت ۳۰ ثانیه‌ای دارند.
          هنگام رای‌گیری می‌شود به یکی از دو نفر رای داد یا رای نداد. رای خبیث در
          روز اول دو رای شمرده می‌شود. گرداننده مجموع آرا را با احتساب رای خبیث
          اعلام می‌کند. برای خروج، یک نفر باید دست‌کم ۴ رای داشته باشد و رای او
          از نفر مقابل بیشتر باشد.
        `),e(),t("p",null,`
          اگر به‌خاطر تساوی یا نرسیدن به حد نصاب کسی خارج نشود، همان شب خبیث پیش از
          تیم مافیا هویت زئوس را حدس می‌زند. گرداننده نتیجه را به او نمی‌گوید.
          پس از نوبت مافیا، زئوس گیرنده‌ی گان را انتخاب می‌کند. حدس درست خبیث
          باعث می‌شود گان به گیرنده نرسد. گرداننده این موضوع را اعلام نمی‌کند.
        `),e(),t("h2",null,"اطلاعات محرمانه"),e(),t("p",null,`
          زئوس و رابط می‌توانند با استدلال روز علیه بازیکنی صحبت کنند. زئوس اجازه
          ندارد با اشاره یا ادعای قطعی شیطان را معرفی کند و افشای این اطلاعات
          می‌تواند به اخراجش منجر شود. رابط هم نباید نتیجه‌ی مقایسه‌ی یک زوج را
          به‌عنوان اطلاعات قطعی وارد بحث کند.
        `),e(),t("a",{href:"https://www.youtube.com/watch?v=ShrMrusJBwg&t=27s",target:"_blank",rel:"noopener noreferrer"},"توضیح زئوس در ویدیوی مافیا لجندری، از ۰:۲۷ تا ۱۵:۰۰")],-1)),n[1]||(n[1]=e()),(l(!0),i(k,null,y(p.getRoles,c=>(l(),b(m,{key:c.id,class:"static",role:c},null,8,["role"]))),128))]),_:1}),n[3]||(n[3]=e()),a(f,{bottom:"20px",right:"20px",visibleoffset:"600"})])}const V=x(h,[["render",N]]);export{V as default};
