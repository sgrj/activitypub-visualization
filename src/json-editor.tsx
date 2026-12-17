import { useEffect, useRef } from 'react';

import { EditorState } from '@codemirror/state';
import {
  EditorView,
  drawSelection,
  highlightSpecialChars,
  keymap,
  placeholder as placeholderExtension,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { json } from '@codemirror/lang-json';
import {
  HighlightStyle,
  bracketMatching,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language';
import { tags } from '@lezer/highlight';

import './codemirror.css';

// Colors come from CSS custom properties so that light/dark can keep being driven by
// Tailwind's class-based `.dark` ancestor. See codemirror.css.
const theme = EditorView.theme({
  '&': {
    height: '100%',
    color: 'var(--apv-cm-fg)',
    backgroundColor: 'var(--apv-cm-bg)',
  },
  '&.cm-focused': {
    outline: 'none',
  },
  '.cm-scroller': {
    fontFamily:
      "Consolas, Menlo, Monaco, 'Lucida Console', 'Liberation Mono', 'DejaVu Sans Mono', 'Bitstream Vera Sans Mono', 'Courier New', monospace, serif",
  },
  '.cm-content': {
    caretColor: 'var(--apv-cm-cursor)',
  },
  '.cm-cursor, .cm-dropCursor': {
    borderLeftColor: 'var(--apv-cm-cursor)',
  },
  '.cm-selectionBackground, .cm-content ::selection': {
    backgroundColor: 'var(--apv-cm-selection)',
  },
  '&.cm-focused .cm-selectionBackground': {
    backgroundColor: 'var(--apv-cm-selection)',
  },
  '.cm-placeholder': {
    fontStyle: 'italic',
    color: 'var(--apv-cm-placeholder)',
  },
});

const highlightStyle = HighlightStyle.define([
  { tag: tags.propertyName, color: 'var(--apv-cm-property)' },
  { tag: tags.string, color: 'var(--apv-cm-string)' },
  { tag: tags.number, color: 'var(--apv-cm-number)' },
  { tag: [tags.bool, tags.null], color: 'var(--apv-cm-atom)' },
  { tag: [tags.separator, tags.brace, tags.squareBracket], color: 'var(--apv-cm-punctuation)' },
]);

// Assembled by hand rather than taken from @codemirror/basic-setup or
// @uiw/react-codemirror, both of which pull in autocompletion, search and lint
// unconditionally. None of those are used here, and together they are most of
// the bundle.
const extensions = [
  highlightSpecialChars(),
  history(),
  drawSelection(),
  keymap.of([...defaultKeymap, ...historyKeymap]),
  json(),
  syntaxHighlighting(highlightStyle),
  bracketMatching(),
  indentOnInput(),
  theme,
];

// CodeMirror injects its theme as a <style> element. Under a CSP with a style-src nonce that
// element is blocked unless it carries the nonce. An explicit prop wins; otherwise fall back to
// the `<meta name="style-nonce">` tag that Mastodon renders.
function resolveNonce(nonce?: string): string | undefined {
  if (nonce) return nonce;
  if (typeof document === 'undefined') return undefined;
  return document.querySelector<HTMLMetaElement>('meta[name=style-nonce]')?.content || undefined;
}

export default function JsonEditor({
  className,
  value,
  placeholder,
  nonce,
  onChange,
}: {
  className?: string;
  value: string;
  placeholder?: string;
  nonce?: string;
  onChange: (value: string) => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView>(null);

  // Kept in a ref so that changing the handler does not tear down the editor.
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    const resolvedNonce = resolveNonce(nonce);
    const editorView = new EditorView({
      state: EditorState.create({
        doc: value,
        extensions: [
          ...extensions,
          placeholderExtension(placeholder ?? ''),
          ...(resolvedNonce ? [EditorView.cspNonce.of(resolvedNonce)] : []),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              onChangeRef.current(update.state.doc.toString());
            }
          }),
        ],
      }),
      parent: host.current,
    });
    view.current = editorView;

    return () => {
      editorView.destroy();
      view.current = null;
    };
    // Deliberately empty: the editor is created once and then driven by
    // dispatch. `value` seeds the initial document; the effect below keeps it
    // in sync, and `onChange` is read through a ref.
  }, []);

  // Keep the document in sync when the parent drives the value, without
  // clobbering the selection on edits that originated here.
  useEffect(() => {
    const editorView = view.current;
    if (editorView && value !== editorView.state.doc.toString()) {
      editorView.dispatch({
        changes: { from: 0, to: editorView.state.doc.length, insert: value },
      });
    }
  }, [value]);

  return <div ref={host} className={`apv-json-editor ${className ?? ''}`} />;
}
