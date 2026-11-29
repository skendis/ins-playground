import { makeStyles } from '@material-ui/core';

const useStyles = makeStyles({
  svg: {
    width: 'auto',
    height: 28,
  },
});

export const LogoIcon = () => {
  const classes = useStyles();

  return (
    <svg
      className={classes.svg}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 30 30"
      role="img"
      aria-label="Ins Playground"
    >
      <defs>
        <linearGradient id="ipg-icon" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#B79CFF" />
          <stop offset="1" stopColor="#6C4CF1" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="30" height="30" rx="8" fill="url(#ipg-icon)" />
      <path d="M12 9.5 L21 15 L12 20.5 Z" fill="#FFFFFF" />
    </svg>
  );
};
