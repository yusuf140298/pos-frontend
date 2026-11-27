import { formatRupiah } from "@/lib/currency"
import type { JournalLine } from "@/types/finance"

/** Debit / credit lines of a journal with their totals. */
export function JournalLinesTable({ lines }: { lines: JournalLine[] }) {
  const debit = lines.reduce((sum, line) => sum + line.debit, 0)
  const credit = lines.reduce((sum, line) => sum + line.credit, 0)

  return (
    <table className="w-full text-sm">
      <thead className="text-xs text-muted-foreground">
        <tr className="border-b border-border">
          <th className="py-2 text-left font-medium">Akun</th>
          <th className="w-32 py-2 text-right font-medium">Debit</th>
          <th className="w-32 py-2 text-right font-medium">Kredit</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {lines.map((line) => (
          <tr key={line.id}>
            <td className={line.credit > 0 ? "py-2 pl-6" : "py-2"}>
              <span className="font-mono text-xs text-muted-foreground">{line.account.code}</span> {line.account.name ?? `Akun #${line.account.id}`}
              {line.description && <span className="block text-xs text-muted-foreground">{line.description}</span>}
            </td>
            <td className="py-2 text-right tabular-nums">{line.debit > 0 ? formatRupiah(line.debit) : ""}</td>
            <td className="py-2 text-right tabular-nums">{line.credit > 0 ? formatRupiah(line.credit) : ""}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t-2 border-border font-semibold">
          <td className="py-2">Total</td>
          <td className="py-2 text-right tabular-nums">{formatRupiah(debit)}</td>
          <td className="py-2 text-right tabular-nums">{formatRupiah(credit)}</td>
        </tr>
      </tfoot>
    </table>
  )
}
