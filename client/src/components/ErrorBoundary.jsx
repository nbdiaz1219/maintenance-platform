import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("EMAT UI crashed:", error, info);
  }

  handleReload = () => {
    window.location.assign("/");
  };

  render() {
    if (!this.state.error) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f4f4f1] px-4 text-stone-900">
        <div className="flow-card w-full max-w-md p-8">
          <p className="kicker">EMAT</p>
          <h1 className="mt-2 text-xl font-semibold">Something went wrong</h1>
          <p className="mt-2 text-sm text-stone-500">
            The screen hit an unexpected error. Your data is safe — reload to continue.
          </p>
          <button type="button" onClick={this.handleReload} className="btn-primary mt-6 w-full">
            Reload app
          </button>
        </div>
      </div>
    );
  }
}
