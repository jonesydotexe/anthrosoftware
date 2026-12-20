"use strict";
// Only the fixed launcher and Python modules shipped by the Pages build execute.
// Form values cross the Python boundary as function arguments, never source.
const base = new URL("pyodide-0.29.3/", self.location.href).href;
async function boot() {
  importScripts(base + "pyodide.js");
  const [python, response] = await Promise.all([
    loadPyodide({indexURL:base, fullStdLib:false}),
    fetch("engines.json")
  ]);
  if (!response.ok) throw Error("Engine bundle unavailable");
  const files = await response.json();
  for (const path of ["/portfolio","/portfolio/core","/portfolio/tools"]) python.FS.mkdir(path);
  for (const [name, source] of Object.entries(files)) {
    if (!/^(anthro|core\/taxonomy\.json|tools\/[a-z_]+\.py)$/.test(name)) throw Error("Unexpected file");
    python.FS.writeFile("/portfolio/" + name, source);
  }
  const invoke = python.runPython(`
import io, runpy
launcher = runpy.run_path("/portfolio/anthro")

def invoke(app, operation, record):
    handler = launcher["COMMANDS"].get(app)
    if handler is None:
        raise ValueError("Unknown application")
    source = io.BytesIO(record.encode("utf8") + b"\\n")
    output, errors = io.BytesIO(), io.StringIO()
    code = launcher["check"](["inputs", app, operation], source, output, errors, handler)
    if code:
        raise ValueError(errors.getvalue())
    return output.getvalue().decode("utf8")

invoke
`);
  self.onmessage = ({data}) => {
    try {
      const result = JSON.parse(invoke(data.app, data.operation, data.record));
      self.postMessage({result});
    } catch {
      self.postMessage({error:"Engine rejected the input. Check the operation and fields."});
    }
  };
  self.postMessage({ready:true});
}
boot().catch(error => self.postMessage({error:"Could not start Python. " + error.message}));
