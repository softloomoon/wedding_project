/* 결혼 준비 정보 글 목록 — 여기에 항목을 추가하면 메인 2번 칸, 게시판(/info/), 글 아래 목록에 함께 나와요.
   새 글은 info/<id>/index.html 로 만들고 path 를 맞춰 주세요. 위에 있을수록 먼저 보여요. */
window.WP_POSTS = [
  {
    id: "order",
    path: "/info/order/",
    tag: "준비 순서",
    icon: "🗓️",
    title: "결혼 준비 순서 한눈에 보기",
    desc: "상견례부터 혼인신고까지, 예식 12개월 전부터 시기별로 무엇을 해야 하는지 정리했어요.",
    date: "2026.11.21",
    read: "약 6분",
  },
  {
    id: "dday",
    path: "/info/dday/",
    tag: "D-day",
    icon: "⏳",
    title: "결혼 D-day와 맞춤 준비 일정",
    desc: "예식 날짜만 넣으면 남은 날과 지금 해야 할 준비를 실제 날짜로 보여 줘요. 체크리스트와 연결돼요.",
    date: "2026.12.1",
    read: "바로 사용",
  },
  {
    id: "budget",
    path: "/info/budget/",
    tag: "예산",
    icon: "💰",
    title: "결혼 예산 짜는 법 (예산표 포함)",
    desc: "총 예산 정하기부터 항목별 배분, 예비비까지. 평균 결혼 비용과 엑셀로 받을 수 있는 예산표를 담았어요.",
    date: "2026.11.21",
    read: "약 7분 · 예산표",
  },
  {
    id: "checklist",
    path: "/info/checklist/",
    tag: "체크리스트",
    icon: "✅",
    title: "결혼 준비 체크리스트 (시기별)",
    desc: "1년 전부터 결혼식 후까지 할 일 47개를 시기별 리스트로 정리했어요. 왜 이 순서인지, 놓쳤을 때 따라잡는 법까지 담고, 체크하면 진행률이 보여요.",
    date: "2026.12.23",
    read: "체크하며 보기 · 약 8분",
  },
  {
    id: "checklist-6months", path: "/info/checklist-6months/", tag: "단기 준비", icon: "⚡",
    title: "결혼 준비 6개월 체크리스트 (3개월 만에 끝내기)",
    desc: "6개월·3개월 안에 결혼 준비를 끝내는 순서를 달마다 정리했어요. 예식장부터 청첩장까지 체크하면 진행률이 보여요.",
    date: "2026.12.20", read: "체크하며 보기",
  },
  {
    id: "2027-wedding-days", path: "/info/2027-wedding-days/", tag: "예식 날짜", icon: "📅",
    title: "2027년 결혼하기 좋은 날: 손 없는 날 달력",
    desc: "2027년 손 없는 날을 결혼 달력에 모두 표시하고, 토·일요일 손 없는 날과 피하면 좋은 연휴를 정리했어요.",
    date: "2026.12.20", read: "약 5분",
  },
  {
    id: "ceremony", path: "/info/ceremony/", tag: "식순", icon: "🎤",
    title: "결혼식 순서(식순) 총정리",
    desc: "개식 선언부터 행진까지 기본 식순과 주례 없는 결혼식 식순, 순서마다 누가 무엇을 하는지, 당일 시간표 예시를 정리했어요.",
    date: "2026.12.20", read: "약 6분",
  },
  {
    id: "speech", path: "/info/speech/", tag: "축사·멘트", icon: "🎙️",
    title: "축사·사회자 멘트·부모님 편지, 바로 고쳐 쓰는 템플릿 모음",
    desc: "사회자 멘트, 친구·선배·부모님 축사, 부모님께 드리는 편지, 혼인서약서까지 결혼식에서 읽을 글을 상황별로 모았어요.",
    date: "2026.12.21", read: "약 7분",
  },
  {
    id: "wedding-song", path: "/info/wedding-song/", tag: "축가 추천", icon: "🎵",
    title: "결혼식 축가 추천곡 리스트: 유튜브에서 많이 불리는 인기곡",
    desc: "유튜브 축가 라이브에서 반복되는 곡과 조회수 높은 커버, 축가 가수 레퍼토리 겹침 비율로 남자·여자·듀엣·밝은 분위기별 축가를 정리했어요.",
    date: "2026.12.26", read: "약 7분",
  },
  {
    id: "invitation-timing", path: "/info/invitation-timing/", tag: "청첩장 시기", icon: "📮",
    title: "청첩장 돌리는 시기와 청모 예절",
    desc: "종이 청첩장은 2~1개월 전, 모바일은 한 달~2주 전. 받는 사람별 시기와 청모(청첩장 모임), 늦게 전할 때까지 정리했어요.",
    date: "2026.12.20", read: "약 5분",
  },
  {
    id: "guests",
    path: "/info/guests/",
    tag: "하객 명단",
    icon: "📋",
    title: "하객 명단 관리표",
    desc: "청첩장 전달, 참석 여부, 인원, 축의금을 한 표에서 정리하고 예상 식대까지 계산해요. 엑셀로 받을 수 있어요.",
    date: "2026.12.1",
    read: "바로 사용",
  },
  {
    id: "sdm",
    path: "/info/sdm/",
    tag: "스드메",
    icon: "👰",
    title: "스드메 용어 정리와 추가금 체크",
    desc: "원본, 가봉, 헬퍼, 얼리 스타트… 상담에서 자주 나오는 용어와 계약 전 꼭 물어볼 추가금 질문을 정리했어요.",
    date: "2026.11.21",
    read: "약 6분",
  },
  {
    id: "wedding-hall", path: "/info/wedding-hall/", tag: "웨딩홀", icon: "💒",
    title: "웨딩홀 고르는 법, 투어부터 계약까지",
    desc: "웨딩홀 종류 비교, 견적에서 꼭 볼 항목, 투어 체크리스트, 계약 전 확인할 표준약관 기준까지 정리했어요.",
    date: "2026.12.5", read: "약 7분",
  },
  {
    id: "hall-tour-questions", path: "/info/hall-tour-questions/", tag: "웨딩홀 투어", icon: "📋",
    title: "웨딩홀 투어 질문 리스트와 비교표 양식 (복사해서 쓰세요)",
    desc: "투어에서 그대로 물어볼 질문 리스트와 홀 3곳 비교표 양식, 총액 계산법까지 정리했어요.",
    date: "2026.12.24", read: "약 8분",
  },
  {
    id: "hall-extra-cost", path: "/info/hall-extra-cost/", tag: "웨딩홀 비용", icon: "🧾",
    title: "웨딩홀 보증인원 잡는 법과 견적서 밖 추가 비용 (협상 팁까지)",
    desc: "보증인원을 쉽게 잡는 세 단계와 숫자 예시, 견적서에 안 보이는 추가 비용과 줄이는 협상법을 정리했어요.",
    date: "2026.12.25", read: "약 6분",
  },
  {
    id: "studio-shooting", path: "/info/studio-shooting/", tag: "웨딩촬영", icon: "📷",
    title: "웨딩촬영(스튜디오) 고르는 법과 포즈 추천: 준비물·추가금까지",
    desc: "스튜디오 웨딩촬영은 샘플 앨범 전체와 원본 포함 여부부터 봐야 해요. 고르는 기준, 참가격 2026년 11월 가격으로 본 추가금, 어색하지 않은 포즈와 촬영 준비물 체크리스트까지 정리했어요.",
    date: "2026.12.31", read: "약 9분",
  },
  {
    id: "small-wedding", path: "/info/small-wedding/", tag: "스몰웨딩 비용", icon: "🌿",
    title: "스몰웨딩·셀프웨딩 비용, 하객 50명이면 얼마 들까?",
    desc: "보증인원이 비용을 좌우하는 이유, 하객 30~100명 식대 계산, 서울시 공공예식장 표준가격, 셀프웨딩 숨은 비용과 줄이는 법까지 참가격 중간값으로 정리했어요.",
    date: "2026.12.23", read: "약 7분",
  },
  {
    id: "contract-cancel", path: "/info/contract-cancel/", tag: "계약 해지·환불", icon: "🧾",
    title: "웨딩홀·스드메 계약 해지·환불, 위약금 기준 총정리",
    desc: "웨딩홀 취소 위약금(예식 150일 전부터 당일까지), 스드메 계약 해지 환불 기준, 환불 요청 문구와 1372 상담까지 소비자분쟁해결기준으로 정리했어요.",
    date: "2026.12.22", read: "약 7분",
  },
  {
    id: "snap", path: "/info/snap/", tag: "본식 스냅", icon: "📸",
    title: "본식 스냅·영상, 어떻게 고를까?",
    desc: "원판과 스냅의 차이, 본식 촬영 종류, 작가 고를 때 볼 것, 외부 업체 반입 확인, 당일 촬영 준비까지 정리했어요.",
    date: "2026.12.5", read: "약 7분",
  },
  {
    id: "fair",
    path: "/info/fair/",
    tag: "웨딩 박람회",
    icon: "🎪",
    title: "웨딩 박람회, 꼭 가야 할까? 가는 이유와 전국 일정 확인법",
    desc: "박람회에 가면 좋은 점, 가기 전 준비, 현장 계약 주의사항, 지역별 일정 확인하는 곳까지 정리했어요.",
    date: "2026.11.21",
    read: "약 5분",
  },
  {
    id: "meeting", path: "/info/meeting/", tag: "상견례", icon: "🤝",
    title: "상견례 준비, 이것만 챙기면 편해요",
    desc: "날짜 잡는 법과 준비 순서, 식당에 물어볼 것, 부모님께 미리 전할 것, 비용과 선물, 대화 주제와 끝나고 챙길 것까지 정리했어요.",
    date: "2026.11.25", read: "약 8분",
  },
  {
    id: "invitation-paper",
    path: "/info/invitation-paper/",
    tag: "종이 청첩장",
    icon: "✉️",
    title: "종이 청첩장 만드는 법: 샘플부터 인쇄까지",
    desc: "언제 주문할지, 어디서 만들지, 샘플 고르기, 수량 계산, 교정 체크리스트, 100장 기준 비용, 비용 아끼는 법까지 정리했어요.",
    date: "2026.12.9",
    read: "약 7분",
  },
  {
    id: "invitation-mobile",
    path: "/info/invitation-mobile/",
    tag: "모바일 청첩장",
    icon: "📱",
    title: "모바일 청첩장 만드는 법: 고르기부터 공유까지",
    desc: "만드는 방법 3가지, 준비물, 꼭 넣을 기능, 만드는 순서, 유지 기간·개인정보 같은 주의점까지 정리했어요.",
    date: "2026.12.9",
    read: "약 6분",
  },
  {
    id: "health-check",
    path: "/info/health-check/",
    tag: "건강검진",
    icon: "🩺",
    title: "예비부부 건강검진, 무엇을 어디서 받을까?",
    desc: "두 사람이 함께 받는 기본 검사, 여성 자궁·난소 검사와 남성 정액검사, 보건소 무료 검진과 검사비 지원 받는 법까지 정리했어요.",
    date: "2026.12.6",
    read: "약 6분",
  },
  {
    id: "yemul-yedan", path: "/info/yemul-yedan/", tag: "예물·예단", icon: "💍",
    title: "예물·예단, 요즘은 어떻게 할까?",
    desc: "예물과 예단의 뜻, 요즘 많이 하는 방식, 두 사람과 양가가 정하는 순서, 다툼을 줄이는 대화법까지 정리했어요.",
    date: "2026.12.5", read: "약 7분",
  },
  {
    id: "wedding-day-items",
    path: "/info/wedding-day-items/",
    tag: "당일 준비물",
    icon: "🧳",
    title: "결혼식 당일 준비물 체크리스트: 웨딩홀에 챙겨갈 것",
    desc: "신부·신랑 가방, 축의대·접수대 준비물, 감사 봉투, 가방순이에게 맡길 일, 당일 아침 마지막 체크까지 정리했어요.",
    date: "2026.12.10",
    read: "약 6분",
  },
  {
    id: "pyebaek", path: "/info/pyebaek/", tag: "폐백", icon: "🌰",
    title: "폐백과 이바지 음식, 꼭 해야 할까?",
    desc: "폐백의 뜻과 요즘 방식, 할지 말지 정할 때 볼 것, 일반적인 진행 순서와 준비물, 이바지 음식까지 정리했어요.",
    date: "2026.12.5", read: "약 6분",
  },
  {
    id: "home", path: "/info/home/", tag: "신혼집", icon: "🏠",
    title: "신혼집 구하기, 계약 전에 꼭 볼 것",
    desc: "지역·예산 정하기, 전세·월세·매매 비교, 등기부등본부터 전입신고·확정일자·보증보험까지 정리했어요.",
    date: "2026.11.25", read: "약 6분",
  },
  {
    id: "honsu", path: "/info/honsu/", tag: "혼수", icon: "🛋️",
    title: "혼수 가전·가구, 언제 무엇부터 살까?",
    desc: "혼수 준비 시기, 먼저 살 것과 나중에 살 것, 사기 전 실측 체크리스트, 혼수 패키지 비교하는 법까지 정리했어요.",
    date: "2026.12.5", read: "약 7분",
  },
  {
    id: "invitation-message", path: "/info/invitation-message/", tag: "청첩장 멘트", icon: "💬",
    title: "청첩장 멘트·문구 추천 (사람별)",
    desc: "오래 못 본 친구, 예전 회사 동료, 사촌, 은사님, 단체방까지 받는 사람별로 바로 복사해 쓰는 청첩장 문구를 모았어요.",
    date: "2026.11.29", read: "약 6분",
  },
  {
    id: "gift-money",
    path: "/info/gift-money/",
    tag: "축의금",
    icon: "💌",
    title: "축의금 얼마가 적당할까? 관계별 기준표와 계산기",
    desc: "친구·직장 동료·상사·후배·친척 관계별 축의금 기준표와, 참석·동반 인원·식대에 따라 바로 계산해 보는 축의금 계산기. 못 갈 때, 부부 동반, 계좌 송금, 공직자 한도까지 정리했어요.",
    date: "2026.12.1",
    read: "약 7분",
  },
  {
    id: "gift-envelope", path: "/info/gift-envelope/", tag: "축의금 봉투", icon: "🖋️",
    title: "축의금 봉투 쓰는 법: 이름 쓰는 법·앞면 문구·돈 넣는 방향",
    desc: "앞면 문구(축 결혼·축 화혼), 뒷면 이름 위치, 부부·단체로 낼 때 이름 쓰는 법, 지폐 넣는 방향까지 그림으로 정리했어요.",
    date: "2026.12.23", read: "약 6분",
  },
  {
    id: "gift-absent", path: "/info/gift-absent/", tag: "불참 축의금", icon: "📮",
    title: "불참 축의금 보내는 법: 얼마, 언제, 어떻게",
    desc: "결혼식에 못 갈 때 관계별 축의금 기준, 계좌·간편송금·대신 전달 방법, 송금 메모 쓰는 법과 상황별 축하 메시지 예시를 정리했어요.",
    date: "2026.12.14", read: "약 5분",
  },
  {
    id: "meal-cost", path: "/info/meal-cost/", tag: "식대와 축의금", icon: "🍽️",
    title: "결혼식 식대와 축의금: 요즘 식대는 얼마일까?",
    desc: "1인 식대 중간값(전국 6만 원·서울 8만 원), 뷔페와 코스 요리 차이, 최소보증인원, 식대로 보는 축의금 기준과 식대 줄이는 법을 정리했어요.",
    date: "2026.12.14", read: "약 6분",
  },
  {
    id: "gift-thanks", path: "/info/gift-thanks/", tag: "축의금 답례", icon: "🎁",
    title: "축의금 답례: 감사 인사와 답례품, 이렇게 해요",
    desc: "받은 축의금 정리, 하객별 답례 방법, 답례품 종류와 가격대, 감사 인사 시기, 나중에 축의금을 돌려줄 때 기준까지 정리했어요.",
    date: "2026.12.14", read: "약 5분",
  },
  {
    id: "invitation", path: "/info/invitation/", tag: "청첩장", icon: "💌",
    title: "청첩장 준비 총정리: 언제, 누구에게, 어떻게",
    desc: "청첩장 준비 순서 한눈에 보기, 종이와 모바일 나누는 법, 만들기 전에 정할 것과 꼭 넣을 내용, 단계별 자세한 글까지 모았어요.",
    date: "2026.11.25", read: "약 5분",
  },
  {
    id: "honeymoon", path: "/info/honeymoon/", tag: "신혼여행", icon: "✈️",
    title: "신혼여행 준비, 예약 시기부터 출발 전 체크리스트까지",
    desc: "예약 순서와 시기, 여행지 고르는 질문, 여행 일수별 일정, 패키지 견적 비교, 해외 카드 결제 주의점, 출발 전 체크리스트까지 정리했어요.",
    date: "2026.11.25", read: "약 8분",
  },
  {
    id: "newlywed-support", path: "/info/newlywed-support/", tag: "신혼부부 지원", icon: "🎀",
    title: "신혼부부 지원 총정리: 2026·2027 혼인신고와 혼인지원금, 무엇이 달라질까",
    desc: "결혼 세액공제와 2027년 혼인지원금, 신혼집 정책 대출·청약, 증여 공제와 건강검진 지원, 2027년 출산 지원 개편까지 혼인신고 날짜별로 정리했어요.",
    date: "2026.12.22", read: "약 7분",
  },
  {
    id: "local-marriage-gift", path: "/info/local-marriage-gift/", tag: "지자체 결혼 지원", icon: "🏘️",
    title: "우리 동네 결혼축하금: 지자체 결혼장려금과 혼인지원금, 같이 받을 수 있을까",
    desc: "지자체 결혼축하금·결혼장려금과 2027년 나라 혼인지원금의 차이, 대전·경주·함평 같은 지역 사례와 중복으로 받을 수 있는지 확인하는 법을 정리했어요.",
    date: "2026.12.31", read: "약 6분",
  },
  {
    id: "newlywed-loan", path: "/info/newlywed-loan/", tag: "신혼부부 대출", icon: "🏦",
    title: "신혼부부 정책대출 총정리: 디딤돌·버팀목·보금자리론, 맞벌이도 받을까",
    desc: "디딤돌·버팀목·보금자리론의 신혼부부 소득·자산·한도·금리를 한 표로 비교하고, 맞벌이 부부 중 한 사람 소득 기준과 신청 순서까지 정리했어요.",
    date: "2026.12.27", read: "약 8분",
  },
  {
    id: "special-supply", path: "/info/special-supply/", tag: "신혼부부 청약", icon: "🏢",
    title: "신혼부부 특별공급 청약, 자격과 준비 순서 (2027년 기준)",
    desc: "민영·공공 신혼부부 특별공급 자격, 맞벌이 소득 기준 금액표, 2025·2026년에 바뀐 무주택·신생아 특공 기준, 혼인신고 시기와 준비 순서를 정리했어요.",
    date: "2026.12.27", read: "약 7분",
  },
  {
    id: "year-end-tax", path: "/info/year-end-tax/", tag: "신혼부부 연말정산", icon: "🧾",
    title: "신혼부부 첫 연말정산, 맞벌이라면 이렇게 챙겨요",
    desc: "혼인세액공제 받는 법, 배우자 공제 요건, 맞벌이 카드·의료비 몰아주기, 출산·자녀 세액공제, 월세 세액공제와 경정청구까지 정리했어요.",
    date: "2026.12.22", read: "약 8분",
  },
  {
    id: "registration", path: "/info/registration/", tag: "혼인신고", icon: "📝",
    title: "혼인신고, 언제 어떻게 할까?",
    desc: "준비물과 증인, 신고하는 곳, 신고 시기에 따라 달라지는 세액공제·혼인지원금·청약·대출 기준까지 정리했어요.",
    date: "2026.12.22", read: "약 5분",
  },
  {
    id: "conflict", path: "/info/conflict/", tag: "준비 갈등", icon: "🕊️",
    title: "결혼 준비하다 싸울 때, 이렇게 풀어요",
    desc: "결혼 준비 중 자주 부딪히는 주제, 미리 정하면 좋은 원칙, 다퉜을 때 푸는 법, 양가와 의견이 다를 때 말하는 법까지 정리했어요.",
    date: "2026.12.5", read: "약 7분",
  },
  {
    id: "thanks-message", path: "/info/thanks-message/", tag: "감사 인사", icon: "💌",
    title: "결혼식 후 감사 인사 문자, 이렇게 보내요 (상황별 예시)",
    desc: "결혼식 후 감사 인사를 언제, 누구에게, 어떻게 보낼지와 친구·회사 동료·어른·축의금만 보내 준 분께 보낼 상황별 문구 예시를 정리했어요.",
    date: "2026.12.7", read: "약 6분",
  },
  {
    id: "parents-gift", path: "/info/parents-gift/", tag: "부모님 선물", icon: "🎁",
    title: "양가 부모님 감사 선물, 언제 무엇을 드릴까?",
    desc: "결혼하며 양가 부모님께 감사 선물을 드리는 시기, 많이 하는 선물, 양가 균형 맞추는 법, 감사 편지 쓰는 법과 예시까지 정리했어요.",
    date: "2026.12.8", read: "약 6분",
  },
  {
    id: "burnout", path: "/info/burnout/", tag: "준비 번아웃", icon: "🍵",
    title: "결혼 준비 번아웃, 잠깐 쉬어도 괜찮아요",
    desc: "결혼 준비가 버겁게 느껴질 때 결정할 일을 줄이는 법, 미뤄도 되는 준비와 미루면 곤란한 준비, 둘이 같이 쉬는 법을 정리했어요.",
    date: "2026.12.17", read: "약 6분",
  },
  {
    id: "wedding-time", path: "/info/wedding-time/", tag: "예식 날짜", icon: "🕰️",
    title: "결혼식 요일과 시간, 어떻게 정할까? (토요일 낮 vs 일요일 오전)",
    desc: "토요일·일요일, 오전·점심·저녁 예식의 차이와 비용, 하객 입장에서 볼 것, 정하기 전 체크리스트까지 정리했어요.",
    date: "2026.12.17", read: "약 5분",
  },
  {
    id: "money", path: "/info/money/", tag: "돈 관리", icon: "💳",
    title: "신혼부부 돈 관리: 통장 합칠까, 따로 할까?",
    desc: "통장 관리 방식 3가지 비교, 공동 생활비 통장 만드는 순서, 꼭 같이 정할 것, 알아두면 좋은 증여세 공제까지 정리했어요.",
    date: "2026.12.17", read: "약 7분",
  },
  {
    id: "holiday", path: "/info/holiday/", tag: "첫 명절", icon: "🏮",
    title: "결혼 후 첫 명절, 양가 방문 어떻게 나눌까",
    desc: "결혼하고 처음 맞는 명절, 양가 방문 순서를 정하는 네 가지 방법과 부모님께 말씀드리는 법, 첫 명절에 챙길 것을 정리했어요.",
    date: "2026.12.17", read: "약 5분",
  },
  {
    id: "wedding-roles", path: "/info/wedding-roles/", tag: "역할 부탁", icon: "🎤",
    title: "사회·축가·축의대, 누구에게 어떻게 부탁할까",
    desc: "결혼식 사회, 축가, 축의대, 가방순이를 누구에게 언제 어떻게 부탁할지, 맡은 사람에게 미리 건넬 것과 사례하는 방법까지 정리했어요.",
    date: "2026.12.17", read: "약 5분",
  },
  {
    id: "first-visit", path: "/info/first-visit/", tag: "첫 인사", icon: "🙇",
    title: "상견례 전, 예비 시댁·처가에 처음 인사드릴 때",
    desc: "상견례 전에 상대 부모님께 처음 인사드리는 날, 가는 시기와 선물, 옷차림, 받을 만한 질문과 대답, 다녀와서 보낼 인사까지 정리했어요.",
    date: "2026.12.17", read: "약 6분",
  },
  {
    id: "meeting-gift", path: "/info/meeting-gift/", tag: "상견례 선물", icon: "🧺",
    title: "상견례 선물, 무엇을 어떻게 준비할까?",
    desc: "상견례 선물을 꼭 해야 하는지, 양가가 먼저 맞출 것, 많이 고르는 선물과 고를 때 확인할 것, 건네는 때와 인사말까지 정리했어요.",
    date: "2026.12.24", read: "약 5분",
  },
  {
    id: "parents-allowance", path: "/info/parents-allowance/", tag: "부모님 용돈", icon: "💵",
    title: "결혼 후 부모님 용돈, 얼마를 언제 드릴까?",
    desc: "결혼 후 부모님 용돈을 매달 드릴지 날만 챙길지, 요즘 명절 용돈 평균, 양가 기준 맞추는 법, 1년 예산 세우기와 드리는 방법까지 정리했어요.",
    date: "2026.12.24", read: "약 5분",
  },
];

/* 목록 그리기: current 를 주면 그 글은 '지금 보는 글'로 표시해요 */
/* 결혼 준비 정보 목록(/info/)을 준비 순서대로 묶는 단계예요. 메뉴 바와 묶음 제목이 이 순서대로 나와요.
   새 글을 쓰면 알맞은 단계의 ids 에 글 id 를 넣어 주세요. 어느 단계에도 없는 글은 맨 끝 '더 보기'에 모여요. */
window.WP_STAGES = [
  { id: "start", icon: "🧭", label: "결혼 준비", desc: "순서·일정·예산부터 잡아요", ids: ["order", "dday", "checklist", "checklist-6months", "budget", "health-check", "conflict", "burnout"] },
  { id: "family", icon: "🤝", label: "상견례·예물", desc: "양가 인사와 예물·예단", ids: ["first-visit", "meeting", "meeting-gift", "yemul-yedan"] },
  { id: "hall", icon: "💒", label: "예식장·스드메", desc: "박람회, 웨딩홀, 스드메, 본식 스냅", ids: ["fair", "2027-wedding-days", "wedding-time", "wedding-hall", "hall-tour-questions", "hall-extra-cost", "small-wedding", "sdm", "studio-shooting", "contract-cancel", "snap"] },
  { id: "invite", icon: "💌", label: "청첩장·하객", desc: "청첩장 만들고 돌리기, 하객과 축의금", ids: ["invitation", "invitation-timing", "invitation-paper", "invitation-mobile", "invitation-message", "guests", "gift-money", "gift-envelope", "gift-absent", "meal-cost", "gift-thanks"] },
  { id: "day", icon: "🎊", label: "결혼식 당일", desc: "당일 준비물, 역할 부탁, 폐백", ids: ["ceremony", "speech", "wedding-day-items", "wedding-roles", "pyebaek"] },
  { id: "newlife", icon: "🏠", label: "신혼 준비", desc: "신혼집, 혼수, 신혼여행, 혼인신고", ids: ["home", "newlywed-loan", "money", "newlywed-support", "local-marriage-gift", "special-supply", "year-end-tax", "honsu", "honeymoon", "registration"] },
  { id: "after", icon: "💐", label: "결혼식 후", desc: "감사 인사, 부모님 선물·용돈, 첫 명절", ids: ["thanks-message", "parents-gift", "holiday", "parents-allowance"] }
];
window.WPStageGroups = function () {
  var posts = window.WP_POSTS || [], by = {}, used = {}, out = [];
  posts.forEach(function (p) { by[p.id] = p; });
  (window.WP_STAGES || []).forEach(function (st) {
    var list = st.ids.map(function (id) { return by[id]; }).filter(Boolean);
    list.forEach(function (p) { used[p.id] = 1; });
    if (list.length) out.push({ stage: st, posts: list });
  });
  var rest = posts.filter(function (p) { return !used[p.id]; });
  if (rest.length) out.push({ stage: { id: "more", icon: "📚", label: "더 보기", desc: "그 밖의 준비 정보" }, posts: rest });
  return out;
};
/* /info/ 목록: 단계별 묶음으로 그려요 (검색엔진용으로 같은 내용이 HTML에 미리 들어 있어요) */
window.WPInfoGroups = function (el) {
  el.innerHTML = "";
  window.WPStageGroups().forEach(function (g, i) {
    var sec = document.createElement("section");
    sec.className = "ip-stage";
    sec.id = "st-" + g.stage.id;
    sec.setAttribute("aria-labelledby", "st-" + g.stage.id + "-t");
    var h = document.createElement("h2");
    h.className = "ip-stage-title";
    h.id = "st-" + g.stage.id + "-t";
    h.innerHTML = '<span class="ip-stage-no"></span><span class="ip-stage-name"></span><small></small><a class="ip-stage-top" href="#ip-nav">메뉴 ↑</a>';
    h.querySelector(".ip-stage-no").textContent = g.stage.icon;
    h.querySelector(".ip-stage-name").textContent = g.stage.label;
    h.querySelector("small").textContent = g.stage.desc;
    sec.appendChild(h);
    var list = document.createElement("div");
    list.className = "ip-list";
    sec.appendChild(list);
    el.appendChild(sec);
    var tmp = window.WP_POSTS; window.WP_POSTS = g.posts; window.WPInfoList(list); window.WP_POSTS = tmp;
  });
};
/* 글 아래 '이어서 읽으면 좋은 글': 같은 준비 단계의 다른 글을 먼저, 모자라면 다음 단계 글로 채워 n개만 */
window.WPMorePosts = function (current, n) {
  n = n || 6;
  var groups = window.WPStageGroups(), gi = -1, out = [];
  groups.forEach(function (g, i) { if (g.posts.some(function (p) { return p.id === current; })) gi = i; });
  if (gi < 0) gi = 0;
  var same = groups[gi].posts, k = same.findIndex(function (p) { return p.id === current; });
  /* 같은 단계: 목록에서 지금 글과 가까운 글부터 (바로 다음 글, 바로 앞 글, 그다음…) */
  for (var d = 1; d < same.length && out.length < n; d++) {
    if (k + d < same.length && out.length < n) out.push(same[k + d]);
    if (k - d >= 0 && out.length < n) out.push(same[k - d]);
  }
  for (var g = 1; g < groups.length && out.length < n; g++) groups[(gi + g) % groups.length].posts.forEach(function (p) { if (out.length < n && p.id !== current) out.push(p); });
  return out;
};
/* 홈 화면: 기본 글 3개(준비 순서·D-day·예산) 다음에 최근 글 3개를 붙여 모두 6개 */
window.WPHomePosts = function () {
  var all = window.WP_POSTS || [], base = all.slice(0, 3);
  var num = function (d) { var a = String(d || "").split("."); return (+a[0] || 0) * 10000 + (+a[1] || 0) * 100 + (+a[2] || 0); };
  var rest = all.map(function (p, i) { return { p: p, i: i }; }).filter(function (x) { return base.indexOf(x.p) < 0; });
  rest.sort(function (a, b) { return num(b.p.date) - num(a.p.date) || a.i - b.i; });
  return base.concat(rest.slice(0, 3).map(function (x) { return x.p; }));
};
window.WPInfoList = function (el, opts) {
  opts = opts || {};
  el.innerHTML = "";
  var list = opts.home ? window.WPHomePosts() : opts.current && !opts.all ? window.WPMorePosts(opts.current, opts.limit || 6) : (window.WP_POSTS || []).slice(0, opts.limit || 99);
  list.forEach(function (p, i) {
    var a = document.createElement("a");
    a.className = "ip-item" + (p.id === opts.current ? " is-current" : "");
    a.href = p.path;
    if (p.id === opts.current) a.setAttribute("aria-current", "page");
    a.innerHTML =
      '<span class="ip-icon" aria-hidden="true"></span>' +
      '<span class="ip-main"><span class="ip-tag"></span><span class="ip-title"></span><span class="ip-desc"></span>' +
      '<span class="ip-meta"></span></span>' +
      (p.id === opts.current ? '<span class="ip-go" aria-hidden="true">지금 보는 글</span>' : "");
    a.querySelector(".ip-icon").textContent = p.icon;
    a.querySelector(".ip-tag").textContent = p.tag;
    a.querySelector(".ip-title").textContent = p.title;
    a.querySelector(".ip-desc").textContent = p.desc;
    a.querySelector(".ip-meta").textContent = p.date + " · " + p.read;
    el.appendChild(a);
  });
};

/* 공유하기: 휴대폰은 공유 창, 안 되면 링크 복사 */
(function () {
  function init() {
    document.querySelectorAll("[data-share]").forEach(function (btn) {
      var msg = btn.parentNode.querySelector(".share-msg");
      btn.addEventListener("click", function () {
        var url = location.origin + location.pathname;
        var t = document.querySelector('meta[property="og:title"]');
        var d = document.querySelector('meta[property="og:description"]');
        var data = { title: t ? t.content : document.title, text: d ? d.content : "", url: url };
        var say = function (x) { if (msg) msg.textContent = x; };
        var copy = function () {
          try {
            navigator.clipboard.writeText(url).then(function () { say("링크를 복사했어요. 원하는 곳에 붙여 넣어 주세요."); }, function () { say("복사가 안 되면 이 주소를 길게 눌러 복사해 주세요: " + url); });
          } catch (e) { say("복사가 안 되면 이 주소를 길게 눌러 복사해 주세요: " + url); }
        };
        if (navigator.share) {
          navigator.share(data).catch(function (e) { if (!e || e.name !== "AbortError") copy(); });
        } else copy();
      });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();

/* 글을 길게 눌러(드래그해서) 복사할 때도 글꼴·배경 없이 글자만 복사되게 해요 */
if (typeof document !== "undefined" && document.addEventListener) document.addEventListener("copy", function (e) {
  var sel = window.getSelection && window.getSelection();
  if (!sel || sel.isCollapsed || !e.clipboardData) return;
  var node = sel.anchorNode && (sel.anchorNode.nodeType === 1 ? sel.anchorNode : sel.anchorNode.parentNode);
  if (!node || !node.closest || !node.closest(".post")) return;
  var text = sel.toString().replace(/\n{3,}/g, "\n\n");
  e.clipboardData.setData("text/plain", text);
  e.preventDefault();
});
