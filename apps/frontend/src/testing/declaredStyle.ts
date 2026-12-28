// The value the stylesheets declare for `property` on `element`, as written
// (`var(--twake-palette-error-main)`): jsdom computes what a token stands for,
// as a browser does, while a test checks which token is used. Throws when the
// matching rules declare different values, as only the cascade can pick one.
// shortcut: no media rules, no inline style; use the computed style when a
// test needs the cascade.
export function declaredStyle(element: Element, property: string): string {
  const values = new Set<string>()
  for (const sheet of Array.from(element.ownerDocument.styleSheets)) {
    for (const rule of Array.from(sheet.cssRules)) {
      if (!(rule instanceof CSSStyleRule)) continue
      if (!element.matches(rule.selectorText)) continue
      const declared = rule.style.getPropertyValue(property)
      if (declared !== '') values.add(declared)
    }
  }
  if (values.size > 1) {
    throw new Error(
      `${property} is declared ${[...values].join(' and ')}: read the computed style`
    )
  }
  return [...values][0] ?? ''
}
