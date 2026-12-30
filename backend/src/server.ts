import dotenv from "dotenv";
dotenv.config();
import http from "http";
import app from "./app";
import { config } from "./app/config/config";
import connectDB from "./app/config/db";
import { startCustomerEmailJobs } from "./app/jobs/customerEmails.job";

const server = http.createServer(app);

server.listen(config.port, async () => {
  console.log(`Server running on port ${config.port}`);
});
// 4) DATABASE CONNECTION
connectDB()
  .then(() => {
    // Automatic customer emails: delivery reminders and the thank-you.
    startCustomerEmailJobs();
  })
  .catch((error) => {
    console.error("Database connection failed:", error);
  });

process.on("unhandledRejection", (err: Error) => {
  console.log("Unhandled Rejection:", err);
  server.close(() => {
    process.exit(1);
  });
});

process.on("SIGTERM", () => {
  console.log("SIGTERM received. Shutting down gracefully");
  server.close(() => {
    console.log("Process terminated");
  });
});

// Production keep-alive: Hostinger's lsnode exits the process after 300s
// without a request ("lsnode: no request in 300 seconds, exit."), and the
// first request during the restart window is refused — the admin then shows
// a failed save for a payload that was never delivered (observed 2026-12-29).
// Ping our own /healthz every 4 minutes so the app never idles out. The
// frontend keeps itself alive the same way (frontend/instrumentation.ts).
if (config.env === "production") {
  const globals = globalThis as typeof globalThis & { __ymaKeepAlive?: boolean };
  if (!globals.__ymaKeepAlive) {
    globals.__ymaKeepAlive = true;
    const baseUrl = (
      process.env.PUBLIC_API_URL || "https://api.ymabouncycastles.uk"
    ).replace(/\/+$/, "");
    const intervalMs = 4 * 60 * 1000;
    console.log(`[keep-alive] GET ${baseUrl}/healthz every ${intervalMs / 1000}s`);
    const loop = () => {
      setTimeout(async () => {
        try {
          // Cache-buster so no proxy can answer from cache — only a request
          // reaching this process resets lsnode's idle counter.
          await fetch(`${baseUrl}/healthz?t=${Date.now()}`, {
            cache: "no-store",
            signal: AbortSignal.timeout(10_000),
          });
        } catch {
          // The process is up (this code is running); retry in 4 min.
        }
        loop();
      }, intervalMs);
    };
    loop();
  }
}
