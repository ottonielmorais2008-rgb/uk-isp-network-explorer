import { useEffect, useState } from "react";
import { ispById, type Isp } from "./isps";

export type Route =
  | { page: "home" }
  | { page: "isp"; isp: Isp }
  | { page: "compare" }
  | { page: "about" }
  | { page: "not-found" };

export function parseHash(hash: string): Route {
  const path = hash.replace(/^#/, "").replace(/\/+$/, "");
  if (path === "" || path === "/") return { page: "home" };
  if (path === "/compare") return { page: "compare" };
  if (path === "/about") return { page: "about" };
  const match = /^\/isp\/([a-z0-9-]+)$/.exec(path);
  if (match) {
    const isp = ispById(match[1]);
    if (isp) return { page: "isp", isp };
  }
  return { page: "not-found" };
}

export const hrefFor = {
  home: "#/",
  compare: "#/compare",
  about: "#/about",
  isp: (isp: Isp) => `#/isp/${isp.id}`,
};

export function useRoute(): Route {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return parseHash(hash);
}

export function routeKey(route: Route): string {
  return route.page === "isp" ? `isp:${route.isp.id}` : route.page;
}
