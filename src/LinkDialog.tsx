import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, X } from "lucide-react";
import { resolver, scanBacklinks, wikiTargets } from "./links";
import type { Vault } from "./vault";

type Props = {
  vault: Vault;
  paths: string[];
  current: string;
  text: string;
  dismiss: () => void;
  open: (path: string) => void;
};
export function Links({ vault, paths, current, text, dismiss, open }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const resolve = useMemo(() => resolver(paths), [paths]);
  const targets = useMemo(() => wikiTargets(text), [text]);
  const [results, setResults] = useState<Awaited<
    ReturnType<typeof scanBacklinks>
  > | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    const controller = new AbortController();
    const { signal } = controller;
    void scanBacklinks(vault, paths, current, resolve, signal).then(
      (result) => {
        if (!signal.aborted) setResults(result);
      },
      () => {
        if (!signal.aborted) setFailed(true);
      },
    );
    return () => {
      controller.abort();
      node.close();
    };
  }, [vault, paths, current, resolve]);
  const link = (path: string, incoming = false) => (
    <button
      key={path}
      onClick={() => {
        dismiss();
        open(path);
      }}
    >
      {incoming ? <ArrowDownLeft /> : <ArrowUpRight />}
      {path}
    </button>
  );
  return (
    <dialog
      className="links"
      ref={dialog}
      onCancel={dismiss}
      aria-label="Note links"
    >
      <div>
        <h2>{current}</h2>
        <button aria-label="Close links" onClick={dismiss}>
          <X />
        </button>
      </div>
      <h3>Links</h3>
      {!targets.length && <p>No outgoing links</p>}
      {targets.map((target) => {
        const matches = resolve(current, target);
        return (
          <section key={target}>
            {matches.length !== 1 && (
              <p>
                {target} · {matches.length ? "Choose a note" : "Unresolved"}
              </p>
            )}
            {matches.map((path) => link(path))}
          </section>
        );
      })}
      <h3>Backlinks</h3>
      {results ? (
        <>
          {!results.incoming.length && <p>No backlinks found</p>}
          {results.incoming.map((path) => link(path, true))}
          {results.skipped > 0 && (
            <p role="status">Skipped {results.skipped} unreadable notes.</p>
          )}
        </>
      ) : (
        <p role="status">
          {failed ? "Could not read backlinks." : "Checking saved notes…"}
        </p>
      )}
    </dialog>
  );
}
