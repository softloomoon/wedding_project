/* 테스트 & 밸런스 게임 목록 — 메인 슬라이드, 게임 모아보기(/games/), 결과 화면 아래 추천에 함께 쓰여요.
   fh: [휴대폰, PC] 테스트 화면의 대략적인 높이(px). 처음부터 이 높이로 자리를 잡아 화면이 덜컥 밀리지 않게 해요.
   새 테스트는 여기에 한 줄 추가하면 돼요. game:true 면 '게임 하기' 버튼이 나와요.
   about: 게임 모아보기(/games/)에 나오는 소개 글. intro: 첫 화면(시작 전)인지 알아보는 표시(이게 사라지면 아래 테스트 설명을 숨겨요). done: 결과 화면이 나왔는지 알아보는 표시(이게 보이면 아래에 다른 게임 추천이 나와요) */
(typeof window !== "undefined" ? window : globalThis).WP_TESTS = [
  { id:"majinoseon", title:"나의 결혼 우선순위 테스트", desc:"안정, 자유, 가족, 성장 중 결혼에서 내가 가장 지키고 싶은 건?", img:"test3/card.svg", src:"test3/", fh:[592,769], tone:"#ffffff", fit:true, done:"#screen-result.active", intro:"#screen-intro.active",
    about:"10가지 상황으로 알아보는 나의 결혼 가치 유형. 결과는 동물 카드로 나와요." },
  { id:"values", title:"결혼 가치관 맞춰보기", desc:"우리, 결혼에 대해 같은 그림을 그리고 있을까?", img:"values/hero.jpg", src:"values/", fh:[1520,1800], tone:"#fffaf2", done:"#rs, #cp", intro:"#s1",
    about:"같은 질문에 둘이 각자 답하고, 생각이 다른 부분을 미리 확인해요." },
  { id:"balance", title:"신혼생활 밸런스 게임", desc:"정답은 없어요. 다만 둘의 답이 다를 뿐! 20문항, 2분이면 끝.", img:"balance/img/cover.png", src:"balance/", fh:[863,950], tone:"#ffffff", fit:true, game:true, done:"#resTitle, #retryBtn", intro:"#startBtn",
    about:"20가지 신혼 선택으로 나의 신혼 스타일을 알고, 배우자와 일치율을 비교해요." },
  { id:"mbti", title:"MBTI 연애 궁합 순위", desc:"내 유형을 누르면 잘 맞는 연애 상대 순위가 1위부터 16위까지!", img:"mbti/card.webp", src:"mbti/", fh:[579,643], tone:"#fff", done:"#rank:not([hidden]), #detail:not([hidden])", intro:"#pick:not([hidden])",
    about:"내 MBTI를 고르면 잘 맞는 연애 상대 순위가 나오고, 상대 유형을 고르면 잘 맞는 점과 부딪히기 쉬운 점을 자세히 비교해요." },
  { id:"dress", title:"나에게 어울리는 웨딩드레스", desc:"10가지 질문으로 내 골격 타입을 찾고, BEST 드레스 라인을 알려 드려요!", img:"dress/card.webp", src:"dress/", fh:[590,655], tone:"#fff", done:"#result:not([hidden])", intro:"#intro:not([hidden])",
    about:"손목, 쇄골, 상체 두께 같은 질문으로 골격 타입(스트레이트·웨이브·내추럴)을 찾고, 어울리는 드레스 라인과 넥라인, 소재, 피하면 좋은 스타일까지 알려 드려요." },
  { id:"honeymoon", title:"우리에게 어울리는 신혼여행지", desc:"휴양파? 관광파? 10가지 질문으로 두 사람에게 맞는 신혼여행지를 골라 드려요!", img:"honeymoon/card.webp", src:"honeymoon/", fh:[560,620], tone:"#fffaf2", done:"#result:not([hidden])", intro:"#intro:not([hidden])",
    about:"휴양·관광·액티비티 취향과 비행시간, 휴가 일수, 예산, 떠나는 시기로 몰디브, 발리, 하와이, 다낭, 괌, 유럽, 스위스, 제주 가운데 어울리는 곳을 골라 드리고, 좋은 시기와 입국 준비, 일정 예시까지 알려 드려요." },
  { id:"gift-test", title:"나 얼마 내야 할까? 축의금 테스트", desc:"어떤 사이인지, 가는지, 누구랑 가는지. 6가지 질문으로 축의금과 봉투 문구까지!", img:"gift-money-test/card.webp", src:"gift-money-test/", fh:[600,640], tone:"#fffaf2", fit:true, done:"#result:not([hidden])", intro:"#intro:not([hidden])",
    about:"결혼하는 사람과의 사이, 친분, 참석 여부, 함께 식사하는 사람, 예식장, 내 결혼식에 받은 금액으로 알맞은 축의금을 알려 드리고, 봉투 쓰는 법과 송금 메모, 그대로 써도 되는 축하 문구까지 챙겨 드려요." },
  { id:"saju", title:"결혼 사주로 보는 배우자", desc:"내 사주에 맞는 배우자는? 잘 맞는 띠와 몇 년생까지 알려 드려요.", img:"saju/card.webp", src:"saju/", fh:[864,1156], tone:"#fff", done:"#result:not([hidden])", intro:"#result[hidden]",
    about:"생년월일과 태어난 시간으로 결혼 성향, 잘 맞는 띠·안 맞는 띠, 부족한 기운을 채워 줄 배우자상을 알려 드려요." },
  { id:"saju-couple", title:"커플 사주 궁합", desc:"우리 둘, 잘 맞는 궁합일까? 안 맞는 점도 솔직하게 알려 드려요.", img:"saju/couple-card.webp", src:"saju/couple/", fh:[1255,1665], tone:"#fff", done:"#result:not([hidden])", intro:"#result[hidden]",
    about:"두 사람의 일간·배우자 자리·띠·오행으로 궁합 점수와 잘 맞는 점, 안 맞는 점을 알려 드려요." },
  { id:"saju-2027", title:"2027 신년운세 · 결혼운", desc:"2027년 연애·결혼운부터 재물운, 직장운, 건강운까지! 인연이 깊어지는 달도 알려 드려요.", img:"saju/2027-card.webp", src:"saju/2027/", fh:[920,1228], tone:"#fff", done:"#result:not([hidden])", intro:"#result[hidden]",
    about:"생년월일로 2027년(정미년) 한 해의 결혼운과 달마다 인연이 깊어지는 달, 조심할 달, 결혼 준비하기 좋은 달을 알려 드려요." },
  { id:"saju-past-life", title:"사주 전생 테스트", desc:"전생의 나는 누구였을까? 생년월일로 보는 전생 이야기.", img:"saju/past-life-card.webp", src:"saju/past-life/", fh:[760,900], tone:"#fff", done:"#result:not([hidden])", intro:"#intro:not([hidden])",
    about:"생년월일로 조선의 선비, 장터의 상인, 궁중 화원 가운데 전생의 모습과 지금 삶에 남은 흔적을 재미로 풀어 드려요." },
  { id:"gift-balance", title:"발렌타인 커플 선물 밸런스 게임", desc:"초콜릿? 장미? 함께할 시간? 2월 14일, 당신의 선택은?", img:"gift-balance/card.svg", src:"gift-balance/", fh:[760,900], tone:"#fff", game:true, done:"#result:not([hidden])", intro:"#intro:not([hidden])",
    about:"16가지 발렌타인 선물 선택으로 나의 선물 스타일을 알고, 유형별 추천 선물과 대략적인 가격대를 확인해요. 연인과 각자 해 보고 비교해요." },
  { id:"tarot", title:"연애·결혼 타로 테스트", desc:"카드 12장 중 세 장으로 보는 우리 연애·결혼 흐름.", img:"tarot/card.webp", src:"tarot/", fh:[820,960], tone:"#fff", done:"#result:not([hidden])", intro:"#intro:not([hidden])",
    about:"마음이 끌리는 타로 카드 세 장을 골라 지금의 마음, 다가오는 흐름, 조언을 읽어 드려요." },
  { id:"saju-day", title:"우리 결혼하기 좋은 날", desc:"손 없는 날과 두 사람 사주로 결혼식 날짜를 골라 드려요.", img:"saju/wedding-day-card.webp", src:"saju/wedding-day/", fh:[1577,1936], tone:"#fff", done:"#result:not([hidden])", intro:"#result[hidden]",
    about:"두 사람의 생년월일과 원하는 기간으로 손 없는 날, 두 사람 사주와 부딪히지 않는 날, 주말·공휴일을 함께 따져 결혼식 날짜를 추천해 드려요." },
  { id:"attachment", title:"연인 애착 유형 테스트", desc:"안정형? 불안형? 회피형? 혼란형? 12가지 질문으로 알아보는 나의 연애 애착 유형.", img:"attachment/card.svg", src:"attachment/", fh:[560,620], tone:"#fffaf2", fit:true, done:"#result:not([hidden]), #detail:not([hidden])", intro:"#intro:not([hidden])",
    about:"12가지 질문으로 나의 연애 애착 유형(안정형·불안형·회피형·혼란형)을 알아보고, 상대방 유형을 골라 우리 둘의 궁합과 서로 맞춰 갈 점을 확인해요." }
];

/* 게임 모아보기(/games/)에서 묶어 보여 주는 순서예요. 새 테스트를 ids 에 넣지 않으면 '그 밖의 테스트'에 나와요. */
(typeof window !== "undefined" ? window : globalThis).WP_TEST_GROUPS = [
  { id:"pair", title:"둘이 함께 해요", desc:"각자 답하고 결과를 나란히 비교해요.", ids:["values", "balance", "gift-balance", "honeymoon"] },
  { id:"solo", title:"혼자 해 보기", desc:"나의 결혼 생각과 취향을 먼저 알아봐요.", ids:["majinoseon", "mbti", "attachment", "dress", "gift-test"] },
  { id:"saju", title:"사주·운세", desc:"생년월일로 보는 궁합과 운세예요. 재미로 가볍게 봐 주세요.", ids:["saju", "saju-couple", "saju-2027", "saju-day", "saju-past-life", "tarot"] },
];

/* 메인 화면 슬라이드에 보여 줄 테스트예요 (결혼 준비와 바로 이어지는 것 위주로 6개). 나머지는 게임 모아보기(/games/)에서 모두 볼 수 있어요. */
(typeof window !== "undefined" ? window : globalThis).WP_HOME_TESTS = ["values", "balance", "majinoseon", "honeymoon", "saju-couple", "saju-day"];
