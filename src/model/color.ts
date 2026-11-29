// 色の階調。--s1〜--s9 を index.css で決め、ここからは番号で引く。

export const col = (ci: number) => `var(--s${(ci % 9) + 1})`;
