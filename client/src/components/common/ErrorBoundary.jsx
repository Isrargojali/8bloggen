// client/src/components/common/ErrorBoundary.jsx

import React from "react";
import { Link } from "react-router-dom";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an unhandled render error:", error, errorInfo);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[50vh] flex items-center justify-center px-4 py-16 bg-[var(--color-page)]">
          <div className="max-w-md w-full text-center space-y-5 p-8 rounded-[8px] bg-[var(--color-surface)] border border-[var(--color-border)] shadow-[var(--shadow-raise)]">
            <span className="text-[12.5px] font-semibold uppercase tracking-[0.08em] text-[var(--color-text-muted)] block">
              Reference Platform Alert
            </span>
            <h2 className="font-editorial text-[24px] font-semibold text-[var(--color-ink)] leading-tight">
              Reference content temporarily unavailable
            </h2>
            <p className="text-[14.5px] text-[var(--color-text-muted)] leading-relaxed">
              An unexpected render error occurred while loading this view. You can retry loading or return to the main catalog.
            </p>
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleReset}
                className="w-full sm:w-auto px-4 py-2 bg-[var(--color-brand)] hover:bg-[var(--color-brand-hover)] text-white text-[14px] font-medium rounded-[4px] transition-colors cursor-pointer"
              >
                Reload view
              </button>
              <Link
                to="/"
                onClick={() => this.setState({ hasError: false })}
                className="w-full sm:w-auto px-4 py-2 text-[var(--color-ink)] hover:underline text-[14px] font-medium"
              >
                Return to home &rarr;
              </Link>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
