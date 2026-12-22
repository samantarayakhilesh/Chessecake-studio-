import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let displayMessage = 'Something unexpected happened while loading the studio.';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed?.error) {
        if (parsed.error.toLowerCase().includes('quota')) {
          displayMessage =
            'Daily database quota reached. Please try again tomorrow.';
        } else if (parsed.error.toLowerCase().includes('permission')) {
          displayMessage =
            'You do not have permission to perform this action. Please sign in and try again.';
        } else {
          displayMessage = parsed.error;
        }
      }
    } catch {
      if (error.message) displayMessage = error.message;
    }
    return { hasError: true, message: displayMessage };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught app error:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[var(--color-canvas)] text-[var(--color-ink)] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[var(--color-line)] rounded-[3px] p-8 text-center space-y-4">
            <h1 className="font-display text-2xl font-normal">
              Unable to load <em className="italic">The Cheesecake Studio</em>
            </h1>
            <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-xs font-medium text-[#f8f7f3] bg-[var(--color-accent)] hover:bg-[var(--color-accent-hover)] rounded-[3px] transition-colors cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
