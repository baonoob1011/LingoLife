import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const SHORTCUT_ROWS = [
  { keys: "Ctrl + K", desc: "Open global command palette" },
  { keys: "Ctrl + B", desc: "Collapse or expand sidebar" },
  { keys: "G then O", desc: "Go to Overview" },
  { keys: "G then U", desc: "Go to Users" },
  { keys: "G then R", desc: "Go to Roles & Permissions" },
  { keys: "G then B", desc: "Go to World & Buildings" },
  { keys: "G then A", desc: "Go to Assets & Avatars" },
  { keys: "R", desc: "Refresh all live data" },
  { keys: "?", desc: "Toggle shortcuts help" },
] as const;

export function AdminShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>
            Navigate LifeLingo Admin Portal quickly without leaving the
            keyboard.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 text-xs">
          {SHORTCUT_ROWS.map((row) => (
            <div
              key={row.keys}
              className="flex items-center justify-between rounded-md border border-border bg-muted/30 px-3 py-2"
            >
              <span className="text-foreground">{row.desc}</span>
              <kbd className="rounded border border-border bg-background px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                {row.keys}
              </kbd>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
