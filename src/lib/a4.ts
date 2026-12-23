/** Distribui blocos (alturas em mm) em páginas. Itens da tabela repetem o cabeçalho ao virar a página. */
export type BlockSize = { height: number; item?: boolean };

export function paginate(blocks: BlockSize[], pageHeight: number, itemHeaderHeight = 0): number[][] {
  const pages: number[][] = [[]];
  let used = 0;
  blocks.forEach((b, i) => {
    const header = () => (b.item && !blocks[pages.at(-1)!.at(-1) ?? -1]?.item ? itemHeaderHeight : 0);
    if (pages.at(-1)!.length && used + header() + b.height > pageHeight) {
      pages.push([]);
      used = 0;
    }
    used += header() + b.height;
    pages.at(-1)!.push(i);
  });
  return pages;
}
