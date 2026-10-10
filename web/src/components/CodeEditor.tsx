import { useEffect, useRef } from "react";
import { basicSetup } from "codemirror";
import { python } from "@codemirror/lang-python";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { EditorState, Prec } from "@codemirror/state";
import { tags as t } from "@lezer/highlight";
import { EditorView, keymap } from "@codemirror/view";

const theme = EditorView.theme({
  "&": { backgroundColor: "var(--surface)", color: "var(--ink)" },
  ".cm-content": { fontFamily: "var(--font-mono)", caretColor: "var(--ink)" },
  ".cm-gutters": { backgroundColor: "var(--surface-2)", color: "var(--ink-2)", border: "none" },
  ".cm-activeLine": { backgroundColor: "color-mix(in srgb, var(--signal-soft) 45%, transparent)" },
  ".cm-activeLineGutter": { backgroundColor: "var(--signal-soft)" },
  "&.cm-focused .cm-selectionBackground, .cm-selectionBackground": { backgroundColor: "var(--signal-soft) !important" },
});

// Coloration à partir des jetons du thème : contraste suffisant en clair ET en sombre.
const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.operatorKeyword, t.definitionKeyword, t.moduleKeyword], color: "var(--signal)", fontWeight: "600" },
  { tag: [t.string, t.special(t.string)], color: "var(--ok)" },
  { tag: [t.number, t.bool, t.null, t.atom], color: "var(--ochre)" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "var(--ink-2)", fontStyle: "italic" },
  { tag: [t.function(t.definition(t.variableName)), t.definition(t.className)], color: "var(--grad)", fontWeight: "600" },
  { tag: [t.self, t.special(t.variableName)], color: "var(--grad)" },
  { tag: [t.variableName, t.propertyName, t.operator, t.punctuation, t.bracket], color: "var(--ink)" },
]);

export default function CodeEditor({
  value,
  onChange,
  onRun,
  onSave,
  label,
  readOnly = false,
}: {
  value: string;
  onChange: (v: string) => void;
  onRun: () => void;
  onSave?: () => void;
  label: string;
  readOnly?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const cbs = useRef({ onChange, onRun, onSave });
  cbs.current = { onChange, onRun, onSave };

  useEffect(() => {
    const v = new EditorView({
      parent: host.current!,
      state: EditorState.create({
        doc: value,
        extensions: [
          Prec.highest(
            keymap.of([
              { key: "Shift-Enter", run: () => (cbs.current.onRun(), true) },
              { key: "Mod-Enter", run: () => (cbs.current.onRun(), true) },
              { key: "Mod-s", run: () => (cbs.current.onSave?.(), true) },
            ]),
          ),
          basicSetup,
          python(),
          theme,
          Prec.high(syntaxHighlighting(highlight)),
          EditorState.readOnly.of(readOnly),
          EditorView.contentAttributes.of({ "aria-label": label }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) cbs.current.onChange(u.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = v;
    return () => v.destroy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // valeur remplacée de l'extérieur (réinitialisation) : synchroniser sans boucle
  useEffect(() => {
    const v = view.current;
    if (v && v.state.doc.toString() !== value) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
  }, [value]);

  return <div className="nb-editor" ref={host} />;
}
