import { defineConfig } from "vite";

export default defineConfig(({ command, mode }) => {
  const local = command === "serve" && mode === "personal";
  return {
    base: command === "build" ? "/ktv-dai-dao-thoat-3d/" : "/",
    define: { __LOCAL__: JSON.stringify(local) },
    server: { host: "127.0.0.1" },
  };
});
