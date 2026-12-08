const isColorSupported = (): boolean => {
  const env = process.env;
  if ("NO_COLOR" in env || env.TERM === "dumb") return false;
  if ("FORCE_COLOR" in env && env.FORCE_COLOR !== "0") return true;
  return Boolean(process.stdout?.isTTY);
};

const enabled = isColorSupported();

const wrap =
  (open: number, close: number) =>
  (text: string): string =>
    enabled ? `\x1b[${open}m${text}\x1b[${close}m` : text;

const colors = {
  bold: wrap(1, 22),
  dim: wrap(2, 22),
  red: wrap(31, 39),
  green: wrap(32, 39),
  yellow: wrap(33, 39),
  blue: wrap(34, 39),
  magenta: wrap(35, 39),
  cyan: wrap(36, 39),
  white: wrap(37, 39),
  gray: wrap(90, 39),
};

export default colors;
