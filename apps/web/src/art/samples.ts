const papers: [string, RegExp][] = [
  ['crt',/终端|日志|黑匣|传感|屏幕/], ['pawn',/契|典当|当票|账/], ['punch',/穿孔|打孔|校验|机械/],
  ['chart',/海|航|潮|船/], ['will',/遗嘱|火漆|信封/], ['stars',/符文|星|魔法/],
  ['opera',/戏|符纸|曲谱/], ['lab',/实验|检验|医学|血|试剂/], ['telegram',/.*/]
];
export function matchSample(clue:{ title:string; summary:string; handoutTemplate?:string }) {
  return papers.find(([id]) => id === clue.handoutTemplate)?.[0] ??
    papers.find(([,pattern]) => pattern.test(clue.title+clue.summary))![0];
}
