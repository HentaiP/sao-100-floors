/**
 * 第 47 層 回憶之丘與繁花之城 — NPC 群像
 * 職責：12 位原創 NPC 的建立
 * 來源：原單檔 index.html 第 3858–3868 行（逐字保留，只改模組邊界）
 * 依賴（kernel 共享）：SHRINE, V3, anim, makeChar, makeDragon, quest, rr, scene
 * 匯出（kernel 共享）：buildNPCs, npcs
 */

let kernel;


function addNPC(cfg){
  const ch=kernel.makeChar(cfg.look);
  kernel.scene.add(ch.root);
  const n=Object.assign({ch,pos:new kernel.V3(cfg.x,0,cfg.z),yaw:cfg.yaw||0,speed:0,
    state:"idle",timer:kernel.rr(1,4),wp:0,greeted:0,bubbleT:0,action:cfg.action||null,
    home:{x:cfg.x,z:cfg.z,yaw:cfg.yaw||0}},cfg);
  ch.root.position.copy(n.pos);
  kernel.npcs.push(n);return n;
}

function buildNPCs(){
  // 使魔少女 玲音（原創）：雙馬尾、抱著空的使魔圍巾
  kernel.anim.rei=addNPC({id:"rei",name:"玲音",title:"使魔馴獸師",x:3.4,z:13.2,yaw:2.7,scale:.9,
    look:{hair:0x3f7d74,style:"twin",ribbon:0xf2c94c,top:0xf4ecd8,top2:0x3f7d74,bow:0xe86a7a,
      dress:true,skirt:0x2e6e66,skirtLen:.46,flare:.3,corset:0x6a4c2c,puff:true,
      stockings:0xf8f2e4,boots:0x5a4026,tallBoots:true,eyes:"#2e8a7a",face:"kind",scale:.9,hero:true,ahoge:true,skin:0xf8d2b4},
    lines:()=>kernel.quest.stage===0?[
      "……啊，對不起，我擋到路了嗎？我只是在看北邊那座丘。",
      "我的使魔琉璃——一隻羽龍——兩天前在花田裡為了保護我，被捕蠅草吞下去了。",
      "聽說回憶之丘的頂上，白色石床裡會開「靈魂之花」。使魔離開三天之內、主人在場，它才會綻放。今天是第二天。",
      "可是花道上有植物系怪物，我一個人……上次就是因為我太弱，琉璃才會——",
      "你願意陪我去嗎？只要走到丘頂就好。拜託，我什麼都願意付，存下來的 Col 全部都可以！",
    ]:kernel.quest.stage===1?[
      "沿著花街往北，穿過藤蔓拱門就是紅磚花道。琉璃最喜歡那條路的櫻花了。",
      "怪物靠近時頭上會冒出「？」，被發現就是「！」。衝刺的聲音比較大，小心一點。",
    ]:kernel.quest.stage>=3?[
      "琉璃回來了……真的回來了。你看，她還記得我，還會蹭我的臉！",
      "謝謝你。這座城的人都說 47 層是「失去還能挽回的地方」，原來是真的。",
      "以後你來弗洛莉亞，花茶我請。說好了喔？",
    ]:["就是那朵花……白色的石床裡。拜託了，讓它開花吧。"],
  });
  // 花攤老闆娘
  addNPC({id:"flora",name:"芙蘿拉",title:"晨露花攤",x:-8.9,z:7.5,yaw:Math.PI/2,action:"arrange",
    look:{hair:0x8a4a2e,style:"bun",ribbon:0xff8fb8,top:0xc44f5e,top2:0xf8f2e4,apron:true,
      dress:true,skirt:0x7a4a56,skirtLen:.66,flare:.3,puff:true,eyes:"#6e4a2e",face:"smile",fringe:"sweep"},
    lines:()=>[
      "歡迎來到晨露花攤！今天的波斯菊是天還沒亮就剪的，花瓣上還帶著露水呢。",
      "弗洛莉亞的花一年到頭都不謝——系統的恩惠吧。所以這裡的人送花不說「保重」，都說「明天見」。",
      "想買一束的話，對著攤子按 E 就行。送人、自用、還是別在劍上都好看。",
      "對了，北邊花田最近捕蠅草變多了。要去回憶之丘的話，記得帶著劍。",
    ]});
  // 園丁
  addNPC({id:"otto",name:"奧托",title:"庭園園丁",x:-10.4,z:16.4,yaw:2.2,action:"trim",male:true,
    look:{female:false,hair:0x5a5a52,style:"short",hat:"straw",ribbon:0x5d7d46,top:0x7d8a68,top2:0xf0e6d0,
      vest:0x5a6e4a,bottom:0x6a5a42,boots:0x4a3626,gloves:0x8a7a5c,longSleeves:true,eyes:"#4a5a3c",scale:1.02,age:"old",skin:0xe0b08c},
    route:[[-10.4,16.4],[-6,11],[-3,8],[6.5,10],[10.6,16],[8,24],[-2,29],[-9,25]],
    lines:()=>[
      "唷，旅人。小心腳邊，那叢風鈴草我剛修好。",
      "整座城的花壇都歸我管。別人說系統會自己長花，哼，長是會長，形狀可不會自己好看。",
      "回憶之丘的白石花床我每週上去擦一次。靈魂之花啊……我看過它開三次，每次都有人哭。",
      "植物系怪物其實不可怕，可怕的是貪心。花粉霧起來的時候別追稀有花，記住這句。",
    ]});
  // 情侶
  kernel.anim.coupleA=addNPC({id:"yuma",name:"悠真",title:"玩家",x:2,z:24,yaw:0,male:true,
    look:{female:false,hair:0x2e3a4a,style:"short",top:0x3f5a78,top2:0xd8e4f0,vest:0x2c4258,
      bottom:0x3c3c44,boots:0x33261a,longSleeves:true,eyes:"#3a4a5e",scale:1.04},
    lines:()=>[
      "我們是來弗洛莉亞過結婚紀念日的。SAO 裡結婚要共享全部道具跟金錢，戒指還摘不下來——所以敢結的都是真愛啦。",
      "小葵說想在花海裡再辦一次儀式。教堂那邊的庭園免費借，司儀賽拉斯人很好。",
    ]});
  kernel.anim.coupleB=addNPC({id:"aoi",name:"小葵",title:"玩家",x:2.9,z:24,yaw:0,
    look:{hair:0xe8c88a,style:"long",hat:"crown",top:0xf6e3ea,top2:0xffffff,bow:0xff8fb8,
      dress:true,skirt:0xf2b8cc,skirtLen:.58,flare:.36,puff:true,stockings:0xffffff,boots:0xc98a9a,eyes:"#5a7a3c",face:"smile",skin:0xf8d8bc,hairLen:.66},
    lines:()=>[
      "你看你看，悠真幫我編的花冠！雖然歪歪的，可是是他一朵一朵採的。",
      "47 層是全塔最適合約會的地方，我說的。花瓣一直飄，走到哪都像在電影裡。",
      "晚上一定要留下來看喔，螢火蟲會從花田裡整片升起來。",
    ]});
  // 旅館老闆娘
  addNPC({id:"marian",name:"瑪莉安",title:"庭園旅館",x:19.5,z:3.4,yaw:-1.2,action:"carry",
    look:{hair:0x4a2e3c,style:"pony",ribbon:0x2e6e66,top:0x2e6e66,top2:0xf4ecd8,apron:true,bow:0xf2c94c,
      dress:true,skirt:0x24524c,skirtLen:.68,flare:.3,puff:true,eyes:"#4a2e4a",face:"smile",fringe:"sweep",skin:0xecc0a0},
    route:[[19.5,3.4],[18,-2],[19.5,-7.5],[21.5,-2]],
    lines:()=>[
      "歡迎光臨庭園旅館。露台的花茶是招牌，溫室裡的花隨便看，別摘就好。",
      "我們的花材供應 48 層琳達斯的工匠——染料、藥劑、皮革保養，都要用到弗洛莉亞的花。",
      "累了就到門口休息一下，HP 會回滿的。這座城不收過路費，只收故事。",
    ]});
  // 司儀
  addNPC({id:"silas",name:"賽拉斯",title:"婚禮司儀",x:-19.5,z:-4,yaw:1.4,male:true,action:"read",
    look:{female:false,hair:0xd8d2c4,style:"short",top:0xf4f0e4,top2:0xc9a04d,scarf:0x7a2e44,
      bottom:0x4a4a52,boots:0x33261a,longSleeves:true,eyes:"#5a5a6e",scale:1.0,age:"old",skin:0xecc8ae},
    lines:()=>[
      "願花香與你同在。我是賽拉斯，在這座教堂替玩家們主持儀式——系統的婚姻只要選單按下去，但人啊，還是想要一個儀式。",
      "鐘塔的鐘可以敲，敲三下，整座城都聽得見。去年有對新人在鐘聲裡交換戒指，花瓣剛好落滿庭園。",
      "回憶之丘的石碑群你看過嗎？都是馴獸師們立的。這座城記得每一隻使魔的名字。",
    ]});
  // 婚禮彩排
  kernel.anim.bride=addNPC({id:"bride",name:"雪乃",title:"準新娘",x:-16.2,z:5.2,yaw:-.5,
    look:{hair:0x2e2430,style:"bun",hat:"veil",top:0xffffff,top2:0xf2e4ea,
      dress:true,skirt:0xf8f4ee,skirtLen:.82,flare:.46,puff:true,eyes:"#3c2c3c",face:"smile",fringe:"part",skin:0xf8d6c0},
    lines:()=>[
      "啊、不好意思，我們在彩排！下週就要在這裡辦儀式了。",
      "禮服是 48 層的裁縫做的，花是芙蘿拉阿姨贊助的。整個中層的人好像都來幫忙了。",
      "在這個世界裡能遇到他，是我這輩子最幸運的事——這句話彩排的時候不能哭，我練習好久了。",
    ]});
  kernel.anim.groom=addNPC({id:"groom",name:"拓海",title:"準新郎",x:-15.1,z:4.4,yaw:-2.6,male:true,
    look:{female:false,hair:0x3c2c1e,style:"short",top:0x2c3444,top2:0xffffff,vest:0x222a38,bow:0xc44f5e,
      bottom:0x2c3444,boots:0x241a12,longSleeves:true,eyes:"#4a3626",scale:1.05},
    lines:()=>[
      "我、我不緊張。只是誓詞背了四十遍而已。",
      "戒指是拜託琳達斯的鍛造師打的，鑲了弗洛莉亞的花粉水晶。共享全部財產什麼的……早就想好了。",
    ]});
  // 追蝴蝶的小孩
  kernel.anim.kid=addNPC({id:"pico",name:"皮可",title:"花田小孩",x:-8,z:-32,yaw:0,
    look:{hair:0xc46a3c,style:"bob",hat:"straw",ribbon:0x3f7fc4,top:0xf2c94c,top2:0xffffff,
      dress:true,skirt:0x4f7fc4,skirtLen:.4,flare:.3,puff:true,boots:0x8a5a34,eyes:"#7a4a1c",face:"smile",scale:.72,kid:true},
    lines:()=>[
      "噓——蝴蝶要停下來了！……啊，飛走了。都怪你啦，不過沒關係，這裡蝴蝶超多的。",
      "我數過喔，花田裡有六種花。波斯菊、金盞花、風鈴草、鬱金香、白雛菊、矢車菊！",
      "大朵的非洲菊不要靠近，它會噴花粉，眼睛會痛痛的。奧托爺爺說的。",
    ]});
  // 長椅上的花婆婆
  addNPC({id:"baba",name:"花婆婆",title:"老居民",x:-6.8,z:13.4,yaw:2.5,sitting:true,
    look:{hair:0xe2ded2,style:"bun",ribbon:0x9a7fc9,top:0x7a6a9a,top2:0xf0e8f4,scarf:0xd8c4e8,
      dress:true,skirt:0x5d4f78,skirtLen:.7,flare:.3,eyes:"#5a4a6e",scale:.94,age:"old",fringe:"part",skin:0xe8c2a4},
    lines:()=>[
      "坐吧，年輕人。這個位置看噴泉最好，我坐了兩年了。",
      "我老伴的使魔也是在回憶之丘回來的。那天他哭得比結婚那天還大聲，呵呵。",
      "北邊巨大花森林的花有房子那麼高。年輕時我去採過蜜，現在腿不行囉，遠遠看著就好。",
    ]});
  // 吟遊詩人（廣場）
  addNPC({id:"bard",name:"里拉",title:"吟遊詩人",x:8.6,z:16.8,yaw:-2.2,action:"talk",
    look:{hair:0x7a3c5e,style:"long",hat:"crown",top:0x4a3a6e,top2:0xe8c98a,corset:0x33261a,
      dress:true,skirt:0x5d4480,skirtLen:.62,flare:.34,stockings:0x3c2c4a,boots:0x33261a,tallBoots:true,eyes:"#7a3c8a",face:"smile",fringe:"sweep",skin:0xf0c4a4,hairLen:.64},
    route:[[8.6,16.8],[5,10],[-4,9.5],[-8.5,15],[-5,27],[6,28.5]],
    lines:()=>[
      "♪ 花之庭園的歌，聽過嗎？我自己寫的，已經在中層傳開了喔。",
      "每一層都有它的聲音。47 層是風吹過花田的聲音，還有鐘聲，還有……使魔回來時主人的笑聲。",
      "你身上有故事的味道。等你從回憶之丘回來，講給我聽吧，我幫你寫進歌裡。",
    ]});
  // ── 2026-12-23 人口填充（既有 figure 換裝，遠距降級見 npc-ai）──
  // 南區花市攤主（蜜蜂花房旁）
  addNPC({id:"mitsu",name:"蜜月",title:"蜜蜂花房",x:8.3,z:29.6,yaw:-2.4,action:"arrange",
    look:{hair:0xc46a3c,style:"bob",ribbon:0xf2c94c,top:0xf6e8b8,top2:0xffffff,apron:true,
      dress:true,skirt:0xd8a83c,skirtLen:.58,flare:.3,puff:true,eyes:"#7a4a1c",face:"smile",fringe:"sweep"},
    lines:()=>[
      "歡迎光臨蜜蜂花房！南門這邊的花蜜是蜜蜂自己選的，比北邊的甜喔。",
      "守層 Boss？北邊巨大花森林深處那朵女王花……最近花粉毒霧濃得連蜜蜂都不敢往北飛。",
      "要是有人能把毒霧驅散，我這攤的花蜜第一罐免費送他！",
    ]});
  // 南區挑花客人（晨露花攤南側攤位前，小範圍走動）
  addNPC({id:"sora",name:"空太",title:"玩家",x:-8.4,z:29.2,yaw:.8,male:true,
    look:{female:false,hair:0x4a5a3c,style:"short",top:0x8a9a6a,top2:0xf0e6d0,
      bottom:0x5d4f3c,boots:0x4a3626,longSleeves:true,eyes:"#3c4a2e",scale:.98},
    route:[[-8.4,29.2],[-5.5,33],[3,34.5],[7.5,31.5],[4,28],[-4,27.5]],
    lines:()=>[
      "我在挑花束……明天是我們公會成立一週年，想給會長一個驚喜。",
      "弗洛莉亞的花不會謝，送人最適合了——雖然系統道具本來就不會謝啦，哈哈。",
    ]});
  // 池塘畫家（東北池畔）
  addNPC({id:"ren",name:"蓮",title:"旅人畫家",x:30.5,z:-43.5,yaw:2.2,action:"read",
    look:{hair:0x2e4a5e,style:"long",hat:"straw",ribbon:0x8ad4e8,top:0xd8e8f0,top2:0x4a7d9e,
      dress:true,skirt:0x5d8aa8,skirtLen:.64,flare:.32,puff:true,eyes:"#2e5a6e",face:"kind",hairLen:.6},
    lines:()=>[
      "噓，別嚇到水面的倒影……我在畫池塘和巨大花森林的同框，畫了三天了。",
      "北邊那朵女王花開花的時候，整片森林的花粉會像下雪一樣。美是美，毒也是真的毒。",
      "等毒霧散了，我要把這幅畫掛在旅館大廳，讓所有人看看 47 層最美的樣子。",
    ]});
  // 丘頂巡禮者（回憶之丘平台邊）
  addNPC({id:"towa",name:"永遠",title:"巡禮者",x:5.6,z:-79.2,yaw:-.6,action:"pray",
    look:{hair:0xe8e2d4,style:"long",ribbon:0xc4a8f0,top:0xf4f0fa,top2:0x9a7fc9,bow:0xffc4dc,
      dress:true,skirt:0xb8a8d8,skirtLen:.7,flare:.34,puff:true,stockings:0xffffff,boots:0x8a7aa8,
      eyes:"#6a5a8a",face:"kind",hairLen:.7,skin:0xf8dcc8},
    lines:()=>[
      "我每週都上丘來替大家的使魔祈禱。靈魂之花開過的地方，風都是香的。",
      "巨大花森林的女王……她守著的其實是整座丘的花粉吧。只是最近，她好像生氣了。",
      "你要往北去的話，帶上花鈴和花泉的祝福。花蕊綻開的時候，不要猶豫。",
    ]});
  // 南門旅人（剛進城）
  addNPC({id:"gaku",name:"岳",title:"旅人",x:-4.2,z:37.5,yaw:3.0,male:true,
    look:{female:false,hair:0x33261a,style:"short",top:0x7a4a3c,top2:0xe8d8c4,vest:0x5d3a2c,
      bottom:0x4a4038,boots:0x33261a,longSleeves:true,eyes:"#4a3226",scale:1.06},
    route:[[-4.2,37.5],[-2,30],[2.5,24],[6,28],[2,35]],
    lines:()=>[
      "呼——總算到弗洛莉亞了。南門這條花街比傳說中還香。",
      "聽說北邊競技場的繁花女王不好惹，衝擊環要跳著躲、花瓣旋風要看地面箭頭走位。祝你好運，旅人。",
    ]});
  // 靈魂之花的羽龍（事件後登場）
  kernel.anim.dragon=kernel.makeDragon(0x7fc8c0,0xeaf6f0,0xf2c94c);
  kernel.anim.dragon.root.visible=false;kernel.scene.add(kernel.anim.dragon.root);
  kernel.anim.dragonState={mode:"hidden",t:0,pos:new kernel.V3(kernel.SHRINE.x,0,kernel.SHRINE.z)};
}

/** 先註冊函數（等同原單檔閉包的函數提升），main 組裝時最先呼叫。 */
export function register(context) {
  kernel = context;
  kernel.buildNPCs = buildNPCs;
}

/** 依原單檔順序執行本模組的頂層敘述。 */
export async function init(context) {
  kernel = context;


/* ---------- NPC 群像（全原創角色） ---------- */
kernel.npcs = [];
}
