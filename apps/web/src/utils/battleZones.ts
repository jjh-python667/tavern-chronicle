export interface RoomZone {
  id: string;
  locationId?: string;
  name: string;
  bounds: { x: number; y: number; width: number; height: number };
  hint: string;
}
export const zones: Record<string, RoomZone[]> = {
  map_watchmaker_shop: [
    {"id":"zone_loc_watch_front","locationId":"loc_watch_front","name":"钟表铺前厅","bounds":{"x":35,"y":50,"width":640,"height":690},"hint":"展柜绒垫 · 修理账簿"},
    {"id":"zone_loc_watch_storage","locationId":"loc_watch_storage","name":"老旧储藏室","bounds":{"x":710,"y":50,"width":480,"height":690},"hint":"后窗插销 · 货箱脚印"}
  ],
  map_dorm_404: [
    {"id":"zone_loc_guard_room","locationId":"loc_guard_room","name":"一楼值班室","bounds":{"x":60,"y":48,"width":535,"height":245},"hint":"值班登记簿 · 搪瓷茶缸"},
    {"id":"zone_loc_stairwell","locationId":"loc_stairwell","name":"三楼至四楼消防楼梯","bounds":{"x":870,"y":46,"width":340,"height":250},"hint":"消防门踏板 · 应急指示灯"},
    {"id":"zone_loc_room_404","locationId":"loc_room_404","name":"404 声学隔离实验室","bounds":{"x":650,"y":42,"width":200,"height":256},"hint":"隔音棉接缝 · 示波器"},
    {"id":"map_dorm_404_3","name":"配电间","bounds":{"x":870,"y":520,"width":342,"height":209},"hint":"留意配电间的出入口与照明"},
    {"id":"map_dorm_404_4","name":"红灯走廊","bounds":{"x":164,"y":326,"width":982,"height":147},"hint":"留意红灯走廊的出入口与照明"}
  ],
  map_celadon_pawnshop: [
    {"id":"zone_loc_cp_pier","locationId":"loc_cp_pier","name":"青石烟雨码头","bounds":{"x":385,"y":410,"width":500,"height":316},"hint":"青石系缆柱 · 乌篷船篷"},
    {"id":"zone_loc_cp_hall","locationId":"loc_cp_hall","name":"永安当铺大堂","bounds":{"x":55,"y":65,"width":280,"height":645},"hint":"典当高柜 · 算盘梁"},
    {"id":"zone_loc_cp_stage","locationId":"loc_cp_stage","name":"后院戏台回廊","bounds":{"x":370,"y":50,"width":535,"height":340},"hint":"戏台琵琶 · 回廊戏单"},
    {"id":"zone_loc_cp_vault","locationId":"loc_cp_vault","name":"樟木地库暗室","bounds":{"x":945,"y":440,"width":300,"height":310},"hint":"樟木箱扣 · 青瓷坛口"},
    {"id":"map_celadon_pawnshop_4","name":"东厢","bounds":{"x":940,"y":62,"width":300,"height":350},"hint":"留意东厢的出入口与照明"}
  ],
  map_sky_ark: [
    {"id":"zone_loc_sa_deck","locationId":"loc_sa_deck","name":"「信风号」甲板栈桥","bounds":{"x":1030,"y":180,"width":210,"height":430},"hint":"双舵罗盘 · 桅索挂扣"},
    {"id":"zone_loc_sa_bridge","locationId":"loc_sa_bridge","name":"风车悬桥集市","bounds":{"x":378,"y":510,"width":610,"height":205},"hint":"悬桥风车 · 商贩秤台"},
    {"id":"zone_loc_sa_observatory","locationId":"loc_sa_observatory","name":"日晷星象天文台","bounds":{"x":58,"y":197,"width":403,"height":385},"hint":"日晷刻线 · 黄铜星盘"},
    {"id":"zone_loc_sa_core","locationId":"loc_sa_core","name":"风暴核心锚室","bounds":{"x":515,"y":287,"width":286,"height":213},"hint":"以太晶簇 · 锚链绞盘"}
  ],
  map_acorn_bell: [
    {"id":"zone_loc_mb_square","locationId":"loc_mb_square","name":"树根集市广场","bounds":{"x":745,"y":325,"width":470,"height":340},"hint":"蘑菇摊伞 · 面包炉台"},
    {"id":"zone_loc_mb_mill","locationId":"loc_mb_mill","name":"苔藓水车磨坊","bounds":{"x":131,"y":277,"width":278,"height":237},"hint":"水磨轮轴 · 苔藓水槽"},
    {"id":"zone_loc_mb_rafter","locationId":"loc_mb_rafter","name":"发条齿轮阁楼","bounds":{"x":150,"y":80,"width":255,"height":180},"hint":"发条钥匙孔 · 阁楼横梁"},
    {"id":"zone_loc_mb_nest","locationId":"loc_mb_nest","name":"钟楼猫头鹰旧巢","bounds":{"x":799,"y":55,"width":351,"height":245},"hint":"旧巢枝条 · 钟绳末端"}
  ],
  map_fog_lighthouse: [
    {"id":"zone_loc_lh_dock","locationId":"loc_lh_dock","name":"灰岬栈桥与驳船屋","bounds":{"x":455,"y":289,"width":485,"height":238},"hint":"栈桥缆桩 · 驳船屋浆架"},
    {"id":"zone_loc_lh_watchroom","locationId":"loc_lh_watchroom","name":"灯塔底层值班室","bounds":{"x":144,"y":363,"width":266,"height":163},"hint":"值班海图 · 灯油量尺"},
    {"id":"zone_loc_lh_lantern","locationId":"loc_lh_lantern","name":"塔顶菲涅耳灯室","bounds":{"x":145,"y":204,"width":264,"height":150},"hint":"菲涅耳透镜 · 塔顶转台"},
    {"id":"zone_loc_lh_seacave","locationId":"loc_lh_seacave","name":"潮汐海蚀洞","bounds":{"x":1020,"y":190,"width":242,"height":421},"hint":"潮线贝壳 · 洞内小艇"}
  ],
  map_mist_train: [
    {"id":"zone_loc_dining_car","locationId":"loc_dining_car","name":"三号暖气餐车","bounds":{"x":125,"y":290,"width":400,"height":234},"hint":"餐桌茶杯 · 暖气阀"},
    {"id":"zone_loc_sleeper_car","locationId":"loc_sleeper_car","name":"六号头等卧铺车厢","bounds":{"x":736,"y":285,"width":347,"height":240},"hint":"卧铺铜铃 · 窗沿冰霜"},
    {"id":"zone_loc_conductor_cabin","locationId":"loc_conductor_cabin","name":"列车长调度室","bounds":{"x":541,"y":306,"width":179,"height":211},"hint":"调度电报 · 列车时刻簿"},
    {"id":"zone_loc_car_seven","locationId":"loc_car_seven","name":"封锁的第七节车厢","bounds":{"x":1090,"y":290,"width":171,"height":235},"hint":"尾车封条 · 联结风挡"}
  ],
  map_starfall_academy: [
    {"id":"zone_loc_star_plaza","locationId":"loc_star_plaza","name":"星坠学院 · 正门星辉广场","bounds":{"x":57,"y":60,"width":350,"height":650},"hint":"星辉喷泉 · 学院布告牌"},
    {"id":"zone_loc_alchemy_greenhouse","locationId":"loc_alchemy_greenhouse","name":"月光炼金温室","bounds":{"x":850,"y":419,"width":373,"height":300},"hint":"月光花圃 · 炼金烧瓶"},
    {"id":"zone_loc_forbidden_gallery","locationId":"loc_forbidden_gallery","name":"星象禁书廊","bounds":{"x":850,"y":64,"width":378,"height":315},"hint":"讲义台 · 禁书架"},
    {"id":"zone_loc_clocktower_top","locationId":"loc_clocktower_top","name":"秘法钟楼顶层","bounds":{"x":456,"y":197,"width":345,"height":453},"hint":"钟楼主轴 · 星盘铭文"}
  ],
  map_blackwood_manor: [
    {"id":"zone_loc_foyer","locationId":"loc_foyer","name":"庄园门厅","bounds":{"x":53,"y":65,"width":340,"height":674},"hint":"门厅挂钟 · 旋梯扶手"},
    {"id":"zone_loc_study","locationId":"loc_study","name":"二楼红木书房","bounds":{"x":435,"y":65,"width":395,"height":305},"hint":"壁炉灰烬 · 红木书桌"},
    {"id":"map_blackwood_manor_2","name":"宴会厅","bounds":{"x":430,"y":412,"width":400,"height":315},"hint":"留意宴会厅的出入口与照明"},
    {"id":"map_blackwood_manor_3","name":"玻璃暖房","bounds":{"x":880,"y":60,"width":330,"height":670},"hint":"留意玻璃暖房的出入口与照明"}
  ],
  map_greystone_ruins: [
    {"id":"zone_loc_ruins_gate","locationId":"loc_ruins_gate","name":"太阳石碎石门楼","bounds":{"x":62,"y":117,"width":370,"height":545},"hint":"碎石拱门 · 营地泥地"},
    {"id":"zone_loc_rune_hall","locationId":"loc_rune_hall","name":"矮人锻炉密室","bounds":{"x":915,"y":113,"width":315,"height":545},"hint":"锻炉风箱 · 太阳石祭坛"},
    {"id":"map_greystone_ruins_2","name":"断柱中庭","bounds":{"x":460,"y":96,"width":400,"height":600},"hint":"留意断柱中庭的出入口与照明"}
  ],
  map_orpheus_liner: [
    {"id":"zone_loc_orp_salon","locationId":"loc_orp_salon","name":"主甲板沙龙 · 迎新晚宴厅","bounds":{"x":50,"y":65,"width":350,"height":645},"hint":"航海时计 · 气动管口"},
    {"id":"zone_loc_orp_bulkhead","locationId":"loc_orp_bulkhead","name":"二层水密隔离走廊","bounds":{"x":439,"y":53,"width":361,"height":300},"hint":"水密门框 · 气动管表"},
    {"id":"zone_loc_orp_infirmary","locationId":"loc_orp_infirmary","name":"船舱医务与冷检室","bounds":{"x":437,"y":404,"width":254,"height":318},"hint":"冷检台 · 医用冷柜"},
    {"id":"zone_loc_orp_archives","locationId":"loc_orp_archives","name":"船载中枢终端室","bounds":{"x":695,"y":394,"width":119,"height":325},"hint":"中枢屏幕 · 通讯耳机"},
    {"id":"zone_loc_orp_observatory","locationId":"loc_orp_observatory","name":"天球观测厅 · 逆向密室","bounds":{"x":838,"y":51,"width":383,"height":306},"hint":"观测窗 · 天球投影仪"},
    {"id":"zone_loc_orp_lower_engine","locationId":"loc_orp_lower_engine","name":"底舱轮机与黑匣子锚室","bounds":{"x":831,"y":597,"width":215,"height":146},"hint":"轮机转速表 · 黑匣子外壳"},
    {"id":"zone_loc_orp_breaker_3f","locationId":"loc_orp_breaker_3f","name":"三楼配电箱检修间","bounds":{"x":835,"y":388,"width":383,"height":197},"hint":"配电总闸 · 绝缘手套"},
    {"id":"zone_loc_orp_anchor_core","locationId":"loc_orp_anchor_core","name":"闰秒锚点核心舱","bounds":{"x":1058,"y":604,"width":171,"height":135},"hint":"核心校时盘 · 锚点线圈"}
  ],
  map_tavern_crossroads: [
    {"id":"map_tavern_crossroads_0","name":"玄关","bounds":{"x":65,"y":40,"width":410,"height":220},"hint":"留意玄关的出入口与照明"},
    {"id":"map_tavern_crossroads_1","name":"炉火大厅","bounds":{"x":60,"y":285,"width":400,"height":432},"hint":"留意炉火大厅的出入口与照明"},
    {"id":"map_tavern_crossroads_2","name":"橡木吧台","bounds":{"x":486,"y":68,"width":327,"height":452},"hint":"留意橡木吧台的出入口与照明"},
    {"id":"map_tavern_crossroads_3","name":"丝绒包厢","bounds":{"x":830,"y":57,"width":360,"height":395},"hint":"留意丝绒包厢的出入口与照明"},
    {"id":"map_tavern_crossroads_4","name":"酒窖","bounds":{"x":487,"y":562,"width":666,"height":182},"hint":"留意酒窖的出入口与照明"}
  ]
};
