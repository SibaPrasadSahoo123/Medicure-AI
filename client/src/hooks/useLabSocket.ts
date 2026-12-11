import { useEffect } from "react";
import { toast } from "sonner";
import { connectSocket, disconnectSocket } from "@/services/socket";

interface LabResultEvent {
  testName: string;
  resultId: string;
  orderId: string;
  message: string;
}

interface LabResultReadyEvent {
  testName: string;
  resultId: string;
  patientId?: string;
  message: string;
}

interface LabResultReviewedEvent {
  testName: string;
  resultId: string;
  message: string;
}

type Role = "patient" | "doctor" | "lab_staff" | string;

/**
 * Hook that connects to Socket.IO and listens for lab-related events
 * relevant to the current user's role. Call this once at the app level
 * or on the dashboard of each affected role.
 */
export function useLabSocket(role: Role | undefined) {
  useEffect(() => {
    if (!role) return;

    const socket = connectSocket();

    if (role === "patient") {
      // Patient: notified when their result is ready
      socket.on("lab.result", (data: LabResultEvent) => {
        toast.info(`Lab result ready: ${data.testName}`, {
          description: data.message,
          duration: 8000,
        });
      });

      // Patient: notified when doctor reviews their result
      socket.on("lab.result.reviewed", (data: LabResultReviewedEvent) => {
        toast.success(`Doctor reviewed: ${data.testName}`, {
          description: data.message,
          duration: 8000,
        });
      });
    }

    if (role === "doctor") {
      // Doctor: notified when a lab result is ready for review
      socket.on("lab.result.ready", (data: LabResultReadyEvent) => {
        toast.info(`Lab result ready for review: ${data.testName}`, {
          description: data.message,
          duration: 8000,
        });
      });
    }

    return () => {
      socket.off("lab.result");
      socket.off("lab.result.ready");
      socket.off("lab.result.reviewed");
      // Keep socket alive — only disconnect on logout
    };
  }, [role]);
}

/**
 * Disconnect socket on logout. Call this from your logout handler.
 */
export { disconnectSocket as disconnectLabSocket };
