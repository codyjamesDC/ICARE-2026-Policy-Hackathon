// Lays a report out onto fixed A4 sheets, so the preview shows exactly where each printed page ends.

const PAGE_BODY_PX = (265 * 96) / 25.4 // 297mm sheet less 14mm top margin and 18mm bottom (page number)

/**
 * Copies the top-level blocks of `source` into sheets inside `target`.
 * A block moves to the next page whole, except a long table section, which splits between rows
 * and repeats its column headings.
 */
export function paginate(source: HTMLElement, target: HTMLElement, label: string) {
  const report = source.firstElementChild
  target.replaceChildren()
  if (!report) return

  const newPage = () => {
    const sheet = document.createElement('div')
    sheet.className = 'report-sheet'
    const body = document.createElement('div')
    body.className = `${report.className} report-body`
    sheet.append(body)
    target.append(sheet)
    return body
  }
  let body = newPage()
  const full = () => body.offsetHeight > PAGE_BODY_PX
  const copy = (el: Element) => el.cloneNode(true) as HTMLElement

  const splitTable = (block: Element, table: HTMLTableElement) => {
    const children = [...block.children]
    const at = children.indexOf(table)
    let section!: HTMLElement
    let rows!: HTMLElement
    const open = (continued: boolean) => {
      section = block.cloneNode(false) as HTMLElement
      if (continued) {
        const heading = block.querySelector('h2')
        if (heading) {
          const h = copy(heading)
          h.append(' (continued)')
          section.append(h)
        }
      } else {
        section.append(...children.slice(0, at).map(copy))
      }
      const t = table.cloneNode(false) as HTMLElement
      if (table.tHead) t.append(copy(table.tHead))
      rows = document.createElement('tbody')
      t.append(rows)
      section.append(t)
      body.append(section)
    }

    open(false)
    let onPage = 0
    let started = false
    for (const row of table.tBodies[0].rows) {
      const next = copy(row)
      rows.append(next)
      if (full()) {
        next.remove()
        if (onPage === 0) section.remove() // never leave a heading alone at the foot of a page
        else started = true
        if (body.childElementCount > 0) body = newPage()
        open(started)
        rows.append(next)
        onPage = 0
      }
      onPage += 1
    }
    for (const rest of children.slice(at + 1).map(copy)) {
      section.append(rest)
      if (full()) {
        body = newPage()
        body.append(rest)
        section = body
      }
    }
  }

  for (const block of report.children) {
    const whole = copy(block)
    body.append(whole)
    if (!full()) continue
    whole.remove()
    const table = block.classList.contains('report-keep') ? null : block.querySelector<HTMLTableElement>(':scope > table')
    if (table?.tBodies[0]) splitTable(block, table)
    else {
      if (body.childElementCount > 0) body = newPage()
      body.append(whole)
    }
  }

  const sheets = [...target.children]
  sheets.forEach((sheet, i) => {
    const footer = document.createElement('div')
    footer.className = 'report-footer'
    const name = document.createElement('span')
    name.textContent = label
    const number = document.createElement('span')
    number.textContent = `Page ${i + 1} of ${sheets.length}`
    footer.append(name, number)
    sheet.append(footer)
  })
}
