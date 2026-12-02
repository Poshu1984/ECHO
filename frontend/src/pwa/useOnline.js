import { useEffect, useState } from "react";
import { readOnline } from "./net.js";

export function useOnline() {
  const [online, setOnline] = useState(readOnline);
  useEffect(() => {
    const sync = () => setOnline(readOnline());
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  return online;
}
