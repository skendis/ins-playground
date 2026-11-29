import { createFrontendModule } from '@backstage/frontend-plugin-api';
import { ThemeBlueprint } from '@backstage/plugin-app-react';
import {
  UnifiedThemeProvider,
  createUnifiedTheme,
  genPageTheme,
  pageTheme,
  palettes,
  shapes,
} from '@backstage/theme';
import LightIcon from '@material-ui/icons/WbSunny';
import DarkIcon from '@material-ui/icons/Brightness2';
import type { ReactNode } from 'react';

const fontFamily =
  '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

const brandPageThemes = {
  ...pageTheme,
  home: genPageTheme({
    colors: ['#7B5CFF', '#4520B8'],
    shape: shapes.wave,
  }),
  tool: genPageTheme({
    colors: ['#5E8BFF', '#1E3AA8'],
    shape: shapes.round,
  }),
  other: genPageTheme({
    colors: ['#7B5CFF', '#4520B8'],
    shape: shapes.wave,
  }),
};

const roundedButtons = {
  MuiButton: {
    styleOverrides: {
      root: {
        borderRadius: 8,
        textTransform: 'none' as const,
        fontWeight: 600,
      },
    },
  },
};

const lightTheme = createUnifiedTheme({
  fontFamily,
  palette: {
    ...palettes.light,
    primary: { main: '#6C4CF1' },
    link: '#5B3EE8',
    linkHover: '#4326C9',
    highlight: '#B79CFF',
    navigation: {
      ...palettes.light.navigation,
      background: '#1B1630',
      indicator: '#B79CFF',
      color: '#C7C2D9',
      selectedColor: '#FFFFFF',
      navItem: { hoverBackground: 'rgba(183, 156, 255, 0.12)' },
      submenu: { background: '#241D40' },
    },
  },
  defaultPageTheme: 'home',
  pageTheme: brandPageThemes,
  components: roundedButtons,
});

const darkTheme = createUnifiedTheme({
  fontFamily,
  palette: {
    ...palettes.dark,
    primary: { main: '#9B85FF' },
    background: { default: '#0F0D18', paper: '#1A1626' },
    border: '#2A2440',
    link: '#B79CFF',
    linkHover: '#D2C3FF',
    highlight: '#9B85FF',
    navigation: {
      ...palettes.dark.navigation,
      background: '#14101F',
      indicator: '#B79CFF',
      color: '#B6B0CC',
      selectedColor: '#FFFFFF',
      navItem: { hoverBackground: 'rgba(183, 156, 255, 0.14)' },
      submenu: { background: '#1D1830' },
    },
  },
  defaultPageTheme: 'home',
  pageTheme: brandPageThemes,
  components: roundedButtons,
});

export const brandThemeModule = createFrontendModule({
  pluginId: 'app',
  extensions: [
    ThemeBlueprint.make({
      name: 'light',
      params: {
        theme: {
          id: 'light',
          title: 'Light',
          variant: 'light',
          icon: <LightIcon />,
          Provider: ({ children }: { children: ReactNode }) => (
            <UnifiedThemeProvider theme={lightTheme} themeName="light">
              {children}
            </UnifiedThemeProvider>
          ),
        },
      },
    }),
    ThemeBlueprint.make({
      name: 'dark',
      params: {
        theme: {
          id: 'dark',
          title: 'Dark',
          variant: 'dark',
          icon: <DarkIcon />,
          Provider: ({ children }: { children: ReactNode }) => (
            <UnifiedThemeProvider theme={darkTheme} themeName="dark">
              {children}
            </UnifiedThemeProvider>
          ),
        },
      },
    }),
  ],
});
