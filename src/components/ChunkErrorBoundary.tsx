import React from "react";
import { AlertTriangle, RefreshCw, Home, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AppSpinner } from "@/components/ui/AppSpinner";
import { performSecureSignOut } from "@/lib/authSession";
import { isStaleChunkErrorMessage, recoverFromStaleChunk } from "@/lib/chunkRecovery";

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  isAutoReloading: boolean;
}

export class ChunkErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      isAutoReloading: false,
    };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      error,
      isAutoReloading: false,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Workspace error caught by ChunkErrorBoundary:", error, errorInfo);

    if (isStaleChunkErrorMessage(error) && typeof window !== "undefined") {
      this.setState({ isAutoReloading: true });
      void recoverFromStaleChunk(false).then((reloaded) => {
        if (!reloaded) {
          this.setState({ isAutoReloading: false });
        }
      });
    }
  }

  private retry = () => {
    this.setState({ isAutoReloading: true });
    void recoverFromStaleChunk(true);
  };

  private goHome = () => {
    this.setState({ hasError: false, error: null });
    window.location.replace("/");
  };

  private resetAndLogout = () => {
    void performSecureSignOut({ scope: "local", broadcast: true }).finally(() => {
      window.location.replace("/login");
    });
  };

  render() {
    if (this.state.hasError) {
      if (this.state.isAutoReloading) {
        return (
          <div className="flex min-h-screen items-center justify-center bg-[#F4F8F9] p-4 text-[#263840]">
            <div className="flex flex-col items-center gap-3 text-center">
              <AppSpinner size="md" className="text-[#0B5F73]" />
              <p className="text-sm font-medium text-[#263840]">Loading updated application bundle...</p>
            </div>
          </div>
        );
      }

      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F4F8F9] p-4 text-[#263840]">
          <div className="w-full max-w-md space-y-5 rounded-xl border border-[#B7CCD3] bg-white p-6 text-center shadow-[0_8px_24px_rgba(12,26,33,0.10)] sm:p-8">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] text-[#263840]">
              <AlertTriangle size={18} strokeWidth={1.5} />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-xl font-medium text-[#0C1A21]">Workspace update interrupted</h2>
              <p className="text-sm leading-relaxed text-[#263840]">
                A new version was deployed or your connection reset while loading this view. Refresh to clear cached files and continue.
              </p>
            </div>

            {this.state.error?.message && (
              <div className="max-h-28 overflow-x-auto rounded-lg border border-[#B7CCD3] bg-[#F4F8F9] p-3 text-left font-mono text-xs text-[#263840]">
                {this.state.error.message}
              </div>
            )}

            <div className="flex flex-col gap-2.5 pt-1">
              <Button onClick={this.retry} className="h-10 w-full">
                <RefreshCw size={15} className="mr-2" /> Refresh workspace
              </Button>
              <div className="grid grid-cols-2 gap-2.5">
                <Button variant="outline" onClick={this.goHome} className="h-10">
                  <Home size={15} className="mr-1.5" /> Home
                </Button>
                <Button variant="outline" onClick={this.resetAndLogout} className="h-10">
                  <LogOut size={15} className="mr-1.5" /> Sign out
                </Button>
              </div>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ChunkErrorBoundary;
