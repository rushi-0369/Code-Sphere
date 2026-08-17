import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { YSocketIO } from "y-socket.io/dist/server";
import cors from "cors";
import axios from "axios";

const app = express();
app.use(express.static("public"));

const httpServer = createServer(app);

app.use(
  cors({
    origin: "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type"],
  }),
);

app.use(express.json());

const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

const ySocketIO = new YSocketIO(io);
ySocketIO.initialize();

// app.get("/", (req, res) => {
//   res.json({
//     success: true,
//     message: "Server is running",
//   });
// });

app.get("/health", (req, res) => {
  res.json({
    success: true,
    message: "ok",
  });
});

app.post("/run", async (req, res) => {
  try {
    const { language, version, code, stdin, filename } = req.body;
    console.log("Running:", language, version, filename);

    const response = await axios.post("http://127.0.0.1:2000/api/v2/execute", {
      language,
      version,

      files: [
        {
          name: filename || "main",
          content: code,
        },
      ],

      stdin: stdin || "",
      run_timeout: 3000,
      compile_timeout: 10000,
    });

    console.log("Piston response:", response.data);

    res.json(response.data);
  } catch (error) {
    console.error("Piston error:", error.response?.data || error.message);

    res.status(500).json({
      message:
        error.response?.data?.message || error.message || "Execution failed",
    });
  }
});

httpServer.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});
