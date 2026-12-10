export type Section = 'bg' | 'folk'
export type Method = 'carta' | 'contanti'
export type Slot = 'mattina' | 'pomeriggio' | 'sera'
export type Kind = 'pacchetto' | 'singolo'

export interface Student {
  id: string
  name: string
  last_name?: string | null
  first_name?: string | null
  birth_date?: string | null
  gender?: 'M' | 'F' | null
  phone: string | null
  notes: string | null
  sections: Section[]
  active: boolean
  cert_expiry: string | null
}
export interface Membership {
  student_id: string
  season: string
  quota_paid: boolean
  quota_amount: number | null
  quota_method: Method | null
  quota_date: string | null
  iscrizione: boolean
  privacy: boolean
}
export interface Package {
  id: string
  student_id: string
  section: Section
  size: number
  price: number
  method: Method
  purchased_on: string
  notes: string | null
}
export interface Training {
  id: string
  section: Section
  date: string
  slot: Slot
  group_name?: string | null
  notes: string | null
}
export interface Attendance {
  id: string
  training_id: string
  student_id: string
  kind: Kind
  amount: number
  method: Method | null
  package_owner_id?: string | null
}
export interface Balance { student_id: string; section: Section; bought: number; used: number }
export interface AttendanceWithTraining extends Attendance { training: Training }
export interface TrainingWithAtt extends Training { attendances: Attendance[] }
export interface PackageWithStudent extends Package { student_name: string }
export interface Season { label: string; start_date: string }
export interface Tx { id: string; date: string; student_name: string; kind: 'pacchetto' | 'singolo' | 'quota'; section: Section | null; method: Method | null; amount: number; detail: string }
