// 数据源切换层：默认演示数据；Electron 下由主进程只读读取真实 Obsidian 库后整体替换。
// 说明：M1 只读 —— 渲染层仍然只在内存里改状态（复核、采集等演示交互不会写回磁盘）。
import type { KnowledgeCard, Lesson, Rule, Student } from './demo'
import {
  cards as demoCards,
  lessons as demoLessons,
  students as demoStudents,
  writingRules as demoRules,
  vaultName as demoVaultName,
  coachName as demoCoachName,
} from './demo'

export interface Dataset {
  source: 'demo' | 'vault'
  vaultPath: string
  vaultName: string
  coachName: string
  loadedAt: string
  students: Student[]
  lessons: Lesson[]
  cards: KnowledgeCard[]
  rules: Rule[]
  stats?: { students: number; lessons: number; cards: number; pendingCards: number; rules: number }
}

const demoDataset: Dataset = {
  source: 'demo',
  vaultPath: '',
  vaultName: demoVaultName,
  coachName: demoCoachName,
  loadedAt: '',
  students: demoStudents,
  lessons: demoLessons,
  cards: demoCards,
  rules: demoRules,
}

let live: Dataset = demoDataset

export const getDataset = () => live
export const setDataset = (d: Dataset) => { live = d }
export const getStudents = () => live.students
export const getRules = () => live.rules

export const studentById = (id: string) => live.students.find((s) => s.id === id) ?? live.students[0]
export const cardById = (id: string) => live.cards.find((c) => c.id === id)
export const pendingReviewCount = (cs: KnowledgeCard[]) => cs.filter((c) => c.status === '待验证' || c.status === '待整理').length
