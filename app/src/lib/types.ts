// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
// Shared data types of the app (TypeScript). They describe how the data SHOULD look –
// this is only checked while programming, not at run time. Data from the database is
// therefore still read carefully (see tree-data.ts); the binding rules are checked by the
// Rust core.
//
// The table rows match appwrite.config.json. Multilingual fields (…_i18n) are JSON texts
// like {"de":"…","en":"…"}. Almost all fields are optional, because the display must also
// cope with incomplete rows.

// ---- Table rows (as Appwrite delivers them) ----

export interface OrganizationRow {
  $id: string;
  name?: string;
  data_source?: "manual" | "synced";
  /** List column: active languages, e.g. ["de","en"]. */
  languages?: string[] | null;
  default_language?: string | null;
  root_label_i18n?: string | null;
}

export interface DepartmentRow {
  $id: string;
  organization_id?: string;
  name_i18n?: string | null;
  color?: string | null;
  sort_order?: number | null;
}

export interface PositionRow {
  $id: string;
  organization_id?: string;
  title_i18n?: string | null;
  /** ID of the leader; null = directly below the root (Jesus). */
  led_by?: string | null;
  department_id?: string | null;
  sort_order?: number | null;
  source?: string;
  tasks_i18n?: string | null;
  /** List column: symbol IDs, e.g. ["cloud","mail"]. */
  symbols?: string[] | null;
  marker_id?: string | null;
}

export interface PersonRow {
  $id: string;
  organization_id?: string;
  first_name?: string | null;
  last_name?: string | null;
  active?: boolean | null;
  /** Consent: the name may be shown publicly. */
  public_allowed?: boolean | null;
}

export interface AssignmentRow {
  $id: string;
  organization_id?: string;
  position_id: string;
  person_id: string;
  percentage?: number | null;
}

export interface SymbolRow {
  $id: string;
  organization_id?: string;
  label_i18n?: string | null;
  /** Built-in shape (see symbols.ts) … */
  shape?: string | null;
  /** … or own SVG path data. */
  path?: string | null;
  color?: string | null;
  sort_order?: number | null;
}

export interface MarkerRow {
  $id: string;
  organization_id?: string;
  label_i18n?: string | null;
  color?: string | null;
  sort_order?: number | null;
}

/** All tables of an organization, without the organization itself. */
export interface Tables {
  departments: DepartmentRow[];
  positions: PositionRow[];
  people: PersonRow[];
  assignments: AssignmentRow[];
  symbols: SymbolRow[];
  markers: MarkerRow[];
}

/** How the data comes from the database (organization is null if it does not exist). */
export interface RawData extends Tables {
  organization: OrganizationRow | null;
}

/** The data the user interface works with (the organization exists). */
export interface OrgChartData extends Tables {
  organization: OrganizationRow;
}

// ---- Prepared for display (see buildTree) ----

export interface DepartmentView {
  id: string;
  name: string;
  color: string;
  sortOrder: number;
}

export interface SymbolView {
  id: string;
  text: string;
  path: string;
  color: string;
  sortOrder: number;
}

export interface MarkerView {
  id: string;
  text: string;
  color: string;
}

export interface PersonView {
  id: string;
  firstName: string;
  lastName: string;
}

/** A position in the tree, with the positions it leads (`children`). */
export interface TreeNode {
  id: string;
  title: string;
  departmentId: string | null;
  departmentName: string;
  color: string;
  sortOrder: number;
  tasks: string[];
  symbols: SymbolView[];
  marker: MarkerView | null;
  people: PersonView[];
  children: TreeNode[];
  /** Number of all positions below (also indirect). */
  countBelow: number;
}

export interface TreeResult {
  /** Positions directly below the root (Jesus). */
  roots: TreeNode[];
  departments: DepartmentView[];
  markers: MarkerView[];
  positionCount: number;
  peopleCount: number;
  vacantCount: number;
  /** Positions that are not part of the tree because of broken data. */
  unreachable: number;
}

// ---- Search ----

export type StaffingStatus = "" | "filled" | "vacant";

/** Within one filter group "or" applies, between the groups "and". */
export interface Filter {
  text: string;
  departments: Set<string>;
  markers: Set<string>;
  symbols: Set<string>;
  status: StaffingStatus;
}

/** Lets search and editing control the canvas from outside. */
export interface CanvasControl {
  showCard: (id: string) => void;
  expand: (ids: string[]) => void;
}
