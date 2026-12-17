use super::*;
use std::fs;
use tempfile::tempdir;

#[test]
fn rejects_ambiguous_paths_and_skips_unrelated_entries() {
    let dir = tempdir().unwrap();
    let root = dir.path();
    fs::create_dir(root.join(".obsidian")).unwrap();
    fs::create_dir(root.join("Garden")).unwrap();
    for file in [
        ".obsidian/hidden.md",
        "image.png",
        "Garden/日本語.md",
        "Index.MD",
    ] {
        fs::write(root.join(file), "data").unwrap();
    }
    let vault = Vault::open(root).unwrap();
    let listing = vault.list().unwrap();
    assert_eq!(listing.paths, ["Garden/日本語.md", "Index.MD"]);
    assert_eq!(listing.skipped, 0);
    for bad in [
        "",
        "/",
        "/tmp.md",
        ".",
        "..",
        ".env.md",
        "../note.md",
        "a\\b.md",
        ".obsidian/hidden.md",
        "a//b.md",
        "a/../b.md",
        "note.md/",
        "file.txt",
        "foo:\na.md",
    ] {
        assert!(vault.read(bad).is_err(), "{bad}");
        assert!(vault.save(bad, "oops", None).is_err(), "{bad}");
    }
    assert_eq!(
        fs::read_to_string(root.join(".obsidian/hidden.md")).unwrap(),
        "data"
    );
}

#[test]
fn preserves_utf8_bom_line_endings_and_mode_on_replacement() {
    let dir = tempdir().unwrap();
    let path = dir.path().join("note.md");
    fs::write(&path, "\u{feff}你好\r\nsecond\r\n").unwrap();
    let vault = Vault::open(dir.path()).unwrap();
    let old = vault.read("note.md").unwrap();
    assert_eq!(old.text, "你好\nsecond\n");
    let mode = fs::metadata(&path).unwrap().permissions();
    let new = vault
        .save("note.md", "updated\ntext\n", Some(&old.revision))
        .unwrap();
    assert_ne!(new.revision, old.revision);
    assert_eq!(
        fs::read_to_string(&path).unwrap(),
        "\u{feff}updated\r\ntext\r\n"
    );
    assert_eq!(fs::metadata(path).unwrap().permissions(), mode);
    assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 1);
}

#[test]
fn never_blindly_overwrites_or_resurrects_files() {
    let dir = tempdir().unwrap();
    let file = dir.path().join("Idea.md");
    let vault = Vault::open(dir.path()).unwrap();
    let note = vault.save("Idea.md", "First", None).unwrap();
    let Err(duplicate) = vault.save("Idea.md", "Duplicate", None) else {
        panic!("replaced an existing note");
    };
    assert!(duplicate.to_string().contains("already in use"));
    fs::write(&file, "Written elsewhere").unwrap();
    assert!(
        vault
            .save("Idea.md", "Overwrite", Some(&note.revision))
            .is_err()
    );
    assert_eq!(fs::read_to_string(&file).unwrap(), "Written elsewhere");
    fs::remove_file(&file).unwrap();
    assert!(
        vault
            .save("Idea.md", "Revive", Some(&note.revision))
            .is_err()
    );
    assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 0);
}

#[cfg(unix)]
#[test]
fn skips_symlinked_files_and_folders() {
    use std::os::unix::fs::symlink;
    let dir = tempdir().unwrap();
    let outside = tempdir().unwrap();
    let original = outside.path().join("outside.md");
    fs::write(&original, "private").unwrap();
    symlink(outside.path(), dir.path().join("other")).unwrap();
    symlink(&original, dir.path().join("link.md")).unwrap();
    let vault = Vault::open(dir.path()).unwrap();
    assert!(vault.list().unwrap().paths.is_empty());
    assert!(vault.read("link.md").is_err());
    assert!(vault.read("other/outside.md").is_err());
    assert!(vault.save("other/new.md", "no", None).is_err());
    assert!(vault.save("link.md", "no", None).is_err());
    assert_eq!(fs::read_to_string(original).unwrap(), "private");
}

#[test]
fn rejects_binary_mixed_endings_and_oversize_content() {
    let dir = tempdir().unwrap();
    let vault = Vault::open(dir.path()).unwrap();
    for bytes in [&[255u8][..], b"\0", b"old\rline", b"a\r\nb\n"] {
        fs::write(dir.path().join("input.md"), bytes).unwrap();
        assert!(vault.read("input.md").is_err());
    }
    let big = "x".repeat(LIMIT + 1);
    fs::write(dir.path().join("input.md"), &big).unwrap();
    assert!(vault.read("input.md").is_err());
    assert!(vault.save("new.md", &big, None).is_err());
}

#[cfg(unix)]
#[test]
fn lists_readable_notes_beside_an_unreadable_folder() {
    use std::os::unix::fs::PermissionsExt;
    let dir = tempdir().unwrap();
    let locked = dir.path().join("Locked");
    fs::create_dir(&locked).unwrap();
    fs::write(locked.join("Hidden.md"), "data").unwrap();
    fs::write(dir.path().join("Open.md"), "data").unwrap();
    fs::set_permissions(&locked, fs::Permissions::from_mode(0o000)).unwrap();
    // Root ignores directory modes.
    let enforced = fs::read_dir(&locked).is_err();
    let listing = Vault::open(dir.path()).unwrap().list();
    fs::set_permissions(&locked, fs::Permissions::from_mode(0o700)).unwrap();
    let listing = listing.unwrap();
    if enforced {
        assert_eq!(listing.paths, ["Open.md"]);
        assert_eq!(listing.skipped, 1);
    }
}

#[cfg(unix)]
#[test]
fn new_notes_use_the_default_file_mode() {
    let dir = tempdir().unwrap();
    let vault = Vault::open(dir.path()).unwrap();
    vault.save("New.md", "text", None).unwrap();
    let reference = dir.path().join("reference.md");
    fs::write(&reference, "text").unwrap();
    assert_eq!(
        fs::metadata(dir.path().join("New.md"))
            .unwrap()
            .permissions(),
        fs::metadata(reference).unwrap().permissions()
    );
}
