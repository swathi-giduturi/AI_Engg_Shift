export type FileKey =
  | 'lesson' | 'lab' | 'exercise' | 'debug' | 'solution' | 'rubric' | 'quiz' | 'interview'
  | 'cheatsheet' | 'resources' | 'review' | 'code-check'
  | 'readme' | 'starter' | 'brief' | 'design-review'

export type ItemKind = 'topic' | 'milestone' | 'lab' | 'project'

export interface Hours {
  learn: number; lab: number; solo: number; debug: number; doubts: number; total: number
}

/** One thing you can open: a topic, a project milestone, a module lab or a project overview. */
export interface Item {
  id: string
  kind: ItemKind
  moduleNum: number
  title: string
  /** The longer title from the build list, when it adds detail. */
  description?: string
  outcome: string
  prereqs: string[]
  jd: string[]
  hours?: Hours
  /** Files that exist on disk, in study order. */
  files: FileKey[]
  /** Folder relative to the project root, e.g. lessons/02-claude-api/2.2-tool-use-agent-loop */
  dir: string
}

export interface Module {
  num: number
  folder: string
  title: string
  isProject: boolean
  itemIds: string[]
}

export interface ReviewInfo {
  status: string
  openItems: number | null
}

export interface TocEntry { depth: number; id: string; text: string }

export interface RubricItem { key: string; text: string; proof: string }
export interface RubricGroup { title: string; items: RubricItem[] }
export interface QuizQuestion { n: number; level: string; q: string; a: string }
export interface InterviewQuestion { n: number; title: string; body: string }

export const FILE_LABELS: Record<FileKey, string> = {
  lesson: 'Lesson', lab: 'Lab', exercise: 'Exercise', debug: 'Debug', solution: 'Solution',
  rubric: 'Rubric', quiz: 'Quiz', interview: 'Interview', cheatsheet: 'Cheat sheet',
  resources: 'Sources', review: 'Review', 'code-check': 'Code check',
  readme: 'Overview', starter: 'Starter', brief: 'Brief', 'design-review': 'Design review',
}

/** Steps shown in the study-path stepper, in the taught order. */
export const STUDY_STEPS: FileKey[] = [
  'lesson', 'lab', 'exercise', 'debug', 'solution', 'rubric', 'quiz', 'interview', 'cheatsheet',
]
