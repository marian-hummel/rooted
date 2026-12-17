// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
//! Preparing the data for display (Issue #119).
//!
//! This module decides **what** is shown. **How** it looks is up to the app (Next.js):
//! * [`reduce_for_browser`] – data minimization and consent: only displayed fields leave the
//!   server, names only with "public display allowed" (`public_allowed`).
//! * [`build_tree`] – builds the tree from the table rows, with texts in the chosen language,
//!   checked colors and symbols, counters and protection against broken data (cycles, depth).
//! * [`active_languages`], [`choose_language`] – which language the page shows.
//!
//! The data comes as JSON rows from Appwrite. It is read **leniently**: if a field is missing
//! or has an unexpected shape, a safe fallback value is used – the display should never crash
//! or hang, not even with broken data. The binding rules for writing (no cycles, permissions)
//! live in [`crate::tree`] and [`crate::change`].

use crate::tree::ROOT_ID;
use serde::Serialize;
use serde_json::{json, Map, Value};
use std::cmp::Ordering;
use std::collections::{HashMap, HashSet};

/// Label of the root if the organization has not set its own.
pub const ROOT_LABEL: &str = "Jesus";
/// Protection against absurdly deep trees in broken data.
pub const MAX_DEPTH: usize = 60;
/// At most this many task lines per position.
pub const MAX_TASKS: usize = 20;
/// At most this many symbols per position.
pub const MAX_SYMBOLS_PER_POSITION: usize = 12;
/// Maximum length of own SVG path data (characters).
pub const MAX_PATH_CHARS: usize = 1000;
/// Fallback color for departments and positions without a valid color (gray).
pub const FALLBACK_COLOR: &str = "#6b7280";
/// Largest number of positions and of people the display accepts (issue #146). Bigger data is
/// refused with a clear message instead of using up memory and time.
pub const MAX_POSITIONS: usize = 10_000;
pub const MAX_PEOPLE: usize = 10_000;

/// `true` if the data has more positions or people than the display accepts.
pub fn exceeds_limits(data: &Value) -> bool {
    let count = |table: &str| {
        data.get(table)
            .and_then(Value::as_array)
            .map_or(0, Vec::len)
    };
    count("positions") > MAX_POSITIONS || count("people") > MAX_PEOPLE
}

/// Fallback color for symbols and markers (darker gray).
pub const FALLBACK_ICON_COLOR: &str = "#4b5563";
/// Language of plain texts that are not JSON, and default language if none is set.
const FALLBACK_LANGUAGE: &str = "de";

/// Built-in symbol shapes (drawn by us, 24×24 grid, lines only). An organization picks one of
/// them (column `symbols.shape`) or gives its own path data. The first shape is the fallback.
pub const BUILT_IN_SHAPES: &[(&str, &str)] = &[
    ("person", "M12 4a3 3 0 1 0 .01 0z M5 20c0-3.5 3-6 7-6s7 2.5 7 6z"),
    ("cloud", "M7 18h10a4 4 0 0 0 .5-7.97A6 6 0 0 0 6 11a3.5 3.5 0 0 0 1 7z"),
    ("mail", "M4 6h16v12H4z M4 7l8 6 8-6"),
    (
        "shield",
        "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z M9.5 11h5v4h-5z M10.5 11V9.5a1.5 1.5 0 0 1 3 0V11",
    ),
    ("key", "M8 8a3.5 3.5 0 1 0 .01 0z M10.5 10.5L20 20 M16 16l3-3"),
    ("laptop", "M5 6h14v9H5z M3 19h18"),
    ("phone", "M8 3h8v18H8z M11 18h2"),
    (
        "group",
        "M9 7a3 3 0 1 0 .01 0z M3 19c0-3 2.5-5 6-5s6 2 6 5 M16 5a3 3 0 0 1 0 6 M18 14c2 .6 3 2 3 5",
    ),
    ("first_aid", "M4 8h16v11H4z M9 8V5h6v3 M12 11v5 M9.5 13.5h5"),
    (
        "eye",
        "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 9.5a2.5 2.5 0 1 0 .01 0z",
    ),
    ("money", "M3 7h18v10H3z M12 9.5a2.5 2.5 0 1 0 .01 0z"),
    (
        "heart",
        "M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z",
    ),
    ("book", "M5 4h10a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z M5 17a3 3 0 0 1 3-3h10"),
];

// ---------------------------------------------------------------------------------------------
// Result for the display (field names as in the app: app/src/lib/types.ts)
// ---------------------------------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct DepartmentView {
    pub id: String,
    pub name: String,
    pub color: String,
    pub sort_order: f64,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct SymbolView {
    pub id: String,
    pub text: String,
    /// SVG path data: own (strictly checked) or the one of the built-in shape.
    pub path: String,
    pub color: String,
    pub sort_order: f64,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct MarkerView {
    pub id: String,
    pub text: String,
    pub color: String,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct PersonView {
    pub id: String,
    pub first_name: String,
    pub last_name: String,
}

/// A position in the tree, with the positions it leads (`children`).
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct TreeNode {
    pub id: String,
    pub title: String,
    pub department_id: Option<String>,
    pub department_name: String,
    pub color: String,
    pub sort_order: f64,
    pub tasks: Vec<String>,
    /// Only the keys of the symbols. Text, path and color are in `TreeResult::symbols`, once
    /// (issue #146: copies per position made the answer huge).
    pub symbols: Vec<String>,
    pub marker: Option<MarkerView>,
    pub people: Vec<PersonView>,
    pub children: Vec<TreeNode>,
    /// Number of all positions below (also indirect).
    pub count_below: usize,
}

#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct TreeResult {
    /// Positions directly below the root.
    pub roots: Vec<TreeNode>,
    /// Label of the root in the chosen language (default: "Jesus").
    pub root_label: String,
    pub departments: Vec<DepartmentView>,
    pub markers: Vec<MarkerView>,
    /// All symbols of the organization, by `sort_order` (for legend and filter).
    pub symbols: Vec<SymbolView>,
    pub position_count: usize,
    pub people_count: usize,
    pub vacant_count: usize,
    /// Positions that are not part of the tree because of broken data (cycle, too deep).
    pub unreachable: usize,
}

/// Active languages of an organization.
#[derive(Debug, Clone, Serialize, PartialEq)]
pub struct ActiveLanguages {
    pub languages: Vec<String>,
    pub default_language: String,
}

// ---------------------------------------------------------------------------------------------
// Small readers for values from the database
// ---------------------------------------------------------------------------------------------

/// Reads a multilingual text: JSON text like `{"de":"…","en":"…"}` or already an object.
/// Not a JSON object: the whole text counts as German. Anything else: empty.
pub fn read_i18n(value: &Value) -> Map<String, Value> {
    match value {
        Value::Object(texts) => texts.clone(),
        Value::String(s) if s.trim().is_empty() => Map::new(),
        Value::String(s) => match serde_json::from_str::<Value>(s) {
            Ok(Value::Object(texts)) => texts,
            _ => {
                let mut texts = Map::new();
                texts.insert(FALLBACK_LANGUAGE.into(), Value::String(s.clone()));
                texts
            }
        },
        _ => Map::new(),
    }
}

fn non_empty(value: Option<&Value>) -> Option<&str> {
    value
        .and_then(Value::as_str)
        .filter(|s| !s.trim().is_empty())
}

/// Picks the text in the wanted language; if it is missing, the default language, otherwise
/// the first one there is (alphabetical by language code). No text at all: empty.
pub fn pick_text(value: &Value, language: &str, default_language: &str) -> String {
    let texts = read_i18n(value);
    non_empty(texts.get(language))
        .or_else(|| non_empty(texts.get(default_language)))
        .or_else(|| texts.values().find_map(|v| non_empty(Some(v))))
        .unwrap_or("")
        .to_string()
}

/// A color only if it really is a hex color `#rrggbb` (it comes from the database!).
pub fn safe_color(color: &Value, fallback: &str) -> String {
    match color.as_str() {
        Some(c)
            if c.len() == 7
                && c.starts_with('#')
                && c[1..].chars().all(|ch| ch.is_ascii_hexdigit()) =>
        {
            c.to_string()
        }
        _ => fallback.to_string(),
    }
}

/// Own SVG path data is only allowed if it consists only of characters that occur in path
/// data (no "<", no quotes …). So it can never become HTML.
fn is_allowed_path(path: &str) -> bool {
    let length = path.chars().count();
    (1..=MAX_PATH_CHARS).contains(&length)
        && path.chars().all(|c| {
            "MmLlHhVvCcSsQqTtAaZzeE.,-".contains(c) || c.is_ascii_digit() || c.is_whitespace()
        })
}

/// Path data of a symbol: own data only if it is strictly valid; otherwise the built-in
/// shape; unknown shape: the fallback symbol (person).
pub fn symbol_path(path: &Value, shape: &Value) -> String {
    if let Some(p) = path.as_str().filter(|p| is_allowed_path(p)) {
        return p.to_string();
    }
    let shape = shape.as_str().unwrap_or("");
    BUILT_IN_SHAPES
        .iter()
        .find(|(name, _)| *name == shape)
        .unwrap_or(&BUILT_IN_SHAPES[0])
        .1
        .to_string()
}

/// List of the symbol keys of a position (a list or JSON text like `["cloud","mail"]`).
pub fn read_symbol_keys(value: &Value) -> Vec<String> {
    let list = match value {
        Value::Array(list) => list.clone(),
        Value::String(s) => match serde_json::from_str::<Value>(s) {
            Ok(Value::Array(list)) => list,
            _ => Vec::new(),
        },
        _ => Vec::new(),
    };
    list.iter()
        .filter_map(|v| v.as_str().map(str::to_string))
        .take(MAX_SYMBOLS_PER_POSITION)
        .collect()
}

fn number(value: &Value) -> f64 {
    value.as_f64().filter(|n| n.is_finite()).unwrap_or(0.0)
}

fn text(value: &Value) -> String {
    value.as_str().unwrap_or("").to_string()
}

/// Compares names and IDs for sorting: ignores upper and lower case and umlauts ("Ärzte"
/// sorts under "A"); if equal, by the exact text.
pub fn compare_text(a: &str, b: &str) -> Ordering {
    fn sort_key(s: &str) -> String {
        s.chars()
            .flat_map(char::to_lowercase)
            .flat_map(|c| match c {
                'ä' | 'à' | 'á' | 'â' => vec!['a'],
                'ö' | 'ò' | 'ó' | 'ô' => vec!['o'],
                'ü' | 'ù' | 'ú' | 'û' => vec!['u'],
                'é' | 'è' | 'ê' => vec!['e'],
                'ß' => vec!['s', 's'],
                c => vec![c],
            })
            .collect()
    }
    sort_key(a).cmp(&sort_key(b)).then_with(|| a.cmp(b))
}

/// The rows of a table (if it is missing or not a list: no rows).
fn rows<'a>(data: &'a Value, table: &str) -> impl Iterator<Item = &'a Map<String, Value>> {
    data.get(table)
        .and_then(Value::as_array)
        .map(|list| list.as_slice())
        .unwrap_or(&[])
        .iter()
        .filter_map(Value::as_object)
}

fn field<'a>(row: &'a Map<String, Value>, name: &str) -> &'a Value {
    row.get(name).unwrap_or(&Value::Null)
}

fn row_id(row: &Map<String, Value>) -> Option<&str> {
    row.get("$id").and_then(Value::as_str)
}

// ---------------------------------------------------------------------------------------------
// Data minimization and consent
// ---------------------------------------------------------------------------------------------

/// The fields per table that may go to the browser (besides `$id`). Everything else – email
/// addresses, timestamps, permissions, external IDs – does not leave the server.
const DISPLAYED_FIELDS: &[(&str, &[&str])] = &[
    ("departments", &["name_i18n", "color", "sort_order"]),
    (
        "positions",
        &[
            "title_i18n",
            "led_by",
            "department_id",
            "sort_order",
            "tasks_i18n",
            "symbols",
            "marker_id",
        ],
    ),
    ("assignments", &["position_id", "person_id"]),
    (
        "symbols",
        &["label_i18n", "shape", "path", "color", "sort_order"],
    ),
    ("markers", &["label_i18n", "color", "sort_order"]),
];
const ORGANIZATION_FIELDS: &[&str] = &["name", "languages", "default_language", "root_label_i18n"];
const PERSON_FIELDS: &[&str] = &["first_name", "last_name", "active"];
/// Read on the server for the consent check, but never sent to the browser.
const CONSENT_FIELD: &str = "public_allowed";

/// The columns the server loads per table for the display (issue #146): `$id`, the fields that
/// `reduce_for_browser` keeps and, for people, the consent field. Everything else (email
/// addresses, photos, external IDs …) is not even loaded, so it uses no memory and does not count
/// towards the size limit. The organization row is loaded on its own and is not listed here.
pub fn loaded_columns() -> Map<String, Value> {
    let with_id = |fields: &[&str]| -> Value {
        std::iter::once("$id")
            .chain(fields.iter().copied())
            .map(|f| Value::String(f.to_string()))
            .collect()
    };
    let mut columns: Map<String, Value> = DISPLAYED_FIELDS
        .iter()
        .map(|(table, fields)| ((*table).to_string(), with_id(fields)))
        .collect();
    let mut people = PERSON_FIELDS.to_vec();
    people.push(CONSENT_FIELD);
    columns.insert("people".into(), with_id(&people));
    columns
}

/// Copies only `$id` and the named fields of a row.
fn pick_fields(row: &Map<String, Value>, fields: &[&str]) -> Map<String, Value> {
    std::iter::once("$id")
        .chain(fields.iter().copied())
        .filter_map(|f| row.get(f).map(|v| (f.to_string(), v.clone())))
        .collect()
}

/// Reduces the database rows to what the display needs, before they go to the browser
/// (data minimization).
///
/// Consent: with `only_with_consent` (the default everywhere except the test environment with
/// made-up data) names only go to the browser if the person has `public_allowed` set to
/// exactly `true`; otherwise the card has no name (only the position).
pub fn reduce_for_browser(data: &Value, only_with_consent: bool) -> Value {
    let empty = Map::new();
    let organization = data
        .get("organization")
        .and_then(Value::as_object)
        .unwrap_or(&empty);
    let mut organization = pick_fields(organization, ORGANIZATION_FIELDS);
    organization
        .entry("$id")
        .or_insert_with(|| Value::String(String::new()));

    let people: Vec<Value> = rows(data, "people")
        .map(|p| {
            let mut row = pick_fields(p, PERSON_FIELDS);
            if only_with_consent && p.get(CONSENT_FIELD) != Some(&Value::Bool(true)) {
                row.insert("first_name".into(), Value::String(String::new()));
                row.insert("last_name".into(), Value::String(String::new()));
            }
            Value::Object(row)
        })
        .collect();

    let mut result = Map::new();
    result.insert("organization".into(), Value::Object(organization));
    for (table, fields) in DISPLAYED_FIELDS {
        let list: Vec<Value> = rows(data, table)
            .map(|row| Value::Object(pick_fields(row, fields)))
            .collect();
        result.insert((*table).into(), Value::Array(list));
    }
    result.insert("people".into(), Value::Array(people));
    Value::Object(result)
}

// ---------------------------------------------------------------------------------------------
// Language
// ---------------------------------------------------------------------------------------------

/// Active languages of the organization (list column `languages`); the default language
/// (`default_language`, otherwise German) is always included.
pub fn active_languages(organization: &Value) -> ActiveLanguages {
    let mut languages: Vec<String> = organization
        .get("languages")
        .and_then(Value::as_array)
        .map(|list| {
            list.iter()
                .filter_map(|s| s.as_str().map(str::to_string))
                .collect()
        })
        .unwrap_or_default();
    let default_language = organization
        .get("default_language")
        .and_then(Value::as_str)
        .filter(|s| !s.is_empty())
        .unwrap_or(FALLBACK_LANGUAGE)
        .to_string();
    if !languages.contains(&default_language) {
        languages.insert(0, default_language.clone());
    }
    ActiveLanguages {
        languages,
        default_language,
    }
}

/// Decides the language of the page. Order: explicit request (`?language=`), the choice
/// remembered last time, the browser's languages (header `Accept-Language`). The first one the
/// organization has activated wins; otherwise the default language.
pub fn choose_language(
    requested: Option<&str>,
    accept_language: Option<&str>,
    active: &[String],
    default_language: &str,
    remembered: Option<&str>,
) -> String {
    let mut candidates: Vec<String> = Vec::new();
    candidates.extend(requested.map(str::to_lowercase));
    candidates.extend(remembered.map(str::to_lowercase));
    for part in accept_language.unwrap_or("").split(',') {
        let code = part.split(';').next().unwrap_or("").trim().to_lowercase();
        if !code.is_empty() {
            let main_code = code.split('-').next().unwrap_or(&code).to_string();
            candidates.push(code);
            candidates.push(main_code);
        }
    }
    candidates
        .into_iter()
        .find(|c| active.contains(c))
        .unwrap_or_else(|| default_language.to_string())
}

// ---------------------------------------------------------------------------------------------
// The tree
// ---------------------------------------------------------------------------------------------

/// A position while the tree is built (children as indexes, so that cycles cannot break
/// anything).
struct Draft {
    node: TreeNode,
    leader: Option<String>,
    children: Vec<usize>,
}

/// Counts all positions below – protected against cycles and absurd depth.
fn count_below(i: usize, drafts: &[Draft], visited: &mut HashSet<usize>, depth: usize) -> usize {
    if depth > MAX_DEPTH || !visited.insert(i) {
        return 0;
    }
    drafts[i]
        .children
        .iter()
        .map(|&child| 1 + count_below(child, drafts, visited, depth + 1))
        .sum()
}

/// Puts the finished node together with its children (only down to the largest depth).
fn assemble(
    i: usize,
    drafts: &mut [Option<Draft>],
    children: &[Vec<usize>],
    depth: usize,
) -> TreeNode {
    let mut node = drafts[i]
        .take()
        .map(|d| d.node)
        .expect("every position is used exactly once");
    if depth < MAX_DEPTH {
        for &child in &children[i] {
            if drafts[child].is_some() {
                let child_node = assemble(child, drafts, children, depth + 1);
                node.children.push(child_node);
            }
        }
    }
    node
}

/// Builds the tree for the display in the wanted language (`language`, fallback
/// `default_language`).
///
/// A position without a leader, with the root or with an unknown leader stands directly below
/// the root – so nobody becomes invisible. Positions in a cycle or below the largest depth do
/// not appear and are counted in `unreachable` (the core prevents such data when writing
/// anyway).
pub fn build_tree(data: &Value, language: &str, default_language: &str) -> TreeResult {
    // Symbols and markers of the organization, already in the right language.
    let mut symbols: Vec<SymbolView> = Vec::new();
    let mut symbol_index: HashMap<String, usize> = HashMap::new();
    for row in rows(data, "symbols") {
        let Some(id) = row_id(row) else { continue };
        let symbol = SymbolView {
            id: id.into(),
            text: pick_text(field(row, "label_i18n"), language, default_language),
            path: symbol_path(field(row, "path"), field(row, "shape")),
            color: safe_color(field(row, "color"), FALLBACK_ICON_COLOR),
            sort_order: number(field(row, "sort_order")),
        };
        match symbol_index.get(id) {
            Some(&n) => symbols[n] = symbol,
            None => {
                symbol_index.insert(id.into(), symbols.len());
                symbols.push(symbol);
            }
        }
    }
    let mut markers: Vec<MarkerView> = Vec::new();
    let mut marker_index: HashMap<String, usize> = HashMap::new();
    for row in rows(data, "markers") {
        let Some(id) = row_id(row) else { continue };
        let marker = MarkerView {
            id: id.into(),
            text: pick_text(field(row, "label_i18n"), language, default_language),
            color: safe_color(field(row, "color"), FALLBACK_ICON_COLOR),
        };
        match marker_index.get(id) {
            Some(&n) => markers[n] = marker,
            None => {
                marker_index.insert(id.into(), markers.len());
                markers.push(marker);
            }
        }
    }
    let mut departments: HashMap<String, DepartmentView> = HashMap::new();
    for row in rows(data, "departments") {
        let Some(id) = row_id(row) else { continue };
        departments.insert(
            id.into(),
            DepartmentView {
                id: id.into(),
                name: pick_text(field(row, "name_i18n"), language, default_language),
                color: safe_color(field(row, "color"), FALLBACK_COLOR),
                sort_order: number(field(row, "sort_order")),
            },
        );
    }

    // People (only active ones) and their positions.
    let people: HashMap<&str, &Map<String, Value>> = rows(data, "people")
        .filter(|p| p.get("active") != Some(&Value::Bool(false)))
        .filter_map(|p| row_id(p).map(|id| (id, p)))
        .collect();
    let mut people_by_position: HashMap<&str, Vec<PersonView>> = HashMap::new();
    for row in rows(data, "assignments") {
        let (Some(position), Some(person)) = (
            field(row, "position_id").as_str(),
            field(row, "person_id")
                .as_str()
                .and_then(|id| people.get(id)),
        ) else {
            continue;
        };
        people_by_position
            .entry(position)
            .or_default()
            .push(PersonView {
                id: row_id(person).unwrap_or("").into(),
                first_name: text(field(person, "first_name")),
                last_name: text(field(person, "last_name")),
            });
    }

    // Positions (each ID once; duplicate rows are skipped).
    let mut drafts: Vec<Draft> = Vec::new();
    let mut index: HashMap<String, usize> = HashMap::new();
    for row in rows(data, "positions") {
        let Some(id) = row_id(row) else { continue };
        if index.contains_key(id) {
            continue;
        }
        let department = field(row, "department_id")
            .as_str()
            .and_then(|d| departments.get(d));
        let position_symbols = read_symbol_keys(field(row, "symbols"))
            .iter()
            .filter_map(|key| symbol_index.get(key).map(|&n| symbols[n].id.clone()))
            .collect();
        let marker = field(row, "marker_id")
            .as_str()
            .and_then(|m| marker_index.get(m))
            .map(|&n| markers[n].clone());
        let tasks = pick_text(field(row, "tasks_i18n"), language, default_language)
            .split('\n')
            .map(str::trim)
            .filter(|line| !line.is_empty())
            .take(MAX_TASKS)
            .map(str::to_string)
            .collect();
        index.insert(id.into(), drafts.len());
        drafts.push(Draft {
            node: TreeNode {
                id: id.into(),
                title: pick_text(field(row, "title_i18n"), language, default_language),
                department_id: department.map(|d| d.id.clone()),
                department_name: department.map(|d| d.name.clone()).unwrap_or_default(),
                color: department
                    .map(|d| d.color.clone())
                    .unwrap_or_else(|| FALLBACK_COLOR.into()),
                sort_order: number(field(row, "sort_order")),
                tasks,
                symbols: position_symbols,
                marker,
                people: people_by_position.remove(id).unwrap_or_default(),
                children: Vec::new(),
                count_below: 0,
            },
            leader: field(row, "led_by").as_str().map(str::to_string),
            children: Vec::new(),
        });
    }

    // Attach. Leading itself, the root or something unknown: directly below the root.
    let mut roots: Vec<usize> = Vec::new();
    for i in 0..drafts.len() {
        let leader = drafts[i]
            .leader
            .as_deref()
            .filter(|l| *l != ROOT_ID)
            .and_then(|l| index.get(l).copied())
            .filter(|&l| l != i);
        match leader {
            Some(l) => drafts[l].children.push(i),
            None => roots.push(i),
        }
    }
    let by_sort_order = |a: &usize, b: &usize, drafts: &[Draft]| {
        let (node_a, node_b) = (&drafts[*a].node, &drafts[*b].node);
        node_a
            .sort_order
            .partial_cmp(&node_b.sort_order)
            .unwrap_or(Ordering::Equal)
            .then_with(|| compare_text(&node_a.id, &node_b.id))
    };
    roots.sort_by(|a, b| by_sort_order(a, b, &drafts));
    for i in 0..drafts.len() {
        let mut children = std::mem::take(&mut drafts[i].children);
        children.sort_by(|a, b| by_sort_order(a, b, &drafts));
        drafts[i].children = children;
    }

    // Number of all positions below (for the number on the collapse button).
    for i in 0..drafts.len() {
        let n = count_below(i, &drafts, &mut HashSet::new(), 0);
        drafts[i].node.count_below = n;
    }

    // Which positions can be reached from the root (protects against cycles in broken data).
    let mut seen: HashSet<usize> = HashSet::new();
    let mut stack: Vec<(usize, usize)> = roots.iter().map(|&r| (r, 1)).collect();
    while let Some((i, depth)) = stack.pop() {
        if depth > MAX_DEPTH || !seen.insert(i) {
            continue;
        }
        stack.extend(drafts[i].children.iter().map(|&c| (c, depth + 1)));
    }

    let position_count = drafts.len();
    let people_count = drafts.iter().map(|d| d.node.people.len()).sum();
    let vacant_count = drafts.iter().filter(|d| d.node.people.is_empty()).count();
    let children: Vec<Vec<usize>> = drafts.iter().map(|d| d.children.clone()).collect();
    let mut remaining: Vec<Option<Draft>> = drafts.into_iter().map(Some).collect();
    let root_nodes = roots
        .iter()
        .map(|&r| assemble(r, &mut remaining, &children, 1))
        .collect();

    let mut departments: Vec<DepartmentView> = departments.into_values().collect();
    departments.sort_by(|a, b| {
        a.sort_order
            .partial_cmp(&b.sort_order)
            .unwrap_or(Ordering::Equal)
            .then_with(|| compare_text(&a.name, &b.name))
            .then_with(|| a.id.cmp(&b.id))
    });
    // Stable sort: the same sort order keeps the order of the database.
    symbols.sort_by(|a, b| {
        a.sort_order
            .partial_cmp(&b.sort_order)
            .unwrap_or(Ordering::Equal)
    });
    let organization = data.get("organization").unwrap_or(&Value::Null);
    let root_label = match pick_text(
        organization.get("root_label_i18n").unwrap_or(&Value::Null),
        language,
        default_language,
    ) {
        label if label.is_empty() => ROOT_LABEL.to_string(),
        label => label,
    };

    TreeResult {
        roots: root_nodes,
        root_label,
        departments,
        markers,
        symbols,
        position_count,
        people_count,
        vacant_count,
        unreachable: position_count - seen.len(),
    }
}

/// Empty data (for tests and as a safe starting point).
pub fn empty_data() -> Value {
    json!({ "organization": { "$id": "" } })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn position(id: &str, leader: Option<&str>) -> Value {
        json!({ "$id": id, "title_i18n": format!("{{\"de\":\"{id}\"}}"), "led_by": leader })
    }

    fn all_ids(nodes: &[TreeNode]) -> Vec<String> {
        nodes
            .iter()
            .flat_map(|n| std::iter::once(n.id.clone()).chain(all_ids(&n.children)))
            .collect()
    }

    // ---- Consent and data minimization ----

    #[test]
    fn names_without_consent_do_not_leave_the_server() {
        let raw = json!({ "people": [
            { "$id": "p1", "first_name": "Erika", "last_name": "Muster", "active": true, "public_allowed": true },
            { "$id": "p2", "first_name": "Max", "last_name": "Beispiel", "active": true, "public_allowed": false },
            { "$id": "p3", "first_name": "Lea", "last_name": "Probe", "active": true },
            { "$id": "p4", "first_name": "Tom", "last_name": "Text", "public_allowed": "true" }
        ]});
        let reduced = reduce_for_browser(&raw, true);
        let people = reduced["people"].as_array().unwrap();
        assert_eq!(people[0]["first_name"], "Erika");
        for (i, person) in people.iter().enumerate().skip(1) {
            assert_eq!(person["first_name"], "", "person {i}");
            assert_eq!(person["last_name"], "", "person {i}");
        }
        let text = reduced.to_string();
        for name in ["Beispiel", "Probe", "Lea", "Tom", "public_allowed"] {
            assert!(!text.contains(name), "{name} must not leave the server");
        }
        // Test environment with made-up data: all names.
        assert_eq!(
            reduce_for_browser(&raw, false)["people"][1]["first_name"],
            "Max"
        );
    }

    #[test]
    fn only_displayed_fields_leave_the_server() {
        let raw = json!({
            "organization": { "$id": "e", "name": "N", "languages": [], "$permissions": ["x"], "secret": 1 },
            "people": [{ "$id": "p", "first_name": "A", "last_name": "B", "active": true,
                         "email": "a@b.example", "external_id": "123", "$createdAt": "x", "public_allowed": true }],
            "positions": [{ "$id": "s", "title_i18n": "{}", "organization_id": "e", "$permissions": [] }],
            "departments": "not a list"
        });
        let reduced = reduce_for_browser(&raw, true);
        let mut fields: Vec<&String> = reduced["people"][0].as_object().unwrap().keys().collect();
        fields.sort();
        assert_eq!(fields, ["$id", "active", "first_name", "last_name"]);
        assert!(reduced["positions"][0].get("organization_id").is_none());
        assert!(reduced["organization"].get("secret").is_none());
        assert!(!reduced.to_string().contains("a@b.example"));
        assert_eq!(reduced["symbols"], json!([]));
        assert_eq!(reduced["departments"], json!([]));
        // Without an organization: an empty ID instead of a crash.
        assert_eq!(
            reduce_for_browser(&json!({}), true)["organization"]["$id"],
            ""
        );
    }

    // ---- Texts, colors, symbols ----

    #[test]
    fn multilingual_texts() {
        let t = json!(r#"{"de":"Leitung","en":"Head"}"#);
        assert_eq!(pick_text(&t, "en", "de"), "Head");
        assert_eq!(pick_text(&t, "fr", "de"), "Leitung");
        assert_eq!(
            pick_text(&json!(r#"{"en":"Only English"}"#), "de", "de"),
            "Only English"
        );
        assert_eq!(
            pick_text(&json!(r#"{"de":"  ","en":"B"}"#), "de", "de"),
            "B"
        );
        assert_eq!(pick_text(&Value::Null, "de", "de"), "");
        assert_eq!(pick_text(&json!("Plain text"), "en", "de"), "Plain text");
        for x in [
            json!(null),
            json!(5),
            json!(""),
            json!("   "),
            json!("[1,2]"),
            json!("null"),
            json!("{broken"),
            json!({}),
            json!([]),
        ] {
            let _ = read_i18n(&x); // never a crash
        }
    }

    #[test]
    fn colors_only_as_hex() {
        assert_eq!(safe_color(&json!("#2e7d32"), FALLBACK_COLOR), "#2e7d32");
        for evil in [
            json!("red"),
            json!("#12345"),
            json!("#GGGGGG"),
            json!("javascript:alert(1)"),
            json!("#123456; background:url(x)"),
            json!(null),
            json!(5),
            json!("#ääää"),
        ] {
            assert_eq!(safe_color(&evil, FALLBACK_COLOR), FALLBACK_COLOR, "{evil}");
        }
    }

    #[test]
    fn own_symbol_paths_only_in_strict_form() {
        let cloud = BUILT_IN_SHAPES.iter().find(|s| s.0 == "cloud").unwrap().1;
        assert_eq!(symbol_path(&json!("M1 1L5 5z"), &Value::Null), "M1 1L5 5z");
        let too_long = "M".to_string() + &"1 ".repeat(600);
        for evil in [
            "M1 1\"><script>alert(1)</script>",
            "M1 1 <x>",
            "M1\" onload=\"x",
            "javascript:alert(1)",
            "",
            &too_long,
        ] {
            assert_eq!(symbol_path(&json!(evil), &json!("cloud")), cloud, "{evil}");
        }
        for shape in [
            json!("__proto__"),
            json!("constructor"),
            json!("does-not-exist"),
            Value::Null,
            json!(5),
        ] {
            assert_eq!(symbol_path(&Value::Null, &shape), BUILT_IN_SHAPES[0].1);
        }
    }

    #[test]
    fn symbol_keys_are_read_leniently() {
        assert_eq!(read_symbol_keys(&json!(r#"["a","b"]"#)), ["a", "b"]);
        assert_eq!(read_symbol_keys(&json!(["a", 5, null])), ["a"]);
        assert!(read_symbol_keys(&json!("broken")).is_empty());
        assert!(read_symbol_keys(&json!(r#"{"a":1}"#)).is_empty());
        let many: Vec<String> = (0..100).map(|i| format!("s{i}")).collect();
        assert_eq!(
            read_symbol_keys(&json!(many)).len(),
            MAX_SYMBOLS_PER_POSITION
        );
    }

    #[test]
    fn sorting_ignores_umlauts() {
        let mut names = vec!["Verwaltung", "Ärzte", "apfel", "Zoo", "Berg"];
        names.sort_by(|a, b| compare_text(a, b));
        assert_eq!(names, ["apfel", "Ärzte", "Berg", "Verwaltung", "Zoo"]);
    }

    // ---- Language ----

    #[test]
    fn language_choice() {
        let active = vec!["de".to_string(), "en".to_string()];
        assert_eq!(
            choose_language(Some("en"), Some("de-DE,de;q=0.9"), &active, "de", None),
            "en"
        );
        assert_eq!(
            choose_language(None, Some("en-US,en;q=0.9,de;q=0.8"), &active, "de", None),
            "en"
        );
        assert_eq!(
            choose_language(None, Some("fr-FR,fr;q=0.9"), &active, "de", None),
            "de"
        );
        assert_eq!(choose_language(Some("xx"), None, &active, "de", None), "de");
        assert_eq!(
            choose_language(Some("<script>"), Some(""), &active, "de", None),
            "de"
        );
        assert_eq!(
            choose_language(None, Some("de"), &active, "de", Some("en")),
            "en"
        );
        assert_eq!(
            choose_language(Some("fr"), Some("fr"), &active, "de", Some("xx")),
            "de"
        );
    }

    #[test]
    fn active_languages_include_the_default() {
        let a = active_languages(&json!({ "languages": ["de", "en"], "default_language": "de" }));
        assert_eq!(
            (a.languages, a.default_language),
            (vec!["de".to_string(), "en".into()], "de".to_string())
        );
        let a = active_languages(&json!({ "languages": "broken", "default_language": "en" }));
        assert_eq!(a.languages, ["en"]);
        let a = active_languages(&Value::Null);
        assert_eq!(
            (a.languages, a.default_language),
            (vec!["de".to_string()], "de".to_string())
        );
        assert_eq!(
            active_languages(&json!({ "languages": [1, "en", null] })).languages,
            ["de", "en"]
        );
    }

    // ---- Tree ----

    #[test]
    fn tree_with_people_symbols_marker_and_language() {
        let data = json!({
            "organization": { "$id": "e", "root_label_i18n": r#"{"en":"Jesus Christ"}"# },
            "departments": [{ "$id": "a", "name_i18n": r#"{"de":"Verwaltung"}"#, "color": "#112233" }],
            "positions": [{
                "$id": "s1", "title_i18n": r#"{"de":"Leitung","en":"Head"}"#, "led_by": null, "department_id": "a",
                "tasks_i18n": "{\"de\":\"Eins\\nZwei\\n\\n  \",\"en\":\"One\"}",
                "symbols": ["c", "unknown"], "marker_id": "neu"
            }],
            "people": [
                { "$id": "p1", "first_name": "Anna", "last_name": "Ahorn", "active": true },
                { "$id": "p2", "first_name": "Weg", "last_name": "Gegangen", "active": false }
            ],
            "assignments": [
                { "$id": "b1", "position_id": "s1", "person_id": "p1" },
                { "$id": "b2", "position_id": "s1", "person_id": "p2" },
                { "$id": "b3", "position_id": "s1", "person_id": "does_not_exist" }
            ],
            "symbols": [{ "$id": "c", "label_i18n": r#"{"de":"Cloud-Zugang","en":"Cloud access"}"#, "shape": "cloud", "color": "#112233" }],
            "markers": [{ "$id": "neu", "label_i18n": r#"{"de":"neu","en":"new"}"#, "color": "javascript:evil" }]
        });
        let de = build_tree(&data, "de", "de");
        let node = &de.roots[0];
        assert_eq!(node.title, "Leitung");
        assert_eq!(node.tasks, ["Eins", "Zwei"]);
        assert_eq!(node.symbols.len(), 1, "unknown symbol keys are ignored");
        let symbol = de.symbols.iter().find(|y| y.id == node.symbols[0]).unwrap();
        assert_eq!(
            symbol.text, "Cloud-Zugang",
            "the node holds only the key; the text is listed once"
        );
        assert_eq!(node.marker.as_ref().unwrap().color, FALLBACK_ICON_COLOR);
        assert_eq!(
            node.people.len(),
            1,
            "inactive and unknown people are left out"
        );
        assert_eq!(
            (node.color.as_str(), node.department_name.as_str()),
            ("#112233", "Verwaltung")
        );
        assert_eq!((de.people_count, de.vacant_count), (1, 0));
        assert_eq!(de.root_label, "Jesus Christ", "falls back to any language");
        let en = build_tree(&data, "en", "de");
        assert_eq!(en.roots[0].title, "Head");
        assert_eq!(en.roots[0].tasks, ["One"]);
        assert_eq!(en.symbols[0].text, "Cloud access");
        assert_eq!(build_tree(&empty_data(), "de", "de").root_label, ROOT_LABEL);
    }

    #[test]
    fn tree_sorts_and_counts() {
        let mut data = empty_data();
        let mut positions = vec![
            position("a", None),
            position("b", Some("a")),
            position("c", Some("b")),
            position("d", Some("b")),
        ];
        positions[2]["sort_order"] = json!(2);
        positions[3]["sort_order"] = json!(1);
        positions.push(position("w", Some(ROOT_ID)));
        positions.push(position("u", Some("does_not_exist")));
        positions.push(position("self", Some("self")));
        data["positions"] = json!(positions);
        let tree = build_tree(&data, "de", "de");
        let top: Vec<&str> = tree.roots.iter().map(|n| n.id.as_str()).collect();
        assert_eq!(
            top,
            ["a", "self", "u", "w"],
            "root, unknown leader and leading itself: at the top"
        );
        assert_eq!(tree.roots[0].count_below, 3);
        assert_eq!(
            all_ids(&tree.roots[0].children),
            ["b", "d", "c"],
            "by sort order"
        );
        assert_eq!(
            (tree.position_count, tree.vacant_count, tree.unreachable),
            (7, 7, 0)
        );
    }

    #[test]
    fn cycles_and_too_deep_trees_do_not_hang() {
        let mut data = empty_data();
        data["positions"] = json!([
            position("x", Some("y")),
            position("y", Some("x")),
            position("ok", None)
        ]);
        let tree = build_tree(&data, "de", "de");
        assert_eq!(all_ids(&tree.roots), ["ok"]);
        assert_eq!(tree.unreachable, 2);

        let mut chain = vec![position("k0", None)];
        for i in 1..100 {
            chain.push(position(&format!("k{i}"), Some(&format!("k{}", i - 1))));
        }
        let chain_length = chain.len();
        data["positions"] = json!(chain);
        let tree = build_tree(&data, "de", "de");
        assert_eq!(all_ids(&tree.roots).len(), MAX_DEPTH);
        assert_eq!(tree.unreachable, chain_length - MAX_DEPTH);
        // Duplicate rows and rows without an ID do no harm.
        data["positions"] =
            json!([position("a", None), position("a", None), { "title_i18n": "{}" }, 5]);
        assert_eq!(build_tree(&data, "de", "de").position_count, 1);
    }

    #[test]
    fn departments_by_sort_order_and_name() {
        let mut data = empty_data();
        data["departments"] = json!([
            { "$id": "v", "name_i18n": r#"{"de":"Verwaltung"}"#, "sort_order": 2 },
            { "$id": "k", "name_i18n": r#"{"de":"Kita"}"#, "sort_order": 1 },
            { "$id": "a", "name_i18n": r#"{"de":"Ärzte"}"#, "sort_order": 2 }
        ]);
        let names: Vec<String> = build_tree(&data, "de", "de")
            .departments
            .into_iter()
            .map(|d| d.name)
            .collect();
        assert_eq!(names, ["Kita", "Ärzte", "Verwaltung"]);
    }

    #[test]
    fn data_over_the_limits_is_detected() {
        let rows = |n: usize| {
            (0..n)
                .map(|i| json!({ "$id": format!("s{i}") }))
                .collect::<Vec<_>>()
        };
        assert!(!exceeds_limits(
            &json!({ "positions": rows(MAX_POSITIONS) })
        ));
        assert!(exceeds_limits(
            &json!({ "positions": rows(MAX_POSITIONS + 1) })
        ));
        assert!(exceeds_limits(&json!({ "people": rows(MAX_PEOPLE + 1) })));
        assert!(!exceeds_limits(&json!({})));
    }

    #[test]
    fn many_symbols_stay_small_in_the_answer() {
        // Issue #146: before, every position carried full copies of its 12 symbols.
        let symbol_rows: Vec<_> = (0..12)
            .map(|i| json!({ "$id": format!("y{i}"), "label_i18n": r#"{"de":"Ein langer Text für das Symbol"}"#, "shape": "cloud", "sort_order": i }))
            .collect();
        let keys: Vec<String> = (0..12).map(|i| format!("y{i}")).collect();
        let positions: Vec<_> = (0..500)
            .map(|i| json!({ "$id": format!("s{i}"), "title_i18n": r#"{"de":"x"}"#, "symbols": keys, "sort_order": i }))
            .collect();
        let data = json!({ "positions": positions, "symbols": symbol_rows });
        let tree = build_tree(&data, "de", "de");
        let size = serde_json::to_string(&tree).unwrap().len();
        // 500 positions x 12 keys of a few bytes each, plus the symbols once.
        assert!(size < 200_000, "answer too large: {size} bytes");
        assert_eq!(tree.symbols.len(), 12);
    }

    #[test]
    fn loaded_columns_cover_the_display_and_leave_out_the_rest() {
        let columns = loaded_columns();
        let list = |table: &str| -> Vec<String> {
            columns[table]
                .as_array()
                .unwrap()
                .iter()
                .map(|v| v.as_str().unwrap().to_string())
                .collect()
        };
        // Every field that reduce_for_browser keeps is loaded, plus `$id`.
        for (table, fields) in DISPLAYED_FIELDS {
            let loaded = list(table);
            assert!(loaded.contains(&"$id".to_string()), "{table}: $id");
            for f in *fields {
                assert!(loaded.contains(&f.to_string()), "{table}: {f}");
            }
        }
        let people = list("people");
        for f in ["$id", "first_name", "last_name", "active", "public_allowed"] {
            assert!(people.contains(&f.to_string()), "people: {f}");
        }
        // Personal data the display does not need is not even loaded.
        for f in ["email", "photo_file", "external_id"] {
            assert!(
                !people.contains(&f.to_string()),
                "people: {f} must not be loaded"
            );
        }
        assert!(!list("positions").contains(&"location".to_string()));
        // Loading only these columns gives the same result for the browser.
        let full = json!({
            "people": [{ "$id": "p", "first_name": "A", "last_name": "B", "active": true,
                         "public_allowed": true, "email": "a@b.example", "external_id": "1" }],
            "positions": [{ "$id": "s", "title_i18n": "{}", "location": "x", "external_id": "2" }]
        });
        let only_loaded = json!({
            "people": [{ "$id": "p", "first_name": "A", "last_name": "B", "active": true,
                         "public_allowed": true }],
            "positions": [{ "$id": "s", "title_i18n": "{}" }]
        });
        assert_eq!(
            reduce_for_browser(&full, true),
            reduce_for_browser(&only_loaded, true)
        );
    }
}
