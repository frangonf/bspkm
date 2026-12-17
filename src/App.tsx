import { useLayoutEffect, useEffect, useRef, useState } from "react";
import {
  Check,
  ChevronRight,
  CopyPlus,
  FileText,
  FolderOpen,
  Link2,
  NotebookPen,
  PanelLeft,
  Plus,
  RefreshCw,
  Save,
  Search,
  X,
} from "lucide-react";
import { isTauri } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Links } from "./LinkDialog";
import { Editor } from "./Editor";
import { counts } from "./markdown";
import { filterPaths, newPath, pathKey, title } from "./notes";
import {
  chooseVault,
  memoryVault,
  type Listing,
  type Vault,
  type Note,
} from "./vault";

const welcome =
  "# Morning walk\n\nThe tide was out before sunrise. In the soft mud under the jetty, the tracks of a heron looked almost like handwriting.\n\n## On the way home\n\n- Sketch the shape of the inlet\n- Add the heron to [[Bird list]]\n- Check the next low tide in [[Tide table]]\n\n> Come back when the light reaches the reeds.";
const first = "Morning walk.md";
function sample() {
  return memoryVault("Field notes", {
    [first]: welcome,
    "Bird list.md":
      "# Bird list\n\n- Grey heron, south jetty\n- Little egret, old salt pans\n\nSee [[Morning walk]] for the location.",
    "Coast/Tide table.md":
      "# Tide table\n\nFriday, 06:35 — low water\n\nSaturday, 07:10 — low water",
    "Coast/Sketches.md":
      "# Sketches\n\nDraw the headland from the end of the pier. Bring a soft pencil.",
  });
}
type OpenNote = Note & { path: string; atEnd?: boolean };
type Prompt =
  { kind: "new" | "copy" } | { kind: "discard"; proceed: () => void };
const desktop = isTauri();
const mod = /Mac/.test(navigator.platform) ? "⌘" : "Ctrl ";
function message(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

export function App() {
  const [demo] = useState(sample);
  const [vault, setVault] = useState<Vault>(demo);
  const [paths, setPaths] = useState(demo.initial.paths);
  const [note, setNote] = useState<OpenNote | null>(null);
  const [text, setText] = useState("");
  useEffect(() => {
    void demo.read(first).then((initial) => {
      setNote({ ...initial, path: first });
      setText(initial.text);
    });
  }, [demo]);
  const [version, setVersion] = useState(0);
  const [vim, setVim] = useState(false);
  const [query, filter] = useState("");
  const [sidebar, toggle] = useState(() => window.innerWidth > 740);
  const [error, warn] = useState("");
  const [busy, setBusy] = useState(false);
  const [links, showLinks] = useState(false);
  const [prompt, ask] = useState<Prompt | null>(null);
  const [name, setName] = useState("");
  const [invalid, setInvalid] = useState("");
  const lock = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const dirty = note !== null && note.text !== text;
  const unsaved = useRef(false);
  useLayoutEffect(() => {
    unsaved.current = dirty;
  }, [dirty]);
  const visible = filterPaths(paths, query);
  const { words, characters } = counts(text);
  const isDemo = vault === demo;

  function focus() {
    document.querySelector<HTMLElement>(".editor .cm-content")?.focus();
  }
  function reset(next: OpenNote | null) {
    setNote(next);
    setText(next?.text ?? "");
    setVersion((n) => n + 1);
    if (window.innerWidth <= 740 && next) toggle(false);
  }
  async function run(work: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    warn("");
    try {
      await work();
    } catch (e) {
      warn(message(e));
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function guard(proceed: () => void) {
    if (dirty) ask({ kind: "discard", proceed });
    else proceed();
  }
  function open(path: string) {
    if (note?.path === path) {
      focus();
      if (window.innerWidth <= 740) toggle(false);
      requestAnimationFrame(focus);
      return;
    }
    guard(
      () => void run(async () => reset({ ...(await vault.read(path)), path })),
    );
  }
  function show({ paths, skipped }: Listing) {
    setPaths(paths);
    if (skipped)
      warn(
        `Skipped ${skipped} unreadable ${skipped === 1 ? "item" : "items"}. Check folder permissions, then reload.`,
      );
  }
  function choose() {
    guard(
      () =>
        void run(async () => {
          const next = await chooseVault();
          if (!next) return;
          setVault(next);
          show(next.initial);
          filter("");
          reset(null);
          toggle(true);
          const path = next.initial.paths[0];
          if (path) reset({ ...(await next.read(path)), path });
        }),
    );
  }
  function refresh() {
    guard(
      () =>
        void run(async () => {
          show(await vault.list());
          if (note)
            reset({ ...(await vault.read(note.path)), path: note.path });
        }),
    );
  }
  function save() {
    if (!note || !dirty) return;
    void run(async () => {
      const result = await vault.save(note.path, text, note.revision);
      setNote({ ...result, path: note.path });
    });
  }
  function create(copy: boolean) {
    setInvalid("");
    setName(copy && note ? note.path.slice(0, -3) + " copy" : "");
    ask({ kind: copy ? "copy" : "new" });
  }
  function submit() {
    if (!prompt) return;
    if (prompt.kind === "discard") {
      ask(null);
      prompt.proceed();
      return;
    }
    try {
      const path = newPath(name);
      if (paths.some((existing) => pathKey(existing) === pathKey(path)))
        throw Error("Choose a different name.");
      const body = prompt.kind === "copy" ? text : "# " + title(path) + "\n\n";
      ask(null);
      void run(async () => {
        const result = await vault.save(path, body, null);
        setPaths([...paths, path].sort());
        filter("");
        reset({ ...result, path, atEnd: prompt.kind === "new" });
      });
    } catch (e) {
      setInvalid(message(e));
    }
  }
  function search() {
    toggle(true);
    requestAnimationFrame(() => {
      input.current?.focus();
      input.current?.select();
    });
  }

  useLayoutEffect(() => {
    if (prompt) {
      // One prompt can replace another. Older WebViews throw if the dialog is already open.
      if (!dialog.current?.open) dialog.current?.showModal();
      dialog.current?.querySelector("input")?.focus();
    } else {
      dialog.current?.close();
      if (!busy) focus();
    }
  }, [prompt, busy, version]);
  useEffect(() => {
    function before(e: BeforeUnloadEvent) {
      if (unsaved.current || lock.current) {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", before);
    const stop = desktop
      ? getCurrentWindow().onCloseRequested((e) => {
          if (lock.current) {
            e.preventDefault();
            return;
          }
          if (unsaved.current) {
            showLinks(false);
            e.preventDefault();
            ask({
              kind: "discard",
              proceed: () => {
                unsaved.current = false;
                void getCurrentWindow()
                  .destroy()
                  .catch((e) => warn(message(e)));
              },
            });
          }
        })
      : null;
    stop?.catch(() =>
      warn("Window close protection is unavailable. Save before closing."),
    );
    return () => {
      window.removeEventListener("beforeunload", before);
      void stop?.then(
        (remove) => remove(),
        () => {},
      );
    };
  }, []);
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        links ||
        prompt ||
        e.isComposing ||
        e.altKey ||
        !(e.metaKey || e.ctrlKey)
      )
        return;
      const key = e.key.toLowerCase();
      let action: (() => void) | undefined;
      if (key === "s") action = e.shiftKey && note ? () => create(true) : save;
      else if (key === "l" && e.shiftKey && note)
        action = () => showLinks(true);
      else if (key === "p") action = search;
      else if (key === "n") action = () => guard(() => create(false));
      else if (key === "o" && desktop) action = choose;
      else if (key === "b") action = () => toggle(!sidebar);
      else if (key === "e" && e.shiftKey) action = () => setVim(!vim);
      if (action) {
        e.preventDefault();
        e.stopPropagation();
        if (!busy) action();
      }
    }
    window.addEventListener("keydown", keys, true);
    return () => window.removeEventListener("keydown", keys, true);
  });

  return (
    <>
      <div className={"workspace" + (sidebar ? " expanded" : "")} inert={busy}>
        {sidebar && (
          <aside>
            <div className="brand">
              <NotebookPen />
              <b>bsnotes</b>
              <span className="spacer" />
              <button aria-label="Hide sidebar" onClick={() => toggle(false)}>
                <PanelLeft />
              </button>
            </div>
            <div className="tools">
              <label>
                <Search />
                <input
                  ref={input}
                  placeholder="Find a note"
                  aria-label="Find a note"
                  value={query}
                  onChange={(e) => filter(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && visible[0]) {
                      e.preventDefault();
                      open(visible[0]);
                    }
                    if (e.key === "Escape") {
                      filter("");
                      focus();
                      if (window.innerWidth <= 740) toggle(false);
                    }
                  }}
                />
                <kbd>{mod}P</kbd>
              </label>
              <button
                className="create"
                title={mod + "N"}
                onClick={() => guard(() => create(false))}
              >
                <Plus /> New note
              </button>
            </div>
            <div className="group">
              <strong>{vault.name || "Vault"}</strong>
              <span>{visible.length}</span>
            </div>
            <nav aria-label="Notes">
              {visible.map((path) => (
                <button
                  key={path}
                  aria-current={path === note?.path ? "page" : undefined}
                  onClick={() => open(path)}
                  title={path}
                >
                  <FileText />
                  <span>
                    {title(path)}
                    {path.includes("/") && (
                      <small>{path.slice(0, path.lastIndexOf("/"))}</small>
                    )}
                  </span>
                </button>
              ))}
              {!visible.length && (
                <p>{query ? "No matches" : "No Markdown files yet"}</p>
              )}
            </nav>
            <div className="folder">
              {desktop ? (
                <button onClick={choose} title={mod + "O"}>
                  <FolderOpen /> Open folder <span className="spacer" />
                  <kbd>{mod}O</kbd>
                </button>
              ) : (
                <span>Browser preview · In memory</span>
              )}
            </div>
          </aside>
        )}
        <main className="paper">
          <header>
            {!sidebar && (
              <button
                aria-label="Show sidebar"
                title={mod + "B"}
                onClick={() => toggle(true)}
              >
                <PanelLeft />
              </button>
            )}
            <span className="crumb">{vault.name}</span>
            <ChevronRight className="crumb" size={14} />
            <b>{note?.path ?? "Choose a note"}</b>
            <span className="spacer" />
            <button
              aria-pressed={vim}
              title={mod + "Shift E"}
              onClick={() => setVim(!vim)}
            >
              Vim
            </button>
            <button
              title={"Note links · " + mod + "Shift L"}
              aria-label="Note links"
              disabled={!note}
              onClick={() => showLinks(true)}
            >
              <Link2 />
            </button>
            <span className="divider" />
            <button
              title="Refresh folder and reload note"
              aria-label="Reload"
              onClick={refresh}
            >
              <RefreshCw />
            </button>
            <button
              title={"Save a copy · " + mod + "Shift S"}
              aria-label="Save a copy"
              disabled={!note}
              onClick={() => create(true)}
            >
              <CopyPlus />
            </button>
            <button
              title={mod + "S"}
              aria-label="Save"
              className="save"
              onClick={save}
              disabled={!dirty}
            >
              <Save />
              <span>Save</span>
            </button>
          </header>
          <div className="body">
            {error && (
              <div role="alert">
                {error}
                <span className="spacer" />
                <button aria-label="Dismiss" onClick={() => warn("")}>
                  <X />
                </button>
              </div>
            )}
            {note ? (
              <Editor
                key={version}
                atEnd={!!note.atEnd}
                initial={note.text}
                vimMode={vim}
                onChange={setText}
                onSave={save}
              />
            ) : (
              <section className="empty">
                <NotebookPen />
                <h1>{vault.name}</h1>
                <p>
                  {paths.length
                    ? "Choose a note from the sidebar."
                    : "Start with a blank Markdown note."}
                </p>
                <button className="create" onClick={() => create(false)}>
                  <Plus />
                  New note
                </button>
              </section>
            )}
          </div>
          <footer>
            <span role="status">
              {!dirty && !busy && <Check size={14} />}
              {busy
                ? "Working…"
                : dirty
                  ? "Unsaved changes"
                  : isDemo
                    ? "Sample · In memory"
                    : "On disk"}
            </span>
            <span className="spacer" />
            {words} words · {characters} characters
          </footer>
        </main>
      </div>
      {links && note && !prompt && (
        <Links
          vault={vault}
          paths={paths}
          current={note.path}
          text={text}
          dismiss={() => showLinks(false)}
          open={open}
        />
      )}
      <dialog ref={dialog} onCancel={() => ask(null)} aria-labelledby="prompt">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <h2 id="prompt">
            {prompt?.kind === "discard"
              ? "Discard unsaved changes?"
              : prompt?.kind === "copy"
                ? "Save a copy"
                : "New note"}
          </h2>
          {prompt?.kind === "discard" ? (
            <p>Changes to {note?.path} will be lost.</p>
          ) : (
            <>
              <input
                aria-label="Note name"
                autoComplete="off"
                placeholder="Name or folder/name"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setInvalid("");
                }}
              />
              <p>
                {invalid ||
                  (isDemo
                    ? "This sample stays in memory."
                    : "Creates a Markdown file in " + vault.name + ".")}
              </p>
            </>
          )}
          <div>
            <button type="button" onClick={() => ask(null)}>
              Cancel
            </button>
            <button className="create">
              {prompt?.kind === "discard"
                ? "Discard"
                : prompt?.kind === "copy"
                  ? "Save copy"
                  : "Create"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
