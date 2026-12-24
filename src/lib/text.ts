/**
 * One collator for the whole app: a shared Intl.Collator is considerably faster
 * than calling String#localeCompare inside a sort comparator, and every list
 * ends up ordered the same way.
 */
const collator = new Intl.Collator()

export function compareText(a: string, b: string): number {
  return collator.compare(a, b)
}
