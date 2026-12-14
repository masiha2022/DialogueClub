import{I as g}from"./InfoBox-sWM07VQK.js";import{_ as x,c as p,d as r,b as o,w as y,e as B,r as a,o as i,a as t,F as _,m as k,k as S}from"./app-cQfrc8k2.js";const v={name:"ScenarioShahnameh",components:{InfoBox:g},setup(){B({title:"سناریو شاهنامه | اپ مافیا",meta:[{name:"description",content:"سناریو شاهنامه - بازی ۱۰ نفره مافیا با نقش‌های ضحاک، بوف، افراسیاب، سیمرغ، جاماسب، کاوه، رستم، آرش و یاران روشنایی."},{name:"keywords",content:"سناریو شاهنامه,بازی مافیا شاهنامه,نقش‌های سناریو شاهنامه,اپلیکیشن مافیا"},{property:"og:title",content:"سناریو شاهنامه | اپ مافیا"},{property:"og:description",content:"سناریو شاهنامه - یکی از سناریوهای بازی مافیا"},{property:"og:type",content:"article"},{property:"og:url",content:"https://mafia.farid.one/scenario-shahnameh"},{property:"twitter:title",content:"سناریو شاهنامه"},{property:"twitter:description",content:"سناریو شاهنامه - یکی از سناریوهای بازی مافیا"}],link:[{rel:"canonical",href:"https://mafia.farid.one/scenario-shahnameh"}]})},computed:{getRoles(){const s=JSON.parse(JSON.stringify(this.Roles)),n=[];return s.forEach(e=>{e.mafia&&e.scenario.includes("شاهنامه")&&n.push(e)}),s.forEach(e=>{!e.mafia&&!e.solo&&e.scenario.includes("شاهنامه")&&n.push(e)}),s.forEach(e=>{!e.mafia&&e.solo&&e.scenario.includes("شاهنامه")&&n.push(e)}),n}}},w={class:"how-to-play"};function b(s,n,e,I,N,c){const l=a("ScenarioPageHeader"),d=a("InfoBox"),f=a("PageBox"),m=a("BackToTop");return i(),p("div",w,[r(l),n[4]||(n[4]=o()),r(f,null,{default:y(()=>[n[0]||(n[0]=t("br",null,null,-1)),n[1]||(n[1]=o()),n[2]||(n[2]=t("div",{class:"scenario-description"},[t("p",null,`
          شاهنامه یک سناریوی ۱۰ نفره با دو جبهه روشنایی و اهریمن است. اهریمن‌ها
          معادل تیم مافیا و روشنایی‌ها معادل شهروندان هستند. جبهه اهریمن شامل
          ضحاک، بوف و افراسیاب است و جبهه روشنایی با پنج نقش ویژه شامل سیمرغ،
          جاماسب، کاوه، رستم، آرش و دو یار ساده روشنایی بازی می‌کند.
        `),o(),t("p",null,`
          پیش از رای‌گیری روز، مرحله مبارزه تن‌به‌تن اجرا می‌شود. از ابتدای
          ترتیب صحبت، هر بازیکن یک دنگ به بازیکنی می‌دهد که او را مشکوک‌تر
          می‌داند. اگر دو بازیکن به هم دنگ بدهند، آن مبارزه برای تایید به انجمن
          می‌رود. اعضای انجمن ضحاک، رستم و کاوه هستند و هر مبارزه با دو تایید از
          سه عضو انجمن وارد دفاعیه می‌شود.
        `),o(),t("p",null,`
          اگر مبارزه رفت‌وبرگشتی شکل نگیرد یا بازیکنی بخواهد با دنگ دادن به
          دیگری از دفاع فرار کند، تعداد دنگ‌های دریافتی همچنان ملاک است. در نسخه
          ۱۰ نفره، بازیکنی که چهار دنگ بگیرد وارد دفاع می‌شود. پس از مشخص شدن
          افراد دفاعیه، دفاع و رای‌گیری طبق روند عادی انجام می‌شود.
        `)],-1)),n[3]||(n[3]=o()),t("div",null,[(i(!0),p(_,null,k(c.getRoles,(u,h)=>(i(),S(d,{key:h,class:"static",role:u},null,8,["role"]))),128))])]),_:1}),n[5]||(n[5]=o()),r(m,{bottom:"20px",right:"20px",visibleoffset:"600"})])}const P=x(v,[["render",b],["__scopeId","data-v-1dc147fb"]]);export{P as default};
