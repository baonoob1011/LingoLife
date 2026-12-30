import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const SHORTCUT_ROWS = [
  { keys: "Ctrl + K", desc: "Mở bảng tìm kiếm nhanh" },
  { keys: "Ctrl + B", desc: "Thu gọn hoặc mở rộng thanh bên" },
  { keys: "G rồi O", desc: "Đi tới Tổng quan" },
  { keys: "G rồi U", desc: "Đi tới Người dùng" },
  { keys: "G rồi R", desc: "Đi tới Vai trò & Quyền hạn" },
  { keys: "G rồi B", desc: "Đi tới Thế giới & Tòa nhà" },
  { keys: "G rồi A", desc: "Đi tới Tài nguyên & Nhân vật" },
  { keys: "R", desc: "Làm mới toàn bộ dữ liệu" },
  { keys: "?", desc: "Bật / tắt hướng dẫn phím tắt" },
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
          <DialogTitle>Phím tắt điều hướng</DialogTitle>
          <DialogDescription>
            Thao tác nhanh trên Cổng Quản Trị LifeLingo bằng bàn phím.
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
