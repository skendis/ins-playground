import { useEffect, useState } from 'react';
import {
  SignInPageProps,
  configApiRef,
  discoveryApiRef,
  useApi,
} from '@backstage/core-plugin-api';
import { Progress } from '@backstage/core-components';
import {
  Button,
  Card,
  CardContent,
  TextField,
  Typography,
  makeStyles,
} from '@material-ui/core';
import { InsPasswordIdentity } from '../apis/insPasswordIdentity';

const useStyles = makeStyles({
  page: {
    minHeight: '100vh',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'linear-gradient(135deg, #14101F 0%, #2B1B5E 55%, #4520B8 100%)',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 16,
    padding: '28px 28px 32px',
    boxShadow: '0 24px 64px rgba(10, 6, 30, 0.5)',
  },
  mark: {
    width: 56,
    height: 56,
    borderRadius: 14,
    background: 'linear-gradient(135deg, #B79CFF 0%, #6C4CF1 100%)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    fontWeight: 700,
    marginBottom: 4,
  },
  subtitle: {
    color: '#6B6680',
    marginBottom: 24,
  },
  field: {
    marginBottom: 16,
  },
  error: {
    color: '#D32F2F',
    marginBottom: 12,
  },
  submit: {
    marginTop: 8,
    paddingTop: 10,
    paddingBottom: 10,
    fontWeight: 600,
  },
});

export const InsSignInPage = (props: SignInPageProps) => {
  const classes = useStyles();
  const discoveryApi = useApi(discoveryApiRef);
  const configApi = useApi(configApiRef);
  const appTitle = configApi.getOptionalString('app.title') ?? 'Backstage';

  const [state, setState] = useState<'loading' | 'form' | 'busy'>('loading');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();

  useEffect(() => {
    let mounted = true;
    (async () => {
      // Resume an existing session from the httpOnly cookie, if any.
      const restored = await InsPasswordIdentity.tryRestore(discoveryApi);
      if (!mounted) {
        return;
      }
      if (restored) {
        props.onSignInSuccess(restored);
        return;
      }
      // Local development convenience: the guest provider is only enabled
      // outside production, so this silently continues as guest there and
      // simply fails (showing the form) in production.
      const guest = await InsPasswordIdentity.signInAsGuest(discoveryApi);
      if (!mounted) {
        return;
      }
      if (guest) {
        props.onSignInSuccess(guest);
        return;
      }
      setState('form');
    })();
    return () => {
      mounted = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (state === 'loading') {
    return (
      <div className={classes.page}>
        <Progress />
      </div>
    );
  }

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setState('busy');
    setError(undefined);
    try {
      const identity = await InsPasswordIdentity.signInWithPassword(
        discoveryApi,
        username,
        password,
      );
      props.onSignInSuccess(identity);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
      setState('form');
    }
  };

  return (
    <div className={classes.page}>
      <Card className={classes.card}>
        <CardContent>
          <div className={classes.mark}>
            <svg width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
              <path d="M12 9.5 L21 15 L12 20.5 Z" fill="#FFFFFF" />
            </svg>
          </div>
          <Typography variant="h5" className={classes.title}>
            Sign in to {appTitle}
          </Typography>
          <Typography variant="body2" className={classes.subtitle}>
            Enter your credentials to continue
          </Typography>
          <form onSubmit={onSubmit} autoComplete="on">
            <TextField
              className={classes.field}
              label="Username"
              name="username"
              autoComplete="username"
              variant="outlined"
              fullWidth
              required
              value={username}
              onChange={e => setUsername(e.target.value)}
              disabled={state === 'busy'}
            />
            <TextField
              className={classes.field}
              label="Password"
              name="password"
              type="password"
              autoComplete="current-password"
              variant="outlined"
              fullWidth
              required
              value={password}
              onChange={e => setPassword(e.target.value)}
              disabled={state === 'busy'}
            />
            {error && (
              <Typography variant="body2" className={classes.error}>
                {error}
              </Typography>
            )}
            <Button
              className={classes.submit}
              type="submit"
              variant="contained"
              color="primary"
              fullWidth
              disabled={state === 'busy'}
            >
              {state === 'busy' ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
};
