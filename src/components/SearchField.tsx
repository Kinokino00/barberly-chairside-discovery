import { Search } from "lucide-react";

interface SearchFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  variant?: "nav" | "hero";
  onEnter?: () => void;
}

export function SearchField({
  id,
  value,
  onChange,
  placeholder,
  variant = "nav",
  onEnter,
}: SearchFieldProps) {
  const isHero = variant === "hero";

  return (
    <div className="relative w-full">
      <label htmlFor={id} className="sr-only">
        {placeholder}
      </label>
      <Search
        aria-hidden="true"
        className={`pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-muted-foreground ${isHero ? "size-5" : "size-4"}`}
      />
      <input
        id={id}
        type="text"
        role="searchbox"
        enterKeyHint="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            onEnter?.();
          }
        }}
        placeholder={placeholder}
        autoComplete="off"
        suppressHydrationWarning
        className={`w-full rounded-full border border-border bg-card text-foreground outline-hidden transition-all placeholder:text-muted-foreground focus:border-ring focus:ring-3 focus:ring-ring/10 ${isHero ? "h-16 pl-13 pr-6 text-base shadow-card" : "h-11 pl-11 pr-4 text-sm"}`}
      />
    </div>
  );
}
