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
  | 'manor'
  | 'orpheus';

export function detectSceneArtTheme(
  campaignName = '',
  location = '',
  rulesetPackId = ''
): SceneArtTheme {
  const corpus = `${campaignName} ${location}`;
  if (/零秒乘客|俄耳甫斯|闰秒|orpheus|德尔菲/i.test(corpus)) return 'orpheus';
  if (/星铜怀表|钟表|新手实训|储藏室/.test(corpus)) return 'tutorial';
  if (/青瓷雨夜|永安典|青石烟雨|当铺|戏台回廊|樟木地库|青溪/.test(corpus)) return 'celadon_town';
  if (/云海方舟|浮空城|信风号|风车悬桥|星象天文台|风暴核心锚室|苍穹遗庭/.test(corpus)) return 'sky_ark';
  if (/雾灯守望塔|灰岬|菲涅耳|海蚀洞|驳船屋/.test(corpus)) return 'lighthouse';
  if (/微光鼠堡|橡果钟|霜叶镇|水车磨坊|发条齿轮阁楼|猫头鹰旧巢|树根集市/.test(corpus)) return 'acorn_bell';
  if (/四〇四|404|实验楼|宿舍|校园|值班室|消防楼梯/.test(corpus)) return 'campus';
  if (/列车|雾港|车厢|蒸汽|餐车|站台/.test(corpus)) return 'train';
  if (/星坠|学院|秘法|钟楼|奥术/.test(corpus)) return 'dnd_academy';
  if (/布莱克伍德|庄园|门厅/.test(corpus)) return 'manor';
  if (/灰岩|哥布林|太阳石|废墟|营地|地城/.test(corpus)) return 'dnd_ruins';
  if (rulesetPackId === 'dnd5e-subset') {
    if (/港|海|岛|船|珊瑚|潮|礁|潜|水手/.test(corpus)) return 'lighthouse';
    if (/雪|霜|冰|冬|极地|冻/.test(corpus)) return 'train';
    if (/林|森|园|花|鹿|精|蜜|蘑菇|田野/.test(corpus)) return 'acorn_bell';
    if (/飞|云|空|浮|翼|舰/.test(corpus)) return 'sky_ark';
    if (/学院|星|书|法|塔|奥|图书馆/.test(corpus)) return 'dnd_academy';
    return 'dnd_ruins';
  }
  if (/雪|冰|列车|火车|站|极|冻/.test(corpus)) return 'train';
  if (/海|岛|船|灯塔|渔|湾|潮|渡/.test(corpus)) return 'lighthouse';
  if (/阁楼|钟|表|书房|屋/.test(corpus)) return 'tutorial';
  if (/巷|茶|戏|楼|坊|街|古镇|烟雨|灯笼|竹|祠/.test(corpus)) return 'celadon_town';
  if (/学|校|寝|馆|实验室|病院/.test(corpus)) return 'campus';
  if (/林|村|镇|森/.test(corpus)) return 'acorn_bell';
  return 'manor';
}
