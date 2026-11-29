import { Component, type ReactNode } from "react";

/** Une page qui plante ne doit pas vider toute l'application : on montre l'erreur, la navigation reste. */
export default class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidUpdate(prev: { resetKey: string }) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="page">
        <h1 className="h2">Cette page a rencontré une erreur.</h1>
        <p className="notice err" style={{ marginTop: 16 }}>
          {this.state.error.message}
        </p>
        <p className="dim">Le reste de VisionLab.ai fonctionne : utilise la navigation ou ⌘K.</p>
      </div>
    );
  }
}
