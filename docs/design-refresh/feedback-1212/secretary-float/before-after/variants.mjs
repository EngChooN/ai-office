// 2단계 시안(options/variants.mjs)에서 흐림을 보강한 임시 CSS. 앱 본 코드는 수정하지 않는다.
// 바뀐 점: 덧씌우는 띠 대신 대화 칸에 mask를 걸어 위·아래 끝에서 글자가 서서히 사라지게 함(뒤 글자가 읽히지 않음)
//          ↓ 버튼은 앱이 쓰는 --foot-h 값으로 아래 묶음 위에 띄움. C는 판을 창 맨 아래까지.
const fade = (hide, ramp, tabHide, tabRamp) => `
#pet-tab-ask [data-pet-scroll]{-webkit-mask-image:linear-gradient(transparent 0,transparent 34px,#000 92px,#000 calc(100% - ${hide + ramp}px),transparent calc(100% - ${hide}px));mask-image:linear-gradient(transparent 0,transparent 34px,#000 92px,#000 calc(100% - ${hide + ramp}px),transparent calc(100% - ${hide}px))}
#pet-tab-work [data-pet-scroll],#pet-tab-approvals [data-pet-scroll]{-webkit-mask-image:linear-gradient(transparent 0,transparent 34px,#000 92px,#000 calc(100% - ${tabHide + tabRamp}px),transparent calc(100% - ${tabHide}px));mask-image:linear-gradient(transparent 0,transparent 34px,#000 92px,#000 calc(100% - ${tabHide + tabRamp}px),transparent calc(100% - ${tabHide}px))}
#pet-tab-ask{--foot-h:${hide}px}`;
const BASE = `
.pet-panel{position:relative}
.pet-panel>header{position:absolute;top:0;left:0;right:0;z-index:20;border-bottom:0!important}
.pet-panel>nav.pet-tabs{position:absolute;bottom:0;left:0;right:0;z-index:20;border-top:0!important}
.pet-panel>[role=tabpanel]{position:absolute;inset:0}
#pet-tab-ask>div:first-child{position:absolute;inset:0}
#pet-tab-ask [data-pet-scroll]{padding-top:53px;padding-bottom:194px}
#pet-tab-work [data-pet-scroll],#pet-tab-approvals [data-pet-scroll]{padding-top:53px;padding-bottom:85px}
#pet-tab-ask>div:last-child{position:absolute;left:0;right:0;bottom:81px;z-index:20;border-top:0!important}
#pet-tab-ask>div:first-child button[aria-label]{z-index:21}
`;
export const A = BASE + fade(194, 70, 81, 40);
export const B = BASE + `
.pet-panel>nav.pet-tabs{padding-bottom:22px!important}
.pet-panel>nav.pet-tabs>*{box-shadow:0 10px 28px rgba(0,0,0,.28),0 2px 6px rgba(0,0,0,.18)}
#pet-tab-ask>div:last-child{bottom:89px}
#pet-tab-ask [data-pet-scroll]{padding-bottom:202px}
#pet-tab-work [data-pet-scroll],#pet-tab-approvals [data-pet-scroll]{padding-bottom:93px}
` + fade(202, 70, 89, 40);
export const C = BASE + `
.pet-panel{--plate-bg:color-mix(in oklab,var(--surface) 80%,transparent);isolation:isolate}
.pet-panel>nav.pet-tabs{padding:0 56px 18px!important}
.pet-panel>nav.pet-tabs>*{box-shadow:none}
#pet-tab-ask>div:last-child{bottom:99px;padding-bottom:0!important}
#pet-tab-ask [data-pet-scroll]{padding-bottom:222px}
#pet-tab-work [data-pet-scroll],#pet-tab-approvals [data-pet-scroll]{padding-bottom:113px}
/* 판: 창 맨 아래까지 붙임(아래 모서리는 직각, 위만 둥글게) */
.pet-panel::after{content:"";position:absolute;z-index:15;pointer-events:none;left:0;right:0;bottom:0;height:205px;border-radius:26px 26px 0 0;
 background:var(--plate-bg);-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);
 box-shadow:0 -8px 28px rgba(0,0,0,.22),inset 0 0 0 1px color-mix(in oklab,var(--foreground) 14%,transparent)}
.pet-panel:not(:has(#pet-tab-ask:not([hidden])))::after{height:98px}
` + fade(205, 60, 98, 30);
