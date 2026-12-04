// One problem in an imported file, as the API reports it
export interface ImportIssue {
  // Where the problem is, e.g. "row 4" or "rows[A].racks[01].levels"
  path: string
  message: string
}
