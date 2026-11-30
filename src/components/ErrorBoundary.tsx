import { Component, type ReactNode } from 'react';
import Button from '@mui/material/Button';
import EmptyState from './EmptyState';
import { ArrowClockwise, WarningCircle } from './icons';

/**
 * A screen that crashes shows a way out instead of a blank page. Keyed by
 * the route in App, so moving to another page clears it.
 */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('[Kinelle] screen crashed', error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <EmptyState
        icon={<WarningCircle weight="duotone" />}
        title="Something went wrong on this screen"
        body="Reloading usually fixes it. Your progress and saved titles are safe."
        actions={
          <Button variant="contained" startIcon={<ArrowClockwise weight="bold" />} onClick={() => window.location.reload()}>
            Reload
          </Button>
        }
      />
    );
  }
}
