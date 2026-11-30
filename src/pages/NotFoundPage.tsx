import Button from '@mui/material/Button';
import EmptyState from '../components/EmptyState';
import { Compass } from '../components/icons';
import { useSmoothNavigate } from '../hooks/useSmoothNavigate';

/** An address the app doesn't know (an old link, a typo): say so and offer home. */
export default function NotFoundPage() {
  const go = useSmoothNavigate();
  return (
    <EmptyState
      icon={<Compass weight="duotone" />}
      title="This page doesn't exist"
      body="The link may be old. Search for what you wanted to watch instead."
      actions={
        <Button variant="contained" onClick={() => go('/')}>
          Go to Search
        </Button>
      }
    />
  );
}
