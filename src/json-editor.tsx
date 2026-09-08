import CodeMirror, { minimalSetup } from '@uiw/react-codemirror';
import { EditorView } from '@codemirror/view';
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
  '.cm-activeLine': {
    backgroundColor: 'transparent',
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

// `basicSetup` would drag in autocompletion, search and lint — none of which the
// CodeMirror 5 setup this replaces had, and together the bulk of the bundle.
const extensions = [
  minimalSetup(),
  json(),
  syntaxHighlighting(highlightStyle),
  bracketMatching(),
  indentOnInput(),
];

export default function JsonEditor({
  className,
  value,
  placeholder,
  onChange,
}: {
  className?: string;
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
}) {
  return (
    <CodeMirror
      className={`apv-json-editor ${className ?? ''}`}
      value={value}
      placeholder={placeholder}
      theme={theme}
      extensions={extensions}
      basicSetup={false}
      onChange={onChange}
    />
  );
}
