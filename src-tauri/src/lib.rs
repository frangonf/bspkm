mod vault;
use serde::Serialize;
use std::sync::Mutex;
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;
use vault::{Listing, Note, Vault};

#[derive(Default)]
struct Current(Mutex<Option<(u64, Vault)>>);
#[derive(Serialize)]
struct Folder {
    id: u64,
    name: String,
    #[serde(flatten)]
    listing: Listing,
}

impl Current {
    fn select(&self, vault: Vault) -> Result<u64, String> {
        let mut current = self.0.lock().map_err(|_| "Reopen the app.")?;
        let id = current.as_ref().map_or(1, |(last, _)| last + 1);
        *current = Some((id, vault));
        Ok(id)
    }
    fn with<T>(
        &self,
        id: u64,
        action: impl FnOnce(&Vault) -> std::io::Result<T>,
    ) -> Result<T, String> {
        let current = self.0.lock().map_err(|_| "Reopen the app.")?;
        let (_, vault) = current
            .as_ref()
            .filter(|(key, _)| *key == id)
            .ok_or("Reopen the folder.")?;
        action(vault).map_err(|e| e.to_string())
    }
}

#[tauri::command]
async fn choose_vault(app: AppHandle, state: State<'_, Current>) -> Result<Option<Folder>, String> {
    let Some(folder) = app.dialog().file().blocking_pick_folder() else {
        return Ok(None);
    };
    let path = folder.into_path().map_err(|_| "Choose a local folder.")?;
    let vault = Vault::open(&path).map_err(|e| e.to_string())?;
    let listing = vault.list().map_err(|e| e.to_string())?;
    let name = path
        .file_name()
        .unwrap_or_default()
        .to_string_lossy()
        .into_owned();
    let id = state.select(vault)?;
    Ok(Some(Folder { id, name, listing }))
}
#[tauri::command]
async fn list_notes(state: State<'_, Current>, id: u64) -> Result<Listing, String> {
    state.with(id, Vault::list)
}
#[tauri::command]
async fn read_note(state: State<'_, Current>, id: u64, path: String) -> Result<Note, String> {
    state.with(id, |vault| vault.read(&path))
}
#[tauri::command]
async fn save_note(
    state: State<'_, Current>,
    id: u64,
    path: String,
    text: String,
    expected: Option<String>,
) -> Result<Note, String> {
    state.with(id, |vault| vault.save(&path, &text, expected.as_deref()))
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(Current::default())
        .invoke_handler(tauri::generate_handler![
            choose_vault,
            list_notes,
            read_note,
            save_note
        ])
        .run(tauri::generate_context!())
        .expect("could not run bsnotes");
}

#[test]
fn stale_requests_cannot_write_into_the_next_folder() {
    let current = Current::default();
    let first = tempfile::tempdir().unwrap();
    let next = tempfile::tempdir().unwrap();
    let old = current.select(Vault::open(first.path()).unwrap()).unwrap();
    current.select(Vault::open(next.path()).unwrap()).unwrap();
    assert!(
        current
            .with(old, |v| v.save("note.md", "test", None))
            .is_err()
    );
    assert!(!next.path().join("note.md").exists());
}
