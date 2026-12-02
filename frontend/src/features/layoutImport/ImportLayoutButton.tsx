const BUTTON =
  'inline-flex h-10 shrink-0 items-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-not-allowed'

export function ImportLayoutButton({
  onImport,
}: {
  onImport: (file: File) => void
}) {
  return (
    <label
      className={`${BUTTON} cursor-pointer bg-blue-900 text-white focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-blue-600`}
    >
      Import layout file
      <input
        type="file"
        accept=".json,application/json"
        className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0]
          // Cleared, so choosing the same file again imports it again.
          e.target.value = ''
          if (file) onImport(file)
        }}
      />
    </label>
  )
}
