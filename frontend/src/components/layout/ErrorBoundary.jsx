import { Component } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'An unexpected UI error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="grid min-h-screen place-items-center bg-[#090d18] p-6 text-slate-100">
          <div className="max-w-md rounded-2xl border border-rose-400/25 bg-slate-950 p-6 text-center shadow-2xl">
            <AlertTriangle size={28} className="mx-auto mb-3 text-rose-400" />
            <h1 className="mb-1 text-lg font-semibold">Something went wrong</h1>
            <p className="mb-4 text-xs text-slate-400">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-500"
            >
              <RotateCcw size={13} /> Reload app
            </button>
          </div>
        </main>
      );
    }
    return this.props.children;
  }
}
