// chiken の構造（構成要素）のモデルの型。コードの範囲・依存してよい向き・判断（ADR）を、構成要素の単位で持つ。
// 構成要素と外部は architecture/chiken.ts に、ストーリーは architecture/stories.ts に書く。
// tools/arch.ts が、コードの実際の姿（どのファイルがどの構成要素に入るか、どこを import しているか、ADR がどの構成要素を指すか）を集め、
// 決まりで検査して、図と表を docs/architecture.md に書き出す（ADR-0001、ADR-0033）。

// 構成要素: システム・コンテナ・コンポーネントの 3 階層。C は構成要素の ID、X は外部の ID の合併
export interface Component<C extends string = string, X extends string = string> {
  id: C;
  kind: 'system' | 'container' | 'component';
  name: string;
  sum: string; // 何をする構成要素か
  parent?: C; // 親の構成要素（システムにはない）
  paths: string[]; // この構成要素に入るファイル（glob）。コンテナが子を持つときは、子の側に書く
  dependsOn: C[]; // 依存してよい構成要素。ここにない向きの import は検査で止まる
  packages?: string[]; // この構成要素だけが import してよい npm のパッケージ。ほかの構成要素が import すると検査で止まる（ADR-0040）
  flows?: Flow<X>[]; // 外部とのやりとり（コンテナだけ）
}

// 外部: chiken が読む・書き出す相手。全体の図にだけ出る
export interface External<X extends string = string> {
  id: X;
  name: string;
  sum: string;
  links?: { to: X; label: string }[]; // ほかの外部への流れ（配る zip → 読む人 など）
}

// コンテナと外部のやりとり
export interface Flow<X extends string = string> {
  to: X;
  label: string;
  dir: 'in' | 'out'; // in: 外から読む、out: 外へ書き出す
}

// 判断（ADR）: docs/adr/NNNN-*.md の frontmatter から集める
export const ADR_STATUS = ['proposed', 'accepted', 'superseded', 'deprecated'] as const;
export interface Adr {
  id: string; // ADR-NNNN
  file: string;
  title: string;
  status: string; // ADR_STATUS のどれか。frontmatter から読むので、検査で確かめる
  date: string; // YYYY-MM-DD
  components: string[]; // 判断が関わる構成要素。コンテナを指せば、その子にも効く
  stories: string[]; // 判断が関わるストーリー（任意）
  commits: string[];
  supersededBy?: string;
}
