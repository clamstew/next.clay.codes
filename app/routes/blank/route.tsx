import { useEffect } from "react";
import { useNavigate } from "@remix-run/react";
import type { MetaFunction } from "@netlify/remix-runtime";

export const meta: MetaFunction = () => {
  return [
    { title: "clay.codes / about:blank" },
    {
      name: "description",
      content: "If about:blank had a darkmode.",
    },
    { name: "robots", content: "noindex" },
  ];
};

export default function BlankPage() {
  const navigate = useNavigate();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" ||
        event.key === "Enter" ||
        event.key === " "
      ) {
        event.preventDefault();
        navigate("/");
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [navigate]);

  const exit = () => navigate("/");

  return (
    <div
      className="bg-black w-full h-full absolute top-0 left-0 bottom-0 right-0 cursor-pointer"
      onClick={exit}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") exit();
      }}
      role="button"
      tabIndex={0}
      aria-label="Exit blank mode — click or press Escape to return"
    >
      <span className="absolute right-4 bottom-3 text-[#3a3a3a] font-mono text-xs hover:text-[#5a5a5a]">
        /blank · click or press Esc to return
      </span>
    </div>
  );
}
