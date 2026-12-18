import { useEffect, useState } from 'react';
import {
  BookOpenCheck,
  ChevronLeft,
  ChevronRight,
  Command,
  Dices,
  Download,
  GraduationCap,
  HelpCircle,
  Rocket,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  Wifi,
  X
} from 'lucide-react';

import { useAppStore } from '../store/useAppStore';
import { downloadSanitizedDiagnostics } from '../utils/diagnosticsExport';
import { hasSeenOnboarding, markOnboardingSeen } from '../utils/onboardingState';

export { hasSeenOnboarding, markOnboardingSeen };
export type GuideTab = 'quickstart' | 'multiplayer' | 'antisp' | 'commands';

const TABS: Array<{ id: GuideTab; label: string; icon: typeof Rocket }> = [
  { id: 'quickstart', label: '快速上手', icon: Rocket },
  { id: 'multiplayer', label: '多人联机指南', icon: Wifi },
  { id: 'antisp', label: '防剧透与 KP 工具', icon: ShieldCheck },
  { id: 'commands', label: '跑团指令速查', icon: Command }
];

export function OnboardingGuideModal({
  open,
  initialTab = 'quickstart',
  isGuest,
  onClose,
  onOpenModules,
  onOpenRoom,
  onOpenSettings
}: {
  open: boolean;
  initialTab?: GuideTab;
  isGuest: boolean;
  onClose: () => void;
  onOpenModules: () => void;
  onOpenRoom: () => void;
  onOpenSettings: () => void;
}) {
  const [activeTab, setActiveTab] = useState<GuideTab>(initialTab);
  const [launchingTutorial, setLaunchingTutorial] = useState(false);
  const [diagHint, setDiagHint] = useState<string | null>(null);
  const launchTutorial = useAppStore((s) => s.launchTutorial);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  if (!open) return null;

  const activeIndex = TABS.findIndex((t) => t.id === activeTab);

  const handleFinish = () => {
    markOnboardingSeen();
    onClose();
  };

  return (
    <div className="desk-overlay fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-3xl max-h-[90vh] rounded-2xl border border-[var(--border)] bg-[var(--bg-panel)] shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <HelpCircle className="w-5 h-5 text-[var(--accent)] shrink-0" />
            <h2 className="text-base font-semibold truncate">跑团编年史 · 新手教程与联机指南</h2>
          </div>
          <button
            type="button"
            onClick={handleFinish}
            className="p-1.5 rounded hover:bg-[var(--bg-elevated)] cursor-pointer"
            aria-label="关闭教程"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Bar */}
        <div className="px-5 py-2.5 border-b border-[var(--border)] bg-[var(--bg-elevated)]/60 flex flex-wrap gap-1.5 shrink-0">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm font-semibold'
                    : 'border border-[var(--border)] bg-[var(--bg-panel)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs sm:text-sm leading-relaxed">
          {activeTab === 'quickstart' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 flex-1 min-w-[200px]">
                  <div className="font-semibold text-[var(--accent)] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    2 分钟亲手跑完一局「调查 + 实战对抗」新手实训
                  </div>
                  <p className="text-xs text-[var(--text-main)]">
                    第一次玩 TRPG？直接启动内置互动教学剧本《失窃的星铜怀表》，跟着 4 步实训任务栏亲手体验行动宣言、1d100 侦查检定、地图切换与实战对抗！
                  </p>
                </div>
                {!isGuest && (
                  <button
                    type="button"
                    disabled={launchingTutorial}
                    onClick={async () => {
                      setLaunchingTutorial(true);
                      markOnboardingSeen();
                      try {
                        await launchTutorial();
                        onClose();
                      } finally {
                        setLaunchingTutorial(false);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <GraduationCap className="w-4 h-4" />
                    {launchingTutorial ? '正在开团...' : '立即开始 2 分钟实战实训'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[var(--text-main)]">
                      ① 从「副本库」一键开团，或导入外部剧本 / 角色卡
                    </span>
                    {!isGuest && (
                      <button
                        type="button"
                        onClick={() => {
                          markOnboardingSeen();
                          onClose();
                          onOpenModules();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer shrink-0"
                      >
                        <BookOpenCheck className="w-3.5 h-3.5" />
                        打开模组库
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    内置 10 套官方手绘剧本 + 1 套 2 分钟教学 + 20 套社区扩展（共 31 个可玩世界，另含顶栏 2 部独立 AI 旗舰剧场，每套官方本自带 3–4 张预设角色卡）：《零秒乘客：俄耳甫斯号》（CoC 旗舰元叙事）、《子夜四〇四》（CoC 校园微恐）、《青瓷雨夜》（CoC 1933 江南古镇民俗悬疑）、《云海方舟》（D&D 蒸汽魔导飞艇空岛）、《微光鼠堡：失落的橡果钟》（D&D 微缩童话奇幻）、《雾灯守望塔》（CoC 孤岛海洋悬疑）、《雾港末班车》（CoC 1928 蒸汽列车）、《星坠学院》（D&D 魔法学院）、《布莱克伍德庄园》（CoC 维多利亚古宅）、《灰岩哨站》（D&D 地城探险）。同时支持上传 Word（<code>.docx</code>）/ Markdown（<code>.md</code>/<code>.txt</code>）剧本自动防剧透拆解。
                  </p>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 space-y-2">
                  <div className="font-semibold text-sm text-[var(--text-main)]">
                    ② 选择开团模式与顶栏视角
                  </div>
                  <ul className="text-xs text-[var(--text-muted)] space-y-1 list-disc list-inside">
                    <li>
                      <strong className="text-[var(--text-main)]">AI-GM 全自动主持</strong>：适合 1~4 人全员玩家，AI 自动判官裁决并推进剧情。
                    </li>
                    <li>
                      <strong className="text-[var(--text-main)]">真人 KP / DM + AI 副手</strong>：同学语音开黑首推，AI 帮你阅读幕后并起草旁白、推荐检定，支持点名检定与图片展示物。
                    </li>
                    <li>
                      <strong className="text-[var(--text-main)]">新手引导模式（默认开启）</strong>：顶栏随时可切换「新手引导 / 完整桌面」。开启后，每位玩家在输入框上方都能看到无剧透的建议行动卡片（明确标出怎么运行、有何后果），每条骰点/战斗/施法卡片底部也会给出白话规则解读。
                    </li>
                    <li>
                      <strong className="text-[var(--text-main)]">顶栏视图切换</strong>：房主可在「玩家桌面」与「KP 幕后」间一键切换；右侧保留同桌在线准备、调查员状态、快捷骰盘与战斗先攻追踪；手机等窄屏设备点顶部「资料」「桌面」按钮呼出侧边抽屉。
                    </li>
                  </ul>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-sm text-[var(--text-main)]">
                      ③ 免 Key 本地体验，或配置自己的大模型
                    </span>
                    {!isGuest && (
                      <button
                        type="button"
                        onClick={() => {
                          markOnboardingSeen();
                          onClose();
                          onOpenSettings();
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-xs font-medium cursor-pointer shrink-0"
                      >
                        <Settings className="w-3.5 h-3.5 text-[var(--accent)]" />
                        配置模型
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    初次打开无需 API Key，默认使用内置中文演示引擎。一键支持 DeepSeek、硅基流动、通义千问（百炼）、智谱 GLM、Kimi、OpenRouter、Claude、Gemini 及本机 Ollama / LM Studio，可存为多套预设、导出无密钥调参配置，并支持「双模型拆分」与流式一键停止。
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-input)] p-3 text-xs text-[var(--text-muted)] space-y-1.5">
                <div>
                  <strong className="text-[var(--text-main)]">核心机制提示 · 重写旁白 (Swipe) ≠ 改行动分叉 (Fork)：</strong>
                  点「重写旁白」会<strong>严格沿用同一组骰面与状态</strong>重润文笔；点「改行动分叉」才会回到上一回合之前派生全新平行时间线。
                </div>
                <div>
                  <strong className="text-[var(--text-main)]">桌面效率技巧：</strong>
                  按 <code className="font-mono">1</code>–<code className="font-mono">4</code> 直接选建议卡、按 <code className="font-mono">Z</code> 进入沉浸阅读、按 <code className="font-mono">?</code> 查看全部快捷键；点场景横幅「赏画」可全屏欣赏手绘原画；右侧骰盘内藏 *Ironsworn* 风格「灵感神谕表」供即兴抽签。
                </div>
              </div>
            </div>
          )}

          {activeTab === 'multiplayer' && (
            <div className="space-y-4">
              <div className="rounded-xl border border-[var(--accent)]/40 bg-[var(--accent-soft)] p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5 text-xs">
                  <div className="font-semibold text-[var(--accent)] flex items-center gap-1.5">
                    <Users className="w-4 h-4" />
                    同学免安装：房主开服，好友手机/电脑浏览器直接加入
                  </div>
                  <div className="text-[var(--text-muted)]">
                    建议开黑步骤：先从「模组库」用「真人 KP + AI 副手」或「AI-GM」开团，再点击顶栏「联机」分享链接。
                  </div>
                </div>
                {!isGuest && (
                  <button
                    type="button"
                    onClick={() => {
                      markOnboardingSeen();
                      onClose();
                      onOpenRoom();
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-semibold cursor-pointer shrink-0"
                  >
                    <Wifi className="w-3.5 h-3.5" />
                    打开联机面板
                  </button>
                )}
              </div>

              <p className="text-sm leading-6">联机时只需房主配置一次模型和 API Key，也可以用本机 Ollama。同学用手机或电脑浏览器扫码或打开房间链接即可加入，无需安装或填写密钥。访客读取或修改房主密钥的请求会收到 403。真人 KP 模式默认不调用模型，主动使用 AI 副手时才会发起调用。</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 space-y-2">
                  <div className="font-semibold text-sm text-[var(--text-main)]">
                    方案 A：同 Wi-Fi / 宿舍局域网 / 手机热点
                  </div>
                  <ol className="space-y-1.5 text-[var(--text-muted)] list-decimal list-inside">
                    <li>
                      房主点击右上角 <strong>「联机」</strong>。若使用桌面客户端，点击 <strong>「一键开启局域网联机 (0.0.0.0)」</strong>；若从源码运行，则在项目根目录执行 <code>pnpm host:lan</code>。
                    </li>
                    <li>
                      复制面板中显示「同 Wi-Fi / 宿舍局域网」的 <code>http://192.168.x.x:3456/?join=邀请码</code> 链接发给同学。
                    </li>
                    <li>
                      同学用浏览器打开链接，填写昵称后即可认领预设调查员/冒险者，或点 <strong>「骰子车卡」</strong> 现场生成 CoC（3d6×5）/ D&D（4d6k3）角色入桌！
                    </li>
                  </ol>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 space-y-2">
                  <div className="font-semibold text-sm text-[var(--text-main)]">
                    方案 B：异地 / 跨校园网联机（推荐）
                  </div>
                  <ol className="space-y-1.5 text-[var(--text-muted)] list-decimal list-inside">
                    <li>
                      房主和异地同学均安装并登录同一组虚拟局域网软件（推荐 <strong>Tailscale</strong>、<strong>EasyTier</strong> 或 <strong>ZeroTier</strong>）。
                    </li>
                    <li>
                      房主同样在 <strong>「联机」</strong> 弹窗点击开启 <code>0.0.0.0</code> 监听（或运行 <code>pnpm host:lan</code>）。
                    </li>
                    <li>
                      面板会自动识别虚拟网卡 IP，复制标注「异地组网」的 <code>100.x.x.x:3456/?join=邀请码</code> 链接发给好友即可高速穿透直连。
                    </li>
                  </ol>
                </div>
              </div>

              <div className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning)]/5 p-3.5 space-y-2 text-xs">
                <div className="font-semibold text-[var(--warning)]">连不通 / 掉线 3 步快速排查</div>
                <ul className="space-y-1 text-[var(--text-muted)] list-disc list-inside">
                  <li>
                    <strong className="text-[var(--text-main)]">Windows 防火墙拦截</strong>：如果同学网页一直转圈超时，请在 Windows Defender 防火墙中允许 <code>node.exe</code> / <code>tavern-node.exe</code> 在「专用网络」放行。
                  </li>
                  <li>
                    <strong className="text-[var(--text-main)]">校园网 AP 设备隔离</strong>：部分高校公共 Wi-Fi 禁止设备间互访，此时请全员连房主手机热点，或直接使用方案 B 虚拟局域网。
                  </li>
                  <li>
                    <strong className="text-[var(--text-main)]">换设备重连 / 席位被占</strong>：每个席位绑有独立令牌防止误抢；如好友换浏览器重连，房主可在「联机」弹窗点该席位的 <strong>「释放」</strong>，再让好友重新输入邀请码认领即可。
                  </li>
                </ul>
                <div className="text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border)]/60 flex flex-wrap items-center justify-between gap-2">
                  <span>安全提示：请仅在局域网或加密虚拟内网中与熟人联机，切勿将未鉴权的本地服务端口直接暴露到公网路由器。</span>
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={async () => {
                        const file = await downloadSanitizedDiagnostics('txt');
                        setDiagHint(`已导出脱敏诊断包：${file}`);
                      }}
                      className="px-2 py-1 rounded border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[11px] text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      导出脱敏诊断 (TXT)
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        const file = await downloadSanitizedDiagnostics('json');
                        setDiagHint(`已导出脱敏诊断包：${file}`);
                      }}
                      className="px-2 py-1 rounded border border-[var(--border)] bg-[var(--bg-panel)] hover:border-[var(--accent)] text-[11px] text-[var(--text-main)] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3 h-3" />
                      JSON
                    </button>
                  </div>
                </div>
                {diagHint && (
                  <div className="text-[11px] text-[var(--success)]">
                    {diagHint}（所有 API Key、令牌、邮箱与隧道 URL 已自动脱敏）
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'antisp' && (
            <div className="space-y-3.5 text-xs">
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 space-y-1.5">
                <div className="font-semibold text-sm text-[var(--text-main)]">
                  1. 默认开启「防剧透（战争迷雾）」
                </div>
                <p className="text-[var(--text-muted)]">
                  在 <strong>「玩家桌面」</strong> 视角下（以及所有通过邀请码加入的同学浏览器），防剧透机制全程生效：所有标注 <code>gm_secret</code> 的设定、GM 暗骰（<code>/rh</code>）与未解锁真相都在服务端被拦截，不仅玩家看不到，连 <strong>公开叙事 AI 模型</strong> 也无法读取，杜绝 AI 不小心剧透。
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 space-y-1.5">
                <div className="font-semibold text-sm text-[var(--text-main)]">
                  2. 房主切入「GM 幕后」掌控全局与解锁线索
                </div>
                <p className="text-[var(--text-muted)]">
                  只有房主本机顶栏存在 <strong>「GM 幕后」</strong> 按钮。切入后可在左侧查看带「秘密」徽章的幕后条目并随时点 <strong>「披露」</strong>（全员公开或仅发给某一名玩家）；右侧「上下文与战争迷雾遥测」会实时汇报每回合拦截了几条秘密、每条世界书因何关键词命中、以及是否有条目因 Token 预算被裁剪。
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3.5 space-y-1.5">
                <div className="font-semibold text-sm text-[var(--text-main)]">
                  3. 真人 KP 跑图三件套 + 导入剧本自动加锁
                </div>
                <p className="text-[var(--text-muted)]">
                  开启「真人 KP + AI 副手」或切入「GM 幕后」后，底部协作台可切换 <strong>✍️ 叙事 / AI 副手</strong>、<strong>🎯 点名检定</strong>（玩家卡片点「立即投骰」响应）与 <strong>🖼️ 发图片线索 / Handouts</strong>；顶部可「切换场景」，右侧可控制「⚔️ 战斗先攻追踪条」，且历史旁白/发言均支持房主原地微调「编辑」。上传 <code>.docx</code> / <code>.md</code> 剧本时，含 <code>【GM秘密】</code>/<code>真相</code>/<code>KP</code>/<code>暗格</code> 的章节会自动挂锁保护。
                </p>
              </div>
            </div>
          )}

          {activeTab === 'commands' && (
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    cmd: '/rc 侦查 困难 +1',
                    desc: 'CoC 技能检定（支持 .rc/.ra、常规/困难/极难、+1/+2 或 b1/p1 奖惩骰）。失败后可直接点卡片上的「🔥 烧幸运」或「⚡ 孤注一掷」。'
                  },
                  {
                    cmd: '/rc 察觉 优势',
                    desc: 'D&D 5e 规则下自动掷 2d20 取高（优势）或「劣势」取低，叠加调整值对比 DC 10/15/20 判定。'
                  },
                  {
                    cmd: '.st 力量60 侦查75 HP12 幸运65',
                    desc: '兼容海豹骰习惯的批量录卡/改属性指令；也可以点击右侧面板「人物卡 / .st」可视化修改全套属性与背包。'
                  },
                  {
                    cmd: '/burn 8 图书馆使用',
                    desc: '直接消耗指定幸运点数挽回检定并记录到事件流中。'
                  },
                  {
                    cmd: '/sc 1/1d6 目睹异象',
                    desc: 'CoC 理智检定（默认 /sc 为 0/1d6）。单次掉 SAN ≥ 5 自动触发临时疯狂并掷 1d10 抽取具体症状。'
                  },
                  {
                    cmd: '/r 2d6+3  或  /rh 1d100 暗骰',
                    desc: '/r 为全桌公开掷骰；/rh 为仅 GM 幕后可见的暗骰，不暴露给玩家。'
                  },
                  {
                    cmd: '/hp -3 堕落石块  |  /fact 确认的正史',
                    desc: '快速扣血或记录一条永久写入世界状态与后续回忆的正史事实。'
                  },
                  {
                    cmd: '输入框右下角「公开行动」下拉',
                    desc: '选择任意玩家或 GM 发送私聊密语（WHISPER），严格仅发送方、接收方与 GM 可见。'
                  }
                ].map((item) => (
                  <div
                    key={item.cmd}
                    className="rounded-xl border border-[var(--border)] bg-[var(--bg-elevated)] p-3 space-y-1"
                  >
                    <div className="font-mono font-semibold text-[var(--accent)] flex items-center gap-1.5">
                      <Dices className="w-3.5 h-3.5 shrink-0" />
                      <span>{item.cmd}</span>
                    </div>
                    <p className="text-[var(--text-muted)] leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[var(--border)] bg-[var(--bg-elevated)]/50 flex items-center justify-between gap-2 shrink-0 text-xs">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={activeIndex <= 0}
              onClick={() => setActiveTab(TABS[Math.max(0, activeIndex - 1)].id)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              上一页
            </button>
            <button
              type="button"
              disabled={activeIndex >= TABS.length - 1}
              onClick={() => setActiveTab(TABS[Math.min(TABS.length - 1, activeIndex + 1)].id)}
              className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-panel)] disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
            >
              下一页
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            onClick={handleFinish}
            className="px-4 py-1.5 rounded-lg bg-[var(--accent)] text-[var(--accent-fg)] font-semibold cursor-pointer"
          >
            知道了，开始使用
          </button>
        </div>
      </div>
    </div>
  );
}
