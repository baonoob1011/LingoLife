import { DoorOpen, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import type { BuildingDto } from "@/features/world";
import {
  formatBuildingTypeLabel,
  type DistrictMeta,
} from "../../config/districtMeta";

export function BuildingInspectorSheet({
  building,
  districtMeta,
  onClose,
}: {
  building: BuildingDto | null;
  districtMeta: DistrictMeta | undefined;
  onClose: () => void;
}) {
  return (
    <Sheet
      open={building !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
        {building && (
          <>
            <SheetHeader className="border-b border-border pb-4">
              <div className="flex items-center gap-2">
                <Badge variant="outline" className="text-[11px]">
                  {formatBuildingTypeLabel(building.buildingTypeCode)}
                </Badge>
                <Badge variant="secondary" className="font-mono text-[10px]">
                  {building.worldCode}
                </Badge>
              </div>
              <SheetTitle className="mt-1 text-base">
                {building.displayName}
              </SheetTitle>
              <SheetDescription className="font-mono text-xs">
                {building.code}
              </SheetDescription>
            </SheetHeader>

            <div className="flex flex-col gap-5 px-4 pb-6">
              <div className="flex flex-col gap-2">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <MapPin
                    className="size-3.5 text-primary"
                    aria-hidden="true"
                  />
                  Tọa độ không gian &amp; diện tích
                </h4>
                <div className="grid grid-cols-2 gap-2 rounded-md border border-border bg-muted/35 p-3 text-xs">
                  <div>
                    <span className="text-muted-foreground">Khu vực</span>
                    <p className="font-medium text-foreground">
                      {districtMeta?.label ?? building.zoneCode}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Mã khu vực</span>
                    <p className="font-mono text-foreground">
                      {building.zoneCode}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">
                      Vị trí (X, Y, Z)
                    </span>
                    <p className="font-mono tabular-nums text-foreground">
                      {building.posX.toFixed(1)}, {building.posY.toFixed(1)},{" "}
                      {building.posZ.toFixed(1)}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">
                      Kích thước (R × D)
                    </span>
                    <p className="font-mono tabular-nums text-foreground">
                      {building.width.toFixed(1)}m × {building.depth.toFixed(1)}
                      m
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Góc xoay Y</span>
                    <p className="font-mono tabular-nums text-foreground">
                      {building.rotY.toFixed(2)} rad
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">
                      Mã tài sản ngoại thất
                    </span>
                    <p className="font-mono text-foreground">
                      {building.exteriorAssetId ?? "Dựng tự động / Thành phố"}
                    </p>
                  </div>
                </div>
              </div>

              <Separator />

              <div className="flex flex-col gap-2.5">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                  <DoorOpen
                    className="size-3.5 text-primary"
                    aria-hidden="true"
                  />
                  Cửa vào &amp; cổng nội thất ({building.entrances.length})
                </h4>
                {building.entrances.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Chưa cấu hình cửa vào cho tòa nhà này.
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {building.entrances.map((ent) => (
                      <div
                        key={ent.code}
                        className="flex flex-col gap-1.5 rounded-md border border-border bg-muted/35 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-foreground">
                            {ent.name}
                          </span>
                          {ent.primary && (
                            <Badge variant="default" className="text-[10px]">
                              Cửa chính
                            </Badge>
                          )}
                        </div>
                        <code className="font-mono text-[11px] text-muted-foreground">
                          {ent.code}
                        </code>
                        <div className="mt-1 grid grid-cols-2 gap-1.5 text-[11px]">
                          <span className="text-muted-foreground">
                            Tọa độ:{" "}
                            <strong className="font-mono text-foreground">
                              {ent.posX.toFixed(1)}, {ent.posZ.toFixed(1)}
                            </strong>
                          </span>
                          <span className="text-muted-foreground">
                            Bán kính:{" "}
                            <strong className="font-mono text-foreground">
                              {ent.triggerRadius.toFixed(1)}m
                            </strong>
                          </span>
                          <span className="col-span-2 text-muted-foreground">
                            Cảnh đích:{" "}
                            <strong className="font-mono text-foreground">
                              {ent.targetSceneCode ?? "Chỉ ngoại thất"}
                            </strong>
                          </span>
                          {ent.targetSpawnPointCode && (
                            <span className="col-span-2 text-muted-foreground">
                              Điểm xuất hiện:{" "}
                              <strong className="font-mono text-foreground">
                                {ent.targetSpawnPointCode}
                              </strong>
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
