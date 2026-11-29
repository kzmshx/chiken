// リポジトリの最上位のフォルダ。画面のビルドや schema の検査で、リポジトリの中のファイルを指すのに使う
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
// 作業用の置き場（画面のビルドの結果、検査に渡す地図、組織向けの zip の中身）。CHIKEN_CACHE で変えられる
export const CACHE = process.env.CHIKEN_CACHE ? path.resolve(process.env.CHIKEN_CACHE) : path.join(REPO, '.cache');
