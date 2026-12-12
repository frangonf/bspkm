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
import { vim } from "@replit/codemirror-vim";
import { lineClass } from "./markdown";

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
  vimMode: boolean;
  onChange: (text: string) => void;
};
export function Editor({ initial, vimMode, onChange }: Props) {
  const node = useRef<HTMLDivElement>(null);
  const current = useRef<EditorView | null>(null);
  const keys = useRef(new Compartment());
  const change = useRef(onChange);
  const startingText = useRef(initial);
  useLayoutEffect(() => {
    change.current = onChange;
  }, [onChange]);
  useLayoutEffect(() => {
    const view = new EditorView({
      parent: node.current!,
      state: EditorState.create({
        doc: startingText.current,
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
    current.current = view;
    view.focus();
    return () => {
      current.current = null;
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
