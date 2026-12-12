import { useState } from "react";
import { NotebookPen, Check, Copy } from "lucide-react";
import { Editor } from "./Editor";
import { counts } from "./markdown";

const start =
  "# Scratchpad\n\nWrite something worth keeping. This draft lives in memory until you close the window.\n\n## Today\n\n- ";
export function App() {
  const [text, setText] = useState(start);
  const [vim, setVim] = useState(false);
  const [copied, status] = useState("");
  const { words, characters } = counts(text);
  return (
    <main className="paper">
      <header>
        <NotebookPen size={19} />
        <b>bsnotes</b>
        <span className="divider" />
        Scratchpad
        <span className="spacer" />
        <button aria-pressed={vim} onClick={() => setVim(!vim)}>
          Vim
        </button>
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              status("Copied");
            } catch {
              status("Select and copy the text manually");
            }
          }}
        >
          {copied === "Copied" ? <Check /> : <Copy />} Copy
        </button>
      </header>
      <Editor
        initial={start}
        vimMode={vim}
        onChange={(value) => {
          status("");
          setText(value);
        }}
      />
      <footer>
        <span role="status">{copied || "In memory"}</span>
        <span className="spacer" />
        {words} words · {characters} characters
      </footer>
    </main>
  );
}
