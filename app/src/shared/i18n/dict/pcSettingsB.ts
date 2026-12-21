import type { Entry } from './index.ts'

// 시안 12개 PC 화면 B — pcSettingsB
// 2번 '연결 중 PC 잠들지 않게 하기'(keepAwake.) · 12번 '우리 회사'(company.)
export default {
  // ── 2. 잠들지 않게 하기
  'keepAwake.label': { ko: '연결 중 PC 잠들지 않게 하기', en: 'Keep this PC awake while connected', ja: '接続中はPCをスリープさせない', zh: '连接期间不让电脑睡眠' },
  'keepAwake.desc': { ko: '자리를 비워도 폰 지시와 예약을 받을 수 있어요', en: 'Phone requests and schedules keep working while you are away', ja: '席を外してもスマホの指示と予約を受けられます', zh: '离开座位时也能接收手机指令和预约' },
  'keepAwake.needPhone': { ko: '폰 연결을 켜면 쓸 수 있어요', en: 'Turn on phone connection to use this', ja: 'スマホ接続をオンにすると使えます', zh: '开启手机连接后即可使用' },
  'keepAwake.battery': { ko: '노트북은 배터리가 더 닳아요. 뚜껑을 닫거나 PC를 끄면 멈춰요.', en: 'Laptops use more battery. It stops if you close the lid or turn off the PC.', ja: 'ノートPCはバッテリーの減りが早くなります。ふたを閉じるかPCを切ると止まります。', zh: '笔记本会更耗电。合上盖子或关闭电脑就会停止。' },
  'keepAwake.paused': { ko: '폰 연결이 꺼져 있어 지금은 잠들 수 있어요. 폰 연결을 켜면 다시 막아요.', en: 'Phone connection is off, so the PC can sleep for now. It resumes when you turn the connection back on.', ja: 'スマホ接続がオフなので、今はスリープできます。接続をオンにすると再び防ぎます。', zh: '手机连接已关闭，电脑现在可以睡眠。重新开启连接后会再次阻止。' },
  'keepAwake.failOn': { ko: '설정을 바꾸지 못했어요. 지금은 켜져 있어요.', en: "Couldn't change the setting. It's still on.", ja: '設定を変えられませんでした。今はオンのままです。', zh: '没能更改设置。现在仍是开启状态。' },
  'keepAwake.failOff': { ko: '설정을 바꾸지 못했어요. 지금은 꺼져 있어요.', en: "Couldn't change the setting. It's still off.", ja: '設定を変えられませんでした。今はオフのままです。', zh: '没能更改设置。现在仍是关闭状态。' },
  'keepAwake.retry': { ko: '다시 시도', en: 'Try again', ja: 'もう一度', zh: '重试' },
  // 메뉴판 맨 아래 '휴대폰·PC 연결' 줄 밑 작은 표시 (실제로 막고 있을 때만)
  'keepAwake.mark': { ko: '잠자기 방지 중', en: 'Staying awake', ja: 'スリープ防止中', zh: '防睡眠中' },
  // ── 12. 우리 회사
  'company.title': { ko: '우리 회사', en: 'Our company', ja: 'わが社', zh: '我们公司' },
  'company.intro': { ko: '여기 적어 두면 직원에게 매번 설명하지 않아도 돼요.', en: "Write it here once and you won't have to explain it to every staff member.", ja: 'ここに書いておけば、毎回スタッフに説明しなくて済みます。', zh: '在这里写好，就不用每次都向员工解释。' },
  'company.name': { ko: '회사 이름', en: 'Company name', ja: '会社名', zh: '公司名称' },
  'company.work': { ko: '하는 일', en: 'What we do', ja: '事業内容', zh: '业务内容' },
  'company.customers': { ko: '고객', en: 'Customers', ja: 'お客さま', zh: '客户' },
  'company.tone': { ko: '말투', en: 'Tone', ja: '話し方', zh: '语气' },
  'company.ph.name': { ko: '예: 다온상점', en: 'e.g. Daon Shop', ja: '例: ダオン商店', zh: '例：多温商店' },
  'company.ph.work': { ko: '예: 생활용품 판매', en: 'e.g. Selling household goods', ja: '例: 生活用品の販売', zh: '例：销售生活用品' },
  'company.ph.customers': { ko: '예: 매장 방문 고객', en: 'e.g. In-store customers', ja: '例: 来店されるお客さま', zh: '例：到店顾客' },
  'company.ph.tone': { ko: '예: 휴무 안내는 짧고 정중하게', en: 'e.g. Keep closure notices short and polite', ja: '例: 休業のお知らせは短く丁寧に', zh: '例：休息通知简短而礼貌' },
  'company.count': { ko: '{n} / {max}자', en: '{n} / {max} characters', ja: '{n} / {max}字', zh: '{n} / {max} 字' },
  'company.costNote': { ko: '모든 직원의 대화에 붙어요. 길게 적을수록 AI 사용량이 늘어요.', en: 'Added to every staff conversation. The longer it is, the more AI it uses.', ja: 'すべてのスタッフの会話に付きます。長いほどAIの使用量が増えます。', zh: '会附加到每位员工的对话中。写得越长，AI 用量越多。' },
  'company.full': { ko: '{max}자를 다 채웠어요. 더 적으려면 다른 칸을 줄여 주세요.', en: 'You have reached {max} characters. Shorten another box to write more.', ja: '{max}字に達しました。さらに書くには他の欄を短くしてください。', zh: '已写满 {max} 字。要多写，请缩短其他栏。' },
  'company.emptyNote': { ko: '비워 두면 쓰지 않아요.', en: 'Leave it empty and it won’t be used.', ja: '空のままなら使いません。', zh: '留空则不使用。' },
  'company.save': { ko: '저장', en: 'Save', ja: '保存', zh: '保存' },
  'company.saved': { ko: '저장했어요. 다음 대화부터 적용돼요. 진행 중인 일에는 반영되지 않아요.', en: 'Saved. It applies from the next conversation, not to work already in progress.', ja: '保存しました。次の会話から反映されます。進行中の仕事には反映されません。', zh: '已保存。从下一次对话开始生效，进行中的工作不会受影响。' },
  'company.saveFail': { ko: '저장하지 못했어요. 적은 글은 그대로예요.', en: "Couldn't save. What you wrote is still here.", ja: '保存できませんでした。書いた内容はそのままです。', zh: '没能保存。写好的内容保持不变。' },
  'company.retry': { ko: '다시 시도', en: 'Try again', ja: 'もう一度', zh: '重试' },
  'company.dirty': { ko: '아직 저장하지 않았어요', en: 'Not saved yet', ja: 'まだ保存していません', zh: '尚未保存' },
  'company.inUse': { ko: '우리 회사 정보 사용 중', en: 'Using our company info', ja: 'わが社の情報を使用中', zh: '正在使用公司信息' },
  'company.pcOnly': { ko: 'PC에서 바꿀 수 있어요', en: 'You can change this on the PC', ja: 'PCで変更できます', zh: '可以在电脑上更改' },
} satisfies Record<string, Entry>
