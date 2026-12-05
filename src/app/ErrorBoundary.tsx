import React from 'react';
import { Button } from '../ui/primitives/Button';

interface ErrorBoundaryState {
  error: Error | null;
  copied: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { error: null, copied: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error, copied: false };
  }

  override render() {
    if (!this.state.error) {
      return this.props.children;
    }

    const reportText = `BrainQuest Error Report\nMessage: ${this.state.error.message}\nStack: ${
      this.state.error.stack ?? 'n/a'
    }`;

    return (
      <main className="bq-container" style={{ maxWidth: 600, display: 'grid', placeItems: 'center', minHeight: '90vh' }}>
        <section className="bq-panel" style={{ padding: '2rem', borderColor: 'var(--bq-warn)', display: 'grid', gap: '1rem' }}>
          <h1 className="bq-display" style={{ margin: 0 }}>
            Something Interrupted the Atlas
          </h1>
          <p style={{ margin: 0 }}>
            Your progress is safe in local storage. Nothing was sent over the network; error
            details stay in memory only.
          </p>
          <pre
            className="bq-panel-ink bq-mono"
            style={{ padding: '0.75rem', fontSize: '0.8rem', overflowX: 'auto', margin: 0 }}
          >
            {this.state.error.message}
          </pre>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <Button
              variant="secondary"
              onClick={() => {
                void navigator.clipboard?.writeText(reportText);
                this.setState({ copied: true });
              }}
            >
              {this.state.copied ? 'Copied' : 'Copy Error Details'}
            </Button>
            <Button variant="primary" onClick={() => window.location.reload()}>
              Reload BrainQuest
            </Button>
          </div>
        </section>
      </main>
    );
  }
}
