import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { api } from "@/convex/_generated/api";
import { useConvexMutation, getErrorMessage } from "@/hooks/use-convex-query";
import { format } from "date-fns";
import { Ban, CheckCircle, Circle, Loader2, Undo2 } from "lucide-react";
import { toast } from "sonner";

// Attendee Card Component
export function AttendeeCard({ registration }) {
  const { mutate: checkInAttendee, isLoading: isCheckingIn } = useConvexMutation(
    api.registrations.checkInAttendee
  );
  const { mutate: undoCheckIn, isLoading: isUndoing } = useConvexMutation(
    api.registrations.undoCheckIn
  );

  const isCancelled = registration.status === "cancelled";

  const handleManualCheckIn = async () => {
    try {
      const result = await checkInAttendee({
        qrCode: registration.qrCode,
        eventId: registration.eventId,
      });
      if (result.success) {
        toast.success(result.message || "Attendee checked in");
      } else {
        toast.error(result.message);
      }
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to check in attendee"));
    }
  };

  const handleUndo = async () => {
    if (!window.confirm(`Undo check-in for ${registration.attendeeName}?`)) {
      return;
    }
    try {
      await undoCheckIn({ registrationId: registration._id });
      toast.success("Check-in undone");
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to undo check-in"));
    }
  };

  return (
    <Card className={`py-0 ${isCancelled ? "opacity-60" : ""}`}>
      <CardContent className="p-4 flex flex-col sm:flex-row sm:items-start gap-4">
        <div className="flex items-start gap-4 flex-1 min-w-0">
          <div
            className={`mt-1 p-2 rounded-full shrink-0 ${
              isCancelled
                ? "bg-red-100"
                : registration.checkedIn
                  ? "bg-green-100"
                  : "bg-gray-100"
            }`}
          >
            {isCancelled ? (
              <Ban className="w-5 h-5 text-red-500" />
            ) : registration.checkedIn ? (
              <CheckCircle className="w-5 h-5 text-green-600" />
            ) : (
              <Circle className="w-5 h-5 text-gray-400" />
            )}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <h3 className="font-semibold truncate">
                {registration.attendeeName}
              </h3>
              {isCancelled && <Badge variant="destructive">Cancelled</Badge>}
            </div>
            <p className="text-sm text-muted-foreground mb-2 break-all">
              {registration.attendeeEmail}
            </p>
            <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
              <span>
                {registration.checkedIn ? "⏰ Checked in" : "📅 Registered"}{" "}
                {registration.checkedIn && registration.checkedInAt
                  ? format(registration.checkedInAt, "PPp")
                  : format(registration.registeredAt, "PPp")}
              </span>
              <span className="font-mono break-all">
                Ticket: {registration.qrCode}
              </span>
            </div>
          </div>
        </div>

        {!isCancelled &&
          (registration.checkedIn ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={handleUndo}
              disabled={isUndoing}
              className="gap-2 text-muted-foreground self-end sm:self-auto"
            >
              {isUndoing ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <Undo2 className="w-4 h-4" />
                  Undo
                </>
              )}
            </Button>
          ) : (
            <Button
              size="sm"
              variant="outline"
              onClick={handleManualCheckIn}
              disabled={isCheckingIn}
              className="gap-2 self-end sm:self-auto"
            >
              {isCheckingIn ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" />
                  Check In
                </>
              )}
            </Button>
          ))}
      </CardContent>
    </Card>
  );
}
