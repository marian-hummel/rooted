// rooted – org chart for Christian organizations
// SPDX-License-Identifier: EUPL-1.2 (see LICENSE in the project root)
//
//! Pure selection rule without network (so it is easy to test): which deployments are deleted?

/// How many deployments stay for each site or Function (the client's rule from
/// 15 Dec 2026: "always keep the last 5 deploys, so that the storage does not fill up").
pub const KEEP: usize = 5;

/// Branches whose newest finished deployment always stays, even if it is older than the
/// [`KEEP`] newest. The test addresses depend on them (`rooted.appwrite.network` → `main`,
/// `rooted-dev.appwrite.network` → `dev`). If that deployment were deleted, the address would
/// only show "This page is empty, activate a deployment" (this happened on 15 Dec 2026).
pub const PROTECTED_BRANCHES: [&str; 2] = ["main", "dev"];

/// A deployment, as far as the rule needs it.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Entry {
    pub id: String,
    /// Creation time as text in Appwrite's format (ISO 8601, UTC) – can be sorted as text.
    pub created: String,
    /// `true` for "ready", "failed" or "canceled"; `false` while it is still building.
    pub finished: bool,
    /// `true` only for "ready" (built and can be served).
    pub ready: bool,
    /// Git branch it was built from; empty for manual uploads.
    pub branch: String,
}

/// Returns the IDs that may be deleted.
///
/// - The `keep` newest deployments stay (by creation time).
/// - The **active** deployment (`active`) is never deleted, even if it is older – otherwise
///   the website would be gone.
/// - For each protected branch ([`PROTECTED_BRANCHES`]) the **newest ready** deployment stays,
///   so that the address bound to the branch always shows something.
/// - Deployments that are still building are never deleted.
pub fn to_delete(entries: &[Entry], active: &str, keep: usize) -> Vec<String> {
    let mut sorted: Vec<&Entry> = entries.iter().collect();
    // Newest first; for the same time the ID decides, so the result is always the same.
    sorted.sort_by(|a, b| b.created.cmp(&a.created).then_with(|| b.id.cmp(&a.id)));

    // For each protected branch, remember the newest ready deployment (list is newest first).
    let protected: Vec<&str> = PROTECTED_BRANCHES
        .iter()
        .filter_map(|branch| {
            sorted
                .iter()
                .find(|e| e.ready && e.branch == *branch)
                .map(|e| e.id.as_str())
        })
        .collect();

    sorted
        .iter()
        .skip(keep)
        .filter(|e| e.finished && e.id != active && !protected.contains(&e.id.as_str()))
        .map(|e| e.id.clone())
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Ready deployment from a work branch.
    fn e(id: &str, minute: u32, done: bool) -> Entry {
        Entry {
            id: id.into(),
            created: format!("2026-12-14T10:{minute:02}:00.000+00:00"),
            finished: done,
            ready: done,
            branch: "claude/work".into(),
        }
    }

    fn series(n: u32) -> Vec<Entry> {
        (0..n).map(|i| e(&format!("d{i}"), i, true)).collect()
    }

    #[test]
    fn nothing_is_deleted_up_to_five() {
        assert!(to_delete(&series(5), "d4", KEEP).is_empty());
    }

    #[test]
    fn oldest_are_deleted() {
        // d0 is the oldest, d6 the newest → d0 and d1 are removed.
        assert_eq!(to_delete(&series(7), "d6", KEEP), vec!["d1", "d0"]);
    }

    #[test]
    fn active_deployment_stays_even_if_old() {
        assert_eq!(to_delete(&series(7), "d0", KEEP), vec!["d1"]);
    }

    #[test]
    fn running_build_is_not_deleted() {
        let mut l = series(7);
        l[0].finished = false;
        l[0].ready = false;
        assert_eq!(to_delete(&l, "d6", KEEP), vec!["d1"]);
    }

    #[test]
    fn input_order_does_not_matter() {
        let mut l = series(7);
        l.reverse();
        assert_eq!(to_delete(&l, "d6", KEEP), vec!["d1", "d0"]);
    }

    #[test]
    fn newest_dev_deployment_stays_even_if_old() {
        // The bug from 15 Dec 2026: dev is never "active" and was pushed out by newer work
        // branches. Older dev deployments may go, the newest may not.
        let mut l = series(9);
        l[0].branch = "dev".into();
        l[1].branch = "dev".into();
        assert_eq!(to_delete(&l, "d8", KEEP), vec!["d3", "d2", "d0"]);
    }

    #[test]
    fn newest_main_deployment_stays_even_if_not_active() {
        let mut l = series(8);
        l[0].branch = "main".into();
        assert_eq!(to_delete(&l, "d7", KEEP), vec!["d2", "d1"]);
    }

    #[test]
    fn failed_dev_build_does_not_protect() {
        // The newest dev build failed → the address keeps showing the last ready one.
        let mut l = series(8);
        l[0].branch = "dev".into();
        l[1].branch = "dev".into();
        l[1].ready = false; // failed, but finished
        assert_eq!(to_delete(&l, "d7", KEEP), vec!["d2", "d1"]);
    }

    #[test]
    fn similar_branch_names_are_not_protected() {
        let mut l = series(7);
        l[0].branch = "develop".into();
        l[1].branch = "main-old".into();
        assert_eq!(to_delete(&l, "d6", KEEP), vec!["d1", "d0"]);
    }
}
