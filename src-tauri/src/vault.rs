use cap_std::fs::{Dir, OpenOptions, Permissions};
use serde::Serialize;
use std::io::{self, Read, Write};
use std::path::Path;
use std::sync::atomic::{AtomicU64, Ordering};

const LIMIT: usize = 2 * 1024 * 1024;
const MAX_DEPTH: usize = 24;
static SERIAL: AtomicU64 = AtomicU64::new(0);

#[derive(Serialize)]
pub struct Note {
    pub text: String,
    pub revision: String,
}

#[derive(Debug, Default, Serialize)]
pub struct Listing {
    pub paths: Vec<String>,
    /// Entries that could not be read. Notes below them are not listed.
    pub skipped: usize,
}

struct Original {
    note: Note,
    permissions: Permissions,
    bom: bool,
    crlf: bool,
}

pub struct Vault(Dir);

fn visible(name: &str) -> bool {
    !name.is_empty()
        && !name.starts_with('.')
        && !name.contains(['\\', ':', '/'])
        && !name.chars().any(char::is_control)
}
fn markdown(name: &str) -> bool {
    name.rsplit_once('.')
        .is_some_and(|(_, ext)| ext.eq_ignore_ascii_case("md"))
}

fn walk(dir: &Dir, prefix: &str, depth: usize, out: &mut Listing) -> io::Result<()> {
    let entries = match dir.entries() {
        Ok(entries) => entries,
        Err(e) if depth == 0 => return Err(e),
        Err(_) => {
            out.skipped += 1;
            return Ok(());
        }
    };
    for entry in entries {
        let entry = match entry {
            Ok(entry) => entry,
            Err(e) if depth == 0 => return Err(e),
            Err(_) => {
                out.skipped += 1;
                break;
            }
        };
        let Ok(name) = entry.file_name().into_string() else {
            continue;
        };
        if !visible(&name) {
            continue;
        }
        let Ok(kind) = entry.file_type() else {
            out.skipped += 1;
            continue;
        };
        if kind.is_dir() && depth < MAX_DEPTH {
            let Ok(child) = dir.open_dir(&name) else {
                out.skipped += 1;
                continue;
            };
            walk(&child, &format!("{prefix}{name}/"), depth + 1, out)?;
        } else if kind.is_file() && markdown(&name) {
            if out.paths.len() >= 10_000 {
                return Err(io::Error::other(
                    "Choose a folder with at most 10,000 notes.",
                ));
            }
            out.paths.push(format!("{prefix}{name}"));
        }
    }
    Ok(())
}

fn read_original(dir: &Dir, name: &str) -> io::Result<Original> {
    if !dir.symlink_metadata(name)?.is_file() {
        return Err(io::Error::other("Expected a regular file."));
    }
    let file = dir.open(name)?;
    let meta = file.metadata()?;
    if !meta.is_file() || meta.len() > LIMIT as u64 {
        return Err(io::Error::other("Expected a Markdown file up to 2 MiB."));
    }
    let mut raw = String::new();
    file.take(LIMIT as u64 + 1).read_to_string(&mut raw)?;
    if raw.len() > LIMIT || raw.contains('\0') {
        return Err(io::Error::other("Expected UTF-8 text up to 2 MiB."));
    }
    let revision = blake3::hash(raw.as_bytes()).to_hex().to_string();
    let bom = raw.starts_with('\u{feff}');
    let crlf = raw.contains("\r\n");
    let body = raw.strip_prefix('\u{feff}').unwrap_or(&raw);
    let text = body.replace("\r\n", "\n");
    if text.contains('\r') || (crlf && body.len() - text.len() != text.matches('\n').count()) {
        return Err(io::Error::other(
            "Convert mixed or legacy line endings before editing.",
        ));
    }
    Ok(Original {
        note: Note { text, revision },
        permissions: meta.permissions(),
        bom,
        crlf,
    })
}

fn checked(dir: &Dir, name: &str, expected: &str) -> io::Result<Original> {
    let original = read_original(dir, name)?;
    if original.note.revision != expected {
        return Err(io::Error::other("Changed on disk. Save a copy or reload."));
    }
    if original.permissions.readonly() {
        return Err(io::Error::other("Read-only file."));
    }
    Ok(original)
}

impl Vault {
    pub fn open(path: &Path) -> io::Result<Self> {
        Dir::open_ambient_dir(path, cap_std::ambient_authority()).map(Self)
    }
    pub fn list(&self) -> io::Result<Listing> {
        let mut listing = Listing::default();
        walk(&self.0, "", 0, &mut listing)?;
        listing.paths.sort();
        Ok(listing)
    }
    fn parent<'a>(&self, path: &'a str) -> io::Result<(Dir, &'a str)> {
        let mut parts = path.split('/');
        let name = parts.next_back().unwrap_or_default();
        if !visible(name) || !markdown(name) {
            return Err(io::Error::other("Choose a visible Markdown file."));
        }
        let mut dir = self.0.try_clone()?;
        for (i, key) in parts.enumerate() {
            if i >= MAX_DEPTH || !visible(key) || !dir.symlink_metadata(key)?.is_dir() {
                return Err(io::Error::other("Choose a folder inside this vault."));
            }
            dir = dir.open_dir(key)?;
        }
        Ok((dir, name))
    }
    pub fn read(&self, path: &str) -> io::Result<Note> {
        let (dir, name) = self.parent(path)?;
        Ok(read_original(&dir, name)?.note)
    }
    pub fn save(&self, path: &str, text: &str, expected: Option<&str>) -> io::Result<Note> {
        let (dir, name) = self.parent(path)?;
        if text.contains(['\0', '\r']) || text.len() > LIMIT {
            return Err(io::Error::other("Expected plain text up to 2 MiB."));
        }
        let original = expected.map(|rev| checked(&dir, name, rev)).transpose()?;
        let mut raw = if original.as_ref().is_some_and(|old| old.crlf) {
            text.replace('\n', "\r\n")
        } else {
            text.to_string()
        };
        if original.as_ref().is_some_and(|old| old.bom) {
            raw.insert(0, '\u{feff}');
        }
        if raw.len() > LIMIT {
            return Err(io::Error::other("Note exceeds 2 MiB."));
        }
        let staged = format!(
            ".bsnotes-{}-{}.tmp",
            std::process::id(),
            SERIAL.fetch_add(1, Ordering::Relaxed)
        );
        let mut options = OpenOptions::new();
        options.write(true).create_new(true);
        // Keep staged edits private until the original mode is restored.
        // New notes use the default mode, so the user's umask applies.
        #[cfg(unix)]
        if expected.is_some() {
            use cap_std::fs::OpenOptionsExt;
            options.mode(0o600);
        }
        let mut file = dir.open_with(&staged, &options)?;
        let result = (|| -> io::Result<()> {
            file.write_all(raw.as_bytes())?;
            if let Some(old) = original {
                file.set_permissions(old.permissions)?;
            }
            file.sync_all()?;
            drop(file);
            if let Some(revision) = expected {
                // Check again after staging. Uncooperative writers can still race rename.
                checked(&dir, name, revision)?;
                dir.rename(&staged, &dir, name)
            } else {
                // Atomically publish without clobbering a file created by another editor.
                dir.hard_link(&staged, &dir, name).map_err(|e| {
                    if e.kind() == io::ErrorKind::AlreadyExists {
                        io::Error::other("Name already in use. Choose a different name.")
                    } else {
                        e
                    }
                })
            }
        })();
        if result.is_err() || expected.is_none() {
            let _ = dir.remove_file(&staged);
        }
        result?;
        Ok(Note {
            text: text.into(),
            revision: blake3::hash(raw.as_bytes()).to_hex().to_string(),
        })
    }
}

#[cfg(test)]
mod tests;
