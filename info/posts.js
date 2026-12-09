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
    desc: "준비 순서에 맞춘 체크리스트예요. 하나씩 체크하면 진행률이 보이고, 이 기기에 저장돼요.",
    date: "2026.11.21",
    read: "체크하며 보기",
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
    id: "snap", path: "/info/snap/", tag: "본식 스냅", icon: "📸",
    title: "본식 스냅·영상, 어떻게 고를까?",
    desc: "원판과 스냅의 차이, 본식 촬영 종류, 작가 고를 때 볼 것, 외부 업체 반입 확인, 당일 촬영 준비까지 정리했어요.",
    date: "2026.12.5", read: "약 6분",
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
    desc: "상견례 시기와 장소 고르는 법, 비용과 선물, 진행 순서, 피하면 좋은 대화 주제까지 정리했어요.",
    date: "2026.11.25", read: "약 5분",
  },
  {
    id: "invitation-wrap",
    path: "/info/invitation-wrap/",
    tag: "청첩장 포장",
    icon: "🎀",
    title: "청첩장 포장 방법: 실링왁스·스티커·봉투 고르기",
    desc: "수제 실링왁스, 실링 스티커, 이니셜 스티커, 반투명·크라프트 봉투, 봉투 없는 청첩장까지 비용과 장단점을 비교했어요.",
    date: "2026.12.9",
    read: "약 6분",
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
    date: "2026.12.5", read: "약 6분",
  },
  {
    id: "pyebaek", path: "/info/pyebaek/", tag: "폐백", icon: "🌰",
    title: "폐백과 이바지 음식, 꼭 해야 할까?",
    desc: "폐백의 뜻과 요즘 방식, 할지 말지 정할 때 볼 것, 일반적인 진행 순서와 준비물, 이바지 음식까지 정리했어요.",
    date: "2026.12.5", read: "약 5분",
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
    date: "2026.12.5", read: "약 6분",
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
    title: "축의금, 얼마가 적당할까? 관계별 기준과 계산기",
    desc: "친구·동료·친척 관계별 축의금 기준과, 참석·동반 인원·식대에 따라 바로 계산해 보는 축의금 계산기예요.",
    date: "2026.12.1",
    read: "약 4분",
  },
  {
    id: "invitation", path: "/info/invitation/", tag: "청첩장", icon: "💌",
    title: "청첩장, 언제 누구에게 어떻게 돌릴까",
    desc: "종이·모바일 청첩장 준비 시기, 누구에게 어떻게 전할지, 문구 쓰는 법과 놓치기 쉬운 예절을 정리했어요.",
    date: "2026.11.25", read: "약 4분",
  },
  {
    id: "honeymoon", path: "/info/honeymoon/", tag: "신혼여행", icon: "✈️",
    title: "신혼여행지 고르는 법, 시기와 기준",
    desc: "예약 시기, 휴양·관광·국내 여행 비교, 날씨와 비행시간 따져 보기, 출발 전 준비물까지 정리했어요.",
    date: "2026.11.25", read: "약 5분",
  },
  {
    id: "registration", path: "/info/registration/", tag: "혼인신고", icon: "📝",
    title: "혼인신고, 언제 어떻게 할까?",
    desc: "준비물과 증인, 신고하는 곳, 신고 시기에 따라 달라지는 세액공제·청약·대출 기준까지 정리했어요.",
    date: "2026.11.25", read: "약 5분",
  },
  {
    id: "conflict", path: "/info/conflict/", tag: "준비 갈등", icon: "🕊️",
    title: "결혼 준비하다 싸울 때, 이렇게 풀어요",
    desc: "결혼 준비 중 자주 부딪히는 주제, 미리 정하면 좋은 원칙, 다퉜을 때 푸는 법, 양가와 의견이 다를 때 말하는 법까지 정리했어요.",
    date: "2026.12.5", read: "약 6분",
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
];

/* 목록 그리기: current 를 주면 그 글은 '지금 보는 글'로 표시해요 */
window.WPInfoList = function (el, opts) {
  opts = opts || {};
  el.innerHTML = "";
  (window.WP_POSTS || []).slice(0, opts.limit || 99).forEach(function (p, i) {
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
