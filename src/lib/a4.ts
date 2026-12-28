/** Distribui blocos (alturas em mm) em páginas, sem cortar um bloco no meio. */
export function paginate(heights: number[], pageHeight: number): number[][] {
  const pages: number[][] = [[]];
  let used = 0;
  heights.forEach((h, i) => {
    if (pages.at(-1)!.length && used + h > pageHeight) {
      pages.push([]);
      used = 0;
    }
    used += h;
    pages.at(-1)!.push(i);
  });
  return pages;
}
