// Kept out of the type check: the types of `vitest/browser` replace those of
// jest-dom on every `expect` (no RegExp for `toHaveTextContent`).
export async function setViewport(width, height) {
  const { page } = await import('vitest/browser')
  await page.viewport(width, height)
}
