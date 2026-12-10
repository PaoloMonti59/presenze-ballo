import type { Tx, Season, Student, Membership, Package, Training, Attendance, Balance, Section, AttendanceWithTraining, TrainingWithAtt, PackageWithStudent } from './types'

export interface Api {
  listStudents(): Promise<Student[]>
  getStudent(id: string): Promise<Student | null>
  saveStudent(s: Partial<Student> & { name: string }): Promise<Student>
  deleteStudent(id: string): Promise<void>
  listMemberships(season: string): Promise<Membership[]>
  saveMembership(m: Membership): Promise<void>
  listBalances(): Promise<Balance[]>
  listPackages(studentId: string): Promise<Package[]>
  addPackage(p: Omit<Package, 'id'>): Promise<void>
  deletePackage(id: string): Promise<void>
  listTrainings(section: Section, from?: string, to?: string): Promise<Training[]>
  getTraining(id: string): Promise<Training | null>
  saveTraining(t: Partial<Training> & Omit<Training, 'id'>): Promise<Training>
  deleteTraining(id: string): Promise<void>
  listAttendances(trainingId: string): Promise<Attendance[]>
  setAttendance(a: Omit<Attendance, 'id'>): Promise<void>
  deleteAttendance(trainingId: string, studentId: string): Promise<void>
  studentHistory(studentId: string): Promise<AttendanceWithTraining[]>
  trainingsWithAttendances(section: Section, from: string, to: string): Promise<TrainingWithAtt[]>
  packagesInRange(section: Section, from: string, to: string): Promise<PackageWithStudent[]>
  transactionsInRange(from: string, to: string): Promise<Tx[]>
  listSeasons(): Promise<Season[]>
  addSeason(s: Season): Promise<void>
  deleteSeason(label: string): Promise<void>
  studentMemberships(studentId: string): Promise<Membership[]>
  dumpAll(): Promise<import('./backup').BackupData>
  restoreAll(d: import('./backup').BackupData, onProgress?: (msg: string) => void): Promise<void>
  membershipsPaidInRange(from: string, to: string): Promise<(Membership & { student_name: string })[]>
}
