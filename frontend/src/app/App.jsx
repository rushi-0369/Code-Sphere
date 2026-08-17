import "./App.css";
import { Editor } from "@monaco-editor/react";
import { MonacoBinding } from "y-monaco";
import { useRef, useMemo, useState, useEffect } from "react";
import * as Y from "yjs";
import { SocketIOProvider } from "y-socket.io";
import axios from "axios";
import logo from "/favicon.png";

const LANGUAGE_CONFIG = {
  cpp: {
    label: "C++",
    language: "c++",
    version: "10.2.0",
    filename: "main.cpp",
    defaultCode: `#include <iostream>
using namespace std;

int main() {
    cout << "Hello World";
    return 0;
}`,
  },

  python: {
    label: "Python",
    language: "python",
    version: "3.12.0",
    filename: "main.py",
    defaultCode: `print("Hello World")`,
  },

  java: {
    label: "Java",
    language: "java",
    version: "15.0.2",
    filename: "Main.java",
    defaultCode: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello World");
    }
}`,
  },

  javascript: {
    label: "JavaScript",
    language: "javascript",
    version: "20.11.1",
    filename: "main.js",
    defaultCode: `console.log("Hello World");`,
  },
};

function App() {
  const editorRef = useRef(null);
  const [username, setUsername] = useState(() => {
    return new URLSearchParams(window.location.search).get("username") || "";
  });
  const [users, setUsers] = useState([]);
  const [language, setLanguage] = useState("javascript");
  const [code, setCode] = useState(LANGUAGE_CONFIG["javascript"].defaultCode);
  const [input, setInput] = useState("");
  const [output, setOutput] = useState("");
  const [provider, setProvider] = useState(null);

  const ydoc = useMemo(() => new Y.Doc(), []);
  const yText = useMemo(() => ydoc.getText("monaco"), [ydoc]);
  const yLanguage = useMemo(() => ydoc.getMap("language"), [ydoc]);

  const handleMount = (editor) => {
    editorRef.current = editor;

    const provider = new SocketIOProvider(
      "/",
      "monaco",
      ydoc,
      {
        autoConnect: true,
      },
    );

    setProvider(provider);

    new MonacoBinding(
      yText,
      editor.getModel(),
      new Set([editor]),
      provider.awareness,
    );

    editor.onDidChangeModelContent(() => {
      setCode(editor.getValue());
    });
  };

  const handleJoin = (e) => {
    e.preventDefault();
    setUsername(e.target.username.value);
    window.history.pushState({}, "", "?username=" + e.target.username.value);
  };

  const handleLanguageChange = (lang) => {
    setLanguage(lang);
    yLanguage.set("current", lang);
    const newCode = LANGUAGE_CONFIG[lang].defaultCode;

    setCode(newCode);

    yText.delete(0, yText.length);
    yText.insert(0, newCode);
  };

  const runCode = async () => {
    setOutput("Running...");

    try {
      const config = LANGUAGE_CONFIG[language];

      // Get the ACTUAL code currently inside Monaco
      const currentCode = editorRef.current?.getValue() || "";

      console.log("Code being executed:");
      console.log(currentCode);

      const res = await axios.post("/run", {
        language: config.language,
        version: config.version,
        code: currentCode,
        stdin: input,
        filename: config.filename || "main",
      });

      console.log("Execution response:", res.data);

      const compile = res.data.compile || {};
      const run = res.data.run || {};

      if (compile.stderr) {
        setOutput("Compile Error:\n" + compile.stderr);
      } else if (run.stderr) {
        setOutput(run.stdout ? `${run.stdout}\n\n${run.stderr}` : run.stderr);
      } else {
        setOutput(run.stdout || "No Output");
      }
    } catch (err) {
      console.error("Execution error:", err);

      const errorData = err.response?.data;

      setOutput(errorData?.message || err.message || "Error running code");
    }
  };

  useEffect(() => {
    console.log("Username:", username);
    if (username) {
      const provider = new SocketIOProvider(
        "/",
        "monaco",
        ydoc,
        {
          autoConnect: true,
        },
      );

      provider.awareness.setLocalStateField("user", { username });

      const updateUsers = () => {
        const states = Array.from(provider.awareness.getStates().values());
        setUsers(
          states
            .filter((state) => state.user && state.user.username)
            .map((state) => state.user),
        );
      };

      updateUsers();
      provider.awareness.on("change", updateUsers);

      function handleBeforeUnload() {
        provider.awareness.setLocalStateField("user", null);
      }

      window.addEventListener("beforeunload", handleBeforeUnload);

      return () => {
        provider.awareness.off("change", updateUsers);
        provider.awareness.setLocalStateField("user", null);
        provider.destroy();
        window.removeEventListener("beforeunload", handleBeforeUnload);
      };
    }
  }, [username, ydoc]);
  useEffect(() => {
    const handleLanguageChange = () => {
      const remoteLanguage = yLanguage.get("current");

      if (
        remoteLanguage &&
        remoteLanguage !== language &&
        LANGUAGE_CONFIG[remoteLanguage]
      ) {
        setLanguage(remoteLanguage);
      }
    };

    yLanguage.observe(handleLanguageChange);

    return () => {
      yLanguage.unobserve(handleLanguageChange);
    };
  }, [yLanguage, language]);

  if (!username) {
    return (
      <main className="h-screen w-full bg-gray-950 flex gap-4 p-4 items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <img src={logo} alt="Logo" className="w-32 h-32" />
          <h1 className="text-3xl font-bold text-white">Code Sphere</h1>
        </div>
        <form onSubmit={handleJoin} className="flex flex-col gap-4">
          <input
            type="text"
            placeholder="Enter your username"
            className="p-2 rounded-lg bg-gray-800 text-white"
            name="username"
          />
          <button className="p-2 rounded-lg bg-amber-50 text-gray-950 font-bold">
            Join
          </button>
        </form>
      </main>
    );
  }

  // return (
  //   <main className="h-screen w-full bg-gray-950 flex gap-4 p-4">
  //     <aside className="h-full w-1/4 bg-amber-50 rounded-lg ">
  //       <h2 className="text-2xl font-bold p-4 border-b border-gray-300">
  //         Users
  //       </h2>
  //       <ul className="p-4">
  //         {users.map((user, index) => (
  //           <li key={index} className="p-2 bg-gray-800 text-white rounded mb-2">
  //             {user.username}
  //           </li>
  //         ))}
  //       </ul>
  //     </aside>
  //     <section className="w-3/4 bg-neutral-800 rounded-lg overflow-hidden">
  //       <div className="flex items-center gap-3 p-2">
  //         <select
  //           value={language}
  //           onChange={(e) => handleLanguageChange(e.target.value)}
  //           className="px-2 py-1 rounded-lg bg-gray-700 text-white"
  //         >
  //           {Object.keys(LANGUAGE_CONFIG).map((lang) => (
  //             <option key={lang} value={lang}>
  //               {LANGUAGE_CONFIG[lang].label}
  //             </option>
  //           ))}
  //         </select>
  //         <button
  //           onClick={runCode}
  //           className="px-4 py-2 bg-amber-500 text-white rounded-lg"
  //         >
  //           Run Code
  //         </button>
  //       </div>
  //         <Editor
  //           height="100%"
  //           language={language}
  //           value={code}
  //           theme="vs-dark"
  //           onMount={handleMount}
  //         />

  //       <textarea
  //         placeholder="Enter input"
  //         value={input}
  //         onChange={(e) => setInput(e.target.value)}
  //         className="p-2 rounded-lg bg-gray-800 text-white placeholder:text-gray-500"
  //         style={{ width: "100%", height: "30vh" }}
  //       />
  //       <div className="p-2 rounded-lg bg-gray-800 text-white placeholder:text-gray-500">
  //         Output:
  //         <pre>{output}</pre>
  //       </div>
  //     </section>
  //   </main>
  // );
  return (
    <main className="h-screen w-full flex bg-gray-900 text-white">
      <aside className="w-1/4 bg-gray-800 p-4">
        <div className="flex items-center gap-2 mb-4">
          <img src={logo} alt="Logo" className="w-10 h-10" />
          <h1 className="text-2xl font-bold">Code Sphere</h1>
        </div>

        <div className="mb-4">
          <p className="text-gray-400">Logged in as:</p>
          <p className="font-semibold">{username}</p>
        </div>

        <hr className="border-gray-700 mb-4" />
        <h2 className="text-xl font-bold mb-4">Users</h2>

        {users.length === 0 ? (
          <p className="text-gray-400">No users connected</p>
        ) : (
          <ul>
            {users.map((user, index) => (
              <li key={index} className="p-2 mb-2 bg-gray-700 rounded">
                {user.username}
              </li>
            ))}
          </ul>
        )}
      </aside>

      <section className="w-3/4 flex flex-col gap-3 p-4">
        <div className="flex gap-3 items-center">
          <select
            value={language}
            onChange={(e) => handleLanguageChange(e.target.value)}
            className="px-3 py-1 rounded-lg bg-gray-700 text-white"
          >
            {Object.keys(LANGUAGE_CONFIG).map((lang) => (
              <option key={lang} value={lang}>
                {LANGUAGE_CONFIG[lang].label}
              </option>
            ))}
          </select>

          <button
            onClick={runCode}
            className="bg-green-600 px-4 py-1 rounded-lg hover:bg-green-700"
          >
            Run Code ▶
          </button>
        </div>

        <Editor
          height="100%"
          language={language}
          value={code}
          theme="vs-dark"
          onMount={handleMount}
        />

        <textarea
          placeholder="Enter input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          className="p-2 rounded-lg bg-gray-800 text-white placeholder:text-gray-500"
          style={{ width: "100%", height: "20vh" }}
        />

        <div className="p-3 rounded-lg bg-black text-green-400 h-40 overflow-auto">
          <p className="mb-2 text-white">Output:</p>
          <pre>{output}</pre>
        </div>
      </section>
    </main>
  );
}

export default App;
