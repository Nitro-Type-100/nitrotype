import { Filter, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

interface FilterActionsProps {
  filtersLabel: string;
  createEventLabel: string;
  onCreateEvent?: () => void;
}

export function FilterActions({
  filtersLabel,
  createEventLabel,
  onCreateEvent,
}: FilterActionsProps) {
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        className="h-9 px-3 font-mono text-xs"
      >
        <Filter className="h-3.5 w-3.5 mr-2" />
        {filtersLabel}
      </Button>
      <Button
        size="sm"
        className="h-9 px-3 font-mono text-xs gap-2"
        onClick={onCreateEvent}
      >
        <Plus className="h-3.5 w-3.5" />
        {createEventLabel}
      </Button>
    </div>
  );
}
