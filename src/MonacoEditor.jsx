import { useEffect, useRef } from "react";

// This module is loaded with React.lazy, so monaco-editor stays out of the main bundle.
// Workers are only created for the languages we ship highlighting for; plain
// monarch tokenizers (python, java, cpp) run on the main thread.

let envReady = false;
function ensureEnvironment() {
  if (envReady || typeof window === "undefined") return;
  envReady = true;
  import("monaco-editor/editor/editor.worker?worker").then(({ default: EditorWorker }) => {
    import("monaco-editor/language/json/json.worker?worker").then(({ default: JsonWorker }) => {
      import("monaco-editor/language/css/css.worker?worker").then(({ default: CssWorker }) => {
        import("monaco-editor/language/html/html.worker?worker").then(({ default: HtmlWorker }) => {
          import("monaco-editor/language/typescript/ts.worker?worker").then(({ default: TsWorker }) => {
            self.MonacoEnvironment = {
              getWorker(_workerId, label) {
                if (label === "json") return new JsonWorker();
                if (label === "css" || label === "scss" || label === "less") return new CssWorker();
                if (label === "html" || label === "handlebars" || label === "razor") return new HtmlWorker();
                if (label === "typescript" || label === "javascript") return new TsWorker();
                return new EditorWorker();
              },
            };
          });
        });
      });
    });
  });
}

export default function MonacoEditor({ value, language, onChange }) {
  const hostRef = useRef(null);
  const editorRef = useRef(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    let cancelled = false;
    let editor = null;
    ensureEnvironment();
    (async () => {
      // editor.api + only the languages we offer — keeps the lazy chunk small.
      const [monaco] = await Promise.all([
        import("monaco-editor/editor/editor.api"),
        import("monaco-editor/languages/definitions/python/register.js"),
        import("monaco-editor/languages/definitions/javascript/register.js"),
        import("monaco-editor/languages/definitions/cpp/register.js"),
        import("monaco-editor/languages/definitions/java/register.js"),
      ]);
      if (cancelled || !hostRef.current) return;
      editor = monaco.editor.create(hostRef.current, {
        value,
        language,
        theme: "vs",
        minimap: { enabled: false },
        fontSize: 14,
        lineNumbers: "on",
        scrollBeyondLastLine: false,
        automaticLayout: true,
        tabSize: 4,
        insertSpaces: true,
        padding: { top: 10 },
        renderLineHighlight: "none",
        overviewRulerLanes: 0,
        hideCursorInOverviewRuler: true,
        scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
      });
      editor.onDidChangeModelContent(() => onChangeRef.current(editor.getValue()));
      editorRef.current = editor;
      if (import.meta.env.DEV) window.__tcEditor = editor;
    })();
    return () => {
      cancelled = true;
      editor?.dispose();
      editorRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={hostRef} className="monaco-host" style={{ minHeight: 320, border: "1px solid var(--line, #d8d9e6)", borderRadius: 10, overflow: "hidden" }} />;
}
