// The types of the structure model (components) of chiken. Holds the code range, the allowed dependency directions and the decisions (ADRs) per component.
// Components and externals are written in architecture/components.ts, stories in src/domain/stories.ts.
// tools/check/architecture.ts gathers the actual state of the code (which file goes into which component, what imports what, which components an ADR points to),
// checks it against the rules, and writes the diagrams and tables to docs/architecture.md (ADR-0001, ADR-0033).

// Component: three levels, system, container and component. C is the union of component IDs, X the union of external IDs
export interface Component<C extends string = string, X extends string = string> {
  id: C;
  kind: 'system' | 'container' | 'component';
  name: string;
  sum: string; // What the component does
  parent?: C; // The parent component (none for the system)
  paths: string[]; // The files in this component (globs). When a container has children, write them on the children
  dependsOn: C[]; // The components it may depend on. An import in any other direction fails the lint
  packages?: string[]; // npm packages only this component may import. An import from another component fails the lint (ADR-0040)
  flows?: Flow<X>[]; // Flows to and from externals (containers only)
}

// External: what chiken reads from or writes to. Shown only in the overall diagram
export interface External<X extends string = string> {
  id: X;
  name: string;
  sum: string;
  links?: { to: X; label: string }[]; // Flows to other externals (shared zip → readers, and so on)
}

// A flow between a container and an external
export interface Flow<X extends string = string> {
  to: X;
  label: string;
  dir: 'in' | 'out'; // in: reads from outside, out: writes to outside
}

// Decision (ADR): gathered from the frontmatter of docs/adr/NNNN-*.md
export const ADR_STATUS = ['proposed', 'accepted', 'superseded', 'deprecated'] as const;
export interface Adr {
  id: string; // ADR-NNNN
  file: string;
  title: string;
  status: string; // One of ADR_STATUS. Read from the frontmatter, so the lint checks it
  date: string; // YYYY-MM-DD
  components: string[]; // The components the decision concerns. Pointing to a container covers its children too
  stories: string[]; // The stories the decision concerns (optional)
  commits: string[];
  supersededBy?: string;
  amendedBy: string[]; // Later decisions that change part of this one, which stays accepted (amended-by)
}
