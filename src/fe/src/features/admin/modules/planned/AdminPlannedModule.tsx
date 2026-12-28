import { memo } from "react";
import { CheckCircle2, Clock, Layers } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  PLANNED_MODULE_SPECS,
  type AdminSectionId,
  type PlannedModuleSpec,
} from "../../config/navigation";

export interface AdminPlannedModuleProps {
  moduleId: PlannedModuleSpec["id"];

  onBackToOverview: (section: AdminSectionId) => void;
}

function AdminPlannedModuleComponent({
  moduleId,
  onBackToOverview,
}: AdminPlannedModuleProps) {
  const spec = PLANNED_MODULE_SPECS[moduleId];

  return (
    <div className="admin-page-enter flex flex-col gap-5">
      <Card className="border-border bg-card shadow-xs ring-0">
        <CardHeader className="border-b border-border">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="size-4 text-primary" aria-hidden="true" />
              <CardTitle className="text-sm font-semibold">
                {spec.title}
              </CardTitle>
              <Badge variant="outline" className="text-[11px]">
                Backend API Pending
              </Badge>
            </div>
            <Button
              variant="outline"
              size="xs"
              onClick={() => onBackToOverview("overview")}
            >
              Return to Overview
            </Button>
          </div>
          <CardDescription className="text-xs">{spec.subtitle}</CardDescription>
        </CardHeader>

        <CardContent className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="flex flex-col gap-2.5">
            <h3 className="text-xs font-semibold text-foreground">
              Planned admin capabilities
            </h3>
            <ul className="flex flex-col gap-2 text-xs text-muted-foreground">
              {spec.capabilities.map((cap) => (
                <li
                  key={cap}
                  className="flex items-start gap-2 rounded-md border border-border bg-muted/30 px-3 py-2"
                >
                  <Clock
                    className="mt-0.5 size-3.5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <h3 className="text-xs font-semibold text-foreground">
                Verified existing backend contracts
              </h3>
              <ul className="flex flex-col gap-1.5 text-xs">
                {spec.existingBackendContracts.map((contract) => (
                  <li
                    key={contract}
                    className="flex items-start gap-2 rounded-md border border-border bg-muted/20 px-3 py-2 font-mono text-[11px] text-foreground"
                  >
                    <CheckCircle2
                      className="mt-0.5 size-3.5 shrink-0 text-emerald-500"
                      aria-hidden="true"
                    />
                    <span>{contract}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex flex-col gap-2">
              <h3 className="text-xs font-semibold text-foreground">
                Required backend endpoints to activate module
              </h3>
              <ul className="flex flex-col gap-1.5 text-xs">
                {spec.requiredBackendApis.map((api) => (
                  <li
                    key={api}
                    className="rounded-md border border-dashed border-border bg-background px-3 py-2 font-mono text-[11px] text-muted-foreground"
                  >
                    {api}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export const AdminPlannedModule = memo(AdminPlannedModuleComponent);
export default AdminPlannedModule;
