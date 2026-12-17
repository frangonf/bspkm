import { useLayoutEffect, useRef } from "react";
import {
  EditorView,
  Decoration,
  keymap,
  ViewPlugin,
  type ViewUpdate,
} from "@codemirror/view";
import { EditorState, Compartment } from "@codemirror/state";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { markdown } from "@codemirror/lang-markdown";
import { searchKeymap } from "@codemirror/search";
import {
  syntaxHighlighting,
  defaultHighlightStyle,
} from "@codemirror/language";
import { vim, Vim } from "@replit/codemirror-vim";
import { lineClass } from "./markdown";

const saves = new WeakMap<EditorView, () => void>();
Vim.defineEx("write", "w", (cm) => saves.get(cm.cm6)?.());

function decorate(view: EditorView) {
  const marks = [];
  for (const { from, to } of view.visibleRanges) {
    let pos = from;
    while (pos <= to) {
      const line = view.state.doc.lineAt(pos);
      const kind = lineClass(line.text);
      if (kind)
        marks.push(
          Decoration.line({ class: "prose-" + kind }).range(line.from),
        );
      pos = line.to + 1;
    }
  }
  return Decoration.set(marks, true);
}
const lines = ViewPlugin.fromClass(
  class {
    decorations;
    constructor(view: EditorView) {
      this.decorations = decorate(view);
    }
    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged)
        this.decorations = decorate(update.view);
    }
  },
  { decorations: (plugin) => plugin.decorations },
);

type Props = {
  initial: string;
  atEnd: boolean;
  vimMode: boolean;
  onChange: (text: string) => void;
  onSave: () => void;
};
export function Editor({ initial, atEnd, vimMode, onChange, onSave }: Props) {
  const node = useRef<HTMLDivElement>(null);
  const current = useRef<EditorView | null>(null);
  const keys = useRef(new Compartment());
  const change = useRef(onChange);
  const save = useRef(onSave);
  const startingText = useRef(initial);
  const cursorAtEnd = useRef(atEnd);
  useLayoutEffect(() => {
    change.current = onChange;
    save.current = onSave;
  }, [onChange, onSave]);
  useLayoutEffect(() => {
    const view = new EditorView({
      parent: node.current!,
      state: EditorState.create({
        doc: startingText.current,
        selection: {
          anchor: cursorAtEnd.current ? startingText.current.length : 0,
        },
        extensions: [
          keys.current.of([]),
          history(),
          markdown(),
          lines,
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({
            "aria-label": "Markdown editor",
            spellcheck: "true",
          }),
          syntaxHighlighting(defaultHighlightStyle),
          keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap]),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) change.current(u.state.doc.toString());
          }),
        ],
      }),
    });
    saves.set(view, () => save.current());
    current.current = view;
    view.focus();
    return () => {
      current.current = null;
      saves.delete(view);
      view.destroy();
    };
  }, []);
  useLayoutEffect(() => {
    current.current?.dispatch({
      effects: keys.current.reconfigure(vimMode ? vim({ status: true }) : []),
    });
    current.current?.focus();
  }, [vimMode]);
  return <div className="editor" ref={node} />;
}
