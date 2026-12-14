// 임시 시안 CSS — 앱 본류에 넣지 않는다. 값은 실제 앱에서 잰 높이(머리 53 · 입력묶음 113 · 탭바 81).
export const A = `
.pet-panel{position:relative}
.pet-panel>header{position:absolute;top:0;left:0;right:0;z-index:20;border-bottom:0!important}
.pet-panel>nav.pet-tabs{position:absolute;bottom:0;left:0;right:0;z-index:20;border-top:0!important}
.pet-panel>[role=tabpanel]{position:absolute;inset:0}
#pet-tab-ask>div:first-child{position:absolute;inset:0}
#pet-tab-ask [data-pet-scroll]{padding-top:53px;padding-bottom:194px}
#pet-tab-work [data-pet-scroll],#pet-tab-approvals [data-pet-scroll]{padding-top:53px;padding-bottom:85px}
#pet-tab-ask>div:last-child{position:absolute;left:0;right:0;bottom:81px;z-index:20;border-top:0!important}
/* 대화방 흐림(.room-fade-t/.room-fade-b)과 같은 값 */
.pet-panel::before,.pet-panel::after{content:"";position:absolute;left:0;right:0;z-index:9;pointer-events:none}
.pet-panel::before{top:0;height:100px;
 background:linear-gradient(color-mix(in srgb,var(--surface) 97%,transparent),color-mix(in srgb,var(--surface) 94%,transparent) 50%,transparent);
 }
.pet-panel::after{bottom:0;height:218px;
 background:linear-gradient(transparent,color-mix(in srgb,var(--surface) 92%,transparent) 28%,color-mix(in srgb,var(--surface) 96%,transparent));
 -webkit-mask-image:linear-gradient(transparent,#000 22%);mask-image:linear-gradient(transparent,#000 22%)}
.pet-panel:not(:has(#pet-tab-ask:not([hidden])))::after{height:105px}
`;
export const B = A + `
/* 탭바만 더 떠 보이게: 아래 여백을 늘리고 그림자 */
.pet-panel>nav.pet-tabs{padding-bottom:22px!important}
.pet-panel>nav.pet-tabs>*{box-shadow:0 10px 28px rgba(0,0,0,.28),0 2px 6px rgba(0,0,0,.18)}
#pet-tab-ask>div:last-child{bottom:89px}
#pet-tab-ask [data-pet-scroll]{padding-bottom:202px}
#pet-tab-work [data-pet-scroll],#pet-tab-approvals [data-pet-scroll]{padding-bottom:93px}
`;
export const C = A + `
/* 빠른 버튼·입력칸·탭바를 한 판(유리 둥근 판)으로 */
.pet-panel{--plate-bg:color-mix(in oklab,var(--surface) 78%,transparent)}
.pet-panel::after{height:auto;top:0;-webkit-mask-image:none;mask-image:none;background:none}
.pet-panel .plate{display:none}
.pet-panel>nav.pet-tabs{padding:0 56px 18px!important}
.pet-panel>nav.pet-tabs>*{box-shadow:none}
#pet-tab-ask>div:last-child{bottom:99px;padding-bottom:0!important}
#pet-tab-ask [data-pet-scroll]{padding-bottom:212px}
#pet-tab-work [data-pet-scroll],#pet-tab-approvals [data-pet-scroll]{padding-bottom:103px}
.pet-panel{isolation:isolate}
.pet-panel::after{content:"";z-index:15;left:8px;right:8px;bottom:8px;top:auto;height:197px;border-radius:26px;
 background:var(--plate-bg);-webkit-backdrop-filter:blur(18px) saturate(1.4);backdrop-filter:blur(18px) saturate(1.4);
 box-shadow:0 12px 32px rgba(0,0,0,.25),inset 0 0 0 1px color-mix(in oklab,var(--foreground) 14%,transparent)}
.pet-panel:not(:has(#pet-tab-ask:not([hidden])))::after{height:90px}
`;
