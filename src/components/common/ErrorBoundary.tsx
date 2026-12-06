import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Graceful boundary without crashing entire app
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6">
          <div className="surface-card max-w-md w-full p-6 space-y-3 text-center">
            <h1 className="text-lg font-bold">Something went wrong</h1>
            <p className="text-xs text-muted">{this.state.message || 'Unexpected render error.'}</p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="rounded bg-blue-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Return to Dashboard
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
