import { useState } from "react";
import { Check, Sparkles, Tags, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";

const ADAPTED_TAG = "adaptada";

export function TagFilter({ value, onChange, existingTags }: {
  value: string[];
  onChange: (tags: string[]) => void;
  existingTags: string[];
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const options = [...new Set([...existingTags, ...value])].sort((a, b) => a.localeCompare(b, "pt-BR"));
  const adaptedActive = value.includes(ADAPTED_TAG);
  const otherSelected = value.filter((t) => t !== ADAPTED_TAG);
  const toggle = (tag: string) => onChange(value.includes(tag) ? value.filter((t) => t !== tag) : [...value, tag]);

  return (
    <div className="min-w-0 space-y-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <Popover open={open} onOpenChange={(next) => { setOpen(next); if (!next) setSearch(""); }}>
          <PopoverTrigger asChild>
            <Button type="button" variant="outline" size="sm" className="h-9">
              <Tags className="h-4 w-4" />
              <span>Filtrar tags{value.length > 0 ? ` (${value.length})` : ""}</span>
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)] p-0">
            <Command>
              <CommandInput aria-label="Buscar tag para filtrar" placeholder="Buscar tag…" value={search} onValueChange={setSearch} />
              <CommandList className="max-h-56">
                <CommandEmpty>Nenhuma tag encontrada.</CommandEmpty>
                <CommandGroup>
                  {options.map((tag) => (
                    <CommandItem key={tag} value={tag} onSelect={() => toggle(tag)} aria-label={`Filtrar por tag ${tag}`}>
                      <Check className={value.includes(tag) ? "opacity-100" : "opacity-0"} />
                      <span className="min-w-0 break-all">#{tag}</span>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        <Button
          type="button"
          size="sm"
          variant={adaptedActive ? "default" : "outline"}
          className="h-9"
          aria-pressed={adaptedActive}
          onClick={() => toggle(ADAPTED_TAG)}
        >
          <Sparkles className="h-3.5 w-3.5" /> Adaptada
        </Button>
        {value.length > 0 && (
          <Button type="button" variant="ghost" size="sm" className="h-9 text-xs text-muted-foreground" onClick={() => onChange([])}>
            Limpar filtros
          </Button>
        )}
      </div>
      {otherSelected.length > 0 && (
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          {otherSelected.map((tag) => (
            <span key={tag} className="flex max-w-full min-w-0 items-center gap-1 rounded bg-highlight px-2 py-0.5 text-xs">
              <span className="min-w-0 break-all">#{tag}</span>
              <Button type="button" variant="ghost" size="icon" className="h-5 w-5 shrink-0" aria-label={`Remover filtro ${tag}`} onClick={() => toggle(tag)}>
                <X className="h-3 w-3" />
              </Button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}