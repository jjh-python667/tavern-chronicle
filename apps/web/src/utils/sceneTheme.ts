export type SceneArtTheme =
  | 'tutorial'
  | 'campus'
  | 'train'
  | 'lighthouse'
  | 'acorn_bell'
  | 'celadon_town'
  | 'sky_ark'
  | 'dnd_ruins'
  | 'dnd_academy'
  | 'manor';

export function detectSceneArtTheme(
  campaignName = '',
  location = '',
  rulesetPackId = ''
): SceneArtTheme {
  const corpus = `${campaignName} ${location}`;
  if (/星铜怀表|钟表|新手实训|储藏室/.test(corpus)) return 'tutorial';
  if (/青瓷雨夜|永安典|青石烟雨|当铺|戏台回廊|樟木地库|青溪/.test(corpus)) return 'celadon_town';
  if (/云海方舟|浮空城|信风号|风车悬桥|星象天文台|风暴核心锚室|苍穹遗庭/.test(corpus)) return 'sky_ark';
  if (/雾灯守望塔|灰岬|菲涅耳|海蚀洞|驳船屋/.test(corpus)) return 'lighthouse';
  if (/微光鼠堡|橡果钟|霜叶镇|水车磨坊|发条齿轮阁楼|猫头鹰旧巢|树根集市/.test(corpus)) return 'acorn_bell';
  if (/四〇四|404|实验楼|宿舍|校园|值班室|消防楼梯/.test(corpus)) return 'campus';
  if (/列车|雾港|车厢|蒸汽|餐车|站台/.test(corpus)) return 'train';
  if (/星坠|学院|秘法|钟楼|奥术/.test(corpus)) return 'dnd_academy';
  if (/灰岩|哥布林|太阳石|废墟|营地|地城/.test(corpus) || rulesetPackId === 'dnd5e-subset') return 'dnd_ruins';
  return 'manor';
}
