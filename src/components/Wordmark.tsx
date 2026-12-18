import { Link } from "@tanstack/react-router";

interface WordmarkProps {
  className?: string;
}

export function Wordmark({ className = "" }: WordmarkProps) {
  return (
    <Link
      to="/"
      aria-label="Barberly home"
      className={`inline-flex w-fit items-center font-serif text-[2rem] font-semibold leading-none tracking-[-0.04em] text-foreground ${className}`}
    >
      Barberly
    </Link>
  );
}
