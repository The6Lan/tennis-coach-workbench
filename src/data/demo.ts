// 演示数据：全部为虚构示例（学员、课程、卡片均为样例），用于 v1 界面样式展示。
// 真实数据由本机 Obsidian 库「网球🎾教学」提供（见 设置 → Obsidian 库路径）。

export type StudentStatus = '在训' | '停课'

export interface Student {
  id: string
  name: string
  level: string
  startPoint: string
  status: StudentStatus
  count: number
  lastLesson: string
  firstLesson: string
  goal: string
  color: string
}

export type CardStatus = '待验证' | '待整理' | '已验证' | '已修正' | '暂不适用'

export interface KnowledgeCard {
  id: string
  title: string
  category: string
  question: string
  tags: string[]
  status: CardStatus
  source: string[]
  occurrences: string[]
  updated: string
  desc: string
  method?: string
  condition?: string
  basis?: string
  effect?: string
  revised?: string
}

export interface DocItem {
  tag?: string
  text: string
  /** 小节标题（如教练版里的「技术目标」） */
  heading?: boolean
}

export interface DocTable {
  headers: string[]
  rows: string[][]
}

export interface DocSection {
  title: string
  items: DocItem[]
  tables?: DocTable[]
}

export interface StudentDoc {
  summary: string
  goals: string[]
  keyPoints: { title: string; points: string[]; table?: DocTable; note?: string }[]
  mistakes: { wrong: string; fix: string }[]
  homework: { title: string; detail: string; standard: string }[]
  closing: string
}

export type LessonStatus = '已落盘' | '待确认'

export interface Lesson {
  id: string
  date: string
  /** 同一天同一学员的第 2 节起带序号：'（二）'、'（三）'…；第一节为空字符串 */
  seq?: string
  studentId: string
  title: string
  format: '私教' | '团课'
  duration: number
  status: LessonStatus
  tags: string[]
  files: { name: string; kind: string; ok: boolean }[]
  coachDoc?: DocSection[]
  studentDoc?: StudentDoc
  /** 原始素材摘录（真实库读取时填入；没有文件则空） */
  rawMaterial?: string
  cardIds: string[]
  compliance: string[]
  retrieved: string[]
  feedback?: { id: string; text: string }[]
}

export const coachName = '懒教练'
export const vaultName = '网球🎾教学'

export const categories = ['技术知识研究', '教学问题与解释', '教学经验与方法', '待解决问题与探索', '教学体系与创新']

export const students: Student[] = [
  {
    id: 's1', name: '阿哲', level: '进阶', startPoint: '2025-09 起，有 3 年球龄', status: '在训', count: 24,
    lastLesson: '2026-12-26', firstLesson: '2025-09-06', goal: '比赛稳定性：发球与正手连续输出',
    color: '#2E6B4F',
  },
  {
    id: 's2', name: '小林', level: '初级', startPoint: '2026-03 起，零基础转入门', status: '在训', count: 12,
    lastLesson: '2026-12-24', firstLesson: '2026-03-14', goal: '先把正反手动作框架打顺',
    color: '#B96A3E',
  },
  {
    id: 's3', name: '叮叮', level: '进阶', startPoint: '2025-05 起，青少年', status: '在训', count: 31,
    lastLesson: '2026-12-23', firstLesson: '2025-05-10', goal: '网前意识与截击衔接',
    color: '#4D6E8A',
  },
  {
    id: 's4', name: '大萌', level: '初学', startPoint: '2026-10 起，成人初学', status: '在训', count: 6,
    lastLesson: '2026-12-21', firstLesson: '2026-10-11', goal: '稳定找到击球点，先不急着发力',
    color: '#8A6C4A',
  },
  {
    id: 's5', name: '卷卷', level: '中级', startPoint: '2025-11 起，有其他持拍运动基础', status: '在训', count: 18,
    lastLesson: '2026-12-22', firstLesson: '2025-11-02', goal: '接发球与切削球的实战处理',
    color: '#6E5B8A',
  },
  {
    id: 's6', name: '木木', level: '初学', startPoint: '2026-08 起，成人初学', status: '停课', count: 7,
    lastLesson: '2026-11-15', firstLesson: '2026-08-09', goal: '恢复上课后先找回正手手感',
    color: '#7B8A7A',
  },
]

export const cards: KnowledgeCard[] = [
  {
    id: 'k1', title: '发球抛球：抛在右肩前上方，落点固定在击球区', category: '技术知识研究',
    question: '发球时抛球应该抛在哪里，怎么练才稳定？',
    tags: ['发球', '抛球', '击球区'], status: '待验证',
    source: ['2026-12-26 阿哲 发球抛球与节奏'], occurrences: ['2026-12-26 阿哲 发球抛球与节奏'],
    updated: '2026-12-26',
    desc: '【教练判断】抛球位置在右肩前上方、略偏场内；球落下时刚好进入击球区，不用追着球去找。',
    method: '先只练抛球：抛 10 次，看球落在右脚前外侧同一区域；连续 8 次落在同一块再开始挥拍。',
    condition: '发球抛球左右乱飘、每次击球点都不同。',
    basis: '教练课堂判断；尚待多节课观察是否稳定有效。',
    effect: '待反馈',
  },
  {
    id: 'k2', title: '切削球三类来球与处理', category: '技术知识研究',
    question: '对手削过来的切削球分为哪几类，分别怎么处理？',
    tags: ['切削球', '来球判断', '接球'], status: '待验证',
    source: ['2026-12-18 卷卷 切削球三类来球'], occurrences: ['2026-12-18 卷卷 切削球三类来球'],
    updated: '2026-12-22',
    desc: '【教练观察】低平、带侧旋的切削球落地后前冲不足；高而慢的切削球弹起后变高；带下旋的短切削会往后缩。',
    method: '看旋转与弧线先分类：低平球提前上步用推挡回深；高球等弹起再打；短球果断上步，别原地等。',
    condition: '学员遇到切削球总想发力抢攻，导致失误。',
    basis: '教练课堂判断，待更多学员验证。',
    effect: '待反馈',
  },
  {
    id: 'k3', title: '接发球：先分腿垫步，再引拍', category: '技术知识研究',
    question: '接发球准备时，脚步和引拍的先后顺序是什么？',
    tags: ['接发球', '分腿垫步', '节奏'], status: '已验证',
    source: ['2026-12-22 卷卷 接发球站位与分腿垫步'], occurrences: ['2026-12-22 卷卷 接发球站位与分腿垫步', '2026-12-15 阿哲 接发球'],
    updated: '2026-12-23',
    desc: '【教练判断】接发球先做分腿垫步，球离开对方拍面后再判断方向并引拍，不要提前抡拍。',
    method: '对方抛球时做一次分腿垫步；球到网前时小引拍，先把拍面送到球后面。',
    condition: '接发球总是被球顶到、回球软。',
    basis: '卷卷 2 节课、阿哲 1 节课反馈均有效；教练确认。',
    effect: '有效：2 名学员接发回球明显更稳。',
  },
  {
    id: 'k4', title: '上步击球：右脚先出，再到左脚', category: '技术知识研究',
    question: '上步击球为什么是两步，而不是一步迈上去？',
    tags: ['脚步', '上步', '重心'], status: '待验证',
    source: ['2026-12-21 大萌 正手击球点找前方'], occurrences: ['2026-12-21 大萌 正手击球点找前方'],
    updated: '2026-12-21',
    desc: '【教练观察】右脚先出小步找到距离，左脚再跟一步完成重心转移，挥拍时才不会被球挤到。',
    method: '原地喂球，只做「右—左」两步上步，不挥拍；连续 6 次步法正确后再带拍。',
    condition: '击球点偏后、上步后身体还往后仰。',
    basis: '教练课堂判断。',
    effect: '待反馈',
  },
  {
    id: 'k5', title: '怎么向学员解释「击球点在身体前侧」', category: '教学问题与解释',
    question: '怎么让学员听懂击球点要在身体前侧？',
    tags: ['击球点', '教学话术'], status: '待验证',
    source: ['2026-12-21 大萌 正手击球点找前方'], occurrences: ['2026-12-21 大萌 正手击球点找前方'],
    updated: '2026-12-21',
    desc: '【教练判断】别讲「身体前侧」这种抽象词，让学员看球拍触球时是否在左脚前方，用一脚距离做参照。',
    method: '在学员左脚前方一脚处放标志盘；要求每球都在标志盘附近触球。',
    condition: '初学学员理解不了抽象站位描述。',
    basis: '教练课堂判断。',
    effect: '待反馈',
  },
  {
    id: 'k6', title: '引拍不要过大：先让拍头出现在身体右侧', category: '教学问题与解释',
    question: '学员引拍总是太大、来不及击球，怎么解释和纠正？',
    tags: ['引拍', '纠正', '初学'], status: '待验证',
    source: ['2026-12-24 小林 反手引拍时机'], occurrences: ['2026-12-24 小林 反手引拍时机'],
    updated: '2026-12-24',
    desc: '【教练判断】把「引拍小一点」换成「拍头先出现在身体右侧」，学员有明确的画面。',
    method: '慢速喂球，要求在球过网前拍头已就位；拍头超过身体中线就喊停。',
    condition: '挥拍启动慢、总是被球挤到。',
    basis: '教练课堂判断，待多节课验证。',
    effect: '待反馈',
  },
  {
    id: 'k7', title: '正手击球点偏后：后脚站定 + 前脚踏出', category: '教学经验与方法',
    question: '学员正手击球点总在身体侧后方，用什么方法纠正？',
    tags: ['正手', '击球点', '纠正'], status: '待验证',
    source: ['2026-12-21 大萌 正手击球点找前方'], occurrences: ['2026-12-21 大萌 正手击球点找前方'],
    updated: '2026-12-21',
    desc: '【教练判断】让学员站在较靠后的位置，前脚往前踏半步击球，用脚步把击球点「挪」到身前。',
    method: '教练原地手抛球；先固定位置找距离，再左右微调；每球即时反馈「有没有被挤到」。',
    condition: '击球点偏后、挥拍空间被压住。',
    basis: '教练课堂判断。',
    effect: '待反馈',
  },
  {
    id: 'k8', title: '发球抛球不稳：先练抛球落点，再挥拍', category: '教学经验与方法',
    question: '发球抛球总是不稳，先练什么？',
    tags: ['发球', '抛球', '练习设计'], status: '已验证',
    source: ['2026-12-19 小林 发球抛球稳定性'], occurrences: ['2026-12-19 小林 发球抛球稳定性', '2026-12-26 阿哲 发球抛球与节奏'],
    updated: '2026-12-26',
    desc: '【教练判断】抛球不稳时不要带着挥拍一起练，先把抛球单练到落点稳定，再加挥拍。',
    method: '徒手抛球 15 次，看球落点是否落在右脚前外侧一块小区域；稳定 8/10 再挥一次拍。',
    condition: '抛球左右飘、每次击球点都变。',
    basis: '小林 1 节课 + 阿哲 1 节课均见效；教练确认有效。',
    effect: '有效：抛球落点更集中，挥拍不用追球。',
  },
  {
    id: 'k9', title: '引拍时机：球落地时，拍已到位', category: '教学经验与方法',
    question: '反手引拍总是晚半拍，用什么时间参照？',
    tags: ['反手', '引拍', '时机'], status: '待验证',
    source: ['2026-12-24 小林 反手引拍时机'], occurrences: ['2026-12-24 小林 反手引拍时机'],
    updated: '2026-12-24',
    desc: '【教练判断】用「球落地时拍已到位」做时间锚点，比数拍子更好执行。',
    method: '喂球时喊「落」，要求学员球落地瞬间已转肩引拍完成。',
    condition: '反手引拍慢、挥拍仓促。',
    basis: '教练课堂判断。',
    effect: '待反馈',
  },
  {
    id: 'k10', title: '网前截击总是拍面朝上怎么办', category: '待解决问题与探索',
    question: '网前截击总是拍面朝上、球打飞，该怎么改？',
    tags: ['截击', '拍面', '网前'], status: '待整理',
    source: ['2026-12-23 叮叮 网前截击第一拍'], occurrences: ['2026-12-23 叮叮 网前截击第一拍'],
    updated: '2026-12-23',
    desc: '【教练观察】学员截击时想「托」球，手腕上翻导致拍面朝上；需要确认是握拍问题还是准备拍面问题。',
    method: '待补充：下一节课先固定准备时拍面略向前倾，再喂球观察。',
    condition: '网前截击第一拍经常打高或打飞。',
    basis: '课堂观察，尚未整理成方法。',
    effect: '待反馈',
  },
  {
    id: 'k11', title: '切削球在初学阶段是否该教', category: '待解决问题与探索',
    question: '初学学员要不要早早学切削球？',
    tags: ['切削球', '教学顺序'], status: '待整理',
    source: ['2026-12-18 卷卷 切削球三类来球'], occurrences: ['2026-12-18 卷卷 切削球三类来球'],
    updated: '2026-12-18',
    desc: '【教练观察】卷卷有明显基础，学切削很快；但初学学员连基本击球点都不稳，过早教切削是否反而影响正反手框架？',
    method: '待探索：在初学学员第 6–8 节课后再引入切削，对比效果。',
    condition: '初学 / 基础不稳的学员。',
    basis: '教练疑问，尚无结论。',
    effect: '待反馈',
  },
  {
    id: 'k12', title: '学员一紧张就抢拍', category: '待解决问题与探索',
    question: '学员一紧张就提前挥拍抢拍，怎么帮？',
    tags: ['抢拍', '心态', '节奏'], status: '待验证',
    source: ['2026-12-17 小林 正反手衔接脚步'], occurrences: ['2026-12-17 小林 正反手衔接脚步'],
    updated: '2026-12-17',
    desc: '【教练观察】抢拍多发生在学员想「打死这一球」时；先用慢速多球让节奏固定，再加快。',
    method: '喂球时口令「等我抛」；教练抛球后学员才能启动。',
    condition: '对打或比赛时仓促挥拍。',
    basis: '教练课堂判断。',
    effect: '待反馈',
  },
  {
    id: 'k13', title: '成人初学 6 节课最小闭环', category: '教学体系与创新',
    question: '成人初学学员前 6 节课应该覆盖什么，才敢上场对打？',
    tags: ['成人初学', '课程设计'], status: '待验证',
    source: ['2026-12-21 大萌 正手击球点找前方'], occurrences: ['2026-12-21 大萌 正手击球点找前方'],
    updated: '2026-12-21',
    desc: '【教练判断】6 节课可先覆盖：握拍与准备、正手击球点、反手击球点、简单发球、小场对打、发球+接发。',
    method: '按每节课 1 个主题 + 1 个整合小对打设计；不追求发力。',
    condition: '成人零基础、目标是能上场打起来。',
    basis: '教练课堂经验总结，待完整带完一轮验证。',
    effect: '待反馈',
  },
  {
    id: 'k14', title: '青少年专注力：每 8 分钟换一次任务', category: '教学体系与创新',
    question: '青少年学员注意力容易飘，课程节奏怎么安排？',
    tags: ['青少年', '课堂节奏'], status: '待验证',
    source: ['2026-12-23 叮叮 网前截击第一拍'], occurrences: ['2026-12-23 叮叮 网前截击第一拍'],
    updated: '2026-12-23',
    desc: '【教练观察】叮叮在单一练习超过 8 分钟后质量明显下降；换任务或加小比赛后专注度回升。',
    method: '把 60 分钟分成 4–5 个短模块，每个模块 8–10 分钟，穿插小挑战。',
    condition: '青少年学员、注意力持续时间短。',
    basis: '教练课堂观察。',
    effect: '待反馈',
  },
]

export const lessons: Lesson[] = [
  {
    id: 'l1', date: '2026-12-26', studentId: 's1', title: '发球抛球与节奏', format: '私教', duration: 60, status: '已落盘',
    tags: ['发球', '抛球', '节奏'],
    files: [
      { name: '阿哲-2026-12-26-原始素材.md', kind: '素材', ok: true },
      { name: '阿哲-2026-12-26-教练版教案.md', kind: '教练版', ok: true },
      { name: '阿哲-2026-12-26教案.json', kind: '底稿', ok: true },
      { name: '阿哲-2026-12-26教案.docx', kind: '学员版', ok: true },
    ],
    cardIds: ['k1'],
    compliance: ['R-002', 'R-005'],
    retrieved: ['k1', 'k8'],
    studentDoc: {
      summary: '今天只做一件事：把抛球抛稳，让球落在同一个击球区里，挥拍就不追球了。',
      goals: ['抛球落点稳定在右脚前外侧一块小区域', '抛球稳定后再连贯挥拍'],
      keyPoints: [
        { title: '抛球在右肩前上方', points: ['手臂伸直，向上送球，不要往前甩', '球落下时刚好进入击球区，不用追球'] },
        { title: '先抛后挥', points: ['先确认落点，再启动挥拍', '抛得不好就重新抛，不要勉强打'] },
      ],
      mistakes: [
        { wrong: '抛球时手腕往前甩，球往场内飞', fix: '手臂向上送，手掌最后离开球' },
        { wrong: '球还没落稳就急着挥拍', fix: '口令：球到击球区，再起拍' },
      ],
      homework: [
        { title: '徒手抛球 15 次 × 2 组', detail: '看球是否落在右脚前外侧同一块区域。', standard: '每 10 次有 8 次落在同一区域。' },
        { title: '抛球 + 挥拍 10 次', detail: '抛稳了才挥，抛坏重抛。', standard: '10 次里至少 7 次不用追球。' },
      ],
      closing: '下节课先看抛球落点是否稳定，再加入发球节奏练习。',
    },
    coachDoc: [
      { title: '一、教学目标', items: [
        { tag: '教练判断', text: '抛球落点集中到右脚前外侧击球区。' },
        { tag: '教练判断', text: '球落至击球区时自然起拍，不追球。' },
      ] },
      { title: '二、主要内容与延伸', items: [
        { tag: '教练观察', text: '原抛球手腕前甩，球往场内跑。' },
        { tag: '最终教学决策', text: '先单练抛球落点，再合并挥拍。' },
      ] },
      { title: '三、问题发现、解决与检验', items: [
        { tag: '教练判断', text: '抛球不稳的主因是手腕前甩、送球不够高。' },
        { tag: '教练观察', text: '课后检验：15 次抛球中 12 次落在同一区域。' },
      ] },
      { title: '四、教学流程与时间记录', items: [
        { tag: '教练观察', text: '0–10 分 热身与握拍复习；10–30 分 单练抛球；30–50 分 抛球+挥拍；50–60 分 小检验。' },
      ] },
      { title: '五、课后作业', items: [{ tag: '教练判断', text: '徒手抛球 15 次 × 2 组；抛球+挥拍 10 次。' }] },
      { title: '六、下次课调整方向', items: [{ tag: '教练判断', text: '落点稳定后加入击球节奏，先不追求速度。' }] },
      { title: '七、教练知识库记录', items: [{ text: '更新卡片：发球抛球（k1）；参考卡片：发球抛球不稳（k8）。' }] },
    ],
  },
  {
    id: 'l2', date: '2026-12-24', studentId: 's2', title: '反手引拍时机', format: '私教', duration: 60, status: '待确认',
    tags: ['反手', '引拍', '时机'],
    files: [
      { name: '小林-2026-12-24-原始素材.md', kind: '素材', ok: true },
      { name: '小林-2026-12-24-教练版教案.md', kind: '教练版', ok: true },
      { name: '小林-2026-12-24教案.json', kind: '底稿', ok: true },
      { name: '小林-2026-12-24教案.docx', kind: '学员版', ok: true },
    ],
    cardIds: ['k6', 'k9'],
    compliance: ['R-001', 'R-003'],
    retrieved: ['k6', 'k9'],
    feedback: [{ id: 'FB-2026-12-24-01', text: '课后练习第 2 项从「挥拍 20 次」改成「慢速球 10 个」，教练已改。' }],
    studentDoc: {
      summary: '今天练反手：球落地时拍已经到位，不用急着抡，先把引拍时间对上。',
      goals: ['球落地瞬间，反手引拍完成', '转肩先动，拍头后留在身体侧'],
      keyPoints: [
        { title: '先转肩，再带拍', points: ['看到球过网就转肩，不要等球到身边', '拍头出现在身体右侧就算引拍完成'] },
        { title: '用「落地」当口令', points: ['球落地时拍已到位', '球弹起时开始向前挥'] },
      ],
      mistakes: [
        { wrong: '引拍太大，拍头跑到身体后面', fix: '拍头到身体侧就停，别继续往后拉' },
        { wrong: '球快到了才想起引拍', fix: '球过网即转肩，口令「落地前到位」' },
      ],
      homework: [
        { title: '空挥找节奏 15 次', detail: '心里数：过网—转肩，落地—到位，弹起—挥拍。', standard: '动作连贯，不抢拍。' },
        { title: '慢速球 10 个', detail: '教练喂慢球，只要求引拍到位。', standard: '10 个里 7 个球落地时拍已到位。' },
      ],
      closing: '下节课先检验反手引拍是否跟上球，再进入正反手衔接。',
    },
    coachDoc: [
      { title: '一、教学目标', items: [
        { tag: '教练判断', text: '反手引拍时间锚点：球落地时拍已到位。' },
        { tag: '教练判断', text: '缩小引拍幅度，拍头停在身体侧。' },
      ] },
      { title: '二、主要内容与延伸', items: [
        { tag: '教练观察', text: '小林反手总是晚半拍，引拍过大。' },
        { tag: '最终教学决策', text: '用「球落地」时间锚点，配合慢速喂球。' },
      ] },
      { title: '三、问题发现、解决与检验', items: [
        { tag: '教练判断', text: '引拍晚的主因是等球到身边才启动。' },
        { tag: '教练观察', text: '慢速球 10 个中 7 个做到落地时到位。' },
        { tag: 'AI 分析', text: '可能与准备姿势偏高、视线没盯球有关（待验证）。' },
      ] },
      { title: '四、教学流程与时间记录', items: [
        { tag: '教练观察', text: '0–10 分 热身；10–25 分 转肩空挥；25–45 分 慢速喂球；45–60 分 半速对拉。' },
      ] },
      { title: '五、课后作业', items: [{ tag: '教练判断', text: '空挥找节奏 15 次；慢速球 10 个。' }] },
      { title: '六、下次课调整方向', items: [{ tag: '教练判断', text: '引拍时机稳定后，加入正反手交替的衔接练习。' }] },
      { title: '七、教练知识库记录', items: [{ text: '新建卡片：引拍不要过大（k6）、引拍时机（k9）。' }] },
    ],
  },
  {
    id: 'l3', date: '2026-12-23', studentId: 's3', title: '网前截击第一拍', format: '私教', duration: 60, status: '已落盘',
    tags: ['截击', '网前', '拍面'], files: [
      { name: '叮叮-2026-12-23-教练版教案.md', kind: '教练版', ok: true },
      { name: '叮叮-2026-12-23教案.json', kind: '底稿', ok: true },
      { name: '叮叮-2026-12-23教案.docx', kind: '学员版', ok: true },
    ], cardIds: ['k10'], compliance: ['R-001'], retrieved: ['k3'],
  },
  {
    id: 'l4', date: '2026-12-22', studentId: 's5', title: '接发球站位与分腿垫步', format: '私教', duration: 60, status: '已落盘',
    tags: ['接发球', '分腿垫步', '站位'], files: [
      { name: '卷卷-2026-12-22-原始素材.md', kind: '素材', ok: true },
      { name: '卷卷-2026-12-22-教练版教案.md', kind: '教练版', ok: true },
      { name: '卷卷-2026-12-22教案.json', kind: '底稿', ok: true },
      { name: '卷卷-2026-12-22教案.docx', kind: '学员版', ok: true },
    ], cardIds: ['k3'], compliance: ['R-002', 'R-004'], retrieved: ['k3'],
  },
  {
    id: 'l5', date: '2026-12-21', studentId: 's4', title: '正手击球点找前方', format: '私教', duration: 60, status: '已落盘',
    tags: ['正手', '击球点', '初学'], files: [
      { name: '大萌-2026-12-21-教练版教案.md', kind: '教练版', ok: true },
      { name: '大萌-2026-12-21教案.json', kind: '底稿', ok: true },
      { name: '大萌-2026-12-21教案.docx', kind: '学员版', ok: true },
    ], cardIds: ['k4', 'k5', 'k7', 'k13'], compliance: ['R-001', 'R-003'], retrieved: ['k4', 'k5', 'k7'],
  },
  {
    id: 'l6', date: '2026-12-20', studentId: 's1', title: '正反手衔接小场对拉', format: '团课', duration: 90, status: '已落盘',
    tags: ['衔接', '小场', '团课'], files: [
      { name: '阿哲-2026-12-20-教练版教案.md', kind: '教练版', ok: true },
      { name: '阿哲-2026-12-20教案.json', kind: '底稿', ok: true },
      { name: '阿哲-2026-12-20教案.docx', kind: '学员版', ok: true },
    ], cardIds: [], compliance: ['R-002'], retrieved: ['k3'],
  },
  {
    id: 'l7', date: '2026-12-19', studentId: 's2', title: '发球抛球稳定性', format: '私教', duration: 60, status: '已落盘',
    tags: ['发球', '抛球'], files: [
      { name: '小林-2026-12-19-教练版教案.md', kind: '教练版', ok: true },
      { name: '小林-2026-12-19教案.json', kind: '底稿', ok: true },
      { name: '小林-2026-12-19教案.docx', kind: '学员版', ok: true },
    ], cardIds: ['k8'], compliance: ['R-003'], retrieved: ['k8'],
  },
  {
    id: 'l8', date: '2026-12-18', studentId: 's5', title: '切削球三类来球', format: '私教', duration: 60, status: '已落盘',
    tags: ['切削球', '来球判断'], files: [
      { name: '卷卷-2026-12-18-教练版教案.md', kind: '教练版', ok: true },
      { name: '卷卷-2026-12-18教案.json', kind: '底稿', ok: true },
      { name: '卷卷-2026-12-18教案.docx', kind: '学员版', ok: true },
    ], cardIds: ['k2', 'k11'], compliance: ['R-001'], retrieved: ['k2'],
  },
]

export interface Rule {
  id: string
  text: string
  status: '生效' | '候选' | '停用'
  scope: string
}

export const writingRules: Rule[] = [
  { id: 'R-001', text: '学员版「动作要点」每条先写动作，再写原因；不写「要用力」「别紧张」这类空话。', status: '生效', scope: '学员版' },
  { id: 'R-002', text: '教练版只写课堂出现过的内容；AI 补充的推测单独标【AI 分析】，不混进教练判断。', status: '生效', scope: '都适用' },
  { id: 'R-003', text: '学员版课后练习每项必须有可判断的达标标准，不写「多练几次」。', status: '生效', scope: '学员版' },
  { id: 'R-004', text: '学员版语气用短句，不出现「训练」「体系」这类书面词。', status: '生效', scope: '学员版' },
  { id: 'R-005', text: '学员版动作要点按「准备—引拍—击球」顺序写。', status: '候选', scope: '学员版' },
]

export const pendingReviewCount = (cs: KnowledgeCard[]) => cs.filter((c) => c.status === '待验证' || c.status === '待整理').length

export const studentById = (id: string) => students.find((s) => s.id === id) ?? students[0]
export const cardById = (id: string) => cards.find((c) => c.id === id)
