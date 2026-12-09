"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useSubmitLeave } from "../hooks/use-intern";

interface LeaveFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const getTodayDateString = () => {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, "0");
  const dd = String(today.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

// Backend limits: one request spans at most 30 days, ending at most 90 days ahead.
const LEAVE_MAX_DAYS = 30;
const LEAVE_MAX_AHEAD_DAYS = 90;

const getMaxEndDateString = () => {
  const d = new Date();
  d.setDate(d.getDate() + LEAVE_MAX_AHEAD_DAYS);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

export function LeaveFormDialog({ open, onOpenChange }: LeaveFormDialogProps) {
  const [leaveType, setLeaveType] = useState<"SICK" | "CASUAL" | "EMERGENCY">(
    "CASUAL",
  );
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [daysCount, setDaysCount] = useState(0);

  const submitMutation = useSubmitLeave();

  useEffect(() => {
    if (open) {
      const todayStr = getTodayDateString();
      setStartDate(todayStr);
      setEndDate(todayStr);
      setReason("");
      setLeaveType("CASUAL");
    }
  }, [open]);

  useEffect(() => {
    if (startDate && endDate) {
      const start = new Date(startDate);
      const end = new Date(endDate);
      const diffTime = end.getTime() - start.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
      setDaysCount(diffDays > 0 ? diffDays : 0);
    } else {
      setDaysCount(0);
    }
  }, [startDate, endDate]);

  const handleSubmit = (e: React.SyntheticEvent) => {
    e.preventDefault();

    if (!startDate || !endDate) {
      toast.error("Please select both start and end dates");
      return;
    }

    const todayStr = getTodayDateString();
    if (startDate < todayStr) {
      toast.error("Start date cannot be in the past");
      return;
    }

    if (new Date(startDate) > new Date(endDate)) {
      toast.error("End date cannot be before start date");
      return;
    }

    if (daysCount > LEAVE_MAX_DAYS) {
      toast.error(`A leave request can cover at most ${LEAVE_MAX_DAYS} days`);
      return;
    }

    if (endDate > getMaxEndDateString()) {
      toast.error(
        `End date cannot be more than ${LEAVE_MAX_AHEAD_DAYS} days ahead`,
      );
      return;
    }

    if (!reason.trim()) {
      toast.error("Please provide a reason for the leave");
      return;
    }

    submitMutation.mutate(
      {
        leave_type: leaveType,
        start_date: startDate,
        end_date: endDate,
        reason: reason,
      },
      {
        onSuccess: () => {
          onOpenChange(false);
          const todayStr = getTodayDateString();
          setStartDate(todayStr);
          setEndDate(todayStr);
          setReason("");
          setLeaveType("CASUAL");
        },
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="bg-card/95 backdrop-blur-xl border-border/60 w-full max-w-[calc(100%-2rem)] sm:max-w-md p-4 sm:p-6 rounded-2xl max-h-[calc(100vh-2rem)] flex flex-col">
        <DialogHeader className="pr-8">
          <DialogTitle className="text-xl font-semibold text-foreground">
            Apply for Leave
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Submit a leave request. Your coordinator will review it.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col min-h-0 w-full">
          <div className="space-y-5 pt-2 my-2 pr-1 overflow-y-auto w-full min-w-0 flex-1">
            <div className="space-y-2">
              <Label className="text-xs font-medium text-muted-foreground">
                Leave Type
              </Label>
              <Select
                value={leaveType}
                onValueChange={(val) =>
                  setLeaveType(val as "SICK" | "CASUAL" | "EMERGENCY")
                }
              >
                <SelectTrigger className="w-full h-10 font-medium text-xs border-border/40 bg-background/50">
                  <SelectValue placeholder="Select Type" />
                </SelectTrigger>
                <SelectContent
                  position="popper"
                  className="bg-card border-border/60 font-bold"
                >
                  <SelectItem value="CASUAL" className="text-xs">
                    Casual Leave
                  </SelectItem>
                  <SelectItem value="SICK" className="text-xs">
                    Sick Leave
                  </SelectItem>
                  <SelectItem value="EMERGENCY" className="text-xs">
                    Emergency Leave
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label className="text-xs font-medium text-muted-foreground">
                  Start Date
                </Label>
                <Input
                  type="date"
                  required
                  min={getTodayDateString()}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-10 bg-background/50 border-border/40 font-bold text-xs"
                />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-medium text-muted-foreground">
                  End Date
                </Label>
                <Input
                  type="date"
                  required
                  min={startDate || getTodayDateString()}
                  max={getMaxEndDateString()}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-10 bg-background/50 border-border/40 font-bold text-xs"
                />
              </div>
            </div>

            {daysCount > 0 && (
              <div className="p-3 bg-muted/30 border border-border/20 rounded-xl flex items-center justify-between text-xs gap-2">
                <span className="font-medium text-muted-foreground">
                  Calculated Duration
                </span>
                <span className="font-semibold text-brand-blue font-mono">
                  {daysCount} {daysCount === 1 ? "Day" : "Days"}
                </span>
              </div>
            )}

            <div className="space-y-2">
              <Label className="text-xs font-medium text-muted-foreground">
                Reason / Notes
              </Label>
              <Textarea
                required
                placeholder="Provide a clear description of the leave..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="min-h-[100px] bg-background/50 border-border/40 font-semibold focus:ring-brand-blue/30 resize-none p-3 sm:p-4 text-xs"
              />
            </div>
          </div>

          <DialogFooter className="pt-4 gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={submitMutation.isPending}
              className="gap-2 text-xs h-10 shadow-lg"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="trusty"
              disabled={submitMutation.isPending}
              className="gap-2 text-xs h-10 shadow-lg"
            >
              {submitMutation.isPending ? "Submitting..." : "Apply Leave"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
