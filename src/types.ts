import type { DateKey } from './lib/dates'

export interface Subject {
  id: string
  name: string
  color: string
  created_at: string
}

export interface Grade {
  id: string
  subject_id: string
  title: string
  date: DateKey
  grade: number
  weight: number
}

export interface Exam {
  id: string
  subject_id: string
  title: string
  date: DateKey
  weight: number
}

export interface Prefs {
  targets?: Record<string, number>
  semester?: string
}
