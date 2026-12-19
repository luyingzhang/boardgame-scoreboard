/* 規則設定：想支援別款遊戲，只要在 RULESETS 新增一筆即可。
 * id          : 識別碼
 * name        : 顯示名稱
 * target      : 預設目標分數
 * finalRound  : true 表示有人達標後，要玩完這一輪（直到起始玩家前一位）
 * scoreFields : 計分欄位（key 為資料鍵，label 為顯示文字）
 * countField  : 用於同分判定的數量欄位（key / label）；null 表示不使用
 * tiebreak    : 'fewerCount' 數量少者勝；'moreCount' 數量多者勝；'none' 同分並列
 */
window.RULESETS = [
  {
    id: 'splendor',
    name: '璀璨寶石（Splendor）',
    target: 15,
    finalRound: true,
    scoreFields: [
      { key: 'dev', label: '發展卡分數' },
      { key: 'noble', label: '貴族分數' },
      { key: 'other', label: '其他加減分' }
    ],
    countField: { key: 'cards', label: '發展卡張數' },
    tiebreak: 'fewerCount'
  },
  {
    id: 'simple',
    name: '一般搶分（無最後一輪、同分並列）',
    target: 10,
    finalRound: false,
    scoreFields: [
      { key: 'dev', label: '基本分' },
      { key: 'noble', label: '獎勵分' },
      { key: 'other', label: '其他加減分' }
    ],
    countField: null,
    tiebreak: 'none'
  }
];
