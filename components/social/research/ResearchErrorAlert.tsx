import { AlertTriangleIcon } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/button";
import { researchErrorFeedback } from "@/lib/social/research/error-feedback";
export function ResearchErrorAlert({
  message,
  errorCode,
  canManage = false,
}: {
  message: string;
  errorCode?: string;
  canManage?: boolean;
}) {
  const feedback = researchErrorFeedback(message, errorCode);
  return (
    <Alert variant="destructive">
      <AlertTriangleIcon aria-hidden="true" />
      <div className="min-w-0 space-y-2">
        <h3 className="font-semibold">{feedback.title}</h3>
        <p className="break-words">{feedback.message}</p>
        <p className="text-sm">{feedback.nextStep}</p>
        {feedback.reference ? (
          <p className="break-all font-mono text-xs">
            Support reference: {feedback.reference}
          </p>
        ) : null}
        {feedback.code === "expired" && canManage ? (
          <Button
            variant="outline"
            nativeButton={false}
            render={<a href="/api/social/research/authorize" />}
          >
            Reconnect research access
          </Button>
        ) : null}
      </div>
    </Alert>
  );
}
