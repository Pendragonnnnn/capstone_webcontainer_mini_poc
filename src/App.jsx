import { useEffect, useRef, useState } from "react";
import { WebContainer } from "@webcontainer/api";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";

const INITIAL_INDEX_JS = `import express from 'express';
const app = express();
const port = 3111;

app.get('/', (req, res) => {
  res.send('Welcome to a WebContainers app! 🥳');
});

app.listen(port, () => {
  console.log(\`App is live at http://localhost:\${port}\`);
});`;

const INITIAL_FILES = {
  "index.js": {
    file: { contents: INITIAL_INDEX_JS },
  },
  "package.json": {
    file: {
      contents: JSON.stringify(
        {
          name: "example-app",
          type: "module",
          dependencies: { express: "latest", nodemon: "latest" },
          scripts: {
            dev: "nodemon --watch './' --delay 0.5 index.js",
          },
        },
        null,
        2
      ),
    },
  },
};

let bootPromise = null;
function getWebContainer() {
  if (!bootPromise) {
    bootPromise = WebContainer.boot();
  }
  return bootPromise;
}

export default function App() {
  const [code, setCode] = useState(INITIAL_FILES["index.js"].file.contents);
  const [previewUrl, setPreviewUrl] = useState("");
  const [status, setStatus] = useState("Booting…");
  const [reloadKey, setReloadKey] = useState(0);

  const webcontainerRef = useRef(null);
  const terminalElRef = useRef(null);
  const iframeRef = useRef(null);
  const writeQueueRef = useRef(Promise.resolve());
  const writeTimerRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    let terminal = null;
    let shellProcess = null;
    let installProcess = null;
    let resizeObserver = null;
    let serverReadyUnsub = null;

    async function startShell(webcontainer) {
      const containerEl = terminalElRef.current;
      if (!containerEl || cancelled) return;

      containerEl.textContent = "";
      terminal = new Terminal({ convertEol: true });
      const fitAddon = new FitAddon();
      terminal.loadAddon(fitAddon);
      terminal.open(containerEl);
      fitAddon.fit();

      shellProcess = await webcontainer.spawn("jsh", {
        terminal: { cols: terminal.cols, rows: terminal.rows },
      });

      if (cancelled) {
        shellProcess.kill();
        return;
      }

      shellProcess.output
        .pipeTo(
          new WritableStream({
            write(data) {
              if (!cancelled) terminal?.write(data);
            },
          })
        )
        .catch(() => {});

      const inputWriter = shellProcess.input.getWriter();
      terminal.onData((data) => {
        inputWriter.write(data).catch(() => {});
      });

      resizeObserver = new ResizeObserver(() => {
        if (cancelled || !terminal || !shellProcess) return;
        fitAddon.fit();
        shellProcess.resize({ cols: terminal.cols, rows: terminal.rows });
      });
      resizeObserver.observe(containerEl);
    }

    async function start() {
      setStatus("Booting…");
      const webcontainer = await getWebContainer();
      if (cancelled) return;
      webcontainerRef.current = webcontainer;

      serverReadyUnsub = webcontainer.on("server-ready", (_port, url) => {
        if (cancelled) return;
        setPreviewUrl((prevUrl) => {
          if (prevUrl === url && iframeRef.current?.contentWindow) {
            try {
              iframeRef.current.contentWindow.location.reload();
              return prevUrl;
            } catch {
              // Fallback to key bump if cross-origin restricts location.reload()
            }
          }
          setReloadKey((k) => k + 1);
          return url;
        });
        setStatus("Running");
      });

      await webcontainer.mount(INITIAL_FILES);
      if (cancelled) return;

      await startShell(webcontainer);
      if (cancelled) return;

      setStatus("Installing dependencies…");
      installProcess = await webcontainer.spawn("npm", ["install"]);
      const exitCode = await installProcess.exit;
      if (cancelled) return;

      if (exitCode !== 0) {
        setStatus("Installation failed");
        throw new Error(`npm install exited with code ${exitCode}`);
      }

      setStatus("Ready.");
    }

    start().catch((err) => {
      if (!cancelled) {
        console.error(err);
        setStatus("Error starting workspace");
      }
    });

    return () => {
      cancelled = true;
      clearTimeout(writeTimerRef.current);
      resizeObserver?.disconnect();
      serverReadyUnsub?.();
      installProcess?.kill();
      shellProcess?.kill();
      terminal?.dispose();
    };
  }, []);

  function queueFileWrite(nextContent) {
    writeQueueRef.current = writeQueueRef.current
      .then(async () => {
        const wc = webcontainerRef.current;
        if (!wc) return;
        await wc.fs.writeFile("/index.js", nextContent);
      })
      .catch((err) => {
        console.error("Failed to write /index.js:", err);
      });
  }

  function handleChange(event) {
    const content = event.target.value;
    setCode(content);

    clearTimeout(writeTimerRef.current);
    writeTimerRef.current = setTimeout(() => {
      queueFileWrite(content);
    }, 150);
  }

  return (
    <div className="app">
      <div className="container">
        <div className="editor">
          <textarea value={code} onChange={handleChange} spellCheck={false} />
        </div>
        <div className="preview">
          {previewUrl ? (
            <iframe
              ref={iframeRef}
              key={reloadKey}
              src={previewUrl}
              title="Preview"
            />
          ) : (
            <p>{status}</p>
          )}
        </div>
      </div>
      <div className="terminal" ref={terminalElRef} />
    </div>
  );
}