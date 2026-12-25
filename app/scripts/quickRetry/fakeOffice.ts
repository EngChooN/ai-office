// 화면 코드가 불러지기 전에 window.office를 채운다. 이 시험은 앱 뒤쪽 답을 보지 않아 모두 빈 답이다
window.office = new Proxy({ platform: 'darwin' }, { get: (o, k) => (k in o ? o[k as 'platform'] : String(k).startsWith('on') ? () => () => {} : async () => null) }) as unknown as typeof window.office
